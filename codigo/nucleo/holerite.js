/* ---------- holerite (sem tela) ----------
   Recebe o texto de um holerite e tira o mês, o tipo, quanto foi recebido, descontado e o líquido. Nome, CPF, matrícula
   e empresa são ignorados. "certo" só é verdadeiro quando recebido - descontos = líquido. Devolve null se não for holerite. */
const lerHolerite = (() => {
  const MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'],
    sem = t =>
      t
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, ''),
    DIN = /(?<![\d.,/])(\d{1,3}(?:\.\d{3})+|\d+),\s?(\d{2})(?!\d)/g,
    valores = s => [...s.matchAll(DIN)].map(x => ({ v: +(x[1].replace(/\./g, '') + '.' + x[2]), i: x.index })),
    ROT = {
      b: /total\s+(?:d[eo]s?\s+)?(?:vencimentos?|venctos?|proventos?|rendimentos|ganhos|creditos|bruto)|(?:salario|valor)\s+bruto|^(?:vencimentos|proventos|ganhos)\s*:?/g,
      d: /total\s+(?:d[eo]s?\s+)?descontos?|^descontos\s*:?/g,
      l: /(?:(?:valor|salario|total|vlr\.?)\s+)?liquido(?:\s+(?:a receber|recebido|do mes))?/g,
    };
  function totais(L) {
    const C = { b: [], d: [], l: [] };
    const marcas = s =>
      Object.entries(ROT)
        .flatMap(([k, r]) => [...s.matchAll(r)].map(x => ({ k, i: x.index, f: x.index + x[0].length, so: x[0].trim().length >= s.trim().length })))
        .sort((x, y) => x.i - y.i);
    L.forEach((s, n) => {
      const M = marcas(s);
      if (!M.length) return;
      const V = valores(s);
      if (V.length) {
        M.forEach((m, j) => {
          const v = V.find(x => x.i >= m.f && (!M[j + 1] || x.i < M[j + 1].i));
          if (v) C[m.k].push(v.v);
        });
        return;
      }
      // rótulos em uma linha e valores na de baixo. "Descontos" sozinho no meio de um título de tabela não conta
      if (M.some(m => /^(venc|prov|ganh|desc)/.test(s.slice(m.i)) && !m.so)) return;
      for (let q = n + 1; q <= n + 2 && q < L.length; q++) {
        const W = valores(L[q]);
        if (marcas(L[q]).length) break;
        if (!W.length) continue;
        if (M.length === 1) C[M[0].k].push(W[0].v);
        else if (W.length === M.length) M.forEach((m, j) => C[m.k].push(W[j].v));
        break;
      }
    });
    return C;
  }
  function mes(L) {
    const acha = s => {
      if (/admiss|nascim/.test(s)) return '';
      const a = s.match(/\b(jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)[a-z]*\.?\s*(?:de\s+|\/|-)?\s*(20\d\d)\b/);
      if (a) return `${a[2]}-${String(MES.indexOf(a[1]) + 1).padStart(2, '0')}`;
      const b = s.match(/(?<![\d/.-])(0?[1-9]|1[0-2])\s?\/\s?(20\d\d)\b/);
      return b ? `${b[2]}-${b[1].padStart(2, '0')}` : '';
    };
    const pista = /competencia|referencia|\bref\b|mes|periodo|folha|holerite|demonstrativo|recibo|calculo/;
    for (let i = 0; i < L.length; i++)
      if (pista.test(L[i])) {
        const m = acha(L[i]) || acha(L[i + 1] || '');
        if (m) return m;
      }
    return L.map(acha).find(Boolean) || '';
  }
  const TIPOS_H = [
    ['13', /13[ºo°.]?\s*(?:sal|integral|adiant|parcela)|decimo terceiro/],
    ['fer', /(?:recibo|aviso|calculo|folha|demonstrativo|pagamento)[^\d]{0,24}ferias/],
    ['adi', /(?:folha|calculo|tipo|recibo|demonstrativo|holerite)[^\d]{0,24}adiantamento/],
    ['plr', /participacao nos (?:lucros|resultados)|\bplr\b/],
    ['res', /rescis/],
  ];
  return texto => {
    const L = String(texto)
      .split(/\n+/)
      .map(s => sem(s).replace(/\s+/g, ' ').trim())
      .filter(Boolean);
    const tudo = L.join('\n'),
      nome = /holerite|contra-?\s?cheque|demonstrativo (?:mensal|de pagamento)|recibo (?:de pagamento (?:de )?salario|de salario)|folha mensal/.test(tudo),
      sinais = [/vencimentos|proventos/, /descontos/, /liquido/, /\binss\b/, /\bfgts\b/, /salario base|sal\. base/].filter(r => r.test(tudo)).length;
    if (!(nome ? sinais >= 2 : sinais >= 4)) return null;
    const C = totais(L);
    let r = null;
    for (const b of C.b) for (const d of C.d) for (const l of C.l) if (!r && Math.abs(b - d - l) < 0.02) r = { bruto: b, desc: d, liq: l, certo: true };
    if (!r) {
      let [b, d, l] = [C.b[0], C.d[0], C.l[0]];
      const c = v => Math.round(v * 100) / 100;
      if (l == null && b != null && d != null && b > d) l = c(b - d);
      else if (d == null && b != null && l != null && b >= l) d = c(b - l);
      else if (b == null && d != null && l != null) b = c(l + d);
      r = { bruto: b ?? null, desc: d ?? null, liq: l ?? null, certo: false };
    }
    // o título diz o tipo do pagamento; as linhas da tabela têm valores e não contam
    const titulo = L.filter(s => !valores(s).length),
      tipo = TIPOS_H.find(([, x]) => titulo.some(s => x.test(s)))?.[0] || 'men';
    // principais descontos: a linha tem o nome e termina com o valor. "Base INSS" é só informativa
    const itens = [];
    for (const [n, x] of [
      ['INSS', /\binss\b/],
      ['Imposto de Renda', /\birrf?\b|imposto de renda/],
      ['Vale-transporte', /vale.?transp|\bv\.? ?t\.?\b|vale transporte/],
    ]) {
      const s = L.find(q => x.test(q) && !/base|sal\. ?contr|faixa|teto|aliquota|\bbc\b|calc/.test(q) && valores(q).length),
        v = s && valores(s).at(-1).v;
      if (v > 0 && (r.desc == null || v <= r.desc + 0.005)) itens.push({ n, v });
    }
    return { ...r, mes: mes(L), tipo, itens };
  };
})();
