// Roda antes da página aparecer, para não piscar o tema errado.
// Vale a escolha da pessoa em Perfil, Temas; sem escolha, o tema do aparelho.
{
  const r = document.documentElement;
  let c = null,
    y = '';
  try {
    c = localStorage.getItem('juros-cor');
    y = localStorage.getItem('juros-layout');
  } catch {}
  const claro = c ? c === 'claro' : matchMedia('(prefers-color-scheme: light)').matches;
  if (claro) r.dataset.cor = 'claro';
  // cor do topo de cada layout, no escuro e no claro. O padrão é o preto e amarelo
  const topos = {
    verde: ['#0b4a31', '#0c5c3c'],
    amarelo: ['#000000', '#111111'],
    azul: ['#0d2a52', '#123a75'],
    roxo: ['#33195c', '#4a2486'],
    oceano: ['#063a52', '#07465f'],
    cobre: ['#3f2a18', '#55391f'],
    rosa: ['#4d1450', '#6e1f70'],
    preto: ['#000000', '#111111'],
  };
  window.TOPOS = topos;
  if (!Object.hasOwn(topos, y)) y = 'amarelo';
  if (y === 'verde') delete r.dataset.lay; // as cores do verde são a base do estilo
  else r.dataset.lay = y;
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', topos[y][+claro]);

  // Bloqueio do app: esconde tudo antes de a página aparecer. Quem decide e mostra o teclado é a parte de segurança.
  try {
    const t = JSON.parse(localStorage.getItem('juros-trava')),
      f = Date.now() - (+sessionStorage.getItem('trava-ok') || 0);
    if (t?.h && !(f >= 0 && f < Math.max(5000, t.ap * 60000))) r.dataset.trava = '';
  } catch {}
}
