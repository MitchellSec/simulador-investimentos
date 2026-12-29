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
function rotulo() {
  const t = claro() ? 'Mudar para o tema escuro' : 'Mudar para o tema claro';
  for (const i of ['cor', 'lgcor']) {
    $(i).setAttribute('aria-label', t);
    $(i).title = t;
  }
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', claro() ? '#0c5c3c' : '#0b4a31');
}
function poeCor(c) {
  if (c) document.documentElement.dataset.cor = 'claro';
  else delete document.documentElement.dataset.cor;
  rotulo();
  gBotoes();
  if (NAT) NAT('cor', { claro: c });
}
$('cor').onclick = $('lgcor').onclick = () => {
  const c = !claro();
  try {
    localStorage.setItem('juros-cor', c ? 'claro' : 'escuro');
  } catch {}
  poeCor(c);
};
rotulo();
// sem escolha feita aqui, acompanha o aparelho, inclusive quando ele troca sozinho à noite
matchMedia('(prefers-color-scheme: light)').addEventListener('change', e => {
  let s = null;
  try {
    s = localStorage.getItem('juros-cor');
  } catch {}
  if (!s) poeCor(e.matches);
});
