// Estado do app e leitura dos números digitados

/* ---------- estado ---------- */
const $ = i => document.getElementById(i),
  KEY = 'juros-v1',
  IDS = ['ini', 'ap', 'tx', 'txu', 'pz', 'pzu', 'rj', 'inf', 'meta', 'ir', 'nome'];
const NOVO = {
  modo: 'total',
  ini: '0,00',
  ap: '300,00',
  tx: '10',
  txu: 'a',
  pz: '10',
  pzu: 'a',
  rj: '',
  rjm: '',
  inf: '',
  meta: '50.000,00',
  ir: '0',
  hist: '0',
  nome: 'Cenário A',
  anos: {},
  men: {}, // reajustes por mês, quando o prazo está em meses
};
const zero = () => ({
  cen: [structuredClone(NOVO)],
  cur: 0,
  view: 'a',
  b: {
    sel: 'MXRF11',
    bini: '1.000,00',
    bapo: '300,00',
    banos: '10',
    bval: '',
    bq: '100,00',
    bre: true,
    meus: [],
    pr: {},
    cart: {},
    cd: null,
    loc: {},
    cmp: ['MXRF11', 'GARE11', 'KNCR11'],
  },
});
let S = zero(),
  C = S.cen[0],
  R = null,
  T = [],
  TEM = { vale: 0, fii: 0, jur: 0, por: {}, ok: false }; // TEM: resumo da carteira, atualizado por carteira()
const brl = v => (Math.abs(v) < 0.005 ? 0 : v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const num = v => v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const pct = v => v.toLocaleString('pt-BR', { maximumFractionDigits: 3 }) + '%';
const esc = t => String(t).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const short = v =>
  v >= 1e9
    ? (v / 1e9).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' bi'
    : v >= 1e6
      ? (v / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' mi'
      : v >= 1e3
        ? (v / 1e3).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' mil'
        : v.toLocaleString('pt-BR', { maximumFractionDigits: 0 });
// aceita 1.500,50 / 1500.50 / 1.500; em taxas o ponto é sempre decimal
function ler(s, taxa) {
  s = String(s || '').replace(/[R$%\s]/g, '');
  if (!s) return null;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (!taxa && !/^\d+\.\d{1,2}$/.test(s)) s = s.replace(/\./g, '');
  return /^\d*\.?\d+$|^\d+\.$/.test(s) ? +s : NaN;
}
// Com login, os registros vão para a conta. Sem login, ficam na aba (sessionStorage) e somem ao fechar; no aparelho ficam só as simulações.
// ANT: registros que este navegador já tinha guardado antes dessa regra. Continuam lá até a pessoa entrar e trazer.
let ANT = { loc: {}, cart: {} };
const convidado = () => gTem() && !perfil;
function save() {
  if (!convidado()) {
    try {
      localStorage.setItem(KEY, JSON.stringify(S));
    } catch {}
    return;
  }
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ loc: S.b.loc, cart: S.b.cart, tr: S.b.tr }));
  } catch {}
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...S, b: { ...S.b, ...ANT, tr: undefined } }));
  } catch {}
}
const nomeDe = k => (S.cen[k].nome || '').trim() || 'Cenário ' + 'AB'[k];
