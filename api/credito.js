// GET /api/credito: juros médios que os bancos cobram das pessoas, em % ao mês, das séries públicas do Banco Central (SGS).
// Uma série que falhar fica de fora, e o site usa o último valor conhecido para ela.
export const SERIES = { rot: 25477, par: 25478, che: 25463, pes: 25464, clt: 25466, ser: 25467, ins: 25468, vei: 25471 };

async function serie([nome, id]) {
  let erro;
  // pedir 2 ou 3 valores contorna a resposta vazia (304) que o Banco Central às vezes devolve
  for (const n of [1, 2, 3]) {
    try {
      const r = await fetch(`https://api.bcb.gov.br/dados/serie/bcdata.sgs.${id}/dados/ultimos/${n}?formato=json`, { signal: AbortSignal.timeout(4000) });
      if (!r.ok) throw new Error(`${nome}: ${r.status}`);
      const [x] = (await r.json()).map(y => ({ mes: y.data.split('/').reverse().join('-').slice(0, 7), v: Number(y.valor) })).sort((a, b) => (a.mes < b.mes ? 1 : -1));
      if (!(x?.v > 0 && x.v < 40) || !/^\d{4}-\d\d$/.test(x.mes)) throw new Error(`${nome}: valor inesperado`);
      return [nome, x];
    } catch (e) { erro = e; }
  }
  throw erro;
}

export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).setHeader('Allow', 'GET').json({ erro: 'Use GET' });
  const r = await Promise.allSettled(Object.entries(SERIES).map(serie));
  const ok = r.filter(x => x.status === 'fulfilled').map(x => x.value);
  r.filter(x => x.status === 'rejected').forEach(x => console.warn(x.reason.message));
  res.setHeader('Cache-Control', `public, max-age=0, s-maxage=${ok.length === r.length ? 12 * 3600 : 900}, stale-while-revalidate=600`);
  if (!ok.length) return res.status(503).json({ erro: 'O Banco Central não respondeu' });
  return res.status(200).json({ fonte: 'Banco Central', taxas: Object.fromEntries(ok) });
}
