// Arrastar o aviso de Desfazer para o lado faz ele sumir

/* Vale para o aviso flutuante e para os que ficam dentro das telas. Só fecha o aviso: o que foi salvo continua salvo. */
function arrastaFora(e, fecha) {
  let ini = null, // onde o dedo começou
    d = 0,
    indo = false;
  const volta = () => {
    e.style.transform = e.style.opacity = '';
  };
  const solta = ok => {
    const foi = indo && ok && Math.abs(d) > Math.min(90, e.offsetWidth * 0.25);
    ini = null;
    if (!indo) return;
    e.classList.remove('arrasta');
    if (!foi) {
      indo = false;
      return volta();
    }
    e.style.transform = `translateX(${Math.sign(d) * (e.offsetWidth + 40)}px)`;
    e.style.opacity = 0;
    setTimeout(() => {
      fecha();
      // sem animação na volta: o próximo aviso já nasce no lugar
      e.classList.add('arrasta');
      volta();
      requestAnimationFrame(() => e.classList.remove('arrasta'));
      indo = false;
    }, 180);
  };
  e.classList.add('arrastavel');
  e.addEventListener('pointerdown', x => {
    if (indo || (x.pointerType === 'mouse' && x.button)) return;
    ini = { x: x.clientX, y: x.clientY, id: x.pointerId };
    d = 0;
  });
  e.addEventListener('pointermove', x => {
    if (!ini || x.pointerId !== ini.id) return;
    d = x.clientX - ini.x;
    if (!indo) {
      if (Math.abs(d) < 10 || Math.abs(d) < Math.abs(x.clientY - ini.y)) return;
      indo = true;
      e.classList.add('arrasta');
      e.setPointerCapture(ini.id);
    }
    e.style.transform = `translateX(${d}px)`;
    e.style.opacity = Math.max(0.25, 1 - Math.abs(d) / e.offsetWidth);
  });
  e.addEventListener('pointerup', () => solta(true));
  e.addEventListener('pointercancel', () => solta(false));
  // quem arrastou por cima do botão não quis desfazer
  e.addEventListener(
    'click',
    x => {
      if (Math.abs(d) < 10) return;
      d = 0;
      x.stopPropagation();
      x.preventDefault();
    },
    true,
  );
}
arrastaFora($('avz'), () => {
  clearTimeout(avT);
  $('avz').hidden = true;
});
document.querySelectorAll('.undo').forEach(e => arrastaFora(e, () => (e.textContent = '')));
