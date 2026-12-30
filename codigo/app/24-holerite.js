// Ler holerite: preenche o salário com o valor líquido, ou soma como renda extra quando é 13º, férias e outros

const HO_TIPO = { men: 'Salário do mês', 13: '13º salário', fer: 'Férias', adi: 'Adiantamento', plr: 'Participação nos lucros', res: 'Rescisão' };
let hoR = null;
const hoDiz = t => {
  $('hom').textContent = t || '';
  $('hom').hidden = !t;
};
const hoFecha = () => {
  hoR = null;
  $('hop').hidden = true;
  $('hoa').parentNode.hidden = false;
  semCamada('hop');
};
async function holerite(a) {
  if (cpLendo || !a) return;
  if (!NV) return hoDiz('Esta é a cópia de teste. A leitura de holerite funciona no site e no app.');
  if (a.size > 15e6) return hoDiz('Esse arquivo passa de 15 MB. Envie um print do holerite.');
  cpLendo = true;
  hoDiz('Lendo o holerite… A primeira vez demora um pouco mais.');
  try {
    const h = lerHolerite(await leArquivo(a));
    if (h && (h.liq || h.bruto)) {
      hoDiz('');
      holeriteVe(h);
    } else hoDiz('Não achei os valores nesse arquivo. Envie o holerite inteiro, em PDF ou em um print nítido, ou digite o salário.');
  } catch (e) {
    console.warn(e);
    hoDiz(
      e?.name === 'PasswordException'
        ? 'Esse PDF tem senha. Envie um print do holerite.'
        : navigator.onLine
          ? 'Não consegui abrir esse arquivo. Envie um PDF, uma foto ou um print.'
          : 'Para ler o primeiro arquivo, é preciso internet.',
    );
  }
  cpLendo = false;
}
// Mostra o que foi lido. Nada é salvo antes de a pessoa confirmar.
function holeriteVe(h) {
  hoR = h;
  location.hash = 'perfil-salario';
  const s = salario(),
    q = [
      ['Pagamento', HO_TIPO[h.tipo]],
      ...(h.mes ? [['Mês', nomeMes(h.mes, true)]] : []),
      ...(h.bruto != null ? [['Recebido', '+ ' + brl(h.bruto), 'up']] : []),
      ...(h.desc != null ? [['Descontos', (h.desc ? '− ' : '') + brl(h.desc), h.desc ? 'dn' : '']] : []),
      ...h.itens.map(i => [i.n, '− ' + brl(i.v), 'dn']),
      ...(s && h.tipo === 'men' ? [['Salário de hoje no app', brl(s.v)]] : []),
    ];
  $('hoq').innerHTML = q.map(([a, v, c]) => `<div><span>${a}</span><b class="${c || ''}">${v}</b></div>`).join('');
  $('hoi').textContent = h.certo
    ? 'A conta fechou: recebido menos descontos dá o valor líquido.'
    : h.liq
      ? 'Confira o valor líquido: a conta do holerite não fechou com o que consegui ler.'
      : 'Não achei o valor líquido. Digite o que caiu na sua conta.';
  $('hol').value = h.liq ? num(h.liq) : '';
  $('hoe').textContent = '';
  const men = h.tipo === 'men';
  $('hos').textContent = men ? 'Usar como salário' : 'Somar como renda extra';
  $('hox').textContent = men ? 'Somar como renda extra' : 'Usar como salário';
  $('hoa').parentNode.hidden = true;
  $('hop').hidden = false;
  setTimeout(() => {
    camada('hop', hoFecha);
    $('hop').scrollIntoView({ block: 'start' });
    $('hoh').focus({ preventScroll: true });
  }, 80);
}
async function hoSalva(comoSalario) {
  const h = hoR,
    v = ler($('hol').value),
    diz = t => ($('hoe').textContent = t);
  if (!h || !pronto || $('hos').disabled) return;
  if (!(v > 0) || v > 1e8) return diz('Informe o valor líquido, como 700,00.');
  diz('');
  $('hos').disabled = $('hox').disabled = true;
  try {
    if (comoSalario) {
      const o = STO.config.get('salario'),
        s = salario(),
        // mantém o jeito de guardar que a pessoa já escolheu
        novo = s && (s.u === 'p' || s.q <= v) ? { v: cent(v), q: s.q, u: s.u } : { v: cent(v), q: ideal(v), u: 'p' },
        poe = async x => {
          await (x ? grava('config', 'salario', x) : apaga('config', 'salario'));
          $('sv').value = x ? num(+x.v) : '';
          $('su').value = x?.u === 'r' ? 'r' : 'p';
          $('sq').value = x ? (x.u === 'r' ? num(+x.q) : String(x.q).replace('.', ',')) : '';
          baseia(true);
          contaSal();
        };
      await poe(novo);
      hoFecha();
      fechaForm('slf');
      $('sok').textContent = `Pronto. Seu salário é ${brl(novo.v)}, e as calculadoras já usam esse valor.`;
      $('sok').hidden = false;
      avisa('Salário atualizado pelo holerite.', () => {
        $('sok').hidden = true;
        return poe(o);
      });
    } else {
      const m = h.mes >= dMin && h.mes <= dMax() ? h.mes : hoje().slice(0, 7),
        // o mesmo holerite lido duas vezes não soma em dobro
        id = `ex-hol-${m}-${h.tipo}`,
        velho = STO.config.get(id);
      await grava('config', id, { v: cent(v), n: HO_TIPO[h.tipo], data: m === hoje().slice(0, 7) ? hoje() : m + '-01' });
      hoFecha();
      dM = m;
      despesas();
      // fechar a conferência volta um passo no histórico; só depois disso dá para trocar de tela
      setTimeout(() => (location.hash = 'despesas'), 120);
      avisa(`${HO_TIPO[h.tipo]}: ${brl(v)} em ${nomeMes(m)}.`, () => (velho ? grava('config', id, velho) : apaga('config', id)));
    }
  } catch {
    diz('Não consegui salvar. Tente de novo.');
  }
  $('hos').disabled = $('hox').disabled = false;
}
$('hoa').onclick = () => $('hof').click();
$('hof').onchange = e => {
  const f = e.target.files[0];
  e.target.value = '';
  holerite(f);
};
$('hov').addEventListener('submit', e => {
  e.preventDefault();
  hoSalva(hoR?.tipo === 'men');
});
$('hox').onclick = () => hoSalva(hoR?.tipo !== 'men');
$('hoc').onclick = hoFecha;
