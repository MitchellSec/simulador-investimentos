// Toque nos gráficos: um jeito só para todos

/* No mouse, as informações seguem o ponteiro e somem ao sair. No dedo, continuam na tela depois de soltar, até a pessoa
   tocar fora ou rolar a página. Segurar o dedo não marca o texto nem abre o menu do navegador. */
let sondaAberta = null;
function sonda(el, mostra, some) {
  let dedo = false;
  el.classList.add('sonda');
  el.addEventListener('pointerdown', e => {
    dedo = e.pointerType !== 'mouse';
    if (sondaAberta && sondaAberta.el !== el) sondaAberta.some();
    sondaAberta = { el, some };
    mostra(e);
  });
  el.addEventListener('pointermove', mostra);
  el.addEventListener('pointerleave', e => {
    if (e.pointerType === 'mouse') some();
  });
  // o navegador assumiu o gesto: a pessoa está rolando a página
  el.addEventListener('pointercancel', some);
  el.addEventListener('contextmenu', e => {
    if (dedo) e.preventDefault();
  });
}
document.addEventListener('pointerdown', e => {
  if (!sondaAberta || sondaAberta.el.contains(e.target)) return;
  sondaAberta.some();
  sondaAberta = null;
});
