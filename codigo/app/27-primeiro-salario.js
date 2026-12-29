// Trilha do primeiro salário

/* ---------- trilha do primeiro salário: cada passo se marca sozinho quando a pessoa faz ---------- */
const TR = [
  {
    t: 'Informe seu salário',
    d: 'Use o valor que cai na conta. As calculadoras passam a usar quanto você consegue guardar.',
    b: 'Informar salário',
    ok: () => !!salario(),
    v: () => vaiPara('perfil', () => foca('slf', 'sv')),
  },
  {
    t: 'Anote as contas do mês',
    d: 'Comece pelas que se repetem, como passagem, celular e internet. O que sobra é o que dá para planejar.',
    b: 'Anotar uma conta',
    ok: () => STO.despesas.size > 0,
    v: () =>
      vaiPara('desp', () => {
        modoD(null);
        foca('dspf', 'dsp-n');
      }),
  },
  {
    t: 'Monte sua reserva',
    d: () => {
      const t = totM(deM(hoje().slice(0, 7)));
      return `É o dinheiro para emergência, antes de investir em algo que oscila. Muita gente mira em 3 meses de gastos.${t > 0 ? ` Os seus gastos deste mês somam ${brl(t)}: três meses são ${brl(t * 3)}.` : ''}`;
    },
    b: 'Criar a meta',
    ok: () => +STO.config.get('objetivo')?.v > 0,
    v: () =>
      vaiPara('perfil', () => {
        const t = totM(deM(hoje().slice(0, 7)));
        foca('of', 'ov');
        if (t > 0 && !$('ov').value) {
          $('on').value = 'Reserva';
          $('ov').value = num(cent(t * 3));
          $('ov').dispatchEvent(new Event('input', { bubbles: true }));
        }
      }),
  },
  {
    t: 'Veja seus direitos',
    d: 'Jovem aprendiz tem carteira assinada: recebe 13º, férias e FGTS. No contrato de aprendiz, o FGTS é de 2% do salário. Faça a conta com o seu.',
    b: 'Abrir Trabalhista',
    ok: () => !!STO.config.get('trilha')?.dir,
    v: async () => {
      const o = STO.config.get('trilha') || {};
      vaiPara('trabalhista');
      try {
        await grava('config', 'trilha', { ...o, dir: 1 });
      } catch {}
    },
  },
  {
    t: 'Guarde o primeiro valor',
    d: 'Pode ser pouco. Registre aqui o que colocou na caixinha, no CDB ou no Tesouro e veja render.',
    b: 'Registrar depósito',
    ok: () => STO.guardado.size > 0 || ops().length > 0,
    v: () => {
      trocaTipo('c');
      vaiPara('inv', () => {
        modoJ(null);
        foca('jf', 'jv');
      });
    },
  },
  {
    t: 'Crie um lembrete',
    d: 'Escolha um dia perto do pagamento. Guardar antes de gastar é mais fácil.',
    b: 'Criar lembrete',
    ok: () => !!+STO.config.get('lembrete')?.dia,
    v: () => vaiPara('perfil', () => $('lf').scrollIntoView({ block: 'start' })),
  },
];
function trilha() {
  const F = TR.map(x => x.ok()),
    n = F.filter(Boolean).length,
    prox = F.indexOf(false),
    o = STO.config.get('trilha');
  $('trp').textContent =
    n === TR.length ? 'Você completou os 6 passos. Agora é repetir todo mês.' : `${n} de ${TR.length} passos feitos`;
  $('trb').style.width = (n / TR.length) * 100 + '%';
  const h = TR.map(
    (x, i) =>
      `<li class="${F[i] ? 'fe' : i === prox ? 'ag' : ''}"><span class="nu" aria-hidden="true">${F[i] ? '✓' : i + 1}</span><div><h2>${x.t}${F[i] ? '<span class="so">, feito</span>' : ''}</h2>${F[i] ? '' : `<p>${typeof x.d === 'function' ? x.d() : x.d}</p><button type="button" class="${i === prox ? 'go' : 'lnk'}" data-tr="${i}"${pronto ? '' : ' disabled'}>${x.b}</button>`}</div></li>`,
  ).join('');
  if ($('trl').dataset.h !== h) {
    $('trl').innerHTML = h;
    $('trl').dataset.h = h;
  }
  $('itr').hidden = !pronto || n === TR.length || !!o?.fora || (!o && n > 2);
  $('itt').textContent = n
    ? `${n} de ${TR.length} passos. Próximo: ${TR[prox]?.t.toLowerCase() || ''}`
    : 'Seis passos para organizar o dinheiro desde o começo';
}
$('trl').onclick = e => {
  const i = e.target.dataset.tr;
  if (i) TR[i].v();
};
$('itx').onclick = async () => {
  const o = STO.config.get('trilha');
  try {
    await grava('config', 'trilha', { ...o, fora: 1 });
    avisa('Escondido. A trilha continua no seu perfil.', () =>
      o ? grava('config', 'trilha', o) : apaga('config', 'trilha'),
    );
  } catch {}
};
$('ptr').onclick = () => vaiPara('primeiro-salario');
