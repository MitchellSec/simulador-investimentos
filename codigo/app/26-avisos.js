// Avisos no celular

/* ---------- avisos no celular ----------
   A escolha vale para este aparelho. O app Android recebe a lista pronta e agenda aqui mesmo; nada vai para servidor. */
const AVK = 'rendario-avisos',
  AVT = {
    c: 'Contas, um dia antes',
    v: 'Vencimento de CDB, LCI, LCA e Tesouro',
    i: 'Imposto da venda de fundos',
    d: 'Depósito do mês',
    s: 'Anotar os gastos, toda semana',
  },
  SEM = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const avLe = () => {
    try {
      const o = JSON.parse(localStorage.getItem(AVK));
      return o && typeof o === 'object' ? o : {};
    } catch {
      return {};
    }
  },
  avLiga = o => Object.keys(AVT).some(k => o[k]),
  avPode = () => !!NAT && APP >= 5;
function avLista(o) {
  const h = hoje(),
    m0 = h.slice(0, 7),
    l = STO.config.get('lembrete'),
    D = [...STO.despesas.values()],
    G = [...STO.guardado.values()],
    b = new Date();
  const contas = !o.c
    ? []
    : [0, 1, 2].flatMap(k => {
        const m = mesMais(m0, k);
        return despesasDoMes(D, m)
          .filter(d => d.quando > h && !d.pg.includes(m))
          .map(d => ({ n: nomeD(d), quando: d.quando }));
      });
  return listaAvisos({
    agora: Date.now(),
    hora: o.h,
    contas,
    venc: o.v
      ? G.filter(x => x.ven && x.ven >= h && valeHoje(x) >= 0.005).map(x => ({ n: x.n || nomeTp(x), ven: x.ven }))
      : [],
    ir: o.i ? irFalta().map(x => x.m) : [],
    deposito:
      o.d && +l?.dia
        ? {
            hora: l.hora,
            dias: [0, 1, 2]
              .map(k => iso(noMes(+l.dia, b.getFullYear(), b.getMonth() + k)))
              .filter(d => l.feito !== d.slice(0, 7)),
          }
        : null,
    semana: o.s ? +o.sd || 0 : null,
  });
}
let avT2,
  avUlt = null;
async function avManda(pedir) {
  const o = avLe(),
    L = perfil && pronto ? avLista(o) : [],
    j = JSON.stringify(L);
  if (!pedir && j === avUlt) return { ok: '1' };
  const r = await NAT('avisar', { itens: L, pedir: !!pedir });
  if (!r.erro) avUlt = j;
  return { ...r, L };
}
// a cada mudança nos registros, refaz a lista depois de um instante
function avCuida() {
  if (!avPode() || !pronto || (perfil && !COLS)) return;
  clearTimeout(avT2);
  avT2 = setTimeout(() => {
    if (avUlt === null && !avLiga(avLe())) return;
    avManda();
  }, 1500);
}
function avTela() {
  const o = avLe(),
    p = avPode(),
    s = !!perfil;
  $('avf').hidden = !p || !s;
  $('avn').hidden = p && s;
  if (!p)
    $('avn').innerHTML = NAT
      ? 'Os avisos precisam do app 1.4. <a href="rendario.apk">Baixar a versão nova</a>'
      : 'Os avisos funcionam no app para Android. <a href="#baixar">Baixar o app</a>. No computador e no iPhone, use o lembrete na Google Agenda.';
  else if (!s) $('avn').textContent = 'Entre na sua conta para receber avisos: sem ela, os registros somem ao fechar.';
  for (const k in AVT) $('av-' + k).checked = !!o[k];
  $('av-h').value = /^\d\d:\d\d$/.test(o.h) ? o.h : '09:00';
  $('av-sd').value = o.sd ?? 0;
  avDica();
}
function avDica() {
  $('av-sw').hidden = !$('av-s').checked;
  $('av-dl').hidden = !$('av-d').checked || !!+STO.config.get('lembrete')?.dia;
}
$('av-l').innerHTML = Object.entries(AVT)
  .map(([k, n]) => `<label><input type="checkbox" id="av-${k}"><span>${n}</span></label>`)
  .join('');
$('av-sd').innerHTML = SEM.map((n, i) => `<option value="${i}">${n}</option>`).join('');
$('avf').addEventListener('change', () => {
  avDica();
  $('av-m').textContent = '';
});
$('avf').addEventListener('submit', async e => {
  e.preventDefault();
  const o = { h: $('av-h').value || '09:00', sd: +$('av-sd').value };
  for (const k in AVT) o[k] = $('av-' + k).checked ? 1 : 0;
  try {
    localStorage.setItem(AVK, JSON.stringify(o));
  } catch {
    return ($('av-m').textContent = 'Este aparelho não deixou salvar a escolha.');
  }
  $('av-b').disabled = true;
  const r = await avManda(avLiga(o));
  $('av-b').disabled = false;
  $('av-t').hidden = !avLiga(o) || !r.ok;
  const a = r.L?.[0],
    M = $('av-m');
  if (r.erro) M.textContent = 'Não consegui ligar os avisos. Tente de novo.';
  else if (!avLiga(o)) M.textContent = 'Avisos desligados.';
  else if (r.negado)
    M.textContent =
      'O Android está bloqueando os avisos. Abra as configurações do celular, em Apps, Rendário, Notificações, e permita.';
  else {
    const q = a && new Date(a.q);
    M.textContent = a
      ? `Avisos ligados. O próximo é "${a.t}", ${dia2(iso(q))} às ${hm(q)}.`
      : 'Avisos ligados. Ainda não há nada para avisar: registre contas ou vencimentos.';
  }
});
$('av-t').onclick = async () => {
  const r = await NAT('testar');
  if (!r.ok)
    $('av-m').textContent =
      'O Android está bloqueando os avisos. Permita nas configurações do celular, em Apps, Rendário, Notificações.';
};
