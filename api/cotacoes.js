// GET /api/cotacoes: último preço dos fundos, guardado no banco.
// Quem busca na brapi.dev é o próprio banco, em horários fixos (supabase/migrations/*_precos.sql). Visitas não gastam a cota.
import { readFileSync } from 'node:fs';

const cfg = readFileSync(new URL('../public/config.js', import.meta.url), 'utf8');
const url = cfg.match(/url: '([^']+)'/)?.[1], chave = cfg.match(/chave: '([^']+)'/)?.[1];

// Segunda a sexta, em minutos desde a meia-noite de São Paulo: de hora em hora, das 10h30 às 18h30
const HORARIOS = [630, 690, 750, 810, 870, 930, 990, 1050, 1110];
export function proxima(agora) {
  const d = new Date(agora.getTime() - 3 * 3600e3); // horário de São Paulo lido em UTC
  const min = d.getUTCHours() * 60 + d.getUTCMinutes(), util = x => x.getUTCDay() >= 1 && x.getUTCDay() <= 5;
  let h = util(d) ? HORARIOS.find(x => x > min) : undefined;
  if (h === undefined) { h = HORARIOS[0]; do d.setUTCDate(d.getUTCDate() + 1); while (!util(d)); }
  d.setUTCHours(0, h, 0, 0);
  return new Date(d.getTime() + 3 * 3600e3);
}

export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).setHeader('Allow', 'GET').json({ erro: 'Use GET' });
  try {
    const r = await fetch(`${url}/rest/v1/precos?select=t,p,em,var,var_dias&em=not.is.null`, { headers: { apikey: chave }, signal: AbortSignal.timeout(6000) });
    if (!r.ok) throw new Error(`banco: ${r.status}`);
    const precos = Object.fromEntries((await r.json()).map(x => [x.t, { p: Number(x.p), em: new Date(x.em).toISOString(), ...(x.var != null && { v: Number(x.var), d: x.var_dias }) }]));
    res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=60, stale-while-revalidate=60, stale-if-error=86400');
    return res.status(200).json({ fonte: 'brapi.dev', precos, proxima: proxima(new Date()).toISOString() });
  } catch (e) {
    console.error(e.message);
    return res.status(503).json({ erro: 'Preços indisponíveis agora' });
  }
}
