// Lista própria dos campos de escolha no Android

/* ---------- lista dos campos de escolha no Android ----------
   A lista do sistema pode abrir transparente dentro do aplicativo, então a página desenha a própria. */
if (NAT || APP || /Android/.test(navigator.userAgent)) {
  let S0 = null,
    M = null,
    F = null;
  const itens = () => [...M.querySelectorAll('button:not(:disabled)')];
  const tira = () => {
    removeEventListener('resize', some);
    M?.remove();
    F?.remove();
    M = F = S0 = null;
  };
  const some = () => {
    if (!M) return;
    const s = S0;
    tira();
    semCamada('menu');
    if (s.isConnected) s.focus({ preventScroll: true });
  };
  const escolhe = i => {
    const s = S0,
      mudou = s.selectedIndex !== i;
    some();
    if (!mudou) return;
    s.selectedIndex = i;
    for (const t of ['input', 'change']) s.dispatchEvent(new Event(t, { bubbles: true }));
  };
  const abre = s => {
    if (M || s.disabled) return;
    S0 = s;
    F = document.createElement('div');
    F.className = 'mnf';
    M = document.createElement('div');
    M.className = 'mnu';
    M.setAttribute('role', 'listbox');
    M.setAttribute('aria-label', s.getAttribute('aria-label') || s.labels?.[0]?.textContent || 'Opções');
    [...s.options].forEach((o, i) => {
      if (o.hidden) return;
      const b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('role', 'option');
      b.setAttribute('aria-selected', i === s.selectedIndex);
      b.textContent = o.textContent;
      b.disabled = o.disabled;
      b.onclick = () => escolhe(i);
      M.append(b);
    });
    document.body.append(F, M);
    const r = s.getBoundingClientRect(),
      W = document.documentElement.clientWidth,
      H = innerHeight,
      w = Math.min(Math.max(r.width, M.offsetWidth, 160), W - 24),
      em = H - r.bottom - 16,
      ac = r.top - 16,
      cima = em < Math.min(M.scrollHeight, 240) && ac > em;
    M.style.width = w + 'px';
    M.style.left = Math.max(12, Math.min(r.left + w > W - 12 ? r.right - w : r.left, W - w - 12)) + 'px';
    M.style.maxHeight = Math.min(cima ? ac : em, 420) + 'px';
    if (cima) M.style.bottom = H - r.top + 4 + 'px';
    else M.style.top = r.bottom + 4 + 'px';
    F.onclick = some;
    addEventListener('resize', some);
    camada('menu', () => {
      const s = S0;
      tira();
      s?.focus({ preventScroll: true });
    });
    const a = M.querySelector('[aria-selected=true]') || itens()[0];
    a?.focus({ preventScroll: true });
    if (a) M.scrollTop = a.offsetTop - M.clientHeight / 2 + a.offsetHeight / 2;
    M.onkeydown = e => {
      const l = itens(),
        i = l.indexOf(document.activeElement),
        n = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: l.length - 1 }[e.key];
      if (e.key === 'Escape' || e.key === 'Tab') {
        e.preventDefault();
        some();
      } else if (n != null) {
        e.preventDefault();
        l[Math.max(0, Math.min(l.length - 1, n))]?.focus();
      }
    };
  };
  document.addEventListener(
    'mousedown',
    e => {
      if (e.target.closest?.('select')) e.preventDefault();
    },
    true,
  );
  document.addEventListener('click', e => {
    const s = e.target.closest?.('select');
    if (s) abre(s);
  });
  document.addEventListener('keydown', e => {
    if (e.target.tagName === 'SELECT' && ['Enter', ' ', 'ArrowDown', 'ArrowUp'].includes(e.key)) {
      e.preventDefault();
      abre(e.target);
    }
  });
}
