// Salário, meta de renda e lembrete de depósito

/* salário: o que a pessoa quer guardar por mês vira o valor inicial das calculadoras, da meta e do lembrete */
let BASE = 0,
  sqMeu = false;
// salário mínimo do ano: vem do Banco Central (api/taxas)
const ideal = v => {
  const m = minimoDe(+hoje().slice(0, 4));
  return v <= m ? 10 : v <= 2 * m ? 15 : 20;
};
function mostraIdeal() {
  const v = ler($('sv').value),
    ok = v > 0 && v <= 1e8,
    i = ok && ideal(v),
    g = ok && Math.round(v * i) / 100,
    q = ler($('sq').value, $('su').value === 'p');
  $('sid').hidden = !ok;
  if (!ok) return;
  $('sit').innerHTML = `Ideal estimado para esse salário: <strong>${i}%</strong>, ou ${brl(g)} por mês.`;
  $('sib').textContent = `Usar ${i}%`;
  $('sib').hidden = $('su').value === 'p' ? q === i : q === g;
}
function poeIdeal() {
  const v = ler($('sv').value);
  if (!(v > 0) || v > 1e8) {
    $('sq').value = '';
    return;
  }
  const i = ideal(v);
  $('sq').value = $('su').value === 'r' ? num(Math.round(v * i) / 100) : String(i);
}
function salario() {
  const s = STO.config.get('salario'),
    v = +s?.v || 0,
    q = +s?.q || 0,
    u = s?.u === 'r' ? 'r' : 'p';
  return v > 0 && v <= 1e8 && q > 0 && q <= (u === 'r' ? v : 100)
    ? { v, q, u, g: Math.round(u === 'r' ? q * 100 : v * q) / 100 }
    : null;
}
function poe(i) {
  const e = $(i),
    x = BASE ? num(BASE) : '';
  if (document.activeElement === e || (e.value && e.value !== e.dataset.auto)) return;
  e.value = x;
  e.dataset.auto = x;
}
// só troca o que ainda está no valor padrão; ao salvar o salário (tudo), troca em todas as calculadoras
function baseia(tudo) {
  if (!pronto) return;
  BASE = salario()?.g || 0;
  const novo = BASE ? num(BASE) : '300,00',
    velho = S.auto || '300,00';
  dizBase();
  if (novo === velho && !tudo) return;
  const f = (o, k, t) => {
      if (t || o[k] === velho) o[k] = novo;
    },
    cs = S.antes ? S.antes.cen : S.cen;
  cs.forEach(c => f(c, 'ap', tudo && cs.length === 1));
  f(rfE(), 'ra', tudo);
  f(S.b, 'bapo', tudo);
  if (BASE) S.auto = novo;
  else delete S.auto;
  fill();
  rfCampos();
  if (TX) rendaFixa();
  campos();
  bolsa();
  save();
  dizBase();
}
function dizBase() {
  const s = pronto && salario();
  document.querySelectorAll('.bs').forEach(p => {
    const i = p.dataset.bs;
    p.hidden = !pronto || (i === 'ap' && C.modo === 'aporte');
    if (p.hidden) return;
    const q = s && (s.u === 'p' ? pct(s.q) : ''),
      h = !s
        ? '<a href="#perfil-salario">Usar meu salário como base</a>'
        : ler($(i).value) === s.g
          ? q
            ? `O aporte é ${q} do seu salário.`
            : 'O aporte é o que você guarda por mês.'
          : `<button type="button" class="ap" data-usa="${i}">${q ? `Usar ${q} do meu salário no aporte` : 'Usar no aporte o que guardo por mês'}</button>`;
    if (p.dataset.h !== h) {
      p.innerHTML = h;
      p.dataset.h = h;
    }
  });
}
document.addEventListener('input', dizBase);
document.addEventListener('click', e => {
  const f = e.target.closest?.('.f');
  if (f && !e.target.closest('input,select')) f.querySelector('input,select')?.focus();
});
document.addEventListener('click', e => {
  const i = e.target.dataset?.usa,
    s = i && salario();
  if (!s) return;
  const antes = $(i).value,
    poe = v => {
      $(i).value = v;
      $(i).dispatchEvent(new Event('input', { bubbles: true }));
    };
  poe(num(s.g));
  $(i).focus({ preventScroll: true });
  avisa('Aporte trocado pelo do seu salário.', () => poe(antes));
});
function lidoSal() {
  const v = ler($('sv').value),
    u = $('su').value,
    q = ler($('sq').value, u === 'p');
  if (!(v > 0) || v > 1e8) return { e: 'Informe seu salário, como 1.500,00.' };
  if (!(q > 0)) return { e: 'Informe quanto quer guardar.' };
  if (u === 'p' && q > 100) return { e: 'A porcentagem vai até 100.' };
  if (u === 'r' && q > v) return { e: 'O valor para guardar é maior que o salário.' };
  const g = Math.round(u === 'r' ? q * 100 : v * q) / 100;
  return g > 0 ? { v, q, u, g } : { e: 'Esse valor é muito pequeno.' };
}
function contaSal() {
  const s0 = salario();
  $('srs').innerHTML = s0
    ? `<strong>${brl(s0.v)}</strong> por mês. Guardando ${s0.u === 'p' ? pct(s0.q) + ', são ' : ''}${brl(s0.g)}${s0.u === 'p' ? ' para investir' : ' para investir'}.`
    : '';
  const x = lidoSal();
  mostraIdeal();
  $('sr').hidden = !!x.e;
  $('sr').innerHTML = x.e ? '' : `São <strong>${brl(x.g)}</strong> por mês para investir. Sobram ${brl(x.v - x.g)}.`;
  $('sop').hidden = !salario();
}
$('sib').onclick = () => {
  $('su').value = 'p';
  poeIdeal();
  sqMeu = false;
  $('se').textContent = '';
  $('sok').hidden = true;
  contaSal();
  $('sq').focus();
};
$('slf').addEventListener('input', e => {
  if (e.target.id === 'sq') sqMeu = true;
  if (e.target.id === 'sv' && !sqMeu) poeIdeal();
  if (e.target.id === 'su') {
    const v = ler($('sv').value),
      q = ler($('sq').value, $('su').value === 'r');
    if (v > 0 && q > 0)
      $('sq').value =
        $('su').value === 'r'
          ? num((v * Math.min(q, 100)) / 100)
          : String(Math.min(100, Math.round((q / v) * 1000) / 10)).replace('.', ',');
  }
  $('se').textContent = '';
  $('sok').hidden = true;
  contaSal();
});
$('slf').addEventListener('submit', async e => {
  e.preventDefault();
  if (!pronto) return;
  const x = lidoSal();
  $('sok').hidden = true;
  $('se').textContent = x.e || '';
  if (x.e) return;
  try {
    await grava('config', 'salario', { v: x.v, q: x.q, u: x.u });
    baseia(true);
    $('sv').value = num(x.v);
    fechaForm('slf');
    contaSal();
    $('sok').textContent = 'Pronto. As calculadoras já usam esse valor.';
    $('sok').hidden = false;
  } catch {
    $('se').textContent = 'Não consegui salvar. Tente de novo.';
  }
});
$('sx').onclick = async () => {
  const o = STO.config.get('salario');
  try {
    await apaga('config', 'salario');
    avisa('Salário excluído.', async () => {
      await grava('config', 'salario', o);
      $('sv').value = num(o.v);
      $('su').value = o.u;
      $('sq').value = o.u === 'p' ? String(o.q).replace('.', ',') : num(o.q);
      $('sok').hidden = true;
      baseia(true);
      contaSal();
    });
    $('sv').value = '';
    $('su').value = 'p';
    $('sq').value = '';
    sqMeu = false;
    baseia();
    contaSal();
    $('sok').textContent = 'Salário excluído. As calculadoras voltaram ao padrão.';
    $('sok').hidden = false;
  } catch {
    $('se').textContent = 'Não consegui excluir. Tente de novo.';
  }
};
/* meta */
function meta(renda) {
  const v = +STO.config.get('meta')?.v || 0;
  $('gr').hidden = $('gop').hidden = !v;
  if (!v) return;
  const f = Math.min(100, (renda / v) * 100),
    falta = v - renda;
  $('gp').textContent = `${brl(renda)} de ${brl(v)}`;
  $('gb').style.width = f + '%';
  const a =
      [...CART.values()]
        .sort((x, y) => y.q * hojeP(y.t) - x.q * hojeP(x.t))
        .map(c => achar(c.t))
        .find(x => x && (meuD(x) ?? x.d12) > 0) || sel(),
    d = a ? (meuD(a) ?? a.d12) / 12 : 0,
    n = d ? Math.ceil(falta / d - 1e-9) : 0;
  $('gt').textContent =
    falta <= 0.005
      ? 'Meta alcançada. Que tal aumentar?'
      : `Você já tem ${pct(Math.floor(f * 10) / 10)}. Faltam ${brl(falta)} por mês` +
        (n ? `, o que hoje seriam umas ${cotas(n)} de ${a.t} (${brl(n * hojeP(a.t))}).` : '.');
  const sl = salario();
  if (sl) $('gt').textContent += ` A meta é ${pct(Math.round((v / sl.v) * 1000) / 10)} do seu salário.`;
}
$('gx').onclick = async () => {
  const o = STO.config.get('meta');
  if (!o) return;
  try {
    $('gv').value = '';
    await apaga('config', 'meta');
    avisa('Meta excluída.', async () => {
      await grava('config', 'meta', o);
      $('gv').value = num(+o.v || 0);
    });
  } catch {
    $('gv').value = num(+o.v || 0);
    $('ge').textContent = 'Não consegui excluir. Tente de novo.';
  }
};
$('gf').addEventListener('submit', async e => {
  e.preventDefault();
  const v = ler($('gv').value);
  if (!pronto) return;
  if (!(v > 0) || v > 1e8) return ($('ge').textContent = 'Informe um valor, como 100,00.');
  $('ge').textContent = '';
  try {
    await grava('config', 'meta', { v });
  } catch {
    $('ge').textContent = 'Não consegui salvar. Tente de novo.';
  }
});
/* lembrete de depósito */
const iso = d => [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(x => String(x).padStart(2, '0')).join('-');
$('ldia').innerHTML =
  Array.from({ length: 28 }, (_, i) => `<option value="${i + 1}">Dia ${i + 1}</option>`).join('') +
  '<option value="-1">Último dia</option>';
const noMes = (dia, a, m) => (dia < 0 ? new Date(a, m + 1, 0) : new Date(a, m, dia));
function proximo(dia, feito) {
  const h = new Date(),
    x = noMes(dia, h.getFullYear(), h.getMonth());
  return iso(x) < hoje() || feito === hoje().slice(0, 7) ? noMes(dia, h.getFullYear(), h.getMonth() + 1) : x;
}
const lido = () => ({
  dia: +$('ldia').value,
  hora: /^\d\d:\d\d$/.test($('lhora').value) ? $('lhora').value : '09:00',
  valor: ler($('lval').value) || 0,
});
function linkAgenda(l) {
  const c = x => x.replace(/-/g, ''),
    [h, m] = l.hora.split(':').map(Number),
    ini = proximo(l.dia, STO.config.get('lembrete')?.feito);
  ini.setHours(h, m);
  const fim = new Date(ini.getTime() + 15 * 60000);
  const f = d =>
    c(iso(d)) + 'T' + String(d.getHours()).padStart(2, '0') + String(d.getMinutes()).padStart(2, '0') + '00';
  let z = 'America/Sao_Paulo';
  try {
    z = Intl.DateTimeFormat().resolvedOptions().timeZone || z;
  } catch {}
  return (
    'https://calendar.google.com/calendar/render?' +
    new URLSearchParams({
      action: 'TEMPLATE',
      text: 'Lembrete de depósito' + (l.valor > 0 ? ': ' + brl(l.valor).replace(/\u00a0/g, ' ') : ''),
      details: 'Hora de fazer o depósito do mês para investir. Depois, registre a compra na sua carteira.',
      dates: f(ini) + '/' + f(fim),
      ctz: z,
      recur: 'RRULE:FREQ=MONTHLY;BYMONTHDAY=' + l.dia,
    })
  );
}
function lembrete() {
  const l = STO.config.get('lembrete'),
    dia = +l?.dia;
  if (!l && pronto) poe('lval');
  $('lag').href = linkAgenda(lido());
  gBotoes();
  $('lr').hidden = $('lop').hidden = !dia;
  if (!dia) return;
  const h = new Date(),
    mes = hoje().slice(0, 7),
    este = iso(noMes(dia, h.getFullYear(), h.getMonth())),
    atras = este < hoje() && l.feito !== mes && (l.desde || '9') <= este,
    p = iso(proximo(dia, l.feito)),
    n = Math.round((new Date(p + 'T12:00') - new Date(hoje() + 'T12:00')) / 864e5),
    val = +l.valor > 0 ? ` de ${brl(+l.valor)}` : '';
  $('lp').textContent = atras ? 'Atrasado' : n === 0 ? 'É hoje!' : n === 1 ? 'É amanhã' : `Faltam ${n} dias`;
  $('lt').textContent = atras
    ? `O depósito${val} era em ${dia2(este)}. Já fez?`
    : `Próximo depósito${val}: ${dia2(p)}, às ${l.hora || '09:00'}.` +
      (l.feito === mes ? ' O deste mês está feito.' : '');
  $('lok').hidden = l.feito === mes;
  ['lp', 'ilp'].forEach(i => $(i).classList.toggle('atr', atras));
}
const dia2 = x => x.split('-').reverse().join('/');
$('lf').addEventListener('input', () => {
  $('lag').href = linkAgenda(lido());
});
$('lf').addEventListener('submit', async e => {
  e.preventDefault();
  if (!pronto) return;
  const x = ler($('lval').value);
  if (x != null && (isNaN(x) || x > 1e8))
    return ($('le').textContent = 'Confira o valor: use só números, como 300,00.');
  $('le').textContent = '';
  const a = STO.config.get('lembrete');
  try {
    await grava('config', 'lembrete', {
      ...lido(),
      desde: a && +a.dia === lido().dia ? a.desde : hoje(),
      feito: a?.feito || '',
    });
  } catch {
    $('le').textContent = 'Não consegui salvar. Tente de novo.';
  }
});
$('lok').onclick = async () => {
  const o = STO.config.get('lembrete');
  try {
    await grava('config', 'lembrete', { ...o, feito: hoje().slice(0, 7) });
    avisa('Depósito marcado como feito.', () => grava('config', 'lembrete', o));
  } catch {
    $('le').textContent = 'Não consegui salvar. Tente de novo.';
  }
};
// Excluir tira o lembrete daqui e, se ele foi enviado pelo Rendário, também da Google Agenda.
const poeLemb = l => {
  $('ldia').value = l?.dia || '5';
  $('lhora').value = l?.hora || '09:00';
  $('lval').value = +l?.valor > 0 ? num(+l.valor) : '';
};
$('lx').onclick = $('ilx').onclick = async () => {
  const o = STO.config.get('lembrete');
  if (!o) return;
  const ev = STO.config.get('google')?.ev,
    ag = ev && perfil ? tiraAgenda() : null;
  try {
    poeLemb();
    await apaga('config', 'lembrete');
  } catch {
    poeLemb(o);
    avisa('Não consegui excluir o lembrete.', () => $('lx').onclick());
    $('avz').lastElementChild.textContent = 'Tentar de novo';
    return;
  }
  await ag;
  avisa(
    !ev
      ? 'Lembrete excluído. Se você salvou na Google Agenda, exclua por lá também.'
      : ag && !gFalhou
        ? 'Lembrete excluído, aqui e na sua Agenda.'
        : 'Lembrete excluído aqui. Na Google Agenda, exclua por lá.',
    async () => {
      await grava('config', 'lembrete', o);
      poeLemb(o);
    },
  );
};
function formularios() {
  const sl = salario();
  if (sl && !$('sv').value) {
    sqMeu = true;
    $('sv').value = num(sl.v);
    $('su').value = sl.u;
    $('sq').value = sl.u === 'r' ? num(sl.q) : String(sl.q).replace('.', ',');
  }
  contaSal();
  const m = STO.config.get('meta'),
    l = STO.config.get('lembrete');
  if (m && !$('gv').value) $('gv').value = num(+m.v || 0);
  $('ldia').value = l?.dia || '5';
  $('lhora').value = l?.hora || '09:00';
  if (l && +l.valor > 0 && !$('lval').value) $('lval').value = num(+l.valor);
  fundos('psel', true);
  sugere();
}
