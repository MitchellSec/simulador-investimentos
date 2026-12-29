// GET /api/taxas: Selic (meta), CDI e poupança de hoje, das séries públicas do Banco Central (SGS).
// Selic e CDI em % ao ano; poupança em % ao mês.
export const SERIES = { selic: [432, 60], cdi: [4389, 60], poupanca: [195, 3] };

// O Banco Central às vezes devolve uma resposta vazia (304) para um endereço. Pedir 2 ou 3 valores em vez de 1 muda o endereço e resolve.
async function serie(nome, [id, max]) {
  let erro;
  for (const n of [1, 2, 3]) {
    try {
      const r = await fetch(`https://api.bcb.gov.br/dados/serie/bcdata.sgs.${id}/dados/ultimos/${n}?formato=json`, { cache: 'no-store', signal: AbortSignal.timeout(4000) });
      if (!r.ok) throw new Error(`${nome}: ${r.status}`);
      // A ordem da lista varia, então vale a data mais nova
      const iso = x => x.data.split('/').reverse().join('-');
      const v = Number((await r.json()).sort((a, b) => iso(a) < iso(b) ? 1 : -1)[0]?.valor);
      if (!(v > 0 && v < max)) throw new Error(`${nome}: valor inesperado`);
      return [nome, v];
    } catch (e) { erro = e; }
  }
  throw erro;
}

// CDI acumulado em cada mês fechado dos últimos 5 anos (série 4391). O mês atual fica de fora por estar incompleto.
async function cdiPorMes() {
  const br = d => d.toISOString().slice(0, 10).split('-').reverse().join('/'), hoje = new Date(Date.now() - 3 * 3600e3);
  const r = await fetch(`https://api.bcb.gov.br/dados/serie/bcdata.sgs.4391/dados?formato=json&dataInicial=${br(new Date(Date.UTC(hoje.getUTCFullYear() - 5, hoje.getUTCMonth(), 1)))}&dataFinal=${br(hoje)}`, { signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error(`cdiMes: ${r.status}`);
  const atual = hoje.toISOString().slice(0, 7);
  return Object.fromEntries((await r.json()).map(x => [x.data.split('/').reverse().join('-').slice(0, 7), Number(x.valor)]).filter(([m, v]) => m < atual && v >= 0 && v < 5));
}

const serieDesde = async (id, nome) => {
  const hoje = new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10).split('-').reverse().join('/');
  const r = await fetch(`https://api.bcb.gov.br/dados/serie/bcdata.sgs.${id}/dados?formato=json&dataInicial=01/01/2026&dataFinal=${hoje}`, { signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error(`${nome}: ${r.status}`);
  return (await r.json()).map(x => { const [, m, a] = x.data.split('/'); return { a, m, v: Number(x.valor) }; });
};
// Salário mínimo de cada ano (série 1619)
async function minimoPorAno() {
  const l = (await serieDesde(1619, 'minimo')).filter(x => x.v > 1000 && x.v < 1e4).sort((x, y) => x.a + x.m < y.a + y.m ? -1 : 1);
  return Object.fromEntries(l.map(x => [x.a, x.v]));
}
// INPC acumulado em cada ano fechado, com os 12 meses (série 188). É o que corrige as faixas do INSS.
async function inpcPorAno() {
  const anos = {};
  for (const x of await serieDesde(188, 'inpc')) if (Math.abs(x.v) < 5) (anos[x.a] ??= {})[x.m] = x.v;
  return Object.fromEntries(Object.entries(anos).filter(([, m]) => Object.keys(m).length === 12)
    .map(([a, m]) => [a, Math.round((Object.values(m).reduce((t, v) => t * (1 + v / 100), 1) - 1) * 1e4) / 100]));
}

export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).setHeader('Allow', 'GET').json({ erro: 'Use GET' });
  const r = await Promise.allSettled(Object.entries(SERIES).map(([n, s]) => serie(n, s)));
  const ok = r.filter(x => x.status === 'fulfilled').map(x => x.value);
  r.filter(x => x.status === 'rejected').forEach(x => console.warn(x.reason.message));
  const completo = ok.length === r.length;
  res.setHeader('Cache-Control', `public, max-age=0, s-maxage=${completo ? 12 * 3600 : 900}, stale-while-revalidate=600`);
  if (!completo) return res.status(503).json({ erro: 'O Banco Central não respondeu' });
  const [cdiMes, minimo, inpcAno] = await Promise.all([cdiPorMes, minimoPorAno, inpcPorAno].map(f => f().catch(e => { console.warn(e.message); return undefined; })));
  return res.status(200).json({ consultado: new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10), fonte: 'Banco Central', ...Object.fromEntries(ok), cdiMes, minimo, inpcAno });
}
