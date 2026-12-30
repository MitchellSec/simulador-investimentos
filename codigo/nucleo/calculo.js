/* ---------- cálculo (sem tela) ---------- */
const MAX = 720;
// Tabela regressiva da renda fixa, pela idade de cada depósito em meses
const aliquota = m => {
  const d = (m * 365) / 12;
  return d <= 180 ? 0.225 : d <= 360 ? 0.2 : d <= 720 ? 0.175 : 0.15;
};
// Ano preenchido usa o valor digitado; em branco repete o anterior + reajuste %.
// passo 1: a lista tem um valor por mês, e o reajuste também é por mês. Sem passo, um valor por ano.
function aportesPorAno(base, porAno, reajuste, anos, passo) {
  const r = [base];
  for (let a = 1; a < anos; a++) r.push(porAno[a] != null ? porAno[a] : r[a - 1] * (1 + reajuste));
  if (passo === 1) r.passo = 1;
  return r;
}
// aporte do mês m (o primeiro é 1), com a lista por ano ou por mês
const doMes = (A, m) => A[Math.floor((m - 1) / (A.passo || 12))];
// Imposto se resgatar tudo no fim do mês m: cada depósito paga conforme o próprio prazo
function imposto(inicial, aportes, taxaMes, m) {
  let t = inicial * (Math.pow(1 + taxaMes, m) - 1) * aliquota(m),
    p = 1;
  for (let k = m; k >= 1; k--) {
    t += doMes(aportes, k) * (p - 1) * aliquota(m - k);
    p *= 1 + taxaMes;
  }
  return t;
}
// Tesouro Selic: a custódia da B3 (0,20% ao ano) só pesa no que passa de R$ 10 mil
function custodia(inicial, aportes, taxaMes, meses) {
  let s = inicial,
    c = 0;
  for (let m = 1; m <= meses; m++) {
    s += s * taxaMes;
    const x = (Math.max(0, s - 1e4) * 0.002) / 12;
    c += x;
    s += doMes(aportes, m) - x;
  }
  const semCusto = simular({ inicial, aportes, taxaMes, meses, inflacao: 0, ir: false }).at(-1).saldo;
  return semCusto - s; // o que deixou de ter, já com os juros perdidos
}
function simular({ inicial, aportes, taxaMes, meses, inflacao, ir }) {
  let saldo = inicial,
    investido = inicial;
  const linhas = [];
  for (let m = 1; m <= meses; m++) {
    const aporte = doMes(aportes, m),
      juros = saldo * taxaMes;
    saldo += juros + aporte;
    investido += aporte;
    const imp = ir ? imposto(inicial, aportes, taxaMes, m) : 0,
      liq = saldo - imp;
    linhas.push({
      m,
      aporte,
      juros,
      investido,
      ganho: saldo - investido,
      saldo,
      imp,
      liq,
      real: liq / Math.pow(1 + inflacao, m / 12),
    });
  }
  return linhas;
}

// LCI e LCA: 5% sobre o rendimento do que for aplicado de 2027 em diante (Lei 15.588/2026). O que foi aplicado antes segue isento.
const LCI_IR = 0.05,
  LCI_DESDE = '2027-01-01';
function impostoLci(inicial, aportes, taxaMes, m, hoje) {
  const h = dUTC(hoje),
    d = dUTC(LCI_DESDE);
  let t = h >= d ? inicial * (Math.pow(1 + taxaMes, m) - 1) : 0,
    p = 1;
  for (let k = m; k >= 1 && maisMeses(h, k) >= d; k--) {
    t += doMes(aportes, k) * (p - 1);
    p *= 1 + taxaMes;
  }
  return t * LCI_IR;
}

/* ---------- trabalhista (sem tela) ----------
   Tabelas de 2026: INSS da Portaria MPS/MF 13/2026; IR da Lei 15.191/2025 com a redução da Lei 15.270/2025.
   De 2027 em diante, poeAnos() monta a tabela do INSS sozinha: 1ª faixa = salário mínimo, as outras corrigidas pelo INPC do ano
   anterior (a mesma regra que levou de 2025 a 2026). O imposto de renda só muda por lei: se mudar, atualizar aqui. */
let TRAB = {
  ano: 2026,
  inss: [
    [1621, 0.075],
    [2902.84, 0.09],
    [4354.27, 0.12],
    [8475.55, 0.14],
  ],
  ir: [
    [2428.8, 0, 0],
    [2826.65, 0.075, 182.16],
    [3751.05, 0.15, 394.16],
    [4664.68, 0.225, 675.49],
    [Infinity, 0.275, 908.73],
  ],
  dep: 189.59,
  simples: 607.2,
  mei: 81000,
};
const cent = v => Math.round(v * 100 + 1e-7) / 100;
const TABS = { 2026: TRAB },
  SAL_MIN = { 2026: 1621, 2027: 1743 }; // 2027: Decreto 13.219/2026
const ateAno = (t, a) => {
  while (a > 2026 && !t[a]) a--;
  return t[a] || t[2026];
};
const minimoDe = a => ateAno(SAL_MIN, a),
  usaAno = a => (TRAB = ateAno(TABS, a));
function poeAnos(minimo, inpc) {
  for (const a in minimo || {}) if (minimo[a] >= 1621 && minimo[a] < 1e4) SAL_MIN[a] = minimo[a];
  for (let a = 2027; SAL_MIN[a] && TABS[a - 1]; a++) {
    const b = TABS[a - 1],
      i = inpc?.[a - 1];
    if (!(i > -3 && i < 30)) break;
    TABS[a] = { ...b, ano: a, inss: b.inss.map(([v, p], k) => [k ? cent(v * (1 + i / 100)) : SAL_MIN[a], p]) };
  }
}
function inssDe(v) {
  let a = 0,
    t = 0;
  for (const [ate, p] of TRAB.inss) {
    if (v <= a) break;
    t += (Math.min(v, ate) - a) * p;
    a = ate;
  }
  return Math.floor(t * 100 + 1e-6) / 100;
}
// Vale o maior desconto entre INSS + dependentes e o simplificado. Até R$ 5.000 o imposto zera; até R$ 7.350 cai aos poucos.
function irDe(v, inss, dep = 0) {
  const b = Math.max(0, v - Math.max(inss + dep * TRAB.dep, TRAB.simples)),
    [, p, d] = TRAB.ir.find(x => b <= x[0]);
  const t = b * p - d;
  return v <= 5000 ? 0 : cent(Math.max(0, t - (v <= 7350 ? 978.62 - 0.133145 * v : 0)));
}
const DIA = 864e5,
  dUTC = s => {
    const [a, m, d] = s.split('-').map(Number);
    return Date.UTC(a, m - 1, d);
  },
  dTxt = t => new Date(t).toISOString().slice(0, 10);
function maisMeses(t, n) {
  const d = new Date(t),
    a = d.getUTCFullYear(),
    m = d.getUTCMonth() + n,
    u = new Date(Date.UTC(a, m + 1, 0)).getUTCDate();
  return Date.UTC(a, m, Math.min(d.getUTCDate(), u));
}
// 13º: conta o mês em que a pessoa trabalhou 15 dias ou mais
function mesesNoAno(ini, fim, ano) {
  let n = 0;
  for (let m = 0; m < 12; m++) {
    const a = Math.max(ini, Date.UTC(ano, m, 1)),
      b = Math.min(fim, Date.UTC(ano, m + 1, 0));
    if ((b - a) / DIA + 1 >= 15) n++;
  }
  return n;
}
const mesesCheios = (ini, fim) => {
  let n = 0;
  while (maisMeses(ini, n + 1) - DIA <= fim) n++;
  return n;
};
// férias: meses contados do dia em que começou; sobra de 15 dias ou mais vale um mês
const mesesFerias = (ini, fim) => {
  const n = mesesCheios(ini, fim);
  return n + ((fim - maisMeses(ini, n)) / DIA + 1 >= 15 ? 1 : 0);
};
const aliqFgts = tipo => (tipo === 'apr' ? 0.02 : 0.08);
function decimo({ sal, ini, ano, dep = 0 }) {
  const av = ini == null ? 12 : mesesNoAno(ini, Date.UTC(ano, 11, 31), ano),
    bruto = cent((sal * av) / 12),
    p1 = cent(bruto / 2),
    inss = inssDe(bruto),
    ir = irDe(bruto, inss, dep);
  return { av, bruto, p1, inss, ir, p2: cent(bruto - p1 - inss - ir), liq: cent(bruto - inss - ir) };
}
function ferias({ sal, dias = 30, vende = false, dep = 0 }) {
  const d = vende ? Math.min(dias, 20) : dias,
    f = cent((sal / 30) * d),
    t = cent(f / 3),
    abono = vende ? cent(((sal / 30) * 10 * 4) / 3) : 0,
    inss = inssDe(f + t),
    ir = irDe(f + t, inss, dep);
  return { d, f, t, abono, inss, ir, liq: cent(f + t + abono - inss - ir) };
}
// depósitos estimados: salário de hoje em todos os meses, mais o 13º dos anos já pagos; sem rendimento
function fgtsAte({ sal, tipo, ini, ate, ano13 }) {
  if (ate < ini) return 0;
  const q = aliqFgts(tipo),
    n = mesesCheios(ini, ate),
    r = Math.min(30, (ate - maisMeses(ini, n)) / DIA + 1);
  let t = sal * (n + Math.max(0, r) / 30);
  for (let a = new Date(ini).getUTCFullYear(); a <= ano13; a++)
    t += (sal * mesesNoAno(ini, Date.UTC(a, 11, 31), a)) / 12;
  return cent(t * q);
}
/* motivos: sem (sem justa causa), pedido, acordo, justa, fim (contrato com prazo), empresa (aprendiz dispensado antes do prazo) */
function rescisao({
  tipo,
  motivo,
  sal,
  ini,
  sai,
  aviso = 'i',
  vencidas = 0,
  dep = 0,
  fgts = null,
  adiantado = 0,
  previsto = null,
}) {
  const D = new Date(sai),
    ano = D.getUTCFullYear(),
    mes1 = Date.UTC(ano, D.getUTCMonth(), 1),
    ult = Date.UTC(ano, D.getUTCMonth() + 1, 0),
    de = Math.max(ini, mes1);
  const dias = de === mes1 && sai === ult ? 30 : Math.min(30, (sai - de) / DIA + 1),
    saldo = cent((sal / 30) * dias);
  const anos = Math.floor(mesesCheios(ini, sai) / 12),
    temAv = tipo === 'clt' && (motivo === 'sem' || motivo === 'acordo'),
    dAv = temAv ? Math.min(90, 30 + 3 * anos) : 0,
    ind = temAv && aviso === 'i',
    dInd = ind ? (motivo === 'acordo' ? dAv / 2 : dAv) : 0,
    vAv = cent((sal / 30) * dInd);
  const P = sai + Math.floor(dInd) * DIA,
    prop = motivo !== 'justa';
  const av13 = prop
      ? mesesNoAno(ini, Math.min(P, Date.UTC(ano, 11, 31)), ano) +
        (new Date(P).getUTCFullYear() > ano ? mesesNoAno(ini, P, ano + 1) : 0)
      : 0,
    d13 = cent((sal * av13) / 12);
  const avF = prop ? Math.max(0, mesesFerias(ini, P) - anos * 12) : 0,
    fp = cent((sal * avF) / 12),
    fv = cent(sal * vencidas),
    t3 = cent((fp + fv) / 3);
  const multa479 = motivo === 'empresa' && previsto > sai ? cent(((sal / 30) * ((previsto - sai) / DIA)) / 2) : 0;
  const inss = inssDe(saldo),
    ir = irDe(saldo, inss, dep),
    inss13 = inssDe(d13),
    ir13 = irDe(d13, inss13, dep),
    falta = tipo === 'clt' && motivo === 'pedido' && aviso === 'n' ? cent(sal) : 0,
    ad = Math.min(adiantado, d13);
  const bruto = cent(saldo + vAv + d13 + fp + fv + t3 + multa479),
    desc = cent(inss + ir + inss13 + ir13 + falta + ad);
  const q = aliqFgts(tipo),
    base = fgts != null ? fgts : fgtsAte({ sal, tipo, ini, ate: mes1 - DIA, ano13: ano - 1 }),
    dep8 = cent(q * (saldo + vAv + Math.max(0, d13 - ad))),
    pMulta = motivo === 'sem' || motivo === 'empresa' ? 0.4 : motivo === 'acordo' ? 0.2 : 0,
    multa = cent((base + dep8) * pMulta),
    conta = cent(base + dep8 + multa),
    pSaque = ['sem', 'fim', 'empresa'].includes(motivo) ? 1 : motivo === 'acordo' ? 0.8 : 0;
  return {
    dias,
    saldo,
    anos,
    dAv,
    dInd,
    vAv,
    av13,
    d13,
    avF,
    fp,
    fv,
    t3,
    multa479,
    inss,
    ir,
    inss13,
    ir13,
    falta,
    ad,
    bruto,
    desc,
    liq: cent(bruto - desc),
    base,
    dep8,
    pMulta,
    multa,
    conta,
    saca: pSaque === 0.8 ? cent((base + dep8) * 0.8 + multa) : cent(conta * pSaque),
  };
}
// PJ: quanto separar do que entra para ter o que a CLT daria. Ano CLT = 12 salários + 13º + 1/3 de férias, com FGTS de 8%
function pjConta({ fat, imp, meses = 12 }) {
  const n = Math.max(0, fat - imp),
    x = (n * meses) / ((13 + 1 / 3) * 1.08);
  return {
    n: cent(n),
    x: cent(x),
    r13: cent(x / meses),
    rf: cent((x / 3 + (12 - meses) * x) / meses),
    rg: cent((x * (13 + 1 / 3) * 0.08) / meses),
  };
}
/* ---------- despesas ----------
   rep: 'n' uma vez, 'm' todo mês (até o mês "ate", se tiver), 'p' parcelada em x vezes. Meses no formato AAAA-MM. */
const mesNum = m => +m.slice(0, 4) * 12 + +m.slice(5, 7) - 1,
  mesTxt = n => `${Math.floor(n / 12)}-${String((n % 12) + 1).padStart(2, '0')}`,
  mesMais = (m, q) => mesTxt(mesNum(m) + q);
// A despesa cai neste mês? Devolve a data certa (dia 31 vira o último dia em mês curto) e o número da parcela.
function despesaNoMes(d, m) {
  const n = mesNum(m) - mesNum(d.data);
  if (n < 0 || (d.rep === 'p' ? n >= d.x : d.rep === 'm' ? !!d.ate && m > d.ate : n > 0)) return null;
  const [y, q] = m.split('-').map(Number),
    dia = Math.min(+d.data.slice(8, 10), new Date(Date.UTC(y, q, 0)).getUTCDate());
  return { ...d, quando: `${m}-${String(dia).padStart(2, '0')}`, k: n + 1 };
}
const despesasDoMes = (l, m) => l.map(d => despesaNoMes(d, m)).filter(Boolean);
// Compras parceladas que ainda têm parcela a pagar a partir do mês m, a que acaba antes primeiro.
// k: parcela do mês (0 se ainda não começou). falta e resta: quantas parcelas e quanto dinheiro ainda vêm. fim: mês da última.
function parcelasAbertas(l, m) {
  return l
    .filter(d => d.rep === 'p' && d.x > 0)
    .map(d => {
      const n = mesNum(m) - mesNum(d.data),
        falta = Math.min(d.x, d.x - n) - (n >= 0 && d.pg.includes(m) ? 1 : 0);
      return { ...d, k: Math.max(0, n + 1), falta, resta: Math.round(d.v * falta * 100) / 100, fim: mesMais(d.data.slice(0, 7), d.x - 1) };
    })
    .filter(d => d.falta > 0)
    .sort((a, b) => (a.fim < b.fim ? -1 : a.fim > b.fim ? 1 : b.v - a.v));
}
// Soma por categoria, da maior para a menor
function porCategoria(l) {
  const o = {};
  for (const d of l) o[d.c] = (o[d.c] || 0) + d.v;
  return Object.entries(o)
    .map(([c, v]) => ({ c, v: Math.round(v * 100) / 100 }))
    .sort((x, y) => y.v - x.v);
}
// Limite de gasto de uma categoria: 'ok', 'perto' (80% ou mais) ou 'passou'
const estadoLimite = (v, lim) => (v > lim + 0.004 ? 'passou' : v >= lim * 0.8 ? 'perto' : 'ok');
/* ---------- renda fixa com vencimento ----------
   Depois do vencimento o dinheiro para de render: o banco devolve o valor. */
const diasEntre = (a, b) => Math.max(0, Math.round((dUTC(b) - dUTC(a)) / DIA));
function saldoDe(x, d) {
  const ate = q => (x.ven && q > x.ven ? x.ven : q),
    cresce = (s, a, b) => s * Math.pow(1 + x.tx, diasEntre(ate(a), ate(b)) / 365);
  let s = x.v,
    de = x.data;
  for (const r of x.rs) {
    if (r.data > d) break;
    s = cresce(s, de, r.data) - r.v;
    de = r.data;
  }
  return cresce(s, de, d);
}
/* ---------- imposto na venda de fundos imobiliários ----------
   20% sobre o lucro do mês, sem valor isento (Lei 8.668/1993, art. 18). Prejuízo abate os lucros dos meses seguintes.
   DARF 6015, até o último dia útil do mês seguinte. Menos de R$ 10 não se paga sozinho: soma com o próximo (Lei 9.430/1996, art. 68). */
const IR_FII = 0.2,
  DARF_MIN = 10;
function impostoFundos(vendas) {
  const M = {};
  for (const v of vendas) {
    const m = v.data.slice(0, 7);
    M[m] = (M[m] || 0) + v.lucro;
  }
  let prej = 0,
    resto = 0;
  return Object.keys(M)
    .sort()
    .map(m => {
      const lucro = cent(M[m]),
        abate = lucro > 0 ? Math.min(prej, lucro) : 0;
      prej = cent(lucro > 0 ? prej - abate : prej - lucro);
      const imp = lucro > 0 ? cent((lucro - abate) * IR_FII) : 0,
        antes = resto;
      resto = cent(resto + imp);
      const pagar = imp && resto >= DARF_MIN ? resto : 0;
      if (pagar) resto = 0;
      return { m, lucro, abate, imp, antes, pagar, prej };
    });
}
/* ---------- avisos no celular ----------
   Lista do que avisar daqui para a frente. O aplicativo Android agenda no próprio aparelho.
   Sem valores em reais no texto, porque ele aparece com a tela bloqueada. Horário no fuso do aparelho. */
function listaAvisos({ agora, hora = '09:00', contas = [], venc = [], ir = [], deposito = null, semana = null }) {
  const H = /^([01]\d|2[0-3]):[0-5]\d$/.test(hora) ? hora : '09:00',
    em = (d, h = H) => +new Date(`${d}T${h}:00`),
    dia = (d, n) => dTxt(dUTC(d) + n * DIA),
    L = [],
    p = (q, t, x, h) => {
      if (q > agora) L.push({ q, t, x, h });
    };
  const nomes = l => (l.length < 4 ? l.join(', ') : `${l.slice(0, 2).join(', ')} e mais ${l.length - 2}`),
    por = {};
  for (const c of contas) (por[c.quando] ??= []).push(c.n);
  for (const d in por)
    p(
      em(dia(d, -1)),
      por[d].length > 1 ? `${por[d].length} contas vencem amanhã` : 'Conta vence amanhã',
      nomes(por[d]),
      'despesas',
    );
  for (const v of venc) {
    p(em(dia(v.ven, -7)), 'Vencimento em 7 dias', v.n, 'carteira');
    p(em(v.ven), 'Vence hoje', `${v.n}. Registre o resgate no Rendário.`, 'carteira');
  }
  for (const m of ir)
    p(em(mesMais(m, 1) + '-20'), 'Imposto da venda de fundos', 'O DARF vence no último dia útil deste mês.', 'extrato');
  for (const d of deposito?.dias || [])
    p(em(d, deposito.hora), 'Dia de depositar', 'Guarde o valor deste mês e registre no Rendário.', 'perfil-lembrete');
  if (semana != null) {
    const h = new Date(agora);
    for (let i = 0; i < 49; i++) {
      const x = new Date(h.getFullYear(), h.getMonth(), h.getDate() + i);
      if (x.getDay() === semana)
        p(
          em([x.getFullYear(), x.getMonth() + 1, x.getDate()].map(n => String(n).padStart(2, '0')).join('-'), '19:00'),
          'Como foi a semana?',
          'Anote os gastos que faltam. Leva um minuto.',
          'despesas',
        );
    }
  }
  return L.sort((a, b) => a.q - b.q).slice(0, 60);
}

// Idade completa em uma data. Datas no formato AAAA-MM-DD
const idadeEm = (nasc, d) => +d.slice(0, 4) - +nasc.slice(0, 4) - (d.slice(5) < nasc.slice(5) ? 1 : 0);

/* ---------- dívidas ---------- */
// taxa1 vale no 1º mês e taxa2 nos seguintes (no cartão: rotativo e depois parcelamento). teto: máximo de juros somados.
// Cada mês cobra os juros sobre o que falta e só depois desconta o pagamento.
function divida({ valor, taxa1, taxa2 = taxa1, meses, paga = 0, teto = Infinity }) {
  const L = [];
  let saldo = valor,
    jurosTot = 0,
    pagoTot = 0;
  for (let m = 1; m <= meses && saldo >= 0.005; m++) {
    const juros = Math.min(saldo * (m === 1 ? taxa1 : taxa2), teto - jurosTot);
    saldo += juros;
    const pago = Math.min(paga, saldo);
    saldo -= pago;
    jurosTot += juros;
    pagoTot += pago;
    L.push({ m, juros, pago, saldo: saldo < 0.005 ? 0 : saldo, jurosTot, pagoTot });
  }
  return L;
}
// parcela fixa que quita a dívida em n meses, arredondada para cima no centavo
function parcelaDivida({ valor, taxa1, taxa2 = taxa1, meses, teto = Infinity }) {
  let f = 1 / (1 + taxa1),
    s = f;
  for (let m = 2; m <= meses; m++) s += f /= 1 + taxa2;
  return Math.ceil(Math.min(valor / s, (valor + teto) / meses) * 100 - 1e-6) / 100;
}

/* ---------- calendário ---------- */
// Domingo de Páscoa (algoritmo de Meeus, calendário gregoriano)
function pascoa(a) {
  const c = Math.floor(a / 100),
    g = a % 19,
    h = (19 * g + c - Math.floor(c / 4) - Math.floor((c - Math.floor((c + 8) / 25) + 1) / 3) + 15) % 30,
    l = (32 + 2 * (c % 4) + 2 * Math.floor((a % 100) / 4) - h - ((a % 100) % 4)) % 7,
    m = Math.floor((g + 11 * h + 22 * l) / 451),
    n = h + l - 7 * m + 114;
  return `${a}-${String(Math.floor(n / 31)).padStart(2, '0')}-${String((n % 31) + 1).padStart(2, '0')}`;
}
// Feriados nacionais (Leis 662/1949, 6.802/1980 e 14.759/2023) e os pontos facultativos mais conhecidos, com f: false
function feriados(a) {
  const P = dUTC(pascoa(a)),
    d = q => dTxt(P + q * DIA),
    F = {
      [`${a}-01-01`]: 'Confraternização Universal',
      [d(-2)]: 'Sexta-feira Santa',
      [`${a}-04-21`]: 'Tiradentes',
      [`${a}-05-01`]: 'Dia do Trabalho',
      [`${a}-09-07`]: 'Independência do Brasil',
      [`${a}-10-12`]: 'Nossa Senhora Aparecida',
      [`${a}-11-02`]: 'Finados',
      [`${a}-11-15`]: 'Proclamação da República',
      ...(a >= 2024 ? { [`${a}-11-20`]: 'Consciência Negra' } : {}),
      [`${a}-12-25`]: 'Natal',
    },
    O = { [d(-48)]: 'Carnaval', [d(-47)]: 'Carnaval', [d(0)]: 'Páscoa', [d(60)]: 'Corpus Christi' },
    r = {};
  for (const k in O) r[k] = { n: O[k], f: false };
  for (const k in F) r[k] = { n: F[k], f: true };
  return r;
}
// Dia em que o CDI conta: segunda a sexta, fora os feriados bancários (nacionais, Carnaval e Corpus Christi)
function rendeNoDia(d) {
  const s = new Date(dUTC(d)).getUTCDay();
  return s > 0 && s < 6 && !feriados(+d.slice(0, 4))[d];
}
// Quanto um depósito rende em um dia útil: a taxa do ano dividida em 252 dias
const rendeDia = (x, d) =>
  d > x.data && (!x.ven || d <= x.ven) && rendeNoDia(d) ? Math.max(0, saldoDe(x, d)) * (Math.pow(1 + x.tx, 1 / 252) - 1) : 0;
// Poupança rende uma vez por mês, no dia do depósito. Depósito de 29, 30 ou 31 conta a partir do dia 1º
function poupancaRende(data, m) {
  const q = +data.slice(8),
    d = `${m}-${q > 28 ? '01' : data.slice(8)}`,
    primeiro = mesMais(data.slice(0, 7), q > 28 ? 2 : 1);
  return m >= primeiro ? d : null;
}
