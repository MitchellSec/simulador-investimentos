// Perfil > Segurança: bloqueio do app com PIN, senha, desenho e biometria

/* O bloqueio protege de quem pega o aparelho destravado. Fica só neste aparelho: do código guardamos um resumo
   (PBKDF2 com sal), nunca o próprio código. A digital e o rosto são conferidos pelo aparelho; o app só recebe sim ou não.
   Quem esquece o código sai da conta e entra de novo. O nucleo/tema.js esconde a página antes de ela aparecer. */
const TK = 'juros-trava',
  TSEG = { pin: 'PIN', senha: 'senha', desenho: 'desenho' },
  TVOLTAS = 250000,
  b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))),
  de64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const trava = () => {
  try {
    const t = JSON.parse(localStorage.getItem(TK));
    return t?.h && TSEG[t.t] ? t : null;
  } catch {
    return null;
  }
};
const travaPoe = t => {
  try {
    t ? localStorage.setItem(TK, JSON.stringify(t)) : localStorage.removeItem(TK);
  } catch {}
};
const travaOk = () => {
  try {
    sessionStorage.setItem('trava-ok', Date.now());
  } catch {}
};
async function travaResumo(v, sal) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(v), 'PBKDF2', false, ['deriveBits']);
  return b64(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: de64(sal), iterations: TVOLTAS }, k, 256));
}

/* ---------- a tela ---------- */
let tv = null;
const TVT = {
  abrir: { pin: 'Digite seu PIN', senha: 'Digite sua senha', desenho: 'Faça seu desenho' },
  criar: { pin: 'Crie um PIN de 4 a 6 números', senha: 'Crie uma senha', desenho: 'Crie um desenho' },
  repetir: { pin: 'Digite o PIN de novo', senha: 'Digite a senha de novo', desenho: 'Repita o desenho' },
};
// modo: abrir (bloqueado), confere (pede o código atual) ou criar. Devolve o código criado, true ou null se a pessoa desistir
function travaTela(modo, tipo) {
  if (tv) tv.fim(null);
  return new Promise(ok => {
    const antes = document.activeElement;
    tv = {
      modo,
      tipo,
      v: '',
      um: null,
      fim(r) {
        tv = null;
        $('trv').hidden = true;
        $('tvc').innerHTML = '';
        for (const e of document.body.children) if (e !== $('trv')) e.inert = false;
        if (modo !== 'abrir') antes?.focus?.({ preventScroll: true });
        ok(r);
      },
    };
    for (const e of document.body.children) if (e !== $('trv')) e.inert = true;
    $('trv').hidden = false;
    $('tvs').hidden = modo === 'abrir';
    $('tve').hidden = modo !== 'abrir';
    $('tvz').hidden = true;
    travaCorpo();
    travaEspera();
  });
}
const tecla = (k, i, r = k) => `<button type="button" data-tk="${k}" aria-label="${r}">${i}</button>`;
function travaCorpo(aviso = '') {
  const t = trava(),
    { modo, tipo, um } = tv,
    abre = modo !== 'criar',
    bio = abre && modo === 'abrir' && t?.bio;
  tv.v = '';
  $('tvt').textContent = TVT[abre ? 'abrir' : um ? 'repetir' : 'criar'][tipo];
  $('tvm').textContent = aviso;
  $('tvb').hidden = !bio || tipo === 'pin';
  const cont = '<button type="button" class="go" id="tvg" disabled>Continuar</button>';
  if (tipo === 'pin')
    $('tvc').innerHTML =
      `<p class="tvp" id="tvp" role="status"></p><div class="tvk">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => tecla(n, n)).join('')}${bio ? tecla('bio', icBio, 'Usar biometria') : '<span></span>'}${tecla(0, 0)}${tecla('apaga', icG('<path d="M9 5h11v14H9l-6-7zM12 9.500l5 5M17 9.500l-5 5"/>'), 'Apagar')}</div>${abre ? '' : cont}`;
  else if (tipo === 'senha') {
    $('tvc').innerHTML =
      `<form class="tvf" id="tvf" novalidate><label class="so" for="tvi">Senha do app</label><div class="f"><input type="password" id="tvi" autocomplete="off" maxlength="64"></div>${abre ? '' : '<p class="hint">Use 6 ou mais letras e números. Não precisa ser a senha da sua conta.</p>'}<button class="go">${abre ? 'Abrir' : 'Continuar'}</button></form>`;
    $('tvf').onsubmit = e => {
      e.preventDefault();
      travaConfere($('tvi').value);
    };
    $('tvi').focus();
  } else {
    $('tvc').innerHTML =
      `<div class="tvd" id="tvd" role="group" aria-label="Pontos do desenho"><svg viewBox="0 0 300 300" aria-hidden="true"><polyline id="tvl" points=""/></svg>${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button type="button" data-tp="${n}" aria-label="Ponto ${n}"><i></i></button>`).join('')}</div>${abre ? '' : '<p class="hint" style="text-align:center">Ligue 4 ou mais pontos.</p>'}<button type="button" class="lnk" id="tvg" hidden>Confirmar desenho</button>`;
    travaDesenho();
  }
  travaPontos();
}
const icBio = icG('<path d="M12 11v3c0 2-.500 4-1.500 6M8 11a4 4 0 0 1 8 0c0 3 0 5-1 8M5 13v-2a7 7 0 0 1 14 0v4M6 18c.700-1.200 1-2.500 1-4"/>');
function travaPontos() {
  if (tv?.tipo !== 'pin') return;
  const n = tv.modo === 'criar' ? Math.max(4, tv.v.length) : trava()?.n || 4;
  $('tvp').innerHTML = `<span class="so">${tv.v.length} de ${n} números</span>` + Array.from({ length: n }, (_, i) => `<i${i < tv.v.length ? ' class="on"' : ''}></i>`).join('');
  if ($('tvg')) $('tvg').disabled = tv.v.length < 4;
}
function travaTecla(k) {
  if (!tv || tv.tipo !== 'pin' || tv.ocupado) return;
  if (k === 'bio') return travaBio();
  if (k === 'apaga') tv.v = tv.v.slice(0, -1);
  else if (tv.v.length < 6) {
    tv.v += k;
    if (tv.v.length === 1) $('tvm').textContent = '';
  }
  travaPontos();
  if (tv.modo !== 'criar' && tv.v.length >= (trava()?.n || 4)) travaConfere(tv.v);
}
function travaDesenho() {
  const d = $('tvd'),
    B = [...d.querySelectorAll('button')];
  let dedo = false,
    fio = null;
  const linha = () => {
      const P = [...tv.v].map(n => `${((n - 1) % 3) * 100 + 50},${Math.floor((n - 1) / 3) * 100 + 50}`);
      $('tvl').setAttribute('points', [...P, ...(fio && P.length ? [fio] : [])].join(' '));
      B.forEach(b => b.classList.toggle('on', tv.v.includes(b.dataset.tp)));
    },
    liga = n => {
      if (tv.v.includes(n)) return;
      // passar por cima de um ponto também liga ele
      const u = +tv.v.at(-1),
        m = u ? (u + +n) / 2 : 0,
        reto = u && Number.isInteger(m) && Math.abs(((u - 1) % 3) - ((n - 1) % 3)) !== 1 && Math.abs(Math.floor((u - 1) / 3) - Math.floor((n - 1) / 3)) !== 1;
      if (reto && !tv.v.includes(String(m))) tv.v += m;
      tv.v += n;
      linha();
    },
    limpa = () => {
      tv.v = '';
      fio = null;
      linha();
    },
    acha = e => {
      const r = d.getBoundingClientRect(),
        x = ((e.clientX - r.left) / r.width) * 300,
        y = ((e.clientY - r.top) / r.height) * 300;
      fio = `${x.toFixed(0)},${y.toFixed(0)}`;
      const c = Math.floor(x / 100),
        l = Math.floor(y / 100);
      if (c >= 0 && c < 3 && l >= 0 && l < 3 && Math.hypot(x - c * 100 - 50, y - l * 100 - 50) < 34) liga(String(l * 3 + c + 1));
      linha();
    };
  d.onpointerdown = e => {
    if (tv.ocupado) return;
    dedo = true;
    limpa();
    $('tvm').textContent = '';
    d.setPointerCapture(e.pointerId);
    acha(e);
  };
  d.onpointermove = e => {
    if (dedo) acha(e);
  };
  d.onpointerup = d.onpointercancel = () => {
    if (!dedo) return;
    dedo = false;
    fio = null;
    linha();
    if (tv.v.length > 1) travaConfere(tv.v);
    else limpa();
  };
  // teclado e leitor de tela: liga ponto por ponto e confirma no botão
  d.onclick = e => {
    const b = e.target.closest('[data-tp]');
    if (!b || e.detail) return;
    liga(b.dataset.tp);
    $('tvg').hidden = tv.v.length < 4;
  };
}
async function travaConfere(v) {
  const q = tv,
    t = trava();
  if (!q || q.ocupado) return;
  if (q.modo === 'criar') {
    const curto = { pin: v.length < 4, senha: v.trim().length < 6, desenho: v.length < 4 }[q.tipo];
    if (curto) return travaCorpo({ pin: 'Use pelo menos 4 números.', senha: 'Use pelo menos 6 letras ou números.', desenho: 'Ligue pelo menos 4 pontos.' }[q.tipo]);
    if (q.tipo === 'pin' && !q.um && (/^(\d)\1+$/.test(v) || '0123456789'.includes(v) || '9876543210'.includes(v)))
      return travaCorpo('Esse PIN é fácil de adivinhar. Escolha outro.');
    if (!q.um) {
      q.um = v;
      return travaCorpo();
    }
    if (q.um !== v) {
      q.um = null;
      return travaCorpo('Não ficou igual. Comece de novo.');
    }
    return q.fim(v);
  }
  if (!t) return q.fim(true);
  if (t.ate > Date.now()) return travaEspera();
  if (!v) return;
  q.ocupado = true;
  const certo = (await travaResumo(v, t.sal)) === t.h;
  q.ocupado = false;
  if (tv !== q) return;
  if (certo) {
    travaPoe({ ...t, err: 0, ate: 0 });
    return q.fim(true);
  }
  const err = (t.err || 0) + 1;
  travaPoe({ ...t, err, ate: err >= 5 ? Date.now() + [30, 60, 300, 900][Math.min(err - 5, 3)] * 1000 : 0 });
  $('trv').classList.add('nao');
  setTimeout(() => $('trv').classList.remove('nao'), 400);
  travaCorpo(q.tipo === 'pin' ? 'PIN errado. Tente de novo.' : q.tipo === 'senha' ? 'Senha errada. Tente de novo.' : 'Desenho errado. Tente de novo.');
  travaEspera();
}
// depois de 5 erros, cada tentativa espera mais
let tvRel = 0;
function travaEspera() {
  clearInterval(tvRel);
  const anda = () => {
    const f = Math.ceil(((trava()?.ate || 0) - Date.now()) / 1000),
      para = !!tv && tv.modo !== 'criar' && f > 0;
    $('tvc').inert = para;
    if (para) $('tvm').textContent = `Muitas tentativas. Espere ${f > 60 ? Math.ceil(f / 60) + ' minutos' : f + (f > 1 ? ' segundos' : ' segundo')}.`;
    else {
      clearInterval(tvRel);
      if (/^Muitas/.test($('tvm').textContent)) $('tvm').textContent = '';
    }
  };
  anda();
  if ($('tvc').inert) tvRel = setInterval(anda, 1000);
}
$('tvc').addEventListener('click', e => {
  const k = e.target.closest('[data-tk]');
  if (k) travaTecla(k.dataset.tk);
  else if (e.target.closest('#tvg')) travaConfere(tv.v);
});
document.addEventListener('keydown', e => {
  if (!tv) return;
  if (e.key === 'Escape' && tv.modo !== 'abrir') return tv.fim(null);
  if (tv.tipo !== 'pin' || e.ctrlKey || e.metaKey || $('tvc').inert) return;
  if (/^\d$/.test(e.key)) travaTecla(e.key);
  else if (e.key === 'Backspace') travaTecla('apaga');
  else if (e.key === 'Enter' && tv.modo === 'criar' && tv.v.length >= 4 && document.activeElement?.id !== 'tvg') travaConfere(tv.v);
});
$('tvs').onclick = () => tv?.fim(null);
addEventListener('hashchange', () => {
  if (tv && tv.modo !== 'abrir') tv.fim(null);
});
$('tve').onclick = () => {
  $('tvz').hidden = !$('tvz').hidden;
  if (!$('tvz').hidden) $('tvn').focus();
};
$('tvn').onclick = () => {
  $('tvz').hidden = true;
  $('tve').focus();
};
$('tvq').onclick = () => sair('O bloqueio foi desligado. Entre de novo para ver seus dados.');

/* ---------- biometria: a do Android no app, a do navegador no site ---------- */
async function bioPode() {
  if (NAT) return APP < 7 ? 'velho' : (await NAT('biometria', { acao: 'pode' })).ok ? 'sim' : 'nao';
  try {
    return (await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()) ? 'sim' : 'nao';
  } catch {
    return 'nao';
  }
}
const sorte = n => crypto.getRandomValues(new Uint8Array(n));
async function bioCria(reserva) {
  if (NAT) return (await NAT('biometria', { acao: 'pede', reserva })).ok ? { n: 1 } : null;
  const c = await navigator.credentials.create({
    publicKey: {
      challenge: sorte(32),
      rp: { name: 'Rendário' },
      user: { id: sorte(16), name: 'Bloqueio do Rendário', displayName: 'Bloqueio do Rendário' },
      pubKeyCredParams: [
        { type: 'public-key', alg: -7 },
        { type: 'public-key', alg: -257 },
      ],
      authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged' },
      timeout: 60000,
    },
  });
  return c ? { w: b64(c.rawId) } : null;
}
async function bioAbre(t) {
  if (NAT) return !!(await NAT('biometria', { acao: 'pede', reserva: 'Usar ' + TSEG[t.t] })).ok;
  const c = await navigator.credentials.get({
    publicKey: {
      challenge: sorte(32),
      allowCredentials: [{ type: 'public-key', id: de64(t.bio.w), transports: ['internal'] }],
      userVerification: 'required',
      timeout: 60000,
    },
  });
  // o quarto bit diz que o aparelho conferiu a pessoa, e não só um toque
  return !!c && (new Uint8Array(c.response.authenticatorData)[32] & 4) === 4;
}
async function travaBio() {
  const q = tv,
    t = trava();
  if (!q || !t?.bio || q.bio) return;
  q.bio = true;
  let ok = false;
  try {
    ok = await bioAbre(t);
  } catch {}
  q.bio = false;
  if (tv !== q) return;
  if (ok) {
    travaPoe({ ...t, err: 0, ate: 0 });
    q.fim(true);
  } else $('tvm').textContent = `Use ${t.t === 'pin' ? 'o PIN' : t.t === 'senha' ? 'a senha' : 'o desenho'} ou tente a biometria de novo.`;
}
$('tvb').onclick = travaBio;

/* ---------- quando bloquear ---------- */
async function travaFecha() {
  const t = trava();
  if (!t || tv?.modo === 'abrir') return;
  document.documentElement.dataset.trava = '';
  const p = travaTela('abrir', t.t);
  // no app a biometria já abre sozinha; no navegador ela precisa de um toque
  if (t.bio && NAT) travaBio();
  if (await p) travaOk();
  delete document.documentElement.dataset.trava;
}
function travaTira() {
  travaPoe(null);
  if (tv?.modo === 'abrir') tv.fim(null);
}
const travaPassou = () => {
  const t = trava();
  let f = -1;
  try {
    f = Date.now() - (+sessionStorage.getItem('trava-ok') || 0);
  } catch {}
  return !!t && !(f >= 0 && f < t.ap * 60000);
};
document.addEventListener('visibilitychange', () => {
  if (!trava() || 'trava' in document.documentElement.dataset) return;
  if (document.visibilityState === 'hidden') travaOk();
  else if (travaPassou()) travaFecha();
});
addEventListener('pagehide', () => {
  if (trava() && !('trava' in document.documentElement.dataset)) travaOk();
});
// sem conta aberta não há o que proteger
if (trava() && !ses) travaTira();
if (trava() && 'trava' in document.documentElement.dataset) travaFecha();
else delete document.documentElement.dataset.trava;

/* ---------- Perfil > Segurança ---------- */
const sgDiz = (t, ruim) => {
  $('sgm').textContent = t;
  $('sgm').className = ruim ? 'err' : 'hint';
};
let sgBio = null;
const sgTexto = () => {
  const t = trava();
  return t ? `Bloqueio por ${TSEG[t.t]}${t.bio ? ' e biometria' : ''}` : 'Bloqueio do app, biometria e sua conta';
};
function sgTela() {
  const t = trava();
  $('sgt').disabled = !ses;
  $('sgv').hidden = !!ses;
  $('sgt').querySelectorAll('input').forEach(e => (e.checked = e.value === (t?.t || 'nao')));
  $('sgx').hidden = !t;
  $('sga').value = String(t?.ap ?? 1);
  $('sgc').textContent = t ? `Trocar ${TSEG[t.t]}` : '';
  $('sgb').checked = !!t?.bio;
  $('sgb').disabled = sgBio !== 'sim' && !t?.bio;
  $('sgbt').innerHTML = {
    sim: `Digital ou rosto. O ${t ? TSEG[t.t] : 'código'} continua valendo como reserva`.replace('O senha', 'A senha'),
    nao: 'Este aparelho não tem digital ou rosto cadastrado, ou o navegador não permite',
    velho: 'Precisa do app 1.5. <a href="rendario.apk">Baixar a versão nova</a>',
  }[sgBio] || 'Verificando…';
  $('sgo').checked = privLe().olho === true;
  $('sgpl').hidden = !NAT;
  $('sgp').checked = privLe().print === true;
  $('sgp').disabled = APP < 7;
  $('sgs').hidden = !ses;
  $('sgn').hidden = !!ses;
  if (sgBio === null) {
    sgBio = '';
    bioPode().then(r => {
      sgBio = r;
      sgTela();
    });
  }
}
$('sgt').onchange = async e => {
  const v = e.target.value,
    t = trava();
  sgDiz('');
  if (t && !(await travaTela('confere', t.t))) return sgTela();
  if (v === 'nao') {
    travaPoe(null);
    sgDiz('Bloqueio desligado.');
  } else await sgCria(v, t);
  sgTela();
};
async function sgCria(tipo, t) {
  const v = await travaTela('criar', tipo);
  if (!v) return;
  const sal = b64(sorte(16));
  travaPoe({ t: tipo, sal, h: await travaResumo(v, sal), n: tipo === 'pin' ? v.length : 0, ap: t?.ap ?? 1, bio: t?.bio || null });
  travaOk();
  sgDiz(t?.t === tipo ? 'Trocado.' : `Bloqueio por ${TSEG[tipo]} ligado neste aparelho.`);
}
$('sgc').onclick = async () => {
  const t = trava();
  if (await travaTela('confere', t.t)) await sgCria(t.t, t);
  sgTela();
};
$('sgb').onchange = async e => {
  const quer = e.target.checked,
    t = trava();
  sgDiz('');
  if (await travaTela('confere', t.t)) {
    let bio = null;
    try {
      if (quer) bio = await bioCria('Cancelar');
    } catch {}
    travaPoe({ ...trava(), bio });
    if (quer && !bio) sgDiz('A biometria não foi ligada. Tente de novo.', true);
    else sgDiz(quer ? 'Biometria ligada.' : 'Biometria desligada.');
  }
  sgTela();
};
$('sga').onchange = e => {
  travaPoe({ ...trava(), ap: +e.target.value });
  travaOk();
};
$('sgk').onclick = travaFecha;
$('sgi').onclick = () => abreEnt();
$('sgo').onchange = e => privPoe({ olho: e.target.checked });
$('sgp').onchange = e => {
  privPoe({ print: e.target.checked });
  NAT('protege', { ligado: e.target.checked });
};
// sair de todos os aparelhos: encerra todas as sessões da conta no servidor
$('sgs').onclick = () => {
  $('sgz').hidden = !$('sgz').hidden;
  if (!$('sgz').hidden) $('sgzn').focus();
};
$('sgzn').onclick = () => {
  $('sgz').hidden = true;
  $('sgs').focus();
};
$('sgzs').onclick = async e => {
  const b = e.currentTarget;
  b.disabled = true;
  try {
    const r = await fetch(NV.url + '/auth/v1/logout?scope=global', {
      method: 'POST',
      headers: { apikey: NV.chave, Authorization: 'Bearer ' + (await nvChave()) },
    });
    if (!r.ok) throw Error('logout');
    $('sgz').hidden = true;
    sair('Você saiu de todos os aparelhos. Entre de novo para continuar.');
  } catch {
    if (ses) sgDiz('Não consegui agora. Confira a internet e tente de novo.', true);
  }
  b.disabled = false;
};
