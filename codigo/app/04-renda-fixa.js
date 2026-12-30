// Taxas do dia e comparação de CDB, LCI, Tesouro e poupança

/* ---------- taxas de hoje e comparação ---------- */
let TX = null;
async function taxas() {
  try {
    TX = await (await fetch('taxas.json', { cache: 'no-store' })).json();
  } catch {}
  if (gTem())
    try {
      const r = await fetch('api/taxas');
      if (r.ok) {
        const j = await r.json();
        if (j.cdi > 0 && j.selic > 0 && j.poupanca > 0) TX = { ...j, cdiMes: { ...TX?.cdiMes, ...j.cdiMes } };
      }
    } catch {}
  poeAnos(TX?.minimo, TX?.inpcAno);
  if (trE().t) trab();
  taxasOk = true;
  if (!(TX?.cdi > 0)) {
    TX = null;
    $('txh').textContent = '';
    return rendaFixa();
  }
  $('txh').innerHTML =
    [
      ['CDI', taxaTxt(TX.cdi, 2), 'ao ano'],
      ['Selic', taxaTxt(TX.selic, 2), 'ao ano'],
      ['Poupança', taxaTxt(TX.poupanca, 4), 'ao mês'],
    ]
      .map(([n, v, p]) => `<span>${n}<b>${v}</b>${p}</span>`)
      .join('') + `<small>${esc(TX.fonte)}, ${dia(TX.consultado)}</small>`;
  rendaFixa();
  if (S.cen.some(c => c.txu === 'c')) render();
  if (pronto) {
    evolucao();
    objetivo();
  }
}
const taxaTxt = (v, c) => v.toLocaleString('pt-BR', { maximumFractionDigits: c }) + '%';
// 110% do CDI: a porcentagem vale sobre a taxa de cada dia útil, depois acumula no ano (252 dias)
const cdiAno = q => (Math.pow(1 + ((Math.pow(1 + TX.cdi / 100, 1 / 252) - 1) * q) / 100, 252) - 1) * 100;
// gráfico de barras empilhadas com dica ao tocar: usado na aba CDB e no histórico
const PG = {};
function pilha(id, tid, D, K, eixo) {
  const svg = $(id),
    W = svg.clientWidth,
    H = svg.clientHeight;
  if (!W || !D.length) return;
  const l = 64,
    b = 30,
    t = 10,
    w = W - l,
    h = H - b - t,
    tot = d => K.reduce((a, [k]) => a + Math.max(0, d[k]), 0),
    max = Math.max(...D.map(tot), 0.01);
  const raw = max / 4,
    p = 10 ** Math.floor(Math.log10(raw)),
    st = [1, 2, 2.5, 5, 10].map(x => x * p).find(x => x >= raw * (1 - 1e-9)),
    top = Math.ceil(max / st - 1e-9) * st,
    y = v => t + h - (v / top) * h,
    sl = w / D.length,
    bw = Math.min(sl * 0.72, 56),
    larg = Math.max(...D.map(d => d.n.length)) * 7 + 10,
    ev = Math.max(1, Math.ceil(larg / sl));
  let o = '';
  for (let v = 0; v <= top + st / 2; v += st)
    o += `<line x1="${l}" x2="${W}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${l - 10}" y="${y(v) + 4}" text-anchor="end">${v < 100 && st % 1 ? num(v) : short(v)}</text>`;
  D.forEach((d, i) => {
    const cx = l + sl * (i + 0.5),
      x = cx - bw / 2;
    let a = 0;
    const vis = K.filter(([k]) => d[k] > 0 && y(0) - y(d[k]) >= 0.5),
      ult = vis.at(-1);
    o += '<g>';
    vis.forEach(q => {
      const y0 = y(a) - (a ? 2 : 0),
        y1 = y(a + d[q[0]]),
        alt = Math.max(1, y0 - y1),
        r = q === ult ? 0 : 0;
      a += d[q[0]];
      o += `<path fill="var(${q[2]})" d="M${x} ${y0}V${y0 - alt + r}q0 ${-r} ${r} ${-r}H${x + bw - r}q${r} 0 ${r} ${r}V${y0}Z"/>`;
    });
    o += '</g>';
    if ((D.length - 1 - i) % ev === 0) o += `<text x="${cx}" y="${H - 6}" text-anchor="middle">${d.n}</text>`;
  });
  o += `<text x="0" y="${H - 6}">${eixo}</text>`;
  const novo = !PG[id],
    igual = PG[id]?.o === o;
  PG[id] = { l, sl, D, K, W, tot, o };
  // desenho igual ao que já está na tela: não mexe, para não fechar as informações que a pessoa está lendo
  if (igual) return;
  svg.innerHTML = o;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  $(tid).hidden = true;
  if (!novo) return;
  const some = () => {
      $(tid).hidden = true;
      svg.querySelectorAll('g').forEach(g => (g.style.opacity = 1));
    },
    mostra = e => {
      const g = PG[id],
        i = Math.floor((e.clientX - svg.getBoundingClientRect().left - g.l) / g.sl),
        d = g.D[i],
        T = $(tid);
      if (!d) return some();
      svg.querySelectorAll('g').forEach((q, k) => (q.style.opacity = k === i ? 1 : 0.55));
      T.innerHTML =
        `<b>${d.t}</b>` +
        [...g.K.filter(([k]) => d[k] > 0).map(([k, n]) => [n, d[k]]), ['Total', g.tot(d)]]
          .map(([a, v]) => `<div><span>${a}</span><b>${brl(v)}</b></div>`)
          .join('');
      T.hidden = false;
      const cx = g.l + g.sl * (i + 0.5);
      T.style.left = Math.max(0, Math.min(g.W - T.offsetWidth, cx > g.W / 2 ? cx - g.sl / 2 - T.offsetWidth - 8 : cx + g.sl / 2 + 8)) + 'px';
    };
  sonda(svg, mostra, some);
}
// aba CDB: estado em S.b.rf
const RF0 = { h: '0', t: 'cdb', cdb: '110', lci: '90', ri: '1.000,00', ra: '300,00', rp: '5', rpu: 'a' },
  rfE = () => (S.b.rf = { ...RF0, ...(S.b.rf || {}) }),
  RN = { cdb: 'CDB', lci: 'LCI ou LCA', tes: 'Tesouro Selic', pou: 'Poupança' };
const RQ = { cdb: [100, 110, 120], lci: [85, 90, 95] },
  mesDaTaxa = a => Math.pow(1 + a / 100, 1 / 12) - 1;
const impRf = (t, ini, A, i, m) =>
  t === 'cdb' || t === 'tes' ? imposto(ini, A, i, m) : t === 'lci' ? impostoLci(ini, A, i, m, hoje()) : 0;
function rfConta(t, q, ini, A, meses) {
  // A: aporte de cada ano. Valor final já sem imposto e custódia
  const i = t === 'pou' ? TX.poupanca / 100 : mesDaTaxa(t === 'tes' ? TX.selic : cdiAno(q)),
    s = simular({ inicial: ini, aportes: A, taxaMes: i, meses, inflacao: 0, ir: false }).at(-1),
    imp = impRf(t, ini, A, i, meses),
    cus = t === 'tes' ? custodia(ini, A, i, meses) : 0;
  return { A, v: s.saldo - imp - cus, inv: s.investido, juros: s.ganho, imp, cus, i };
}
function rfCampos() {
  const e = rfE();
  ['ri', 'ra', 'rp', 'rpu'].forEach(k => ($(k).value = e[k]));
  $('rq').value = e[e.t] || '';
}
// tabelas com "Ano a ano" e "Mês a mês": a escolha de cada uma fica em S.b.tv
const vista = (k, p) => {
  const v = S.b.tv?.[k] || p;
  document.querySelectorAll(`[data-tv=${k}]`).forEach(b => b.setAttribute('aria-pressed', b.dataset.v === v));
  return v === 'm';
};
const poeTab = (id, T) =>
  ($(id).innerHTML = `<thead><tr>${T[0].map(x => `<th scope="col">${x}</th>`).join('')}</tr></thead><tbody>${T.slice(1)
    .map(l => `<tr>${l.map(x => `<td>${x}</td>`).join('')}</tr>`)
    .join('')}</tbody>`);
let rfTab = null;
function tabRf(t, ini, x, L) {
  // só monta aberta: em prazos longos são até 720 linhas
  const mes = vista('r', 'a');
  if (!$('rfd').open) return;
  const imp = t !== 'pou',
    cus = t === 'tes',
    at = L.filter((l, i) => mes || l.m % 12 === 0 || i === L.length - 1);
  poeTab('rtb', [
    [
      mes ? 'Mês' : 'Ano',
      'Aporte por mês',
      mes ? 'Juros do mês' : 'Juros do ano',
      'Total investido',
      'Total em juros',
      ...(imp ? ['Saldo bruto', 'Imposto no resgate'] : []),
      ...(cus ? ['Custódia'] : []),
      imp ? 'Saldo líquido' : 'Saldo',
    ],
    ...at.map((l, k) => {
      const i = impRf(t, ini, x.A, x.i, l.m),
        c = cus ? custodia(ini, x.A, x.i, l.m) : 0;
      return [
        mes || l.m % 12 === 0 ? (mes ? l.m : l.m / 12) : `Mês ${l.m}`,
        brl(l.aporte),
        brl(l.ganho - (k ? at[k - 1].ganho : 0)),
        brl(l.investido),
        brl(l.ganho),
        ...(imp ? [brl(l.saldo), brl(i)] : []),
        ...(cus ? [brl(c)] : []),
        brl(l.saldo - i - c),
      ];
    }),
  ]);
}
$('rfd').addEventListener('toggle', () => rfTab?.());
function rendaFixa() {
  const e = rfE(),
    pct = e.t === 'cdb' || e.t === 'lci';
  document.querySelectorAll('[data-rt]').forEach(b => b.setAttribute('aria-pressed', b.dataset.rt === e.t));
  $('rqb').hidden = !pct;
  if (pct) {
    const q = ler(e[e.t], 1);
    $('oq').innerHTML = RQ[e.t]
      .map(x => `<button type="button" class="lnk" data-q="${x}" aria-pressed="${q === x}">${x}%</button>`)
      .join('');
  }
  const k = e.h + '|' + TEM.ok + JSON.stringify(TEM.por);
  if ($('rjb').dataset.k !== k) {
    $('rjb').dataset.k = k;
    const a = document.activeElement?.dataset?.rx;
    $('rjb').innerHTML = escolhas(e.h, 'rx', FIXA);
    if (a) $('rjb').querySelector(`[data-rx=${a}]`)?.focus();
  }
  const ja = jaDe(e.h, FIXA),
    ini0 = ler(e.ri) ?? 0,
    ini = ini0 + ja,
    ap = ler(e.ra) ?? 0,
    pz = ler(e.rp, 1),
    meses = Math.round(e.rpu === 'a' ? pz * 12 : pz),
    a = ler(e.cdb, 1),
    b = ler(e.lci, 1),
    ruim = x => !(x > 0) || x > 300;
  const J = ajuste('r', isNaN(ap) ? 0 : ap, meses >= 1 && meses <= 720 ? Math.ceil(meses / 12) : 0);
  const erro = !TX
    ? 'Não consegui buscar as taxas. Recarregue a página.'
    : isNaN(ini) || isNaN(ap) || ini0 > 1e9 || ap > 1e8
      ? 'Confira os valores: use só números, como 1.500,00.'
      : !(meses >= 1 && meses <= 720)
        ? 'Informe um prazo de até 60 anos.'
        : pct && ruim(e.t === 'cdb' ? a : b)
          ? 'Informe a porcentagem do CDI, como 100 ou 92,5.'
          : '';
  $('rfe').textContent = TX || taxasOk ? erro : '';
  $('rfr').hidden = $('rfd').hidden = $('rfx').hidden = !!(erro || J.erro);
  if (erro || J.erro) return;
  const qa = ruim(a) ? 100 : a,
    qb = ruim(b) ? 90 : b,
    x = rfConta(e.t, e.t === 'cdb' ? qa : qb, ini, J.A, meses);
  $('rw').textContent = `Valor ${x.imp ? 'líquido' : 'final'} em ${prazo(meses)}`;
  $('rt').textContent = brl(x.v);
  const dj = J.muda
    ? x.v -
      rfConta(
        e.t,
        e.t === 'cdb' ? qa : qb,
        ini,
        J.A.map(() => ap),
        meses,
      ).v
    : 0;
  $('rg').textContent =
    Math.abs(dj) >= 0.005
      ? `São ${brl(Math.abs(dj))} a ${dj > 0 ? 'mais' : 'menos'} do que mantendo ${brl(ap)} por mês até o fim.`
      : '';
  $('ob4').textContent = ja ? brl(ja) : '';
  $('rff2').innerHTML = [
    ...(ja
      ? [
          ['Já tem guardado', brl(ja), '--ja'],
          ['Dinheiro novo', brl(x.inv - ja), '--mint'],
        ]
      : [['Total investido', brl(x.inv), '--mint']]),
    ['Juros ganhos', brl(x.juros), '--lime'],
    ...(x.imp ? [['Imposto', '− ' + brl(x.imp)]] : []),
    ...(x.cus >= 0.005 ? [['Custódia', '− ' + brl(x.cus)]] : []),
    ['Equivale a', taxaTxt((Math.pow(1 + x.i, 12) - 1) * 100, 2) + ' ao ano'],
  ]
    .map(([l, v, c]) => `<div><span>${c ? `<i style="background:var(${c})"></i>` : ''}${l}</span><b>${v}</b></div>`)
    .join('');
  const S2 = simular({ inicial: ini, aportes: x.A, taxaMes: x.i, meses, inflacao: 0, ir: false }),
    por = meses <= 24 ? 1 : 12,
    D = S2.filter((l, i) => (i + 1) % por === 0 || i === meses - 1).map(l => ({
      n: por === 1 ? String(l.m) : String(Math.ceil(l.m / 12)),
      t: por === 1 ? `Mês ${l.m}` : l.m % 12 ? `Mês ${l.m}` : `Fim do ano ${l.m / 12}`,
      ja,
      novo: l.investido - ja,
      jur: l.ganho,
    }));
  pilha(
    'rsv',
    'rtip',
    D,
    [
      ['ja', 'Já tinha', '--ja'],
      ['novo', ja ? 'Dinheiro novo' : 'Investido', '--mint'],
      ['jur', 'Juros', '--lime'],
    ],
    por === 1 ? 'Mês' : 'Ano',
  );
  rfTab = () => tabRf(e.t, ini, x, S2);
  rfTab();
  const L = [
      ['cdb', `${taxaTxt(qa, 2)} do CDI, com imposto`, qa],
      [
        'lci',
        `${taxaTxt(qb, 2)} do CDI, ${hoje() < LCI_DESDE ? '5% de imposto a partir de 2027' : 'com 5% de imposto'}`,
        qb,
      ],
      ['tes', `${taxaTxt(TX.selic, 2)} ao ano, com imposto`],
      ['pou', `${taxaTxt(TX.poupanca, 4)} ao mês, sem imposto`],
    ]
      .map(([t, d, q]) => [t, d, rfConta(t, q, ini, J.A, meses)])
      .sort((m, n) => n[2].v - m[2].v),
    m = L[0],
    u = L.at(-1);
  $('ow').textContent =
    m[2].v - u[2].v < 0.005
      ? 'Informe um valor para comparar.'
      : `${RN[m[0]]} rende ${brl(m[2].v - u[2].v)} a mais que ${u[0] === 'pou' ? 'a poupança' : RN[u[0]]} em ${prazo(meses)}.`;
  $('ob').innerHTML = L.map(
    ([t, d, f], k) =>
      `<div class="og${k ? '' : ' m'}"><span>${RN[t]}${t === e.t ? ' (sua escolha)' : ''}</span><b>${brl(f.v)}</b><div><i style="width:${m[2].v ? (f.v / m[2].v) * 100 : 0}%"></i></div><small>${d}, rende ${brl(f.v - f.inv)}</small></div>`,
  ).join('');
  $('rfq').hidden = !pct;
  if (pct) {
    const at = e.t === 'cdb' ? qa : qb,
      Q = [...new Set([...(e.t === 'cdb' ? [90, 100, 110, 120, 130] : [80, 85, 90, 95, 100]), at])].sort(
        (m, n) => m - n,
      );
    $('rqt').innerHTML =
      `<thead><tr><th scope="col">${RN[e.t]}</th><th scope="col">Rende</th><th scope="col">Valor final</th></tr></thead><tbody>${Q.map(
        q => {
          const f = rfConta(e.t, q, ini, J.A, meses);
          return `<tr${q === at ? ' class="on"' : ''}><td>${taxaTxt(q, 2)} do CDI</td><td>${brl(f.v - f.inv)}</td><td>${brl(f.v)}</td></tr>`;
        },
      ).join('')}</tbody>`;
  }
}
let taxasOk = false;
$('rff').addEventListener('submit', e => e.preventDefault());
$('rff').addEventListener('input', e => {
  const x = rfE(),
    k = e.target.id;
  if (e.target.dataset.rx) x.h = liga(x.h, e.target.dataset.rx, e.target.checked);
  else if (k === 'rq') x[x.t] = e.target.value;
  else x[k] = e.target.value;
  rendaFixa();
  save();
});
$('rff').addEventListener('focusout', e => {
  if (!['ri', 'ra'].includes(e.target.id)) return;
  const v = ler(e.target.value);
  if (v != null && !isNaN(v)) {
    rfE()[e.target.id] = e.target.value = num(v);
    save();
  }
});
$('rff').addEventListener('click', e => {
  const { rt, q } = e.target.dataset,
    x = rfE();
  if (rt) x.t = rt;
  else if (q) x[x.t] = q;
  else return;
  rfCampos();
  rendaFixa();
  save();
});
$('rgr').onclick = () => {
  const e = rfE();
  vaiPara('inv', () => {
    trocaTipo(e.t[0]);
    modoJ(null);
    $('jv').value = e.ri;
    $('jt').value =
      e.t === 'pou'
        ? String(TX.poupanca).replace('.', ',')
        : e.t === 'tes'
          ? String(TX.selic).replace('.', ',')
          : e[e.t];
    $('jtu').value = e.t === 'pou' ? 'm' : e.t === 'tes' ? 'a' : 'c';
    abreForm('jf').scrollIntoView({ block: 'center' });
    $('jv').focus({ preventScroll: true });
  });
};
