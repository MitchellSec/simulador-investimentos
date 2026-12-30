// Roda antes da página aparecer, para não piscar o tema errado.
// Vale a escolha da pessoa em Perfil, Temas; sem escolha, o tema do aparelho.
{
  const r = document.documentElement;
  let c = null,
    y = false;
  try {
    c = localStorage.getItem('juros-cor');
    y = localStorage.getItem('juros-layout') === 'amarelo';
  } catch {}
  const claro = c ? c === 'claro' : matchMedia('(prefers-color-scheme: light)').matches;
  if (claro) r.dataset.cor = 'claro';
  if (y) r.dataset.lay = 'amarelo';
  if (claro || y) document.querySelector('meta[name=theme-color]')?.setAttribute('content', y ? '#000000' : '#0c5c3c');

  // Bloqueio do app: esconde tudo antes de a página aparecer. Quem decide e mostra o teclado é a parte de segurança.
  try {
    const t = JSON.parse(localStorage.getItem('juros-trava')),
      f = Date.now() - (+sessionStorage.getItem('trava-ok') || 0);
    if (t?.h && !(f >= 0 && f < Math.max(5000, t.ap * 60000))) r.dataset.trava = '';
  } catch {}
}
