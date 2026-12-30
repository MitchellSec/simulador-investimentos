// Tela Início

/* início: o resumo de tudo que a pessoa registrou */
// verde quando sobra, vermelho quando as despesas passam do salário
const corSobra = v => (v > 0 ? 'up' : v < 0 ? 'dn' : '');
// o Início é só resumo: cada lista mostra no máximo isto, o resto fica na tela de cada assunto
const NO_INICIO = { tipos: 3, avisos: 2, lancamentos: 3 };
let avTudo = false;
function inicio() {
  $('ist').hidden = pronto;
  const tem = TEM.vale > 0,
    meu = nomeMeu(),
    nome = meu && meu.length <= 20 ? meu : nomeDono().trim().split(/\s+/)[0];
  $('iola').textContent = nome ? `Olá, ${nome}` : 'Início';
  const M = pronto ? movs('tudo', btn) : [];
  $('iva').hidden = !pronto || M.length > 0;
  $('ich').hidden = !pronto || !M.length;
  if (!pronto) {
    ['ion', 'ilm', 'iul', 'idp', 'iav'].forEach(i => ($(i).hidden = true));
    return;
  }
  const m = mesDe(hoje()),
    div = soma(
      [...STO.proventos.values()].filter(x => mesDe(x.data) === m),
      x => x.v,
    ),
    mes = Math.max(0, jurosNoMes(m)) + div;
  $('itot').textContent = brl(TEM.inv.total);
  $('irn').innerHTML =
    mes >= 0.005
      ? `<b class="up">+ ${brl(mes)}</b> em ${new Date().toLocaleDateString('pt-BR', { month: 'long' })}`
      : 'Sem rendimento neste mês';
  const P = Object.entries(TEM.por)
    .filter(([, v]) => v > 0)
    .sort((a, b) => b[1] - a[1]);
  $('ion').hidden = !tem;
  const qtd = k => [...STO.guardado.values()].filter(x => x.tp === k && valeHoje(x) > 0).length,
    det = k => {
      if (k === 'a') {
        const l = [...new Set([...STO.guardado.values()].filter(x => x.tp === 'a').map(x => x.n))];
        return l.length > 3 ? `${l.length} papéis` : l.join(', ');
      }
      if (k === 'f') {
        const l = [...CART.values()].filter(c => c.q > 0).map(c => c.t);
        return l.length > 3 ? `${l.length} fundos` : l.join(', ');
      }
      const n = qtd(k);
      return n > 1 ? `${n} depósitos` : n ? '1 depósito' : '';
    };
  const P1 = P.length > NO_INICIO.tipos + 1 ? P.slice(0, NO_INICIO.tipos) : P,
    P2 = P.slice(P1.length);
  $('iond').innerHTML = P1.map(
    ([k]) =>
      `<a class="bl" href="#carteira" data-ti="${k}"><h2>${k === 'j' ? 'Outros' : TIPOS[k]}</h2><b>${brl(TEM.inv.por[k] || 0)}</b><span>${esc(det(k))}</span></a>`,
  )
    .concat(
      P2.length
        ? `<a class="bl" href="#carteira" data-ti="${P2[0][0]}"><h2>Mais ${P2.length} investimentos</h2><b>${brl(soma(P2, ([k]) => TEM.inv.por[k] || 0))}</b><span>${P2.map(([k]) => (k === 'j' ? 'Outros' : TIPOS[k])).join(', ')}</span></a>`
        : [],
    )
    .join('');
  {
    const h = hoje(),
      lim = dTxt(dUTC(h) + 30 * DIA),
      av = [...STO.guardado.values()]
        .filter(x => x.ven && x.ven <= lim && valeHoje(x) >= 0.005)
        .sort((a, b) => (a.ven < b.ven ? -1 : 1))
        .map(x => {
          const n = diasEntre(h, x.ven),
            nt = nomeTp(x);
          return `<a class="bl" href="#carteira" data-ti="${x.tp}"><h2>${esc(x.n || nt)} ${x.ven < h ? 'já venceu' : n === 0 ? 'vence hoje' : n === 1 ? 'vence amanhã' : `vence em ${n} dias`}</h2><b>${brl(valeHoje(x))}</b><span>${x.ven < h ? `Venceu em ${dia2(x.ven)}. Registre o resgate ou mude o vencimento` : `${x.n ? nt + ', ' : ''}${dia2(x.ven)}`}</span></a>`;
        });
    const ir = irFalta(),
      t = soma(ir, x => x.pagar),
      p = ir[0];
    if (p)
      av.push(
        `<a class="bl" href="#extrato"><h2>Imposto da venda de fundos</h2><b>${brl(t)}</b><span>${irTarde(p.m) ? 'O prazo já passou. Veja no Extrato' : `Pague ${irPrazo(p.m)}`}</span></a>`,
      );
    $('iav').hidden = !av.length;
    const corta = !avTudo && av.length > NO_INICIO.avisos + 1;
    $('iav').innerHTML =
      (corta ? av.slice(0, NO_INICIO.avisos) : av).join('') +
      (corta ? `<button type="button" class="ap" data-av="1">Ver mais ${av.length - NO_INICIO.avisos} avisos</button>` : '');
  }
  $('ilm').hidden = $('lr').hidden;
  $('ilp').textContent = $('lp').textContent;
  $('ilt').textContent = $('lt').textContent;
  $('ilo').hidden = $('lok').hidden;
  {
    const m = hoje().slice(0, 7),
      { l, t, s, sobra } = resumoD(m);
    $('idp').hidden = false;
    $('idh').textContent = l.length ? `Despesas de ${nomeMes(m)}` : 'Despesas';
    $('idv').textContent = l.length ? brl(t) : '';
    const linha = (a, v, c = '', q = '') => `<div><span>${a}${q ? `<small>${q}</small>` : ''}</span><b class="${c}">${v}</b></div>`;
    // resumo do mês: quanto do salário já foi, quanto sobra e quanto dá para gastar depois de guardar
    $('idr').hidden = !l.length;
    $('idr').innerHTML = !l.length
      ? ''
      : (s ? `<div class="bar"><i class="${t > s.v ? 'cheio' : ''}" style="width:${Math.min(100, (t / s.v) * 100)}%"></i></div>` : '') +
        (s
          ? linha(sobra < 0 ? 'Passou do salário' : 'Sobra do salário', brl(Math.abs(sobra)), corSobra(sobra), `de ${brl(s.v)}`) +
            linha('Disponível para gastar', brl(Math.max(0, cent(sobra - s.g))), '', `depois de guardar ${brl(s.g)}`)
          : '') +
        (s ? '' : '<button type="button" class="lnk" data-fo="slf:sv">Informar salário para ver quanto sobra</button>');
    const Q = parcelasAbertas([...STO.despesas.values()], m);
    $('idq').hidden = !Q.length;
    if (Q.length) {
      // o que vem primeiro: as parcelas deste mês ainda não pagas ou, se não houver, as do próximo mês com parcela
      const vem = q => despesasDoMes(Q, q).filter(x => !x.pg.includes(q));
      let q = m;
      while (!vem(q).length) q = mesMais(q, 1);
      $('idqv').textContent = `${brl(soma(vem(q), x => x.v))} em ${nomeMes(q)}`;
      $('idqt').textContent =
        `${Q.length > 1 ? Q.length + ' compras' : '1 compra'}, até ${nomeMes(Q.at(-1).fim, true)}. ` +
        `Falta${soma(Q, x => x.falta) > 1 ? 'm' : ''} ${brl(soma(Q, x => x.resta))}`;
    }
    const al = porCategoria(l)
      .map(x => [x.c, LIM()[x.c] ? estadoLimite(x.v, LIM()[x.c]) : 'ok'])
      .filter(x => x[1] !== 'ok')
      .sort((a, b) => (b[1] === 'passou') - (a[1] === 'passou'));
    $('idl').hidden = !al.length;
    $('idl').textContent = al.length
      ? `${CATS[al[0][0]]} ${al[0][1] === 'passou' ? 'passou do limite' : 'está perto do limite'}${al.length > 1 ? `, e mais ${al.length - 1}` : ''}`
      : '';
    $('idt').textContent = !l.length
      ? STO.despesas.size
        ? `Nenhum gasto em ${nomeMes(m)}`
        : 'Anote seus gastos e veja quanto sobra do salário'
      : s
        ? `${pct(Math.round((t / s.v) * 100))} do salário`
        : '';
  }
  trilha();
  $('iul').hidden = !M.length;
  $('iuld').innerHTML = M.slice(0, NO_INICIO.lancamentos)
    .map(
      x =>
        `<div class="li"><b>${esc(x.t)}</b><b class="${x.c || ''}">${x.v}</b><span>${x.data ? dia2(x.data) : 'Sem data'}</span>${opc(x.b, esc(x.t))}</div>`,
    )
    .join('');
}
$('ilo').onclick = () => $('lok').click();
$('inicio').addEventListener('click', e => {
  if (e.target.closest('[data-av]')) {
    avTudo = true;
    inicio();
    return;
  }
  if (e.target.closest('[data-pa]')) setTimeout(() => $('dsp-pa').scrollIntoView({ block: 'start' }), 60);
  const ti = e.target.closest('[data-ti]')?.dataset.ti;
  if (ti) {
    trocaTipo(ti);
    return;
  }
  if (e.target.closest('[data-ex]')) {
    location.hash = 'extrato';
    return;
  }
  const f = e.target.closest('[data-ia]')?.dataset.ia;
  if (!f) return;
  if (f === 'cf' || f === 'pf') trocaTipo('f');
  if (f === 'jf' && 'fa'.includes(tpA())) trocaTipo('c');
  vaiPara(FORM_PERFIL[f] || 'inv', () => {
    if (f === 'jf') modoJ(null);
    if (f === 'cf') modo(null);
    aberto.add(f);
    if (f === 'pf') {
      $('prs').hidden = false;
      if (ped) modoP(null);
    }
    foca(f, { jf: 'jv', cf: 'cq', pf: 'pva', of: 'ov' }[f]);
  });
});
