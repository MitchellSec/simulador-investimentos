// 13º, férias, FGTS, rescisão e PJ

/* trabalhista: aprendiz, CLT e PJ. Estado em S.b.tr, só neste aparelho */
const WT = { apr: 'Jovem aprendiz', clt: 'CLT', pj: 'PJ' },
  WK = ['13', 'fg', 'fe', 're'],
  WC = {
    wsal: 'sal',
    wini: 'ini',
    wmot: 'mot',
    wsai: 'sai',
    wfim: 'fim',
    wavi: 'avi',
    wfer: 'fer',
    wadi: 'adi',
    wdia: 'dia',
    wven: 'ven',
    wfgt: 'fgt',
    wdep: 'dep',
    wreg: 'reg',
    wimp: 'imp',
    wmes: 'mes',
  };
const WM = {
  apr: [
    ['fim', 'Fim do contrato'],
    ['pedido', 'Pedi para sair'],
    ['empresa', 'Empresa encerrou'],
    ['justa', 'Falta grave'],
  ],
  clt: [
    ['sem', 'Sem justa causa'],
    ['pedido', 'Pedi para sair'],
    ['acordo', 'Acordo'],
    ['justa', 'Justa causa'],
    ['fim', 'Fim do contrato temporário'],
  ],
};
const WA = {
  sem: [
    ['i', 'Pago pela empresa'],
    ['t', 'Trabalhado'],
  ],
  acordo: [
    ['i', 'Pago pela metade'],
    ['t', 'Trabalhado'],
  ],
  pedido: [
    ['t', 'Trabalhado ou dispensado'],
    ['n', 'Não cumprido'],
  ],
};
const WD = {
  apr: [
    'Carteira assinada e contrato de até 2 anos',
    'FGTS de 2% do salário por mês',
    '13º salário',
    'Férias de 30 dias com 1/3 a mais, depois de 12 meses. Para menor de 18, junto com as férias da escola',
    'Até 6 horas por dia. Até 8 horas só para quem terminou o ensino fundamental, com as aulas incluídas',
    'Vale-transporte',
    'Menor de 18 não trabalha à noite',
    'No fim do contrato: 13º, férias e saque do FGTS. Não tem aviso prévio nem multa de 40%',
  ],
  clt: [
    'FGTS de 8% do salário por mês',
    '13º salário em duas parcelas: até 30 de novembro e até 20 de dezembro',
    'Férias de 30 dias com 1/3 a mais, e a opção de vender 10 dias',
    'Até 42 horas por semana e dois dias de descanso, desde 16/12/2026. Passa para 40 horas em 16/12/2027',
    'Hora extra com pelo menos 50% a mais',
    'Vale-transporte',
    'Aviso prévio de 30 dias, mais 3 por ano de empresa, até 90',
    'Demitido sem justa causa: multa de 40% do FGTS, saque e seguro-desemprego, se cumprir os requisitos',
  ],
  pj: [
    'A lei não garante 13º, férias, FGTS nem aviso prévio: vale o que está no contrato',
    'Você emite nota e paga os próprios impostos',
    'O INSS só conta se for pago. No MEI, ele já vem no boleto mensal',
    'MEI pode faturar até R$ 81 mil por ano',
    'Se tem horário fixo, chefe e não pode mandar outra pessoa no lugar, a Justiça pode reconhecer emprego, com os direitos da CLT',
  ],
};
const WN = {
  apr: 'O Congresso aprovou o Estatuto do Aprendiz em dezembro de 2026, e ele ainda depende de sanção. Aqui valem as regras atuais.',
  clt: 'Seu sindicato pode ter regras melhores. Confira a convenção da sua categoria.',
  pj: 'O STF ainda vai decidir quando contratar como PJ é válido (Tema 1389).',
};
const WX =
    'É uma estimativa com as tabelas oficiais de INSS e Imposto de Renda. Não inclui horas extras, comissões, adicionais nem descontos como vale-transporte e plano de saúde. ',
  WO = {
    '13': 'Conta um mês quando você trabalhou 15 dias ou mais nele. A primeira parcela é metade, sem desconto. INSS e imposto saem na segunda.',
    fg: 'O depósito é feito pela empresa e não sai do seu salário. O total estimado usa o salário de hoje em todos os meses e soma o 13º, sem o rendimento do fundo. O saldo certo está no app FGTS.',
    fe: 'O salário das férias vem com 1/3 a mais, e o INSS e o imposto são calculados sobre essa soma. Os 10 dias vendidos não têm desconto. No holerite, o INSS pode mudar um pouco porque junta os outros dias do mês.',
    re: 'Mês com 15 dias ou mais conta inteiro no 13º e nas férias. Aviso pago pela empresa conta como tempo de trabalho. Férias pagas na saída não têm INSS nem imposto. Sem o saldo do FGTS, usamos uma estimativa pelo salário de hoje. Quem está no saque-aniversário só saca a multa. Férias atrasadas mais de um ano podem ser pagas em dobro, e isso não entra aqui. A empresa tem 10 dias para pagar.',
    pj: 'A conta parte de um ano CLT: 12 salários, 13º, 1/3 de férias e FGTS de 8%. Mostra quanto separar do que entra para ter o mesmo. No MEI, usa o boleto de serviços. Não compara INSS, imposto de renda da pessoa nem benefícios.',
  };
const trE = () => (S.b.tr && typeof S.b.tr === 'object' ? S.b.tr : (S.b.tr = {})),
  linhas = l =>
    `<div class="figs">${l
      .filter(Boolean)
      .map(([a, b, c]) => `<div><span>${a}</span><b class="${c || ''}">${b}</b></div>`)
      .join('')}</div>`,
  bl = (t, l) => `<h3>${t}</h3>${linhas(l)}`,
  men = v => '− ' + brl(v),
  dOk = x => /^\d{4}-\d{2}-\d{2}$/.test(x || '') && x >= '1960-01-01' && x <= '2100-01-01';
function trCampos() {
  const x = trE(),
    t = WT[x.t] ? x.t : '',
    mots = WM[t] || [];
  if (!mots.some(m => m[0] === x.mot)) x.mot = mots[0]?.[0];
  const av = (t === 'clt' && WA[x.mot]) || [];
  if (!av.some(a => a[0] === x.avi)) x.avi = av[0]?.[0];
  const op = l => l.map(([v, n]) => `<option value="${v}">${n}</option>`).join('');
  $('wmot').innerHTML = op(mots);
  $('wavi').innerHTML = op(av);
  const s = salario(),
    pad = {
      dia: '30',
      ven: '0',
      fer: '0',
      dep: '0',
      reg: 'mei',
      imp: '6',
      mes: '12',
      sai: hoje(),
      sal: t !== 'pj' && s ? num(s.v) : '',
    };
  for (const i in WC) {
    const c = WC[i] === 'sal' && t === 'pj' ? 'fat' : WC[i];
    $(i).value = x[c] ?? pad[WC[i]] ?? '';
  }
}
function trab() {
  const x = trE(),
    t = WT[x.t] ? x.t : '';
  $('wq').hidden = !!t;
  $('wc').hidden = $('wds').hidden = !t;
  if (!t) return miniVe();
  trCampos();
  const pj = t === 'pj',
    k = pj ? 'pj' : WK.includes(x.k) ? x.k : '13';
  document.querySelectorAll('#wtp [data-wt]').forEach(b => b.setAttribute('aria-pressed', b.dataset.wt === t));
  document.querySelectorAll('[data-wk]').forEach(b => b.setAttribute('aria-pressed', b.dataset.wk === k));
  $('wk').hidden = pj;
  $('wdt').textContent = 'Direitos: ' + WT[t];
  $('wdl').innerHTML = WD[t].map(d => `<li>${d}</li>`).join('');
  $('wdn').textContent = WN[t];
  $('wno').textContent = (pj ? '' : WX) + WO[k];
  trConta();
}
function trConta() {
  const x = trE(),
    t = x.t,
    pj = t === 'pj',
    k = pj ? 'pj' : WK.includes(x.k) ? x.k : '13',
    extra = {
      emp: k === 're' && t === 'apr' && x.mot === 'empresa',
      av: k === 're' && t === 'clt' && !!WA[x.mot],
      ve: k === 'fe' && t === 'clt' && $('wdia').value === '30',
      imp: pj && $('wreg').value === 'sim',
    };
  document.querySelectorAll('#wf [data-p]').forEach(e => {
    const p = e.dataset.p;
    e.hidden = p in extra ? !extra[p] : !p.split(' ').includes(k);
  });
  $('wsl').textContent = pj ? 'Recebe por mês' : 'Salário bruto';
  const L = i => {
      const v = ler($(i).value);
      return v == null ? null : v;
    },
    sal = L('wsal'),
    ini = dOk($('wini').value) ? dUTC($('wini').value) : null,
    sai = dOk($('wsai').value) ? dUTC($('wsai').value) : null,
    dep = +$('wdep').value || 0,
    hj = dUTC(hoje()),
    ano = +hoje().slice(0, 4),
    tipo = t;
  const fg = L('wfgt'),
    ad = L('wadi'),
    prev = dOk($('wfim').value) ? dUTC($('wfim').value) : null;
  let e = '',
    h = '';
  const num0 = (v, m) => v == null || (!isNaN(v) && v <= m);
  if (sal == null) e = '';
  else if (!(sal > 0 && sal <= 1e7)) e = 'Confira o valor: use só números, como 1.500,00.';
  else if (!num0(fg, 1e9) || !num0(ad, 1e7)) e = 'Confira os valores: use só números, como 1.500,00.';
  else if (!pj && ini != null && ini > (k === 're' ? (sai ?? hj) : hj))
    e = 'A data em que começou vem depois da saída ou de hoje.';
  else if (k === 're' && extra.emp && prev != null && prev <= sai)
    e = 'O fim previsto precisa ser depois do último dia.';
  else if (pj && extra.imp && !(ler($('wimp').value || '0', 1) >= 0 && ler($('wimp').value || '0', 1) < 100))
    e = 'Informe os impostos de 0 a 99%.';
  $('we').textContent = e;
  const falta =
    !e &&
    (sal == null
      ? pj
        ? 'Informe quanto recebe por mês para ver a conta.'
        : 'Informe o salário bruto, antes dos descontos.'
      : k === 're' && ini == null
        ? 'Informe quando você começou.'
        : k === 're' && sai == null
          ? 'Informe o último dia de trabalho.'
          : '');
  let w = '',
    v = '',
    g = '',
    o = '';
  const anoTab = k === 're' && sai != null ? new Date(sai).getUTCFullYear() : ano;
  usaAno(anoTab);
  if (!e && !falta) {
    if (k === '13') {
      const r = decimo({ sal, ini, ano, dep });
      w = `13º de ${ano}, líquido`;
      v = brl(r.liq);
      g =
        ini == null
          ? 'Considerando o ano inteiro. Informe quando começou para ver o proporcional.'
          : `${r.av} de 12 meses contam neste ano.`;
      o =
        linhas([
          ['Valor bruto', brl(r.bruto)],
          ['INSS', men(r.inss)],
          ['Imposto de renda', r.ir ? men(r.ir) : 'Isento'],
        ]) +
        bl('Parcelas', [
          ['1ª, até 30 de novembro', brl(r.p1)],
          ['2ª, até 20 de dezembro', brl(r.p2)],
        ]);
    }
    if (k === 'fg') {
      const q = aliqFgts(tipo),
        dm = cent(sal * q);
      w = 'Depósito por mês';
      v = brl(dm);
      g = `${q * 100}% do salário, pago pela empresa.`;
      const est =
          ini != null
            ? fgtsAte({
                sal,
                tipo,
                ini,
                ate: Math.min(hj, maisMeses(dUTC(hoje().slice(0, 8) + '01'), 0) - DIA),
                ano13: hoje().slice(5) >= '12-20' ? ano : ano - 1,
              })
            : null,
        base = fg ?? est;
      o =
        linhas([
          ['No 13º', brl(cent(sal * q))],
          ['No 1/3 de férias', brl(cent((sal * q) / 3))],
          ['Em um ano', brl(cent(sal * q * (13 + 1 / 3)))],
        ]) +
        (base != null
          ? bl('Seu FGTS', [
              [fg != null ? 'Saldo informado' : 'Depositado até agora (estimativa)', brl(base)],
              t === 'clt' ? ['Multa de 40%, se for demitido', brl(cent(base * 0.4))] : null,
              t === 'clt'
                ? ['Total em uma demissão', brl(cent(base * 1.4)), 'up']
                : ['Pode sacar no fim do contrato', brl(base), 'up'],
            ])
          : '');
      if (base == null) h = 'Informe quando começou ou o saldo para ver o total acumulado.';
    }
    if (k === 'fe') {
      const r = ferias({ sal, dias: +$('wdia').value || 30, vende: extra.ve && $('wven').value === '1', dep });
      w = 'Férias, valor líquido';
      v = brl(r.liq);
      if (ini != null) {
        const n = mesesCheios(ini, hj),
          a = Math.floor(n / 12);
        g =
          n < 12
            ? `Você completa 12 meses em ${dia2(dTxt(maisMeses(ini, 12)))}.`
            : `Você já completou ${a} ${a > 1 ? 'períodos' : 'período'} de 12 meses.`;
      }
      const m = ini != null ? mesesFerias(ini, hj) % 12 : 0,
        pr = cent((sal * m) / 12);
      o =
        linhas([
          [`Salário de ${r.d} dias`, brl(r.f)],
          ['1/3 a mais', brl(r.t)],
          r.abono ? ['10 dias vendidos, com 1/3', brl(r.abono)] : null,
          ['INSS', men(r.inss)],
          ['Imposto de renda', r.ir ? men(r.ir) : 'Isento'],
        ]) +
        (m
          ? bl('Proporcional até hoje', [
              [`${m} de 12 meses`, brl(pr)],
              ['1/3 a mais', brl(cent(pr / 3))],
              ['Total', brl(cent((pr * 4) / 3)), 'up'],
            ])
          : '');
    }
    if (k === 're') {
      const r = rescisao({
        tipo,
        motivo: x.mot,
        sal,
        ini,
        sai,
        aviso: x.avi,
        vencidas: +$('wfer').value || 0,
        dep,
        fgts: fg,
        adiantado: ad || 0,
        previsto: prev,
      });
      w = 'Você recebe da empresa';
      v = brl(r.liq);
      g = r.saca
        ? `Mais ${brl(r.saca)} de FGTS para sacar.`
        : 'Nesse caso, o FGTS fica na conta e não pode ser sacado agora.';
      if (r.anos && $('wfer').value === '0')
        h = `Você completou ${r.anos} ${r.anos > 1 ? 'períodos' : 'período'} de 12 meses. Se não tirou alguma dessas férias, marque em "Férias não tiradas".`;
      if (extra.emp && prev == null) h = 'Informe o fim previsto do contrato para incluir a indenização.';
      o =
        bl('A receber', [
          [`Salário de ${r.dias} dias`, brl(r.saldo)],
          r.vAv ? [`Aviso prévio de ${pct(r.dInd).replace('%', '')} dias`, brl(r.vAv)] : null,
          r.d13 ? [`13º, ${r.av13}/12`, brl(r.d13)] : null,
          r.fp ? [`Férias, ${r.avF}/12`, brl(r.fp)] : null,
          r.fv ? ['Férias não tiradas', brl(r.fv)] : null,
          r.t3 ? ['1/3 das férias', brl(r.t3)] : null,
          r.multa479 ? ['Indenização pelo fim antecipado', brl(r.multa479)] : null,
          ['Total', brl(r.bruto)],
        ]) +
        bl('Descontos', [
          ['INSS do salário', men(r.inss)],
          r.inss13 ? ['INSS do 13º', men(r.inss13)] : null,
          r.ir + r.ir13 ? ['Imposto de renda', men(r.ir + r.ir13)] : null,
          r.falta ? ['Aviso não cumprido', men(r.falta)] : null,
          r.ad ? ['13º já recebido', men(r.ad)] : null,
          ['Total', men(r.desc)],
        ]) +
        bl('FGTS', [
          [fg != null ? 'Saldo informado' : 'Saldo estimado', brl(r.base)],
          ['Depósito da rescisão', brl(r.dep8)],
          r.multa ? [`Multa de ${r.pMulta * 100}%`, brl(r.multa)] : null,
          ['Pode sacar', r.saca ? brl(r.saca) : 'Não', r.saca ? 'up' : ''],
        ]);
    }
    if (pj) {
      const mei = $('wreg').value === 'mei',
        das = cent(minimoDe(ano) * 0.05) + 5,
        imp = mei ? das : (sal * ler($('wimp').value || '0', 1)) / 100,
        m = +$('wmes').value || 12,
        r = pjConta({ fat: sal, imp, meses: m });
      w = 'Equivale a um salário CLT de';
      v = brl(r.x);
      g = 'Para igualar 13º, férias e FGTS, separe parte do que recebe.';
      o =
        linhas([
          [mei ? 'Boleto do MEI' : 'Impostos', men(cent(imp))],
          ['Sobra por mês', brl(r.n)],
        ]) +
        bl('Separe todo mês', [
          ['Para o 13º', brl(r.r13)],
          ['Para as férias', brl(r.rf)],
          ['Para a reserva, no lugar do FGTS', brl(r.rg)],
          ['Livre para gastar', brl(r.x), 'up'],
        ]);
      if (mei && sal * m > TRAB.mei) h = 'Passa do limite do MEI, de R$ 81 mil por ano. Escolha "Simples ou outro".';
    }
    if (!pj && k !== 'fg' && anoTab > 2026)
      h =
        (h ? h + ' ' : '') +
        (TRAB.ano < anoTab
          ? `O INSS ainda usa a tabela de ${TRAB.ano}. A de ${anoTab} entra aqui sozinha quando sair a inflação oficial de ${anoTab - 1}, em janeiro.`
          : `O INSS de ${anoTab} foi corrigido pela inflação oficial (INPC). O imposto de renda segue a tabela de 2026.`);
  }
  $('wh').textContent = falta || h;
  $('wr').hidden = !!e || !!falta;
  $('ww').textContent = w;
  $('wv').textContent = v;
  $('wg').textContent = g;
  $('wl').innerHTML = o;
  miniVe();
}
document.querySelectorAll('[data-wt]').forEach(
  b =>
    (b.onclick = () => {
      trE().t = b.dataset.wt;
      trab();
      save();
      if (b.closest('#wq')) scrollTo(0, 0);
    }),
);
$('wk').onclick = e => {
  const k = e.target.dataset.wk;
  if (k) {
    trE().k = k;
    trab();
    save();
  }
};
$('wf').addEventListener('submit', e => e.preventDefault());
$('wf').addEventListener('input', e => {
  const x = trE(),
    c = WC[e.target.id];
  if (!c) return;
  x[c === 'sal' && x.t === 'pj' ? 'fat' : c] = e.target.value;
  if (c === 'mot') trCampos();
  trConta();
  save();
});
$('wf').addEventListener('focusout', e => {
  const c = WC[e.target.id];
  if (!['sal', 'fgt', 'adi'].includes(c)) return;
  const v = ler(e.target.value);
  if (v != null && !isNaN(v)) {
    const x = trE();
    x[c === 'sal' && x.t === 'pj' ? 'fat' : c] = e.target.value = num(v);
    save();
  }
});
