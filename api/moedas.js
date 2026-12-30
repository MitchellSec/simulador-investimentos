// GET /api/moedas: dólar, euro e mais 8 moedas em reais, da cotação oficial (PTAX) do Banco Central, com os últimos 3 meses.
// O Banco Central publica quatro vezes por dia útil, das 10h às 13h.
export const MOEDAS = ['USD', 'EUR', 'GBP', 'JPY', 'CHF', 'CAD', 'AUD', 'SEK', 'NOK', 'DKK'];
const BASE = 'https://olinda.bcb.gov.br/olinda/servico/PTAX/versao/v1/odata/CotacaoMoedaPeriodo(moeda=@moeda,dataInicial=@dataInicial,dataFinalCotacao=@dataFinalCotacao)';

async function moeda(m, de, ate) {
  let erro;
  for (let i = 0; i < 2; i++) {
    try {
      const r = await fetch(`${BASE}?@moeda=%27${m}%27&@dataInicial=%27${de}%27&@dataFinalCotacao=%27${ate}%27&$top=1000&$select=cotacaoVenda,dataHoraCotacao&$format=json`, { cache: 'no-store', signal: AbortSignal.timeout(8000) });
      if (!r.ok) throw new Error(`${m}: ${r.status}`);
      const l = (await r.json()).value
        .map(x => [String(x.dataHoraCotacao).slice(0, 16).replace(' ', 'T'), Number(x.cotacaoVenda)])
        .filter(([d, v]) => /^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(d) && v > 0 && v < 100)
        .sort((a, b) => (a[0] < b[0] ? -1 : 1));
      // de cada dia fica o último valor publicado
      const h = [...new Map(l.map(([d, v]) => [d.slice(0, 10), v]))];
      if (h.length < 2) throw new Error(`${m}: sem cotação`);
      return [m, { v: h.at(-1)[1], em: l.at(-1)[0] + '-03:00', h }];
    } catch (e) { erro = e; }
  }
  throw erro;
}

export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).setHeader('Allow', 'GET').json({ erro: 'Use GET' });
  const agora = Date.now() - 3 * 3600e3, d = t => { const [a, m, x] = new Date(t).toISOString().slice(0, 10).split('-'); return `${m}-${x}-${a}`; };
  const r = await Promise.allSettled(MOEDAS.map(m => moeda(m, d(agora - 92 * 864e5), d(agora))));
  r.filter(x => x.status === 'rejected').forEach(x => console.warn(x.reason.message));
  const ok = r.filter(x => x.status === 'fulfilled').map(x => x.value), completo = ok.length === r.length;
  res.setHeader('Cache-Control', `public, max-age=0, s-maxage=${completo ? 900 : 120}, stale-while-revalidate=600`);
  if (!ok.length) return res.status(503).json({ erro: 'O Banco Central não respondeu' });
  return res.status(200).json({ fonte: 'Banco Central', moedas: Object.fromEntries(ok) });
}
