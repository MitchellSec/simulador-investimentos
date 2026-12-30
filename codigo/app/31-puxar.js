// Puxar para baixo atualiza os dados

/* ---------- puxar para atualizar ----------
   No navegador isso já existe. No app e no iPhone instalado, não: aqui a gente faz o gesto e busca tudo de novo
   sem recarregar a página, para não apagar o que a pessoa estiver digitando. */
const PUXA = 64; // quanto precisa descer para valer
let puxT = null, // toque atual: { x, y, vale }
  puxD = 0,
  puxando = false;
function puxMostra(d, solto) {
  const e = $('pux');
  e.classList.toggle('solto', !!solto);
  e.classList.toggle('vai', d >= PUXA);
  e.style.transform = `translate(-50%, ${d}px)`;
  e.style.opacity = Math.min(1, d / 40);
  e.firstElementChild.style.transform = puxando ? '' : `rotate(${d * 4}deg)`;
}
async function puxAtualiza() {
  puxando = true;
  $('pux').classList.add('gira');
  $('puxs').textContent = 'Atualizando';
  puxMostra(PUXA, true);
  const comeco = Date.now();
  let ok = navigator.onLine;
  if (ok) {
    // os preços mudam a cada meia hora: não precisa buscar de novo no mesmo minuto
    if (Date.now() - ultima > 6e4) cotacoes();
    const r = await Promise.allSettled([
      fetch('versao.json', { cache: 'no-store' }).then(r => r.ok || Promise.reject()),
      COLS && ses ? nvCarrega().then(carteira) : null,
      taxas(),
      moedas(),
      versoes(),
    ]);
    ok = r[0].status === 'fulfilled' && r[1].status === 'fulfilled';
  }
  await new Promise(f => setTimeout(f, Math.max(0, 700 - (Date.now() - comeco)))); // rápido demais parece que não fez nada
  puxando = false;
  $('pux').classList.remove('gira');
  puxMostra(0, true);
  $('puxs').textContent = ok ? 'Atualizado' : '';
  if (!ok) avisaSo(navigator.onLine ? 'Não consegui atualizar. Tente de novo.' : 'Sem internet. Mostrando os últimos dados.');
}
// Só vale no topo da página e fora de janelas abertas por cima
const puxPode = t => {
  if (scrollY > 0 || CAM.length || t.closest?.('input[type=range], select, textarea')) return false;
  for (let e = t; e && e !== document.body; e = e.parentElement)
    if (e.scrollTop > 0 || getComputedStyle(e).position === 'fixed') return false;
  return true;
};
if (NAT || APP || navigator.standalone || !gTem()) {
  document.documentElement.classList.add('puxavel');
  addEventListener(
    'touchstart',
    e => {
      puxT = null;
      if (puxando || e.touches.length !== 1 || !puxPode(e.target)) return;
      puxT = { x: e.touches[0].clientX, y: e.touches[0].clientY, vale: null };
    },
    { passive: true },
  );
  addEventListener(
    'touchmove',
    e => {
      if (!puxT) return;
      const dy = e.touches[0].clientY - puxT.y,
        dx = Math.abs(e.touches[0].clientX - puxT.x);
      if (puxT.vale === null) {
        if (Math.abs(dy) < 8 && dx < 8) return;
        puxT.vale = dy > dx * 1.3 && scrollY <= 0 && e.touches.length === 1;
        if (!puxT.vale) return (puxT = null);
      }
      if (e.cancelable) e.preventDefault();
      puxD = Math.max(0, Math.min(96, (dy - 8) * 0.5));
      puxMostra(puxD);
    },
    { passive: false },
  );
  const solta = e => {
    if (!puxT?.vale) return (puxT = null);
    puxT = null;
    if (e.type === 'touchend' && puxD >= PUXA) puxAtualiza();
    else puxMostra(0, true);
    puxD = 0;
  };
  addEventListener('touchend', solta);
  addEventListener('touchcancel', solta);
}
