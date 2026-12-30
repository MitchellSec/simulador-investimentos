// Página de apresentação e download, com três gráficos feitos na hora
const HORAS = [10, 11, 12, 13, 14, 15, 16, 17, 18]; // sempre aos 30 minutos, em dia útil, no horário de Brasília
function paginaDoApp() {
  if ($('baixar').hidden) return;
  if (BD.ativos.length) {
    $('apf').textContent = BD.ativos.length;
    const c = GRUPOS.slice(1).map(([k, n]) => [n, BD.ativos.filter(a => grupoDe(a) === k).length]).sort((a, b) => b[1] - a[1]),
      mx = c[0][1];
    $('apb').innerHTML = c.map(([n, v]) => `<p><span>${n}</span><i style="width:${(v / mx) * 100}%"></i><b>${v}</b></p>`).join('');
  }
  // o que R$ 100 por mês viram, com as taxas de hoje
  if (TX) {
    const anos = 10,
      conta = (t, m) => (m ? rfConta(t, 100, 0, Array(m / 12).fill(100), m).v : 0),
      D = Array.from({ length: anos + 1 }, (_, i) => ({ n: String(i), g: i * 1200, p: conta('pou', i * 12), c: conta('cdb', i * 12) })),
      K = [
        ['g', 'Só guardando', '--mut'],
        ['p', 'Poupança', '--ink'],
        ['c', 'CDB de 100% do CDI', '--lime'],
      ],
      u = D.at(-1),
      svg = $('apg'),
      W = svg.clientWidth;
    $('apgs').textContent = `CDI de ${taxaTxt(TX.cdi, 2)} ao ano e poupança de ${taxaTxt(TX.poupanca, 4)} ao mês, de ${dia(TX.consultado)}. O CDB já está sem o imposto. As taxas mudam, então é uma estimativa.`;
    $('apgl').innerHTML = [...K].reverse().map(([k, n, c]) => `<p><i style="background:var(${c})"></i><span>${n}</span><b>${brl(u[k])}</b></p>`).join('');
    if (W) {
      svg.setAttribute('viewBox', `0 0 ${W} 260`);
      svg.innerHTML = desenho(D, K, 'Ano', { solto: true }, 'lin', W, 260).o;
    }
  }
  const s = new Date(Date.now() - 3 * 36e5), // horário de Brasília lido em UTC
    util = s.getUTCDay() % 6 > 0,
    m = s.getUTCHours() * 60 + s.getUTCMinutes(),
    px = util ? HORAS.findIndex(h => h * 60 + 30 > m) : -1;
  $('aphs').textContent = !util
    ? 'De segunda a sexta, no horário de Brasília. Hoje a bolsa não abre.'
    : px < 0
      ? 'De segunda a sexta, no horário de Brasília. As de hoje já foram.'
      : `De segunda a sexta, no horário de Brasília. A próxima é às ${HORAS[px]}h30.`;
  $('apd').innerHTML = HORAS.map((h, i) => `<li class="${util && (px < 0 || i < px) ? 'foi' : i === px ? 'vai' : ''}"><span>${h}h30</span></li>`).join('');
}
new MutationObserver(paginaDoApp).observe($('baixar'), { attributes: true, attributeFilter: ['hidden'] });
addEventListener('resize', paginaDoApp);
$('dip').onclick = e => {
  e.preventDefault();
  $('apip').scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
  $('apip').querySelector('h3').focus({ preventScroll: true });
};
