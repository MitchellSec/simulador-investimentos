// Calendário do mês, aberto pelo nome do mês em Despesas

let calDia = ''; // dia escolhido
// renda fixa que rende todo dia útil; a poupança só rende no aniversário
const calRende = d => soma([...STO.guardado.values()].filter(g => 'cltj'.includes(g.tp)), g => rendeDia(g, d));
const diaTxt = d => `${dM}-${String(d).padStart(2, '0')}`,
  calNome = (d, o) => new Date(d + 'T12:00').toLocaleDateString('pt-BR', o);
// tudo que aconteceu ou vence em cada dia do mês. t: s saiu, e entrou, p falta pagar, v investimento
function calEventos() {
  const E = {},
    poe = (d, t, n, v, q) => d?.slice(0, 7) === dM && (E[d] ??= []).push({ t, n, v, q });
  for (const d of deM(dM)) poe(d.quando, aPagar(d) ? 'p' : 's', nomeD(d), d.v, d.rep === 'p' ? `Parcela ${d.k} de ${d.x}` : CATS[d.c]);
  for (const x of extras(dM)) poe(x.data, 'e', x.n || 'Renda extra', x.v, 'Renda extra');
  for (const x of STO.proventos.values()) poe(x.data, 'e', 'Dividendo ' + x.t, x.v, 'Fundos imobiliários');
  for (const o of ops()) if (o.data) poe(o.data, 'v', `${o.tp === 'V' ? 'Venda' : 'Compra'} ${o.t}`, o.q * o.v, cotas(o.q));
  for (const g of STO.guardado.values()) {
    const n = g.n || nomeTp(g);
    poe(g.data, 'v', g.tp === 'a' ? 'Ações ' + n : 'Depósito ' + n, g.v, nomeTp(g));
    for (const r of g.rs) poe(r.data, 'v', 'Resgate ' + n, r.v, nomeTp(g));
    if (g.ven) poe(g.ven, 'v', n + ' vence', valeHoje(g), 'Vencimento');
    if (g.tp === 'p') {
      const a = poupancaRende(g.data, dM);
      if (a && saldoEm(g, a) >= 0.005) poe(a, 'v', g.n ? `${g.n}: poupança rende` : 'Poupança rende', 0, 'Aniversário do depósito');
    }
  }
  const l = STO.config.get('lembrete');
  if (+l?.dia && dM >= hoje().slice(0, 7)) poe(+l.dia < 0 ? fimMes(dM) : diaTxt(+l.dia), 'v', 'Dia de depositar', +l.valor || 0, 'Lembrete');
  return E;
}
function calTela() {
  const aberto = !$('cal').hidden;
  $('cal-b').setAttribute('aria-expanded', aberto);
  if (!aberto) return;
  const E = pronto ? calEventos() : {},
    F = feriados(+dM.slice(0, 4)),
    h = hoje(),
    n = +fimMes(dM).slice(8),
    ini = new Date(dM + '-01T12:00').getDay();
  if (calDia.slice(0, 7) !== dM) calDia = h.slice(0, 7) === dM ? h : '';
  // quanto dá para gastar por dia até o fim do mês, só no mês atual e se sobrar algo
  const { s, sobra } = resumoD(dM),
    livre = s ? cent(sobra - s.g) : 0,
    resta = n - +h.slice(8) + 1;
  $('cal-h').innerHTML =
    `<b>Hoje é ${calNome(h, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</b>` +
    (h.slice(0, 7) !== dM
      ? '<button type="button" class="ap" data-ch="1">Ir para hoje</button>'
      : `<span>${resta === 1 ? 'Último dia do mês.' : `Faltam ${resta - 1} ${resta === 2 ? 'dia' : 'dias'} para o mês acabar.`}${pronto && livre > 0 ? ` Dá para gastar até ${brl(Math.floor((livre / resta) * 100) / 100)} por dia.` : ''}</span>`);
  const U = Array.from({ length: n }, (_, i) => diaTxt(i + 1)).filter(rendeNoDia),
    vem = U.filter(d => d >= h).length,
    mesR = pronto ? cent(soma(U, calRende)) : 0;
  $('cal-r').innerHTML =
    `<b>${U.length} dias rendem</b> e ${n - U.length} não rendem em ${nomeMes(dM)}.` +
    (h.slice(0, 7) === dM ? ` ${vem ? `Ainda ${vem === 1 ? 'falta 1 dia que rende' : `faltam ${vem} dias que rendem`}, contando ${rendeNoDia(h) ? 'hoje' : 'os próximos'}.` : 'Os dias que rendem deste mês já passaram.'}` : '') +
    (mesR ? ` Sua renda fixa rende cerca de ${brl(mesR)} no mês, antes do imposto.` : '');
  let o = '<tr>' + '<td></td>'.repeat(ini);
  for (let d = 1; d <= n; d++) {
    const k = diaTxt(d),
      L = E[k] || [],
      sai = cent(soma(L.filter(x => x.t === 's' || x.t === 'p'), x => x.v)),
      T = ['s', 'e', 'p', 'v'].filter(t => L.some(x => x.t === t)),
      f = F[k],
      rende = rendeNoDia(k),
      diz = [
        calNome(k, { weekday: 'long', day: 'numeric', month: 'long' }),
        k === h ? 'hoje' : '',
        rende ? 'rende' : 'não rende',
        f ? f.n : '',
        sai ? (olho ? 'com gastos' : `gastos de ${brl(sai)}`) : '',
        T.includes('e') ? 'com entrada' : '',
        T.includes('p') ? 'com conta a pagar' : '',
        T.includes('v') ? 'com investimento' : '',
      ];
    if (d > 1 && (ini + d - 1) % 7 === 0) o += '</tr><tr>';
    o +=
      `<td><button type="button" data-cd="${k}" class="${[k === h && 'hj', rende ? 'ren' : 'nao'].filter(Boolean).join(' ')}" aria-pressed="${k === calDia}"${k === h ? ' aria-current="date"' : ''}>` +
      `<span class="lido">${esc(diz.filter(Boolean).join(', '))}</span><b aria-hidden="true">${d}</b><small aria-hidden="true">${sai ? (olho ? '••' : sai < 1000 ? Math.round(sai) || '<1' : short(sai)) : ''}</small><span class="pts" aria-hidden="true">${T.map(t => `<i class="${t}"></i>`).join('')}${f ? '<i class="ff"></i>' : ''}</span></button></td>`;
  }
  $('cal-g').innerHTML = o + '<td></td>'.repeat((7 - ((ini + n) % 7)) % 7) + '</tr>';
  calDetalhe(E, F);
}
function calDetalhe(E, F) {
  if (!calDia) {
    $('cal-d').innerHTML = '<p class="hint">Toque em um dia para ver o que aconteceu.</p>';
    return;
  }
  const L = E[calDia] || [],
    f = F[calDia],
    v = t => cent(soma(L.filter(x => t.includes(x.t)), x => x.v)),
    sai = v('sp'),
    ent = v('e'),
    nm = calNome(calDia, { weekday: 'long', day: 'numeric', month: 'long' });
  $('cal-d').innerHTML =
    `<h3>${nm[0].toUpperCase() + nm.slice(1)}</h3>` +
    (f ? `<p class="hint">${f.n}${f.f ? ', feriado nacional' : f.n === 'Páscoa' ? '' : ', ponto facultativo'}</p>` : '') +
    `<p class="hint">${
      rendeNoDia(calDia)
        ? `<b class="up">Rende.</b> Dia útil: CDB, caixinha, LCI, LCA e Tesouro ${calDia < hoje() ? 'renderam' : 'rendem'}.${calRende(calDia) >= 0.005 ? ` Os seus, cerca de ${brl(calRende(calDia))}.` : ''}`
        : `<b>Não rende.</b> ${f && !/^Páscoa$/.test(f.n) ? 'Feriado bancário' : 'Fim de semana'}: o rendimento continua no próximo dia útil.`
    }</p>` +
    (sai && ent ? `<p class="hint">Saiu ${brl(sai)} e entrou ${brl(ent)}.</p>` : '') +
    (L.length
      ? L.map(
          x =>
            `<div class="li"><b>${esc(x.n)}</b><b class="${x.t === 'e' ? 'up' : x.t === 'v' ? '' : 'dn'}">${x.v ? (x.t === 'e' ? '+ ' : '') + brl(x.v) : ''}</b><span>${esc(x.q || '')}${x.t === 'p' ? ', <span style="color:var(--av)">falta pagar</span>' : ''}</span></div>`,
        ).join('')
      : `<p class="vz">${calDia > hoje() ? 'Nada previsto para este dia.' : 'Nada registrado neste dia.'}</p>`) +
    '<div class="row"><button type="button" class="lnk" data-cn="d">Registrar despesa</button><button type="button" class="lnk" data-cn="r">Renda extra</button></div>';
}
// O calendário é um só e muda de lugar: começo do Início ou topo de Despesas. No Início ele fica pequeno, com o dia de hoje.
function calTitulo() {
  const ini = $('cal-tudo').parentNode.id === 'cal-inicio',
    h = hoje();
  $('dsp-m').textContent = (ini && dM === h.slice(0, 7) ? +h.slice(8) + ' de ' : '') + nomeMes(dM, true);
}
function calLugar(tela) {
  const lugar = $(tela === 'inicio' ? 'cal-inicio' : 'cal-lugar');
  if ((tela !== 'inicio' && tela !== 'carteira') || $('cal-tudo').parentNode === lugar) return;
  if (!$('cal').hidden) calFecha();
  lugar.append($('cal-tudo'));
  // o Início fala sempre do mês atual
  if (tela === 'inicio' && dM !== hoje().slice(0, 7)) andaM(mesNum(hoje()) - mesNum(dM));
  else calTitulo();
}
const calFecha = () => {
  $('cal').hidden = true;
  $('cal-b').setAttribute('aria-expanded', false);
  semCamada('cal');
};
$('cal-b').onclick = () => {
  if (!$('cal').hidden) return calFecha();
  $('cal').hidden = false;
  calTela();
  camada('cal', calFecha);
};
$('cal').onclick = e => {
  const b = e.target.closest('button');
  if (!b) return;
  const { cd, ch, cn } = b.dataset;
  if (cd) {
    calDia = cd;
    calTela();
    $('cal-g').querySelector(`[data-cd="${cd}"]`).focus({ preventScroll: true });
  } else if (ch) {
    calDia = hoje();
    andaM(mesNum(hoje()) - mesNum(dM));
  } else if (cn) {
    const d = calDia;
    calFecha();
    // fechar volta um passo no histórico; o formulário abre depois disso, em Despesas
    setTimeout(
      () =>
        vaiPara('desp', () => {
          if (d.slice(0, 7) !== dM) andaM(mesNum(d) - mesNum(dM));
          if (cn === 'r') {
            rxAbre();
            $('rx-d').value = d;
            return;
          }
          modoD(null);
          $('dsp-dt').value = d;
          ajeitaD();
          foca('dspf', 'dsp-n');
        }),
      120,
    );
  }
};
