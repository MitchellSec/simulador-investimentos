// Endereços das telas e botão que esconde os valores

// partes da carteira. "historico" é o endereço antigo
const PARTES = { carteira: 'inv', historico: 'inv', despesas: 'desp', evolucao: 'evo', extrato: 'ext' },
  ROTAS = { inv: 'carteira', desp: 'despesas', evo: 'evolucao', ext: 'extrato' };
let parte = 'inv';
function vaiPara(p, f) {
  const h = ROTAS[p] || p;
  if (location.hash === '#' + h) {
    f?.();
    return;
  }
  location.hash = h;
  if (f) setTimeout(f, 80);
}
function mostraParte() {
  document.querySelectorAll('#carteira [data-g]').forEach(e => (e.hidden = e.dataset.g !== parte));
  document.querySelectorAll('#sub a').forEach(a => a.toggleAttribute('aria-current', a.hash === '#' + ROTAS[parte]));
}
function aba() {
  const h = location.hash.slice(1),
    v =
      h === 'baixar' || h === 'sobre'
        ? h
        : h === 'primeiro-salario'
          ? 'trilha'
          : h === 'trabalhista'
            ? 'trab'
            : h === 'renda-fixa' || h === 'cdb'
              ? 'rf'
              : h === 'fundos' || h === 'bolsa' || h === 'comparar-fundos'
                ? 'bolsa'
                : PARTES[h]
                  ? 'carteira'
                  : h === 'perfil' || h === 'metas'
                    ? 'mper'
                    : h === 'inicio'
                      ? h
                      : 'juros';
  $('mper').hidden = v !== 'mper';
  $('sobre').hidden = v !== 'sobre';
  $('trilha').hidden = v !== 'trilha';
  if (v === 'trilha') trilha();
  if (v === 'mper') avTela();
  $('trab').hidden = v !== 'trab';
  if (v === 'trab') trab();
  $('per').toggleAttribute('aria-current', v === 'mper');
  if (PARTES[h]) parte = PARTES[h];
  mostraParte();
  avisoSem(v);
  $('tit').textContent = {
    juros: 'Juros compostos',
    rf: 'CDB e renda fixa',
    bolsa: 'Fundos imobiliários',
    carteira: 'Minha carteira',
    mper: 'Meu perfil',
    baixar: 'Downloads',
    sobre: 'Sobre',
    trab: 'Trabalhista',
    trilha: 'Primeiro salário',
    inicio: 'Rendário',
  }[v];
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
    const c = h === 'comparar-fundos';
    document.querySelectorAll('#bolsa [data-f]').forEach(e => (e.hidden = (e.dataset.f === 'cmp') !== c));
    document
      .querySelectorAll('#bsub a')
      .forEach(a => a.toggleAttribute('aria-current', (a.hash === '#comparar-fundos') === c));
  }
  miniVe();
  if (v === 'juros') draw();
  if (v === 'bolsa') grafB();
  if (v === 'carteira' || v === 'inicio' || v === 'mper') carteira();
}
// Sem login dá para testar tudo. O que a pessoa registra vale só até fechar o site, e as telas com registros avisam isso.
function avisoSem(v = document.documentElement.dataset.tela) {
  const e = $('slg'),
    onde = { trilha: 'trt', inicio: 'iola', carteira: 'sub', mper: 'qmp' }[v];
  e.hidden = !convidado() || !onde;
  if (!onde) return;
  if ($(onde).nextElementSibling !== e) $(onde).after(e);
  $('sle').hidden = v === 'mper';
  $('slt').textContent = APP ? 'o app' : 'o site';
}
/* olho: troca os valores pessoais por pontos na tela, sem mexer no que está salvo */
let olho = false;
try {
  olho = localStorage.getItem('rendario-olho') === '1';
} catch {}
const ORIG = new WeakMap(),
  PESSOAL = ['trilha', 'inicio', 'carteira', 'mper', 'wr', 'jtb', 'rjb', 'ob1'];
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
};
poeOlho();
$('phi').onclick = $('ppf').onclick = $('psb').onclick = $('pdo').onclick = () => abre(false);
addEventListener('hashchange', () => {
  if (location.hash === '#entrar') {
    history.replaceState(null, '', '#inicio');
    if (!perfil) abreEnt();
  }
  aba();
  scrollTo(0, 0);
});
