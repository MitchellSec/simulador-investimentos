// Depósitos de renda fixa, ações e ETFs

/* juros compostos já guardados: cada depósito rende da própria data até hoje */
// e cada resgate sai do saldo na data em que foi feito.
const dias = (a, b) => Math.max(0, Math.round((new Date(b + 'T12:00') - new Date(a + 'T12:00')) / 864e5));
const saldoEm = (x, d) => (x.tp === 'a' ? (d >= x.em ? cent(x.q * x.p) : x.v) : saldoDe(x, d));
const valeHoje = x => Math.max(0, saldoEm(x, hoje())),
  resgatado = x => soma(x.rs, r => r.v);
const falta = x => x.rs.find(r => r.data < x.data || saldoEm(x, r.data) < -0.005); // resgate maior que o saldo da época
const nomeTp = x => (x.tp === 'j' ? 'Outro' : TIPOS[x.tp]);
let jrg = null,
  jrk = null;
let jed = null;
// tipo aberto em "Meus investimentos": f são os fundos, os outros são depósitos que rendem juros
const NOMES = {
    f: 'Fundos imobiliários',
    a: 'Ações e ETFs',
    c: 'CDB ou caixinha',
    l: 'LCI ou LCA',
    t: 'Tesouro Selic',
    p: 'Poupança',
    j: 'Outro',
  },
  tpA = () => (NOMES[S.b.tp] ? S.b.tp : 'f');
function trocaTipo(k) {
  S.b.tp = NOMES[k] ? k : 'f';
  save();
  investimentos();
}
function investimentos() {
  const k = tpA();
  $('tps').innerHTML = Object.entries(NOMES)
    .map(
      ([i, n]) =>
        `<button type="button" data-tp="${i}" aria-pressed="${i === k}">${n}<small>${TEM.por[i] > 0 ? brl(TEM.por[i]) : 'Nada ainda'}</small></button>`,
    )
    .join('');
  $('prh').hidden = !STO.proventos.size;
  $('tf').hidden = k !== 'f';
  $('ta2').hidden = k !== 'a';
  $('tj').hidden = k === 'f' || k === 'a';
  if (k === 'f') compras();
  else if (k === 'a') acoes();
  else guardados();
  dobra();
}
$('tps').onclick = e => {
  const b = e.target.closest('[data-tp]');
  if (!b) return;
  const k = b.dataset.tp;
  trocaTipo(k);
  if (k === 'a') modoA(null);
  else if (k !== 'f') modoJ(null);
  $('tps').querySelector(`[data-tp=${k}]`).focus();
};
function compras() {
  const l = movs('fundos', btn);
  $('fex').hidden = !l.length;
  $('fext').textContent = `${l.length} ${l.length === 1 ? 'registro' : 'registros'} no Histórico`;
  $('fnt').hidden = !CART.size;
  $('fl').hidden = l.length > 0;
  $('fl').innerHTML =
    !l.length && pronto
      ? '<p class="vz">Diga qual fundo comprou, quantas cotas e quanto pagou. O total e a renda por mês aparecem aqui.</p>'
      : '';
}
// taxa sugerida para cada tipo, só enquanto a pessoa não digitou outra
function taxaPadrao() {
  if (jed || ($('jt').value && $('jt').value !== $('jt').dataset.auto)) return;
  const v = x => String(x).replace('.', ','),
    [t, u] = {
      c: ['100', 'c'],
      l: ['90', 'c'],
      t: TX ? [v(TX.selic), 'a'] : ['', 'a'],
      p: TX ? [v(TX.poupanca), 'm'] : ['', 'm'],
      j: ['', 'a'],
    }[tpA()] || ['', 'a'];
  $('jt').value = $('jt').dataset.auto = t;
  $('jtu').value = u;
}
function guardados() {
  const tp = 'fa'.includes(tpA()) ? 'c' : tpA(),
    l = [...STO.guardado.values()].filter(x => x.tp === tp).sort(datasDesc),
    dep = soma(l, x => x.v),
    resg = soma(l, resgatado),
    vale = TEM.por[tp] || 0;
  $('jpb').hidden = !jed;
  $('jpl').classList.toggle('two', !!jed);
  if (!jed) $('jp').value = tp;
  taxaPadrao();
  if (!$('jd').value) $('jd').value = hoje();
  $('js').disabled = !pronto;
  $('jeb').hidden = $('jp').value === 'p';
  $('jfig').innerHTML = l.length
    ? `<div><span>Tem hoje</span><b>${brl(vale)}</b></div><div><span>Depositou</span><b>${brl(dep)}</b></div>${resg ? `<div><span>Resgatou</span><b>${brl(resg)}</b></div>` : ''}<div><span>Já rendeu</span><b class="up">+ ${brl(Math.max(0, vale + resg - dep))}</b></div>`
    : '';
  $('jl').innerHTML = l.length
    ? l
        .map(x => {
          const h = valeHoje(x),
            i = esc(x.id);
          return `<div class="li"><b>${esc(x.n || nomeTp(x))}</b><b>${brl(h)}</b><span>${dia2(x.data)}, ${brl(x.v)} a ${pct(x.tx * 100)} ao ano${x.rs.length ? `<br>Resgatou ${brl(resgatado(x))}` : ''}${x.ven && h >= 0.005 ? `<br>${x.ven <= hoje() ? `<span style="color:var(--av)">Venceu em ${dia2(x.ven)}</span>` : `Vence em ${dia2(x.ven)}`}` : ''}</span><span class="up" style="text-align:right">+ ${brl(h + resgatado(x) - x.v)}</span>${jrg === x.id ? `<form class="rg" data-rg="${i}" novalidate><div class="two"><div><label class="t" for="rv">Valor resgatado</label><div class="f"><span>R$</span><input id="rv" inputmode="decimal" autocomplete="off" value="${x.rs[jrk] ? num(x.rs[jrk].v) : ''}"></div></div><div><label class="t" for="rd">Data do resgate</label><div class="f"><input type="date" id="rd" value="${x.rs[jrk]?.data || hoje()}"></div></div></div><p class="err" id="re" role="alert"></p><div class="row"><button class="go">Salvar resgate</button><button type="button" class="lnk" data-rc="1">Cancelar</button></div></form>` : ''}<div class="row" style="grid-column:1/-1">${h >= 0.005 && jrg !== x.id ? `<button type="button" class="lnk" data-rj="${i}">Resgatar</button>` : ''}<button type="button" class="lnk" data-pj="${i}">Repetir</button>${opc(btn('ej', x.id, 'Editar') + btn('dj', x.id, 'Excluir'), 'depósito')}</div></div>`;
        })
        .join('')
    : pronto
      ? '<p class="vz">Registre quanto depositou, quando e a que taxa. O valor de hoje, já com os juros, aparece aqui.</p>'
      : '';
}
/* ações e ETFs: a pessoa informa o preço. As regras da B3 não deixam o site redistribuir as cotações sem contrato. */
let aed = null;
const nAc = n => `${nc(n)} ${n === 1 ? 'ação' : 'ações'}`;
function acoes() {
  const l = [...STO.guardado.values()].filter(x => x.tp === 'a').sort((a, b) => valeHoje(b) - valeHoje(a)),
    pago = soma(l, x => x.v),
    vale = TEM.por.a || 0,
    g = vale - pago;
  $('as').disabled = !pronto;
  if (!$('ad').value) $('ad').value = hoje();
  $('afig').innerHTML = l.length
    ? `<div><span>Vale hoje</span><b>${brl(vale)}</b></div><div><span>Você pagou</span><b>${brl(pago)}</b></div><div><span>Resultado</span><b class="${cl(g)}">${sinal(g)} <span style="white-space:nowrap">(${pct(Math.round((g / pago) * 1e4) / 100).replace('-', '−')})</span></b></div>`
    : '';
  $('al').innerHTML = l.length
    ? l
        .map(x => {
          const v = valeHoje(x),
            g = v - x.v,
            i = esc(x.id),
            velho = diasEntre(x.em, hoje()) > 30;
          return `<div class="h"><b>${esc(x.n)}</b><b>${brl(v)}</b><div class="un"><span>Preço de ${dia2(x.em)}<b>${brl(x.p)}</b></span><span>Preço médio pago<b>${brl(x.pm)}</b></span><span>Quantidade<b>${nAc(x.q)}</b></span></div>
<p>Resultado <strong class="${cl(g)}">${sinal(g)}</strong>${velho ? '. <span style="color:var(--av)">Faz mais de um mês que você não atualiza o preço</span>' : ''}</p><div class="row"><button type="button" class="lnk" data-ap="${i}">Atualizar preço</button><button type="button" class="lnk" data-ae="${i}">Editar</button><button type="button" class="lnk exc" data-ax="${i}">Excluir</button></div></div>`;
        })
        .join('')
    : pronto
      ? '<p class="vz">Diga qual ação ou ETF você tem, quantas e quanto pagou. O total entra na sua carteira.</p>'
      : '';
}
function modoA(id) {
  const o = STO.guardado.get(id),
    a = o?.tp === 'a' ? o : null;
  aed = a ? id : null;
  $('ah').textContent = a ? `Editar ${a.n}` : 'Registrar ação ou ETF';
  $('ac').hidden = !a;
  $('ae').textContent = '';
  $('at').value = a ? a.n : '';
  $('aq').value = a ? a.q : '';
  $('apm').value = a ? num(a.pm) : '';
  $('app').value = a ? num(a.p) : '';
  $('ad').value = a ? a.data : hoje();
  acoes();
}
$('ac').onclick = () => {
  modoA(null);
  fechaForm('af');
};
$('af').addEventListener('submit', async e => {
  e.preventDefault();
  if (!pronto) return;
  const E = t => ($('ae').textContent = t),
    n = $('at').value.trim().toUpperCase().replace(/F$/, ''),
    q = ler($('aq').value),
    pm = ler($('apm').value),
    p = $('app').value.trim() ? ler($('app').value) : pm,
    d = $('ad').value,
    velho = STO.guardado.get(aed);
  if (!valida(n)) return E('Digite o código da ação, como PETR4 ou BOVA11.');
  if (ativos().some(a => a.t === n)) return E(`${n} é fundo imobiliário. Registre em Fundos imobiliários.`);
  if ([...STO.guardado.values()].some(x => x.tp === 'a' && x.n === n && x.id !== aed))
    return E(`Você já tem ${n} na lista. Edite a quantidade e o preço médio dela.`);
  if (!Number.isInteger(q) || q < 1 || q > 1e8) return E('A quantidade precisa ser um número inteiro, como 10.');
  if (!(pm > 0) || pm > 1e6) return E('Informe o preço médio que você pagou, como 32,50.');
  if (!(p > 0) || p > 1e6) return E('Informe o preço de hoje, como 34,10.');
  if (!dataOk(d) || d > hoje() || d < '1994-07-01') return E('Escolha a data da compra, até hoje.');
  E('');
  $('as').disabled = true;
  const id = aed || novoId(),
    em = velho && velho.p === p ? velho.em : hoje(),
    { id: _, ...antes } = velho || {};
  try {
    await grava('guardado', id, { tp: 'a', n, q, pm, p, em, v: cent(q * pm), data: d, tx: 0, rs: [] });
    modoA(null);
    fechaForm('af');
    desfazer('aundo', velho ? `${n} atualizada.` : `${n} salva.`, () =>
      velho ? grava('guardado', id, antes) : apaga('guardado', id),
    );
  } catch {
    E('Não consegui salvar. Seus dados continuam no formulário, tente de novo.');
  }
  $('as').disabled = false;
});
$('al').onclick = async e => {
  const { ap, ae, ax } = e.target.dataset;
  if (ap || ae) {
    modoA(ap || ae);
    foca('af', ap ? 'app' : 'aq');
    if (ap) $('app').select();
    return;
  }
  const o = STO.guardado.get(ax);
  if (!o) return;
  const { id: _, ...d } = o;
  try {
    await apaga('guardado', ax);
    if (aed === ax) modoA(null);
    desfazer('aundo', `${o.n} saiu da carteira.`, () => grava('guardado', ax, d));
  } catch {
    $('aundo').textContent = 'Não consegui excluir. Tente de novo.';
  }
};
function modoJ(id) {
  const o = STO.guardado.get(id);
  jed = o ? id : null;
  const k = o ? o.tp : 'fa'.includes(tpA()) ? 'c' : tpA();
  if (k !== tpA()) {
    S.b.tp = k;
    save();
  }
  $('jh').textContent = o
    ? 'Editar depósito'
    : `Registrar em ${NOMES[k] === 'Outro' ? 'outro investimento' : NOMES[k]}`;
  $('jc').hidden = !o;
  $('je').textContent = '';
  $('jv').value = o ? num(o.v) : '';
  $('jd').value = o ? o.data : hoje();
  $('jven').value = o?.ven || '';
  if (o) {
    $('jn').value = o.n;
    $('jp').value = o.tp;
    $('jt').value = String(+(o.tx * 100).toFixed(4)).replace('.', ',');
    $('jtu').value = 'a';
  } else {
    $('jt').value = '';
    $('jn').value = '';
  }
  investimentos();
}
$('jp').addEventListener('change', () => {
  $('jeb').hidden = $('jp').value === 'p';
});
$('jc').onclick = () => {
  modoJ(null);
  fechaForm('jf');
};
$('jf').addEventListener('focusout', e => {
  if (e.target.id !== 'jv') return;
  const v = ler(e.target.value);
  if (v > 0) e.target.value = num(v);
});
$('jf').addEventListener('submit', async e => {
  e.preventDefault();
  if (!pronto) return;
  const v = ler($('jv').value),
    d = $('jd').value,
    t = ler($('jt').value, 1),
    m = $('jtu').value === 'm',
    cd = $('jtu').value === 'c',
    ven = $('jp').value === 'p' ? '' : $('jven').value,
    E = x => ($('je').textContent = x);
  if (!(v > 0) || v > 1e9) return E('Informe quanto depositou, como 500,00.');
  if (!dataOk(d) || d > hoje() || d < '1994-07-01') return E('Escolha a data do depósito, até hoje.');
  if (ven && (!dataOk(ven) || ven <= d || ven > '2100'))
    return E('O vencimento precisa ser depois da data do depósito.');
  if (t == null || isNaN(t) || t > (m ? 20 : cd ? 300 : 200)) return E('Informe a taxa, como 10 ou 0,8.');
  if (cd && !TX) return E('Ainda não consegui buscar o CDI. Informe a taxa ao ano.');
  E('');
  $('js').disabled = true;
  const id = jed || novoId(),
    velho = STO.guardado.get(id),
    tx = m ? Math.pow(1 + t / 100, 12) - 1 : cd ? cdiAno(t) / 100 : t / 100,
    rs = velho?.rs || [];
  if (falta({ v, data: d, tx, rs, ven }))
    return (($('js').disabled = false), E('Com essa mudança, um resgate ficaria maior do que o saldo da época.'));
  try {
    await grava('guardado', id, {
      tp: $('jp').value,
      n: $('jn').value.trim(),
      v,
      data: d,
      tx,
      ...(ven ? { ven } : {}),
      rs,
    });
    {
      const k = $('jp').value;
      modoJ(null);
      if (k !== tpA()) trocaTipo(k);
    }
    fechaForm('jf');
    desfazer('jundo', velho ? 'Depósito atualizado.' : 'Depósito salvo.', () =>
      velho ? grava('guardado', id, velho) : apaga('guardado', id),
    );
  } catch {
    E('Não consegui salvar. Seus dados continuam no formulário, tente de novo.');
  }
  $('js').disabled = false;
});
$('jl').addEventListener('submit', async e => {
  e.preventDefault();
  const id = e.target.dataset.rg,
    o = STO.guardado.get(id),
    v = ler($('rv').value),
    d = $('rd').value,
    E = x => ($('re').textContent = x);
  if (!o) return;
  if (!(v > 0)) return E('Informe quanto resgatou, como 200,00.');
  if (!dataOk(d) || d > hoje() || d < o.data) return E('Escolha uma data entre o depósito e hoje.');
  const k = jrk,
    { id: _, ...novo } = o,
    sem = o.rs.filter((_, i) => i !== k);
  novo.rs = [...sem, { v, data: d }].sort((a, b) => (a.data < b.data ? -1 : 1));
  if (falta(novo))
    return E(
      `O saldo nessa data era de ${brl(Math.max(0, saldoEm({ ...o, rs: sem }, d)))}, ou outro resgate depois dele ficaria sem saldo.`,
    );
  jrg = jrk = null;
  try {
    await grava('guardado', id, novo);
    desfazer('jundo', `Resgate de ${brl(v)} salvo.`, () => grava('guardado', id, o));
  } catch {
    jrg = id;
    jrk = k;
    $('jundo').textContent = 'Não consegui salvar o resgate. Tente de novo.';
  }
});
$('jl').onclick = async e => {
  const { ej, dj, rj, rc, pj } = e.target.dataset;
  if (pj) {
    modoJ(pj);
    jed = null;
    $('jpb').hidden = true;
    $('jpl').classList.remove('two');
    $('jh').textContent = 'Repetir depósito';
    $('jd').value = hoje();
    $('jven').value = '';
    abreForm('jf').scrollIntoView({ block: 'center' });
    $('jv').focus({ preventScroll: true });
    return;
  }
  if (rj || rc) {
    jrg = rj || null;
    jrk = null;
    guardados();
    $('rv')?.focus();
    return;
  }
  const o = STO.guardado.get(ej || dj);
  if (!o) return;
  if (ej) {
    modoJ(ej);
    abreForm('jf').scrollIntoView({ block: 'center' });
    $('jv').focus({ preventScroll: true });
    return;
  }
  try {
    await apaga('guardado', dj);
    if (jed === dj) modoJ(null);
    desfazer('jundo', 'Depósito excluído.', () => grava('guardado', dj, o));
  } catch {
    $('jundo').textContent = 'Não consegui excluir. Tente de novo.';
  }
};
