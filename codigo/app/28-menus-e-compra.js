// Menu de três pontos e formulário de compra e venda

/* menu de três pontos: um aberto por vez; fecha ao escolher, ao tocar fora e com Esc */
{
  const fechaOp = m =>
    document.querySelectorAll('.op[open]').forEach(d => {
      if (d !== m) d.open = false;
    });
  document.addEventListener(
    'toggle',
    e => {
      const d = e.target;
      if (!d.classList?.contains('op') || !d.open) return;
      fechaOp(d);
      d.classList.remove('cima');
      const m = d.querySelector('.opm').getBoundingClientRect(),
        pe = matchMedia('(max-width:899px)').matches ? 76 : 8;
      d.classList.toggle('cima', m.bottom > innerHeight - pe && d.getBoundingClientRect().top > m.height + 64);
    },
    true,
  );
  document.addEventListener('click', e => {
    const f = e.target.dataset?.fo;
    if (f) {
      const [k, c] = f.split(':');
      if (k === 'lf') poeLemb(STO.config.get('lembrete'));
      vaiPara(FORM_PERFIL[k] || 'perfil', () => foca(k, c));
    }
    fechaOp(e.target.closest?.('.opm') ? null : e.target.closest?.('.op'));
  });
  document.addEventListener('keydown', e => {
    const d = e.key === 'Escape' && document.querySelector('.op[open]');
    if (d) {
      d.open = false;
      d.querySelector('summary').focus();
    }
  });
}
$('csel').onchange = () => {
  grafC();
  const p = hojeP($('csel').value);
  if (!edit) $('cv').value = p ? num(p) : '';
};
$('cda').addEventListener('input', () => {
  dataMexida = true;
});
$('cf').addEventListener('input', () => {
  titulo();
  dica();
  if (!edit) {
    S.b.cd = { q: $('cq').value, v: $('cv').value, t: $('csel').value };
    save();
  }
});
$('cc').onclick = () => {
  modo(null);
  fechaForm('cf');
};
$('cf').addEventListener('submit', async e => {
  e.preventDefault();
  if (!pronto) return;
  const E = m => {
      $('ce').textContent = m;
    },
    t = $('csel').value,
    q = ler($('cq').value),
    v = ler($('cv').value),
    d = dataMexida ? $('cda').value : hoje(),
    tp = $('cop').value,
    a = achar(t);
  if (!a) return E('Escolha um fundo.');
  if (!dataOk(d) || d > hoje()) return E('Escolha a data da operação, até hoje.');
  if (!Number.isInteger(q) || q < 1 || q > 1e8) return E('A quantidade precisa ser um número inteiro, como 10.');
  if (!(v > 0) || v > 1e6) return E('Informe o preço de 1 cota, como 8,80.');
  const velho = edit && ops().find(x => x.id === edit),
    id = velho && !velho.base ? edit : novoId(),
    o = { t, tp, q, v, data: d, p: a.p || v, d12: a.d12 || 0 },
    p = posicoes([...ops().filter(x => x.id !== edit), { ...o, id }]);
  if (p.falta)
    return E(
      tp === 'V'
        ? `Você não tinha ${cotas(q)} de ${t} nessa data.`
        : `Com essa mudança, a venda de ${p.falta} ficaria maior do que o que você tinha.`,
    );
  E('');
  $('cs').disabled = true;
  try {
    await grava('compras', id, o);
    if (velho?.base)
      try {
        await apaga('base', edit);
      } catch (x) {
        await apaga('compras', id);
        throw x;
      }
    S.b.cd = null;
    save();
    if (velho) desfazer('cundo');
    else
      desfazer('cundo', `${tp === 'V' ? 'Venda' : 'Compra'} de ${cotas(q)} de ${t} salva.`, () => {
        const f = posicoes(ops().filter(x => x.id !== id)).falta;
        return f ? Promise.reject() : apaga('compras', id);
      });
    modo(null);
    sugere();
    fechaForm('cf');
  } catch {
    E('Não consegui salvar. Seus dados continuam no formulário, tente de novo.');
  }
  $('cs').disabled = false;
});
$('cl').onclick = e => {
  const d = e.target.dataset;
  if (d.e) {
    modo(null);
    $('csel').value = d.e;
    $('cv').value = num(hojeP(d.e));
    dica();
    irForm();
  }
  if (d.pr) {
    if (ativos().some(a => a.t === d.pr)) escolher(d.pr);
    else {
      const a = achar(d.pr);
      S.b.meus.push({ t: d.pr, p: a.p, d12: a.d12, tipo: 'FII' });
      escolher(d.pr);
    }
    location.hash = 'fundos';
    setTimeout(() => {
      $('bp').scrollIntoView({ block: 'center' });
      $('bp').focus();
    }, 60);
  }
};
