// GET /api/cotacoes: preço atual dos fundos da lista, buscado na brapi.dev.
// O token fica só no servidor (variável BRAPI_TOKEN). O cache evita gastar a cota do plano gratuito.
export const FUNDOS = ['MXRF11', 'GARE11', 'CPTS11', 'VGHF11', 'XPML11', 'VISC11', 'KNCR11'];

// De hora em hora no pregão (segunda a sexta, 10h30 às 18h30 em São Paulo) e, fora dele, só quando a bolsa abrir de novo.
// A brapi só é consultada quando alguém abre o site: uma vez por hora, no máximo, para todos os visitantes.
// O plano gratuito dá 1.000 consultas por mês, uma por fundo. Com visita em todas as horas de todos os dias úteis,
// seriam cerca de 1.450: se a cota acabar, o site mantém o último preço que recebeu.
export function segundosDeCache(agora, completo) {
  const local = new Date(agora.getTime() - 3 * 3600e3); // horário de São Paulo lido em UTC
  const util = d => d.getUTCDay() >= 1 && d.getUTCDay() <= 5, min = local.getUTCHours() * 60 + local.getUTCMinutes();
  if (!completo) return 6 * 3600;
  if (util(local) && min >= 630 && min < 1110) return 3600;
  const abre = new Date(local);
  abre.setUTCHours(10, 30, 0, 0); // meia hora de folga para o primeiro preço do dia sair
  while (abre <= local || !util(abre)) abre.setUTCDate(abre.getUTCDate() + 1);
  return Math.ceil((abre - local) / 1000);
}

async function preco(t, token) {
  const r = await fetch(`https://brapi.dev/api/quote/${t}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    signal: AbortSignal.timeout(4000),
  });
  if (!r.ok) throw Object.assign(new Error(`${t}: ${r.status}`), { status: r.status });
  const x = (await r.json()).results?.[0];
  const p = Number(x?.regularMarketPrice), em = new Date(x?.regularMarketTime);
  if (x?.symbol !== t || !(p > 0) || Number.isNaN(em.getTime())) throw new Error(`${t}: resposta inesperada`);
  return [t, { p, em: em.toISOString() }];
}

export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).setHeader('Allow', 'GET').json({ erro: 'Use GET' });
  // O plano gratuito aceita uma consulta por vez
  const precos = {}, token = process.env.BRAPI_TOKEN;
  if (token) for (const t of FUNDOS) {
    try { const [k, v] = await preco(t, token); precos[k] = v; }
    catch (e) { console.warn(e.message); if ([401, 402, 429].includes(e.status)) break; } // chave inválida ou cota esgotada: não insiste
  }
  const agora = new Date(), s = token ? segundosDeCache(agora, Object.keys(precos).length === FUNDOS.length) : 300;
  res.setHeader('Cache-Control', `public, max-age=0, s-maxage=${s}, stale-while-revalidate=60`);
  return res.status(200).json({ fonte: 'brapi.dev', precos, proxima: new Date(agora.getTime() + s * 1000).toISOString() });
}
