// Moedas: cotação do Banco Central, conversor e gráfico

const MOE = {
    BRL: ['Real', 'R$'],
    USD: ['Dólar', 'US$'],
    EUR: ['Euro', '€'],
    GBP: ['Libra', '£'],
    JPY: ['Iene', '¥'],
    CHF: ['Franco suíço', 'CHF'],
    CAD: ['Dólar canadense', 'C$'],
    AUD: ['Dólar australiano', 'A$'],
    SEK: ['Coroa sueca', 'SEK'],
    NOK: ['Coroa norueguesa', 'NOK'],
    DKK: ['Coroa dinamarquesa', 'DKK'],
  },
  moeda = m => MO[m] || null;
let MO = {},
  moU = { v: '1,00', de: 'USD', pa: 'BRL' }; // o que a pessoa deixou no conversor, só neste aparelho
try {
  const u = JSON.parse(localStorage.getItem('juros-moeda'));
  if (u && MOE[u.de] && MOE[u.pa] && u.de !== u.pa) moU = { v: String(u.v ?? '1,00').slice(0, 16), de: u.de, pa: u.pa };
} catch {}
const moLimpo = j =>
  Object.fromEntries(
    Object.entries(j?.moedas || {}).filter(
      ([k, x]) => k !== 'BRL' && MOE[k] && x?.v > 0 && !isNaN(new Date(x.em)) && Array.isArray(x.h) && x.h.every(([d, v]) => /^\d{4}-\d\d-\d\d$/.test(d) && v > 0),
    ),
  );
let moEm = 0; // hora da última busca
async function moedas() {
  moEm = Date.now();
  try {
    if (!MO.USD) MO = moLimpo(await (await fetch('moedas.json', { cache: 'no-store' })).json());
  } catch {}
  moTela();
  if (!gTem()) return;
  try {
    MO = { ...MO, ...moLimpo(await pega('api/moedas')) };
  } catch {}
  moTela();
}
// com o app aberto há mais de 10 minutos, busca de novo ao entrar em Moedas, ao voltar para o app e com a tela parada nela
const moNova = () => {
  if (moEm && !document.hidden && Date.now() - moEm > 6e5) moedas();
};
document.addEventListener('visibilitychange', moNova);
setInterval(() => $('moe').hidden || moNova(), 6e4);
// quanto a moeda andou desde o dia útil anterior
const moVar = x => (x.h.length > 1 ? (x.v / x.h.at(-2)[1] - 1) * 100 : 0),
  moSobe = v => (Math.abs(v) < 0.005 ? '' : v > 0 ? 'up' : 'dn'),
  moPct = v => `${v > 0 ? '+' : v < 0 ? '-' : ''}${Math.abs(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`,
  moReal = v => 'R$ ' + v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 4 }),
  moVale = m => (m === 'BRL' ? 1 : MO[m]?.v);
function moTxt(v, m) {
  // valor pequeno mostra mais casas, para um iene não virar R$ 0,03 sem dizer que é menos que isso
  const c = v > 0 && v < 1 ? 4 : 2;
  return `${MOE[m][1]} ${v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: c })}`;
}
function moInicio() {
  const d = MO.USD,
    e = MO.EUR;
  $('imo').hidden = !d;
  if (!d) return;
  $('imov').textContent = brl(d.v);
  $('imot').innerHTML = `<span class="${moSobe(moVar(d))}">${moPct(moVar(d))}</span> no dia${e ? `. Euro a ${brl(e.v)}` : ''}`;
}
function moTela() {
  moInicio();
  if ($('moe').hidden) return;
  const ks = Object.keys(MOE).filter(k => MO[k]);
  if (!ks.length) {
    $('most').textContent = 'Não foi possível carregar as cotações. Tente de novo mais tarde.';
    $('mof').hidden = true;
    return;
  }
  $('mof').hidden = false;
  $('most').textContent = atz(new Date(Math.max(...ks.map(k => new Date(MO[k].em)))));
  for (const [i, k] of [
    ['mod', 'de'],
    ['mop', 'pa'],
  ]) {
    const l = ['BRL', ...ks];
    if (!l.includes(moU[k])) moU[k] = l.find(x => x !== moU[k === 'de' ? 'pa' : 'de']);
    if ($(i).options.length !== l.length) $(i).innerHTML = l.map(m => `<option value="${m}">${MOE[m][0]}</option>`).join('');
    $(i).value = moU[k];
  }
  if (document.activeElement !== $('mov')) $('mov').value = moU.v;
  $('mos').textContent = MOE[moU.de][1];
  const g = moU.de === 'BRL' ? moU.pa : moU.de;
  $('mol').innerHTML = ks
    .map(k => {
      const v = moVar(MO[k]);
      return `<button type="button" class="moi" data-mo="${k}" aria-pressed="${k === g}"><span>${MOE[k][0]}<small>${k}</small></span><b class="num">${moReal(MO[k].v)}</b><em class="num ${moSobe(v)}">${moPct(v)}</em></button>`;
    })
    .join('');
  moConta();
  grafPreco('gpm', g);
}
function moConta() {
  const v = ler(moU.v),
    ruim = v != null && (isNaN(v) || v > 1e12);
  $('mov').closest('.f').classList.toggle('bad', ruim);
  $('mov').setAttribute('aria-invalid', ruim);
  $('moe-e').textContent = ruim ? 'Confira o valor: use só números, como 1.500,00.' : '';
  const t = moVale(moU.de) / moVale(moU.pa),
    n = ruim ? 0 : v || 0,
    um = (a, b, x) => `${MOE[a][1]} 1 = ${MOE[b][1]} ${x.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 4 })}`;
  $('mow').textContent = ruim ? '' : `${moTxt(n, moU.de)} em ${moU.pa === 'BRL' ? 'reais' : MOE[moU.pa][0].toLowerCase()}`;
  $('mor').textContent = ruim ? '' : moTxt(n * t, moU.pa);
  $('moh').textContent = `${um(moU.de, moU.pa, t)}. ${um(moU.pa, moU.de, 1 / t)}`;
}
function moGuarda() {
  try {
    localStorage.setItem('juros-moeda', JSON.stringify(moU));
  } catch {}
}
const moPoe = m => {
  moU = { ...moU, ...m };
  moGuarda();
  moTela();
};
$('mov').oninput = e => {
  moU.v = e.target.value;
  moGuarda();
  moConta();
};
// escolher a mesma moeda dos dois lados troca uma pela outra
$('mod').onchange = e => moPoe({ de: e.target.value, pa: e.target.value === moU.pa ? moU.de : moU.pa });
$('mop').onchange = e => moPoe({ pa: e.target.value, de: e.target.value === moU.de ? moU.pa : moU.de });
$('mot').onclick = () => moPoe({ de: moU.pa, pa: moU.de });
$('mof').onsubmit = e => {
  e.preventDefault();
  document.activeElement?.blur();
};
$('mol').onclick = e => {
  const k = e.target.closest('[data-mo]')?.dataset.mo;
  if (!k) return;
  moPoe({ de: k, pa: 'BRL' });
  $('mol').querySelector(`[data-mo="${k}"]`)?.focus({ preventScroll: true });
};
