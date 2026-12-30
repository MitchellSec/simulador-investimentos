// Primeiros passos, apagar conta e Google Agenda

/* primeiros passos: aparece uma vez, para quem entra e ainda não registrou nada */
const GI = d =>
  `<svg viewBox="0 0 24 24" width="84" height="84" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const GUIA = [
  [
    'Simule antes de investir',
    'Em Juros, CDB e Fundos você vê quanto seu dinheiro pode render, com aporte mensal, prazo e taxa do dia.',
    GI('<path d="M4 20V4M4 20h16M8 16v-3M12 16V9M16 16V5"/>'),
  ],
  [
    'Registre o que você já tem',
    'Em Carteira, escolha o tipo, diga quanto e quando. O valor de hoje e o que já rendeu aparecem sozinhos.',
    GI('<path d="M4 8h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM4 8V6a2 2 0 0 1 2-2h10v4M12 11v6M9 14h6"/>'),
  ],
  [
    'Acompanhe sem esquecer',
    'No seu perfil, informe seu salário e crie metas e um lembrete. O olho no topo esconde os valores quando precisar.',
    GI('<path d="M6 9a6 6 0 0 1 12 0c0 6 2 7 2 7H4s2-1 2-7M10 20a2 2 0 0 0 4 0"/>'),
  ],
];
let gPasso = 0,
  gVolta = null;
function guiaMostra() {
  const [t, p, d] = GUIA[gPasso],
    fim = gPasso === GUIA.length - 1;
  $('gi').innerHTML = d;
  $('gut').textContent = t;
  $('gup').textContent = p;
  $('gn').textContent = `${gPasso + 1} de ${GUIA.length}`;
  $('gav').textContent = fim ? 'Registrar o primeiro' : 'Continuar';
  $('gpu').textContent = fim ? 'Só olhar por enquanto' : 'Pular';
  $('gut').focus();
}
function guiaAbre() {
  gVolta = document.activeElement;
  gPasso = 0;
  $('guia').hidden = false;
  document.querySelectorAll('body>*:not(#guia):not(script)').forEach(e => (e.inert = true));
  document.documentElement.style.overflow = 'hidden';
  guiaMostra();
}
function guiaFecha() {
  $('guia').hidden = true;
  document.querySelectorAll('[inert]').forEach(e => (e.inert = false));
  document.documentElement.style.overflow = '';
  try {
    localStorage.setItem('rendario-guia', '1');
  } catch {}
  if (gVolta?.isConnected) gVolta.focus({ preventScroll: true });
  cpVez();
}
function guiaTalvez() {
  let v = 1;
  try {
    v = localStorage.getItem('rendario-guia');
  } catch {}
  if (!v && ses && !ops().length && !STO.guardado.size && !STO.proventos.size && $('jb').hidden) guiaAbre();
}
$('gav').onclick = () => {
  if (gPasso < GUIA.length - 1) {
    gPasso++;
    guiaMostra();
    return;
  }
  guiaFecha();
  trocaTipo('c');
  vaiPara('inv', () => {
    modoJ(null);
    abreForm('jf').scrollIntoView({ block: 'center' });
    $('jv').focus({ preventScroll: true });
  });
};
$('gpu').onclick = guiaFecha;
$('guia').onkeydown = e => {
  if (e.key === 'Escape') guiaFecha();
};
$('pgu').onclick = () => {
  abre(false);
  guiaAbre();
};
let saiT = 0;
$('pout').onclick = () => {
  // sair apaga o que ainda não foi enviado: pede um segundo toque
  if (offN && !saiT) {
    $('pout').textContent = `Sair e perder ${offN} ${offN > 1 ? 'registros' : 'registro'}`;
    saiT = setTimeout(() => {
      saiT = 0;
      $('pout').textContent = 'Sair';
    }, 6000);
    return;
  }
  clearTimeout(saiT);
  saiT = 0;
  $('pout').textContent = 'Sair';
  sair();
  abre(false);
  $('per').focus();
};
$('pse').onclick = () => {
  $('lge').value = perfil?.email || '';
  abreEnt('esqueci');
};
$('pdel').onclick = () => {
  $('pdz').hidden = !$('pdz').hidden;
  if (!$('pdz').hidden) $('pdn').focus();
};
$('pdn').onclick = () => {
  $('pdz').hidden = true;
  $('pdel').focus();
};
$('pds').onclick = async () => {
  $('pde').textContent = '';
  $('pds').disabled = true;
  try {
    await nv('POST', 'rpc/apagar_minha_conta', {});
    sair('Sua conta e seus dados foram apagados.');
  } catch {
    $('pde').textContent = 'Não consegui apagar agora. Tente de novo.';
  }
  $('pds').disabled = false;
};
async function gApi(metodo, caminho, corpo) {
  const r = await fetch(G_API + caminho, {
    method: metodo,
    headers: { Authorization: 'Bearer ' + (await gToken()), 'Content-Type': 'application/json' },
    body: corpo && JSON.stringify(corpo),
  });
  if (r.ok) return r.status === 204 ? null : r.json();
  if (r.status === 401) delete gTok[G_ESCOPO];
  const e = Error('A Agenda não respondeu. Tente de novo em alguns minutos.');
  e.status = r.status;
  throw e;
}
const gSumiu = e => e.status === 404 || e.status === 410;
function gEvento(l) {
  const u = new URL(linkAgenda(l)).searchParams,
    [a, b] = u.get('dates').split('/'),
    d = x => x.replace(/(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)/, '$1-$2-$3T$4:$5:$6'),
    z = u.get('ctz');
  return {
    summary: u.get('text'),
    description: u.get('details'),
    start: { dateTime: d(a), timeZone: z },
    end: { dateTime: d(b), timeZone: z },
    recurrence: [u.get('recur')],
    reminders: {
      useDefault: false,
      overrides: [
        { method: 'email', minutes: 0 },
        { method: 'popup', minutes: 0 },
      ],
    },
  };
}
async function gFaz(f) {
  $('gin').disabled = $('gout').disabled = true;
  $('gst').textContent = 'Enviando…';
  try {
    if (!NAT && !window.google?.accounts?.id) await gScript();
    await gToken();
    $('gst').textContent = await f();
    gFalhou = false;
  } catch (e) {
    gFalhou = true;
    $('gst').textContent =
      (e instanceof TypeError ? 'Sem conexão com o Google.' : e.message) +
      ' Se preferir, use o botão "Adicionar à Google Agenda".';
  } finally {
    $('gin').disabled = $('gout').disabled = false;
    gBotoes();
  }
}
$('gin').onclick = () => {
  if (!perfil) return;
  if (!pronto) return;
  const x = ler($('lval').value);
  if (x != null && (isNaN(x) || x > 1e8))
    return ($('le').textContent = 'Confira o valor: use só números, como 300,00.');
  $('le').textContent = '';
  gFaz(async () => {
    const l = lido(),
      ev = gEvento(l),
      a = STO.config.get('lembrete');
    let { ag, ev: id } = STO.config.get('google') || {},
      novo = !id;
    if (ag && id)
      try {
        await gApi('PUT', `/${encodeURIComponent(ag)}/events/${encodeURIComponent(id)}`, ev);
      } catch (e) {
        if (!gSumiu(e)) throw e;
        id = null;
        novo = true;
      }
    if (!id) {
      if (ag)
        try {
          id = (await gApi('POST', `/${encodeURIComponent(ag)}/events`, ev)).id;
        } catch (e) {
          if (!gSumiu(e)) throw e;
          ag = null;
        }
      if (!ag) {
        ag = (await gApi('POST', '', { summary: 'Depósitos para investir', timeZone: ev.start.timeZone })).id;
        await grava('config', 'google', { ag });
        id = (await gApi('POST', `/${encodeURIComponent(ag)}/events`, ev)).id;
      }
    }
    await grava('config', 'google', { ag, ev: id });
    await grava('config', 'lembrete', { ...l, desde: a && +a.dia === l.dia ? a.desde : hoje(), feito: a?.feito || '' });
    return (novo ? 'Enviado! ' : 'Atualizado! ') + gTexto();
  });
};
const tiraAgenda = () =>
  gFaz(async () => {
    const { ag, ev } = STO.config.get('google') || {};
    if (ev)
      try {
        await gApi('DELETE', `/${encodeURIComponent(ag)}/events/${encodeURIComponent(ev)}`);
      } catch (e) {
        if (!gSumiu(e)) throw e;
      }
    await grava('config', 'google', { ag });
    return 'Lembrete removido da sua Agenda.';
  });
$('gout').onclick = tiraAgenda;
// carrega o login antes do clique: assim o navegador não bloqueia a janela
if (gTem())
  gScript().catch(e => {
    $('gst').textContent = e.message;
  });
verPerfil();
