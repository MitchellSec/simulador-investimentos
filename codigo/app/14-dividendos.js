// Dividendos recebidos

/* rendimentos recebidos */
function sugere() {
  const t = $('psel').value,
    a = ativos().find(x => x.t === t),
    c = CART.get(t);
  $('pht').textContent = '';
  $('pva').value = '';
  $('pda').value = hoje();
  if (!a?.ult || !c) return;
  const d = String(a.pag || '')
    .split('/')
    .reverse()
    .join('-');
  if (dataOk(d) && d <= hoje()) $('pda').value = d;
  $('pva').value = num(c.q * a.ult);
  $('pht').textContent =
    `Sugestão: ${cotas(c.q)} × ${brl3(a.ult)}, o último pagamento. Confira no extrato da corretora.`;
}
$('psel').onchange = sugere;
function proventos() {
  const l = [...STO.proventos.values()].sort(datasDesc),
    h = new Date(),
    M = Array.from({ length: 12 }, (_, i) => iso(new Date(h.getFullYear(), h.getMonth() - 11 + i, 1)).slice(0, 7)),
    V = M.map(m =>
      soma(
        l.filter(x => x.data.startsWith(m)),
        x => x.v,
      ),
    ),
    t12 = soma(V, x => x),
    mx = Math.max(...V),
    com = V.filter(x => x).length;
  $('pfig').innerHTML = l.length
    ? `<div><span>Últimos 12 meses</span><b>${brl(t12)}</b></div><div><span>Média dos meses com pagamento</span><b>${brl(com ? t12 / com : 0)}</b></div><div><span>Total recebido</span><b>${brl(soma(l, x => x.v))}</b></div>`
    : pronto
      ? '<p class="vz">Nada registrado ainda. Quando um dividendo cair na conta, anote aqui para ver sua renda real mês a mês.</p>'
      : '';
  $('plm').hidden = l.length <= 3;
  $('plm').textContent = tudoP ? 'Mostrar menos' : 'Mostrar todos';
  $('pgr').hidden = !mx;
  const nomes = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  $('pbar').innerHTML = V.map(
    v =>
      `<div>${v ? `<span>${v < 100 ? num(v).replace(/,00$/, '') : short(Math.round(v))}</span>` : ''}<i style="height:${mx ? (v / mx) * 85 : 0}%"></i></div>`,
  ).join('');
  $('pax').innerHTML = M.map((m, i) => `<span>${i % 2 ? nomes[+m.slice(5) - 1] : ''}</span>`).join('');
  $('pl').innerHTML = l
    .slice(0, tudoP ? 1e4 : 3)
    .map(
      x =>
        `<div class="li"><b>${esc(x.t)}</b><b class="up">+ ${brl(x.v)}</b><span>${dia2(x.data)}</span>${opc(btn('dq', x.id, 'Editar') + btn('dp', x.id, 'Excluir'), 'dividendo de ' + esc(x.t))}</div>`,
    )
    .join('');
}
let ped = null;
function modoP(id) {
  const o = STO.proventos.get(id);
  ped = o ? id : null;
  $('ph').textContent = o ? 'Editar dividendo' : 'Registrar dividendo';
  $('pc').hidden = !o;
  $('pe').textContent = $('pht').textContent = '';
  if (!o) {
    $('pva').value = '';
    $('pda').value = hoje();
    return;
  }
  if (![...$('psel').options].some(x => x.value === o.t)) $('psel').add(new Option(o.t, o.t));
  $('psel').value = o.t;
  $('pda').value = o.data;
  $('pva').value = num(o.v);
}
$('pc').onclick = () => {
  modoP(null);
  fechaForm('pf');
};
$('pf').addEventListener('submit', async e => {
  e.preventDefault();
  if (!pronto) return;
  const t = $('psel').value,
    d = $('pda').value,
    v = ler($('pva').value),
    E = m => ($('pe').textContent = m);
  if (!t) return E('Escolha um fundo.');
  if (!dataOk(d) || d > hoje()) return E('Escolha a data em que o dinheiro caiu, até hoje.');
  if (!(v > 0) || v > 1e8) return E('Informe quanto recebeu, como 10,74.');
  if ([...STO.proventos.values()].some(x => x.id !== ped && x.t === t && x.data === d && Math.abs(x.v - v) < 0.005))
    return E('Esse dividendo já está registrado.');
  E('');
  $('psv').disabled = true;
  const id = ped || novoId(),
    velho = STO.proventos.get(id);
  try {
    await grava('proventos', id, { t, v, data: d });
    modoP(null);
    velho ? desfazer('pundo', 'Dividendo atualizado.', () => grava('proventos', id, velho)) : desfazer('pundo');
    fechaForm('pf');
  } catch {
    E('Não consegui salvar. Seus dados continuam no formulário, tente de novo.');
  }
  $('psv').disabled = false;
});
$('pl').onclick = async e => {
  const { dq } = e.target.dataset;
  if (dq) {
    modoP(dq);
    foca('pf', 'pva');
    return;
  }
  const id = e.target.dataset.dp,
    o = id && STO.proventos.get(id);
  if (!o) return;
  try {
    await apaga('proventos', id);
    if (ped === id) modoP(null);
    desfazer('pundo', `Dividendo de ${o.t} excluído.`, () => grava('proventos', id, o));
  } catch {
    $('pundo').textContent = 'Não consegui excluir. Tente de novo.';
  }
};
