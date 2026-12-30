// Aviso de versão nova, instalar e barra do celular

/* aviso de atualização */
// Quem já tem o app instalado não precisa da tela Downloads: ela sai do menu e as novidades vão para Sobre
if (APP || NAT || matchMedia('(display-mode: standalone)').matches || navigator.standalone) {
  $('pdo').hidden = true;
  $('sobre').querySelector('.in').append($('dnv'));
}
let upVe = 0,
  upAcao = null;
const visto = k => {
    try {
      return sessionStorage.getItem(k);
    } catch {}
  },
  marca = k => {
    try {
      sessionStorage.setItem(k, 1);
    } catch {}
  };
async function versoes() {
  upVe = Date.now();
  let j;
  try {
    j = await (await fetch('versao.json', { cache: 'no-store' })).json();
  } catch {
    return;
  }
  const a = j.apk;
  $('dok').hidden = !a;
  $('dno').hidden = !!a;
  if (a && /^https:\/\/|^[\w./-]+\.apk$/.test(a.arquivo)) {
    $('dbt').href = a.arquivo;
    $('dinf').textContent = `Versão ${a.versao} · ${a.tamanho} · ${dia(a.data)} · Android ${a.android} ou mais novo`;
    $('dsh').textContent = 'Código de conferência (SHA-256): ' + a.sha256;
  }
  if (Array.isArray(j.novidades)) {
    $('dnn').textContent = j.site;
    const li = l => l.map(x => `<li>${esc(x)}</li>`).join('');
    $('dnl').innerHTML = li(j.novidades.slice(0, 5));
    $('dnm').hidden = j.novidades.length <= 5;
    $('dnm').onclick = () => {
      $('dnl').innerHTML = li(j.novidades);
      $('dnm').hidden = true;
    };
    $('dnv').hidden = !j.novidades.length;
  }
  if (j.site && j.site !== VERSAO && !visto('up-' + j.site)) {
    upAcao = () => {
      marca('up-' + j.site);
      location.reload();
    };
    avisaUp(
      'Atualização disponível',
      `A versão ${j.site} já está pronta. Seus dados continuam salvos.`,
      'Atualizar agora',
      'up-' + j.site,
    );
  } else if (APP && a && a.codigo > APP && !visto('apk-' + a.codigo)) {
    upAcao = () => {
      marca('apk-' + a.codigo);
      $('up').hidden = true;
      location.href = a.arquivo;
    };
    avisaUp(
      'Atualização do aplicativo',
      `Baixe a versão ${a.versao} e instale por cima. Seus dados continuam salvos.`,
      'Baixar',
      'apk-' + a.codigo,
    );
  }
}
let upK = '';
function avisaUp(t, d, b, k) {
  $('upt').textContent = t;
  $('upd').textContent = d;
  $('upb').textContent = b;
  upK = k;
  $('up').hidden = false;
}
$('upb').onclick = () => upAcao?.();
$('upn').onclick = () => {
  marca(upK);
  $('up').hidden = true;
};
addEventListener('visibilitychange', () => {
  if (!document.hidden && Date.now() - upVe > 6e5) versoes();
});
setInterval(() => {
  if (!document.hidden) versoes();
}, 18e5);
/* instalar no celular (só no site) */
let instala = null;
addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  if (!gTem()) return;
  instala = e;
  $('ins').hidden = false;
});
$('ins').onclick = async () => {
  if (!instala) return;
  instala.prompt();
  await instala.userChoice;
  instala = null;
  $('ins').hidden = true;
};
addEventListener('appinstalled', () => ($('ins').hidden = true));
if (gTem() && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
/* No celular, quem já tem registros vê primeiro os números: o formulário abre no botão. */
const aberto = new Set();
function dobra() {
  for (const [f, tem] of [
    ['cf', ops().length],
    ['pf', STO.proventos.size],
    ['jf', [...STO.guardado.values()].some(g => g.tp === tpA())],
    ['af', [...STO.guardado.values()].some(g => g.tp === 'a')],
    ['of', +STO.config.get('objetivo')?.v > 0],
    ['slf', !!salario()],
    ['dspf', STO.despesas.size > 0],
  ]) {
    const a = aberto.has(f),
      b = document.querySelector(`[data-abre=${f}]`);
    $(f).classList.toggle('tem', !!tem);
    $(f).classList.toggle('ab', a);
    b.textContent = a ? 'Fechar' : b.dataset.t;
    b.setAttribute('aria-expanded', a);
  }
  grafC();
}
const abreForm = f => {
    aberto.add(f);
    dobra();
    if ($(f).classList.contains('tem') && matchMedia('(max-width:899px)').matches) camada(f, () => sai(f));
    return $(f);
  },
  fechaForm = f => {
    aberto.delete(f);
    dobra();
    semCamada(f);
  };
function sai(f) {
  if (f === 'novo') return fecha();
  if (f === 'cf') modo(null);
  if (f === 'jf') modoJ(null);
  if (f === 'pf') modoP(null);
  if (f === 'dspf') modoD(null);
  fechaForm(f);
  document.querySelector(`[data-abre=${f}]`)?.focus({ preventScroll: true });
}
document.querySelectorAll('[data-vol]').forEach(b => (b.onclick = () => sai(b.dataset.vol)));
document.querySelectorAll('[data-abre]').forEach(
  b =>
    (b.onclick = () => {
      const f = b.dataset.abre;
      if (aberto.has(f)) fechaForm(f);
      else abreForm(f).scrollIntoView({ block: 'center' });
    }),
);
/* celular: enquanto o resultado está fora da tela, uma barra mostra o valor e leva até ele */
const MINI = {
  juros: ['when', 'tot', 'err'],
  rf: ['rw', 'rt', 'rfe'],
  bolsa: ['bw', 'btot', 'be'],
  trab: ['ww', 'wv', 'we'],
};
let miniAlvo = null,
  miniT = 0;
let miniFoco = null,
  altMax = [0, 0];
const TECLA = () => document.documentElement.classList.contains('tecla');
// teclado aberto: um campo está em uso e a tela encolheu. O menu de baixo sai para dar espaço.
function veTecla() {
  const w = innerWidth;
  if (altMax[0] !== w) altMax = [w, innerHeight];
  altMax[1] = Math.max(altMax[1], innerHeight);
  document.documentElement.classList.toggle(
    'tecla',
    altMax[1] - innerHeight > 150 && !!document.activeElement?.matches('input:not([type=checkbox]),select'),
  );
}
veTecla();
['focusin', 'focusout'].forEach(t => document.addEventListener(t, () => setTimeout(miniVe, 60)));
function miniVe() {
  cancelAnimationFrame(miniT);
  miniT = requestAnimationFrame(() => {
    veTecla();
    const m = $('mini'),
      k = Object.keys(MINI).find(i => !$(i).hidden),
      n = k && $(MINI[k][1]),
      alt = innerHeight,
      on =
        !!n?.offsetParent &&
        matchMedia('(max-width:899px)').matches &&
        n.getBoundingClientRect().top > alt - 90 &&
        !!n.textContent &&
        !$(MINI[k][2]).textContent;
    m.hidden = !on;
    if (!on) return;
    miniAlvo = $(MINI[k][0]);
    m.firstChild.textContent = miniAlvo.textContent.replace(/, \S+ pagaria por mês cerca de$/, ', por mês');
    m.lastChild.textContent = n.textContent;
    const f = document.activeElement;
    if (TECLA() && f) {
      const c = f.getBoundingClientRect(),
        b = m.getBoundingClientRect();
      if (f !== miniFoco && c.bottom > b.top - 8) {
        miniFoco = f;
        scrollBy(0, c.bottom - b.top + 24);
      }
    } else miniFoco = null;
  });
}
{
  const o = new MutationObserver(miniVe);
  Object.values(MINI)
    .flat()
    .forEach(i => o.observe($(i), { childList: true, characterData: true, subtree: true }));
  addEventListener('scroll', miniVe, { passive: true });
  addEventListener('resize', miniVe);
  $('mini').onclick = () => {
    document.activeElement?.blur();
    miniAlvo?.scrollIntoView({
      block: 'start',
      behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth',
    });
  };
}
document.querySelectorAll('details.tab').forEach(d => {
  d.open = innerWidth >= 900;
});
addEventListener('beforeprint', () => document.querySelectorAll('details.tab,#rfx').forEach(d => (d.open = true)));
