// Versão e ponte com o aplicativo Android

/* app Android e atualização */
const VERSAO = '1.37.0';
window.VERSAO_APP = VERSAO;
// O APK abre o site com ?app=<número da versão do aplicativo>. Vale só para aquela janela.
// Dentro do aplicativo, o Android responde por login, agenda, arquivos, impressão e compartilhamento
const NAT = (() => {
  const c = window.AppRendario;
  if (!c?.postMessage) return null;
  let n = 0;
  const fila = new Map();
  c.onmessage = e => {
    let o;
    try {
      o = JSON.parse(e.data);
    } catch {
      return;
    }
    const f = fila.get(o.id);
    if (f) {
      fila.delete(o.id);
      f(o);
    }
  };
  return (tipo, mais = {}) =>
    new Promise(ok => {
      fila.set(++n, ok);
      c.postMessage(JSON.stringify({ id: n, tipo, ...mais }));
    });
})();
const APP = (() => {
  const n = +new URLSearchParams(location.search).get('app');
  try {
    if (n > 0) sessionStorage.setItem('app', n);
    return +sessionStorage.getItem('app') || 0;
  } catch {
    return n || 0;
  }
})();
if (APP) {
  if (location.hash === '#carteira' || !location.hash) history.replaceState(null, '', '#inicio');
}
let entCor = null;
if (NAT) {
  NAT('cor', { claro: claro() });
  if (APP > 6) NAT('protege', { ligado: privLe().print === true });
}
