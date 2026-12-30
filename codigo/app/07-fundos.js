// Fundos imobiliários: lista, preços, gráfico e simulador

/* ---------- bolsa de valores ---------- */
let BD = { ativos: [] },
  ov = {};
const BID = ['bini', 'bapo', 'banos', 'bval', 'bq'],
  ativos = () => [...BD.ativos, ...S.b.meus.filter(m => !BD.ativos.some(a => a.t === m.t))];
const hoje = () => {
    const d = new Date();
    return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(x => String(x).padStart(2, '0')).join('-');
  },
  dia = x => String(x).split('-').reverse().join('/');
const meuP = a => {
    const v = ler(S.b.pr[a.t]?.bp);
    return v > 0 ? v : null;
  },
  meuD = a => {
    const v = ler(S.b.pr[a.t]?.bd);
    return v != null && !isNaN(v) ? v : null;
  };
const sel = () => ativos().find(a => a.t === S.b.sel) || ativos()[0];
function simularBolsa({ preco, d12, inicial, aportes, meses, valorizacao, reinvestir, tenho = 0 }) {
  const dy = d12 / preco / 12,
    g = Math.pow(1 + valorizacao, 1 / 12);
  let p = preco,
    novas = Math.floor(inicial / p + 1e-9),
    caixa = inicial - novas * p,
    cotas = tenho + novas, // tenho: cotas que a pessoa já tem deste fundo. "investido" conta só o dinheiro novo
    recebido = 0,
    investido = inicial;
  const linhas = [{ m: 0, p, cotas, caixa, recebido, investido, renda: cotas * p * dy, total: tenho * p + inicial }];
  for (let m = 1; m <= meses; m++) {
    p *= g;
    const r = cotas * p * dy;
    recebido += r;
    if (reinvestir) caixa += r;
    const aporte = doMes(aportes, m);
    caixa += aporte;
    investido += aporte;
    const c = Math.floor(caixa / p + 1e-9);
    cotas += c;
    caixa -= c * p;
    linhas.push({ m, p, cotas, caixa, recebido, investido, renda: cotas * p * dy, total: cotas * p + caixa });
  }
  return linhas;
}
// Somar o que já tenho: a escolha é de cada fundo e só entram as cotas dele, nunca de outro fundo ou da renda fixa
const temDe = t => CART.get(t)?.q || 0,
  somaDe = t => (S.b.bs?.[t] ? temDe(t) : 0);
function jaTenhoFundo(a, p) {
  const q = temDe(a.t),
    v = brl(q * p),
    k = [a.t, q, v, !!S.b.bs?.[a.t], TEM.ok].join('|');
  $('ob5').textContent = somaDe(a.t) ? v : '';
  if ($('bjb').dataset.k === k) return;
  const foco = document.activeElement?.id === 'bsj';
  $('bjb').dataset.k = k;
  $('bjb').innerHTML = !TEM.ok
    ? '<p class="hint">Carregando seus registros…</p>'
    : q
      ? `<div class="esc"><label><input type="checkbox" id="bsj"${S.b.bs?.[a.t] ? ' checked' : ''}><span>Minhas ${nc(q)} ${uni(a, q)} de ${esc(a.t)}</span><b>${v}</b></label></div><p class="hint">Entram junto com o valor inicial. Só conta o que você tem de ${esc(a.t)}: outros fundos e o CDB ficam de fora, e cada fundo guarda a própria escolha.</p>`
      : `<p class="hint">Você não tem ${esc(a.t)} na carteira. <a href="#carteira" data-bjr>Registrar uma compra</a></p>`;
  if (foco) $('bsj')?.focus();
}
const nc = v => v.toLocaleString('pt-BR'),
  uni = (a, n) => (a.tipo === 'Ação' ? (n === 1 ? 'ação' : 'ações') : n === 1 ? 'cota' : 'cotas');
// Variação do preço: a do banco quando já cobre um ano; antes disso, a do arquivo ou a do período que houver
function varia(a) {
  const m = Math.round((a.varDias || 0) / 30.4);
  if (a.v12 != null && a.varDias < 345) return { v: a.v12, em: '12 meses' };
  if (a.var != null) return { v: a.var, em: m >= 11 ? '12 meses' : `${m} meses` };
  return a.v12 != null ? { v: a.v12, em: '12 meses' } : null;
}
// Busca e filtro da lista. Os tipos parecidos ficam no mesmo botão
const GRUPOS = [
  ['', 'Todos'],
  ['papel', 'Papel', /papel/i],
  ['log', 'Logística', /log[ií]stica/i],
  ['shop', 'Shoppings', /shopping/i],
  ['esc', 'Escritórios', /escrit[óo]rio|ag[êe]ncia/i],
  ['tij', 'Tijolo misto', /tijolo/i],
  ['out', 'Outros'],
];
const FL = { q: '', g: '' },
  grupoDe = a => GRUPOS.find(g => g[2]?.test(a.seg || ''))?.[0] || 'out';
function lista() {
  const q = semAc(FL.q).trim(),
    l = ativos()
      .filter(a => (!FL.g || grupoDe(a) === FL.g) && (!q || q.split(/\s+/).every(x => semAc(`${a.t} ${a.n || ''} ${a.seg || ''}`).includes(x))))
      .sort((a, b) => !!temDe(b.t) - !!temDe(a.t)); // os que a pessoa já tem vêm primeiro
  $('lft').innerHTML = GRUPOS.map(([k, n]) => `<button type="button" data-fg="${k}" aria-pressed="${FL.g === k}">${n}</button>`).join('');
  $('lqt').textContent = l.length ? `${l.length} ${l.length === 1 ? 'fundo' : 'fundos'}` : 'Nenhum fundo encontrado. Se ele existe na bolsa, toque em Adicionar fundo.';
  $('lista').innerHTML = l
    .map(a => {
      const p = meuP(a) ?? a.p,
        d = meuD(a) ?? a.d12;
      return `<button type="button" class="at" data-t="${esc(a.t)}" aria-pressed="${a.t === sel().t}"><span><b style="color:var(--ink)">${esc(a.t)}</b><span>${esc(a.n || 'Adicionado por você')}</span>${a.seg || temDe(a.t) ? `<span>${esc(a.seg || '')}${temDe(a.t) ? (a.seg ? ', ' : '') + '<span class="meu">você tem</span>' : ''}</span>` : ''}</span><span><b style="color:var(--ink)">${brl(p)}</b><span>${meuP(a) != null ? '<span class="meu">seu preço</span>, ' : ''}${a.dv && meuD(a) == null ? '≈ ' : ''}${((d / p) * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}% ao ano</span></span></button>`;
    })
    .join('');
}
function bolsa() {
  compara();
  const a = sel();
  if (!a) return;
  ov = S.b.pr[a.t] || {};
  lista();
  const base = BD.ativos.some(x => x.t === a.t);
  $('bem').textContent = ov.em
    ? `Você atualizou em ${dia(ov.em)}. O valor original era ${brl(a.p)}.`
    : base
      ? auto && !a.em
        ? `Preço de ${dia(BD.consultado)}. Se mudou, digite o valor de hoje.` // só neste fundo o preço novo ainda não chegou
        : ''
      : 'Preço que você cadastrou. Se estiver desatualizado, digite o valor de hoje.';
  $('bem').hidden = !$('bem').textContent;
  $('bor').hidden = !ov.em;
  grafB();
  $('bt').textContent = 'Simular ' + a.t;
  $('bx').hidden = !S.b.meus.some(m => m.t === a.t) || BD.ativos.some(x => x.t === a.t);
  {
    const md = a.d12 / 12,
      baixo = a.ult > 0 && a.ult < md * 0.9 && ov.bd == null;
    // preço em queda forte aumenta a porcentagem de rendimento sem o fundo pagar mais
    const vr = varia(a),
      caiu = vr && vr.v <= -20;
    $('bdv').hidden = !baixo && !caiu;
    $('bdv').textContent =
      (caiu
        ? `O preço caiu ${pct(Math.abs(vr.v))} em ${vr.em}. Isso faz o rendimento parecer maior do que é: veja o motivo da queda antes de contar com essa renda. `
        : '') +
      (!baixo ? '' : `O último pagamento (${brl3(a.ult)}) foi menor que a média de 12 meses (${brl3(md)}). A renda pode ficar abaixo da simulação: no ritmo atual, seriam ${brl(a.ult * 12)} por ano. Você pode usar esse valor em "Pagou em 12 meses".`);
  }
  const inteiro = a.tipo === 'Ação';
  document.querySelector('label[for=bp]').textContent = inteiro ? 'Preço da ação' : 'Preço da cota';
  const bad = {},
    n = (id, max, obr, taxa, src = S.b) => {
      const v = ler(src[id], taxa);
      if (v == null) {
        if (obr) bad[id] = 1;
        return 0;
      }
      if (isNaN(v) || v > max) {
        bad[id] = 1;
        return 0;
      }
      return v;
    };
  const val = String(S.b.bval || '').trim(),
    neg = /^[-−]/.test(val),
    ini = n('bini', 1e9),
    ap = n('bapo', 1e8),
    bm = S.b.bpu === 'm', // prazo em meses
    an = Math.round(n('banos', bm ? 480 : 40, 1, 1)),
    meses = bm ? an : an * 12,
    vz = n('bval', neg ? 90 : 100, 0, 1, { bval: val.replace(/^[-−]/, '') }) * (neg ? -1 : 1);
  const p = ov.bp != null ? n('bp', 1e6, 1, 0, ov) : a.p,
    d = ov.bd != null ? n('bd', 1e6, 0, 0, ov) : a.d12;
  if (!(p > 0)) bad.bp = 1;
  jaTenhoFundo(a, p > 0 ? p : a.p);
  const tenho = somaDe(a.t);
  if (an < 1) bad.banos = 1;
  const q = n('bq', 1e8);
  for (const i of [...BID, 'bp', 'bd']) {
    $(i).closest('.f').classList.toggle('bad', !!bad[i]);
    $(i).setAttribute('aria-invalid', !!bad[i]);
  }
  const J = ajuste('b', ap, bad.banos ? 0 : an, bm ? 1 : 12);
  $('be').textContent = bad.banos
    ? `Informe um prazo de 1 a ${bm ? '480 meses' : '40 anos'}.`
    : Object.keys(bad).length
      ? 'Confira o campo marcado: use só números, como 1.500,00.'
      : '';
  if (Object.keys(bad).length || J.erro) return;
  const L = simularBolsa({
      preco: p,
      d12: d,
      inicial: ini,
      aportes: J.A,
      meses,
      valorizacao: vz / 100,
      reinvestir: S.b.bre,
      tenho,
    }),
    f = L.at(-1),
    z = L[0],
    cu = d / 12;
  if (q && cu > 0) {
    const c = Math.ceil(q / cu - 1e-9);
    $('bqr').textContent =
      `Para receber ${brl(q)} por mês hoje, você precisaria de ${nc(c)} ${uni(a, c)}: ${brl(c * p)}.` +
      (!tenho ? '' : tenho >= c ? ' Você já tem o bastante.' : olho ? '' : ` Faltam ${nc(c - tenho)}, que custam ${brl((c - tenho) * p)}.`);
  } else
    $('bqr').textContent =
      cu > 0 ? 'Informe um valor para ver quantas cotas precisa ter.' : 'Este fundo não pagou nada em 12 meses.';
  $('bw').textContent = `Renda mensal em ${prazo(meses)}`;
  $('btot').textContent = brl(f.renda);
  $('bg').textContent = tenho
    ? `Hoje, as que você tem${z.cotas > tenho ? ` e mais ${nc(z.cotas - tenho)} compradas com ${brl(ini)}` : ''} renderiam cerca de ${olho ? 'R$ ••••' : brl(z.renda)} por mês.`
    : z.cotas
    ? `Hoje, ${brl(ini)} compram ${nc(z.cotas)} ${uni(a, z.cotas)}, que renderiam cerca de ${brl(z.renda)} por mês.`
    : ini > 0
      ? `${brl(ini)} ainda não compram uma ${uni(a, 1)}, que custa ${brl(p)}.`
      : `Cada ${uni(a, 1)} custa ${brl(p)} e renderia cerca de ${brl(cu)} por mês.`;
  $('bfig').innerHTML = [
    ['1 cota rende por mês', '≈ ' + brl3(Math.round(cu * 1e4) / 1e4)],
    ['Patrimônio no fim', brl(f.total)],
    ...(tenho ? [['Já tem neste fundo', olho ? 'R$ ••••' : brl(tenho * p)]] : []),
    [tenho ? 'Dinheiro novo' : 'Você investiu', brl(f.investido)],
    [S.b.bre ? 'Recebido e reinvestido' : 'Recebido no período', brl(f.recebido)],
    [inteiro ? 'Ações no fim' : 'Cotas no fim', nc(f.cotas)],
  ]
    .map(([l, v]) => `<div><span>${l}</span><b>${v}</b></div>`)
    .join('');
  const dt = [['Rende ao ano (12 meses)', pct(Math.round((d / p) * 1e4) / 100)]];
  if (a.ult) dt.push(['Último pagamento', brl3(a.ult)]);
  if (a.com) dt.push(['Quem tinha até', a.com]);
  if (a.pag) dt.push(['Data do pagamento', a.pag]);
  if (a.vp)
    dt.push(['Preço sobre patrimônio (P/VP)', (p / a.vp).toLocaleString('pt-BR', { maximumFractionDigits: 2 })]);
  const vr = varia(a);
  if (vr) dt.push([`Preço em ${vr.em}`, (vr.v > 0 ? '+' : '') + pct(vr.v)]);
  if (a.seg) dt.push([a.tipo === 'Ação' ? 'Setor' : 'Tipo de fundo', a.seg]);
  $('bind').innerHTML = dt.map(([l, v]) => `<div><span>${l}</span><b>${esc(v)}</b></div>`).join('');
  // sem escolha da pessoa, prazo curto em meses começa mês a mês
  const mes = S.b.bv ? S.b.bv === 'm' : bm && meses <= 24,
    Y = L.filter(x => x.m && (mes || x.m % 12 === 0 || x.m === meses)),
    un = mes ? 'Mês' : 'Ano',
    num1 = y => (mes ? y.m : y.m % 12 ? `Mês ${y.m}` : y.m / 12);
  document.querySelectorAll('[data-bv]').forEach(b => b.setAttribute('aria-pressed', (b.dataset.bv === 'm') === mes));
  // no gráfico cabem até 120 barras: prazos longos mostram um mês a cada 2, 3 ou 4
  const salto = Math.ceil(Y.length / 120),
    G = Y.filter((_, i) => (Y.length - 1 - i) % salto === 0),
    mx = Math.max(...G.map(y => y.renda), 0.01),
    ev =
      mes && Y.length >= 24
        ? Math.max(1, Math.round((Math.ceil(Y.length / 72) * 12) / salto))
        : Math.max(1, Math.ceil(G.length / 6)),
    mostra = i => (G.length - 1 - i) % ev === 0 && (!mes || i >= ev / 2 || i === G.length - 1);
  const fino = G.length > 14,
    fim = '0 0 0 -60px;text-align:right';
  $('bbar').classList.toggle('fino', G.length > 40);
  $('bax').classList.toggle('fino', G.length > 40);
  $('bbar').innerHTML = G.map(
    (y, i) =>
      `<div title="${un} ${num1(y)}: ${brl(y.renda)} por mês">${mostra(i) ? `<span style="margin:${fino || i === G.length - 1 ? fim : '0 -30px'}">${y.renda < 100 ? num(y.renda) : short(Math.round(y.renda))}</span>` : ''}<i style="height:${(y.renda / mx) * 85}%"></i></div>`,
  ).join('');
  $('bax').innerHTML = G.map(
    (y, i) =>
      `<span>${mostra(i) ? `<b style="margin:${i < G.length - 1 ? '0 -30px' : fino ? fim : '0'}">${num1(y)}</b>` : ''}</span>`,
  ).join('');
  $('btb').innerHTML =
    `<thead><tr>${[un, inteiro ? 'Ações' : 'Cotas', 'Renda por mês', tenho ? 'Dinheiro novo' : 'Total investido', 'Total recebido', 'Patrimônio'].map(x => `<th scope="col">${x}</th>`).join('')}</tr></thead><tbody>${Y.map(y => `<tr><td>${num1(y)}</td><td>${nc(y.cotas)}</td><td>${brl(y.renda)}</td><td>${brl(y.investido)}</td><td>${brl(y.recebido)}</td><td>${brl(y.total)}</td></tr>`).join('')}</tbody>`;
}
const brl3 = v =>
  v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 2, maximumFractionDigits: 4 });
function campos() {
  const a = sel();
  if (!a) return;
  BID.forEach(i => ($(i).value = S.b[i] || ''));
  $('bpu').value = S.b.bpu === 'm' ? 'm' : 'a';
  $('bre').checked = S.b.bre;
  const o = S.b.pr[a.t] || {};
  $('bp').value = o.bp ?? num(a.p);
  $('bd').value = o.bd ?? num(a.d12);
}
function escolher(t) {
  S.b.sel = t;
  campos();
  bolsa();
  save();
}
/* gráfico do preço, na tela do fundo e no registro de compra */
const HIST = new Map(),
  PER = [
    ['1 sem', 7],
    ['1 mês', 31],
    ['3 meses', 93],
    ['1 ano', 366],
  ];
let perS = 93;
async function histDe(t) {
  if (moeda(t)) return moeda(t).h;
  if (!gTem() || !BD.ativos.some(a => a.t === t)) return [];
  let h = HIST.get(t);
  if (!h || Date.now() - h.em > 18e5) {
    h = {
      em: Date.now(),
      d: pega('api/historico?t=' + t)
        .then(j => (j.dias || []).filter(x => /^\d{4}-\d\d-\d\d$/.test(x[0]) && x[1] > 0))
        .catch(() => {
          HIST.delete(t);
          return [];
        }),
    };
    HIST.set(t, h);
  }
  return h.d;
}
async function grafPreco(id, t) {
  const el = $(id);
  if (el.dataset.t !== t) {
    el.hidden = true;
    el.dataset.t = t;
  }
  const H = await histDe(t);
  if (el.dataset.t !== t) return;
  if (H.length < 2) {
    el.hidden = true;
    return;
  }
  const mo = moeda(t),
    a = mo ? { n: `${MOE[t][0]} em reais` } : achar(t),
    din = mo ? moReal : brl,
    ult = H.at(-1),
    idade = d => Math.round((new Date(ult[0]) - new Date(d)) / 864e5),
    P = PER.filter(([, n], i) => !i || idade(H[0][0]) > PER[i - 1][1]),
    per = P.some(x => x[1] === perS) ? perS : P.at(-1)[1];
  const D = H.filter(x => idade(x[0]) <= per),
    ini = D[0][1],
    W = Math.max(
      220,
      el.parentElement.clientWidth -
        (id === 'gpb' || id === 'gpc' ? parseFloat(getComputedStyle(el.parentElement).paddingLeft) * 2 : 0),
    ),
    A = 150,
    v = D.map(x => x[1]),
    mn = Math.min(...v),
    mx = Math.max(...v),
    fx = mx - mn || mx * 0.01,
    X = i => (D.length < 2 ? W / 2 : 4 + (i * (W - 8)) / (D.length - 1)),
    Y = p => 10 + ((mx - p) / fx) * (A - 24);
  const linha = D.map((x, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(x[1]).toFixed(1)}`).join(''),
    sobe = ult[1] >= ini;
  const txt = (p, d) => {
    const dif = p - ini,
      pc = Math.round((dif / ini) * 1e4) / 100;
    return `<b class="num">${din(p)}</b><span class="${dif >= 0 ? 'up' : 'dn'}"><svg class="seta" viewBox="0 0 10 8" width="10" height="8" aria-hidden="true"><path fill="currentColor" d="${dif >= 0 ? 'M5 0l5 8H0z' : 'M5 8L0 0h10z'}"/></svg> ${din(Math.abs(dif))} (${pct(Math.abs(pc))})</span><span>${d || `em ${PER.find(x => x[1] === per)[0].replace('sem', 'semana')}`}</span>`;
  };
  const foco = el.contains(document.activeElement) && document.activeElement.dataset.pe;
  el.hidden = false;
  el.classList.toggle('cai', !sobe);
  const forma = formaDe('preco', ['area', 'lin']);
  // na imagem: a mesma variação, com o preço no eixo
  PG[id] = {
    f: forma,
    refaz: () => (grafC(), grafB(), grafM()),
    tit: () => [mo ? a.n : `Preço de ${t}`, din(ult[1])],
    arg: [
      id,
      '',
      D.map((x, i) => ({ n: x[0].slice(8, 10) + '/' + x[0].slice(5, 7) + (per > 200 ? '/' + x[0].slice(2, 4) : ''), t: dia(x[0]), v: x[1] })),
      [['v', `De ${dia(D[0][0])} a ${dia(ult[0])}`, sobe ? '--ent' : '--err']],
      '',
      { solto: true, faixa: true },
    ],
  };
  PG.preco = PG[id];
  el.innerHTML = `<p class="gpn">${mo || id === 'gpb' ? esc(a?.n || t) : esc(t) + (a?.n ? ', ' + esc(a.n) : '')}</p><p class="gpv">${txt(ult[1])}</p>
<svg width="${W}" height="${A}" viewBox="0 0 ${W} ${A}" role="img" aria-label="${mo ? a.n : `Preço de ${esc(t)}`}: ${din(ini)} em ${dia(D[0][0])}, ${din(ult[1])} em ${dia(ult[0])}. Mínimo de ${din(mn)} e máximo de ${din(mx)}.">${forma === 'area' ? `<path class="ar" d="${linha}L${X(D.length - 1).toFixed(1)} ${A}L${X(0).toFixed(1)} ${A}Z"/>` : ''}<path class="li2" d="${linha}"/><line class="cur" y1="0" y2="${A}" hidden/><circle class="pt" r="5" cx="${X(D.length - 1)}" cy="${Y(ult[1])}"/></svg>
<div class="gpd"><span>${dia(D[0][0])}</span><span>${dia(ult[0])}</span></div>
<div class="gpp" role="group" aria-label="Período do gráfico">${P.map(([n, q]) => `<button type="button" data-pe="${q}" aria-pressed="${q === per}">${n}</button>`).join('')}</div>
${barraG(id, ['area', 'lin'], forma).replaceAll(`data-gd="${id}:`, 'data-gd="preco:')}
${a?.em ? `<p class="atz">${atz(a.em)}</p>` : ''}`;
  if (foco) el.querySelector(`[data-pe="${foco}"]`)?.focus();
  const g = el.querySelector('svg:not(.seta)'),
    c = g.querySelector('.cur'),
    pt = g.querySelector('.pt'),
    tx = el.querySelector('.gpv');
  const vai = e => {
    const b = g.getBoundingClientRect(),
      i = Math.max(
        0,
        Math.min(D.length - 1, Math.round(((((e.clientX - b.left) / b.width) * W - 4) / (W - 8)) * (D.length - 1))),
      ),
      x = X(i);
    c.removeAttribute('hidden');
    c.setAttribute('x1', x);
    c.setAttribute('x2', x);
    pt.setAttribute('cx', x);
    pt.setAttribute('cy', Y(D[i][1]));
    tx.innerHTML = txt(D[i][1], dia(D[i][0]));
  };
  const sai = () => {
    c.setAttribute('hidden', '');
    pt.setAttribute('cx', X(D.length - 1));
    pt.setAttribute('cy', Y(ult[1]));
    tx.innerHTML = txt(ult[1]);
  };
  sonda(g, vai, sai);
}
const grafC = () => {
    if (!$('carteira').hidden && $('cf').offsetParent) grafPreco('gpc', $('csel').value);
  },
  grafB = () => {
    if (!$('bolsa').hidden) grafPreco('gpb', sel()?.t);
  },
  grafM = () => {
    if (!$('moe').hidden) moTela();
  };
document.addEventListener('click', e => {
  const p = e.target.dataset?.pe;
  if (p) {
    perS = +p;
    grafC();
    grafB();
    grafM();
  }
});
{
  let w = innerWidth;
  addEventListener('resize', () => {
    if (innerWidth !== w) {
      w = innerWidth;
      grafC();
      grafB();
      grafM();
    }
  });
}
const limpo = j => {
  const l = (j?.ativos || [])
    .map(a => ({
      ...a,
      t: String(a.t),
      p: +a.p,
      d12: +a.d12 || 0,
      ult: +a.ult || 0,
      pvp: +a.pvp || 0,
      v12: a.v12 == null ? null : +a.v12,
      vp: a.pvp > 0 ? a.p / a.pvp : 0,
    }))
    .filter(a => a.p > 0);
  if (!l.length) throw 0;
  // patrimônio e variação do preço vêm do arquivo e somem quando ficam velhos. O patrimônio da cota muda pouco, então dura mais
  const idade = dias(j.consultado, hoje());
  l.forEach(a => {
    if (idade > 180) a.vp = 0;
    if (idade > 90) a.v12 = null;
  });
  return l;
};
async function pega(u) {
  const r = await fetch(u, { cache: 'no-store' });
  if (!r.ok) throw 0;
  return r.json();
}
// Só no site: /api/cotacoes busca o preço no servidor. Se falhar, fica o preço com data do arquivo.
let auto = 0;
async function aoVivo() {
  if (!gTem()) return;
  const K = 'rendario-precos';
  let g = {},
    j = null;
  prox = null;
  try {
    g = JSON.parse(localStorage.getItem(K)) || {};
  } catch {}
  try {
    j = await pega('api/cotacoes');
    const d = new Date(j.proxima);
    if (!isNaN(d) && Object.keys(j.precos || {}).length) prox = d;
  } catch {}
  // se a busca falhar, vale o último preço recebido neste aparelho, desde que seja mais novo que o da lista
  let n = 0;
  BD.ativos.forEach(a => {
    const y = j?.precos?.[a.t];
    a.var = y?.v ?? null;
    a.varDias = y?.d || 0;
    for (const x of [j?.precos?.[a.t], g[a.t]]) {
      const t = new Date(x?.em);
      if (x?.p > 0 && x.p < 1e5 && !isNaN(t) && iso(t) >= BD.consultado) {
        a.p = x.p;
        a.em = t;
        g[a.t] = { p: x.p, em: x.em };
        n++;
        break;
      }
    }
  });
  auto = n;
  if (n)
    try {
      localStorage.setItem(K, JSON.stringify(g));
    } catch {}
}
// Só no site: rendimentos dos fundos pela B3 (api/dividendos). Se falhar, vale a última resposta deste aparelho e depois o arquivo.
let divEm = '';
async function dividendos(pronto) {
  if (!gTem()) return pronto();
  const K = 'rendario-dividendos',
    br = d => (d ? d.split('-').reverse().join('/') : '');
  let g = {};
  try {
    g = JSON.parse(localStorage.getItem(K)) || {};
  } catch {}
  const usa = j => {
      for (const t in j?.fundos || {}) {
        const f = j.fundos[t];
        if (f?.d12 > 0 && f.ult > 0) g[t] = { ...f, em: j.consultado };
      }
    },
    fora = S.b.meus.filter(m => !BD.ativos.some(a => a.t === m.t)).slice(0, 10);
  const aplica = () => {
    divEm = '';
    for (const a of [...BD.ativos, ...fora]) {
      const f = g[a.t],
        lista = !fora.includes(a);
      if (!f || !(f.em >= BD.consultado) || f.d12 > a.p) continue;
      if (!lista || f.meses >= 11) a.d12 = f.d12;
      a.ult = f.ult;
      a.com = br(f.com);
      a.pag = br(f.pag);
      if (lista && (!divEm || f.em < divEm)) divEm = f.em;
    }
  };
  aplica(); // primeiro o que este aparelho já tem; a consulta de todos os fundos pode demorar
  pronto();
  // primeiro o fundo aberto e os que a pessoa tem; depois a lista, em grupos de 10 e poucos por vez
  const um = new Set([sel()?.t, ...CART.keys(), ...fora.map(m => m.t)].filter(t => /^[A-Z]{4}11$/.test(t || ''))),
    fila = [...[...um].slice(0, 15).map(t => 't=' + t), ...Array.from({ length: Math.ceil(BD.ativos.length / 10) }, (_, i) => 'g=' + i)],
    leva = async () => {
      while (fila.length) await pega('api/dividendos?' + fila.shift()).then(usa, () => {});
    };
  await Promise.all([leva(), leva(), leva()]);
  try {
    localStorage.setItem(K, JSON.stringify(g));
  } catch {}
  aplica();
  pronto();
}
const hm = d => d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
  diaDe = d => {
    const n = Math.round((new Date(iso(d) + 'T12:00') - new Date(hoje() + 'T12:00')) / 864e5);
    return n === 0
      ? 'hoje'
      : n === 1
        ? 'amanhã'
        : n === -1
          ? 'ontem'
          : n > 1 && n < 7
            ? d.toLocaleDateString('pt-BR', { weekday: 'long' })
            : dia(iso(d));
  };
const atz = d => {
  const x = diaDe(d);
  return x === 'hoje'
    ? `Atualizado às ${hm(d)}`
    : x === 'ontem'
      ? `Atualizado ontem às ${hm(d)}`
      : `Atualizado em ${dia(iso(d))} às ${hm(d)}`;
};
let prox = null,
  proxT = 0;
function faixa() {
  const e = BD.ativos.filter(a => a.em).map(a => a.em),
    b = $('bst');
  clearTimeout(proxT);
  $('cat').textContent = e.length ? atz(new Date(Math.max(...e))) : '';
  if (!BD.ativos.length)
    return (b.textContent = 'Não foi possível carregar os preços. Adicione um fundo com o preço de hoje.');
  if (!e.length) return (b.textContent = `Preços de ${dia(BD.consultado)}. Se mudou, digite o valor de hoje.`);
  const u = new Date(Math.max(...e));
  b.textContent =
    atz(u) +
    (prox && prox > new Date() ? `, próxima ${diaDe(prox) === 'hoje' ? 'às' : diaDe(prox) + ' às'} ${hm(prox)}` : '');
  // com a tela aberta, busca de novo um minuto depois da hora marcada
  if (prox)
    proxT = setTimeout(
      () => {
        if (!document.hidden) cotacoes();
      },
      Math.min(Math.max(prox - Date.now(), 0) + 6e4, 2e9),
    );
}
const quando = t =>
  t.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
addEventListener('visibilitychange', () => {
  if (
    !document.hidden &&
    auto &&
    (Date.now() - ultima > 36e5 || (prox && Date.now() > +prox + 6e4 && Date.now() - ultima > 3e5))
  )
    cotacoes();
});
let ultima = 0;
async function cotacoes() {
  ultima = Date.now();
  try {
    const j = await pega('cotacoes.json');
    BD = { ...j, ativos: limpo(j) };
  } catch {}
  await aoVivo();
  // preço digitado antes de uma consulta mais nova deixa de valer
  BD.ativos.forEach(a => {
    const o = S.b.pr[a.t];
    if (o && o.em < (a.em ? iso(a.em) : BD.consultado)) delete S.b.pr[a.t];
  });
  faixa();
  await dividendos(mostraFundos);
}
function mostraFundos() {
  paginaDoApp();
  $('bfo').textContent = BD.ativos.length
    ? `Fontes: ${auto ? `preços da brapi.dev, com atraso de cerca de 30 minutos` : `preços da brapi.dev, de ${dia(BD.consultado)}`}; dividendos da B3, de ${dia(divEm || BD.consultado)}; P/VP: ${BD.fonte}, de ${dia(BD.consultado)}.`
    : '';
  if (!$('bf').contains(document.activeElement)) campos(); // não mexe no campo que a pessoa está preenchendo
  bolsa();
  carteira();
}
$('lbu').oninput = () => {
  FL.q = $('lbu').value;
  lista();
};
$('lft').onclick = e => {
  const b = e.target.closest('[data-fg]');
  if (!b) return;
  FL.g = b.dataset.fg;
  lista();
  $('lft').querySelector(`[data-fg="${FL.g}"]`)?.focus();
};
$('lbf').onsubmit = e => {
  e.preventDefault();
  $('lbu').blur(); // fecha o teclado do celular
};
$('lista').onclick = e => {
  const b = e.target.closest('[data-t]');
  if (b) {
    escolher(b.dataset.t);
    voltaSimular();
  }
};
// depois de escolher, volta para o simulador sem deixar a lista no caminho do botão Voltar
function voltaSimular() {
  if (/^#(fundos|bolsa)$/.test(telaAntes || '')) history.back();
  else location.replace('#fundos');
}
$('btr').onclick = () => {
  FL.q = FL.g = $('lbu').value = '';
  lista();
  location.hash = 'escolher-fundo';
};
$('bf').addEventListener('submit', e => e.preventDefault());
$('bjb').onclick = e => {
  if (!e.target.closest('[data-bjr]')) return;
  // já abre o registro com este fundo escolhido
  e.preventDefault();
  const t = sel().t;
  modo(null);
  irForm();
  setTimeout(() => {
    $('csel').value = t;
    $('csel').dispatchEvent(new Event('change'));
  }, 120);
};
$('bf').addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'bsj') S.b.bs = { ...S.b.bs, [sel().t]: t.checked };
  else if (t.id === 'bre') S.b.bre = t.checked;
  else if (t.id === 'bp' || t.id === 'bd') S.b.pr[sel().t] = { ...S.b.pr[sel().t], [t.id]: t.value, em: hoje() };
  else S.b[t.id] = t.value;
  bolsa();
  save();
});
$('nab').onclick = () => {
  camada('novo', () => fecha());
  $('novo').hidden = false;
  $('nab').hidden = true;
  $('nt').focus();
};
const fecha = () => {
  $('novo').reset();
  $('ne').textContent = '';
  $('novo').hidden = true;
  $('nab').hidden = false;
  semCamada('novo');
};
$('nc').onclick = fecha;
// fundo novo: preenche o que ele pagou em 12 meses, se a pessoa ainda não digitou
$('nt').addEventListener('change', async () => {
  const t = $('nt').value.trim().toUpperCase();
  if (!gTem() || !/^[A-Z]{4}11$/.test(t) || $('nd').value) return;
  try {
    const f = (await pega('api/dividendos?t=' + t)).fundos[t];
    if (f?.d12 > 0 && !$('nd').value && $('nt').value.trim().toUpperCase() === t) $('nd').value = num(f.d12);
  } catch {}
});
$('novo').addEventListener('submit', e => {
  e.preventDefault();
  const t = $('nt').value.trim().toUpperCase(),
    p = ler($('np').value),
    d = ler($('nd').value) ?? 0;
  if (!/^[A-Z]{4}11$/.test(t))
    return ($('ne').textContent = 'Use o código do fundo, que tem 4 letras e termina em 11, como HGLG11.');
  if (ativos().some(a => a.t === t)) return ($('ne').textContent = t + ' já está na lista.');
  if (!(p > 0) || isNaN(d))
    return ($('ne').textContent = 'Informe o preço e quanto pagou em 12 meses, só com números.');
  S.b.meus.push({ t, p, d12: d, tipo: 'FII' });
  fecha();
  escolher(t);
  setTimeout(voltaSimular, 150);
});
$('bor').onclick = () => {
  delete S.b.pr[sel().t];
  campos();
  bolsa();
  save();
  $('bp').focus();
};
$('bf').addEventListener('focusout', e => {
  const t = e.target;
  if (!['bini', 'bapo', 'bq', 'bp', 'bd'].includes(t.id)) return;
  const v = ler(t.value);
  if (v == null || isNaN(v)) return;
  t.value = num(v);
  if (t.id === 'bp' || t.id === 'bd') {
    const o = S.b.pr[sel().t];
    if (o?.[t.id] != null) o[t.id] = t.value;
  } else S.b[t.id] = t.value;
  save();
});
$('bx').onclick = () => {
  const t = S.b.sel,
    m = [...S.b.meus],
    p = S.b.pr[t];
  avisa(`${t} removido da lista.`, () => {
    S.b.meus = m;
    if (p) S.b.pr[t] = p;
    escolher(t);
  });
  delete S.b.pr[S.b.sel];
  S.b.meus = S.b.meus.filter(m => m.t !== S.b.sel);
  escolher(BD.ativos[0]?.t);
};
