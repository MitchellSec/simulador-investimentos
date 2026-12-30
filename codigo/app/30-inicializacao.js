// Abre o app com o que estava salvo

function start(d) {
  let o = d && (d.cen || d.ini != null) ? d : null;
  if (!o)
    try {
      o = JSON.parse(localStorage.getItem(KEY));
    } catch {}
  if (o && typeof o === 'object') {
    const l = Array.isArray(o.cen) && o.cen.length ? o.cen.slice(0, 2) : [o];
    S = {
      cen: l.map(limpar),
      cur: l[o.cur] ? o.cur : 0,
      view: o.view === 'm' ? 'm' : 'a',
      b: { ...zero().b, ...(o.b || {}) },
    };
    if (!Array.isArray(S.b.meus)) S.b.meus = [];
    if (!S.b.pr || typeof S.b.pr !== 'object') S.b.pr = {};
    if (!S.b.cart || typeof S.b.cart !== 'object') S.b.cart = {};
    if (!S.b.loc || typeof S.b.loc !== 'object') S.b.loc = {};
    if (!Array.isArray(S.b.cmp)) S.b.cmp = zero().b.cmp;
  }
  if (convidado()) {
    ANT = structuredClone({ loc: S.b.loc, cart: S.b.cart });
    let t = null;
    try {
      t = JSON.parse(sessionStorage.getItem(KEY));
    } catch {}
    if (t && typeof t === 'object') {
      const ob = x => (x && typeof x === 'object' ? x : {});
      S.b.loc = ob(t.loc);
      S.b.cart = ob(t.cart);
      if (t.tr) S.b.tr = t.tr;
    }
  }
  if (typeof o?.auto === 'string' && /^[\d.,]{1,20}$/.test(o.auto)) S.auto = o.auto;
  if (o?.antes && Array.isArray(o.antes.cen) && o.antes.cen.length)
    S.antes = { cen: o.antes.cen.slice(0, 2).map(limpar), cur: o.antes.cur ? 1 : 0 };
  abreLink();
  avisoLink();
  $('pdf').hidden = $('shr').hidden = !gTem();
  if (S.b.pc && !S.b.rf) S.b.rf = { ...RF0, cdb: S.b.pc.cdb || '110', lci: S.b.pc.lci || '90' };
  delete S.b.pc;
  rfCampos();
  fill();
  aba();
  cotacoes();
  ligar();
  taxas();
  moedas();
  versoes();
  cpChegou();
  if (S.b.cd) {
    $('cq').value = S.b.cd.q || '';
    $('cv').value = S.b.cd.v || '';
  }
  const ro = new ResizeObserver(draw);
  ro.observe($('svg'));
  new ResizeObserver(() => dvTela()).observe($('dv-sv'));
  new ResizeObserver(projecao).observe($('hsv'));
  new ResizeObserver(evolucao).observe($('esv'));
  new ResizeObserver(() => rendeu()).observe($('gsv'));
  new ResizeObserver(() => despesas()).observe($('dsp-sv'));
  new ResizeObserver(() => {
    if (TX) rendaFixa();
  }).observe($('rsv'));
}
