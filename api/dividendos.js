// GET /api/dividendos?g=0: rendimentos de um grupo de 10 fundos da lista. GET /api/dividendos?t=HGLG11: de um fundo só.
// Em grupos porque a B3 demora ou recusa quando recebe muitos pedidos juntos. Cada grupo fica guardado na Vercel por 12 horas.
// Fonte: dados públicos da B3, sem chave e sem custo. O endereço não tem documentação oficial, então tudo é conferido antes de usar.
import { readFileSync } from 'node:fs';

export const LISTA = JSON.parse(readFileSync(new URL('../public/cotacoes.json', import.meta.url), 'utf8')).ativos.map(a => a.t);
export const GRUPO = 10;
const B3 = 'https://sistemaswebb3-listados.b3.com.br/listedCompaniesProxy/CompanyCall/GetListedSupplementCompany/';
const iso = d => /^\d{2}\/\d{2}\/\d{4}$/.test(d || '') ? d.split('/').reverse().join('-') : null;
const mes = d => Number(d.slice(0, 4)) * 12 + Number(d.slice(5, 7));

// Soma os pagamentos dos últimos 12 meses com data-com. Amortização (devolução de capital) não é rendimento e fica de fora.
export function resume(resposta, hoje) {
  // Para programas, a B3 manda o JSON dentro de um texto; para o navegador, o JSON direto. Aceita os dois
  if (typeof resposta === 'string') try { resposta = JSON.parse(resposta); } catch { return null; }
  const x = Array.isArray(resposta) ? resposta[0] : resposta, isins = {};
  const todos = (x?.cashDividends || []).map(d => ({ isin: d.isinCode, tipo: String(d.label).trim(), v: Number(String(d.rate).replace(/\./g, '').replace(',', '.')), com: iso(d.lastDatePrior), pag: iso(d.paymentDate) }))
    .filter(d => d.tipo === 'RENDIMENTO' && d.v > 0 && d.v < 1e4 && d.com && d.com <= hoje);
  // Recibos de emissões novas têm outro código (ISIN): vale o que mais aparece, que é o da cota
  todos.forEach(d => { isins[d.isin] = (isins[d.isin] || 0) + 1; });
  const cota = Object.keys(isins).sort((a, b) => isins[b] - isins[a])[0];
  const l = todos.filter(d => d.isin === cota).sort((a, b) => a.com < b.com ? 1 : -1);
  if (!l.length || mes(hoje) - mes(l[0].com) > 6) return null; // sem pagamento recente: melhor não informar
  const ano = l.filter(d => mes(d.com) > mes(l[0].com) - 12);
  return { d12: Math.round(ano.reduce((s, d) => s + d.v, 0) * 1e4) / 1e4, ult: l[0].v, com: l[0].com, pag: l[0].pag, meses: new Set(ano.map(d => mes(d.com))).size };
}

async function busca(t, hoje) {
  const id = Buffer.from(JSON.stringify({ issuingCompany: t.slice(0, 4), language: 'pt-br' })).toString('base64');
  const r = await fetch(B3 + id, { headers: { Accept: 'application/json', 'User-Agent': 'Mozilla/5.0 (compatible; Rendario/1.0; +https://rendario.vercel.app)' }, signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error(`${t}: ${r.status}`);
  const f = resume(await r.json(), hoje);
  if (!f) throw new Error(`${t}: sem rendimentos`);
  return [t, f];
}

// Só o tipo da falha, sem detalhe interno: código da B3, demora, conexão ou resposta sem dados
const motivo = e => e.message.match(/: (\d{3})$/)?.[1] || (/Timeout/.test(e.name) ? 'demora' : /sem rendimentos/.test(e.message) ? 'sem dados' : 'conexão');

export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).setHeader('Allow', 'GET').json({ erro: 'Use GET' });
  const t = req.query?.t;
  if (t !== undefined && (typeof t !== 'string' || !/^[A-Z]{4}11$/.test(t))) return res.status(400).json({ erro: 'Fundo inválido' });
  // Sem grupo: o primeiro, para quem ainda usa a versão anterior do app
  const g = Number(req.query?.g ?? 0);
  if (!t && !(Number.isInteger(g) && g >= 0 && g * GRUPO < LISTA.length)) return res.status(400).json({ erro: 'Grupo inválido' });
  const hoje = new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10), pedidos = t ? [t] : LISTA.slice(g * GRUPO, (g + 1) * GRUPO);
  // De 5 em 5. Se os 5 primeiros falharem, a B3 está fora do ar: não insiste
  const r = [];
  for (let i = 0; i < pedidos.length; i += 5) {
    r.push(...await Promise.allSettled(pedidos.slice(i, i + 5).map(x => busca(x, hoje))));
    if (r.every(x => x.status === 'rejected')) break;
  }
  r.filter(x => x.status === 'rejected').forEach(x => console.warn('B3', x.reason.message, x.reason.cause?.code || ''));
  const ok = r.filter(x => x.status === 'fulfilled').map(x => x.value);
  // Fundo que parou de pagar não é falha: não adianta consultar de novo em seguida
  const semDados = r.filter(x => /sem rendimentos/.test(x.reason?.message)).length;
  // Se a B3 falhar, a Vercel continua entregando a última resposta boa por até 30 dias
  res.setHeader('Cache-Control', ok.length + semDados === pedidos.length ? 'public, max-age=0, s-maxage=43200, stale-while-revalidate=604800, stale-if-error=2592000' : 'public, max-age=0, s-maxage=900');
  if (!ok.length) return res.status(503).json({ erro: 'Rendimentos indisponíveis agora', motivo: motivo(r[0].reason) });
  return res.status(200).json({ fonte: 'B3', consultado: hoje, fundos: Object.fromEntries(ok) });
}
