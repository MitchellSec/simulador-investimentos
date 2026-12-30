// Cópia dos dados e comparador de fundos

/* cópia dos dados */
$('sd').hidden = !gTem();
$('dx').onclick = () => {
  const l = {};
  for (const k of LISTAS)
    l[k] = Object.fromEntries([...STO[k]].filter(([i]) => i !== 'google').map(([i, { id: _, ...d }]) => [i, d]));
  baixa(
    `rendario-copia-${hoje()}.json`,
    'application/json',
    JSON.stringify({ app: 'simulador-investimentos', versao: 1, em: hoje(), listas: l }, null, 2),
  ).then(ok => ($('dm').textContent = ok ? 'Cópia baixada.' : 'A cópia não foi salva.'));
};
$('di').onclick = () => $('df').click();
$('df').onchange = async e => {
  const f = e.target.files[0];
  e.target.value = '';
  if (!f || !pronto) return;
  const M = x => ($('dm').textContent = x);
  let j;
  try {
    if (f.size > 2e6) throw 0;
    j = JSON.parse(await f.text());
    if (j?.app !== 'simulador-investimentos' || !j.listas) throw 0;
  } catch {
    return M('Esse arquivo não é uma cópia feita por este site.');
  }
  let n = 0;
  try {
    for (const k of LISTAS)
      for (const [i, o] of Object.entries(j.listas[k] || {})) {
        if (i === 'google' || i.length > 40 || STO[k].has(i)) continue;
        const x = ler1[k](i, o || {});
        if (!x) continue;
        M(`Trazendo… ${++n}`);
        const { id: _, ...d } = x;
        await grava(k, i, d);
      }
  } catch {
    return M('Parei no meio por um erro. Tente de novo: o que já veio não será repetido.');
  }
  formularios();
  M(n ? `${n} ${n > 1 ? 'registros trazidos' : 'registro trazido'}.` : 'Tudo dessa cópia já estava aqui.');
};
/* comparador de fundos */
function compara() {
  const l = ativos(),
    ids = ['k1', 'k2', 'k3'];
  if (!l.length) return;
  ids.forEach((i, n) => {
    const h =
      (n === 2 ? '<option value="">Nenhum</option>' : '') +
      [...l].sort((a, b) => a.t.localeCompare(b.t)).map(a => `<option value="${esc(a.t)}">${esc(a.t)}</option>`).join('');
    if ($(i).dataset.h !== h) {
      $(i).innerHTML = h;
      $(i).dataset.h = h;
    }
    const v = S.b.cmp[n];
    $(i).value = l.some(a => a.t === v) ? v : n === 2 ? '' : l[Math.min(n, l.length - 1)].t;
  });
  const F = ids
      .map(i => l.find(a => a.t === $(i).value))
      .filter(Boolean)
      .map(a => ({ ...a, pr: meuP(a) ?? a.p, dd: meuD(a) ?? a.d12 })),
    nd = 'Sem dado';
  const L = [
    ['Preço de 1 cota', a => brl(a.pr)],
    ['Rendeu em 12 meses', a => pct(Math.round((a.dd / a.pr) * 1e4) / 100)],
    [
      'No ritmo do último pagamento',
      a => (a.ult ? pct(Math.round(((a.ult * 12) / a.pr) * 1e4) / 100) + ' ao ano' : nd),
    ],
    ['Último pagamento', a => (a.ult ? brl3(a.ult) : nd)],
    ['P/VP', a => (a.vp ? (a.pr / a.vp).toLocaleString('pt-BR', { maximumFractionDigits: 2 }) : nd)],
    [
      'Variação do preço',
      a => {
        const x = varia(a);
        return x ? `${x.v > 0 ? '+' : ''}${pct(x.v)} em ${x.em}` : nd;
      },
    ],
    ['Tipo', a => (a.seg ? esc(a.seg) : nd)],
    ['R$ 1.000 compram', a => cotas(Math.floor(1000 / a.pr + 1e-9))],
    ['E rendem por mês', a => brl((Math.floor(1000 / a.pr + 1e-9) * a.dd) / 12)],
  ];
  $('kt').innerHTML =
    `<thead><tr><th scope="col"></th>${F.map(a => `<th scope="col">${esc(a.t)}</th>`).join('')}</tr></thead><tbody>${L.map(([n, f]) => `<tr><td>${n}</td>${F.map(a => `<td>${f(a)}</td>`).join('')}</tr>`).join('')}</tbody>`;
}
['k1', 'k2', 'k3'].forEach(
  (i, n) =>
    ($(i).onchange = () => {
      S.b.cmp[n] = $(i).value;
      compara();
      save();
    }),
);

// aceita o que versões anteriores salvaram (um cenário só, sem "cen")
function limpar(c, k) {
  const o = { ...structuredClone(NOVO), nome: 'Cenário ' + 'AB'[k] };
  for (const i of [...IDS, 'modo', 'hist']) if (typeof c?.[i] === 'string') o[i] = c[i];
  if (typeof c?.rjm === 'string') o.rjm = c.rjm;
  for (const l of ['anos', 'men'])
    o[l] = Object.fromEntries(
      Object.entries(c?.[l] || {})
        .filter(([a, v]) => +a > 0 && v)
        .map(([a, v]) => [a, String(v)]),
    );
  return o;
}
if (/^#(access_token|error)=|[&#]error_code=/.test(location.hash)) history.replaceState(null, '', '#inicio');
