// Eventos do simulador, botão voltar e aviso com desfazer

/* ---------- eventos ---------- */
$('form').addEventListener('submit', e => e.preventDefault());
$('form').addEventListener('input', e => {
  const t = e.target,
    a = t.dataset.a;
  if (t.dataset.y) {
    const v = C.anos[t.dataset.y];
    delete C.anos[t.dataset.y];
    C.anos[t.value] = v;
    render();
    $('s' + t.value).focus();
    return;
  }
  if (t.dataset.jx) C.hist = liga(C.hist, t.dataset.jx, t.checked);
  else if (a) C.anos[a] = t.value;
  else C[t.id] = t.value;
  render();
});
$('form').addEventListener('focusout', e => {
  const t = e.target,
    a = t.dataset?.a;
  if (!['ini', 'ap', 'meta'].includes(t.id) && a == null) return;
  if (a != null && !(a in C.anos)) return;
  const v = ler(t.value);
  if (v == null || isNaN(v)) return;
  t.value = num(v);
  if (a) C.anos[a] = t.value;
  else C[t.id] = t.value;
  save();
});
document.querySelectorAll('[data-m]').forEach(
  b =>
    (b.onclick = () => {
      C.modo = b.dataset.m;
      dvE().on = false;
      dvTela();
      render();
      dizBase();
    }),
);
$('add').onclick = () => {
  const a = livre(C.anos, nAnos);
  if (!a) return;
  C.anos[a] = '';
  render();
  $('y' + a).focus();
};
$('yrs').addEventListener('click', e => {
  const x = e.target.dataset.x;
  if (x) {
    const v = guardaSim();
    delete C.anos[x];
    render();
    $('add').focus();
    avisa('Reajuste removido.', v);
  }
});
[0, 1].forEach(
  k =>
    ($('c' + k).onclick = () => {
      S.cur = k;
      fill();
    }),
);
/* voltar: cada coisa aberta vira uma camada; o botão da tela e o voltar do Android fecham a de cima */
const CAM = [];
let pulaPop = false,
  telaAtual = location.hash,
  telaAntes = null;
function camada(id, fn) {
  if (CAM.some(c => c.id === id)) return;
  CAM.push({ id, fn, h: location.hash });
  try {
    history.pushState({ cam: id }, '');
  } catch {}
}
function semCamada(id) {
  const i = CAM.findIndex(c => c.id === id);
  if (i < 0) return;
  CAM.splice(i, 1);
  if (history.state?.cam === id) {
    pulaPop = true;
    history.back();
  }
}
addEventListener('popstate', () => {
  if (pulaPop) {
    pulaPop = false;
    return;
  }
  const c = CAM.at(-1);
  if (location.hash !== telaAtual || history.state?.cam || !c || c.h !== location.hash) return;
  CAM.pop();
  c.fn();
});
addEventListener('hashchange', () => {
  telaAntes = telaAtual;
  telaAtual = location.hash;
});
document.querySelectorAll('[data-pag]').forEach(
  b =>
    (b.onclick = () => {
      if (telaAntes != null && telaAntes !== location.hash && !history.state?.cam) history.back();
      else if (/^#(perfil-|dividendos|escolher-fundo)/.test(location.hash)) {
        // aberta direto, por um aviso ou link: sobe para a tela de cima sem criar um passo a mais no voltar
        const sobe = { '#dividendos': '#carteira', '#escolher-fundo': '#fundos' }[location.hash] || '#perfil';
        telaAtual = null;
        location.replace(sobe);
      } else location.hash = 'inicio';
    }),
);
/* aviso com desfazer, para toque sem querer */
let avT;
// aviso simples, sem o botão Desfazer
function avisaSo(txt) {
  avisa(txt, () => {});
  $('avz').lastElementChild.hidden = true;
}
function avisa(txt, volta) {
  const e = $('avz'),
    b = e.lastElementChild;
  clearTimeout(avT);
  b.textContent = 'Desfazer';
  b.hidden = false;
  e.firstElementChild.textContent = txt;
  e.hidden = false;
  const fim = () => {
    e.hidden = true;
  };
  b.onclick = async () => {
    clearTimeout(avT);
    b.disabled = true;
    try {
      await volta();
      fim();
    } catch {
      e.firstElementChild.textContent = 'Não consegui desfazer. Tente de novo.';
      avT = setTimeout(fim, 8000);
    }
    b.disabled = false;
  };
  avT = setTimeout(fim, 8000);
}
const guardaSim = () => {
  const f = structuredClone({ cen: S.cen, cur: S.cur, view: S.view });
  return () => {
    S = { ...S, ...structuredClone(f) };
    fill();
  };
};
const umSo = () => {
  if (S.cen.length < 2) return;
  const v = guardaSim();
  S.cen = [S.cen[0]];
  S.cur = 0;
  fill();
  avisa('Comparação fechada.', v);
};
$('cenv').onclick = () => {
  umSo();
  semCamada('cen');
  $('form').scrollIntoView({ block: 'start' });
};
$('cmp').onclick = () => {
  camada('cen', umSo);
  S.cen.push({ ...structuredClone(C), nome: 'Cenário B' });
  S.cur = 1;
  fill();
  $('nome').focus();
  $('nome').select();
};
$('del').onclick = () => {
  const v = guardaSim(),
    n = nomeDe(S.cur);
  S.cen.splice(S.cur, 1);
  S.cur = 0;
  fill();
  semCamada('cen');
  $('cmp').focus();
  avisa(`${n} removido.`, v);
};
$('rst').onclick = () => {
  const v = guardaSim(),
    a = S.auto,
    t = S.antes;
  S = { ...zero(), b: S.b };
  fill();
  baseia();
  semCamada('cen');
  avisa('Voltou ao exemplo.', () => {
    S.auto = a;
    if (t) S.antes = t;
    else delete S.antes;
    v();
  });
};
document.querySelectorAll('[data-bv]').forEach(
  b =>
    (b.onclick = () => {
      S.b.bv = b.dataset.bv;
      bolsa();
      save();
    }),
);
document.querySelectorAll('[data-tv]').forEach(
  b =>
    (b.onclick = () => {
      const k = b.dataset.tv;
      S.b.tv = { ...S.b.tv, [k]: b.dataset.v };
      ({ r: () => rfTab?.(), h: projecao, e: evolucao, g: rendeu })[k]();
      save();
    }),
);
const copiaBt = async (b, t) => {
  try {
    await copiaTxt(t);
    b.textContent = 'Copiada';
  } catch {
    b.textContent = 'Não foi possível copiar';
  }
  setTimeout(() => (b.textContent = 'Copiar tabela'), 2000);
};
document
  .querySelectorAll('[data-cp]')
  .forEach(
    b =>
      (b.onclick = () =>
        copiaBt(b, [...$(b.dataset.cp).rows].map(l => [...l.cells].map(c => c.textContent).join('\t')).join('\n'))),
  );
$('va').onclick = () => {
  S.view = 'a';
  table();
  save();
};
$('vm').onclick = () => {
  S.view = 'm';
  table();
  save();
};
$('cp').onclick = () => copiaBt($('cp'), T.map(r => r.join('\t')).join('\n'));
sonda($('svg'), tip, () => {
  $('tip').hidden = true;
  document.querySelectorAll('#svg g').forEach(g => (g.style.opacity = 1));
});
