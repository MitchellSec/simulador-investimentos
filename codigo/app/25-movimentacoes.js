// Extrato da carteira, resumo do ano, imposto e rendimentos

const btn = (a, i, t) =>
  `<button type="button"${t === 'Excluir' ? ' class="exc"' : ''} data-${a}="${esc(i)}">${t}</button>`;
const opc = (b, q) =>
  b
    ? `<details class="op"><summary aria-label="Opções de ${q}"><svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg></summary><div class="opm">${b}</div></details>`
    : '';
const linhaMov = o =>
  `<div class="li"><b>${esc(o.t)}</b><b class="${o.c || ''}">${o.v}</b><span>${o.data ? dia2(o.data) : 'Sem data'}, <span style="display:inline-block">${o.d}</span></span>${opc(o.b, esc(o.t))}</div>`;
// Perfil > Histórico: tudo que foi registrado nos investimentos, separado por mês, do mais novo para o mais antigo
const HIST_PAG = 20;
let histN = HIST_PAG;
const histResumo = () => {
  const l = pronto ? movs('tudo', btn) : [],
    d = l.find(x => x.data)?.data;
  return l.length
    ? `${l.length} ${l.length > 1 ? 'lançamentos' : 'lançamento'}${d ? `, o último em ${dia2(d)}` : ''}`
    : 'Depósitos, compras, vendas e dividendos';
};
function histTela() {
  const l = pronto ? movs('tudo', btn) : [],
    mesDeX = x => (x.data ? x.data.slice(0, 7) : '');
  $('hpl').innerHTML = !pronto
    ? '<p class="vz">Carregando seus registros…</p>'
    : l.length
      ? l
          .slice(0, histN)
          .map((x, i) => {
            const m = mesDeX(x),
              novo = !i || m !== mesDeX(l[i - 1]);
            return (novo ? `<h2>${m ? nomeMes(m, true) : 'Sem data'}</h2>` : '') + linhaMov(x);
          })
          .join('')
      : '<p class="vz">Nada registrado ainda. Depósitos, compras, vendas e dividendos aparecem aqui.</p>';
  $('hpm').hidden = l.length <= histN;
}
const movs = (f, bt) =>
  [
    ...(f === 'tudo' || f === 'fundos'
      ? ops().map(o => ({
          data: o.data,
          t: `${o.tp === 'V' ? 'Venda' : 'Compra'} ${o.t}`,
          v: brl(o.q * o.v),
          d: `${cotas(o.q)} a ${brl(o.v)}`,
          b: bt('eh', o.id, 'Editar') + bt('dh', o.id, 'Excluir'),
        }))
      : []),
    ...(f === 'tudo' || f === 'rend'
      ? [...STO.proventos.values()].map(p => ({
          data: p.data,
          t: `Dividendo ${p.t}`,
          v: '+ ' + brl(p.v),
          c: 'up',
          d: 'Caiu na conta',
          b: bt('de', p.id, 'Editar') + bt('dv', p.id, 'Excluir'),
        }))
      : []),
    ...(f === 'tudo' || NOMES[f]
      ? [...STO.guardado.values()]
          .filter(g => f === 'tudo' || g.tp === f)
          .flatMap(g =>
            g.tp === 'a'
              ? [
                  {
                    data: g.data,
                    t: `Ações ${g.n}`,
                    v: brl(g.v),
                    d: `${nc(g.q)} a ${brl(g.pm)}`,
                    b: bt('ed', g.id, 'Editar') + bt('ad', g.id, 'Excluir'),
                  },
                ]
              : [
                  {
                    data: g.data,
                    t: `Depósito ${g.n || nomeTp(g)}`,
                    v: brl(g.v),
                    d: `${pct(g.tx * 100)} ao ano`,
                    b: bt('ed', g.id, 'Editar') + bt('ad', g.id, 'Excluir'),
                  },
                  ...g.rs.map((x, k) => ({
                    data: x.data,
                    t: `Resgate ${g.n || nomeTp(g)}`,
                    v: '− ' + brl(x.v),
                    d: 'Saiu do depósito',
                    b: bt('xe', g.id + '|' + k, 'Editar') + bt('xr', g.id + '|' + k, 'Excluir'),
                  })),
                ],
          )
      : []),
  ].sort(datasDesc);
/* resumo do ano */
// lucro de cada venda: preço vendido menos o preço médio até aquele dia
function vendasDo(ano) {
  const m = new Map(),
    V = [];
  [...ops()]
    .sort((a, b) => (a.data < b.data ? -1 : a.data > b.data ? 1 : a.tp < b.tp ? -1 : a.tp > b.tp ? 1 : 0))
    .forEach(o => {
      const c = m.get(o.t) || { q: 0, pm: 0 };
      if (o.tp === 'V') {
        const q = Math.min(o.q, c.q);
        if (!ano || o.data.slice(0, 4) === ano)
          V.push({ t: o.t, data: o.data, q: o.q, total: o.q * o.v, lucro: q * (o.v - c.pm) });
        c.q -= q;
      } else {
        c.pm = (c.q * c.pm + o.q * o.v) / (c.q + o.q);
        c.q += o.q;
      }
      m.set(o.t, c);
    });
  return V;
}
function resumoAno() {
  const A = [
      ...ops().map(o => o.data),
      ...[...STO.proventos.values()].map(p => p.data),
      ...[...STO.guardado.values()].map(g => g.data),
    ]
      .filter(Boolean)
      .map(d => d.slice(0, 4)),
    at = hoje().slice(0, 4),
    tem = ops().length + STO.proventos.size + STO.guardado.size > 0;
  $('ran').hidden = !tem;
  if (!tem) return;
  const de = A.length ? A.reduce((a, b) => (a < b ? a : b)) : at,
    anos = [];
  for (let y = +at; y >= +de; y--) anos.push(String(y));
  const ano = anos.includes($('ras').value) ? $('ras').value : anos[0],
    fim = ano === at ? hoje() : ano + '-12-31';
  $('ras').innerHTML = anos.map(y => `<option${y === ano ? ' selected' : ''}>${y}</option>`).join('');
  const F = [...posicoes(ops().filter(o => !o.data || o.data <= fim)).m.values()],
    P = [...STO.proventos.values()].filter(p => p.data.slice(0, 4) === ano),
    X = [...STO.guardado.values()].filter(g => g.tp === 'a' && g.data <= fim),
    D = [...STO.guardado.values()]
      .filter(g => g.tp !== 'a' && g.data <= fim)
      .map(g => ({ n: g.n || nomeTp(g), v: Math.max(0, saldoEm(g, fim)) }))
      .filter(g => g.v >= 0.005),
    V = vendasDo(ano);
  const porT = [...new Set(P.map(p => p.t))].sort().map(t => [
      t,
      soma(
        P.filter(p => p.t === t),
        p => p.v,
      ),
    ]),
    quando = ano === at ? 'hoje' : 'em 31/12/' + ano;
  const bloco = (t, l, tot) =>
    `<h3 style="font-size:18px;margin:22px 0 4px">${t}</h3>${l.length ? l.join('') + (tot != null ? `<div class="li"><b>Total</b><b>${brl(tot)}</b></div>` : '') : '<p class="vz" style="margin:4px 0">Nada neste ano.</p>'}`;
  const li = (a, b, c, k = '') => `<div class="li"><b>${esc(a)}</b><b class="${k}">${b}</b><span>${c}</span></div>`;
  $('rad').innerHTML =
    bloco(
      ano === at ? 'Fundos que você tem hoje, pelo que pagou' : `Fundos que você tinha ${quando}, pelo que pagou`,
      F.map(c => li(c.t, brl(c.q * c.pm), `${cotas(c.q)}, preço médio ${brl(c.pm)}`)),
      soma(F, c => c.q * c.pm),
    ) +
    (X.length
      ? bloco(
          'Ações e ETFs, pelo que pagou',
          X.map(g => li(g.n, brl(g.v), `${nc(g.q)} a ${brl(g.pm)}`)),
          soma(X, g => g.v),
        )
      : '') +
    bloco(
      `Dividendos recebidos em ${ano}`,
      porT.map(([t, v]) => li(t, brl(v), 'Soma do ano')),
      soma(P, p => p.v),
    ) +
    bloco(
      `Depósitos ${quando}`,
      D.map(g => li(g.n, brl(g.v), 'Estimativa antes do imposto')),
      soma(D, g => cent(g.v)),
    ) +
    bloco(
      `Vendas de fundos em ${ano}`,
      V.map(v => li(v.t, sinal(v.lucro), `${dia2(v.data)}, ${cotas(v.q)} por ${brl(v.total)}`, cl(v.lucro))),
      null,
    );
}
$('ras').onchange = resumoAno;
/* imposto na venda de fundos: mês a mês, com o que falta pagar */
const irPg = () => {
    const p = STO.config.get('darf')?.pg;
    return Array.isArray(p) ? p.filter(m => /^\d{4}-\d{2}$/.test(m)) : [];
  },
  irMeses = () => impostoFundos(vendasDo()),
  irFalta = () => {
    const p = irPg();
    return irMeses().filter(x => x.pagar && !p.includes(x.m));
  };
const irPrazo = m => `até o último dia útil de ${nomeMes(mesMais(m, 1), true)}`,
  irTarde = m => hoje() > fimMes(mesMais(m, 1));
function impostoTela() {
  const L = irMeses(),
    pg = irPg(),
    u = L.at(-1);
  $('irv').hidden = !L.length;
  if (!L.length) return;
  $('irl').innerHTML = [...L]
    .reverse()
    .slice(0, 24)
    .map(x => {
      const nm = nomeMes(x.m, true),
        pago = pg.includes(x.m),
        T = [x.lucro > 0 ? `Lucro de ${brl(x.lucro)}` : x.lucro < 0 ? `Prejuízo de ${brl(-x.lucro)}` : 'Sem lucro'];
      if (x.abate) T.push(`${brl(x.abate)} de prejuízo anterior abatido`);
      if (x.pagar && x.antes) T.push(`inclui ${brl(x.antes)} de meses anteriores`);
      const s = x.pagar
        ? pago
          ? 'Pago'
          : irTarde(x.m)
            ? `<span style="color:var(--av)">O prazo já passou: há multa e juros</span>`
            : `Pague ${irPrazo(x.m)}`
        : x.imp
          ? 'Menos de R$ 10: soma com o próximo imposto'
          : 'Nada a pagar';
      return `<div class="li"><b>${nm[0].toUpperCase() + nm.slice(1)}</b><b>${brl(x.pagar || x.imp)}</b><span>${T.join(', ')}<br>${s}</span>${x.pagar ? opc(btn('irp', x.m, pago ? 'Marcar como não pago' : 'Marcar como pago'), 'imposto de ' + nm) : ''}</div>`;
    })
    .join('');
  $('irj').hidden = !u.prej;
  $('irj').textContent = u.prej ? `Você tem ${brl(u.prej)} de prejuízo para abater dos próximos lucros.` : '';
}
$('irl').onclick = async e => {
  const m = e.target.dataset.irp;
  if (!m) return;
  const o = STO.config.get('darf'),
    p = irPg(),
    n = p.includes(m) ? p.filter(x => x !== m) : [...p, m].sort().slice(-300);
  $('ire').textContent = '';
  try {
    await grava('config', 'darf', { pg: n });
    avisa(p.includes(m) ? 'Imposto marcado como não pago.' : 'Imposto marcado como pago.', () =>
      o ? grava('config', 'darf', o) : apaga('config', 'darf'),
    );
  } catch {
    $('ire').textContent = 'Não consegui salvar. Tente de novo.';
  }
};
$('rcs').onclick = () => {
  const n = v => (v == null ? '' : String(Math.round(v * 100) / 100).replace('.', ',')),
    cel = v => {
      v = String(v ?? '');
      if (/^[=+\-@\t\r]/.test(v) && !/^-?[\d,]+$/.test(v)) v = "'" + v;
      return /[;"\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
    };
  const L = [
    ...ops().map(o => [o.data, o.tp === 'V' ? 'Venda' : 'Compra', o.t, o.q, n(o.v), n(o.q * o.v)]),
    ...[...STO.proventos.values()].map(p => [p.data, 'Dividendo', p.t, '', '', n(p.v)]),
    ...[...STO.guardado.values()].flatMap(g =>
      g.tp === 'a'
        ? [[g.data, 'Ações', g.n, g.q, n(g.pm), n(g.v)]]
        : [
            [g.data, 'Depósito', g.n || nomeTp(g), '', '', n(g.v)],
            ...g.rs.map(x => [x.data, 'Resgate', g.n || nomeTp(g), '', '', n(x.v)]),
          ],
    ),
  ]
    .sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))
    .map(l => [l[0] ? dia2(l[0]) : '', ...l.slice(1)]);
  baixa(
    `rendario-movimentacoes-${hoje()}.csv`,
    'text/csv',
    '\ufeff' +
      [['Data', 'Tipo', 'Investimento', 'Cotas', 'Preço', 'Total'], ...L].map(l => l.map(cel).join(';')).join('\r\n'),
  );
  $('rmm').textContent =
    `Planilha baixada com ${L.length} ${L.length === 1 ? 'movimentação' : 'movimentações'}. Abre no Excel e no Google Planilhas.`;
};
/* histórico */
function historico() {
  investimentos();
  objetivo();
  projecao();
  evolucao();
  agenda();
  foto();
  despesas();
  poeFoto();
  rendeu();
  const F = [
      ['tudo', 'Tudo'],
      ...(ops().length ? [['fundos', 'Fundos']] : []),
      ...(STO.proventos.size ? [['rend', 'Dividendos']] : []),
      ...Object.entries(NOMES).filter(([k]) => k !== 'f' && [...STO.guardado.values()].some(g => g.tp === k)),
    ],
    f = F.some(([k]) => k === S.b.mf) ? S.b.mf : 'tudo';
  $('mfl').innerHTML =
    F.length > 2
      ? F.map(
          ([k, n]) => `<button type="button" class="lnk" data-mf="${k}" aria-pressed="${k === f}">${n}</button>`,
        ).join('')
      : '';
  const l = movs(f, btn),
    n = tudo ? l.length : 12;
  $('hl').innerHTML = l.length
    ? l.slice(0, n).map(linhaMov).join('')
    : pronto
      ? '<p class="vz">Nada registrado aqui ainda. O que você registrar aparece da data mais nova para a mais antiga.</p>'
      : '';
  dobra();
  inicio();
  resumoAno();
  impostoTela();
  cpVez();
  $('hm').hidden = l.length <= 12;
  $('hm').textContent = tudo ? 'Mostrar menos' : 'Mostrar tudo';
}
$('hm').onclick = () => {
  tudo = !tudo;
  carteira();
};
$('mfl').onclick = e => {
  const f = e.target.dataset.mf;
  if (f) {
    S.b.mf = f;
    tudo = false;
    save();
    historico();
  }
};
// rendimento de cada mês: dividendos registrados e juros de cada depósito
function jurosNoMes(m) {
  const [a, b] = m.split('-').map(Number),
    ini = iso(new Date(a, b - 1, 0)),
    h = hoje(),
    f = fimMes(m),
    fim = f < h ? f : h,
    val = (x, d) => (x.data <= d ? Math.max(0, saldoEm(x, d)) : 0);
  return soma(
    [...STO.guardado.values()].filter(x => x.tp !== 'a'),
    x =>
      x.data > fim
        ? 0
        : val(x, fim) -
          val(x, ini) -
          (x.data > ini ? x.v : 0) +
          soma(
            x.rs.filter(r => r.data > ini && r.data <= fim),
            r => r.v,
          ),
  );
}
function rendeu() {
  const G = [...STO.guardado.values()].filter(x => x.tp !== 'a'),
    V = [...STO.proventos.values()],
    ds = [...G, ...V].map(x => x.data).sort();
  $('gan').hidden = !ds.length;
  if (!ds.length) return;
  const M = [];
  for (let m = mesDe(ds[0]); m <= mesDe(hoje());) {
    M.push(m);
    const [a, b] = m.split('-').map(Number);
    m = iso(new Date(a, b, 1)).slice(0, 7);
  }
  const nm = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'],
    L = M.map(m => ({
      m,
      n: nm[+m.slice(5) - 1],
      t: `${m.slice(5)}/${m.slice(0, 4)}`,
      div: soma(
        V.filter(x => mesDe(x.data) === m),
        x => x.v,
      ),
      jur: Math.max(0, jurosNoMes(m)),
    })),
    div = soma(V, x => x.v),
    jur = Math.max(0, TEM.jur + (TEM.resg || 0) - (TEM.dep || 0)),
    u = L.at(-1);
  $('gfg').innerHTML = [
    ['Dividendos recebidos', brl(div), '--mint'],
    ['Juros compostos', brl(jur), '--lime'],
    ['Total que já rendeu', brl(div + jur)],
    ['Neste mês', brl(u.div + u.jur)],
  ]
    .map(([l, v, c]) => `<div><span>${c ? `<i style="background:var(${c})"></i>` : ''}${l}</span><b>${v}</b></div>`)
    .join('');
  pilha(
    'gsv',
    'gtip',
    L.slice(-12),
    [
      ['div', 'Dividendos', '--mint'],
      ['jur', 'Juros compostos', '--lime'],
    ],
    'Mês',
  );
  const gm = vista('g', 'm'),
    GL = gm
      ? L
      : Object.values(
          L.reduce((o, x) => {
            const a = x.m.slice(0, 4),
              y = (o[a] ??= { t: a, div: 0, jur: 0 });
            y.div += x.div;
            y.jur += x.jur;
            return o;
          }, {}),
        );
  poeTab('gtb', [
    [gm ? 'Mês' : 'Ano', 'Dividendos', 'Juros compostos', 'Total'],
    ...[...GL]
      .reverse()
      .slice(0, 60)
      .map(x => [x.t, brl(x.div), brl(x.jur), brl(x.div + x.jur)]),
  ]);
}
$('plm').onclick = () => {
  tudoP = !tudoP;
  carteira();
};
function desfazer(alvo, txt, volta) {
  const u = $(alvo);
  u.textContent = '';
  if (!txt) return;
  const s = document.createElement('span'),
    b = document.createElement('button');
  s.textContent = txt;
  b.type = 'button';
  b.className = 'lnk';
  b.textContent = 'Desfazer';
  b.onclick = async () => {
    try {
      await volta();
      desfazer(alvo);
    } catch {
      s.textContent = 'Não consegui desfazer. Tente de novo.';
    }
  };
  u.append(s, b);
}
const foca = (f, c) => {
  abreForm(f).scrollIntoView({ block: 'center' });
  $(c).focus({ preventScroll: true });
};
const irForm = () => {
  trocaTipo('f');
  vaiPara('inv', () => foca('cf', 'cq'));
};
$('fxb').onclick = () => {
  S.b.mf = 'fundos';
  save();
  vaiPara('ext');
};
// Editar e Excluir de qualquer lançamento. diz: mostra o erro; ok: confirma com a opção de desfazer.
const mexe = (diz, ok) => async e => {
  const { eh, dh, de, dv, ed, ad, xe, xr } = e.target.dataset,
    un = (x, f) => x && f(...x.split('|'));
  diz('');
  const faz = async (txt, f, volta) => {
    try {
      await f();
      ok(txt, volta);
    } catch {
      diz('Não consegui excluir. Tente de novo.');
    }
  };
  if (eh) {
    modo(eh);
    irForm();
  }
  if (ed && STO.guardado.get(ed)?.tp === 'a') {
    trocaTipo('a');
    modoA(ed);
    vaiPara('inv', () => foca('af', 'aq'));
  } else if (ed) {
    modoJ(ed);
    vaiPara('inv', () => foca('jf', 'jv'));
  }
  if (de) {
    trocaTipo('f');
    vaiPara('inv', () => {
      modoP(de);
      $('prs').hidden = false;
      foca('pf', 'pva');
    });
  }
  un(xe, (id, k) => {
    const o = STO.guardado.get(id);
    if (!o) return;
    trocaTipo(o.tp);
    jrg = id;
    jrk = +k;
    vaiPara('inv', () => {
      guardados();
      $('rv')?.scrollIntoView({ block: 'center' });
      $('rv')?.focus({ preventScroll: true });
    });
  });
  if (dv) {
    const o = STO.proventos.get(dv);
    if (o)
      faz(
        `Dividendo de ${o.t} excluído.`,
        async () => {
          await apaga('proventos', dv);
          if (ped === dv) modoP(null);
        },
        () => grava('proventos', dv, o),
      );
  }
  if (ad) {
    const o = STO.guardado.get(ad);
    if (o)
      faz(
        o.tp === 'a'
          ? `${o.n} saiu da carteira.`
          : o.rs.length
            ? 'Depósito excluído, com os resgates dele.'
            : 'Depósito excluído.',
        async () => {
          await apaga('guardado', ad);
          if (jed === ad) modoJ(null);
          if (aed === ad) modoA(null);
        },
        () => grava('guardado', ad, o),
      );
  }
  un(xr, (id, k) => {
    const o = STO.guardado.get(id);
    if (o) {
      const { id: _, ...n } = o;
      n.rs = o.rs.filter((_, i) => i !== +k);
      faz(
        'Resgate excluído.',
        () => grava('guardado', id, n),
        () => grava('guardado', id, o),
      );
    }
  });
  if (dh) {
    const o = ops().find(x => x.id === dh);
    if (!o) return;
    const k = o.base ? 'base' : 'compras',
      orig = STO[k].get(dh),
      p = posicoes(ops().filter(x => x.id !== dh));
    if (p.falta)
      return diz(`Exclua antes a venda de ${p.falta}: sem esta compra, ela venderia mais cotas do que você tinha.`);
    faz(
      `${o.tp === 'V' ? 'Venda' : 'Compra'} de ${o.t} excluída.`,
      async () => {
        await apaga(k, dh);
        if (edit === dh) modo(null);
      },
      () => grava(k, dh, orig),
    );
  }
};
$('hl').onclick = mexe(
  t => {
    $('he').textContent = t;
  },
  (t, v) => desfazer('hundo', t, v),
);
$('fl').onclick = mexe(
  t => {
    $('fe').textContent = t;
  },
  (t, v) => desfazer('cundo', t, v),
);
$('hpl').onclick = mexe(t => {
  $('hpe').textContent = t;
}, avisa);
$('hpm').onclick = () => {
  histN += HIST_PAG;
  histTela();
};
