// Gráficos: desenho em colunas, área, linhas ou rosca, e a imagem para copiar ou baixar

/* A pessoa escolhe o formato de cada gráfico, e a escolha fica guardada. A tela e a imagem usam o mesmo desenho. */
const FORMAS = {
    col: ['Colunas', '<path d="M5 20V11M12 20V4M19 20v-6" stroke-width="4" stroke-linecap="butt"/>'],
    area: ['Área', '<path d="M3 18l5-7 5 3 8-9v15H3z" fill="currentColor" fill-opacity=".35"/>'],
    lin: ['Linhas', '<path d="M3 17l5-6 5 3 8-9"/>'],
    ros: ['Rosca', '<circle cx="12" cy="12" r="7.500" stroke-width="4"/><path d="M12 2v5" stroke="var(--bg)" stroke-width="3"/>'],
  },
  icG = d =>
    `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`,
  PG = {},
  formaDe = (id, mods) => (mods.includes(S.b.gd?.[id]) ? S.b.gd[id] : mods[0]),
  barraG = (id, mods, f) =>
    `<div class="gbar"><div role="group" aria-label="Formato do gráfico">${mods.map(m => `<button type="button" data-gd="${id}:${m}" aria-pressed="${m === f}" aria-label="${FORMAS[m][0]}" title="${FORMAS[m][0]}">${icG(FORMAS[m][1])}</button>`).join('')}</div><span class="gms" role="status"></span><button type="button" data-gi="${id}:copiar" aria-label="Copiar imagem do gráfico" title="Copiar imagem">${icG('<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4V4h11v1"/>')}</button><button type="button" data-gi="${id}:baixar" aria-label="Baixar imagem do gráfico" title="Baixar imagem">${icG('<path d="M12 4v11M7 11l5 5 5-5M4 20h16"/>')}</button></div>`;

/* D: pontos, com n (rótulo), t (nome completo) e os valores. K: séries, com [campo, nome, cor].
   op.solto: as séries não se somam (o que colocou e o que vale). op.acum: o último ponto já é o total.
   op.faixa: o eixo não começa no zero (preço). op.rod: [nome, f] segunda linha de rótulos. */
function desenho(D, K, eixo, op, f, W, H, oculto) {
  const S1 = K.filter(([k]) => D.some(d => d[k] > 0)),
    tot = d => K.reduce((a, [k]) => a + Math.max(0, d[k]), 0);
  if (f === 'ros') return rosca(D, S1, op, W, H, oculto);
  const soma1 = f === 'lin' && !op.solto && S1.length > 1,
    l = 64,
    b = op.rod ? 48 : 30,
    t = soma1 ? 30 : 10,
    h = H - b - t,
    val = d => (op.solto ? Math.max(...K.map(([k]) => d[k])) : tot(d)),
    max = Math.max(...D.map(val), 0.01),
    min = op.faixa ? Math.min(...D.map(val)) : 0,
    raw = (max - min || max * 0.02) / 4,
    p = 10 ** Math.floor(Math.log10(raw)),
    st = [1, 2, 2.5, 5, 10].map(x => x * p).find(x => x >= raw * (1 - 1e-9)),
    base = Math.floor(min / st + 1e-9) * st,
    top = Math.max(base + st, Math.ceil(max / st - 1e-9) * st),
    y = v => t + h - ((v - base) / (top - base)) * h,
    sl = (W - l) / D.length,
    X = f === 'col' ? D.map((d, i) => l + sl * (i + 0.5)) : D.map((d, i) => l + 6 + (d.x ?? (D.length > 1 ? i / (D.length - 1) : 0.5)) * (W - l - 14)),
    P = (i, v) => X[i].toFixed(1) + ' ' + y(v).toFixed(1);
  let o = '';
  for (let v = base; v <= top + st / 2; v += st)
    o += `<line x1="${l}" x2="${W}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${l - 10}" y="${y(v) + 4}" text-anchor="end">${oculto ? '••' : (op.faixa || v < 100) && st % 1 ? num(v) : short(v)}</text>`;
  if (f === 'col') {
    const g = op.solto ? S1.length : 1,
      bw = Math.min(sl * 0.72, 56) / g;
    D.forEach((d, i) => {
      let a = 0;
      o += '<g class="gi">';
      S1.filter(([k]) => d[k] > 0 && y(base) - y(d[k]) >= 0.5).forEach(([k, , c]) => {
        const x = X[i] - (bw * g) / 2 + (op.solto ? S1.findIndex(q => q[0] === k) * bw : 0),
          y0 = y(op.solto ? 0 : a) - (!op.solto && a ? 2 : 0),
          alt = Math.max(1, y0 - y((op.solto ? 0 : a) + d[k]));
        a += d[k];
        o += `<path fill="var(${c})" d="M${x} ${y0}V${y0 - alt}H${x + bw - (g > 1 ? 1 : 0)}V${y0}Z"/>`;
      });
      o += '</g>';
    });
  } else {
    const linha = (vs, c, e = 2.5) =>
        `<path fill="none" stroke="var(${c})" stroke-width="${e}" stroke-linejoin="round" stroke-linecap="round" d="M${vs.map((v, i) => P(i, v)).join('L')}"/>`,
      pe = D.map(() => 0);
    if (f === 'area')
      (op.solto ? [...S1].reverse() : S1).forEach(([k, , c]) => {
        const de = op.solto ? D.map(() => base) : [...pe],
          ate = D.map((d, i) => (op.solto ? d[k] : de[i] + Math.max(0, d[k])));
        ate.forEach((v, i) => (pe[i] = v));
        o +=
          `<path fill="var(${c})" fill-opacity="${op.solto ? 0.22 : 0.72}" d="M${ate.map((v, i) => P(i, v)).join('L')}L${de.map((v, i) => P(i, v)).reverse().join('L')}Z"/>` + linha(ate, c, 2);
      });
    else {
      S1.forEach(([k, , c]) => (o += linha(D.map(d => d[k]), c)));
      if (soma1)
        o +=
          linha(D.map(tot), '--ink') +
          `<path d="M${l + 6} 9h18" stroke="var(--ink)" stroke-width="2.5" stroke-linecap="round"/><text x="${l + 31}" y="13">Total</text>`;
    }
    const u = D.length - 1,
      fim = op.solto ? S1.at(-1) : null;
    o += `<circle cx="${X[u]}" cy="${y(fim ? D[u][fim[0]] : f === 'area' || soma1 ? tot(D[u]) : D[u][S1[0]?.[0]] || 0)}" r="4.5" fill="var(${fim ? fim[2] : soma1 ? '--ink' : (S1.at(-1) || K[0])[2]})" stroke="var(--bg)" stroke-width="2"/><g class="gu"></g>`;
  }
  // rótulos da direita para a esquerda, só os que cabem
  const rot = (txt, yy, est = '') => {
    let lim = W + 4;
    for (let i = D.length - 1; i >= 0; i--) {
      const s = txt(D[i], i);
      if (!s) continue;
      const m = s.length * 3.7,
        c = Math.min(X[i], W - m);
      if (c + m > lim || c - m < (est ? 58 : 38)) continue;
      o += `<text x="${c}" y="${yy}" text-anchor="middle"${est}>${s}</text>`;
      lim = c - m - 10;
    }
  };
  rot(d => d.n, H - b + 24);
  o += `<text x="0" y="${H - b + 24}">${eixo}</text>`;
  if (op.rod) {
    rot(op.rod[1], H - 7, ' style="fill:var(--act);font-weight:600"');
    o += `<text x="0" y="${H - 7}">${op.rod[0]}</text>`;
  }
  return { o, X, y, t, h };
}
function rosca(D, K, op, W, H, oculto) {
  const u = D.at(-1),
    V = K.map(([k, n, c]) => ({ n, c, v: op.acum ? Math.max(0, u[k]) : soma(D, d => Math.max(0, d[k])) })).filter(x => x.v > 0),
    T = soma(V, x => x.v),
    lado = W >= 560,
    r = lado ? Math.min(H / 2 - 10, W * 0.24) : Math.min(W * 0.3, (H - V.length * 27 - 30) / 2),
    cx = lado ? r + W * 0.06 : W / 2,
    cy = lado ? H / 2 : r + 6,
    e = r * 0.36,
    m = r - e / 2,
    est = (s, c, w = 400) => ` style="font-size:${s}px;fill:var(${c});font-weight:${w}"`;
  let a = -Math.PI / 2,
    o = '';
  for (const x of V) {
    const z = a + (x.v / T) * Math.PI * 2,
      pt = q => `${(cx + m * Math.cos(q)).toFixed(2)} ${(cy + m * Math.sin(q)).toFixed(2)}`,
      folga = V.length > 1 ? Math.min(0.012, (z - a) / 4) : 0;
    o +=
      V.length > 1
        ? `<path fill="none" stroke="var(${x.c})" stroke-width="${e}" d="M${pt(a + folga)}A${m} ${m} 0 ${z - a > Math.PI ? 1 : 0} 1 ${pt(z - folga)}"/>`
        : `<circle cx="${cx}" cy="${cy}" r="${m}" fill="none" stroke="var(${x.c})" stroke-width="${e}"/>`;
    a = z;
  }
  o += `<text x="${cx}" y="${cy - 2}" text-anchor="middle"${est(Math.max(14, Math.round(r * 0.2)), '--ink', 600)}>${oculto ? '••••' : 'R$ ' + short(T)}</text><text x="${cx}" y="${cy + (lado ? 20 : 15)}" text-anchor="middle"${est(lado ? 13 : 11, '--soft')}>${op.acum ? u.t : 'No período'}</text>`;
  const lx = lado ? cx + r + W * 0.08 : 0,
    ly = lado ? cy - (V.length * 34) / 2 + 20 : cy + r + 34,
    pas = lado ? 34 : 27;
  V.forEach((x, i) => {
    const yy = ly + i * pas,
      pc = (x.v / T) * 100;
    o += `<rect x="${lx}" y="${yy - 11}" width="12" height="12" rx="2" fill="var(${x.c})"/><text x="${lx + 20}" y="${yy}">${x.n}</text><text x="${W}" y="${yy}" text-anchor="end"${est(13, '--ink', 600)}>${oculto ? '••••' : brl(x.v)} · ${pc < 1 ? 'menos de 1' : Math.round(pc)}%</text>`;
  });
  return { o };
}
function pilha(id, tid, D, K, eixo, op = {}) {
  const svg = $(id),
    W = svg.clientWidth,
    H = svg.clientHeight;
  if (!W || !D.length) return;
  const mods = op.solto ? ['lin', 'area', 'col'] : ['col', 'area', 'lin', 'ros'],
    f = formaDe(id, mods),
    // um ponto só não vira linha
    g = desenho(D, K, eixo, op, D.length < 2 && f !== 'ros' ? 'col' : f, W, H),
    novo = !PG[id],
    igual = PG[id]?.o === g.o;
  PG[id] = { ...g, D, K, W, f, op, arg: [id, tid, D, K, eixo, op] };
  if (PG[id].b !== f) {
    const foco = document.activeElement?.dataset?.gd;
    svg.parentElement.querySelector('.gbar')?.remove();
    svg.insertAdjacentHTML('beforebegin', barraG(id, mods, f));
    PG[id].b = f;
    if (foco?.startsWith(id + ':')) svg.parentElement.querySelector(`[data-gd="${foco}"]`)?.focus();
  }
  // desenho igual ao que já está na tela: não mexe, para não fechar as informações que a pessoa está lendo
  if (igual) return;
  svg.innerHTML = g.o;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  $(tid).hidden = true;
  if (!novo) return;
  const some = () => {
      $(tid).hidden = true;
      svg.querySelectorAll('.gi').forEach(q => (q.style.opacity = 1));
      const u = svg.querySelector('.gu');
      if (u) u.innerHTML = '';
    },
    mostra = e => {
      const { X, y, D, K, W, t, h, op } = PG[id],
        T = $(tid),
        x = e.clientX - svg.getBoundingClientRect().left;
      if (!X || x < 50) return some();
      const i = X.reduce((a, b, k) => (Math.abs(b - x) < Math.abs(X[a] - x) ? k : a), 0),
        d = D[i],
        u = svg.querySelector('.gu');
      svg.querySelectorAll('.gi').forEach((q, k) => (q.style.opacity = k === i ? 1 : 0.55));
      if (u) {
        let a = 0;
        u.innerHTML =
          `<line x1="${X[i]}" x2="${X[i]}" y1="${t}" y2="${t + h}" stroke="var(--mut)"/>` +
          K.filter(([k]) => d[k] > 0)
            .map(([k, , c]) => {
              const v = op.solto || PG[id].f === 'lin' ? d[k] : (a += d[k]);
              return `<circle cx="${X[i]}" cy="${y(v)}" r="4.5" fill="var(${c})" stroke="var(--bg)" stroke-width="2"/>`;
            })
            .join('');
      }
      const L = op.tip
        ? op.tip(d)
        : [...K.filter(([k]) => d[k] > 0).map(([k, n]) => [n, brl(d[k])]), ['Total', brl(K.reduce((a, [k]) => a + Math.max(0, d[k]), 0))]];
      T.innerHTML = `<b>${d.t}</b>` + L.map(([a, v]) => `<div><span>${a}</span><b>${v}</b></div>`).join('');
      T.hidden = false;
      const m = D.length > 1 ? Math.min(Math.abs(X[1] - X[0]) / 2, 30) : 30;
      T.style.top = svg.offsetTop + 'px';
      T.style.left = Math.max(0, Math.min(W - T.offsetWidth, X[i] > W / 2 ? X[i] - m - T.offsetWidth - 8 : X[i] + m + 8)) + 'px';
    };
  sonda(svg, mostra, some);
}

/* ---------- imagem do gráfico ---------- */
// título, valor e se mostra dinheiro da própria pessoa (com o olho fechado, a imagem sai sem os valores)
const TITG = {
  svg: () => [$('when').textContent, $('tot').textContent],
  'dv-sv': () => [$('dv-sl').textContent, ''],
  rsv: () => [$('rw').textContent, $('rt').textContent],
  hsv: () => [$('hw').textContent, $('ht').textContent, true],
  esv: () => ['Evolução da carteira', '', true],
  gsv: () => ['Rendimento por mês', '', true],
  'dsp-sv': () => ['Despesas por mês', '', true],
};
let fonteG = null;
const fonte64 = () =>
  (fonteG ??= fetch('fontes/hanken.woff2')
    .then(r => r.blob())
    .then(
      b =>
        new Promise((ok, erro) => {
          const l = new FileReader();
          l.onload = () => ok(l.result);
          l.onerror = erro;
          l.readAsDataURL(b);
        }),
    )
    .catch(() => {
      fonteG = null;
      return '';
    }));
async function imagemG(id) {
  const g = PG[id],
    [tit, valor, meu] = (g.tit || TITG[id])(),
    oc = !!meu && olho,
    W = 720,
    H = 540,
    [, , D, K, eixo, op] = g.arg,
    f = D.length < 2 && g.f !== 'ros' ? 'col' : g.f,
    d = desenho(D, K, eixo, op, f, W - 72, 330, oc),
    texto = (x, y, s, t, c = '--ink', p = 600, a = 'start') =>
      `<text x="${x}" y="${y}" text-anchor="${a}" style="font-size:${s}px;font-weight:${p};fill:var(${c})">${esc(t)}</text>`;
  let x = 36,
    leg = '';
  if (f !== 'ros')
    for (const [k, n, c] of K)
      if (D.some(q => q[k] > 0)) {
        leg += `<rect x="${x}" y="103" width="12" height="12" rx="2" fill="var(${c})"/>` + texto(x + 19, 114, 15, n, '--soft', 400);
        x += 44 + n.length * 7.6;
      }
  let s =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W * 2}" height="${H * 2}" viewBox="0 0 ${W} ${H}"><style>@font-face{font-family:Hanken;src:url(${await fonte64()}) format("woff2");font-weight:100 900}text{font:13px Hanken,system-ui,sans-serif;fill:var(--soft)}</style><rect width="${W}" height="${H}" fill="var(--bg)"/><rect width="${W}" height="8" fill="var(--bt)"/>` +
    (valor
      ? texto(36, 46, 16, tit, '--soft', 500) + texto(36, 82, 30, oc ? 'R$ ••••' : valor)
      : texto(36, 66, 24, tit)) +
    leg +
    `<g transform="translate(36 136)">${d.o}</g>` +
    texto(36, H - 24, 14, 'Rendário') +
    texto(W - 36, H - 24, 13, `${location.host}, ${dia(hoje())}`, '--soft', 400, 'end') +
    '</svg>';
  // a imagem não enxerga as cores da página: troca cada nome pela cor do tema de agora
  const el = document.body.appendChild(document.createElement('i')),
    cor = {};
  s = s.replace(/var\((--[\w-]+)\)/g, (_, n) => {
    if (!cor[n]) {
      el.style.color = `var(${n})`;
      cor[n] = getComputedStyle(el).color;
    }
    return cor[n];
  });
  el.remove();
  const i = new Image();
  i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s);
  await i.decode();
  const c = document.createElement('canvas');
  c.width = W * 2;
  c.height = H * 2;
  c.getContext('2d').drawImage(i, 0, 0);
  return new Promise((ok, erro) => c.toBlob(b => (b ? ok(b) : erro(Error('imagem'))), 'image/png'));
}
const em64 = async b => {
  const l = new FileReader();
  await new Promise(ok => {
    l.onload = ok;
    l.readAsDataURL(b);
  });
  return l.result.split(',')[1];
};
document.addEventListener('click', async e => {
  const f = e.target.closest?.('[data-gd]'),
    i = e.target.closest?.('[data-gi]');
  if (f) {
    const [id, m] = f.dataset.gd.split(':');
    S.b.gd = { ...S.b.gd, [id]: m };
    save();
    if (PG[id].refaz) PG[id].refaz();
    else pilha(...PG[id].arg);
    return;
  }
  if (!i) return;
  const [id, q] = i.dataset.gi.split(':'),
    m = i.closest('.gbar').querySelector('.gms'),
    diz = t => {
      m.textContent = t;
      setTimeout(() => (m.textContent = ''), 3500);
    };
  if (NAT && APP < 7) return diz('Atualize o app para a versão 1.5');
  i.disabled = true;
  try {
    const nome = 'rendario-' + (TITG[id] ? { svg: 'juros', 'dv-sv': 'divida', rsv: 'renda-fixa', hsv: 'projecao', esv: 'evolucao', gsv: 'rendimento', 'dsp-sv': 'despesas' }[id] : 'preco') + '.png';
    if (NAT) {
      const r = await NAT(q === 'copiar' ? 'copiarImagem' : 'salvar', { nome, mime: 'image/png', dados: await em64(await imagemG(id)) });
      if (r.ok) diz(q === 'copiar' ? 'Imagem copiada' : 'Imagem salva');
      else if (!r.cancelado) diz('Não deu certo');
    } else if (q === 'copiar') {
      // a imagem entra como promessa: o Safari só deixa copiar dentro do toque
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': imagemG(id) })]);
      diz('Imagem copiada');
    } else {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(await imagemG(id));
      a.download = nome;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5e3);
      diz('Imagem baixada');
    }
  } catch {
    diz(q === 'copiar' ? 'Não consegui copiar. Use Baixar.' : 'Não consegui baixar');
  }
  i.disabled = false;
});
