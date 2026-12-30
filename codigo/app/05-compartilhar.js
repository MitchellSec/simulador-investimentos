// PDF, copiar, baixar e compartilhar

/* ---------- PDF e compartilhar (só no site) ---------- */
$('pdf').onclick = () => (NAT ? NAT('imprimir') : window.print());
const copiaTxt = async t => {
  if (NAT) await NAT('copiar', { texto: t });
  else await navigator.clipboard.writeText(t);
};
async function baixa(nome, mime, texto) {
  if (NAT) {
    const r = await NAT('salvar', { nome, mime, texto });
    return !!r.ok;
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([texto], { type: mime }));
  a.download = nome;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5e3);
  return true;
}
let corAntes = null;
addEventListener('beforeprint', () => {
  corAntes = document.documentElement.dataset.cor || '';
  document.documentElement.dataset.cor = 'claro';
  if (R)
    $('imp').innerHTML =
      `<p><strong>Dados da simulação:</strong> valor inicial ${brl(R.ini - R.ja)}${R.ja ? `, mais ${brl(R.ja)} já guardados` : ''}; ${brl(R.ap)} por mês; ${taxaTxt(R.tx, 4)} ${C.txu === 'c' ? `do CDI (${taxaTxt(cdiAno(R.tx), 2)} ao ano)` : C.txu === 'a' ? 'ao ano' : 'ao mês'}; ${prazo(R.meses)}; ${R.ir ? 'com' : 'sem'} desconto de imposto.${
        Object.keys(R.por).length
          ? ' Reajustes: ' +
            Object.entries(R.por)
              .map(([a, v]) => `${brl(v)} a partir do ${R.porMes ? 'mês' : 'ano'} ${+a + 1}`)
              .join(', ') +
            '.'
          : ''
      }${R.rj ? ` Reajuste do aporte de ${pct(R.rj)} ao ${R.porMes ? 'mês' : 'ano'}.` : ''}${R.inf ? ` Inflação de ${pct(R.inf)} ao ano.` : ''}</p><p>Feita em ${dia(hoje())}. Simulação para estudo, não é recomendação de investimento.</p>`;
  draw();
});
addEventListener('afterprint', () => {
  if (corAntes == null) return;
  if (corAntes) document.documentElement.dataset.cor = corAntes;
  else delete document.documentElement.dataset.cor;
  corAntes = null;
  draw();
});
// O link leva só os campos da calculadora. O que a pessoa tem guardado nunca entra.
const CAMPOS = ['modo', 'ini', 'ap', 'tx', 'txu', 'pz', 'pzu', 'rj', 'rjm', 'inf', 'meta', 'ir'];
const linkSim = () => {
  const o = { anos: C.anos, ...(jMes() ? { men: C.men } : {}) };
  CAMPOS.forEach(k => (o[k] = C[k]));
  return (
    location.origin +
    location.pathname +
    '#s=' +
    btoa(JSON.stringify(o)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
  );
};
function abreLink() {
  const m = location.hash.match(/^#s=([\w-]{10,3000})$/);
  if (!m) return false;
  history.replaceState(null, '', '#juros-compostos');
  try {
    const o = JSON.parse(atob(m[1].replace(/-/g, '+').replace(/_/g, '/'))),
      c = { ...structuredClone(NOVO), nome: 'Compartilhada' };
    for (const k of CAMPOS) if (typeof o[k] === 'string' && /^[\d.,]{0,20}$/.test(o[k])) c[k] = o[k];
    c.modo = ['total', 'aporte', 'prazo'].includes(o.modo) ? o.modo : 'total';
    c.txu = ['m', 'c'].includes(o.txu) ? o.txu : 'a';
    c.pzu = o.pzu === 'm' ? 'm' : 'a';
    c.ir = o.ir === '1' ? '1' : '0';
    for (const [a, v] of Object.entries(o.anos || {}))
      if (/^\d{1,2}$/.test(a) && +a > 0 && +a < 60 && /^[\d.,]{1,20}$/.test(v)) c.anos[a] = v;
    for (const [a, v] of Object.entries(o.men || {}))
      if (/^\d{1,3}$/.test(a) && +a > 0 && +a < 720 && /^[\d.,]{1,20}$/.test(v)) c.men[a] = v;
    S.antes ??= { cen: S.cen, cur: S.cur };
    S.cen = [c];
    S.cur = 0;
    dvE().on = false;
    return true;
  } catch {
    return false;
  }
}
const avisoLink = () => {
  $('sb').hidden = !S.antes;
};
$('sbv').onclick = () => {
  S.cen = S.antes.cen;
  S.cur = S.antes.cur;
  delete S.antes;
  avisoLink();
  fill();
};
$('sbk').onclick = () => {
  delete S.antes;
  avisoLink();
  save();
};
addEventListener('hashchange', () => {
  if (abreLink()) {
    fill();
    avisoLink();
    aba();
  }
});
$('shr').onclick = async () => {
  const b = $('shr'),
    url = linkSim(),
    t = $('when').textContent + ': ' + $('tot').textContent + '.',
    diz = x => {
      b.textContent = x;
      setTimeout(() => (b.textContent = 'Compartilhar'), 2500);
    };
  if (R?.ja) return diz2(url);
  try {
    if (NAT) await NAT('compartilhar', { texto: t + ' ' + url });
    else if (navigator.share) await navigator.share({ title: 'Simulação de investimento', text: t, url });
    else {
      await copiaTxt(url);
      diz('Link copiado');
    }
  } catch (e) {
    if (e.name !== 'AbortError') diz('Não foi possível');
  }
};
// com o guardado somado, o total revelaria quanto a pessoa tem: vai só o link
async function diz2(url) {
  const b = $('shr');
  try {
    if (NAT) await NAT('compartilhar', { texto: url });
    else if (navigator.share) await navigator.share({ title: 'Simulação de investimento', url });
    else {
      await copiaTxt(url);
      b.textContent = 'Link copiado';
      setTimeout(() => (b.textContent = 'Compartilhar'), 2500);
    }
  } catch {}
}
