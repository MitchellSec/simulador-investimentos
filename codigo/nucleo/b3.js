/* ---------- planilhas da Área do Investidor da B3 (sem tela) ----------
   O .xlsx é um zip com XML. Abrimos só o necessário, no próprio aparelho. */
const lerXlsx = async buf => {
  const u = new Uint8Array(buf),
    d = new DataView(u.buffer, u.byteOffset, u.byteLength),
    T = new TextDecoder();
  let f = u.length - 22;
  while (f >= 0 && f > u.length - 66000 && d.getUint32(f, true) !== 0x06054b50) f--;
  if (f < 0 || d.getUint32(f, true) !== 0x06054b50) return null;
  const E = {};
  let p = d.getUint32(f + 16, true),
    total = 0;
  for (let i = d.getUint16(f + 10, true); i > 0; i--) {
    if (d.getUint32(p, true) !== 0x02014b50) return null;
    const n = d.getUint16(p + 28, true);
    E[T.decode(u.subarray(p + 46, p + 46 + n))] = {
      m: d.getUint16(p + 10, true),
      c: d.getUint32(p + 20, true),
      t: d.getUint32(p + 24, true),
      o: d.getUint32(p + 42, true),
    };
    p += 46 + n + d.getUint16(p + 30, true) + d.getUint16(p + 32, true);
  }
  const abre = async k => {
    const e = E[k];
    if (!e) return '';
    total += e.t;
    if (total > 4e7) throw Error('planilha grande demais');
    const i = e.o + 30 + d.getUint16(e.o + 26, true) + d.getUint16(e.o + 28, true),
      b = u.subarray(i, i + e.c);
    if (!e.m) return T.decode(b);
    // corta se o conteúdo aberto passar do que o arquivo declara
    const r = new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(),
      L = [];
    let n = 0;
    for (;;) {
      const { done, value } = await r.read();
      if (done) break;
      n += value.length;
      if (n > 4e7) throw Error('planilha grande demais');
      L.push(value);
    }
    return new Blob(L).text();
  };
  const txt = s =>
      s.replace(
        /&(amp|lt|gt|quot|apos|#x?[\da-f]+);/gi,
        (m, e) =>
          ({ amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" })[e.toLowerCase()] ??
          String.fromCodePoint(
            Math.min(0x10ffff, e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : +e.slice(1) || 32),
          ),
      ),
    junta = s => txt([...s.matchAll(/<(?:\w+:)?t(?:\s[^>]*)?>([^<]*)<\/(?:\w+:)?t>/g)].map(x => x[1]).join(''));
  const S = [...(await abre('xl/sharedStrings.xml')).matchAll(/<(?:\w+:)?si>([\s\S]*?)<\/(?:\w+:)?si>/g)].map(x =>
      junta(x[1]),
    ),
    R = [];
  for (const k of Object.keys(E)
    .filter(k => /^xl\/worksheets\/[^/]+\.xml$/.test(k))
    .sort())
    for (const l of (await abre(k)).matchAll(/<(?:\w+:)?row\b[^>]*>([\s\S]*?)<\/(?:\w+:)?row>/g)) {
      const L = [];
      for (const c of l[1].matchAll(/<(?:\w+:)?c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/(?:\w+:)?c>)/g)) {
        const a = c[1],
          ref = a.match(/\br="([A-Z]+)/)?.[1],
          t = a.match(/\bt="(\w+)"/)?.[1],
          v = c[2]?.match(/<(?:\w+:)?v>([^<]*)</)?.[1],
          i = ref ? [...ref].reduce((n, x) => n * 26 + x.charCodeAt(0) - 64, 0) - 1 : L.length;
        if (i < 200)
          L[i] =
            t === 's'
              ? (S[+v] ?? '')
              : t === 'inlineStr'
                ? junta(c[2] || '')
                : t === 'str'
                  ? txt(v || '')
                  : v == null
                    ? ''
                    : +v;
      }
      R.push(Array.from(L, x => x ?? ''));
    }
  return R;
};
// Entende as duas planilhas: Negociação (compras e vendas) e Movimentação (liquidações e rendimentos)
const lerB3 = (() => {
  const sem = t =>
      String(t)
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .trim(),
    OUTROS =
      /^(TAEE|SANB|KLBN|ENGI|ALUP|BPAC|SAPR|SULA|TIET|IGTI|BRBI|AXIA|BOVA|IVVB|SMAL|SMAC|HASH|DIVO|XINA|GOLD|NASD|ECOO|PIBB|FIND|MATB|BRAX|BOVV|SPXI|NDIV|IMAB|IRFM|FIXA|ACWI|WRLD|USTK|TECK|BITH|ETHE|QBTC|LFTS|AUPO|B5P2|DEBB)11$/;
  const num = x => {
    if (typeof x === 'number') return x;
    const t = String(x).replace(/[^\d.,-]/g, '');
    if (!/\d/.test(t)) return null;
    return +(t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : t);
  };
  const data = x => {
    if (typeof x === 'number')
      return x > 36526 && x < 73050 ? new Date(Math.round((x - 25569) * 864e5)).toISOString().slice(0, 10) : null;
    const m = String(x).match(/^(\d{2})\/(\d{2})\/(\d{4})/) || null;
    return m ? `${m[3]}-${m[2]}-${m[1]}` : /^\d{4}-\d{2}-\d{2}/.test(x) ? String(x).slice(0, 10) : null;
  };
  // só fundos imobiliários entram: o nome confirma quando a planilha traz; sem nome, ações e ETFs conhecidos ficam de fora
  const classe = (t, nome) => {
    const n = sem(nome);
    if (/^[A-Z]{4}1[2-5]$/.test(t)) return 'Direito ou recibo de cota nova';
    if (!/^[A-Z]{4}11$/.test(t)) return 'Ação, ETF ou outro: ainda não acompanhamos';
    if (
      (n &&
        !/imobili|\bfii\b|f\.?i\.?i|fiagro|agroindustr/.test(n) &&
        /\b(etf|indice|ishares|s\.?a\.?|unit|unt|banco|energia)\b/.test(n)) ||
      OUTROS.test(t)
    )
      return 'Ação, ETF ou outro: ainda não acompanhamos';
    return '';
  };
  return linhas => {
    let h = -1,
      c;
    const acha = (H, r) => H.findIndex(x => r.test(x));
    for (let i = 0; i < Math.min(linhas.length, 20) && h < 0; i++) {
      const H = linhas[i].map(sem);
      if (acha(H, /^codigo de negociacao/) >= 0 && acha(H, /^data do negocio/) >= 0) {
        h = i;
        c = {
          neg: true,
          d: acha(H, /^data do negocio/),
          tp: acha(H, /^tipo de movimentacao/),
          t: acha(H, /^codigo de negociacao/),
          q: acha(H, /^quantidade/),
          p: acha(H, /^preco/),
          v: acha(H, /^valor/),
        };
      } else if (acha(H, /^entrada\/saida/) >= 0 && acha(H, /^produto/) >= 0) {
        h = i;
        c = {
          es: acha(H, /^entrada\/saida/),
          d: acha(H, /^data/),
          mv: acha(H, /^movimentacao/),
          t: acha(H, /^produto/),
          q: acha(H, /^quantidade/),
          p: acha(H, /^preco/),
          v: acha(H, /^valor/),
        };
      }
    }
    if (h < 0) return null;
    const ops = [],
      div = [];
    let outros = 0;
    for (const l of linhas.slice(h + 1)) {
      const d = data(l[c.d] ?? ''),
        bruto = String(l[c.t] ?? '').trim();
      if (!d || !bruto) continue;
      const [cod, ...n] = bruto.split(/\s+-\s+/),
        t = cod.toUpperCase().replace(/^([A-Z]{4}\d{1,2})F$/, '$1'),
        q = num(l[c.q] ?? ''),
        p = num(l[c.p] ?? ''),
        v = num(l[c.v] ?? ''),
        fora = classe(t, n.join(' - '));
      if (!/^[A-Z]{4}\d{1,2}$/.test(t)) {
        outros++;
        continue;
      }
      if (c.neg) {
        if (q > 0 && p > 0) ops.push({ t, tp: /^venda/.test(sem(l[c.tp])) ? 'V' : 'C', q, v: p, data: d, fora });
      } else {
        const m = sem(l[c.mv]),
          e = /^credito/.test(sem(l[c.es]));
        if (/^transferencia - liquidacao/.test(m)) {
          if (q > 0 && p > 0) ops.push({ t, tp: e ? 'C' : 'V', q, v: p, data: d, liq: true, fora });
        } else if (/^rendimento$/.test(m)) {
          if (e && v > 0) div.push({ t, v, data: d, fora });
        } else outros++;
      }
    }
    return { ops, div, outros };
  };
})();
