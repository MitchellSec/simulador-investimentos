// Aba Dívidas, dentro de Juros compostos: quanto a dívida cresce, em quanto tempo acaba e quanto custa

/* ---------- taxas ---------- */
// Juros médios de novembro de 2026, em % ao mês (Banco Central). Valem até api/credito responder.
const DVT = { rot: 15.31, par: 9.28, che: 7.52, pes: 6.79, clt: 3.71, vei: 2.03, ins: 1.8, ser: 1.78 },
  DVM = {}, // mês de cada taxa
  DVN = {
    rot: 'Cartão, fatura não paga',
    par: 'Cartão, fatura parcelada',
    che: 'Cheque especial',
    pes: 'Empréstimo pessoal',
    clt: 'Consignado CLT',
    vei: 'Financiamento de veículo',
    ins: 'Consignado do INSS',
    ser: 'Consignado de servidor',
  };
let dvBusca = false;
async function dvTaxas() {
  if (dvBusca || !gTem()) return;
  dvBusca = true;
  try {
    const r = await fetch('api/credito');
    if (!r.ok) throw 0;
    const { taxas: t } = await r.json();
    for (const k in DVT)
      if (t?.[k]?.v > 0 && t[k].v < 40 && /^\d{4}-(0[1-9]|1[0-2])$/.test(t[k].mes)) {
        DVT[k] = t[k].v;
        DVM[k] = t[k].mes;
      }
    dvTela();
  } catch {
    dvBusca = false;
  }
}

/* ---------- estado ---------- */
// S.b.dv. x e y vazios: usa a taxa média
const DV0 = { on: false, t: 'rot', v: '1.000,00', x: '', y: '', u: 'm', m: 'sem', n: '12', p: '200,00' },
  dvE = () => {
    const o = S.b.dv && typeof S.b.dv === 'object' ? S.b.dv : {},
      d = { ...DV0 };
    for (const k in DV0) if (typeof o[k] === typeof DV0[k]) d[k] = o[k];
    if (!DVN[d.t] && d.t !== 'out') d.t = 'rot';
    if (!['sem', 'pag', 'par'].includes(d.m)) d.m = 'sem';
    if (d.u !== 'a') d.u = 'm';
    return (S.b.dv = d);
  },
  dvCartao = t => t === 'rot' || t === 'par',
  dvAno = m => ((1 + m / 100) ** 12 - 1) * 100,
  dvMes = a => ((1 + a / 100) ** (1 / 12) - 1) * 100,
  dvTx = (m, u) => (u === 'a' ? dvAno(m) : m).toLocaleString('pt-BR', { maximumFractionDigits: u === 'a' ? 1 : 2 }),
  meses1 = n => n + (n > 1 ? ' meses' : ' mês');

function dvCampos() {
  const d = dvE(),
    poe = (id, v) => document.activeElement !== $(id) && ($(id).value = v),
    md = DVT[d.t];
  $('dv-t').value = d.t;
  poe('dv-v', d.v);
  poe('dv-n', d.n);
  poe('dv-p', d.p);
  $('dv-u').value = d.u;
  $('dv-x').placeholder = md ? dvTx(md, d.u) : '0,00';
  poe('dv-x', d.x || (md ? dvTx(md, d.u) : ''));
  $('dv-y').placeholder = dvTx(DVT.par, d.u);
  poe('dv-y', d.y || dvTx(DVT.par, d.u));
  $('dv-yu').textContent = d.u === 'a' ? '% ao ano' : '% ao mês';
  $('dv-xl').textContent = d.t === 'rot' ? 'Taxa no 1º mês' : 'Taxa';
  $('dv-yb').hidden = d.t !== 'rot';
  $('dv-nb').hidden = d.m === 'pag';
  $('dv-pb').hidden = d.m !== 'pag';
  $('dv-nl').textContent = d.m === 'par' ? 'Número de parcelas' : 'Meses sem pagar';
  document.querySelectorAll('[data-dm]').forEach(b => b.setAttribute('aria-pressed', b.dataset.dm === d.m));
  const mes = DVM[d.t] || '2026-11',
    quando = new Date(mes + '-15T12:00').toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  $('dv-h').textContent =
    d.t === 'out'
      ? 'Use a taxa do contrato. Se tiver o CET, prefira ele: já inclui impostos e tarifas.'
      : `${d.x || (d.t === 'rot' && d.y) ? 'Taxa média do mercado' : 'Usando a taxa média do mercado'}: ${dvTx(md, 'm')}% ao mês${d.t === 'rot' ? ` e, depois do 1º mês, ${dvTx(DVT.par, 'm')}%` : ''} (Banco Central, ${quando}). A do seu banco está na fatura ou no contrato.`;
  $('dv-md').hidden = d.t === 'out' || !(d.x || d.y);
}
function dvLe() {
  const d = dvE(),
    bad = {},
    n = (id, s, max, taxa, min) => {
      const v = ler(s, taxa);
      if (v == null || isNaN(v) || v > max || v < min) bad[id] = 1;
      return v;
    },
    lim = d.u === 'a' ? 5000 : 40,
    tx = (id, s, md) => {
      if (!s && md) return md / 100;
      const v = n(id, s, lim, 1, 0);
      return (d.u === 'a' ? dvMes(v) : v) / 100;
    },
    v = n('dv-v', d.v, 1e8, 0, 0.01),
    t1 = tx('dv-x', d.x, DVT[d.t]),
    t2 = d.t === 'rot' ? tx('dv-y', d.y, DVT.par) : t1,
    p = d.m === 'pag' ? n('dv-p', d.p, 1e8, 0, 0.01) : 0,
    q = d.m === 'pag' ? MAX : n('dv-n', d.n, 120, 1, 1);
  if (d.m !== 'pag' && !Number.isInteger(q)) bad['dv-n'] = 1;
  const erro = bad['dv-v']
    ? 'Informe o valor da dívida, como 1.500,00.'
    : bad['dv-x'] || bad['dv-y']
      ? `Informe a taxa, até ${lim.toLocaleString('pt-BR')}% ao ${d.u === 'a' ? 'ano' : 'mês'}.`
      : bad['dv-n']
        ? `Informe ${d.m === 'par' ? 'de 1 a 120 parcelas' : 'de 1 a 120 meses'}.`
        : bad['dv-p']
          ? 'Informe quanto você consegue pagar por mês.'
          : '';
  return { d, bad, erro, p, x: { valor: v, taxa1: t1, taxa2: t2, meses: q, teto: dvCartao(d.t) ? v : Infinity } };
}

/* ---------- tela ---------- */
function dvTela() {
  const on = dvE().on;
  $('juros').classList.toggle('dv', on);
  $('dvb').setAttribute('aria-pressed', on);
  $('dvf').hidden = $('dvr').hidden = $('dvs').hidden = !on;
  if (!on) return;
  dvCampos();
  const { d, bad, erro, p, x } = dvLe();
  ['dv-v', 'dv-x', 'dv-y', 'dv-n', 'dv-p'].forEach(i => {
    $(i).closest('.f').classList.toggle('bad', !!bad[i]);
    $(i).setAttribute('aria-invalid', !!bad[i]);
  });
  $('dv-e').textContent = erro;
  $('dvr').hidden = $('dvs').hidden = !!erro; // com erro, o resultado antigo enganaria
  if (erro) return;
  const teto = dvCartao(d.t),
    paga = d.m === 'par' ? parcelaDivida(x) : p,
    L = divida({ ...x, paga }),
    f = L.at(-1),
    acaba = f.saldo === 0,
    naTampa = teto && x.valor - f.jurosTot < 0.005;
  let quando,
    total,
    dica,
    q = [['Dívida hoje', brl(x.valor), '--mint']];
  if (d.m === 'sem') {
    quando = `Dívida depois de ${meses1(x.meses)} sem pagar`;
    total = brl(f.saldo);
    const dobra = divida({ ...x, meses: MAX }).find(a => a.saldo >= x.valor * 2 - 0.005);
    dica = !f.jurosTot
      ? 'Sem juros, a dívida não cresce.'
      : teto
        ? naTampa
          ? `Chegou ao limite da lei em ${meses1(L.find(a => x.valor - a.jurosTot < 0.005).m)}: os juros do cartão não podem passar do valor da dívida.`
          : `Pela lei, os juros do cartão param quando a dívida dobra${dobra ? `, o que levaria ${meses1(dobra.m)}` : ''}.`
        : dobra
          ? `Nesse ritmo, a dívida dobra em ${meses1(dobra.m)}.`
          : '';
    q.push(['Juros', brl(f.jurosTot), '--err'], ['No 1º mês, os juros são', brl(L[0].juros)]);
  } else if (!acaba) {
    quando = 'Pagando ' + brl(paga) + ' por mês';
    total = 'Não acaba';
    dica = `Só os juros do 1º mês são ${brl(L[0].juros)}. ${paga > x.valor * x.taxa2 ? 'Nesse valor, a dívida passa de 60 anos.' : `Para a dívida diminuir, pague mais de ${brl(Math.max(L[0].juros, x.valor * x.taxa2))} por mês.`}`;
    q.push(['Juros no 1º mês', brl(L[0].juros), '--err']);
  } else {
    if (d.m === 'par') {
      quando = `${x.meses} ${x.meses > 1 ? 'parcelas' : 'parcela'} de`;
      total = brl(paga);
      dica = '';
    } else {
      quando = `Pagando ${brl(paga)} por mês, acaba em`;
      total = prazo(f.m);
      const mais = Math.max(10, Math.ceil(paga / 50) * 10),
        g = divida({ ...x, paga: paga + mais }).at(-1),
        eco = f.jurosTot - g.jurosTot;
      dica =
        eco >= 0.01
          ? `Com ${brl(mais)} a mais por mês, ${g.m < f.m ? `acaba ${meses1(f.m - g.m)} antes e ` : ''}você economiza ${brl(eco)} em juros.`
          : '';
    }
    if (naTampa) dica += `${dica ? ' ' : ''}Os juros pararam no limite da lei: no cartão, não podem passar do valor da dívida.`;
    q.push(['Juros', brl(f.jurosTot), '--err'], ['Total a pagar', brl(f.pagoTot)]);
    q.push(['Para cada R$ 100 que deve, paga', brl((f.pagoTot / x.valor) * 100)]);
  }
  if (d.t === 'che' && x.taxa1 > 0.08)
    dica += `${dica ? ' ' : ''}Os juros do cheque especial têm limite de 8% ao mês. Confira a taxa com o banco.`;
  q.push(
    ['Taxa' + (d.t === 'rot' ? ' no 1º mês' : ''), `${dvTx(x.taxa1 * 100, 'm')}% ao mês`],
    d.t === 'rot'
      ? ['Taxa depois', `${dvTx(x.taxa2 * 100, 'm')}% ao mês`]
      : ['Em um ano', `${dvTx(x.taxa1 * 100, 'a')}%`],
  );
  $('dv-w').textContent = quando;
  $('dv-tt').textContent = total;
  $('dv-g').textContent = dica;
  $('dv-q').innerHTML = q
    .map(([l, v, c]) => `<div><span>${c ? `<i style="background:var(${c})"></i>` : ''}${l}</span><b>${v}</b></div>`)
    .join('');
  dvGraf(d, x, L, acaba);
  dvTabela(d, L, acaba);
  dvCompara(d, x);
}
function dvGraf(d, x, L, acaba) {
  const nada = d.m !== 'sem' && !acaba;
  $('dv-sv').parentNode.hidden = nada;
  if (nada) return;
  const ano = L.length > 48,
    sem = d.m === 'sem',
    P = [];
  if (ano)
    for (let i = 0; i < L.length; i += 12) {
      const s = L.slice(i, i + 12);
      P.push({
        a: i / 12 + 1,
        ...s.at(-1),
        juros: s.reduce((t, a) => t + a.juros, 0),
        pago: s.reduce((t, a) => t + a.pago, 0),
      });
    }
  else P.push(...L);
  $('dv-sl').textContent = sem ? 'Como a dívida cresce' : ano ? 'Para onde vai o que você paga no ano' : 'Para onde vai cada pagamento';
  pilha(
    'dv-sv',
    'dv-tp',
    P.map(a => ({
      n: String(ano ? a.a : a.m),
      t: (ano ? 'Ano ' + a.a : 'Mês ' + a.m) + (sem ? '' : `, faltam ${brl(a.saldo)}`),
      d: sem ? x.valor : Math.max(0, a.pago - a.juros),
      j: sem ? a.jurosTot : Math.min(a.juros, a.pago),
    })),
    [
      ['d', sem ? 'Dívida' : 'Abate a dívida', '--mint'],
      ['j', 'Juros', '--err'],
    ],
    ano ? 'Ano' : 'Mês',
    { acum: sem },
  );
}
function dvTabela(d, L, acaba) {
  const nada = d.m !== 'sem' && !acaba,
    c = d.m === 'sem' ? ['Mês', 'Juros do mês', 'Juros somados', 'Dívida'] : ['Mês', 'Pagamento', 'Juros do mês', 'Falta pagar'];
  $('dv-tab').hidden = nada;
  if (nada) return;
  $('dv-tb').innerHTML =
    `<thead><tr>${c.map(a => `<th scope="col">${a}</th>`).join('')}</tr></thead><tbody>${L.map(
      a =>
        `<tr>${(d.m === 'sem' ? [a.m, brl(a.juros), brl(a.jurosTot), brl(a.saldo)] : [a.m, brl(a.pago), brl(a.juros), brl(a.saldo)]).map(v => `<td>${v}</td>`).join('')}</tr>`,
    ).join('')}</tbody>`;
}
// a mesma dívida, no mesmo número de parcelas, com a taxa média de cada tipo
function dvCompara(d, x) {
  const n = d.m === 'par' ? x.meses : 12,
    conta = (t1, t2, teto) => {
      const y = { valor: x.valor, taxa1: t1, taxa2: t2, meses: n, teto },
        paga = parcelaDivida(y);
      return { paga, j: divida({ ...y, paga }).at(-1).jurosTot };
    },
    V = Object.keys(DVT).map(k => ({
      k,
      nome: DVN[k],
      tx: DVT[k],
      ...conta(DVT[k] / 100, (k === 'rot' ? DVT.par : DVT[k]) / 100, dvCartao(k) ? x.valor : Infinity),
    }));
  V.sort((a, b) => a.tx - b.tx);
  const max = Math.max(...V.map(a => a.j), 0.01);
  $('dv-ch').textContent = `Quanto de juros para pagar ${brl(x.valor)} em ${n} ${n > 1 ? 'parcelas' : 'parcela'}, com a taxa média de cada tipo.`;
  $('dv-cl').innerHTML = V.map(
    a =>
      `<div class="og${a.k === d.t ? ' m' : ''}"><span>${a.nome}${a.k === d.t ? ' (sua escolha)' : ''}</span><b>${brl(a.j)}</b><div><i style="width:${(a.j / max) * 100}%"></i></div><small>${dvTx(a.tx, 'm')}% ao mês, ${dvTx(a.tx, 'a')}% ao ano. ${n} x ${brl(a.paga)}</small></div>`,
  ).join('');
}

/* ---------- eventos ---------- */
{
  const muda = e => {
    e.stopPropagation(); // o formulário de investimento não deve ver estes campos
    if (e.type === 'change' && e.target.tagName !== 'SELECT') return;
    const d = dvE(),
      k = e.target.id.slice(3);
    if (!(k in DV0)) return;
    if (k === 't' && d.t !== e.target.value) d.x = d.y = '';
    if (k === 'u' && d.u !== e.target.value) d.x = d.y = '';
    d[k] = e.target.value.trim();
    dvTela();
    save();
  };
  $('dvf').addEventListener('input', muda);
  $('dvf').addEventListener('change', muda);
  $('dvf').addEventListener('focusout', e => {
    e.stopPropagation();
    const k = e.target.id?.slice(3),
      d = dvE(),
      v = k === 'v' || k === 'p' ? ler(e.target.value) : null;
    if (v != null && !isNaN(v)) d[k] = num(v);
    setTimeout(() => {
      dvCampos();
      save();
    });
  });
  $('dvf').addEventListener('click', e => {
    const m = e.target.dataset?.dm;
    if (m) dvE().m = m;
    else if (e.target.id === 'dv-md') Object.assign(dvE(), { x: '', y: '' });
    else return;
    dvTela();
    save();
  });
  $('dvb').onclick = () => {
    dvE().on = true;
    controles();
    dvTela();
    dvTaxas();
    save();
  };
}
