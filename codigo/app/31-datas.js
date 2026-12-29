// Datas digitadas no celular, com as barras automáticas

/* ---------- campos de data ----------
   O calendário do celular abre no mês atual e obriga a voltar ano por ano. Aqui a pessoa digita só os números,
   e o ícone ao lado abre o calendário. O campo original continua valendo: o resto do app lê e grava nele. */
const dataBr = iso => iso.split('-').reverse().join('/');
const dataIso = t => {
  const m = t.match(/^(\d{2})\/(\d{2})\/(\d{4})$/),
    d = m && new Date(Date.UTC(+m[3], m[2] - 1, +m[1]));
  return d && +m[3] > 1000 && d.getUTCDate() === +m[1] && d.getUTCMonth() === m[2] - 1 ? `${m[3]}-${m[2]}-${m[1]}` : '';
};
// põe as barras: 2508 vira 25/08/. Ao apagar, não devolve a barra que a pessoa acabou de tirar
const poeBarras = (t, apagando) => {
  const n = t.replace(/\D/g, '').slice(0, 8);
  let v = n.slice(0, 2);
  if (n.length > 2 || (n.length === 2 && !apagando)) v += '/' + n.slice(2, 4);
  if (n.length > 4 || (n.length === 4 && !apagando)) v += '/' + n.slice(4);
  return v;
};
function dataDigitada(c) {
  if (c.dataset.dig) return;
  c.dataset.dig = '1';
  const nativo = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value'),
    t = document.createElement('input'),
    cal = document.createElement('span'),
    rotulo = c.labels?.[0];
  t.id = c.id + '-t';
  t.className = 'dt';
  t.inputMode = 'numeric';
  t.autocomplete = 'off';
  t.maxLength = 10;
  t.placeholder = 'dd/mm/aaaa';
  if (rotulo) rotulo.htmlFor = t.id;
  else t.setAttribute('aria-label', c.getAttribute('aria-label') || 'Data');
  c.setAttribute('aria-label', `Abrir calendário${rotulo ? ': ' + rotulo.textContent.trim() : ''}`);
  cal.className = 'cal';
  cal.innerHTML =
    '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 5h14v15H5zM5 10h14M9 3v4M15 3v4"/></svg>';
  c.before(t, cal);
  cal.append(c);
  const mostra = () => {
    t.value = dataBr(nativo.get.call(c));
    t.removeAttribute('aria-invalid');
  };
  Object.defineProperty(c, 'value', {
    configurable: true,
    get: () => nativo.get.call(c),
    set: v => {
      nativo.set.call(c, v);
      mostra();
    },
  });
  c.focus = o => t.focus(o); // quem manda o cursor para a data quer digitar
  c.addEventListener('input', e => {
    if (e.isTrusted) mostra();
  });
  c.addEventListener('change', e => {
    if (e.isTrusted) mostra();
  });
  c.form?.addEventListener('reset', () => setTimeout(mostra));
  t.addEventListener('input', e => {
    e.stopPropagation();
    if (t.selectionStart === t.value.length) t.value = poeBarras(t.value, /^delete/.test(e.inputType || ''));
    t.removeAttribute('aria-invalid');
    const iso = dataIso(t.value);
    if (iso === nativo.get.call(c)) return;
    nativo.set.call(c, iso);
    for (const k of ['input', 'change']) c.dispatchEvent(new Event(k, { bubbles: true }));
  });
  t.addEventListener('change', e => {
    e.stopPropagation();
    if (t.value && !dataIso(t.value)) t.setAttribute('aria-invalid', 'true');
  });
  mostra();
}
if (matchMedia('(pointer: coarse)').matches) {
  const todas = r => r.querySelectorAll('input[type=date]').forEach(dataDigitada);
  todas(document);
  // alguns formulários são desenhados depois, como o de resgate
  new MutationObserver(L =>
    L.forEach(m => m.addedNodes.forEach(n => n.nodeType === 1 && todas(n))),
  ).observe(document.body, { childList: true, subtree: true });
  // data pela metade não pode ser salva como se estivesse em branco
  document.addEventListener(
    'submit',
    e => {
      const t = [...e.target.querySelectorAll('.dt')].find(t => t.offsetParent && t.value && !dataIso(t.value));
      if (!t) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      t.setAttribute('aria-invalid', 'true');
      const er = e.target.querySelector('.err');
      if (er) er.textContent = 'Confira a data. Digite dia, mês e ano, como 25/08/2026.';
      t.focus();
    },
    true,
  );
}
