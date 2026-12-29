// Tela Início

/* início: o resumo de tudo que a pessoa registrou */
// verde quando sobra, vermelho quando as despesas passam do salário
const corSobra = v => (v > 0 ? 'up' : v < 0 ? 'dn' : '');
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
  $('itot').textContent = brl(TEM.vale);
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
        const l = [...CART.values()].filter(c => c.q > 0).map(c => c.t),
          // o valor usa o preço de mercado, não o que foi pago: a data mostra se ele está velho
          d = l
            .map(t => {
              const o = S.b.pr[t],
                x = achar(t);
              return ler(o?.bp) > 0 ? o.em : x?.em ? iso(x.em) : BD.ativos.includes(x) ? BD.consultado : '';
            })
            .sort()[0];
        return (l.length > 3 ? `${l.length} fundos` : l.join(', ')) + (d ? `. Preço de mercado de ${dia2(d)}` : '');
      }
      const n = qtd(k);
      return n > 1 ? `${n} depósitos` : n ? '1 depósito' : '';
    };
  $('iond').innerHTML = P.map(
    ([k, v]) =>
      `<a class="bl" href="#carteira" data-ti="${k}"><h2>${k === 'j' ? 'Outros' : TIPOS[k]}</h2><b>${brl(v)}</b><span>${esc(det(k))}</span></a>`,
  ).join('');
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
    $('iav').innerHTML = av.join('');
  }
  $('ilm').hidden = $('lr').hidden;
  $('ilp').textContent = $('lp').textContent;
  $('ilt').textContent = $('lt').textContent;
  $('ilo').hidden = $('lok').hidden;
  {
    const m = hoje().slice(0, 7),
      { l, t, s, sobra } = resumoD(m);
    $('idp').hidden = false;
    $('idh').textContent = l.length && s ? `${sobra < 0 ? 'Passou do salário' : 'Sobra'} em ${nomeMes(m)}` : 'Despesas';
    $('idv').textContent = l.length ? brl(s ? Math.abs(sobra) : t) : '';
    $('idv').className = l.length && s ? corSobra(sobra) : '';
    const al = porCategoria(l)
      .map(x => [x.c, LIM()[x.c] ? estadoLimite(x.v, LIM()[x.c]) : 'ok'])
      .filter(x => x[1] !== 'ok')
      .sort((a, b) => (b[1] === 'passou') - (a[1] === 'passou'));
    $('idl').hidden = !al.length;
    $('idl').textContent = al.length
      ? `${CATS[al[0][0]]} ${al[0][1] === 'passou' ? 'passou do limite' : 'está perto do limite'}${al.length > 1 ? `, e mais ${al.length - 1}` : ''}`
      : '';
    $('idt').textContent = l.length
      ? s
        ? `Despesas de ${brl(t)}`
        : `Gastos em ${nomeMes(m)}`
      : 'Anote seus gastos e veja quanto sobra do salário';
  }
  trilha();
  $('iul').hidden = !M.length;
  $('iuld').innerHTML = M.slice(0, 4)
    .map(
      x =>
        `<div class="li"><b>${esc(x.t)}</b><b class="${x.c || ''}">${x.v}</b><span>${x.data ? dia2(x.data) : 'Sem data'}</span>${opc(x.b, esc(x.t))}</div>`,
    )
    .join('');
}
$('ilo').onclick = () => $('lok').click();
$('inicio').addEventListener('click', e => {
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
