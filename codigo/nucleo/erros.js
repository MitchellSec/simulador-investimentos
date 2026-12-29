// Avisa quando algo quebra, para dar para consertar. Vai só: versão, mensagem, linha do código, aba e tipo de aparelho.
// Sem conta, e-mail, valores ou endereço completo. No máximo 5 avisos por visita.
{
  const vistos = new Set(),
    local = /^(localhost|127\.)/.test(location.hostname);
  const limpa = t =>
    String(t)
      .replace(/https?:\/\/[^\s)]+\//g, '')
      .replace(/[^\s@]+@[^\s@]+/g, '[e-mail]')
      .replace(/\d[\d.,]+/g, '#')
      .slice(0, 200);
  const manda = (msg, onde) => {
    const k = msg + onde;
    if (vistos.size >= 5 || vistos.has(k) || !window.NUVEM || (local && !window.TESTA_ERROS)) return;
    vistos.add(k);
    fetch(window.NUVEM.url + '/rest/v1/rpc/registrar_erro', {
      method: 'POST',
      keepalive: true,
      headers: { apikey: window.NUVEM.chave, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        versao: window.VERSAO_APP || '?',
        mensagem: limpa(msg),
        onde,
        tela: location.hash.slice(1, 21).replace(/[^\w-]/g, ''),
        aparelho: /Android/.test(navigator.userAgent)
          ? 'Android'
          : /iPhone|iPad/.test(navigator.userAgent)
            ? 'iPhone'
            : 'Computador',
      }),
    }).catch(() => {});
  };
  window.avisaErro = msg => manda(msg, 'app.js:1:1');
  const linha = t => (String(t).match(/(\w+\.js):(\d+):(\d+)/) || [''])[0];
  addEventListener('error', e => {
    if (e.message && String(e.filename).startsWith(location.origin))
      manda(e.message, linha(`${e.filename}:${e.lineno}:${e.colno}`));
  });
  addEventListener('unhandledrejection', e => {
    const r = e.reason,
      onde = linha(r?.stack);
    if (!onde || r.name === 'AbortError' || /fetch|network|load failed/i.test(r.message)) return; // falta de internet não é defeito do app
    manda(r.message, onde);
  });
}
