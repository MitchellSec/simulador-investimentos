// GET /api/historico?t=MXRF11: fechamento de cada dia, até 1 ano, guardado no banco.
import { readFileSync } from 'node:fs';

const cfg = readFileSync(new URL('../public/config.js', import.meta.url), 'utf8');
const url = cfg.match(/url: '([^']+)'/)?.[1], chave = cfg.match(/chave: '([^']+)'/)?.[1];

export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).setHeader('Allow', 'GET').json({ erro: 'Use GET' });
  const t = req.query?.t;
  if (typeof t !== 'string' || !/^[A-Z]{4}11$/.test(t)) return res.status(400).json({ erro: 'Fundo inválido' });
  try {
    const r = await fetch(`${url}/rest/v1/precos_dia?select=dia,p&t=eq.${t}&order=dia.desc&limit=270`, { headers: { apikey: chave }, signal: AbortSignal.timeout(6000) });
    if (!r.ok) throw new Error(`banco: ${r.status}`);
    const dias = (await r.json()).reverse().map(x => [x.dia, Number(x.p)]);
    res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=60, stale-while-revalidate=60, stale-if-error=86400');
    return res.status(200).json({ t, dias });
  } catch (e) {
    console.error(e.message);
    return res.status(503).json({ erro: 'Histórico indisponível agora' });
  }
}
