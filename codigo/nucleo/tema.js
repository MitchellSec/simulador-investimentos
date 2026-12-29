// Roda antes da página aparecer, para não piscar o tema errado.
// Vale a escolha da pessoa no botão de sol e lua; sem escolha, o tema do aparelho.
{
  let c = null;
  try {
    c = localStorage.getItem('juros-cor');
  } catch {}
  if (c ? c === 'claro' : matchMedia('(prefers-color-scheme: light)').matches) {
    document.documentElement.dataset.cor = 'claro';
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', '#0c5c3c');
  }
}
