// Evolução do patrimônio e próximos dividendos

/* evolução: refaz a carteira em cada fim de mês a partir dos registros */
const mesDe = d => d.slice(0, 7),
  fimMes = m => {
    const [a, b] = m.split('-').map(Number);
    return iso(new Date(a, b, 0));
  };
function pontos() {
  const O = ops(),
    G = [...STO.guardado.values()],
    D = [...O.map(o => o.data), ...G.map(g => g.data)].filter(Boolean).sort();
  if (!D.length) return [];
  const h = hoje(),
    ds = [D[0]];
  for (let m = mesDe(D[0]); m <= mesDe(h);) {
    const f = fimMes(m);
    if (f > ds.at(-1) && f < h) ds.push(f);
    const [a, b] = m.split('-').map(Number);
    m = iso(new Date(a, b, 1)).slice(0, 7);
  }
  if (h > ds.at(-1)) ds.push(h);
  return ds.slice(-37).map(d => {
    const px = STO.config.get('px-' + mesDe(d)) || {};
    let fii = 0,
      custo = 0;
    for (const c of posicoes(O.filter(o => o.data <= d)).m.values()) {
      const p = d === h ? hojeP(c.t) || c.pm : +px[c.t] || c.pm;
      fii += c.q * p;
      custo += c.q * c.pm;
    }
    const g = G.filter(x => x.data <= d),
      jur = soma(g, x => Math.max(0, saldoEm(x, d))),
      pos = soma(
        g,
        x =>
          x.v -
          soma(
            x.rs.filter(r => r.data <= d),
            r => r.v,
          ),
      );
    return { d, vale: d === h && TEM.ok ? TEM.vale : fii + jur, pos: Math.max(0, custo + pos) };
  });
}
// Quanto rendeu 100% do CDI entre duas datas: meses fechados pela série do Banco Central, mês atual pela taxa de hoje
function cdiFator(de, ate) {
  let f = 1;
  for (let d = de; d < ate;) {
    const m = mesDe(d),
      fm = fimMes(m),
      [a, b] = m.split('-').map(Number),
      prox = iso(new Date(a, b, 1)),
      x = prox < ate ? prox : ate,
      n = +fm.slice(8),
      v = TX.cdiMes?.[m];
    if (
      v == null &&
      m <
        Object.keys(TX.cdiMes || {})
          .sort()
          .at(-1)
    )
      return null;
    f *= v != null ? Math.pow(1 + v / 100, dias(d, x) / n) : Math.pow(1 + TX.cdi / 100, dias(d, x) / 365);
    d = x;
  }
  return f;
}
function contraCdi() {
  const O = ops(),
    G = [...STO.guardado.values()];
  if (!TX || O.some(o => !o.data)) return null;
  const F = [
    ...O.map(o => [o.data, o.tp === 'V' ? -o.q * o.v : o.q * o.v]),
    ...G.flatMap(g => [[g.data, g.v], ...g.rs.map(r => [r.data, -r.v])]),
    ...[...STO.proventos.values()].map(p => [p.data, -p.v]),
  ];
  if (!F.length) return null;
  const ini = F.map(x => x[0]).sort()[0];
  if (dias(ini, hoje()) < 30) return { cedo: true };
  const ms = Object.keys(TX.cdiMes || {}).sort();
  if (!ms.length || mesDe(ini) < ms[0]) return null;
  let t = 0;
  for (const [d, v] of F) {
    const f = cdiFator(d, hoje());
    if (f == null) return null;
    t += v * f;
  }
  return { t };
}
let egeo = null;
function evolucao() {
  const P = pontos();
  $('evs').hidden = !P.length;
  if (!P.length) return;
  const ok = P.length > 1,
    u = P.at(-1);
  $('evg').hidden = !ok;
  $('evv').hidden = ok;
  const c = contraCdi(),
    x = c && !c.cedo ? TEM.vale - c.t : 0;
  $('evc').hidden = !ok || !c;
  if (c)
    $('evc').innerHTML = c.cedo
      ? '<p style="margin:0">A comparação com o CDI aparece quando seu primeiro registro completar 30 dias.</p>'
      : `<p style="margin:0"><strong>Sua carteira e o CDI</strong></p><p style="margin:6px 0 0">Você tem ${brl(TEM.vale)}. Com as mesmas entradas e saídas a 100% do CDI, teria ${brl(Math.max(0, c.t))}. ${Math.abs(x) < 0.005 ? 'É o mesmo valor.' : `Sua carteira está <strong class="${cl(x)}">${brl(Math.abs(x))} ${x > 0 ? 'acima' : 'abaixo'} do CDI</strong>.`}</p><p class="hint" style="margin-top:6px">Antes do imposto. Os dividendos que você registrou contam como dinheiro que saiu da carteira.</p>`;
  if (!ok) return;
  const g = u.vale - u.pos;
  $('evf').innerHTML = [
    ['Vale hoje', brl(u.vale), '--lime'],
    ['Você colocou', brl(u.pos), '--mint'],
    ['Diferença', `<span class="${cl(g)}" style="font:inherit;display:inline">${sinal(g)}</span>`],
  ]
    .map(([l, v, k]) => `<div><span>${k ? `<i style="background:var(${k})"></i>` : ''}${l}</span><b>${v}</b></div>`)
    .join('');
  const nome = p => dia2(p.d);
  const em_ = vista('e', 'm');
  poeTab('etb', [
    ['Data', 'Você colocou', 'Valia', 'Diferença'],
    ...P.filter((p, i) => em_ || P[i + 1]?.d.slice(0, 4) !== p.d.slice(0, 4))
      .reverse()
      .map(p => [nome(p), brl(p.pos), brl(p.vale), sinal(p.vale - p.pos)]),
  ]);
  const svg = $('esv'),
    W = svg.clientWidth,
    H = svg.clientHeight;
  if (!W) return;
  const l = 64,
    b = 30,
    t = 10,
    w = W - l - 10,
    h = H - b - t,
    max = Math.max(...P.map(p => Math.max(p.vale, p.pos)), 1),
    raw = max / 4,
    p10 = 10 ** Math.floor(Math.log10(raw)),
    st = [1, 2, 2.5, 5, 10].map(z => z * p10).find(z => z >= raw),
    top = Math.ceil(max / st - 1e-9) * st,
    T0 = +new Date(P[0].d),
    T1 = +new Date(u.d),
    X = p => l + ((+new Date(p.d) - T0) / (T1 - T0)) * w,
    y = v => t + h - (v / top) * h;
  let o = '';
  for (let v = 0; v <= top + st / 2; v += st)
    o += `<line x1="${l}" x2="${W}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${l - 10}" y="${y(v) + 4}" text-anchor="end">${short(v)}</text>`;
  const linha = (k, c) =>
    `<path fill="none" stroke="var(${c})" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" d="M${P.map(p => X(p) + ' ' + y(p[k])).join('L')}"/>`;
  o +=
    linha('pos', '--mint') +
    linha('vale', '--lime') +
    `<circle cx="${X(u)}" cy="${y(u.vale)}" r="5" fill="var(--lime)" stroke="var(--bg)" stroke-width="2"/><g id="eg"></g>`;
  let ult = -1e9;
  P.forEach((p, i) => {
    const s = i === P.length - 1 ? 'Hoje' : p.d.slice(5, 7) + '/' + p.d.slice(2, 4),
      fim = i === P.length - 1,
      cx = X(p),
      a = fim ? 'end' : i ? 'middle' : 'start',
      e = fim ? cx - 32 : i ? cx - 18 : cx;
    if (e < ult + 10 || (!fim && (X(u) - cx < 62 || (i && mesDe(p.d) === mesDe(P[0].d))))) return;
    o += `<text x="${fim ? W : cx}" y="${H - 6}" text-anchor="${a}">${s}</text>`;
    ult = fim ? W : i ? cx + 18 : cx + 36;
  });
  svg.innerHTML = o;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  egeo = { P, X, y, W, t, h };
  $('etip').hidden = true;
}
const etip = e => {
  if (!egeo) return;
  const { P, X, y, W, t, h } = egeo,
    x = e.clientX - $('esv').getBoundingClientRect().left,
    p = P.reduce((a, b) => (Math.abs(X(b) - x) < Math.abs(X(a) - x) ? b : a)),
    T = $('etip');
  $('eg').innerHTML =
    `<line x1="${X(p)}" x2="${X(p)}" y1="${t}" y2="${t + h}" stroke="var(--mut)"/><circle cx="${X(p)}" cy="${y(p.pos)}" r="4.5" fill="var(--mint)" stroke="var(--bg)" stroke-width="2"/><circle cx="${X(p)}" cy="${y(p.vale)}" r="4.5" fill="var(--lime)" stroke="var(--bg)" stroke-width="2"/>`;
  T.innerHTML =
    `<b>${dia2(p.d)}</b>` +
    [
      ['Você colocou', brl(p.pos)],
      ['Valia', brl(p.vale)],
      ['Diferença', sinal(p.vale - p.pos)],
    ]
      .map(([a, v]) => `<div><span>${a}</span><b>${v}</b></div>`)
      .join('');
  T.hidden = false;
  T.style.left = Math.max(0, Math.min(W - 230, X(p) > W / 2 ? X(p) - 242 : X(p) + 12)) + 'px';
};
sonda($('esv'), etip, () => {
  $('etip').hidden = true;
  if ($('eg')) $('eg').innerHTML = '';
});
// guarda o preço dos fundos da pessoa uma vez por mês e atualiza se mudar
let fotoT = 0;
function foto() {
  clearTimeout(fotoT);
  fotoT = setTimeout(async () => {
    if (!pronto || !CART.size || !BD.ativos.length) return;
    const id = 'px-' + mesDe(hoje()),
      v = STO.config.get(id) || {},
      n = {};
    for (const t of CART.keys()) {
      const p = hojeP(t);
      if (p > 0) n[t] = p;
    }
    if (Object.keys(n).some(t => +v[t] !== n[t]))
      try {
        await grava('config', id, { ...v, ...n });
      } catch {}
  }, 2500);
}
/* próximos rendimentos */
function agenda() {
  const h = hoje(),
    lim = iso(new Date(Date.now() + 31 * 864e5)),
    L = [...CART.values()]
      .map(c => {
        const a = achar(c.t),
          p = String(a?.pag || '')
            .split('/')
            .map(Number);
        if (!(a?.ult > 0) || p.length !== 3) return null;
        let y = p[2],
          m = p[1] - 2,
          d;
        do {
          m++;
          d = iso(new Date(y, m, Math.min(p[0], new Date(y, m + 1, 0).getDate())));
        } while (d < h);
        return { t: c.t, q: c.q, u: a.ult, d, v: c.q * a.ult };
      })
      .filter(Boolean)
      .sort((a, b) => (a.d < b.d ? -1 : 1));
  $('agd').hidden = !L.length;
  $('dvlt').textContent = L.length
    ? `Próximo: cerca de ${brl(L[0].v)}, em ${dia2(L[0].d)}`
    : STO.proventos.size
      ? 'O que você já recebeu'
      : 'Registre o que os fundos pagaram';
  if (!L.length) return;
  const s = L.filter(x => x.d <= lim);
  $('agt').innerHTML =
    `Nos próximos 30 dias, seus fundos podem pagar cerca de <strong class="up">${brl(soma(s, x => x.v))}</strong>.`;
  $('agl').innerHTML = L.map(
    x =>
      `<div class="li"><b>${esc(x.t)}</b><b class="up">${brl(x.v)}</b><span>Por volta de ${dia2(x.d)}, ${cotas(x.q)} × ${brl3(x.u)}</span></div>`,
  ).join('');
}
