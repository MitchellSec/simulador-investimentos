// Importação da planilha da B3

/* ---------- planilhas da B3: compras, vendas e rendimentos dos fundos ---------- */
let b3I = [];
const b3Diz = t => {
    $('b3m').textContent = t;
    $('b3m').hidden = !t;
  },
  b3Fecha = () => {
    b3I = [];
    $('b3v').hidden = true;
    $('b3l').innerHTML = $('b3n').innerHTML = '';
  };
async function planilhaB3(f) {
  if (!f || !pronto) return;
  b3Fecha();
  b3Diz('');
  if (f.size > 1e7) return b3Diz('Esse arquivo passa de 10 MB. Exporte um período menor.');
  let L = null,
    r = null;
  try {
    if (typeof DecompressionStream === 'undefined')
      return b3Diz('Este navegador é antigo e não abre a planilha. Atualize o navegador ou use o computador.');
    L = await lerXlsx(await f.arrayBuffer());
    r = L && lerB3(L);
  } catch (e) {
    console.warn(e);
  }
  if (!r)
    return b3Diz(
      'Não reconheci essa planilha. Na Área do Investidor da B3, abra Negociação ou Movimentação e baixe em Excel.',
    );
  const usados = new Set(),
    T = [...STO.compras.values()],
    P = [...STO.proventos.values()],
    lim = hoje();
  const acha = (l, f) => {
    const x = l.find(x => !usados.has(x.id) && f(x));
    if (x) usados.add(x.id);
    return x;
  };
  const O = r.ops
      .filter(o => o.data <= lim)
      .map(o => {
        let fora = o.fora;
        const q = Math.floor(o.q);
        if (!fora && !q) fora = 'Fração de cota';
        // Movimentação traz o dia da liquidação, uns dias depois da negociação
        if (
          !fora &&
          acha(
            T,
            x =>
              x.t === o.t &&
              x.tp === o.tp &&
              x.q === q &&
              Math.abs(x.v - o.v) < 0.011 &&
              Math.abs(diasEntre2(x.data, o.data)) <= (o.liq ? 6 : 0),
          )
        )
          fora = 'Já registrada';
        if (!fora && o.tp === 'C' && STO.base.has(o.t))
          fora = 'Você já registrou cotas desse fundo sem a data da compra';
        return { ...o, q, k: 'o', fora };
      }),
    D = r.div
      .filter(d => d.data <= lim)
      .map(d => ({
        ...d,
        k: 'd',
        fora:
          d.fora ||
          (acha(P, x => x.t === d.t && Math.abs(x.v - d.v) < 0.011 && x.data === d.data) ? 'Já registrado' : ''),
      }));
  b3I = [...O, ...D]
    .sort(datasDesc)
    .slice(0, 3000)
    .map(i => ({ ...i, ok: !i.fora }));
  if (!b3I.length) return b3Diz('Não achei compra, venda nem rendimento nessa planilha.');
  const li = (i, k) =>
    `<div class="exi${i.ok ? '' : ' nao'}" data-k="${k}"><input type="checkbox" id="b3${k}"${i.ok ? ' checked' : ''}${i.fora && !/^(Já|Você)/.test(i.fora) ? ' disabled' : ''}><label for="b3${k}"><b>${i.k === 'd' ? 'Dividendo' : i.tp === 'V' ? 'Venda' : 'Compra'} ${esc(i.t)}</b></label><b>${brl(i.k === 'd' ? i.v : i.q * i.v)}</b><small>${dia2(i.data)}${i.k === 'o' ? `, ${nc(i.q)} a ${brl(i.v)}` : ''}${i.fora ? '. ' + esc(i.fora) : ''}</small></div>`;
  $('b3l').innerHTML = b3I.map((i, k) => (i.fora ? '' : li(i, k))).join('');
  const F = b3I.filter(i => i.fora).length;
  $('b3n').innerHTML = b3I.map((i, k) => (i.fora ? li(i, k) : '')).join('');
  $('b3o').hidden = !F;
  $('b3o').open = !b3I.some(i => i.ok);
  $('b3s').textContent = `Não entram: ${F}`;
  $('b3q').hidden = !b3I.some(i => i.liq && !i.fora);
  b3Soma();
  $('b3v').hidden = false;
  $('b3h').focus({ preventScroll: true });
  $('b3v').scrollIntoView({ block: 'start' });
}
const diasEntre2 = (a, b) => Math.round((dUTC(b) - dUTC(a)) / DIA);
function b3Soma() {
  const S = b3I.filter(i => i.ok),
    n = S.length,
    c = S.filter(i => i.k === 'o').length,
    d = n - c,
    D = b3I.map(i => i.data).sort();
  $('b3r').textContent =
    `De ${dia2(D[0])} a ${dia2(D.at(-1))}.${n ? ' ' + [c && `${c} ${c === 1 ? 'compra ou venda' : 'compras e vendas'}`, d && `${d} ${d === 1 ? 'dividendo' : 'dividendos'}`].filter(Boolean).join(' e ') + '.' : ''}`;
  $('b3g').textContent = n ? `Adicionar ${n} ${n === 1 ? 'item' : 'itens'}` : 'Nada marcado';
  $('b3g').disabled = !n;
  $('b3e').textContent = '';
}
$('b3v').addEventListener('change', e => {
  const i = b3I[e.target.closest('[data-k]')?.dataset.k];
  if (i) {
    i.ok = e.target.checked;
    e.target.closest('.exi').classList.toggle('nao', !i.ok);
    b3Soma();
  }
});
$('b3a').onclick = () => $('b3f').click();
$('b3f').onchange = e => {
  const f = e.target.files[0];
  e.target.value = '';
  planilhaB3(f);
};
$('b3c').onclick = () => {
  b3Fecha();
  $('b3a').focus();
};
$('b3g').onclick = async () => {
  const S = b3I.filter(i => i.ok);
  if (!S.length || !pronto) return;
  const C = S.filter(i => i.k === 'o').map(i => {
      const a = achar(i.t);
      return [novoId(), { t: i.t, tp: i.tp, q: i.q, v: i.v, data: i.data, p: a?.p || i.v, d12: a?.d12 || 0 }];
    }),
    D = S.filter(i => i.k === 'd').map(i => [novoId(), { t: i.t, v: i.v, data: i.data }]);
  const p = posicoes([...ops(), ...C.map(([id, o]) => ({ id, ...o }))]);
  if (p.falta)
    return ($('b3e').textContent =
      `A planilha tem uma venda de ${p.falta} maior do que as cotas registradas. Registre antes as compras mais antigas ou desmarque essa venda.`);
  $('b3g').disabled = true;
  $('b3g').textContent = 'Salvando…';
  const volta = async () => {
    if (C.length)
      await apagaVarios(
        'compras',
        C.map(x => x[0]),
      );
    if (D.length)
      await apagaVarios(
        'proventos',
        D.map(x => x[0]),
      );
  };
  try {
    if (C.length) await gravaVarios('compras', C);
    if (D.length) await gravaVarios('proventos', D);
    b3Fecha();
    b3Diz(
      `Pronto: ${[C.length && `${C.length} ${C.length === 1 ? 'compra ou venda' : 'compras e vendas'}`, D.length && `${D.length} ${D.length === 1 ? 'dividendo' : 'dividendos'}`].filter(Boolean).join(' e ')} na sua carteira.`,
    );
    avisa('Planilha importada.', async () => {
      await volta();
      b3Diz('');
    });
    sugere();
  } catch {
    try {
      await volta();
    } catch {}
    b3Soma();
    $('b3e').textContent = 'Não consegui salvar tudo, então nada foi adicionado. Tente de novo.';
  }
};
