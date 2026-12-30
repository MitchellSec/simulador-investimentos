// Despesas do mês, limites e gráficos

/* ---------- despesas: o que sai todo mês, comparado com o salário ---------- */
let dM = hoje().slice(0, 7),
  dCat = '',
  ded = null,
  dcMeu = false;
const nomeMes = (m, ano) =>
    new Date(m + '-15T12:00').toLocaleDateString('pt-BR', { month: 'long', ...(ano ? { year: 'numeric' } : {}) }),
  dMin = '2020-01',
  dMax = () => mesMais(hoje().slice(0, 7), 24),
  prevM = m => mesMais(m, -1);
$('dsp-c').innerHTML = Object.entries(CATS)
  .map(([k, n]) => `<option value="${k}">${n}</option>`)
  .join('');
// sugere a categoria pelo nome, até a pessoa escolher uma
const PISTAS = [
  [
    'ass',
    /netflix|spotify|prime|disney|hbo|\bmax\b|youtube|globoplay|assinatura|icloud|game ?pass|chatgpt|claude|deezer/,
  ],
  ['com', /ifood|lanche|pizza|restaurante|almoco|jantar|padaria|acai|hamburg|delivery|\bbar\b|cafe\b/],
  ['mer', /mercado|feira|supermerc|atacad|acougue|hortifruti/],
  ['tra', /uber|\b99\b|onibus|gasolina|combustivel|passagem|metro\b|estacionamento|oficina|ipva|moto\b|carro/],
  ['con', /luz|energia|agua|internet|wi-?fi|celular|telefone|\bgas\b|condominio|vivo|claro|\btim\b/],
  ['mor', /aluguel|moradia|iptu|casa\b|moveis/],
  ['sau', /farmacia|remedio|medic|dentista|academia|consulta|exame|plano de saude|suplement|whey/],
  ['est', /faculdade|mensalidade|curso|livro|escola|universidade|colegio|apostila/],
  ['div', /emprestimo|financiamento|divida|juros|fatura/],
  ['laz', /cinema|show|festa|jogo|steam|viagem|passeio/],
  ['cpr', /roupa|tenis|shopee|amazon|mercado livre|presente|camisa|calca/],
];
const semAc = t =>
    t
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, ''),
  palpite = n => {
    const t = semAc(n);
    return /mercado livre/.test(t) ? 'cpr' : PISTAS.find(([, x]) => x.test(t))?.[0] || 'out';
  };
const deM = m => despesasDoMes([...STO.despesas.values()], m),
  totM = l => cent(soma(l, d => d.v)),
  nomeD = d => d.n || CATS[d.c];
// só cobra o que ainda vem: contas que se repetem, ou com data futura, do mês atual em diante
const aPagar = d => {
    const m = d.quando.slice(0, 7);
    return m >= hoje().slice(0, 7) && (d.rep !== 'n' || d.data > hoje()) && !d.pg.includes(m);
  },
  temPg = d => d.quando.slice(0, 7) >= hoje().slice(0, 7) && (d.rep !== 'n' || d.data > hoje());
// limite por mês de cada categoria: um item só, em config
const LIM = () =>
  Object.fromEntries(
    Object.entries(STO.config.get('limites') || {})
      .filter(([c, v]) => CATS[c] && +v > 0)
      .map(([c, v]) => [c, +v]),
  );
const linhaD = d =>
  `<div class="li"><b>${esc(nomeD(d))}</b><b class="dn">${brl(d.v)}</b><span>${dia2(d.quando)}, ${d.n ? CATS[d.c] : 'sem nome'}${d.rep === 'p' ? `, parcela ${d.k} de ${d.x}` : d.rep === 'm' ? ', todo mês' : ''}${temPg(d) ? (aPagar(d) ? ', <span style="color:var(--av);white-space:nowrap">falta pagar</span>' : ', paga') : ''}</span>${opc(btn('xe', d.id, 'Editar') + (temPg(d) ? btn('xp', d.id, aPagar(d) ? 'Marcar como paga' : 'Marcar como não paga') : '') + btn('xd', d.id, 'Excluir'), esc(nomeD(d)))}</div>`;
// compra parcelada: em que parcela está, até quando vai e quanto falta (usada no Início e em Despesas)
const linhaP = d =>
  `<div class="pcl"><b>${esc(nomeD(d))}</b><b class="dn">${brl(d.v)}</b><span>${d.k ? `Parcela ${d.k} de ${d.x}` : `${d.x} parcelas, a partir de ${nomeMes(d.data.slice(0, 7), true)}`}</span><span>${d.falta > 1 ? 'Faltam' : 'Falta'} ${d.falta}</span><span class="bar"><i style="width:${((d.x - d.falta) / d.x) * 100}%"></i></span><small>Termina em ${nomeMes(d.fim, true)}. ${d.falta > 1 ? 'Restam' : 'Resta'} ${brl(d.resta)}</small></div>`;
// Renda extra: o que entrou além do salário. Cada uma é um item de config, com id "ex-…", e vale só no mês da data.
const extras = m =>
  [...STO.config]
    .filter(([i, x]) => i.startsWith('ex-') && +x.v > 0 && dataOk(x.data) && (!m || x.data.slice(0, 7) === m))
    .map(([id, x]) => ({ id, n: String(x.n || '').slice(0, 40), v: +x.v, data: x.data }))
    .sort((a, b) => (a.data < b.data ? 1 : -1));
// s: a renda do mês. v é o total, sal o salário, ex a renda extra, g quanto quer guardar (sempre sobre o salário)
function rendaM(m) {
  const s = salario(),
    ex = totM(extras(m));
  return s || ex ? { g: s?.g || 0, sal: s?.v || 0, ex, v: cent((s?.v || 0) + ex) } : null;
}
const daRenda = s => (s.ex ? 'da renda' : 'do salário');
function resumoD(m) {
  const l = deM(m),
    t = totM(l),
    s = rendaM(m);
  return { l, t, s, sobra: s ? cent(s.v - t) : null };
}
function despesas() {
  if (!$('dsp-dt').value) $('dsp-dt').value = hoje();
  $('dsp-s').disabled = !pronto;
  calTitulo();
  $('dsp-a').disabled = dM <= dMin;
  $('dsp-d').disabled = dM >= dMax();
  const { l, t, s, sobra } = resumoD(dM),
    nm = nomeMes(dM),
    falta = cent(soma(l.filter(aPagar), d => d.v)),
    ant = totM(deM(prevM(dM))),
    C = porCategoria(l),
    dif = cent(t - ant),
    fig = (a, b, k = '') => `<div><span>${a}</span><b class="${k}">${b}</b></div>`;
  // começo: sobra do mês
  let o = '';
  if (!pronto) o = '<p class="vz">Carregando seus registros…</p>';
  else if (!s)
    o = `<p style="font-size:17px;font-weight:600;margin:0">${l.length ? `Você gastou em ${nm}` : 'Veja quanto sobra do seu salário'}</p>${l.length ? `<p class="num big dn">${brl(t)}</p>` : '<p class="gain" style="margin:6px 0 14px">Anote as contas e os gastos do dia a dia. O gráfico mostra para onde o dinheiro está indo.</p>'}<p style="margin:0 0 14px">Informe seu salário para ver quanto sobra.</p><button type="button" class="lnk" data-fo="slf:sv">Informar salário</button>`;
  else {
    const p = (t / s.v) * 100,
      livre = cent(sobra - s.g);
    o =
      `<p style="font-size:17px;font-weight:600;margin:0">${sobra < 0 ? `Você passou ${daRenda(s)} em ${nm}` : `Sobra em ${nm}`}</p><p class="num big ${l.length ? corSobra(sobra) : ''}">${brl(Math.abs(sobra))}</p><div class="bar"><i class="${p > 100 ? 'cheio' : ''}" style="width:${Math.min(100, p)}%"></i></div><p class="gain">${t ? `As despesas são ${pct(Math.round(p))} ${daRenda(s)}.` : `Nenhuma despesa em ${nm} ainda.`}</p>` +
      `<div class="figs">${fig('Salário', s.sal ? '+ ' + brl(s.sal) : 'Não informado', s.sal ? 'up' : '')}${s.ex ? fig('Renda extra', '+ ' + brl(s.ex), 'up') : ''}${fig('Despesas', t ? '− ' + brl(t) : brl(0), t ? 'dn' : '')}${falta ? fig('Falta pagar', brl(falta), 'dn') : ''}${s.g ? fig('Quer guardar', brl(s.g)) : ''}${fig(s.g ? 'Livre depois de guardar' : 'Livre para gastar', livre < 0 ? '− ' + brl(-livre) : brl(livre), livre < 0 ? 'dn' : '')}</div>` +
      (s.sal ? '' : '<button type="button" class="lnk" data-fo="slf:sv" style="margin-top:14px">Informar salário</button>') +
      (livre < 0 && t && s.g
        ? `<p class="gain" style="margin-top:10px">${sobra <= 0 ? `Neste mês não sobra para guardar os ${brl(s.g)}.` : `Faltam ${brl(-livre)} para guardar os ${brl(s.g)} que você planejou.`}</p>`
        : '');
  }
  if (pronto && ant && t)
    o += `<p class="gain" style="margin-top:10px">${Math.abs(dif) < 0.005 ? `Mesmo valor de ${nomeMes(prevM(dM))}.` : `${brl(Math.abs(dif))} ${dif > 0 ? 'a mais' : 'a menos'} que em ${nomeMes(prevM(dM))}.`}</p>`;
  $('dsp-res').innerHTML = o;
  rxLista();
  calTela();
  // categorias e maiores gastos
  const LM = LIM();
  for (const c of Object.keys(CATS)) if (LM[c] && !C.some(x => x.c === c)) C.push({ c, v: 0 });
  $('dsp-g').hidden = !C.length;
  $('dsp-tx').hidden = !l.length;
  if (!l.some(x => x.c === dCat)) dCat = '';
  if ($('lm-f').hidden) $('lm-b').textContent = 'Definir limite por categoria';
  const antC = Object.fromEntries(porCategoria(deM(prevM(dM))).map(x => [x.c, x.v])),
    mx = C[0]?.v || 1;
  $('dsp-cat').innerHTML = C.map(({ c, v }) => {
    const d = cent(v - (antC[c] || 0));
    const L = LM[c],
      e = L && estadoLimite(v, L);
    if (L)
      return `<div class="dcl"><button type="button" class="dcat" data-dc="${c}" aria-pressed="${dCat === c}"${v ? '' : ' disabled'}><b>${CATS[c]}</b><b class="${v ? 'dn' : ''}">${brl(v)}</b><span class="bar"><i class="${e}" style="width:${Math.min(100, (v / L) * 100)}%"></i></span><small>Limite de ${brl(L)}</small><small class="${e}">${e === 'passou' ? `Passou ${brl(v - L)}` : Math.abs(L - v) < 0.005 ? 'Chegou no limite' : `${e === 'perto' ? 'Só restam' : 'Restam'} ${brl(L - v)}`}</small></button>${opc(btn('lme', c, 'Editar') + btn('lmx', c, 'Excluir'), 'limite de ' + CATS[c])}</div>`;
    return `<button type="button" class="dcat" data-dc="${c}" aria-pressed="${dCat === c}"><b>${CATS[c]}</b><b class="${v ? 'dn' : ''}">${brl(v)}</b><span class="bar"><i style="width:${(v / mx) * 100}%"></i></span><small>${pct(Math.round((v / t) * 100))} dos gastos</small><small>${!ant ? '' : !antC[c] ? 'novo neste mês' : Math.abs(d) < 0.005 ? 'igual ao mês anterior' : `${brl(Math.abs(d))} ${d > 0 ? 'a mais' : 'a menos'}`}</small></button>`;
  }).join('');
  $('dsp-top').innerHTML = [...l]
    .sort((x, y) => y.v - x.v)
    .slice(0, 3)
    .map(
      d =>
        `<div class="li"><b>${esc(nomeD(d))}</b><b class="dn">${brl(d.v)}</b><span>${CATS[d.c]}</span><span style="text-align:right">${s ? pct(Math.round((d.v / s.v) * 1000) / 10) + ' ' + daRenda(s) : pct(Math.round((d.v / t) * 100)) + ' dos gastos'}</span></div>`,
    )
    .join('');
  // lista
  const F = (dCat ? l.filter(d => d.c === dCat) : l).sort((x, y) =>
    x.quando < y.quando ? 1 : x.quando > y.quando ? -1 : y.v - x.v,
  );
  $('dsp-l').hidden = !l.length;
  $('dsp-lv').hidden = l.length > 0;
  $('dsp-lv').textContent = pronto ? `Nenhuma despesa em ${nm}.` : 'Carregando seus registros…';
  $('dsp-lh').textContent = dCat ? CATS[dCat] : 'Todas as despesas';
  $('dsp-lt').hidden = !dCat;
  $('dsp-li').innerHTML = F.map(linhaD).join('');
  // compras parceladas em aberto, sempre a partir de hoje
  {
    const Q = parcelasAbertas([...STO.despesas.values()], hoje().slice(0, 7));
    $('dsp-px').hidden = !Q.length;
    $('dsp-pv').hidden = Q.length > 0;
    $('dsp-pn').textContent = Q.length ? brl(soma(Q, x => x.resta)) : '';
    $('dsp-pt').textContent = Q.length
      ? `${Q.length > 1 ? Q.length + ' compras' : '1 compra'}, até ${nomeMes(Q.at(-1).fim, true)}.`
      : '';
    $('dsp-pl').innerHTML = Q.map(linhaP).join('');
  }
  // mês a mês: do primeiro registro (no máximo 12) até o mês atual
  const todas = [...STO.despesas.values()],
    at = hoje().slice(0, 7),
    pri = todas.reduce((x, d) => (d.data.slice(0, 7) < x ? d.data.slice(0, 7) : x), at),
    n = Math.max(6, Math.min(12, mesNum(at) - mesNum(pri) + 1));
  $('dsp-q').hidden = !todas.some(d => d.data.slice(0, 7) <= at);
  if ($('dsp-q').hidden) return;
  const nmC = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'],
    G = Array.from({ length: n }, (_, i) => {
      const m = mesMais(at, i - n + 1),
        x = deM(m),
        fx = totM(x.filter(d => d.rep !== 'n'));
      return { m, n: nmC[+m.slice(5) - 1], t: nomeMes(m, true), fx, di: cent(totM(x) - fx) };
    }),
    com = G.filter(g => g.fx + g.di > 0),
    med = com.length ? cent(soma(com, g => g.fx + g.di) / com.length) : 0,
    maior = com.reduce((x, g) => (!x || g.fx + g.di > x.fx + x.di ? g : x), null);
  $('dsp-qf').innerHTML =
    `<div><span><i style="background:var(--sai2)"></i>Contas que se repetem</span><b class="dn">${brl(G.at(-1).fx)}</b></div><div><span><i style="background:var(--err)"></i>Dia a dia</span><b class="dn">${brl(G.at(-1).di)}</b></div>` +
    (com.length > 1
      ? fig('Média por mês', brl(med)) + fig('Mês mais caro', `${nomeMes(maior.m)}, ${brl(maior.fx + maior.di)}`)
      : '');
  pilha(
    'dsp-sv',
    'dsp-tp',
    G,
    [
      ['fx', 'Contas que se repetem', '--sai2'],
      ['di', 'Dia a dia', '--err'],
    ],
    'Mês',
  );
  poeTab('dsp-tb', [
    ['Mês', 'Se repetem', 'Dia a dia', 'Total', ...(s ? ['Sobra'] : [])],
    ...[...com]
      .reverse()
      .map(g => [
        g.t,
        brl(g.fx),
        brl(g.di),
        brl(g.fx + g.di),
        ...(s ? [sobraTxt(cent((rendaM(g.m)?.v || 0) - g.fx - g.di))] : []),
      ]),
  ]);
}
const sobraTxt = v => (v < 0 ? '− ' : '') + brl(Math.abs(v));
const andaM = q => {
  if (!$('rxf').hidden) rxFecha();
  dM = mesMais(dM, q);
  dCat = '';
  if (ded) modoD(null);
  else if (!$('dspf').classList.contains('ab') || !$('dsp-v').value)
    $('dsp-dt').value = dM === hoje().slice(0, 7) ? hoje() : dM + '-01';
  despesas();
};
$('dsp-a').onclick = () => andaM(-1);
$('dsp-d').onclick = () => andaM(1);
$('dsp-lt').onclick = () => {
  dCat = '';
  despesas();
};
function abreLim(c, edita) {
  $('lm-c').value = c;
  $('lm-v').value = LIM()[c] ? num(LIM()[c]) : '';
  $('lm-h').textContent = edita ? 'Editar limite' : 'Definir limite';
  $('lm-e').textContent = '';
  $('lm-f').hidden = false;
  $('lm-b').hidden = true;
  $('lm-f').scrollIntoView({ block: 'center' });
  $('lm-v').focus({ preventScroll: true });
}
const fechaLim = () => {
  $('lm-f').hidden = true;
  $('lm-b').hidden = false;
};
const poeLim = o => (Object.keys(o).length ? grava('config', 'limites', o) : apaga('config', 'limites'));
$('lm-c').innerHTML = $('dsp-c').innerHTML;
$('lm-b').onclick = () => {
  const L = LIM(),
    c = porCategoria(deM(dM)).find(x => !L[x.c])?.c || Object.keys(CATS).find(k => !L[k]) || 'mer';
  abreLim(c);
};
$('lm-x').onclick = () => {
  fechaLim();
  $('lm-b').focus();
};
$('lm-c').addEventListener('change', () => {
  const v = LIM()[$('lm-c').value];
  $('lm-v').value = v ? num(v) : '';
});
$('lm-f').addEventListener('focusout', e => {
  if (e.target.id !== 'lm-v') return;
  const v = ler(e.target.value);
  if (v > 0) e.target.value = num(v);
});
$('lm-f').addEventListener('submit', async e => {
  e.preventDefault();
  if (!pronto) return;
  const c = $('lm-c').value,
    v = ler($('lm-v').value),
    o = LIM();
  if (!(v > 0) || v > 1e8) {
    $('lm-e').textContent = 'Informe o limite por mês, como 200,00.';
    return;
  }
  $('lm-e').textContent = '';
  try {
    await poeLim({ ...o, [c]: v });
    fechaLim();
    despesas();
    avisa(`Limite de ${CATS[c]} salvo: ${brl(v)} por mês.`, () => poeLim(o));
  } catch {
    $('lm-e').textContent = 'Não consegui salvar. Tente de novo.';
  }
});
$('dsp-cat').onclick = async e => {
  const { lme, lmx } = e.target.dataset;
  if (lme) return abreLim(lme, true);
  if (lmx) {
    const o = LIM(),
      n = { ...o };
    delete n[lmx];
    try {
      await poeLim(n);
      fechaLim();
      avisa(`Limite de ${CATS[lmx]} excluído.`, () => poeLim(o));
    } catch {
      $('lm-e').textContent = '';
      avisa('Não consegui excluir o limite.', () => poeLim(n));
      $('avz').lastElementChild.textContent = 'Tentar de novo';
    }
    return;
  }
  const b = e.target.closest('[data-dc]');
  if (!b) return;
  dCat = dCat === b.dataset.dc ? '' : b.dataset.dc;
  despesas();
  if (dCat) location.hash = 'lancamentos';
  else document.querySelector(`[data-dc=${b.dataset.dc}]`)?.focus({ preventScroll: true });
};
function ajeitaD() {
  const r = $('dsp-r').value,
    d = $('dsp-dt').value,
    v = ler($('dsp-v').value),
    x = +$('dsp-x').value,
    o = STO.despesas.get(ded),
    T = [];
  $('dsp-xb').hidden = r !== 'p';
  $('dsp-vl').textContent = r === 'p' ? 'Valor da parcela' : 'Valor';
  $('dsp-dl').textContent = r === 'p' && !ded ? 'Primeira parcela' : r === 'm' ? 'Vencimento' : 'Data';
  if (r === 'p' && v > 0 && x >= 2 && Number.isInteger(x)) T.push(`${x} parcelas de ${brl(v)} dão ${brl(v * x)}.`);
  if (r === 'm' && !o) T.push('Entra sozinha todo mês, a partir dessa data.');
  if (o?.rep === 'm' && dataOk(d) && d.slice(0, 7) > o.data.slice(0, 7))
    T.push(`A mudança vale de ${nomeMes(d.slice(0, 7), true)} em diante. Os meses anteriores ficam como estão.`);
  $('dsp-t').hidden = !T.length;
  $('dsp-t').textContent = T.join(' ');
}
$('dspf').addEventListener('input', e => {
  if (e.target.id === 'dsp-c') dcMeu = true;
  if (e.target.id === 'dsp-n' && !dcMeu) $('dsp-c').value = palpite(e.target.value);
  $('dsp-e').textContent = '';
  ajeitaD();
});
$('dspf').addEventListener('focusout', e => {
  if (e.target.id !== 'dsp-v') return;
  const v = ler(e.target.value);
  if (v > 0) e.target.value = num(v);
});
function modoD(id) {
  const o = STO.despesas.get(id);
  cpId = '';
  ded = o ? id : null;
  dcMeu = !!o;
  $('dsp-h').textContent = o ? 'Editar despesa' : 'Registrar despesa';
  $('dsp-x2').hidden = !o;
  $('dsp-e').textContent = '';
  const q = o && (o.rep === 'm' ? despesaNoMes(o, dM) : null);
  $('dsp-n').value = o?.n || '';
  $('dsp-v').value = o ? num(o.v) : '';
  $('dsp-dt').value = o ? q?.quando || o.data : dM === hoje().slice(0, 7) ? hoje() : dM + '-01';
  $('dsp-c').value = o?.c || 'out';
  $('dsp-r').value = o?.rep || 'n';
  $('dsp-x').value = o?.x || '';
  ajeitaD();
}
