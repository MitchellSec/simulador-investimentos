/* ---------- comprovante de pagamento (sem tela) ----------
   Recebe o texto de um comprovante e tira valor, data, para quem foi e o código da transação.
   "certo" só é verdadeiro quando valor e data foram achados sem dúvida: aí o app salva sozinho. Senão, a pessoa confere. */
const lerComprovante = (() => {
  const MES = { jan: 1, fev: 2, mar: 3, abr: 4, mai: 5, jun: 6, jul: 7, ago: 8, set: 9, out: 10, nov: 11, dez: 12 };
  const sem = t =>
    t
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
  const ISO = (a, m, d) => {
    a = +a < 100 ? 2000 + +a : +a;
    m = +m;
    d = +d;
    const x = new Date(Date.UTC(a, m - 1, d));
    return a >= 2015 && a < 2100 && x.getUTCMonth() === m - 1 && x.getUTCDate() === d
      ? x.toISOString().slice(0, 10)
      : null;
  };
  // "R$" costuma sair da foto como RS, R5 ou R§
  const DIN = /\bR\s?[$S5§]\s*(\d{1,3}(?:[. ]\d{3})+(?:,\s?\d{2})?|\d+(?:,\s?\d{2})?)(?![\d,])/gi;
  const valores = l =>
    [...l.matchAll(DIN)].map(x => +x[1].replace(/[. ]/g, '').replace(',', '.')).filter(v => v > 0 && v < 1e8);
  const FORA = /saldo|limite|tarifa|\btaxa|juros|multa|desconto|troco|cashback|encargo|abatimento|iof|economiz|rende/;
  const BOM = [
    /valor (total )?(pago|cobrado|debitado)|total pago|pagamento de r/,
    /valor (da|do|de) (transferencia|pix|pagamento|transacao|compra|operacao|envio)|valor (total|final)|voce (pagou|enviou|transferiu)|pix enviado|compra (aprovada|de r)/,
    /^valor\b|^total\b/,
  ];
  function valor(L) {
    const todos = [];
    L.forEach((l, i) =>
      valores(l).forEach(v =>
        todos.push({
          v,
          i,
          ruim:
            FORA.test(sem(l)) ||
            (i > 0 &&
              FORA.test(sem(L[i - 1])) &&
              !valores(L[i - 1]).length &&
              sem(l).replace(/[^a-z]/g, '').length < 4),
        }),
      ),
    );
    for (const r of BOM)
      for (let i = 0; i < L.length; i++)
        if (r.test(sem(L[i])) && !FORA.test(sem(L[i])))
          for (let k = i; k <= i + 2 && k < L.length; k++) {
            const x = todos.find(t => t.i === k && !t.ruim);
            if (x) return { v: x.v, certo: true };
          }
    const b = todos.filter(t => !t.ruim),
      u = [...new Set(b.map(t => t.v))];
    return u.length ? { v: u[0], certo: u.length === 1 } : null;
  }
  function datas(l) {
    const s = sem(l),
      r = [];
    for (const x of s.matchAll(/\b(\d{1,2})\s?[\/.-]\s?(\d{1,2})\s?[\/.-]\s?(\d{4}|\d{2})\b/g))
      r.push(ISO(x[3], x[2], x[1]));
    for (const x of s.matchAll(
      /\b(\d{1,2})\s*(?:de\s+|[\/.-]\s?)?(jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)[a-z]*\.?\s*(?:de\s+|[\/.,-]\s?)?(\d{4})\b/g,
    ))
      r.push(ISO(x[3], MES[x[2]], x[1]));
    for (const x of s.matchAll(/\b(20\d{2})-(\d{2})-(\d{2})\b/g)) r.push(ISO(x[1], x[2], x[3]));
    return r.filter(Boolean);
  }
  function data(L, hoje) {
    const T = [];
    L.forEach((l, i) =>
      datas(l).forEach(d => {
        const s = sem(l),
          a = i ? sem(L[i - 1]) : '',
          ctx = /[a-z]{4}/.test(
            s.replace(
              /janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro|feira|segunda|terca|quarta|quinta|sexta|sabado|domingo/g,
              '',
            ),
          )
            ? s
            : a + ' ' + s;
        T.push({
          d,
          p:
            (/pagamento|pago|transferencia|transacao|realizad|efetuad|operacao|debito|data da compra|data e hora/.test(
              ctx,
            )
              ? 2
              : 0) +
            (/\d{1,2}\s?[:h]\s?\d{2}/.test(s) ? 1 : 0) -
            (/vencimento|vence|emissao|nascimento|documento|validade|gerado|impress/.test(ctx) ? 5 : 0) -
            (d > hoje ? 4 : 0),
        });
      }),
    );
    T.sort((a, b) => b.p - a.p);
    const t = T[0];
    return t && t.p > -4 && t.d <= hoje ? { d: t.d, certo: true } : null;
  }
  const ROT =
    /^(nome|razao social|nome fantasia|nome do (recebedor|favorecido|beneficiario|destinatario|pagador)|cpf|cnpj|cpf\/cnpj|cpf ou cnpj|instituicao|banco|agencia|conta|tipo|chave|chave pix|valor|data|hora|horario|id|codigo|autenticacao|ispb|origem|destino|de|para|quem recebeu|quem pagou|dados d[oa].*|descricao|mensagem|sobre .*|informacoes.*|detalhes.*|comprovante.*)\s*:?$/;
  const LIXO =
    /^(cpf|cnpj|institui|banco\b|ag[eê]ncia|ag\b|conta|cc\b|chave|tipo|ispb|id\b|c[oó]digo|autentica|documento|valor|data|hor[aá]rio)|\d{3}[.\s]?\d{3}[.\s]?\d{3}|\*{2,}|•{2,}|\d{2}\/\d{2}\/\d{2,4}|R\$/i;
  const limpa = t =>
    t
      .replace(
        /^\s*(?:nome(?: do (?:recebedor|favorecido|benefici[aá]rio|destinat[aá]rio|pagador))?|raz[aã]o social|nome fantasia)\b\s*:?/i,
        '',
      )
      .replace(/\s*[-–|]?\s*(?:cpf|cnpj)\b.*$/i, '')
      .replace(/\s+\d{2}[.\s]?\d{3}[.\s]?\d{3}(?:[/\s]?\d{4})?.*$/, '')
      .replace(/^[^\p{L}\d]+|[^\p{L}\d.)]+$/gu, '')
      .replace(/\s+/g, ' ')
      .trim();
  function pessoa(L, rx) {
    for (let i = 0; i < L.length; i++) {
      const m = sem(L[i]).match(rx);
      if (!m || m.index !== 0) continue;
      const resto = limpa(L[i].slice(m[0].length).replace(/^\s*[:\-–]\s*/, ''));
      const ok = t => t.length >= 2 && /\p{L}{2}/u.test(t) && !ROT.test(sem(t)) && !LIXO.test(t);
      if (ok(resto)) return resto;
      if (resto && !ROT.test(sem(resto)) && !/^\s*$/.test(resto) && m[0].length < 4) continue;
      for (let k = i + 1; k <= i + 4 && k < L.length; k++) {
        const t = limpa(L[k]);
        if (ok(t)) return t;
        if (t && !ROT.test(sem(L[k])) && !LIXO.test(L[k]) && !ROT.test(sem(t))) break;
      }
    }
    return '';
  }
  const PARA = [
    /^(quem recebeu|dados d[oe] (?:quem recebeu|recebedor|favorecido|beneficiario|destinatario|destino)|nome do (?:recebedor|favorecido|beneficiario|destinatario)|recebedor|favorecido|beneficiario(?: final| original)?|destinatario|estabelecimento|conta de destino|destino|pago (?:a|para)|loja|empresa|convenio)\b(?! da)/,
    /^para\b(?! (?:o|a|os|as|mais|saber|voce|acessar|conferir|consultar|baixar|duvidas)\b)/,
  ];
  const DE = [
    /^(quem pagou|dados d[oe] (?:quem pagou|pagador|origem)|nome do pagador|pagador|conta de origem|origem)\b/,
    /^de\b(?=\s*(?::|$|[A-Za-z]))/,
  ];
  const nome = t => {
    t = t.slice(0, 60).trim();
    if (t === t.toUpperCase())
      t = t
        .toLowerCase()
        .replace(/(^|[\s.\-/(])(\p{L})/gu, (_, a, b) => a + b.toUpperCase())
        .replace(/ (D[aeo]s?|E) /g, x => x.toLowerCase())
        .replace(/\b(Ltda|Me|Sa|S\/a|Eireli)\b\.?$/i, x => x.toUpperCase());
    return t.slice(0, 40).trim();
  };
  return (texto, hoje) => {
    const L = String(texto || '')
        .replace(/\u00a0/g, ' ')
        .replace(/\r/g, '')
        .split('\n')
        .map(x => x.replace(/\s+/g, ' ').trim())
        .filter(Boolean)
        .slice(0, 400),
      S = sem(L.join('\n')),
      v = valor(L),
      d = data(L, hoje);
    let para = '';
    for (const r of PARA) para ||= pessoa(L, r);
    let de = '';
    for (const r of DE) de ||= pessoa(L, r);
    // aviso de compra no cartão: "Compra de R$ 35,90 APROVADA em IFOOD"
    if (!para) {
      const x = L.join(' ').match(
        /(?:compra|pagamento|pix|transfer[eê]ncia|pagou|enviou|transferiu).{0,60}?R\$\s*[\d.,]+\d.{0,40}?\b(?:em|no|na|para|a)\s+([\p{L}\d][\p{L}\d .*&'\/-]{1,38})/iu,
      );
      if (x) para = limpa(x[1].split(/\s+(?:foi|em|no dia|às|as|dia|com|para o cart|cart[aã]o|\.)\s*/i)[0]);
    }
    const recebido =
      /pix recebido|transferencia recebida|voce recebeu|recebeu (um|uma) (pix|transferencia)|pagamento recebido|deposito recebido/.test(
        S,
      ) && !/pix enviado|voce (enviou|pagou|transferiu)|transferencia enviada/.test(S);
    const id = (L.join('\n').match(/\b[ED]\d{8}\s?\d{12}\s?[A-Za-z0-9]{11}\b/) || [''])[0].replace(/\s/g, '');
    const agendado = /agendad|agendamento/.test(S) && !/pagamento (realizado|efetuado)|pix enviado/.test(S),
      falhou = /nao (foi )?(realizad|efetuad|concluid|aprovad)|recusad|cancelad|estornad|devolvid/.test(S);
    const proprio = !!para && !!de && sem(para) === sem(de);
    return {
      v: v?.v || 0,
      data: d?.d || '',
      n: nome(para),
      de: nome(de),
      id,
      recebido,
      agendado,
      falhou,
      proprio,
      certo: !!(v?.certo && d?.certo && para) && !recebido && !agendado && !falhou && !proprio,
    };
  };
})();
