// Tela de juros compostos: cenários, gráfico e tabela

/* ---------- um cenário -> resultado ou erro ---------- */
function avaliar(c) {
  const bad = {},
    n = (id, max, taxa, obr) => {
      const v = ler(c[id], taxa);
      if (v == null) {
        if (obr) bad[id] = 1;
        return 0;
      }
      if (isNaN(v) || v > max) {
        bad[id] = 1;
        return 0;
      }
      return v;
    };
  const M = c.modo,
    ja = jaDe(c.hist),
    ini = n('ini', 1e9) + ja,
    tx = n('tx', c.txu === 'c' ? 300 : c.txu === 'a' ? 200 : 20, 1, 1),
    porMes = M !== 'prazo' && c.pzu === 'm', // prazo em meses: o reajuste também é por mês
    passo = porMes ? 1 : 12,
    rj = n(porMes ? 'rjm' : 'rj', porMes ? 20 : 100, 1),
    inf = n('inf', 100, 1);
  const meta = M === 'total' ? 0 : n('meta', 1e12, 0, 1);
  if (bad.rjm) bad.rj = 1;
  if (M !== 'total' && !meta) bad.meta = 1;
  let ap = M === 'aporte' ? 0 : n('ap', 1e8),
    meses = MAX;
  if (M !== 'prazo') {
    const pz = n('pz', c.pzu === 'a' ? 60 : MAX, 1, 1);
    meses = Math.round(c.pzu === 'a' ? pz * 12 : pz);
    if (meses < 1) bad.pz = 1;
  }
  let anos = bad.pz ? 0 : Math.ceil(meses / 12);
  const lim = porMes && anos ? meses : anos,
    V = porMes ? c.men : c.anos,
    por = {};
  let badY = 0;
  for (const a in V)
    if (+a < lim) {
      const v = ler(V[a]);
      if (v == null) continue;
      if (isNaN(v) || v > 1e8) badY = +a + 1;
      else por[a] = v;
    }
  let erro = bad.pz
    ? 'Informe um prazo de até 60 anos (720 meses).'
    : bad.tx
      ? `Informe a taxa, até ${c.txu === 'c' ? '300% do CDI' : c.txu === 'a' ? '200% ao ano' : '20% ao mês'}.`
      : bad.meta
        ? 'Informe quanto você quer juntar.'
        : Object.keys(bad).length
          ? 'Confira o campo marcado: use só números, como 1.500,00.'
          : badY
            ? `Confira o reajuste do ${porMes ? 'mês' : 'ano'} ${badY}: use só números, como 800,00.`
            : '';
  if (!erro && c.txu === 'c' && !TX)
    erro = 'Ainda não consegui buscar o CDI. Informe a taxa ao ano ou recarregue a página.';
  if (erro) return { erro, bad, lim };
  const i = c.txu === 'm' ? tx / 100 : Math.pow(1 + (c.txu === 'c' ? cdiAno(tx) : tx) / 100, 1 / 12) - 1,
    ir = c.ir === '1';
  const roda = (p, m, imp = ir) =>
    simular({
      inicial: ini,
      taxaMes: i,
      meses: m,
      inflacao: inf / 100,
      ir: imp,
      aportes: aportesPorAno(p, por, rj / 100, Math.ceil(m / passo), passo),
    });
  const fim = p => {
    const u = roda(p, meses, false).at(-1);
    return u.saldo - (ir ? imposto(ini, aportesPorAno(p, por, rj / 100, Math.ceil(meses / passo), passo), i, meses) : 0);
  };
  let sobra = false,
    L;
  if (M === 'aporte') {
    // o valor final cresce em linha reta com o aporte, então dois pontos bastam
    const f0 = fim(0),
      f1 = fim(1);
    ap = Math.ceil(((meta - f0) / (f1 - f0)) * 100 - 1e-6) / 100;
    if (ap <= 0) {
      ap = 0;
      sobra = true;
    }
  }
  if (M === 'prazo') {
    if (ini >= meta)
      return {
        erro: ja ? 'O que você já tem alcança essa meta.' : 'O valor inicial já alcança essa meta.',
        bad: { meta: 1 },
        lim,
      };
    const k = (L = roda(ap, MAX)).findIndex(x => x.liq >= meta - 0.005);
    if (k < 0)
      return {
        erro: 'Com esses valores, a meta não chega em 60 anos. Aumente o aporte ou a taxa.',
        bad: { meta: 1 },
        lim,
      };
    meses = k + 1;
    L = L.slice(0, meses);
    anos = Math.ceil(meses / 12);
  } else L = roda(ap, meses);
  const aportes = aportesPorAno(ap, por, rj / 100, Math.ceil(meses / passo), passo),
    flat = simular({ inicial: ini, taxaMes: i, meses, inflacao: 0, ir, aportes: Array(anos).fill(ap) }).at(-1).liq;
  return {
    R: {
      ja,
      L,
      aportes,
      porMes,
      anos,
      meses,
      i,
      tx,
      inf,
      rj,
      por,
      ini,
      ap,
      ir,
      meta,
      sobra,
      modo: M,
      flat,
      muda: aportes.some(v => v !== ap),
    },
    bad,
    lim,
    erro: '',
  };
}

/* ---------- tela ---------- */
const chavesDe = o =>
    Object.keys(o)
      .filter(a => /^\d+$/.test(a) && +a > 0)
      .map(Number)
      .sort((a, b) => a - b),
  // juros: com o prazo em meses, a lista e a porcentagem são as de meses
  jMes = () => C.modo !== 'prazo' && C.pzu === 'm',
  jLista = () => (jMes() ? C.men : C.anos),
  chaves = () => chavesDe(jLista());
function livre(o, anos) {
  const k = chavesDe(o),
    d = k.length ? k.at(-1) + 1 : 1;
  if (d < anos) return d;
  for (let a = 1; a < anos; a++) if (!k.includes(a)) return a;
  return 0;
}
// textos do reajuste, por ano ou por mês
function textosRj(p, mes) {
  const d = $('add' + p).closest('details'),
    u = mes ? 'mês' : 'ano',
    dica = `Ou escolha o ${u} e o novo valor por mês. `;
  if (p) {
    d.querySelector('summary').firstChild.data = mes ? 'Reajuste mensal' : 'Reajuste anual';
    d.querySelector('label').textContent = `Aumentar todo ${u}`;
    d.querySelector('p.hint').textContent = dica + 'Depois dele, a porcentagem continua valendo.';
  } else {
    $('rj').nextElementSibling.textContent = `% ao ${u}`;
    $('rjh').textContent = `O reajuste aumenta o aporte todo ${u}. A inflação mostra quanto o total valeria em dinheiro de hoje.`;
    $('yh').textContent = dica + `Nos outros ${mes ? 'meses' : 'anos'} vale o reajuste em %.`;
  }
}
// linhas "A partir do ano X, investir Y". p: '' em Juros, '-r' em CDB e '-b' em Fundos
const sig = {};
let nAnos = 0;
function years(p, V, anos, mes) {
  textosRj(p, mes);
  if (!anos) return;
  const k = chavesDe(V),
    un = mes ? 'Mês' : 'Ano',
    s = un + anos + '|' + k;
  if (s !== sig[p]) {
    sig[p] = s;
    $('yrs' + p).innerHTML = k
      .map(a => {
        let o = '';
        for (let y = 1; y < Math.max(anos, a + 1); y++)
          if (y === a || (y < anos && !k.includes(y)))
            o += `<option value="${y}"${y === a ? ' selected' : ''}>${un} ${y + 1}</option>`;
        return `<div class="yr"><div><label for="s${p}${a}">A partir do</label><div class="f"><select id="s${p}${a}" data-y="${a}">${o}</select></div></div><div><label for="y${p}${a}">Investir por mês</label><div class="f"><span>R$</span><input id="y${p}${a}" data-a="${a}" inputmode="decimal" autocomplete="off" placeholder="800,00"></div></div><button type="button" class="lnk" data-x="${a}" aria-label="Remover reajuste do ${un.toLowerCase()} ${a + 1}">×</button>${a >= anos ? '<p class="hint">Fora do prazo escolhido, não entra na conta.</p>' : ''}</div>`;
      })
      .join('');
    k.forEach(a => ($('y' + p + a).value = V[a]));
  }
  k.forEach(a => $('y' + p + a).parentNode.classList.toggle('bad', Number.isNaN(ler(V[a]))));
  // o reajuste começa no 2º ano: com prazo de até 1 ano, explica em vez de só apagar o botão
  const cheio = !livre(V, anos),
    e = $('add' + p),
    d = e.closest('details');
  let av = d.querySelector('.rjc');
  if (!av) {
    av = document.createElement('p');
    av.className = 'warn rjc';
    av.setAttribute('role', 'status');
    d.querySelector('summary').after(av);
  }
  av.textContent = anos > 1 ? '' : mes ? 'O reajuste começa no 2º mês. Aumente o prazo para usar.' : `O reajuste anual começa no 2º ano. Aumente o prazo${p === '-h' ? '' : ' ou troque para meses'}.`;
  av.hidden = !av.textContent;
  e.hidden = cheio;
  $('add' + p).textContent = k.length ? '+ Adicionar outro reajuste' : 'Adicionar reajuste';
}
// reajuste anual de CDB (r), Fundos (b), meta (o) e projeção da carteira (h): fica em S.b.aj
const AJ = {
  r: { anos: 0, roda: () => rendaFixa() },
  b: { anos: 0, roda: () => bolsa() },
  o: { anos: 0, roda: () => ajMeta() },
  h: { anos: 0, roda: () => projecao() },
};
// quanto viram os depósitos do fim de cada mês (A: valor por ano)
const futuro = (A, i, m) => {
  let t = 0;
  for (let k = 1; k <= m; k++) t = t * (1 + i) + doMes(A, k);
  return t;
};
function ajE(k) {
  const j = S.b.aj && typeof S.b.aj === 'object' ? S.b.aj : (S.b.aj = {});
  let o = j[k];
  if (!o || typeof o !== 'object') o = j[k] = {};
  if (typeof o.rj !== 'string') o.rj = '';
  if (typeof o.rjm !== 'string') o.rjm = '';
  for (const c of ['anos', 'men']) if (!o[c] || typeof o[c] !== 'object') o[c] = {};
  return o;
}
// onde ficam a porcentagem e a lista de cada unidade
const ajR = k => (AJ[k].passo === 1 ? 'rjm' : 'rj'),
  ajL = k => (AJ[k].passo === 1 ? 'men' : 'anos');
// anos: quantos períodos tem o prazo, em anos ou, com passo 1, em meses
function ajuste(k, ap, anos, passo = 12) {
  // mostra o bloco e devolve o aporte de cada ano, ou o erro
  AJ[k].passo = passo;
  const o = ajE(k),
    mes = passo === 1,
    V = o[ajL(k)],
    max = mes ? 20 : 100,
    rj = ler(o[ajR(k)], 1) ?? 0,
    ruim = isNaN(rj) || rj > max,
    por = {};
  let badY = 0;
  AJ[k].anos = anos;
  years('-' + k, V, anos, mes);
  for (const a of chavesDe(V))
    if (a < anos) {
      const v = ler(V[a]);
      if (v == null) continue;
      if (isNaN(v) || v > 1e8) badY = a + 1;
      else por[a] = v;
    }
  const p = $('ajp-' + k);
  if (document.activeElement !== p) p.value = o[ajR(k)];
  p.closest('.f').classList.toggle('bad', ruim);
  p.setAttribute('aria-invalid', ruim);
  const n = Object.keys(por).length,
    erro = ruim
      ? `Informe um reajuste de até ${max}% ao ${mes ? 'mês' : 'ano'}.`
      : badY
        ? `Confira o reajuste do ${mes ? 'mês' : 'ano'} ${badY}: use só números, como 800,00.`
        : '';
  $('aje-' + k).textContent = erro;
  if (erro) $('aj-' + k).open = true;
  $('ajo-' + k).textContent = erro
    ? ''
    : [rj > 0 ? pct(rj) + (mes ? ' ao mês' : ' ao ano') : '', n ? n + (n > 1 ? ' valores' : ' valor') : ''].filter(Boolean).join(' · ');
  const A = erro ? [] : aportesPorAno(ap, por, rj / 100, Math.max(1, anos), passo);
  return { erro, A, muda: A.some(v => v !== ap) };
}
Object.keys(AJ).forEach(k => {
  const D = $('aj-' + k),
    vai = () => {
      AJ[k].roda();
      save();
    };
  D.addEventListener('input', e => {
    e.stopPropagation();
    const t = e.target,
      o = ajE(k),
      y = t.dataset.y,
      a = t.dataset.a;
    if (y) {
      const V = o[ajL(k)],
        v = V[y];
      delete V[y];
      V[t.value] = v;
      vai();
      $(`s-${k}${t.value}`).focus();
      return;
    }
    if (a) o[ajL(k)][a] = t.value;
    else o[ajR(k)] = t.value;
    vai();
  });
  D.addEventListener('focusout', e => {
    const a = e.target.dataset?.a,
      V = ajE(k)[ajL(k)];
    if (a == null || !(a in V)) return;
    const v = ler(e.target.value);
    if (v == null || isNaN(v)) return;
    V[a] = e.target.value = num(v);
    save();
  });
  D.addEventListener('click', e => {
    const x = e.target.dataset?.x,
      L = ajL(k),
      V = ajE(k)[L];
    if (e.target.id === 'add-' + k) {
      const a = livre(V, AJ[k].anos);
      if (!a) return;
      V[a] = '';
      vai();
      $(`y-${k}${a}`).focus();
    } else if (x) {
      const v = V[x];
      delete V[x];
      vai();
      $('add-' + k).focus();
      avisa('Reajuste removido.', () => {
        ajE(k)[L][x] = v;
        sig['-' + k] = '';
        vai();
      });
    }
  });
});
function prazo(m) {
  const a = Math.floor(m / 12),
    r = m % 12,
    p = [];
  if (a) p.push(a + (a > 1 ? ' anos' : ' ano'));
  if (r) p.push(r + (r > 1 ? ' meses' : ' mês'));
  return p.join(' e ');
}
function controles() {
  const dois = S.cen.length > 1,
    M = C.modo;
  document.querySelectorAll('[data-m]').forEach(b => b.setAttribute('aria-pressed', !dvE().on && b.dataset.m === M));
  $('bmeta').hidden = M === 'total';
  $('bap').hidden = M === 'aporte';
  $('bpz').hidden = M === 'prazo';
  $('cen').hidden = $('del').hidden = !dois;
  $('cmp').hidden = dois;
  if (dois)
    [0, 1].forEach(k => {
      $('c' + k).textContent = nomeDe(k);
      $('c' + k).setAttribute('aria-pressed', k === S.cur);
    });
}
function results() {
  const f = R.L.at(-1),
    d = f.liq - R.flat,
    M = R.modo;
  let g = '';
  if (M === 'total') {
    $('when').textContent = `Valor ${R.ir ? 'líquido' : 'final'} em ${prazo(R.meses)}`;
    $('tot').textContent = brl(f.liq);
    if (R.muda && Math.abs(d) >= 0.005)
      g = `São ${brl(Math.abs(d))} a ${d > 0 ? 'mais' : 'menos'} do que mantendo ${brl(R.ap)} por mês até o fim. Desse valor, ${brl(Math.abs(f.investido - R.ini - R.ap * R.meses))} ${d > 0 ? 'saem do seu bolso' : 'ficam no seu bolso'}.`;
  } else if (M === 'aporte') {
    $('when').textContent = `Aporte para ter ${brl(R.meta)} em ${prazo(R.meses)}`;
    $('tot').textContent = brl(R.ap);
    g = R.sobra
      ? 'Você chega lá mesmo sem aporte no começo.'
      : Object.keys(R.por).length
        ? 'Esse é o valor do começo. Depois valem os reajustes que você definiu.'
        : R.rj
          ? `Esse é o valor do ${R.porMes ? 'primeiro mês, que sobe ' + pct(R.rj) + ' a cada mês' : 'primeiro ano, que sobe ' + pct(R.rj) + ' a cada ano'}.`
          : '';
  } else {
    $('when').textContent = `Prazo para juntar ${brl(R.meta)}`;
    $('tot').textContent = prazo(R.meses);
    g = R.muda ? `Começando com ${brl(R.ap)} por mês e aplicando os reajustes.` : `Investindo ${brl(R.ap)} por mês.`;
  }
  if (R.ja) {
    const b = R.ja * Math.pow(1 + R.i, R.meses),
      v = b - (R.ir ? (b - R.ja) * aliquota(R.meses) : 0);
    g += (g ? ' ' : '') + `Os ${brl(R.ja)} que você já tem viram ${brl(v)} desse total.`;
  }
  $('gain').textContent = g;
  const q = [
    ...(R.ja
      ? [
          ['Já tem guardado', brl(R.ja), '--ja'],
          ['Dinheiro novo', brl(f.investido - R.ja), '--mint'],
        ]
      : []),
    ['Total investido', brl(f.investido), R.ja ? '' : '--mint'],
    ['Juros ganhos', brl(f.ganho), '--lime'],
  ];
  if (R.ir)
    q.push([
      `Imposto (${pct(f.ganho > 0 ? Math.round((f.imp / f.ganho) * 1e4) / 100 : 0)} dos juros)`,
      '− ' + brl(f.imp),
    ]);
  if (M !== 'total') q.push([R.ir ? 'Valor final líquido' : 'Valor final', brl(f.liq)]);
  if (R.inf) q.push(['Em dinheiro de hoje', brl(f.real)]);
  if (C.txu === 'c') q.push(['Equivale a', taxaTxt(cdiAno(R.tx), 2) + ' ao ano']);
  q.push(['Taxa mensal', pct(R.i * 100)]);
  $('figs').innerHTML = q
    .map(([l, v, c]) => `<div><span>${c ? `<i style="background:var(${c})"></i>` : ''}${l}</span><b>${v}</b></div>`)
    .join('');
}
function porAno() {
  return Array.from({ length: R.anos }, (_, a) => {
    const s = R.L.slice(a * 12, a * 12 + 12),
      e = s.at(-1),
      ap = R.porMes ? e.aporte : R.aportes[a]; // com reajuste por mês, o último do ano
    return {
      ...e,
      a: a + 1,
      aporte: ap,
      juros: s.reduce((t, x) => t + x.juros, 0),
      chg: a > 0 && ap !== R.L[a * 12 - 1].aporte,
    };
  });
}
const porMeses = () => R.L.map((d, k) => ({ ...d, chg: k > 0 && d.aporte !== R.L[k - 1].aporte }));
function draw() {
  if (!R) return;
  const mm = R.porMes && R.meses <= 24; // prazo curto em meses: uma barra por mês
  pilha(
    'svg',
    'tip',
    (mm ? porMeses() : porAno()).map((d, i) => ({
      n: String(i + 1),
      t: mm || d.m % 12 ? `Mês ${d.m}` : `Fim do ano ${d.a}`,
      ja: R.ja,
      novo: d.investido - R.ja,
      jur: d.ganho,
      ap: d.aporte,
      liq: d.liq,
      muda: i === 0 || (d.chg && (R.porMes && !mm ? true : R.por[i] != null)),
    })),
    [
      ['ja', 'Já tinha', '--ja'],
      ['novo', R.ja ? 'Dinheiro novo' : 'Investido', '--mint'],
      ['jur', 'Juros', '--lime'],
    ],
    mm ? 'Mês' : 'Ano',
    {
      acum: true,
      ...(R.muda ? { rod: ['Por mês', d => (d.muda ? 'R$ ' + short(d.ap) : '')] } : {}),
      tip: d => [
        ['Por mês', brl(d.ap)],
        ...(R.ja
          ? [
              ['Já tinha', brl(R.ja)],
              ['Dinheiro novo', brl(d.novo)],
            ]
          : [['Investido', brl(d.novo)]]),
        ['Juros', brl(d.jur)],
        ['Total', brl(d.ja + d.novo + d.jur)],
        ...(R.ir ? [['Sem imposto', brl(d.liq)]] : []),
      ],
    },
  );
}
function table() {
  if (!R) return;
  const an = S.view === 'a',
    D = an ? porAno() : porMeses();
  $('va').setAttribute('aria-pressed', an);
  $('vm').setAttribute('aria-pressed', !an);
  const K = [
    [an ? 'Ano' : 'Mês', d => String(an ? d.a : d.m)],
    [an ? (R.porMes && R.muda ? 'Último aporte' : 'Aporte por mês') : 'Aporte', d => brl(d.aporte)],
    [an ? 'Juros do ano' : 'Juros do mês', d => brl(d.juros)],
    ['Total investido', d => brl(d.investido)],
    ['Total em juros', d => brl(d.ganho)],
  ];
  if (R.ir) K.push(['Saldo bruto', d => brl(d.saldo)], ['Imposto no resgate', d => brl(d.imp)]);
  if (R.inf) K.push(['Em dinheiro de hoje', d => brl(d.real)]);
  K.push([R.ir ? 'Saldo líquido' : 'Saldo', d => brl(d.liq)]);
  T = [K.map(k => k[0]), ...D.map(d => K.map(k => k[1](d)))];
  $('tb').innerHTML = `<thead><tr>${T[0].map(x => `<th scope="col">${x}</th>`).join('')}</tr></thead><tbody>${T.slice(1)
    .map((r, k) => `<tr>${r.map((c, j) => `<td${j === 1 && D[k].chg ? ' class="chg"' : ''}>${c}</td>`).join('')}</tr>`)
    .join('')}</tbody>`;
}
function comparar() {
  const box = $('comp');
  box.hidden = S.cen.length < 2;
  if (box.hidden) return;
  const V = S.cen.map(avaliar),
    k = V.findIndex(v => v.erro);
  $('bars').hidden = $('ct').hidden = k >= 0;
  if (k >= 0) {
    $('cw').textContent = `Corrija os campos de "${nomeDe(k)}" para ver a comparação.`;
    return;
  }
  const [a, b] = V.map(v => ({ ...v.R, f: v.R.L.at(-1) })),
    d = b.f.liq - a.f.liq,
    x = d > 0 ? 1 : 0;
  let w =
    Math.abs(d) < 0.005
      ? 'Os dois cenários terminam com o mesmo valor. Mude um campo para comparar.'
      : `"${nomeDe(x)}" termina com ${brl(Math.abs(d))} a mais que "${nomeDe(1 - x)}"${a.ir || b.ir ? ', já sem o imposto' : ''}.`;
  const dif = [];
  if (a.meses !== b.meses) dif.push('o prazo');
  if (Math.abs(a.f.investido - b.f.investido) >= 0.005) dif.push('o total investido');
  if (dif.length && Math.abs(d) >= 0.005)
    w += ` Atenção: ${dif.join(' e ')} também ${dif.length > 1 ? 'mudam' : 'muda'} entre eles.`;
  $('cw').textContent = w;
  const mx = Math.max(a.f.liq, b.f.liq, 1),
    P = [a, b];
  $('bars').innerHTML = P.map((p, k) => {
    const j = Math.max(0, p.f.liq - p.f.investido);
    return `<div class="br"><span>${esc(nomeDe(k))}</span><b>${brl(p.f.liq)}</b><div><i style="width:${(p.f.investido / mx) * 100}%;background:var(--mint)"></i><i style="width:${(j / mx) * 100}%;background:var(--lime)"></i></div></div>`;
  }).join('');
  const L = [
    ...(a.ja || b.ja ? [['Já tem guardado', p => (p.ja ? brl(p.ja) : 'Não somado')]] : []),
    ['Aporte no começo', p => brl(p.ap) + ' por mês'],
    ['Taxa mensal', p => pct(p.i * 100)],
    ['Prazo', p => prazo(p.meses)],
    ['Total investido', p => brl(p.f.investido)],
    ['Juros ganhos', p => brl(p.f.ganho)],
    ['Imposto de renda', p => (p.ir ? brl(p.f.imp) : 'Não descontado')],
    ['Valor final', p => brl(p.f.liq)],
  ];
  if (a.inf || b.inf) L.push(['Em dinheiro de hoje', p => (p.inf ? brl(p.f.real) : 'Sem inflação informada')]);
  $('ct').innerHTML =
    `<thead><tr><th scope="col"></th>${P.map((_, k) => `<th scope="col">${esc(nomeDe(k))}</th>`).join('')}</tr></thead><tbody>${L.map(([l, f]) => `<tr><td>${l}</td><td>${f(a)}</td><td>${f(b)}</td></tr>`).join('')}</tbody>`;
}
// O que somar: uma letra por tipo de investimento. '1' é tudo, '0' é nada.
const TIPOS = {
    c: 'CDB ou caixinha',
    l: 'LCI ou LCA',
    t: 'Tesouro Selic',
    p: 'Poupança',
    j: 'Outros em juros compostos',
    f: 'Fundos imobiliários',
    a: 'Ações e ETFs',
  },
  FIXA = 'cltpj',
  letras = (h, s = FIXA) => [...s].filter(k => h === '1' || String(h).includes(k));
const jaDe = (h, s) => Math.round(letras(h, s).reduce((t, k) => t + (TEM.por[k] || 0), 0) * 100) / 100;
const liga = (h, k, v) =>
  letras(h)
    .filter(x => x !== k)
    .concat(v ? k : [])
    .join('') || '0';
// caixas de seleção usadas em Juros e em CDB: aparece só a renda fixa que a pessoa tem
// fundos e ações ficam de fora: não rendem por taxa. Os fundos têm a própria opção na tela de Fundos
function escolhas(h, onde, s = FIXA) {
  if (!TEM.ok) return '<p class="hint">Carregando seus registros…</p>';
  const tem = [...s].filter(k => TEM.por[k] > 0);
  if (!tem.length)
    return `<p class="hint">Você ainda não registrou CDB nem outra renda fixa. <a href="#carteira">Registrar o que já tenho</a></p>`;
  return `<div class="esc">${tem.map(k => `<label><input type="checkbox" data-${onde}="${k}"${letras(h).includes(k) ? ' checked' : ''}><span>${TIPOS[k]}</span><b>${brl(TEM.por[k])}</b></label>`).join('')}</div><p class="hint">Só o que você marcar entra no começo da simulação e passa a render à taxa escolhida. <a href="#carteira">Ver minha carteira</a></p>`;
}
function jaTenho() {
  const k = C.hist + '|' + TEM.ok + JSON.stringify(TEM.por);
  if ($('jtb').dataset.k !== k) {
    $('jtb').dataset.k = k;
    const a = document.activeElement?.dataset?.jx;
    $('jtb').innerHTML = escolhas(C.hist, 'jx');
    if (a) $('jtb').querySelector(`[data-jx=${a}]`)?.focus();
  }
}
function render() {
  C = S.cen[S.cur];
  controles();
  jaTenho();
  const nr = chaves().filter(a => ler(jLista()[a]) != null).length,
    rj = ler(jMes() ? C.rjm : C.rj, 1);
  $('ob1').textContent = TEM.ok && jaDe(C.hist) ? brl(jaDe(C.hist)) : '';
  $('ob2').textContent = [
    rj > 0 ? pct(rj) + (jMes() ? ' ao mês' : '') : '',
    nr ? nr + (nr > 1 ? ' reajustes' : ' reajuste') : '',
    ler(C.inf, 1) > 0 ? 'inflação ' + pct(ler(C.inf, 1)) : '',
  ]
    .filter(Boolean)
    .join(' · ');
  const v = avaliar(C);
  IDS.forEach(i => {
    const e = $(i);
    if (e.tagName === 'INPUT') {
      e.closest('.f').classList.toggle('bad', !!v.bad[i]);
      e.setAttribute('aria-invalid', !!v.bad[i]);
    }
  });
  $('err').textContent = v.erro;
  nAnos = v.lim || nAnos;
  if (document.activeElement !== $('rj')) $('rj').value = jMes() ? C.rjm : C.rj;
  years('', jLista(), v.lim, jMes());
  if (!v.erro) {
    R = v.R;
    results();
    draw();
    table();
  }
  comparar();
  save();
}
function fill() {
  C = S.cen[S.cur];
  sig[''] = '';
  IDS.forEach(i => ($(i).value = C[i]));
  render();
  dvTela();
  dizBase();
}
