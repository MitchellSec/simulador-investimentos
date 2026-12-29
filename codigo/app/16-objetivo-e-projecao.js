// Meta de valor e projeção da carteira

/* objetivo: junta o que a pessoa já tem com o que ela guarda por mês */
// Cada parte cresce à própria taxa; o dinheiro novo, à taxa média do que ela já tem (sem nada, 100% do CDI).
function taxasMinhas() {
  const P = [...STO.guardado.values()]
      .map(x => [valeHoje(x), x.tx])
      .concat(TEM.fii > 0 ? [[TEM.fii, Math.pow(1 + TEM.rf, 12) - 1]] : []),
    t = soma(P, p => p[0]),
    a = t > 0 ? soma(P, p => p[0] * p[1]) / t : TX ? cdiAno(100) / 100 : 0.1;
  return {
    i: Math.pow(1 + a, 1 / 12) - 1,
    a,
    tem: m => soma(P, ([v, x]) => v * Math.pow(1 + x, m / 12)),
    fator: m => {
      const i = Math.pow(1 + a, 1 / 12) - 1;
      return i > 0 ? (Math.pow(1 + i, m) - 1) / i : m;
    },
  };
}
const mesAno = m => {
  const d = new Date(hoje() + 'T12:00');
  d.setDate(1);
  d.setMonth(d.getMonth() + m);
  return d.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
};
const mesesAte = f => {
  const [a, b] = [hoje(), f].map(x => x.split('-').map(Number));
  return (b[0] - a[0]) * 12 + b[1] - a[1] - (b[2] < a[2] ? 1 : 0);
};
let oVi = '';
const ajMeta = () => {
  const a = ler($('oa').value);
  return ajuste('o', a > 0 ? a : 0, MAX / 12);
};
function objetivo() {
  const o = STO.config.get('objetivo'),
    v = +o?.v || 0,
    ap = Math.max(0, +o?.ap || 0);
  $('os').disabled = !pronto;
  $('oop').hidden = !v;
  const k = JSON.stringify(o || 0);
  if (k !== oVi) {
    oVi = k;
    $('of').reset();
    S.b.aj = { ...S.b.aj, o: { rj: typeof o?.rj === 'string' ? o.rj : '', anos: { ...(o?.anos || {}) } } };
    sig['-o'] = '';
    if (v) {
      $('on').value = String(o.n || '').slice(0, 40);
      $('ov').value = num(v);
      $('oa').value = ap ? num(ap) : '';
      $('od').value = dataOk(o.ate) ? o.ate : '';
    }
  }
  if (!v && pronto) poe('oa');
  ajMeta();
  if (!v) {
    $('or').innerHTML = pronto
      ? '<p class="vz">Diga quanto quer juntar e quanto consegue guardar. Mostro quanto já andou e quando você chega lá, contando com o que já registrou.</p>'
      : '';
    return;
  }
  const T = taxasMinhas(),
    tem = TEM.vale,
    p = Math.min(100, Math.floor((tem / v) * 1000) / 10),
    nome = o.n ? esc(String(o.n).slice(0, 40)) : 'Sua meta',
    L = [];
  const por = {},
    rj = ler(o.rj, 1) || 0;
  for (const a of chavesDe(o.anos || {})) {
    const x = ler(o.anos[a]);
    if (x != null && !isNaN(x)) por[a] = x;
  }
  const nA = dataOk(o.ate) ? mesesAte(o.ate) : 0,
    A = x => aportesPorAno(x, por, rj / 100, Math.max(MAX, nA) / 12 + 2),
    Ap = A(ap),
    muda = Ap.some(x => x !== ap);
  let m = 0,
    s = 0;
  while (m <= MAX && T.tem(m) + s < v - 0.005) {
    s = s * (1 + T.i) + Ap[Math.floor(m / 12)];
    m++;
  }
  if (tem >= v - 0.005) L.push('<strong>Você chegou lá.</strong> O que você já tem cobre esse valor.');
  else if (m > MAX)
    L.push(
      ap || muda
        ? 'Com esse valor por mês, levaria mais de 60 anos. Tente guardar um pouco mais.'
        : 'Informe quanto guarda por mês para eu calcular quando você chega.',
    );
  else
    L.push(
      `${muda ? `Começando com ${brl(ap)} por mês e aplicando os reajustes, você` : ap ? `Guardando ${brl(ap)} por mês, você` : 'Sem guardar mais nada, você'} chega em <strong>${prazo(m)}</strong>, por volta de ${mesAno(m)}.`,
    );
  if (tem < v - 0.005 && dataOk(o.ate)) {
    const n = nA,
      f0 = n > 0 ? futuro(A(0), T.i, n) : 0,
      q = n > 0 ? Math.max(0, (v - T.tem(n) - f0) / (futuro(A(1), T.i, n) - f0)) : 0;
    L.push(
      n < 1
        ? 'A data que você escolheu já chegou. Escolha outra para eu refazer a conta.'
        : q < 0.005
          ? `Até ${dia(o.ate)}, ${f0 > 0 && T.tem(n) < v - 0.005 ? 'os reajustes já bastam' : 'o que você já tem chega lá sozinho'}.`
          : `Para chegar até ${dia(o.ate)}, guarde <strong>${brl(Math.ceil(q * 100) / 100)}</strong> por mês${muda ? ' no começo, antes dos reajustes' : ''}${ap && q > ap ? `, ${brl(Math.ceil(q * 100) / 100 - ap)} a mais do que hoje` : ap ? '. O que você guarda hoje já basta' : ''}.`,
    );
  }
  $('or').innerHTML =
    `<p style="margin:0">${nome}</p><p class="num big" style="margin:4px 0 12px">${p.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%</p><div class="bar" role="progressbar" aria-label="Quanto já andou" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(p)}" style="height:14px"><i style="width:${p}%"></i></div><p style="margin:12px 0 0">Você tem ${brl(tem)} de ${brl(v)}.</p>${L.map(x => `<p style="margin:12px 0 0;max-width:60ch">${x}</p>`).join('')}<p class="note">A conta usa ${T.a > 0 ? `${pct(T.a * 100)} ao ano, ${tem > 0 ? 'a média do que você já tem' : TX ? '100% do CDI de hoje' : 'uma taxa de exemplo'}` : 'os valores sem rendimento'}. Não desconta imposto e não é promessa de rendimento.</p>`;
}
$('of').addEventListener('focusout', e => {
  if (!['ov', 'oa'].includes(e.target.id)) return;
  const v = ler(e.target.value);
  if (v > 0) e.target.value = num(v);
});
$('of').addEventListener('submit', async e => {
  e.preventDefault();
  if (!pronto) return;
  const v = ler($('ov').value),
    a = $('oa').value.trim() ? ler($('oa').value) : 0,
    d = $('od').value,
    E = x => ($('oe').textContent = x);
  if (!(v > 0) || v > 1e9) return E('Informe quanto quer juntar, como 10.000,00.');
  if (a == null || isNaN(a) || a < 0 || a > 1e8) return E('Confira quanto guarda por mês, como 300,00.');
  if (d && (!dataOk(d) || d <= hoje())) return E('Escolha uma data depois de hoje.');
  if (ajMeta().erro) return E('Confira o reajuste anual.');
  const j = ajE('o'),
    anos = Object.fromEntries(
      chavesDe(j.anos)
        .filter(k => ler(j.anos[k]) != null)
        .map(k => [k, j.anos[k]]),
    );
  E('');
  $('os').disabled = true;
  try {
    await grava('config', 'objetivo', {
      n: $('on').value.trim(),
      v,
      ap: a,
      ate: d,
      ...(ler(j.rj, 1) > 0 ? { rj: j.rj } : {}),
      ...(Object.keys(anos).length ? { anos } : {}),
    });
    objetivo();
    fechaForm('of');
  } catch {
    E('Não consegui salvar. Tente de novo.');
  }
  $('os').disabled = false;
});
$('ox').onclick = async () => {
  const o = STO.config.get('objetivo');
  try {
    await apaga('config', 'objetivo');
    objetivo();
    avisa('Meta excluída.', async () => {
      await grava('config', 'objetivo', o);
      objetivo();
    });
  } catch {
    $('oe').textContent = 'Não consegui excluir. Tente de novo.';
  }
};
/* projeção do que a pessoa já tem, com ou sem depósito por mês */
let hgeo = null;
function projecao() {
  const Z = [1, 5, 10, 20].includes(S.b.hz) ? S.b.hz : 10,
    tem = TEM.vale > 0;
  $('hg').hidden = !tem;
  $('hv').hidden = tem || !pronto;
  if (!tem) return;
  document.querySelectorAll('[data-z]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.z === Z));
  const hi = $('hap');
  if (document.activeElement !== hi) hi.value = S.b.hap || '';
  const hl = ler(S.b.hap),
    hr = Number.isNaN(hl) || hl > 1e8,
    J = ajuste('h', hr ? 0 : hl || 0, Z),
    Ap = J.erro ? Array(Z).fill(0) : J.A,
    nv = Ap.some(x => x > 0),
    TI = nv ? taxasMinhas().i : 0;
  hi.closest('.f').classList.toggle('bad', hr);
  $('hae').textContent = hr ? 'Confira o depósito por mês, como 300,00.' : '';
  const ac = TEM.ac || 0,
    G = [...STO.guardado.values()].filter(x => x.tp !== 'a').map(x => [valeHoje(x), x.tx]),
    em = m => {
      const f = TEM.fii * Math.pow(1 + TEM.rf, m),
        j = m ? soma(G, ([v, t]) => v * Math.pow(1 + t, m / 12)) : TEM.jur;
      const d = nv ? futuro(Ap, 0, m) : 0,
        n = nv ? futuro(Ap, TI, m) : 0;
      return { m, f, j, d, n, t: f + j + n + ac, r: Math.max(0, f + j + n + ac - d - TEM.vale) };
    };
  const P = Array.from({ length: Z === 1 ? 13 : Z + 1 }, (_, k) => em(Z === 1 ? k : k * 12)),
    u = P.at(-1),
    nome = p => (!p.m ? 'Hoje' : Z === 1 ? `Mês ${p.m}` : `Ano ${p.m / 12}`);
  $('hw').textContent = `Valor em ${Z} ${Z > 1 ? 'anos' : 'ano'}${nv ? '' : ', sem novos depósitos'}`;
  $('ht').textContent = brl(u.t);
  $('hf').innerHTML = [
    ['Você tem hoje', brl(TEM.vale), '--mint'],
    ...(nv ? [['Vai depositar', brl(u.d), '--mint']] : []),
    ['Vai render', brl(u.r), '--lime'],
    ['Rende no próximo mês', brl(em(1).r)],
  ]
    .map(([l, v, c]) => `<div><span>${c ? `<i style="background:var(${c})"></i>` : ''}${l}</span><b>${v}</b></div>`)
    .join('');
  const two = TEM.jur && TEM.fii;
  const hm = vista('h', Z === 1 ? 'm' : 'a');
  poeTab('htb', [
    [
      hm ? 'Mês' : 'Ano',
      ...(two ? ['Juros compostos', 'Fundos'] : []),
      ...(nv ? ['Depositado'] : []),
      'Rendimento',
      'Total',
    ],
    ...Array.from({ length: (hm ? Z * 12 : Z) + 1 }, (_, k) => em(hm ? k : k * 12)).map((p, k) => [
      k || 'Hoje',
      ...(two ? [brl(p.j), brl(p.f)] : []),
      ...(nv ? [brl(p.d)] : []),
      brl(p.r),
      brl(p.t),
    ]),
  ]);
  const svg = $('hsv'),
    W = svg.clientWidth,
    H = svg.clientHeight;
  if (!W) return;
  const l = 64,
    b = 30,
    t = 10,
    w = W - l,
    h = H - b - t,
    max = Math.max(...P.map(p => p.t)),
    raw = max / 4,
    p10 = 10 ** Math.floor(Math.log10(raw)),
    st = [1, 2, 2.5, 5, 10].map(x => x * p10).find(x => x >= raw),
    top = Math.ceil(max / st) * st,
    y = v => t + h - (v / top) * h,
    sl = w / P.length,
    bw = Math.min(sl * 0.72, 56),
    ev = Math.max(1, Math.ceil(38 / sl));
  let o = '';
  for (let v = 0; v <= top + st / 2; v += st)
    o += `<line x1="${l}" x2="${W}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${l - 10}" y="${y(v) + 4}" text-anchor="end">${short(v)}</text>`;
  P.forEach((p, i) => {
    const cx = l + sl * (i + 0.5),
      x = cx - bw / 2,
      y0 = y(0),
      yb = y(TEM.vale + p.d),
      yt = y(p.t),
      q = 0,
      g = yb - yt > 4 ? 2 : 0,
      bar = (a, z, c, rd) =>
        z - a < 0.5
          ? ''
          : `<path fill="var(${c})" d="M${x} ${z}V${a + Math.min(rd, z - a)}q0 ${-Math.min(rd, z - a)} ${rd} ${-Math.min(rd, z - a)}H${x + bw - rd}q${rd} 0 ${rd} ${Math.min(rd, z - a)}V${z}Z"/>`;
    o += `<g>${bar(yb, y0, '--mint', yb - yt < 0.5 ? q : 0)}${bar(yt, yb - g, '--lime', q)}</g>`;
    if (i % ev === 0) o += `<text x="${cx}" y="${H - 6}" text-anchor="middle">${i ? i : 'Hoje'}</text>`;
  });
  svg.innerHTML = o + `<text x="0" y="${H - 6}">${Z === 1 ? 'Mês' : 'Ano'}</text>`;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  hgeo = { l, sl, P, W, nome };
  $('htip').hidden = true;
}
const htip = e => {
  if (!hgeo) return;
  const i = Math.floor((e.clientX - $('hsv').getBoundingClientRect().left - hgeo.l) / hgeo.sl),
    p = hgeo.P[i],
    T = $('htip');
  document.querySelectorAll('#hsv g').forEach((g, k) => (g.style.opacity = p && k !== i ? 0.55 : 1));
  if (!p) {
    T.hidden = true;
    return;
  }
  T.innerHTML =
    `<b>${hgeo.nome(p)}</b>` +
    [
      ...(TEM.jur && TEM.fii
        ? [
            ['Juros compostos', p.j],
            ['Fundos', p.f],
          ]
        : []),
      ...(TEM.ac ? [['Ações, sem variação', TEM.ac]] : []),
      ...(p.d ? [['Depositado', p.d]] : []),
      ['Rendimento', p.r],
      ['Total', p.t],
    ]
      .map(([a, v]) => `<div><span>${a}</span><b>${brl(v)}</b></div>`)
      .join('');
  T.hidden = false;
  const cx = hgeo.l + hgeo.sl * (i + 0.5);
  T.style.left =
    Math.max(0, Math.min(hgeo.W - 250, cx > hgeo.W / 2 ? cx - hgeo.sl / 2 - 258 : cx + hgeo.sl / 2 + 8)) + 'px';
};
$('hsv').addEventListener('pointermove', htip);
$('hsv').addEventListener('pointerdown', htip);
$('hsv').addEventListener('pointerleave', () => {
  $('htip').hidden = true;
  document.querySelectorAll('#hsv g').forEach(g => (g.style.opacity = 1));
});
$('hz').onclick = e => {
  const z = +e.target.dataset.z;
  if (z) {
    S.b.hz = z;
    projecao();
    save();
  }
};
$('hap').addEventListener('input', e => {
  S.b.hap = e.target.value;
  projecao();
  save();
});
$('hap').addEventListener('focusout', e => {
  const v = ler(e.target.value);
  if (v > 0 && v <= 1e8) {
    S.b.hap = e.target.value = num(v);
    save();
  }
});
$('oa').addEventListener('input', () => ajMeta());
