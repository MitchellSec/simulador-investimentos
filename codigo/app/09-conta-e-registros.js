// Conta na nuvem, gravação dos registros e resumo da carteira

/* ---------- minha carteira ---------- */
// Quatro listas privadas da pessoa. "base" é o formato antigo (um total por fundo) e entra como compra sem data.
/* conta na nuvem: só no site, onde config.js define NUVEM. O banco (PostgreSQL) só deixa cada pessoa ver as próprias linhas. */
const NV = window.NUVEM?.url ? window.NUVEM : null,
  SK = 'juros-sessao';
// "Manter conectado" desligado: a conta fica só nesta aba, some ao fechar, e nada dela é copiado para o aparelho
const manter = () => {
    try {
      return sessionStorage.getItem('juros-so-agora') !== '1';
    } catch {
      return true;
    }
  },
  guardaEm = (k, v) => {
    const [a, b] = manter() ? [localStorage, sessionStorage] : [sessionStorage, localStorage];
    b.removeItem(k);
    v == null ? a.removeItem(k) : a.setItem(k, v);
  },
  leDe = k => sessionStorage.getItem(k) ?? localStorage.getItem(k);
let ses = null;
const lerSes = () => {
  try {
    const x = JSON.parse(leDe(SK));
    return x?.r && x.id ? x : null;
  } catch {
    return null;
  }
};
if (NV) ses = lerSes();
const guardaSes = x => {
  ses = x;
  try {
    guardaEm(SK, x && JSON.stringify(x));
  } catch {}
};
const nvSessao = j =>
  guardaSes({ a: j.access_token, r: j.refresh_token, id: j.user.id, ate: Date.now() + (j.expires_in - 60) * 1000 });
// falha de rede fica marcada, para não ser confundida com um pedido recusado
const nvRede = (u, o) =>
  fetch(u, { ...o, signal: AbortSignal.timeout(12000) }).catch(() => {
    throw Object.assign(Error('rede'), { rede: true });
  });
async function nvTroca(tipo, corpo) {
  const r = await nvRede(`${NV.url}/auth/v1/token?grant_type=${tipo}`, {
    method: 'POST',
    headers: { apikey: NV.chave, 'Content-Type': 'application/json' },
    body: JSON.stringify(corpo),
  });
  if (!r.ok) throw Object.assign(Error('login'), { status: r.status });
  const j = await r.json();
  nvSessao(j);
  const f = j.user.user_metadata?.picture || j.user.user_metadata?.avatar_url;
  if (f && perfil && perfil.foto !== f) {
    perfil.foto = String(f);
    try {
      guardaEm('juros-perfil', JSON.stringify(perfil));
    } catch {}
    poeFoto();
  } // quem já tinha entrado também passa a ver a foto
}
let nvReno = null;
async function nvChave() {
  const x = lerSes();
  if (x && x.id === ses?.id) ses = x;
  if (!ses) throw Error('sem sessão');
  if (ses.ate > Date.now()) return ses.a; // outra aba pode já ter renovado
  nvReno ??= nvTroca('refresh_token', { refresh_token: ses.r }).finally(() => (nvReno = null));
  try {
    await nvReno;
  } catch (e) {
    if (e.status === 400 || e.status === 401 || e.status === 403)
      sair('Sua sessão terminou. Entre de novo para ver seus dados.', true);
    throw e;
  }
  return ses.a;
}
async function nv(metodo, caminho, corpo, prefer) {
  const r = await nvRede(NV.url + '/rest/v1/' + caminho, {
    method: metodo,
    headers: {
      apikey: NV.chave,
      Authorization: 'Bearer ' + (await nvChave()),
      'Content-Type': 'application/json',
      ...(prefer ? { Prefer: prefer } : {}),
    },
    body: corpo && JSON.stringify(corpo),
  });
  if (!r.ok) throw Object.assign(Error('nuvem'), { status: r.status });
  const t = await r.text();
  return t ? JSON.parse(t) : null;
}
let nvUlt = 0;
const BRUTO = {};
async function nvCarrega() {
  const dono = ses.id,
    l = [];
  try {
    await offEnvia();
    for (let i = 0; ; i += 1000) {
      const p = await nv('GET', `registros?select=lista,id,dados&order=lista,id&limit=1000&offset=${i}`);
      l.push(...p);
      if (p.length < 1000) break;
    }
  } catch (e) {
    if (e.rede && ses?.id === dono) offModo(true);
    throw e;
  }
  if (ses?.id !== dono) throw Error('outra conta');
  LISTAS.forEach(k => {
    BRUTO[k] = new Map(l.filter(x => x.lista === k).map(x => [x.id, x.dados]));
  });
  await offPorCima(dono); // o que a pessoa mudou enquanto a lista vinha
  if (ses?.id !== dono) throw Error('outra conta');
  LISTAS.forEach(k => enche(k, [...BRUTO[k]]));
  nvUlt = Date.now();
  offModo(false);
  offGuarda();
}
const nvCol = k => ({
  doc: id => ({ set: d => nvMuda(k, [[id, d]]), delete: () => nvMuda(k, [[id, null]]) }),
});
async function nvLiga() {
  $('cst').textContent = $('hst').textContent = 'Carregando seus dados…';
  $('hst').hidden = false;
  pronto = false;
  const dono = ses.id,
    vem = nvCarrega().then(
      () => 'ok',
      () => 'erro',
    ),
    copia = offCopia(dono);
  // internet ruim ou sem internet: abre com a cópia deste aparelho e atualiza depois, se der
  let r = await Promise.race([vem, new Promise(f => setTimeout(f, 4000, 'lento'))]);
  if (r !== 'ok') {
    const c = await copia;
    if (c && ses?.id === dono && (r === 'erro' || !nvUlt)) {
      nvUlt = c.em || 0;
      c.l.forEach(([k, l]) => LISTAS.includes(k) && (BRUTO[k] = new Map(l)));
      LISTAS.forEach(k => (BRUTO[k] ??= new Map()));
      await offPorCima(dono);
      LISTAS.forEach(k => enche(k, [...BRUTO[k]]));
      if (r === 'lento') vem.then(x => x === 'ok' && ses?.id === dono && carteira());
      offModo(true);
    } else if (r === 'lento') r = await vem;
    if (!ses) return false;
    if (!c && r !== 'ok') {
      $('cst').textContent = $('hst').textContent = 'Sem conexão com seus dados. Recarregue a página.';
      return false;
    }
  }
  $('hst').hidden = true;
  COLS = Object.fromEntries(LISTAS.map(k => [k, nvCol(k)]));
  pronto = true;
  $('cst').textContent = '';
  ['gv', 'lval', 'sv', 'sq'].forEach(i => ($(i).value = ''));
  formularios();
  carteira();
  verPerfil();
  sobra();
  guiaTalvez();
  return true;
}
// O que foi registrado sem login pode ser de outra pessoa que usa o mesmo aparelho: só entra na conta se a pessoa confirmar.
function sobra() {
  const n =
    ses && COLS
      ? soma(['base', 'compras', 'proventos', 'guardado', 'despesas'], k => Object.keys(loc(k)).length) +
        Object.keys(loc('config')).filter(i => i !== 'google' && i !== 'foto' && !i.startsWith('px-')).length
      : 0;
  $('jb').hidden = !n || S.b.nao === ses?.id;
  if (n)
    $('jbt').textContent =
      `Este navegador tem ${n} ${n > 1 ? 'registros feitos' : 'registro feito'} sem login. ${n > 1 ? 'São seus' : 'É seu'}? Se for, traga para a conta ${perfil?.email || ''}.`;
}
$('jbs').onclick = async () => {
  $('jbs').disabled = true;
  for (const k of LISTAS)
    for (const [i, o] of Object.entries(loc(k)))
      try {
        if ((k !== 'config' && ler1[k](i, o) && !STO[k].has(i)) || (k === 'config' && i !== 'google' && !STO[k].has(i)))
          await COLS[k].doc(i).set(o);
        delete loc(k)[i];
        save();
      } catch {}
  $('jbs').disabled = false;
  formularios();
  sobra();
  if (!$('jb').hidden) $('jbt').textContent = 'Alguns registros não foram trazidos. Tente de novo.';
};
$('jbn').onclick = () => {
  S.b.nao = ses.id;
  save();
  sobra();
};
addEventListener('visibilitychange', () => {
  if (!document.hidden && COLS && ses && Date.now() - nvUlt > 6e4) nvCarrega().then(carteira, () => {});
});
const tipoDe = o =>
  typeof o.tp === 'string' && o.tp.length === 1 && (FIXA + 'a').includes(o.tp)
    ? o.tp
    : /cdb|rdb|caixinha/i.test(o.n)
      ? 'c'
      : /lci|lca/i.test(o.n)
        ? 'l'
        : /tesouro|selic/i.test(o.n)
          ? 't'
          : /poupan/i.test(o.n)
            ? 'p'
            : 'j';
const CATS = {
  mor: 'Moradia',
  con: 'Contas da casa',
  mer: 'Mercado',
  com: 'Comer fora',
  tra: 'Transporte',
  sau: 'Saúde',
  est: 'Estudos',
  ass: 'Assinaturas',
  cpr: 'Compras',
  laz: 'Lazer',
  div: 'Dívidas',
  out: 'Outros',
};
const LISTAS = ['base', 'compras', 'proventos', 'guardado', 'config', 'despesas'],
  STO = Object.fromEntries(LISTAS.map(k => [k, new Map()]));
let COLS = null,
  CART = new Map(),
  pronto = false,
  edit = null,
  tudoP = false,
  dataMexida = false;
const valida = t => /^[A-Z]{4}\d{1,2}$/.test(t),
  dataOk = d => /^\d{4}-\d{2}-\d{2}$/.test(d),
  novoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const ler1 = {
  base: (id, o) =>
    valida(id) && +o.q > 0
      ? { t: id, q: Math.floor(+o.q), pm: +o.pm || 0, p: +o.p || 0, d12: +o.d12 || 0, tipo: 'FII' }
      : null,
  compras: (id, o) =>
    valida(o.t) && +o.q > 0 && dataOk(o.data)
      ? {
          id,
          t: o.t,
          tp: o.tp === 'V' ? 'V' : 'C',
          q: Math.floor(+o.q),
          v: +o.v || 0,
          data: o.data,
          p: +o.p || 0,
          d12: +o.d12 || 0,
        }
      : null,
  proventos: (id, o) => (valida(o.t) && +o.v > 0 && dataOk(o.data) ? { id, t: o.t, v: +o.v, data: o.data } : null),
  // tp 'a': ação ou ETF. v é o que a pessoa pagou; p é o preço que ela digitou, no dia em
  guardado: (id, o) =>
    o.tp === 'a'
      ? valida(o.n) && Math.floor(+o.q) > 0 && +o.pm > 0 && +o.p > 0 && dataOk(o.data)
        ? {
            id,
            tp: 'a',
            n: o.n,
            q: Math.floor(+o.q),
            pm: +o.pm,
            p: +o.p,
            em: dataOk(o.em) ? o.em : o.data,
            v: Math.round(Math.floor(+o.q) * +o.pm * 100) / 100,
            data: o.data,
            tx: 0,
            rs: [],
          }
        : null
      : +o.v > 0 && +o.tx >= 0 && dataOk(o.data)
        ? {
            id,
            tp: tipoDe(o),
            n: String(o.n || '').slice(0, 30),
            v: +o.v,
            data: o.data,
            tx: +o.tx,
            ...(tipoDe(o) !== 'p' && dataOk(o.ven) && o.ven > o.data ? { ven: o.ven } : {}),
            rs: (Array.isArray(o.rs) ? o.rs : [])
              .filter(x => +x?.v > 0 && dataOk(x.data))
              .map(x => ({ v: +x.v, data: x.data }))
              .sort((a, b) => (a.data < b.data ? -1 : 1)),
          }
        : null,
  config: (id, o) => ({ ...o }),
  despesas: (id, o) => {
    const rep = ['m', 'p'].includes(o.rep) ? o.rep : 'n',
      x = Math.floor(+o.x) || 0;
    if (!(+o.v > 0) || !dataOk(o.data) || (rep === 'p' && !(x >= 2 && x <= 420))) return null;
    return {
      id,
      n: String(o.n || '').slice(0, 40),
      v: +o.v,
      data: o.data,
      c: CATS[o.c] ? o.c : 'out',
      rep,
      ...(rep === 'p' ? { x } : {}),
      ...(rep === 'm' && /^\d{4}-\d{2}$/.test(o.ate) ? { ate: o.ate } : {}),
      ...(typeof o.cp === 'string' && /^[\w-]{6,40}$/.test(o.cp) ? { cp: o.cp } : {}),
      pg: (Array.isArray(o.pg) ? o.pg : []).filter(m => /^\d{4}-\d{2}$/.test(m)),
    };
  },
};
const enche = (k, pares) => {
  STO[k] = new Map(pares.map(([id, o]) => [id, ler1[k](id, o || {})]).filter(([, o]) => o));
};
const loc = k => (k === 'base' ? S.b.cart : (S.b.loc[k] ??= {}));
function doLocal() {
  LISTAS.forEach(k => enche(k, Object.entries(loc(k))));
}
async function grava(k, id, o) {
  const { id: _, ...d } = o;
  if (COLS) await COLS[k].doc(id).set(d);
  else {
    loc(k)[id] = d;
    save();
    doLocal();
    carteira();
  }
}
async function apaga(k, id) {
  if (COLS) await COLS[k].doc(id).delete();
  else {
    delete loc(k)[id];
    save();
    doLocal();
    carteira();
  }
}
async function ligar() {
  if (NV && ses) return nvLiga();
  const local = () => {
    if (COLS || pronto) return;
    pronto = true;
    doLocal();
    $('cst').textContent = gTem() ? '' : 'Salvo só neste navegador.';
    formularios();
    carteira();
    $('gst').textContent = gTexto();
  };
  const T = setTimeout(local, 10000);
  try {
    const use = window.claude?.use;
    if (!use) throw 0;
    const [db, user] = await Promise.all([use('db'), use('user')]);
    const id = user && (await user.id());
    if (!db || !id) throw 0;
    const cs = Object.fromEntries(
        LISTAS.map(k => [k, db.collection('data/users/' + id + (k === 'base' ? '' : '/lists/' + k))]),
      ),
      chegou = new Set(),
      juntou = new Set();
    LISTAS.forEach(k =>
      cs[k].onSnapshot(
        async s => {
          if (!chegou.has(k) && s.metadata?.fromCache && !s.docs.length) return; // ainda não é a resposta do servidor
          chegou.add(k);
          enche(
            k,
            s.docs.map(d => [d.id, d.data()]),
          );
          if (chegou.size === LISTAS.length) {
            clearTimeout(T);
            const primeira = !COLS;
            COLS = cs;
            pronto = true;
            $('cst').textContent = '';
            if (primeira) {
              formularios();
              $('gst').textContent = gTexto();
            }
            carteira();
            if (primeira)
              for (const x of LISTAS)
                if (!juntou.has(x)) {
                  juntou.add(x); // leva para a conta o que ficou no navegador
                  for (const [i, o] of Object.entries(loc(x)))
                    try {
                      if (ler1[x](i, o) && !STO[x].has(i)) await cs[x].doc(i).set(o);
                      delete loc(x)[i];
                      save();
                    } catch {}
                }
          }
        },
        () => {
          if (!COLS) {
            clearTimeout(T);
            local();
          } else $('cst').textContent = 'Sem conexão com seus dados. Recarregue a página.';
        },
      ),
    );
  } catch {
    clearTimeout(T);
    local();
  }
}
const achar = t =>
  ativos().find(a => a.t === t) || STO.base.get(t) || [...STO.compras.values()].find(c => c.t === t && c.p > 0);
const hojeP = t => {
  const a = achar(t);
  return a ? (meuP(a) ?? a.p) : 0;
};
const ops = () => [
  ...[...STO.base.values()].map(b => ({ id: b.t, base: true, t: b.t, tp: 'C', q: b.q, v: b.pm, data: '' })),
  ...STO.compras.values(),
];
// Percorre as operações em ordem; venda não muda o preço médio
/* Quanto a pessoa colocou e ainda está investido, por tipo. Resgate sai do que foi colocado; o que já rendeu não conta.
   É diferente de quanto vale hoje, que usa o preço de mercado e os juros. */
function investido(fundos, G) {
  const c2 = x => Math.round(x * 100) / 100,
    por = { f: c2(fundos) };
  for (const g of G) if (valeHoje(g) >= 0.005) por[g.tp] = c2((por[g.tp] || 0) + Math.max(0, g.v - resgatado(g)));
  return { por, total: c2(soma(Object.values(por), x => x)) };
}
function posicoes(l) {
  const m = new Map();
  let falta = null;
  [...l]
    .sort((a, b) => (a.data < b.data ? -1 : a.data > b.data ? 1 : a.tp < b.tp ? -1 : a.tp > b.tp ? 1 : 0))
    .forEach(o => {
      const c = m.get(o.t) || { t: o.t, q: 0, pm: 0 };
      if (o.tp === 'C') {
        c.pm = (c.q * c.pm + o.q * o.v) / (c.q + o.q);
        c.q += o.q;
      } else {
        if (o.q > c.q) falta = o.t;
        c.q = Math.max(0, c.q - o.q);
      }
      m.set(o.t, c);
    });
  return { m: new Map([...m].filter(([, c]) => c.q > 0)), falta };
}
const cotas = n => nc(n) + (n === 1 ? ' cota' : ' cotas');
function fundos(sel, extra) {
  const l = [...ativos()];
  [
    ...STO.base.keys(),
    ...[...STO.compras.values()].map(c => c.t),
    ...[...STO.proventos.values()].map(c => c.t),
  ].forEach(t => {
    if (!l.some(a => a.t === t)) {
      const a = achar(t);
      l.push({ t, p: a?.p || 0, d12: a?.d12 || 0 });
    }
  });
  // os que a pessoa tem primeiro, depois em ordem alfabética
  l.sort((a, b) => CART.has(b.t) - CART.has(a.t) || a.t.localeCompare(b.t));
  const s = $(sel),
    v = s.value,
    h = l
      .map(
        a =>
          `<option value="${esc(a.t)}">${esc(a.t)}${a.n ? ', ' + esc(a.n) : ''}${extra || !a.p ? '' : ', ' + brl(meuP(a) ?? a.p)}</option>`,
      )
      .join('');
  if (s.dataset.h !== h) {
    s.innerHTML = h;
    s.dataset.h = h;
    if (l.some(a => a.t === v)) s.value = v;
  }
}
function dica() {
  const t = $('csel').value,
    c = CART.get(t),
    q = ler($('cq').value),
    v = ler($('cv').value),
    vd = $('cop').value === 'V';
  let m = c ? `Você tem ${cotas(c.q)} de ${t}, com preço médio de ${brl(c.pm)}.` : '';
  if (q > 0 && v > 0) m += ` ${vd ? 'Total da venda' : 'Total da compra'}: ${brl(q * v)}.`;
  if (!edit && vd && c && v > 0 && q > 0 && q <= c.q && c.pm > 0) {
    const g = cent(q * (v - c.pm));
    m +=
      g > 0
        ? ` Lucro de ${brl(g)}. Imposto estimado: ${brl(cent(g * IR_FII))}.`
        : g < 0
          ? ` Prejuízo de ${brl(-g)}, que abate o imposto das próximas vendas com lucro.`
          : '';
  }
  if (!edit && !vd && c && Number.isInteger(q) && q > 0 && v > 0)
    m += ` O preço médio passa a ${brl((c.q * c.pm + q * v) / (c.q + q))}.`;
  $('cht').textContent = m;
}
function modo(id) {
  edit = id;
  const o = id && ops().find(x => x.id === id);
  dataMexida = !!o;
  $('ce').textContent = '';
  if (o) {
    $('cop').value = o.tp;
    $('csel').value = o.t;
    $('cda').value = o.data || hoje();
    $('cq').value = o.q;
    $('cv').value = num(o.v);
  } else {
    $('cop').value = 'C';
    $('cda').value = hoje();
    $('cq').value = '';
    $('cv').value = hojeP($('csel').value) ? num(hojeP($('csel').value)) : '';
  }
  titulo();
  dica();
}
function titulo() {
  const n = $('cop').value === 'V' ? 'venda' : 'compra';
  $('ch').textContent = (edit ? 'Editar ' : 'Registrar ') + n;
  $('cs').textContent = 'Salvar ' + n;
  $('cc').hidden = !edit;
}
const sinal = v => (v >= 0.005 ? '+ ' : v <= -0.005 ? '− ' : '') + brl(Math.abs(v)),
  cl = v => (v >= 0.005 ? 'up' : v <= -0.005 ? 'dn' : ''),
  soma = (l, f) => l.reduce((t, x) => t + f(x), 0);
const datasDesc = (a, b) => (a.data < b.data ? 1 : a.data > b.data ? -1 : 0);
function carteira() {
  CART = posicoes(ops()).m;
  fundos('csel');
  fundos('psel', true);
  if (!dataMexida && !edit) $('cda').value = hoje();
  if (!$('cv').value && !$('cq').value && !edit && hojeP($('csel').value)) $('cv').value = num(hojeP($('csel').value));
  ['cs', 'psv'].forEach(i => ($(i).disabled = !pronto));
  dica();
  const H = [...CART.values()]
    .map(c => {
      const a = achar(c.t) || { t: c.t, d12: 0 },
        p = hojeP(c.t) || c.pm,
        d = meuD(a) ?? a.d12;
      return {
        ...c,
        p,
        vale: c.q * p,
        pago: c.q * c.pm,
        renda: (c.q * d) / 12,
        rec: soma(
          [...STO.proventos.values()].filter(x => x.t === c.t),
          x => x.v,
        ),
      };
    })
    .sort((x, y) => y.vale - x.vale);
  $('cr').hidden = !H.length;
  const vale = soma(H, h => h.vale),
    pago = soma(H, h => h.pago),
    renda = soma(H, h => h.renda),
    r = vale - pago,
    rec = soma([...STO.proventos.values()], x => x.v);
  const G = [...STO.guardado.values()],
    GJ = G.filter(g => g.tp !== 'a'),
    c2 = x => Math.round(x * 100) / 100,
    por = Object.fromEntries(
      [...(FIXA + 'a')].map(k => [
        k,
        c2(
          soma(
            G.filter(g => g.tp === k),
            g => c2(valeHoje(g)),
          ),
        ),
      ]),
    ),
    gv = soma(Object.values(por), x => x);
  TEM = {
    por: { ...por, f: c2(vale) },
    fii: c2(vale),
    jur: c2(gv - por.a),
    ac: por.a,
    vale: c2(c2(vale) + c2(gv)),
    pago,
    inv: investido(pago, G),
    dep: soma(GJ, x => x.v),
    resg: soma(GJ, resgatado),
    cotas: soma(H, h => h.q),
    fundos: H.length,
    rf: vale ? renda / vale : 0,
    ok: pronto,
  };
  if (pronto) {
    if (S.cen.some(c => jaDe(c.hist) > 0 || c.hist !== '0')) render();
    else jaTenho();
    if (TX) rendaFixa();
    bolsa();
  }
  if (H.length) {
    $('ctot').textContent = brl(renda);
    // data do preço mais antigo entre os fundos que a pessoa tem: mostra se ele parou de se atualizar
    const dPreco = H.map(h => {
      const o = S.b.pr[h.t],
        x = achar(h.t);
      return ler(o?.bp) > 0 ? o.em : x?.em ? iso(x.em) : BD.ativos.includes(x) ? BD.consultado : '';
    })
      .filter(Boolean)
      .sort()[0];
    $('cg').textContent = `São ${brl(renda * 12)} por ano.`;
    $('cfig').innerHTML =
      `<div><span>Vale hoje${dPreco ? `, preço de ${dia2(dPreco)}` : ''}</span><b>${brl(vale)}</b></div><div><span>Você pagou</span><b>${brl(pago)}</b></div><div><span>Resultado</span><b class="${cl(r)}">${sinal(r)}${pago ? ` <span style="white-space:nowrap">(${pct(Math.round((r / pago) * 1e4) / 100).replace('-', '−')})</span>` : ''}</b></div><div><span>Já recebeu</span><b>${brl(rec)}</b></div><div><span>Rende ao ano</span><b>${vale ? pct(Math.round(((renda * 12) / vale) * 1e4) / 100) : '0%'}</b></div>`;
  }
  $('cl').innerHTML = H.map(h => {
    const f = vale ? (h.vale / vale) * 100 : 0,
      x = h.vale - h.pago,
      t = esc(h.t),
      so = H.length === 1; // com um fundo só, o total acima já diz o resto
    return `<div class="h"><b>${t}</b><b>${brl(h.vale)}</b>${so ? '' : `<div class="bar"><i style="width:${f}%"></i></div>`}
<div class="un"><span>1 cota hoje<b>${brl(h.p)}</b></span><span>Preço médio pago<b>${brl(h.pm)}</b></span><span>Quantidade<b>${cotas(h.q)}</b></span></div>
${so ? '' : `<p>${pct(Math.round(f * 10) / 10)} da carteira. Rende <strong>${brl(h.renda)}</strong> por mês${h.rec ? `, já pagou <strong>${brl(h.rec)}</strong>` : ''}</p><p>Resultado <strong class="${cl(x)}">${sinal(x)}</strong></p>`}
<div class="row"><button type="button" class="lnk" data-e="${t}">Comprar mais</button><button type="button" class="lnk" data-pr="${t}">Atualizar preço</button></div></div>`;
  }).join('');
  avCuida();
  if (!$('trilha').hidden) trilha();
  baseia();
  meta(renda);
  lembrete();
  proventos();
  historico();
  poeNome();
  editaPerfil();
  if (!$('mper').hidden) perfilMenu();
}
