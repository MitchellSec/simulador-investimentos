// Endereços das telas e botão que esconde os valores

// partes da carteira. "historico" é o endereço antigo
const PARTES = {
    carteira: 'inv',
    historico: 'inv',
    dividendos: 'div',
    despesas: 'desp',
    lancamentos: 'desp',
    parcelas: 'desp',
    evolucao: 'evo',
    'resumo-do-ano': 'ext',
    extrato: 'ext',
  },
  ROTAS = { inv: 'carteira', div: 'dividendos', desp: 'despesas', evo: 'evolucao', ext: 'resumo-do-ano' },
  // Despesas tem três páginas: resumo, lançamentos e parcelas
  DESP = { lancamentos: 'lis', parcelas: 'par' };
let parte = 'inv',
  dParte = 'res';
function vaiPara(p, f) {
  // o formulário de despesa aparece no resumo e nos lançamentos: não troca de página à toa
  const h = p === 'desp' && location.hash === '#lancamentos' ? 'lancamentos' : ROTAS[p] || p;
  if (location.hash === '#' + h) {
    f?.();
    return;
  }
  location.hash = h;
  if (f) setTimeout(f, 80);
}
function mostraParte() {
  document.querySelectorAll('#carteira [data-g]').forEach(e => (e.hidden = e.dataset.g !== parte));
  document.querySelectorAll('#carteira [data-dp]').forEach(e => e.classList.toggle('fora', !e.dataset.dp.split(' ').includes(dParte)));
  $('dsp-cols').classList.toggle('fora', dParte === 'par');
  $('dsp-cols').classList.toggle('lis', dParte === 'lis');
  document
    .querySelectorAll('#dsub a')
    .forEach(a => a.toggleAttribute('aria-current', (DESP[a.hash.slice(1)] || 'res') === dParte));
  // dividendos é uma página dentro de Investimentos: no lugar das abas fica o Voltar
  $('sub').classList.toggle('fora', parte === 'div');
  document.querySelectorAll('#sub a').forEach(a => a.toggleAttribute('aria-current', a.hash === '#' + ROTAS[parte]));
}
// partes do perfil: cada uma tem o próprio endereço, como #perfil-salario
const PERFIL = {
  editar: 'Editar perfil',
  salario: 'Salário',
  metas: 'Metas',
  lembrete: 'Lembretes e avisos',
  historico: 'Histórico',
  seguranca: 'Segurança',
  temas: 'Temas',
  conta: 'Conta e dados',
};
// endereços antigos, que podem estar em avisos já agendados no celular
const PERFIL_ANTES = { avisos: 'lembrete', dados: 'conta' };
const FORM_PERFIL = { slf: 'perfil-salario', of: 'perfil-metas', gf: 'perfil-metas', lf: 'perfil-lembrete' };
function perfilParte(h) {
  const q = h === 'metas' ? h : h.slice(7),
    p = PERFIL_ANTES[q] || q,
    atual = PERFIL[p] ? p : '';
  document.querySelectorAll('#mper [data-pf]').forEach(e => e.classList.toggle('fora', e.dataset.pf !== atual));
  $('pfh').textContent = PERFIL[atual] || 'Meu perfil';
  $('mper').classList.toggle('sub1', !!atual);
  histN = HIST_PAG;
}
// menu do perfil: cada linha mostra como está aquela parte
function perfilMenu() {
  const s = salario(),
    o = STO.config.get('objetivo'),
    m = +STO.config.get('meta')?.v || 0,
    l = +STO.config.get('lembrete')?.dia,
    a = avLe(),
    n = Object.keys(AVT).filter(k => a[k]).length,
    metas = [+o?.v > 0 && `${o.n ? String(o.n).slice(0, 40) : 'Juntar'}: ${brl(+o.v)}`, m && `Renda dos fundos: ${brl(m)}`];
  const L = [
    ['salario', s ? `${brl(s.v)} por mês, guardando ${brl(s.g)}` : 'Informe para usar nas simulações'],
    ['metas', metas.filter(Boolean).join('. ') || 'Quanto quer juntar ou receber por mês'],
    [
      'lembrete',
      [l && $('lp').textContent, avPode() && n && `${n} ${n === 1 ? 'aviso ligado' : 'avisos ligados'}`].filter(Boolean).join('. ') ||
        'Dia de guardar e avisos no celular',
    ],
    ['historico', histResumo()],
    ['seguranca', sgTexto()],
    ['temas', `${LAYS[layAtual()]}. ${TEMAS[temaAtual()]}${temaAtual() === 'auto' ? ', igual ao do aparelho' : ''}`],
    ['conta', 'Cópia dos seus dados, ajuda e contato'],
  ];
  const h = L.map(([k, t]) => `<a class="bl" href="#perfil-${k}"><h2>${PERFIL[k]}</h2><span>${esc(t)}</span></a>`).join('');
  histTela();
  if ($('pfm').dataset.h !== h) {
    $('pfm').innerHTML = h;
    $('pfm').dataset.h = h;
  }
}
function aba() {
  const h = location.hash === '#baixar' && (APP || NAT) ? 'sobre' : location.hash.slice(1),
    v =
      h === 'baixar' || h === 'sobre'
        ? h
        : h === 'moedas'
          ? 'moe'
        : h === 'primeiro-salario'
          ? 'trilha'
          : h === 'trabalhista'
            ? 'trab'
            : h === 'renda-fixa' || h === 'cdb'
              ? 'rf'
              : h === 'fundos' || h === 'bolsa' || h === 'comparar-fundos' || h === 'escolher-fundo'
                ? 'bolsa'
                : PARTES[h]
                  ? 'carteira'
                  : h === 'metas' || /^perfil(-|$)/.test(h)
                    ? 'mper'
                    : h === 'inicio'
                      ? h
                      : 'juros';
  $('mper').hidden = v !== 'mper';
  calLugar(v);
  $('sobre').hidden = v !== 'sobre';
  $('trilha').hidden = v !== 'trilha';
  $('moe').hidden = v !== 'moe';
  if (v === 'moe') {
    moTela();
    moNova();
  }
  if (v === 'trilha') trilha();
  if (v === 'mper') {
    perfilParte(h);
    avTela();
    temaTela();
    sgTela();
  }
  $('trab').hidden = v !== 'trab';
  if (v === 'trab') trab();
  $('per').toggleAttribute('aria-current', v === 'mper');
  if (PARTES[h]) {
    parte = PARTES[h];
    dParte = DESP[h] || 'res';
    if (dParte === 'res') dCat = '';
  }
  mostraParte();
  avisoSem(v);
  $('tit').textContent = {
    juros: 'Juros compostos',
    rf: 'CDB e renda fixa',
    bolsa: h === 'escolher-fundo' ? 'Escolher fundo' : 'Fundos imobiliários',
    carteira: parte === 'div' ? 'Dividendos' : 'Minha carteira',
    mper: $('pfh').textContent,
    baixar: 'Downloads',
    sobre: 'Sobre',
    trab: 'Trabalhista',
    trilha: 'Primeiro salário',
    moe: 'Moedas',
    inicio: 'Rendário',
  }[v];
  if (v === 'bolsa' || v === 'carteira') $(v).querySelector('h1').textContent = $('tit').textContent;
  document.documentElement.dataset.tela = v;
  [
    ['inicio', 'tin'],
    ['juros', 'ta'],
    ['rf', 'trf'],
    ['baixar', 'pdo'],
    ['bolsa', 'tb2'],
    ['carteira', 'tc'],
  ].forEach(([m, t]) => {
    $(m).hidden = m !== v;
    $(t).toggleAttribute('aria-current', m === v);
  });
  $('olho').hidden = !['inicio', 'carteira', 'mper', 'trab', 'trilha'].includes(v);
  if (v === 'bolsa') {
    const c = h === 'comparar-fundos',
      qual = c ? 'cmp' : h === 'escolher-fundo' ? 'esc' : 'sim';
    document.querySelectorAll('#bolsa [data-f]').forEach(e => (e.hidden = e.dataset.f !== qual));
    $('bsub').classList.toggle('fora', qual === 'esc');
    document
      .querySelectorAll('#bsub a')
      .forEach(a => a.toggleAttribute('aria-current', (a.hash === '#comparar-fundos') === c));
  }
  miniVe();
  if (v === 'juros') {
    draw();
    if (dvE().on) dvTaxas();
  }
  if (v === 'bolsa') grafB();
  if (v === 'carteira' || v === 'inicio' || v === 'mper') carteira();
}
// Sem login dá para testar tudo. O que a pessoa registra vale só até fechar o site, e as telas com registros avisam isso.
function avisoSem(v = document.documentElement.dataset.tela) {
  const e = $('slg'),
    onde = { trilha: 'trt', inicio: 'iola', carteira: 'sub', mper: 'qmp' }[v];
  e.hidden = !convidado() || !onde;
  if (!onde) return;
  // logo abaixo do título: o aviso de visitante ou, com login, o de sem internet
  const x = convidado() ? e : $('off');
  if ($(onde).nextElementSibling !== x) $(onde).after(x);
  $('sle').hidden = v === 'mper';
  $('slt').textContent = APP ? 'o app' : 'o site';
}
/* olho: troca os valores pessoais por pontos na tela, sem mexer no que está salvo */
let olho = false;
try {
  olho = localStorage.getItem('rendario-olho') === '1';
} catch {}
// Segurança: abrir com os valores escondidos e, no Android, impedir prints
const privLe = () => {
  try {
    return JSON.parse(localStorage.getItem('juros-privado')) || {};
  } catch {
    return {};
  }
};
const privPoe = m => {
  try {
    localStorage.setItem('juros-privado', JSON.stringify({ ...privLe(), ...m }));
  } catch {}
};
if (privLe().olho === true) olho = true;
const ORIG = new WeakMap(),
  PESSOAL = ['trilha', 'inicio', 'carteira', 'mper', 'wr', 'jtb', 'rjb', 'ob1', 'ob4', 'bjb', 'ob5'];
const cobre = t =>
  t
    .replace(/R\$[\s\u00a0]*\d[\d.,]*(?:\s(?:mil|mi|bi)\b)?/g, 'R$ ••••')
    .replace(/\d[\d.,]*(?=\s(?:cotas|mil|mi|bi)\b)/g, '••')
    .replace(/\b1 cota(?! hoje)\b/g, '•• cota');
function escondeNo(n) {
  if (n.nodeType === 1) {
    if (n.closest('form') && !n.closest('.vl') && !n.querySelector('.vl')) return;
    const w = document.createTreeWalker(n, 4);
    while (w.nextNode()) escondeNo(w.currentNode);
    return;
  }
  if (
    n.nodeType !== 3 ||
    n.parentElement?.closest('option,script') ||
    (n.parentElement?.closest('form') && !n.parentElement.closest('.vl'))
  )
    return;
  const t = cobre(n.data);
  if (t !== n.data) {
    ORIG.set(n, n.data);
    n.data = t;
  }
}
const OBS = new MutationObserver(l =>
  l.forEach(m => (m.type === 'childList' ? m.addedNodes.forEach(escondeNo) : escondeNo(m.target))),
);
function poeOlho() {
  document.documentElement.toggleAttribute('data-olho', olho);
  $('olho').setAttribute('aria-label', olho ? 'Mostrar valores' : 'Esconder valores');
  $('olho').title = olho ? 'Mostrar valores' : 'Esconder valores';
  OBS.disconnect();
  PESSOAL.forEach(i => {
    const e = $(i);
    if (olho) {
      escondeNo(e);
      OBS.observe(e, { childList: true, subtree: true, characterData: true });
    } else {
      const w = document.createTreeWalker(e, 4);
      while (w.nextNode()) {
        const n = w.currentNode;
        if (ORIG.has(n)) {
          n.data = ORIG.get(n);
          ORIG.delete(n);
        }
      }
    }
  });
}
$('olho').onclick = () => {
  olho = !olho;
  try {
    localStorage.setItem('rendario-olho', olho ? '1' : '0');
  } catch {}
  poeOlho();
  calTela();
  bolsa();
};
poeOlho();
$('pmo').onclick = $('phi').onclick = $('ppf').onclick = $('psb').onclick = $('pdo').onclick = () => abre(false);
addEventListener('hashchange', () => {
  if (location.hash === '#entrar') {
    history.replaceState(null, '', '#inicio');
    if (!perfil) abreEnt();
  }
  aba();
  scrollTo(0, 0);
});
