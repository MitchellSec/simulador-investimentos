// GET /api/vivo: visitado uma vez por dia pela Vercel. Mantém o banco ativo e confere se a cópia de segurança está em dia.
import { readFileSync } from 'node:fs';

const cfg = readFileSync(new URL('../public/config.js', import.meta.url), 'utf8');
const url = cfg.match(/url: '([^']+)'/)?.[1], chave = cfg.match(/chave: '([^']+)'/)?.[1];

export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).setHeader('Allow', 'GET').json({ erro: 'Use GET' });
  res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=300');
  let ok = false;
  try {
    const r = await fetch(`${url}/rest/v1/rpc/vivo`, { method: 'POST', headers: { apikey: chave, 'Content-Type': 'application/json' }, body: '{}', signal: AbortSignal.timeout(8000) });
    ok = r.ok && (await r.json()) === true;
  } catch (e) { console.error(e.message); }
  if (!ok) console.error('Banco parado ou cópia atrasada');
  return res.status(ok ? 200 : 503).json({ ok });
}
