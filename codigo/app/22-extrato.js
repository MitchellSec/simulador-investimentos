// Extrato do banco, e leitura do arquivo do comprovante

/* ---------- comprovante: lê no próprio aparelho e vira despesa ----------
   PDF com texto usa o pdf.js; foto, print e PDF escaneado usam o Tesseract. Os dois só são baixados na primeira leitura. */
const LERD = 'ler/v1/';
let cpId = '',
  cpFila = null,
  cpLendo = false,
  cpOcr = null;
const cpDiz = (t, b, f) => {
  const e = $('cpv');
  e.hidden = !t;
  $('cpt').textContent = t || '';
  $('cpb').hidden = !b;
  $('cpb').textContent = b || '';
  $('cpb').onclick = f || null;
  e.classList.toggle('lendo', !!t && cpLendo);
  $('cpa').disabled = $('exa').disabled = cpLendo;
};
const carregaScript = u =>
  new Promise((ok, no) => {
    const s = document.createElement('script');
    s.src = u;
    s.onload = ok;
    s.onerror = () => {
      s.remove();
      no(Error('rede'));
    };
    document.head.append(s);
  });
async function lePdf(buf) {
  const L = await import('./' + LERD + 'pdf.min.mjs');
  L.GlobalWorkerOptions.workerSrc = LERD + 'pdf.worker.min.mjs';
  const d = await L.getDocument({ data: buf, isEvalSupported: false }).promise;
  let t = '';
  try {
    for (let i = 1; i <= Math.min(d.numPages, lerExtrato.ePdf(t) ? 80 : 3); i++) {
      const c = await (await d.getPage(i)).getTextContent(),
        l = []; // junta o que está na mesma altura da folha
      for (const x of c.items) {
        if (!x.str?.trim()) continue;
        const y = x.transform[5],
          g = l.find(g => Math.abs(g.y - y) < 3);
        g ? g.p.push([x.transform[4], x.str]) : l.push({ y, p: [[x.transform[4], x.str]] });
      }
      t +=
        l
          .sort((a, b) => b.y - a.y)
          .map(g =>
            g.p
              .sort((a, b) => a[0] - b[0])
              .map(p => p[1])
              .join(' '),
          )
          .join('\n') + '\n';
    }
    if (t.replace(/\s/g, '').length >= 30) return t;
    const p = await d.getPage(1),
      v = p.getViewport({ scale: 1 }),
      w = p.getViewport({ scale: Math.min(3, 1500 / v.width) }),
      c = document.createElement('canvas');
    c.width = w.width;
    c.height = w.height;
    await p.render({ canvas: c, canvasContext: c.getContext('2d'), viewport: w }).promise;
    return leFoto(c);
  } finally {
    d.destroy?.();
  }
}
// tons de cinza, tamanho bom para leitura e fundo claro (print em tema escuro é invertido)
async function leFoto(o) {
  const b = o instanceof HTMLCanvasElement ? o : await createImageBitmap(o),
    z = Math.min(3, Math.max(1200 / b.width, 1), 2200 / b.width, 5000 / b.height),
    c = document.createElement('canvas'),
    x = c.getContext('2d', { willReadFrequently: true });
  c.width = Math.round(b.width * z);
  c.height = Math.round(b.height * z);
  x.fillStyle = '#fff';
  x.fillRect(0, 0, c.width, c.height);
  x.drawImage(b, 0, 0, c.width, c.height);
  const d = x.getImageData(0, 0, c.width, c.height),
    p = d.data;
  let s = 0;
  for (let i = 0; i < p.length; i += 4)
    s += p[i] = p[i + 1] = p[i + 2] = 0.3 * p[i] + 0.59 * p[i + 1] + 0.11 * p[i + 2];
  if (s / (p.length / 4) < 115) for (let i = 0; i < p.length; i += 4) p[i] = p[i + 1] = p[i + 2] = 255 - p[i];
  x.putImageData(d, 0, 0);
  if (!window.Tesseract) await carregaScript(LERD + 'tesseract.min.js');
  const R = new URL(LERD, document.baseURI).href;
  cpOcr ??= Tesseract.createWorker('por', 1, {
    workerPath: R + 'worker.min.js',
    corePath: R + 'tesseract-core-simd-lstm.wasm.js',
    langPath: R.slice(0, -1),
    workerBlobURL: false,
  }).catch(e => {
    cpOcr = null;
    throw e;
  });
  return (await (await cpOcr).recognize(c)).data.text;
}
async function leArquivo(a) {
  if (typeof a === 'string') return a;
  const h = new Uint8Array(await a.slice(0, 5).arrayBuffer());
  if (String.fromCharCode(...h) === '%PDF-') return lePdf(await a.arrayBuffer());
  if (/^text\//.test(a.type)) return a.text();
  return leFoto(a);
}
const mesmo = (a, b) => semAc(a || '').replace(/[^a-z0-9]/g, '') === semAc(b || '').replace(/[^a-z0-9]/g, '');
/* ---------- extrato: confere e lança vários gastos de uma vez ---------- */
let exI = [],
  exFalta = 0; // quanto faltou ler, quando o arquivo traz o total de saídas
const exTexto = async f => {
  if (typeof f === 'string') return f;
  const b = await f.arrayBuffer();
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(b);
  } catch {
    return new TextDecoder('windows-1252').decode(b);
  }
}; // muito banco ainda exporta no formato antigo
const eExtrato = a =>
  (typeof a !== 'string' && /\.(ofx|csv)$/i.test(a.name || '')) ||
  (typeof a !== 'string' && /csv|comma-separated|ofx|qfx/i.test(a.type || ''));
const exFecha = () => {
  exI = [];
  $('exv').hidden = true;
  $('exl').innerHTML = $('exn').innerHTML = '';
};
async function extrato(f) {
  if (cpLendo || !f || !pronto) return;
  location.hash = 'despesas';
  exFecha();
  cpDiz('');
  const D = t => {
    cpDiz(t);
    $('cpv').scrollIntoView({ block: 'center' });
  };
  if (f.size > 5e6) return D('Esse arquivo passa de 5 MB. Exporte um período menor.');
  let r = null;
  try {
    r = lerExtrato(await exTexto(f), perfil?.nome || nomeMeu());
  } catch (e) {
    console.warn(e);
  }
  if (!r)
    return D(
      'Não reconheci esse arquivo. No banco, exporte o extrato em OFX ou CSV. Em PDF, só leio o extrato da conta do Nubank. Para um comprovante só, use Ler comprovante.',
    );
  const lim = hoje(),
    T = [...STO.despesas.values()],
    usados = new Set(),
    cps = new Set(T.map(d => d.cp).filter(Boolean)),
    nomes = new Map(
      [...T]
        .sort(datasDesc)
        .reverse()
        .filter(d => d.n)
        .map(d => [semAc(d.n), d.c]),
    );
  exI = r.itens
    .filter(i => i.data <= lim && i.data.slice(0, 7) >= dMin)
    .slice(0, 1500)
    .map(i => {
      const m = i.data.slice(0, 7),
        c = nomes.get(semAc(i.n)) || palpite(i.n + ' ' + i.desc);
      let fora = i.fora,
        paga = '';
      if (cps.has(i.id)) fora = 'Já importado';
      else if (!fora) {
        const x = T.find(d => !usados.has(d.id) && d.rep === 'n' && d.data === i.data && Math.abs(d.v - i.v) < 0.005);
        if (x) {
          usados.add(x.id);
          fora = `Já registrado: ${nomeD(x)}`;
        } else {
          const y = T.map(d => despesaNoMes(d, m)).find(
            d =>
              d &&
              d.rep !== 'n' &&
              !usados.has(d.id + m) &&
              Math.abs(d.v - i.v) < 0.005 &&
              (mesmo(d.n, i.n) || (c !== 'out' && d.c === c)),
          );
          if (y) {
            usados.add(y.id + m);
            if (y.pg.includes(m)) fora = `Conta já paga: ${nomeD(y)}`;
            else paga = y.id;
          }
        }
      }
      return { ...i, c, fora, paga, ok: !fora };
    });
  if (!exI.length)
    return D(
      r.entrou
        ? 'Esse extrato só tem dinheiro que entrou. Nada virou despesa.'
        : 'Não achei nenhum gasto nesse arquivo.',
    );
  exFalta = r.falta;
  exMostra();
  $('exv').hidden = false;
  $('exo').open = !exI.some(i => i.ok);
  $('exh').focus({ preventScroll: true });
  $('exv').scrollIntoView({ block: 'start' });
}
function exMostra() {
  const O = Object.entries(CATS),
    li = (i, k) =>
      `<div class="exi${i.ok ? '' : ' nao'}" data-k="${k}"><input type="checkbox" id="ex${k}"${i.ok ? ' checked' : ''}><label for="ex${k}"><b>${esc(i.n)}</b></label><b>${brl(i.v)}</b><small>${dia2(i.data)}${i.paga ? ', marca a conta do mês como paga' : i.fora ? ', ' + esc(i.fora) : ''}</small>${i.paga ? '' : `<select aria-label="Categoria de ${esc(i.n)}">${O.map(([c, n]) => `<option value="${c}"${c === i.c ? ' selected' : ''}>${n}</option>`).join('')}</select>`}</div>`;
  $('exl').innerHTML = exI.map((i, k) => (i.fora ? '' : li(i, k))).join('');
  const F = exI.filter(i => i.fora);
  $('exn').innerHTML = exI.map((i, k) => (i.fora ? li(i, k) : '')).join('');
  $('exo').hidden = !F.length;
  $('exs').textContent = `Não entram: ${F.length}`;
  exSoma();
}
function exSoma() {
  const S = exI.filter(i => i.ok),
    n = S.length,
    d = exI.map(i => i.data).sort();
  $('exr').innerHTML =
    `De ${dia2(d[0])} a ${dia2(d.at(-1))}. <strong>${n} ${n === 1 ? 'gasto' : 'gastos'}, ${brl(soma(S, i => i.v))}</strong>.${Math.abs(exFalta) >= 0.01 ? ` <span class="atr">A soma do que li não bate com o total de saídas do extrato: ${exFalta > 0 ? 'faltam' : 'sobram'} ${brl(Math.abs(exFalta))}. Confira um por um ou use o arquivo OFX ou CSV.</span>` : ''}`;
  $('exg').textContent = n ? `Adicionar ${n} ${n === 1 ? 'despesa' : 'despesas'}` : 'Nada marcado';
  $('exg').disabled = !n;
}
$('exv').addEventListener('change', e => {
  const k = e.target.closest('[data-k]')?.dataset.k,
    i = exI[k];
  if (!i) return;
  if (e.target.type === 'checkbox') {
    i.ok = e.target.checked;
    e.target.closest('.exi').classList.toggle('nao', !i.ok);
    exSoma();
  } else {
    const c = e.target.value;
    i.c = c;
    exI.forEach((x, j) => {
      if (j != k && !x.mudou && mesmo(x.n, i.n)) {
        x.c = c;
        const s = document.querySelector(`.exi[data-k="${j}"] select`);
        if (s) s.value = c;
      }
    });
    i.mudou = true;
  }
}); // mesma loja, mesma categoria
$('exa').onclick = () => $('exf').click();
$('exf').onchange = e => {
  const f = e.target.files[0];
  e.target.value = '';
  if (f && (/\.pdf$/i.test(f.name) || f.type === 'application/pdf')) abreArquivo(f);
  else extrato(f);
};
$('exc').onclick = () => {
  exFecha();
  $('exa').focus();
};
// Grava ou apaga vários itens de uma vez. Na conta, em lotes, para não fazer um pedido por item.
async function gravaVarios(k, L) {
  if (COLS && ses) {
    const dono = ses.id;
    for (let i = 0; i < L.length; i += 200) {
      const p = L.slice(i, i + 200);
      await nv(
        'POST',
        'registros?on_conflict=user_id,lista,id',
        p.map(([id, d]) => ({ lista: k, id, dados: d, atualizado_em: new Date().toISOString() })),
        'resolution=merge-duplicates,return=minimal',
      );
      if (ses?.id !== dono) throw Error('outra conta');
      p.forEach(([id, d]) => BRUTO[k].set(id, d));
    }
    enche(k, [...BRUTO[k]]);
    carteira();
    return;
  }
  if (COLS) {
    for (const [id, d] of L) await COLS[k].doc(id).set(d);
    return;
  }
  L.forEach(([id, d]) => (loc(k)[id] = d));
  save();
  doLocal();
  carteira();
}
async function apagaVarios(k, I) {
  if (COLS && ses) {
    const dono = ses.id;
    for (let i = 0; i < I.length; i += 100) {
      const p = I.slice(i, i + 100);
      await nv('DELETE', `registros?lista=eq.${k}&id=in.(${p.map(encodeURIComponent).join(',')})`);
      if (ses?.id !== dono) throw Error('outra conta');
      p.forEach(x => BRUTO[k].delete(x));
    }
    enche(k, [...BRUTO[k]]);
    carteira();
    return;
  }
  if (COLS) {
    for (const x of I) await COLS[k].doc(x).delete();
    return;
  }
  I.forEach(x => delete loc(k)[x]);
  save();
  doLocal();
  carteira();
}
$('exg').onclick = async () => {
  const S = exI.filter(i => i.ok);
  if (!S.length || !pronto) return;
  const novas = S.filter(i => !i.paga).map(i => [
      novoId(),
      { n: i.n, v: i.v, data: i.data, c: i.c, rep: 'n', cp: i.id, pg: [] },
    ]),
    velhas = new Map(),
    pagas = new Map();
  $('exe').textContent = '';
  for (const i of S.filter(i => i.paga)) {
    const { id: _, ...o } = STO.despesas.get(i.paga) || {};
    if (!o.v) continue;
    if (!velhas.has(i.paga)) velhas.set(i.paga, o);
    const a = pagas.get(i.paga) || o;
    pagas.set(i.paga, { ...a, pg: [...a.pg, i.data.slice(0, 7)].sort().slice(-300) });
  }
  $('exg').disabled = true;
  $('exg').textContent = 'Salvando…';
  const ids = novas.map(x => x[0]),
    volta = async () => {
      await apagaVarios('despesas', ids);
      if (velhas.size) await gravaVarios('despesas', [...velhas]);
    };
  try {
    await gravaVarios('despesas', [...novas, ...pagas]);
    const ms = S.map(i => i.data.slice(0, 7)),
      n = S.length;
    dM = ms.sort((a, b) => ms.filter(x => x === b).length - ms.filter(x => x === a).length || (a < b ? 1 : -1))[0];
    dCat = '';
    exFecha();
    despesas();
    cpDiz(
      `${n} ${n === 1 ? 'gasto entrou' : 'gastos entraram'} nas suas despesas, ${brl(soma(S, i => i.v))} no total.`,
    );
    $('cpv').scrollIntoView({ block: 'center' });
    avisa('Extrato importado.', async () => {
      await volta();
      cpDiz('');
    });
  } catch {
    try {
      await volta();
    } catch {}
    $('exe').textContent = 'Não consegui salvar tudo, então nada foi adicionado. Tente de novo.';
    exSoma();
  }
};
