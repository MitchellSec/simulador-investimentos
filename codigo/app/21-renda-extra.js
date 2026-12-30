// Renda extra do mês: soma ao salário na tela Despesas e no Início

let rxId = null; // qual está sendo editada
const rxFecha = () => {
  rxId = null;
  $('rxf').hidden = true;
  $('rxb').hidden = false;
  semCamada('rxf');
};
function rxAbre(id) {
  const x = extras().find(e => e.id === id);
  rxId = x ? id : null;
  $('rxh').textContent = x ? 'Editar renda extra' : 'Renda extra';
  $('rx-v').value = x ? num(x.v) : '';
  $('rx-n').value = x?.n || '';
  $('rx-d').value = x?.data || (dM === hoje().slice(0, 7) ? hoje() : dM + '-01');
  $('rxe').textContent = '';
  $('rxf').hidden = false;
  $('rxb').hidden = true;
  camada('rxf', rxFecha);
  $('rxf').scrollIntoView({ block: 'center' });
  $('rx-v').focus({ preventScroll: true });
}
function rxLista() {
  const l = pronto ? extras(dM) : [];
  $('rxb').disabled = !pronto;
  $('rxl').hidden = !l.length;
  $('rxl').innerHTML = l.length
    ? `<h3>Renda extra de ${nomeMes(dM)}</h3>` +
      l
        .map(
          x =>
            `<div class="li"><b>${esc(x.n || 'Renda extra')}</b><b class="up">+ ${brl(x.v)}</b><span>${dia2(x.data)}</span>${opc(btn('rxa', x.id, 'Editar') + btn('rxd', x.id, 'Excluir'), esc(x.n || 'renda extra'))}</div>`,
        )
        .join('')
    : '';
}
$('rxb').onclick = () => rxAbre();
$('rxv').onclick = () => {
  rxFecha();
  $('rxb').focus({ preventScroll: true });
};
$('rxf').addEventListener('focusout', e => {
  if (e.target.id !== 'rx-v') return;
  const v = ler(e.target.value);
  if (v > 0) e.target.value = num(v);
});
$('rxf').addEventListener('submit', async e => {
  e.preventDefault();
  if (!pronto || $('rxs').disabled) return;
  const v = ler($('rx-v').value),
    data = $('rx-d').value,
    m = data.slice(0, 7),
    diz = t => ($('rxe').textContent = t);
  if (!(v > 0) || v > 1e8) return diz('Informe quanto você ganhou, como 50,00.');
  if (!dataOk(data) || m < dMin || m > dMax()) return diz('Confira a data.');
  diz('');
  const id = rxId || 'ex-' + novoId(),
    velho = rxId && STO.config.get(rxId);
  $('rxs').disabled = true;
  try {
    await grava('config', id, { v: cent(v), n: $('rx-n').value.trim(), data });
    dM = m;
    rxFecha();
    despesas();
    avisa(velho ? 'Renda extra atualizada.' : 'Renda extra somada ao mês.', () => (velho ? grava('config', id, velho) : apaga('config', id)));
  } catch {
    diz('Não consegui salvar. Tente de novo.');
  }
  $('rxs').disabled = false;
});
$('rxl').onclick = async e => {
  const { rxa, rxd } = e.target.dataset;
  if (rxa) return rxAbre(rxa);
  const x = rxd && STO.config.get(rxd);
  if (!x) return;
  try {
    await apaga('config', rxd);
    if (rxId === rxd) rxFecha();
    avisa('Renda extra excluída.', () => grava('config', rxd, x));
  } catch {
    avisa('Não consegui excluir a renda extra.', () => apaga('config', rxd));
    $('avz').lastElementChild.textContent = 'Tentar de novo';
  }
};
