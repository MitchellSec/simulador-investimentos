// Comprovante e formulário de despesa

async function comprovante(a) {
  if (
    eExtrato(a) ||
    (a &&
      /^\s*(OFXHEADER|<\?xml|<\?OFX|<OFX)/i.test(
        typeof a === 'string'
          ? a
          : await a
              .slice(0, 60)
              .text()
              .catch(() => ''),
      ))
  )
    return extrato(a);
  if (cpLendo || !a) return;
  location.hash = 'despesas';
  if (!NV) return cpDiz('Esta é a cópia de teste. A leitura de comprovante funciona no site e no app.');
  if (typeof a !== 'string' && a.size > 15e6)
    return cpDiz('Esse arquivo passa de 15 MB. Envie um print do comprovante.');
  cpLendo = true;
  cpDiz('Lendo o comprovante… A primeira vez demora um pouco mais.');
  setTimeout(() => $('cpv').scrollIntoView({ block: 'center' }), 80);
  let r;
  try {
    const t = await leArquivo(a);
    const h = lerHolerite(t);
    if (h && (h.liq || h.bruto)) {
      cpLendo = false;
      cpDiz('');
      return holeriteVe(h);
    }
    if (lerExtrato.ePdf(t)) {
      cpLendo = false;
      return extrato(t);
    }
    r = lerComprovante(t, hoje());
  } catch (e) {
    cpLendo = false;
    console.warn(e);
    return cpDiz(
      e?.name === 'PasswordException'
        ? 'Esse PDF tem senha. Envie um print do comprovante.'
        : navigator.onLine
          ? 'Não consegui abrir esse arquivo. Envie um PDF, uma foto ou um print.'
          : 'Para ler o primeiro comprovante, é preciso internet.',
      'Registrar à mão',
      () => {
        cpDiz('');
        modoD(null);
        foca('dspf', 'dsp-n');
      },
    );
  }
  cpLendo = false;
  const T = [...STO.despesas.values()];
  if (r.recebido)
    return cpDiz(`Esse comprovante é de dinheiro que você recebeu${r.v ? `, ${brl(r.v)}` : ''}. Não virou despesa.`);
  if (r.falhou)
    return cpDiz('Esse pagamento parece não ter sido concluído. Não virou despesa.', 'Registrar mesmo assim', () =>
      cpForm(r),
    );
  if (r.id && T.some(d => d.cp === r.id))
    return cpDiz(`Esse comprovante já está registrado: ${nomeD(T.find(d => d.cp === r.id))}, ${brl(r.v)}.`);
  if (!r.v) return cpForm(r, 'Não achei o valor nesse comprovante. Preencha o que falta.');
  const m = (r.data || hoje()).slice(0, 7),
    antes = T.filter(d => d.n && mesmo(d.n, r.n)).sort(datasDesc)[0],
    c = antes?.c || palpite(r.n);
  if (
    r.data &&
    T.some(d => d.rep === 'n' && d.data === r.data && Math.abs(d.v - r.v) < 0.005 && (mesmo(d.n, r.n) || !d.cp))
  )
    return cpForm(r, 'Já existe uma despesa com esse valor nesse dia. Confira antes de salvar.', c);
  if (r.agendado) return cpForm(r, 'Esse pagamento está agendado. Confira a data antes de salvar.', c);
  if (r.proprio) return cpForm(r, 'Parece uma transferência entre contas suas. Só salve se for mesmo um gasto.', c);
  if (!r.certo)
    return cpForm(
      r,
      `Confira antes de salvar. ${!r.data ? 'Não achei a data.' : !r.n ? 'Não achei para quem foi.' : 'Há mais de um valor no comprovante.'}`,
      c,
    );
  // conta do mês que já estava esperando esse pagamento: só marca como paga
  const L = despesasDoMes(T, m).filter(d => d.rep !== 'n' && !d.pg.includes(m) && Math.abs(d.v - r.v) < 0.005),
    conta = L.find(d => mesmo(d.n, r.n)) || (L.length === 1 && c !== 'out' && L[0].c === c ? L[0] : null);
  dM = m;
  dCat = '';
  try {
    if (conta) {
      const o = STO.despesas.get(conta.id);
      await grava('despesas', o.id, { ...o, pg: [...o.pg, m].sort().slice(-300) });
      despesas();
      cpDiz(`${nomeD(o)}, ${brl(o.v)}: a conta de ${nomeMes(m)} foi marcada como paga.`);
      avisa('Conta marcada como paga.', async () => {
        await grava('despesas', o.id, o);
        cpDiz('');
      });
      return;
    }
    const id = novoId();
    await grava('despesas', id, { n: r.n, v: r.v, data: r.data, c, rep: 'n', ...(r.id ? { cp: r.id } : {}), pg: [] });
    modoD(null);
    despesas();
    const lc = LIM()[c],
      g = porCategoria(deM(m)).find(x => x.c === c)?.v || 0;
    cpDiz(
      `Despesa salva: ${r.n}, ${brl(r.v)}, ${dia2(r.data)}, em ${CATS[c]}.${lc && estadoLimite(g, lc) === 'passou' ? ` ${CATS[c]} passou do limite em ${brl(g - lc)}.` : ''}`,
      'Editar',
      () => {
        cpDiz('');
        modoD(id);
        foca('dspf', 'dsp-n');
      },
    );
    avisa('Despesa salva pelo comprovante.', async () => {
      await apaga('despesas', id);
      cpDiz('');
    });
  } catch {
    cpForm(r, 'Não consegui salvar. Confira e tente de novo.', c);
  }
}
// Preenche o formulário com o que foi lido, para a pessoa conferir
function cpForm(r, t, c) {
  dM = (r.data || hoje()).slice(0, 7);
  despesas();
  modoD(null);
  cpId = r.id || '';
  $('dsp-n').value = r.n;
  $('dsp-v').value = r.v ? num(r.v) : '';
  $('dsp-dt').value = r.data || hoje();
  $('dsp-c').value = c || palpite(r.n);
  ajeitaD();
  cpDiz(t || '');
  foca('dspf', r.v ? (r.n ? 'dsp-dt' : 'dsp-n') : 'dsp-v');
  if (t) $('cpv').scrollIntoView({ block: 'start' });
}
$('cpa').onclick = () => $('cpf').click();
$('cpf').onchange = e => {
  const f = e.target.files[0];
  e.target.value = '';
  comprovante(f);
};
// O que chegou pelo Compartilhar espera a pessoa entrar (ou seguir como visitante) e os registros carregarem
// Arquivo que veio de outro app: planilha do Excel vai para a importação da B3; o resto, para as despesas
async function abreArquivo(a) {
  const h = typeof a === 'string' ? '' : await a.slice(0, 4).text().catch(() => '');
  if (h !== 'PK\x03\x04') return comprovante(a);
  trocaTipo('f');
  vaiPara('inv', () => planilhaB3(a));
}
function cpVez() {
  if (!cpFila || !pronto || !$('ent').hidden || !$('guia').hidden) return;
  const a = cpFila;
  cpFila = null;
  setTimeout(() => abreArquivo(a), 0);
}
async function cpChegou() {
  if (NAT) {
    const r = await NAT('recebido');
    if (r.dados) cpFila = new File([Uint8Array.from(atob(r.dados), x => x.charCodeAt(0))], String(r.nome || 'arquivo').slice(-80), { type: r.mime || '' });
    else if (r.texto) cpFila = r.texto;
    else if (r.grande) cpDiz('Esse arquivo passa de 15 MB. Envie um print do comprovante.');
  } else if (/[?&]recebido=/.test(location.search)) {
    history.replaceState(null, '', location.pathname + '#despesas');
    try {
      const c = await caches.open('recebido'),
        x = await c.match('recebido');
      await caches.delete('recebido');
      if (x) {
        const b = await x.blob();
        const nome = decodeURIComponent(x.headers.get('X-Nome') || '');
        cpFila = nome ? new File([b], nome, { type: b.type }) : /^text\/plain/.test(b.type) ? await b.text() : b;
      }
    } catch {}
  }
  cpVez();
}
window.chegouArquivo = () => {
  cpChegou();
};
$('dsp-c').value = 'out';
$('dsp-x2').onclick = () => {
  modoD(null);
  fechaForm('dspf');
};
$('dspf').addEventListener('submit', async e => {
  e.preventDefault();
  if (!pronto) return;
  const n = $('dsp-n').value.trim(),
    v = ler($('dsp-v').value),
    d = $('dsp-dt').value,
    rep = $('dsp-r').value,
    x = +$('dsp-x').value,
    E = t => ($('dsp-e').textContent = t);
  if (!(v > 0) || v > 1e8) return E('Informe o valor, como 50,00.');
  if (!dataOk(d) || d.slice(0, 7) < dMin || d.slice(0, 7) > dMax())
    return E('Confira a data: de 2020 até 2 anos à frente.');
  if (rep === 'p' && !(Number.isInteger(x) && x >= 2 && x <= 420)) return E('Informe quantas parcelas, a partir de 2.');
  const id = ded,
    o = STO.despesas.get(id),
    m = d.slice(0, 7),
    nova = {
      n,
      v,
      data: d,
      c: $('dsp-c').value,
      rep,
      ...(rep === 'p' ? { x } : {}),
      ...(rep === 'm' && o?.ate >= m ? { ate: o.ate } : {}),
      ...(o?.cp ? { cp: o.cp } : !o && cpId ? { cp: cpId } : {}),
      pg: (o?.pg || []).filter(p => p >= m),
    },
    corta = o?.rep === 'm' && m > o.data.slice(0, 7);
  E('');
  $('dsp-s').disabled = true;
  const nid = o && !corta ? id : novoId();
  try {
    await grava('despesas', nid, nova);
    if (corta)
      try {
        await grava('despesas', id, {
          ...o,
          ate: o.ate && o.ate < prevM(m) ? o.ate : prevM(m),
          pg: o.pg.filter(p => p < m),
        });
      } catch (x) {
        await apaga('despesas', nid);
        throw x;
      }
    dM = m;
    dCat = '';
    modoD(null);
    fechaForm('dspf');
    despesas();
    const lc = LIM()[nova.c],
      gc = porCategoria(deM(m)).find(x => x.c === nova.c)?.v || 0,
      el = lc ? estadoLimite(gc, lc) : 'ok';
    avisa(
      (o ? 'Despesa atualizada.' : 'Despesa salva.') +
        (el === 'passou'
          ? ` ${CATS[nova.c]} passou do limite em ${brl(gc - lc)}.`
          : el === 'perto'
            ? ` ${CATS[nova.c]}: ${brl(gc)} de ${brl(lc)} do limite.`
            : ''),
      async () => {
        if (corta || !o) await apaga('despesas', nid);
        if (o) await grava('despesas', id, o);
      },
    );
  } catch {
    E('Não consegui salvar. Seus dados continuam no formulário, tente de novo.');
  }
  $('dsp-s').disabled = false;
});
$('dsp-li').onclick = async e => {
  const { xe, xp, xd } = e.target.dataset,
    id = xe || xp || xd,
    o = STO.despesas.get(id);
  if (!o) return;
  const E = t => ($('dsp-le').textContent = t);
  E('');
  if (xe) {
    modoD(xe);
    foca('dspf', 'dsp-v');
    return;
  }
  try {
    if (xp) {
      const pg = o.pg.includes(dM) ? o.pg.filter(m => m !== dM) : [...o.pg, dM].sort().slice(-300);
      await grava('despesas', id, { ...o, pg });
      return;
    }
    if (ded === id) modoD(null);
    const volta = () => grava('despesas', id, o);
    if (o.rep === 'm' && dM > o.data.slice(0, 7)) {
      await grava('despesas', id, { ...o, ate: prevM(dM) });
      avisa(`${nomeD(o)} não entra mais a partir de ${nomeMes(dM)}. Os meses anteriores continuam.`, volta);
    } else {
      await apaga('despesas', id);
      avisa(
        o.rep === 'p' ? `Despesa excluída, com todas as parcelas: ${nomeD(o)}.` : `Despesa excluída: ${nomeD(o)}.`,
        volta,
      );
    }
  } catch {
    E('Não consegui salvar. Tente de novo.');
  }
};
