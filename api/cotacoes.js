// GET /api/cotacoes: preço atual dos fundos da lista, buscado na brapi.dev.
// O token fica só no servidor (variável BRAPI_TOKEN). O cache evita gastar a cota do plano gratuito.
export const FUNDOS = ['MXRF11', 'GARE11', 'CPTS11', 'VGHF11', 'XPML11', 'VISC11', 'KNCR11'];

// Pregão: segunda a sexta, das 10h às 19h em São Paulo. Fora dele o preço não muda.
export function segundosDeCache(agora, completo) {
  if (!completo) return 1800;
  const local = new Date(agora.getTime() - 3 * 3600e3);
  const h = local.getUTCHours(), d = local.getUTCDay();
  return d >= 1 && d <= 5 && h >= 10 && h < 19 ? 3 * 3600 : 12 * 3600;
}

async function preco(t, token) {
  const r = await fetch(`https://brapi.dev/api/quote/${t}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    signal: AbortSignal.timeout(6000),
  });
  if (!r.ok) throw new Error(`${t}: ${r.status}`);
  const x = (await r.json()).results?.[0];
  const p = Number(x?.regularMarketPrice), em = new Date(x?.regularMarketTime);
  if (x?.symbol !== t || !(p > 0) || Number.isNaN(em.getTime())) throw new Error(`${t}: resposta inesperada`);
  return [t, { p, em: em.toISOString() }];
}

export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).setHeader('Allow', 'GET').json({ erro: 'Use GET' });
  const r = await Promise.allSettled(FUNDOS.map(t => preco(t, process.env.BRAPI_TOKEN)));
  const ok = r.filter(x => x.status === 'fulfilled').map(x => x.value);
  r.filter(x => x.status === 'rejected').forEach(x => console.warn(x.reason.message));
  const s = segundosDeCache(new Date(), ok.length === FUNDOS.length);
  res.setHeader('Cache-Control', `public, max-age=0, s-maxage=${s}, stale-while-revalidate=600`);
  return res.status(200).json({ fonte: 'brapi.dev', precos: Object.fromEntries(ok) });
}
