/* ---------- extrato do banco (sem tela) ----------
   Lê OFX e CSV e devolve os gastos: {id, data, v, n, desc, fora}. "fora" diz por que o item não entra sozinho.
   Saída de dinheiro é negativa na conta. Na fatura do cartão em CSV, a compra costuma vir positiva. */
const lerExtrato = (() => {
  const sem = t =>
    t
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
  // código curto e estável do lançamento, para o mesmo arquivo não entrar duas vezes
  const codigo = t => {
    let a = 0xdeadbeef,
      b = 0x41c6ce57;
    for (const c of t) {
      const x = c.codePointAt(0);
      a = Math.imul(a ^ x, 2654435761);
      b = Math.imul(b ^ x, 1597334677);
    }
    a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
    b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
    return 'x' + (a >>> 0).toString(16).padStart(8, '0') + (b >>> 0).toString(16).padStart(8, '0');
  };
  const valido = (a, m, d) => {
    const x = new Date(Date.UTC(+a, m - 1, +d));
    return +a >= 2015 && +a < 2100 && x.getUTCMonth() === m - 1 && x.getUTCDate() === +d
      ? x.toISOString().slice(0, 10)
      : null;
  };
  const data = t => {
    t = String(t || '').trim();
    let x;
    if ((x = t.match(/^(\d{4})-?(\d{2})-?(\d{2})(?!\d{1,3}$)/))) return valido(x[1], x[2], x[3]);
    if ((x = t.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4}|\d{2})\b/)))
      return valido(x[3].length === 2 ? '20' + x[3] : x[3], x[2], x[1]);
    return null;
  };
  // aceita 1.234,56 · 1,234.56 · 1234.56 · R$ -10,00 · 10,00- · (10,00) · 10,00 D
  function numero(t) {
    t = String(t ?? '')
      .replace(/[\s\u00a0]/g, '')
      .replace(/R\$/i, '')
      .replace(/[−–]/g, '-');
    if (!/\d/.test(t)) return null;
    const neg = /^-|-$|^\(.*\)$|D$/i.test(t);
    t = t.replace(/[^\d.,]/g, '');
    const v = t.lastIndexOf(','),
      p = t.lastIndexOf('.');
    if (v >= 0 && p >= 0) t = v > p ? t.replace(/\./g, '').replace(',', '.') : t.replace(/,/g, '');
    else if (v >= 0)
      t =
        /,\d{3}$/.test(t) && !/,\d{1,2}$/.test(t) && t.split(',').length > 2
          ? t.replace(/,/g, '')
          : t.replace(',', '.');
    else if (t.split('.').length > 2) t = t.replace(/\./g, '');
    const n = +t;
    return Number.isFinite(n) ? (neg ? -n : n) : null;
  }
  const html = t =>
    t.replace(
      /&(amp|lt|gt|quot|apos|nbsp|#\d+);/g,
      (m, e) =>
        ({ amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' })[e] ??
        String.fromCodePoint(Math.min(+e.slice(1) || 32, 0x10ffff)),
    );
  function ofx(t) {
    const campo = (b, k) => html((b.match(new RegExp('<' + k + '>([^<\\r\\n]*)', 'i')) || [])[1] || '').trim();
    return {
      cartao: /<CREDITCARDMSGSRSV1>|<CCSTMTRS>/i.test(t),
      l: t
        .split(/<STMTTRN>/i)
        .slice(1)
        .map(b => {
          b = b.split(/<\/STMTTRN>|<\/BANKTRANLIST>/i)[0];
          const n = campo(b, 'NAME'),
            m = campo(b, 'MEMO');
          return {
            data: data(campo(b, 'DTPOSTED')),
            v: numero(campo(b, 'TRNAMT')),
            id: campo(b, 'FITID'),
            desc: n && m && !sem(m).includes(sem(n)) ? n + ' - ' + m : m || n,
          };
        }),
    };
  }
  function linhas(t, s) {
    const L = [];
    let l = [],
      c = '',
      q = false;
    for (let i = 0; i < t.length; i++) {
      const x = t[i];
      if (q) {
        if (x === '"') {
          if (t[i + 1] === '"') {
            c += '"';
            i++;
          } else q = false;
        } else c += x;
      } else if (x === '"' && !c.trim()) {
        q = true;
        c = '';
      } else if (x === s) {
        l.push(c.trim());
        c = '';
      } else if (x === '\n') {
        l.push(c.trim());
        L.push(l);
        l = [];
        c = '';
      } else if (x !== '\r') c += x;
    }
    l.push(c.trim());
    L.push(l);
    return L.filter(l => l.some(Boolean));
  }
  const COL = {
    data: /^(data|date|dt)\b(?!.*(balancete|contab|vencimento))|^data (do |da )?(lancamento|mov|compra|transacao)/,
    valor: /^(valor|amount|montante|quantia)\b(?!.*(us|dolar|cotacao))/,
    desc: /^(descricao|title|historico|lancamento|estabelecimento|detalhes?|memo|description|transacao)\b/,
    id: /^(identificador|id|documento|n(umero|ro|º|o)?\.? ?(do )?doc)/,
    deb: /^(debito|saida|valor debito)/,
    cre: /^(credito|entrada|valor credito)/,
    tipo: /^(tipo|d\/c|natureza)/,
  };
  function csv(t) {
    let m = null;
    for (const s of [';', ',', '\t']) {
      const L = linhas(t, s);
      for (let i = 0; i < Math.min(L.length, 30); i++) {
        const h = L[i].map(sem),
          acha = k => h.findIndex(x => COL[k].test(x)),
          c = Object.fromEntries(Object.keys(COL).map(k => [k, acha(k)]));
        if (c.data >= 0 && (c.valor >= 0 || c.deb >= 0) && (!m || h.length > m.h.length)) {
          m = { L: L.slice(i + 1), h, c };
          break;
        }
      }
    }
    if (!m) return null;
    const { c, h } = m,
      D = h.map((x, i) => (COL.desc.test(x) && i !== c.data ? i : -1)).filter(i => i >= 0),
      r = [];
    for (const x of m.L) {
      const d = data(x[c.data]);
      if (!d) continue;
      let v = c.valor >= 0 ? numero(x[c.valor]) : null;
      if (v == null && c.deb >= 0) {
        const a = numero(x[c.deb]),
          b = c.cre >= 0 ? numero(x[c.cre]) : null;
        v = a ? -Math.abs(a) : b ? Math.abs(b) : null;
      }
      if (v > 0 && c.tipo >= 0 && /^(d|debito|saida)\b/.test(sem(x[c.tipo] || ''))) v = -v;
      r.push({
        data: d,
        v,
        id: c.id >= 0 ? x[c.id] || '' : '',
        desc: [...new Set(D.map(i => x[i]).filter(Boolean))].join(' - '),
      });
    }
    return { cartao: (h.includes('title') && h.includes('amount')) || /fatura/.test(sem(t.slice(0, 400))), l: r };
  }
  /* Extrato da conta do Nubank em PDF, já como texto. Cada dia traz "Total de entradas" e "Total de saídas":
     serve para saber o sinal dos valores e para conferir se nada ficou de fora. */
  const MESES = 'jan fev mar abr mai jun jul ago set out nov dez'.split(' ');
  const VALOR = '(\\d{1,3}(?:\\.\\d{3})*,\\d{2})';
  const RODAPE =
    /^(tem alguma duvida|extrato gerado|metropolitanas|capitais e|ouvidoria|atendimento|caso a solucao|valores em r|saldo |rendimento liquido|movimentac|cpf\b|pagina|\d+ de \d+$|0800|4020|nubank\.com|o saldo liquido|nao nos responsab|asseguramos|nu financeira|nu pagamentos s|cnpj:|agencia \d+ conta \d)/;
  const COMECO =
    /^(transferencia|compra|pagamento|aplicacao|resgate|estorno|deposito|debito|credito|recarga|saque|pix|boleto|reembolso|tarifa|iof|rendimento|valor)\b/;
  function pdf(t) {
    const L = t.split('\n').map(x => x.replace(/\s+/g, ' ').trim());
    const total = new RegExp(`^(?:(\\d{1,2}) ([a-z]{3})[a-z]*\\.? (\\d{4}) ?)?(?:total de (entradas|saidas) ?[+-]? ?${VALOR})?$`),
      item = new RegExp(`^(.*?) ?[+-]? ?${VALOR}$`);
    const l = [];
    let dia = null,
      sinal = 0,
      atual = null,
      esperado = 0,
      lido = 0;
    const poe = (desc, v) => {
      atual = { data: dia, v: sinal * v, id: '', desc };
      l.push(atual);
      if (sinal < 0) lido += v;
    };
    let solta = ''; // descrição que começou em uma linha sem valor
    for (const x of L) {
      const s = sem(x).replace(/[−–]/g, '-');
      let m = s && s.match(total);
      if (m) {
        if (m[1]) {
          dia = valido(m[3], MESES.indexOf(m[2]) + 1, m[1].padStart(2, '0'));
          sinal = 0;
        }
        if (m[4] && dia) {
          sinal = m[4] === 'saidas' ? -1 : 1;
          if (sinal < 0) esperado += numero(m[5]);
        }
        atual = null;
        solta = '';
        continue;
      }
      if (!dia || !sinal || !s) continue;
      if (RODAPE.test(s)) continue;
      m = x.match(item);
      if (m && (m[1] || solta)) {
        poe([solta, m[1]].filter(Boolean).join(' '), numero(m[2]));
        solta = '';
      } else if (!m) {
        if (COMECO.test(s) || solta) solta = (solta + ' ' + x).trim();
        else if (atual && atual.desc.length < 200) atual.desc += ' ' + x;
      }
    }
    for (const i of l) i.desc = i.desc.replace(OPER_PDF, '$1 - ');
    return l.length ? { cartao: false, l, falta: Math.round((esperado - lido) * 100) / 100 } : null;
  }
  const OPER_PDF =
    /^(transfer[êe]ncia (?:enviada|recebida)(?: pelo pix)?|compra no (?:d[ée]bito|cr[ée]dito)(?: via nupay)?|pagamento de boleto(?: efetuado)?|d[ée]bito em conta|reembolso recebido pelo pix)\s+(?=[^\s-])/i;
  // tira o tipo da operação, documentos e dados da conta: sobra para quem foi
  const OPER =
    /^(transferencia (enviada|realizada)( pelo pix)?|pix (enviado|enviada|efetuado|realizado|transf(erencia)?|qr ?code|- enviado)|envio (de )?pix|pagamento (de boleto )?(efetuado|realizado)|pagamento( de (boleto|conta|titulo)| com qr ?code| pix)?|compra (no |com |de )?(cartao( de)? )?(debito|credito|cartao)?( via nupay)?|debito automatico|transferencia|ted enviada|ted|doc|boleto( pago)?|pix|compra)( em conta)?$/;
  function nome(t) {
    const p = t
        .replace(/\s+/g, ' ')
        .split(/\s+[-–|]\s+|\s*:\s+/)
        .map(x => x.trim())
        .filter(Boolean),
      bom = x =>
        /\p{L}{2}/u.test(x) &&
        !OPER.test(sem(x)) &&
        !/^(cpf|cnpj|agencia|conta|ag\.?|cc)\b/.test(sem(x)) &&
        !/\d{3}\.\d{3}/.test(x);
    let n = p.find(bom) || p[0] || '';
    n =
      n
        .replace(
          /^(pix (enviado|transf|qr ?code|qrs)|compra (no |com )?(cart[aã]o|d[eé]bito|cr[eé]dito)( d[eé]bito)?|pag(amento|to)?( de)? (boleto|t[ií]tulo)|deb(ito)? autom[aá]tico|int )\s*/i,
          '',
        )
        .replace(/^(pag|mp|mercadopago|pagseguro|ec|ifd|pg|sumup|stone|ton)\s?\*\s?/i, '')
        .replace(/\s+\d{2}\/\d{2}(\/\d{2,4})?( \d{2}:\d{2})?.*$/, '')
        .replace(/\s+\(?\d{4,}\)?.*$/, '')
        .replace(/\s{2,}.*$/, '')
        .trim() || n;
    if (n === n.toUpperCase())
      n = n
        .toLowerCase()
        .replace(/(^|[\s.\-/(*])(\p{L})/gu, (_, a, b) => a + b.toUpperCase())
        .replace(/ (D[aeo]s?|E) /g, x => x.toLowerCase());
    return n.slice(0, 40).trim();
  }
  const MOT = [
    [
      /pagamento (da |de )?fatura|pagto fatura|fatura (do )?cartao|pagamento recebido|pag\w* cartao (de )?credito/,
      'Pagamento de fatura',
    ],
    [
      /aplicacao|\brdb\b|\bcdb\b|\blc[ia]\b|resgate|caixinha|dinheiro (guardado|reservado)|poupanca|tesouro direto|investimento|corretora/,
      'Dinheiro guardado',
    ],
    [/estorno|devolucao|devolvid|reembolso|cancelad/, 'Estorno ou cancelamento'],
  ];
  const ePdf = t => /total de sa[ií]das/i.test(t) && /\b\d{1,2} (jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)[a-z]*\.? \d{4}\b/i.test(t) && /movimenta[çc][õo]es/i.test(t);
  const le = (texto, dono = '') => {
    texto = String(texto || '').replace(/^\ufeff/, '');
    const x = /<OFX>|OFXHEADER|<STMTTRN>/i.test(texto.slice(0, 4000)) ? ofx(texto) : ePdf(texto) ? pdf(texto) : csv(texto);
    if (!x) return null;
    const l = x.l.filter(i => i.data && i.v),
      pos = l.filter(i => i.v > 0).length,
      inverte = x.cartao && pos > l.length / 2,
      visto = {},
      eu = sem(dono)
        .split(/\s+/)
        .filter(p => p.length > 2);
    const itens = l
      .map(i => ({ ...i, v: Math.round((inverte ? -i.v : i.v) * 100) / 100 }))
      .map(i => {
        const base = [i.id || sem(i.desc), i.data, i.v].join('|'),
          k = (visto[base] = (visto[base] || 0) + 1);
        return { ...i, cod: codigo(base + (k > 1 ? '|' + k : '')) };
      });
    const saiu = itens.filter(i => i.v < 0),
      entrou = itens.length - saiu.length;
    return {
      cartao: x.cartao,
      entrou,
      falta: x.falta || 0,
      itens: saiu
        .map(i => {
          const s = sem(i.desc),
            n = nome(i.desc) || 'Sem nome',
            q = sem(n).split(/\s+/);
          let fora = MOT.find(([r]) => r.test(s))?.[1] || '';
          if (!fora && eu.length > 1 && q.includes(eu[0]) && q.includes(eu.at(-1)))
            fora = 'Transferência para você mesmo';
          return { id: i.cod, data: i.data, v: Math.abs(i.v), n, desc: i.desc.slice(0, 120), fora };
        })
        .sort((a, b) => (a.data < b.data ? 1 : a.data > b.data ? -1 : 0)),
    };
  };
  le.ePdf = ePdf;
  return le;
})();
