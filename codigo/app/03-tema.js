// Telas pequenas e tema claro ou escuro

/* ---------- telas pequenas ---------- */
// O número grande encolhe para caber em uma linha só; a tabela larga avisa que dá para arrastar.
function cabe() {
  document.querySelectorAll('.big').forEach(e => {
    e.style.fontSize = '';
    const w = e.clientWidth;
    if (!w) return;
    const r = document.createRange();
    r.selectNodeContents(e);
    const t = r.getBoundingClientRect().width;
    if (t > w) e.style.fontSize = Math.floor(((parseFloat(getComputedStyle(e).fontSize) * w) / t) * 0.98) + 'px';
  });
  document.querySelectorAll('.scroll').forEach(e => {
    let a = e.previousElementSibling;
    if (!a?.classList.contains('arr')) {
      a = document.createElement('p');
      a.className = 'arr';
      a.textContent = 'Arraste a tabela para o lado para ver tudo.';
      e.before(a);
    }
    a.hidden = !e.clientWidth || e.scrollWidth <= e.clientWidth + 1;
  });
}
let cabeJa = 0;
const cabeLogo = () => {
  cancelAnimationFrame(cabeJa);
  cabeJa = requestAnimationFrame(cabe);
};
{
  const o = new MutationObserver(cabeLogo);
  document
    .querySelectorAll('.big,.scroll table')
    .forEach(e => o.observe(e, { childList: true, characterData: true, subtree: true }));
  document.querySelectorAll('details').forEach(e => e.addEventListener('toggle', cabeLogo));
  addEventListener('resize', cabeLogo);
  addEventListener('hashchange', cabeLogo);
  document.fonts?.ready.then(cabeLogo);
}

/* ---------- tema ---------- */
const claro = () => document.documentElement.dataset.cor === 'claro';
function poeCor(c) {
  if (c) document.documentElement.dataset.cor = 'claro';
  else delete document.documentElement.dataset.cor;
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', TOPOS[layAtual()]?.[+!!c] || (c ? '#0c5c3c' : '#0b4a31'));
  gBotoes();
  if (NAT) NAT('cor', { claro: c });
}
// Perfil > Temas. A escolha vale para este aparelho; "auto" não guarda nada e segue o aparelho.
const TEMAS = { claro: 'Claro', escuro: 'Escuro', auto: 'Automático' },
  doAparelho = matchMedia('(prefers-color-scheme: light)');
const temaAtual = () => {
  try {
    const t = localStorage.getItem('juros-cor');
    if (t === 'claro' || t === 'escuro') return t;
  } catch {}
  return 'auto';
};
// Layout: as cores da marca, separadas do claro e escuro
const LAYS = { verde: 'Verde', amarelo: 'Preto e amarelo', azul: 'Azul', roxo: 'Roxo', oceano: 'Oceano', cobre: 'Cobre', rosa: 'Rosa', preto: 'Preto e branco' },
  layAtual = () => document.documentElement.dataset.lay || 'verde';
const temaTela = () => {
  $('tms').querySelectorAll('input').forEach(e => (e.checked = e.value === temaAtual()));
  $('lays').querySelectorAll('input').forEach(e => (e.checked = e.value === layAtual()));
};
$('lays').onchange = e => {
  const y = e.target.value !== 'verde' && e.target.value;
  if (y) document.documentElement.dataset.lay = y;
  else delete document.documentElement.dataset.lay;
  try {
    if (y) localStorage.setItem('juros-layout', y);
    else localStorage.removeItem('juros-layout');
  } catch {}
  poeCor(claro());
};
$('tms').onchange = e => {
  const t = e.target.value;
  try {
    if (t === 'auto') localStorage.removeItem('juros-cor');
    else localStorage.setItem('juros-cor', t);
  } catch {}
  acertaCor();
};
// A tela de entrar segue sempre o aparelho; dentro do app vale a escolha da pessoa.
function acertaCor() {
  const t = $('ent').hidden ? temaAtual() : 'auto',
    c = t === 'auto' ? doAparelho.matches : t === 'claro';
  if (c !== claro()) poeCor(c);
}
new MutationObserver(acertaCor).observe($('ent'), { attributes: true, attributeFilter: ['hidden'] });
// no automático, acompanha o aparelho inclusive quando ele troca sozinho à noite
doAparelho.addEventListener('change', acertaCor);
