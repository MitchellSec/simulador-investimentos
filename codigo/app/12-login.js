// Tela de entrar, login com Google e perfil

/* ---------- tela de entrar: Google ou e-mail e senha ----------
   Confirmar e trocar senha usam um código que chega por e-mail e é digitado aqui: serve igual no site e no app, sem link com chave na URL.
   E-mail e senha só aparecem com EMAIL_LOGIN ligado em config.js, porque dependem do envio de e-mails configurado no Supabase. */
let semLogin = false;
try {
  semLogin = sessionStorage.getItem('sem-login') === '1';
} catch {}
const comEmail = () => !NV || window.EMAIL_LOGIN === true;
const LG = {
  // título, texto, botão, pergunta de baixo, ação de baixo, para onde vai
  entrar: [
    'Entrar',
    'Seus dados salvos e iguais em qualquer aparelho.',
    'Entrar',
    'Não tem conta?',
    'Criar conta',
    'criar',
  ],
  criar: ['Criar conta', 'É grátis e leva um minuto.', 'Criar conta', 'Já tem conta?', 'Entrar', 'entrar'],
  codigo: ['Confirme seu e-mail', '', 'Confirmar', 'E-mail errado?', 'Voltar', 'criar'],
  esqueci: [
    'Esqueci a senha',
    'Informe seu e-mail. Enviamos um código para você criar uma senha nova.',
    'Enviar código',
    'Lembrou?',
    'Entrar',
    'entrar',
  ],
  nova: ['Criar senha nova', '', 'Salvar e entrar', '', 'Voltar', 'esqueci'],
};
let porta = false,
  lgM = 'entrar',
  lgE = '',
  lgTemp = null,
  lgT = 0;
function modoLg(m, foco = true) {
  lgM = m;
  const [t, p, b, q, l] = LG[m];
  $('lgt').textContent = t;
  $('lgp').textContent =
    m === 'codigo' || m === 'nova'
      ? `Se tudo estiver certo com ${lgE}, o código chega em instantes. Olhe também o spam.`
      : p;
  $('lga').textContent = b;
  $('lgut').textContent = q;
  $('lgub').textContent = l;
  $('ente').textContent = '';
  const mail = comEmail();
  document.querySelectorAll('#lgf [data-lg]').forEach(e => (e.hidden = !e.dataset.lg.split(' ').includes(m)));
  if (lgTemp) $('lgk').parentElement.hidden = true;
  $('lgg').hidden = !['entrar', 'criar'].includes(m);
  $('lgo').hidden = $('lgf').hidden = $('lgu').hidden = !mail;
  $('lgq').hidden = m !== 'entrar';
  $('lgsl').textContent = m === 'nova' ? 'Senha nova' : 'Senha';
  $('lgs').autocomplete = m === 'entrar' ? 'current-password' : 'new-password';
  $('lgd').textContent = m === 'criar' || m === 'nova' ? 'Use 8 ou mais caracteres, com letra e número.' : '';
  $('lgr').hidden = !['codigo', 'nova'].includes(m) || !!lgTemp;
  $('entx').hidden = $('entv').hidden = !!perfil || ['codigo', 'nova'].includes(m);
  if (!mail && m === 'entrar')
    $('lgp').textContent = 'Entre com sua conta do Google para salvar seus dados e abrir em qualquer aparelho.';
  if (m !== 'nova' && m !== 'codigo') $('lgk').value = '';
  if (foco)
    (mail && matchMedia('(hover:hover)').matches
      ? [...$('lgf').querySelectorAll('input')].find(e => e.offsetParent && !e.value) || $('lgt')
      : $('lgt')
    ).focus({ preventScroll: true });
}
async function abreEnt(m = 'entrar', msg = '') {
  const ja = !$('ent').hidden;
  $('ent').hidden = false;
  $('entm').textContent = msg;
  document.documentElement.style.overflow = 'hidden';
  document.querySelectorAll('body>*:not(#ent):not(script)').forEach(e => (e.inert = true));
  $('pm').hidden = true;
  $('per').setAttribute('aria-expanded', false);
  if (!ja) {
    lgTemp = null;
    $('lgs').value = '';
    mostraSenha(false);
    porta = !perfil && !semLogin;
    $('lgx').hidden = porta;
    if (!porta) camada('ent', fechaEnt);
  }
  modoLg(m);
  if (!gTem()) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'gbt';
    gCara(b);
    b.onclick = () => {
      $('ente').textContent = 'Esta é a cópia de teste. O login funciona no site.';
    };
    $('entb').replaceChildren(b);
    return;
  }
  if (entCor && $('entb').firstChild) return;
  entCor = true;
  try {
    await gBotao($('entb'), Math.min(364, $('entb').clientWidth || 320));
  } catch (e) {
    entCor = null;
    $('ente').textContent = e.message;
  }
}
function fechaEnt() {
  if ($('ent').hidden) return;
  $('ent').hidden = true;
  if (porta && !location.hash) location.hash = 'inicio';
  porta = false;
  $('lgs').value = $('lgk').value = '';
  lgTemp = null;
  document.documentElement.style.overflow = '';
  document.querySelectorAll('[inert]').forEach(e => (e.inert = false));
  cpVez();
}
const saiEnt = () => {
  if (!perfil) {
    semLogin = true;
    try {
      sessionStorage.setItem('sem-login', '1');
    } catch {}
  }
  fechaEnt();
  semCamada('ent');
};
$('entx').onclick = $('lgx').onclick = saiEnt;
$('lgm').checked = manter();
$('lgm').onchange = () => {
  try {
    $('lgm').checked ? sessionStorage.removeItem('juros-so-agora') : sessionStorage.setItem('juros-so-agora', '1');
  } catch {}
};
$('ent').onkeydown = e => {
  if (e.key === 'Escape' && !porta) saiEnt();
};
document.addEventListener('click', e => {
  if (e.target.closest?.('[data-ent]')) abreEnt();
});
// Porta de entrada, no site e no app: quem não tem sessão entra na conta ou segue como visitante. A escolha vale até fechar.
function telaApp() {
  if (gTem() && !perfil && !semLogin && $('ent').hidden) abreEnt();
}
const mostraSenha = v => {
  $('lgs').type = v ? 'text' : 'password';
  $('lgh').setAttribute('aria-pressed', v);
  $('lgh').setAttribute('aria-label', v ? 'Esconder senha' : 'Mostrar senha');
};
$('lgh').onclick = () => mostraSenha($('lgs').type === 'password');
$('lgq').onclick = () => modoLg('esqueci');
$('lgub').onclick = () => {
  lgTemp = null;
  modoLg(LG[lgM][5]);
};
$('lgk').oninput = () => {
  const e = $('lgk'),
    v = e.value.replace(/\D/g, '');
  if (v !== e.value) e.value = v;
};
const LGERRO = {
  invalid_credentials: 'E-mail ou senha não conferem.',
  email_not_confirmed: 'Falta confirmar seu e-mail.',
  user_already_exists: 'Esse e-mail já tem conta. Entre ou use "Esqueci a senha".',
  email_exists: 'Esse e-mail já tem conta. Entre ou use "Esqueci a senha".',
  weak_password: 'Essa senha é fraca. Use 8 ou mais caracteres, com letra e número.',
  otp_expired: 'Código errado ou vencido. Confira ou peça outro.',
  over_email_send_rate_limit: 'Muitos e-mails em pouco tempo. Espere alguns minutos e tente de novo.',
  over_request_rate_limit: 'Muitas tentativas. Espere alguns minutos e tente de novo.',
  email_address_invalid: 'Confira o e-mail.',
  validation_failed: 'Confira o e-mail e a senha.',
  email_address_not_authorized: 'O envio de e-mails ainda não está liberado. Por enquanto, entre com o Google.',
  user_banned: 'Essa conta está bloqueada. Fale com a gente por e-mail.',
};
async function lgPede(caminho, corpo, metodo = 'POST', chave = '') {
  if (!NV) throw Object.assign(Error(), { texto: 'Esta é a cópia de teste. O login funciona no site.' });
  let r;
  try {
    r = await fetch(`${NV.url}/auth/v1/${caminho}`, {
      method: metodo,
      headers: {
        apikey: NV.chave,
        'Content-Type': 'application/json',
        ...(chave ? { Authorization: 'Bearer ' + chave } : {}),
      },
      body: JSON.stringify(corpo),
    });
  } catch {
    throw Object.assign(Error(), { texto: 'Sem conexão. Confira a internet e tente de novo.' });
  }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    const cod = j.error_code || j.code || '';
    throw Object.assign(Error(), {
      cod,
      texto:
        LGERRO[cod] ||
        (r.status === 429 ? LGERRO.over_request_rate_limit : 'Não deu certo agora. Tente de novo em alguns minutos.'),
    });
  }
  return j;
}
// Entra com a resposta do Supabase. O perfil sai do cadastro da própria pessoa.
async function lgEntrou(j) {
  const u = j.user,
    m = u.user_metadata || {};
  perfil = {
    nome: String(m.full_name || m.name || '').slice(0, 60),
    email: String(u.email || ''),
    foto: String(m.picture || m.avatar_url || ''),
  };
  gFotoRuim = false;
  nvSessao(j);
  if (!(await nvLiga())) {
    sair('Não consegui abrir sua conta agora. Tente entrar de novo em alguns minutos.', true);
    return;
  }
  try {
    guardaEm('juros-perfil', JSON.stringify(perfil));
  } catch {}
  fechaEnt();
  semCamada('ent');
  sobra();
  verPerfil();
  $('per').focus({ preventScroll: true });
}
const senhaOk = s => s.length >= 8 && /\p{L}/u.test(s) && /\d/.test(s);
function contaReenvio() {
  clearInterval(lgT);
  let s = 60;
  const b = $('lgrb'),
    f = () => {
      b.disabled = s > 0;
      b.textContent = s > 0 ? `Enviar outro código em ${s} s` : 'Enviar outro código';
      if (s-- <= 0) clearInterval(lgT);
    };
  f();
  lgT = setInterval(f, 1000);
}
$('lgrb').onclick = async () => {
  const m = lgM;
  $('ente').textContent = '';
  $('lgrb').disabled = true;
  try {
    await (m === 'codigo' ? lgPede('resend', { type: 'signup', email: lgE }) : lgPede('recover', { email: lgE }));
    $('entm').textContent = 'Enviamos outro código. Vale o mais novo.';
    contaReenvio();
  } catch (e) {
    $('ente').textContent = e.texto || 'Não deu certo agora.';
    $('lgrb').disabled = false;
  }
};
$('lgf').addEventListener('submit', async e => {
  e.preventDefault();
  const b = $('lga'),
    E = t => {
      $('ente').textContent = t;
    },
    m = lgM,
    mail = $('lge').value.trim().toLowerCase(),
    s = $('lgs').value,
    nome = $('lgn').value.trim(),
    cod = $('lgk').value;
  if (b.disabled) return;
  E('');
  $('entm').textContent = '';
  const ve = e => (!e.offsetParent || e.disabled ? false : true);
  if (m === 'criar' && nome.length < 2) {
    $('lgn').focus();
    return E('Informe seu nome.');
  }
  if (ve($('lge')) && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(mail)) {
    $('lge').focus();
    return E('Confira o e-mail, como voce@gmail.com.');
  }
  if (ve($('lgk')) && cod.length < 6) {
    $('lgk').focus();
    return E('Digite o código que chegou no e-mail.');
  }
  if (m === 'entrar' && !s) {
    $('lgs').focus();
    return E('Digite sua senha.');
  }
  if ((m === 'criar' || m === 'nova') && !senhaOk(s)) {
    $('lgs').focus();
    return E('A senha precisa de 8 ou mais caracteres, com letra e número.');
  }
  const t = b.textContent;
  b.disabled = true;
  b.textContent = 'Aguarde…';
  try {
    if (m === 'entrar') {
      try {
        await lgEntrou(await lgPede('token?grant_type=password', { email: mail, password: s }));
      } catch (x) {
        if (x.cod !== 'email_not_confirmed') throw x;
        lgE = mail;
        await lgPede('resend', { type: 'signup', email: mail });
        modoLg('codigo');
        contaReenvio();
      }
    } else if (m === 'criar') {
      lgE = mail;
      const j = await lgPede('signup', { email: mail, password: s, data: { name: nome, full_name: nome } });
      if (j.access_token) await lgEntrou(j);
      else {
        modoLg('codigo');
        contaReenvio();
        $('entm').textContent =
          'Se esse e-mail já tinha conta, o código não chega. Nesse caso, entre ou use "Esqueci a senha".';
      }
    } else if (m === 'codigo') await lgEntrou(await lgPede('verify', { type: 'signup', email: lgE, token: cod }));
    else if (m === 'esqueci') {
      lgE = mail;
      await lgPede('recover', { email: mail });
      $('lgs').value = '';
      modoLg('nova');
      contaReenvio();
    } else {
      lgTemp ??= await lgPede('verify', { type: 'recovery', email: lgE, token: cod });
      try {
        await lgPede('user', { password: s }, 'PUT', lgTemp.access_token);
      } catch (x) {
        if (x.cod !== 'same_password') {
          modoLg('nova');
          throw x;
        }
      }
      await lgEntrou(lgTemp);
    }
  } catch (x) {
    E(x.texto || 'Não deu certo agora. Tente de novo em alguns minutos.');
  }
  b.disabled = false;
  if (lgM === m) b.textContent = t;
});
/* login opcional com Google: só na versão hospedada, onde config.js define o GOOGLE_CLIENT_ID */
// Escopo mínimo: criar uma agenda própria e mexer só nela. O token fica na memória e expira sozinho.
const G_ESCOPO = 'https://www.googleapis.com/auth/calendar.app.created',
  G_API = 'https://www.googleapis.com/calendar/v3/calendars';
const gTok = {};
let perfil = null;
try {
  const p = JSON.parse(leDe('juros-perfil'));
  if (p && typeof p.email === 'string' && (!NV || ses)) perfil = p;
} catch {} // sem sessão na nuvem, precisa entrar de novo
const gId = () => String(window.GOOGLE_CLIENT_ID || ''),
  gTem = () => gId().endsWith('.apps.googleusercontent.com');
let gFalhou = false;
function gBotoes() {
  const t = gTem(),
    e = STO.config.get('google')?.ev;
  $('goo').hidden = $('gin').hidden = !t || !perfil;
  $('glg').hidden = !t || !!perfil;
  $('lag').hidden = $('lhi').hidden = t && !(gFalhou && perfil);
  $('lag').className = t ? 'lnk' : 'go';
  $('gin').textContent = e ? 'Atualizar na minha Agenda' : 'Enviar para minha Agenda';
  $('gout').hidden = !e || !perfil || STO.config.has('lembrete');
}
function gTexto() {
  const l = STO.config.get('lembrete');
  return STO.config.get('google')?.ev && l
    ? `Na sua Agenda: ${+l.dia < 0 ? 'todo último dia do mês' : 'todo dia ' + l.dia}, às ${l.hora}, com aviso no celular e no Gmail.`
    : `O lembrete vai direto para a Agenda de ${perfil?.email || 'sua conta'}, com aviso no celular e no Gmail.`;
}
function gScript() {
  return new Promise((ok, erro) => {
    if (window.google?.accounts?.id) return ok();
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.onload = ok;
    s.onerror = () => erro(Error('Não consegui abrir o login do Google. Veja se algum bloqueador está ativo.'));
    document.head.append(s);
  });
}
function gToken(escopo = G_ESCOPO) {
  const t = gTok[escopo];
  if (t && t.ate > Date.now()) return Promise.resolve(t.v);
  if (NAT)
    return NAT('agenda', { email: perfil?.email || '' }).then(r => {
      if (!r.token) throw Error('Sem a permissão da Agenda, o lembrete não pode ser criado.');
      gTok[escopo] = { v: r.token, ate: Date.now() + 45 * 6e4 };
      return r.token;
    });
  return new Promise((ok, erro) => {
    google.accounts.oauth2
      .initTokenClient({
        client_id: gId(),
        scope: escopo,
        login_hint: perfil?.email,
        prompt: '',
        callback: r => {
          if (r.error || !google.accounts.oauth2.hasGrantedAllScopes(r, escopo))
            return erro(Error('Sem a permissão da Agenda, o lembrete não pode ser criado.'));
          gTok[escopo] = { v: r.access_token, ate: Date.now() + (r.expires_in - 60) * 1000 };
          ok(r.access_token);
        },
        error_callback: () => erro(Error('O login foi fechado antes de terminar.')),
      })
      .requestAccessToken();
  });
}
/* perfil no topo */
const BONECO =
  '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/></svg>';
/* ---------- foto do perfil: a do Google, uma enviada, um boneco nosso ou só a letra ---------- */
const BONS = [
  [
    'Léo',
    '<path fill="#cfe3d6" d="M0 0h64v64H0z"/><path fill="#1d6b49" d="M10 64c0-11 9-17 22-17s22 6 22 17z"/><path fill="#8d5a39" d="M27 40h10v8a5 5 0 0 1-10 0z"/><circle cx="19.5" cy="31" r="3" fill="#8d5a39"/><circle cx="44.5" cy="31" r="3" fill="#8d5a39"/><path fill="#a9714b" d="M20 26c0-8 5-12 12-12s12 4 12 12v5c0 8-5 13-12 13s-12-5-12-13z"/><circle cx="26" cy="31" r="1.9" fill="#1d1d1f"/><circle cx="38" cy="31" r="1.9" fill="#1d1d1f"/><path d="M27 37q5 5 10 0" fill="none" stroke="#1d1d1f" stroke-width="2" stroke-linecap="round"/><path fill="#241a17" d="M18.5 27c-1-11 4-17.5 13.5-17.5S46.5 16 45.5 27c-1.5-4-2.5-6-4-7.5H22.5c-1.5 1.5-2.5 3.5-4 7.5z"/><path d="M27 50v5M37 50v5" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/>',
  ],
  [
    'Bia',
    '<path fill="#f2dfb3" d="M0 0h64v64H0z"/><path fill="#4a2c1d" d="M15 30C15 16 21 9 32 9s17 7 17 21v20H15z"/><path fill="#c8552f" d="M10 64c0-11 9-17 22-17s22 6 22 17z"/><path fill="#dba983" d="M27 40h10v8a5 5 0 0 1-10 0z"/><circle cx="19.5" cy="31" r="3" fill="#dba983"/><circle cx="44.5" cy="31" r="3" fill="#dba983"/><path fill="#f0c7a4" d="M20 26c0-8 5-12 12-12s12 4 12 12v5c0 8-5 13-12 13s-12-5-12-13z"/><circle cx="26" cy="31" r="1.9" fill="#1d1d1f"/><circle cx="38" cy="31" r="1.9" fill="#1d1d1f"/><path d="M28 38q4 4 8 0" fill="none" stroke="#1d1d1f" stroke-width="2" stroke-linecap="round"/><path fill="#4a2c1d" d="M19.5 28c0-9 3-13.5 8-14.5 2 5 8 8.5 17 9.5v5c2-10-2-16-12.5-16S17 18 19.5 28z"/><g fill="none" stroke="#1d1d1f" stroke-width="1.6"><circle cx="26" cy="31" r="4.6"/><circle cx="38" cy="31" r="4.6"/><path d="M30.6 31h2.800"/></g>',
  ],
  [
    'Caio',
    '<path fill="#c6d6ea" d="M0 0h64v64H0z"/><path fill="#2b3f63" d="M10 64c0-11 9-17 22-17s22 6 22 17z"/><path fill="#c8946c" d="M27 40h10v8a5 5 0 0 1-10 0z"/><circle cx="19.5" cy="31" r="3" fill="#c8946c"/><circle cx="44.5" cy="31" r="3" fill="#c8946c"/><path fill="#e2b088" d="M20 26c0-8 5-12 12-12s12 4 12 12v5c0 8-5 13-12 13s-12-5-12-13z"/><circle cx="26" cy="31" r="1.9" fill="#1d1d1f"/><circle cx="38" cy="31" r="1.9" fill="#1d1d1f"/><path fill="#6b3f24" d="M20 31c0 9 5 14 12 14s12-5 12-14c-1.5 3.5-3 4.5-5 4.5-2.5 0-4-.8-7-.8s-4.5.8-7 .8c-2 0-3.5-1-5-4.5z"/><path fill="#d9a441" d="M19 23c0-9 5-13 13-13s13 4 13 13z"/><path fill="#b98527" d="M18 22h31a3 3 0 0 1 0 4H18z"/><path d="M28 39.5q4 3 8 0" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"/>',
  ],
  [
    'Nina',
    '<path fill="#e9ccd3" d="M0 0h64v64H0z"/><circle cx="32" cy="25" r="19" fill="#1c1414"/><circle cx="17" cy="33" r="8" fill="#1c1414"/><circle cx="47" cy="33" r="8" fill="#1c1414"/><path fill="#e0a63a" d="M10 64c0-11 9-17 22-17s22 6 22 17z"/><path fill="#5f3622" d="M27 40h10v8a5 5 0 0 1-10 0z"/><circle cx="19.5" cy="31" r="3" fill="#5f3622"/><circle cx="44.5" cy="31" r="3" fill="#5f3622"/><path fill="#7b4a30" d="M20 26c0-8 5-12 12-12s12 4 12 12v5c0 8-5 13-12 13s-12-5-12-13z"/><circle cx="26" cy="31" r="1.9" fill="#120c0a"/><circle cx="38" cy="31" r="1.9" fill="#120c0a"/><path d="M27 37h10a5 5 0 0 1-10 0z" fill="#fff"/><path fill="#1c1414" d="M20 27c1-6 5-9 12-9s11 3 12 9c2-9-3-15-12-15s-14 6-12 15z"/><path d="M16.5 21c8-9 23-9 31 0" fill="none" stroke="#c8552f" stroke-width="3.5" stroke-linecap="round"/><circle cx="19.5" cy="37" r="1.9" fill="#f2cf73"/><circle cx="44.5" cy="37" r="1.9" fill="#f2cf73"/>',
  ],
  [
    'Capi',
    '<path fill="#bfdcd2" d="M0 0h64v64H0z"/><path fill="#7d5334" d="M12 64c0-12 8-18 20-18s20 6 20 18z"/><circle cx="19" cy="18" r="5" fill="#7d5334"/><circle cx="45" cy="18" r="5" fill="#7d5334"/><circle cx="19" cy="18.5" r="2.4" fill="#5a3a23"/><circle cx="45" cy="18.5" r="2.4" fill="#5a3a23"/><path fill="#9a6a45" d="M16 28c0-9 6-13 16-13s16 4 16 13v10c0 9-6 14-16 14s-16-5-16-14z"/><path fill="#b98a61" d="M21 38c0-5 4-7 11-7s11 2 11 7v4c0 5-4 8-11 8s-11-3-11-8z"/><path d="M20.5 27.5h5M38.5 27.5h5" stroke="#1d1d1f" stroke-width="2.4" stroke-linecap="round"/><path fill="#4a2f1e" d="M27.5 35.5c0-1.5 2-2.3 4.5-2.3s4.5.8 4.5 2.3-2 3.2-4.5 3.2-4.5-1.7-4.5-3.2z"/><path d="M32 39v3m-4.5 1.5q4.5 2 9 0" fill="none" stroke="#4a2f1e" stroke-width="1.7" stroke-linecap="round"/><circle cx="32" cy="11" r="5" fill="#e58a2e"/><path d="M32 7c.5-3 2.5-4 5-4 0 3-2 4.5-5 4z" fill="#2c7d52"/>',
  ],
  [
    'Tico',
    '<path fill="#d9cfe6" d="M0 0h64v64H0z"/><path fill="#2a2a30" d="M12 64c0-11 8-16 20-16s20 5 20 16zM15 30V11l11 7h12l11-7v19c0 12-7 18-17 18s-17-6-17-18z"/><path fill="#e59aa4" d="M18.5 17v7l5.5-3.5zM45.5 17v7L40 20.5z"/><ellipse cx="25" cy="30" rx="4.3" ry="4.800" fill="#d9e36b"/><ellipse cx="39" cy="30" rx="4.3" ry="4.800" fill="#d9e36b"/><ellipse cx="25" cy="30" rx="1.5" ry="3.800" fill="#17171a"/><ellipse cx="39" cy="30" rx="1.5" ry="3.800" fill="#17171a"/><path fill="#e59aa4" d="M30 36.5h4l-2 2.3z"/><path d="M32 39q-2.5 3-5 1M32 39q2.5 3 5 1M19 37l-7-1M19 40l-6 2M45 37l7-1M45 40l6 2" fill="none" stroke="#b9b9c4" stroke-width="1.3" stroke-linecap="round"/><path fill="#1d6b49" d="M32 52l-9-4v8zM32 52l9-4v8z"/><circle cx="32" cy="52" r="2.2" fill="#124a32"/>',
  ],
  [
    'Cofrinho',
    '<path fill="#cfe0f0" d="M0 0h64v64H0z"/><path fill="#e88fa0" d="M12 64c0-10 8-15 20-15s20 5 20 15z"/><path fill="#d9738a" d="M15 13l11 4-9 9zM49 13l-11 4 9 9z"/><path fill="#f2a5b3" d="M14 32c0-11 7-17 18-17s18 6 18 17-7 18-18 18-18-7-18-18z"/><path d="M26.5 20h11" stroke="#a84c62" stroke-width="2.6" stroke-linecap="round"/><circle cx="32" cy="10" r="6.5" fill="#e9b93e"/><circle cx="32" cy="10" r="4.2" fill="none" stroke="#b98527" stroke-width="1.4"/><circle cx="23" cy="30" r="1.9" fill="#1d1d1f"/><circle cx="41" cy="30" r="1.9" fill="#1d1d1f"/><ellipse cx="32" cy="37.5" rx="7.5" ry="5.3" fill="#d9738a"/><ellipse cx="29.3" cy="37.5" rx="1.3" ry="2" fill="#8c3a50"/><ellipse cx="34.7" cy="37.5" rx="1.3" ry="2" fill="#8c3a50"/><path d="M28.5 45q3.5 2 7 0" fill="none" stroke="#8c3a50" stroke-width="1.7" stroke-linecap="round"/>',
  ],
  [
    'Bipe',
    '<path fill="#f0d3bd" d="M0 0h64v64H0z"/><path fill="#5d7480" d="M14 64V55a5 5 0 0 1 5-5h26a5 5 0 0 1 5 5v9z"/><path fill="#455963" d="M27 44h10v7H27z"/><path d="M32 16V9" stroke="#455963" stroke-width="2.6"/><circle cx="32" cy="8" r="3.3" fill="#d9583b"/><path fill="#455963" d="M10 27h5v11h-5zM49 27h5v11h-5z"/><rect x="14" y="16" width="36" height="30" rx="7" fill="#8fa9b5"/><rect x="18.5" y="21.5" width="27" height="17" rx="4" fill="#17332a"/><path d="M23.5 31q2.5-4 5 0M35.5 31q2.5-4 5 0M28.5 34.5q3.5 2.3 7 0" fill="none" stroke="#6ee0a4" stroke-width="2" stroke-linecap="round"/><path fill="#fff" opacity=".85" d="M26 55h3v5h-3zM30.5 57h3v3h-3zM35 53h3v7h-3z"/>',
  ],
];
let gFotoRuim = false,
  fotoVista = '';
const fotoG = () => {
  const u = String(perfil?.foto || '');
  return !gFotoRuim && /^https:\/\/[\w-]+\.googleusercontent\.com\/[\w\-./=]+$/.test(u)
    ? u.replace(/=s\d+(-c)?$/, '=s192-c')
    : '';
};
const boneco = n => `<svg class="ft" viewBox="0 0 64 64" aria-hidden="true">${BONS[n][1]}</svg>`;
function fotoAtual() {
  const f = STO.config.get('foto');
  if (f?.t === 'b' && BONS[f.n]) return { t: 'b', n: +f.n };
  if (f?.t === 'f' && /^data:image\/jpeg;base64,[\w+/=]+$/.test(f.d || '')) return { t: 'f', u: f.d };
  if (f?.t === 'l') return { t: 'l' };
  const u = fotoG();
  return u ? { t: 'g', u } : { t: 'l' };
}
// nome escolhido em Editar perfil; sem ele, vale o da conta do Google ou o do cadastro
const nomeMeu = () => {
    const n = STO.config.get('perfil')?.nome;
    return typeof n === 'string' ? n.trim().slice(0, 40) : '';
  },
  nomeDono = () => nomeMeu() || perfil?.nome || '';
const nascMeu = () => {
  const d = STO.config.get('perfil')?.nasc;
  return typeof d === 'string' && dataOk(d) ? d : '';
};
function poeNome() {
  const d = nascMeu();
  $('pno').textContent =
    nomeDono() || perfil?.email || (gTem() ? 'Você não entrou' : 'Sua conta do Claude');
  $('pem').textContent =
    (perfil?.email ||
      (gTem() ? 'Entre para salvar seus dados e abrir em qualquer aparelho.' : 'Seus dados ficam salvos na sua conta.')) +
    (d ? `\n${idadeEm(d, hoje())} anos` : '');
  const b = $('pn').firstChild;
  if (perfil && b) b.textContent = nomeDono() || perfil.email;
}
let edVi = '';
// preenche o formulário quando o que está salvo muda, sem apagar o que a pessoa está digitando
function editaPerfil() {
  const k = JSON.stringify([nomeDono(), nascMeu()]);
  $('eds').disabled = !pronto;
  if (k === edVi) return;
  edVi = k;
  $('edn').value = nomeDono().slice(0, 40);
  $('edd').value = nascMeu();
}
$('edf').addEventListener('submit', async e => {
  e.preventDefault();
  if (!pronto) return;
  const E = t => ($('ede').textContent = t),
    nome = $('edn').value.replace(/\s+/g, ' ').trim(),
    nasc = $('edd').value,
    velho = STO.config.get('perfil');
  E('');
  if (!nome) return E('Digite como quer ser chamado.');
  if (!nasc && $('edd').validity.badInput) return E('Confira a data de nascimento.');
  if (nasc && (!dataOk(nasc) || nasc > hoje() || nasc < '1900-01-01')) return E('Confira a data de nascimento.');
  if (nasc && idadeEm(nasc, hoje()) < 12) return E('O Rendário é para quem tem 12 anos ou mais.');
  $('eds').disabled = true;
  try {
    await grava('config', 'perfil', { nome, ...(nasc ? { nasc } : {}) });
    avisa('Perfil atualizado.', () => (velho ? grava('config', 'perfil', velho) : apaga('config', 'perfil')));
  } catch {
    E('Não consegui salvar. Tente de novo.');
  }
  $('eds').disabled = false;
});
function poeFoto() {
  const n = nomeDono() || perfil?.email,
    f = fotoAtual(),
    k = JSON.stringify([n, f]);
  $('fog').hidden = !fotoG();
  document.querySelectorAll('#fob button').forEach((b, i) => b.setAttribute('aria-pressed', f.t === 'b' && f.n === i));
  $('fog').setAttribute('aria-pressed', f.t === 'g');
  $('fol').setAttribute('aria-pressed', f.t === 'l');
  if (k === fotoVista) return;
  fotoVista = k;
  const com = f.t !== 'l';
  $('per').classList.toggle('on', !!n || com);
  $('per').classList.toggle('cf', com);
  for (const i of ['per', 'pav']) {
    const e = $(i);
    if (f.t === 'b') e.innerHTML = boneco(f.n);
    else if (com) {
      const m = new Image();
      m.className = 'ft';
      m.alt = '';
      m.referrerPolicy = 'no-referrer';
      m.onerror = () => {
        if (f.t === 'g' && !gFotoRuim) {
          gFotoRuim = true;
          poeFoto();
        }
      };
      m.src = f.u;
      e.replaceChildren(m);
    } else if (n) e.textContent = [...n][0].toUpperCase();
    else e.innerHTML = BONECO;
  }
}
$('fob').innerHTML = BONS.map(
  ([n], i) => `<button type="button" data-bn="${i}" aria-pressed="false">${boneco(i)}${n}</button>`,
).join('');
async function mudaFoto(nova, txt) {
  if (!pronto) return;
  const velha = STO.config.get('foto');
  $('fox').textContent = '';
  try {
    if (nova) await grava('config', 'foto', nova);
    else if (velha) await apaga('config', 'foto');
    poeFoto();
    avisa(txt, async () => {
      if (velha) await grava('config', 'foto', velha);
      else await apaga('config', 'foto');
      poeFoto();
    });
  } catch {
    $('fox').textContent = 'Não consegui salvar a foto. Tente de novo.';
  }
}
// Corta no quadrado e reduz no próprio aparelho: a foto original não sai dele
async function encolhe(f) {
  const b = await createImageBitmap(f),
    l = Math.min(b.width, b.height),
    c = document.createElement('canvas'),
    x = c.getContext('2d');
  c.width = c.height = 256;
  x.fillStyle = '#fff';
  x.fillRect(0, 0, 256, 256);
  x.drawImage(b, (b.width - l) / 2, (b.height - l) * 0.4, l, l, 0, 0, 256, 256);
  b.close?.();
  for (const q of [0.85, 0.7, 0.5, 0.3]) {
    const d = c.toDataURL('image/jpeg', q);
    if (d.length <= 36000) return d;
  }
  throw 0;
}
$('fob').onclick = e => {
  const b = e.target.closest('[data-bn]');
  if (b) mudaFoto({ t: 'b', n: +b.dataset.bn }, 'Foto trocada.');
};
$('fog').onclick = () => mudaFoto(null, 'Usando a foto do Google.');
$('fol').onclick = () => mudaFoto({ t: 'l' }, 'Perfil sem foto.');
$('foe').onclick = () => $('foi').click();
$('foi').onchange = async e => {
  const f = e.target.files[0];
  e.target.value = '';
  if (!f) return;
  $('fox').textContent = '';
  let d;
  try {
    d = await encolhe(f);
  } catch {
    $('fox').textContent = 'Não consegui abrir essa imagem. Tente outra, em JPG ou PNG.';
    return;
  }
  mudaFoto({ t: 'f', d }, 'Foto trocada.');
};
function verPerfil() {
  const b = $('per'),
    n = perfil && (perfil.nome || perfil.email);
  b.setAttribute('aria-label', n ? 'Perfil de ' + n : 'Entrar');
  b.title = n || 'Entrar';
  const p = $('pn');
  p.textContent = '';
  const f = document.createElement('b');
  f.textContent = n || 'Entrar é opcional';
  p.append(f);
  if (perfil?.nome) p.append(document.createElement('br'), perfil.email);
  $('pi').textContent = !gTem()
    ? 'O login com Google funciona no site. Aqui no Claude, sua carteira já fica salva na sua conta.'
    : n
      ? ses
        ? 'Tudo fica salvo na sua conta, em qualquer aparelho.'
        : 'Os dados ficam salvos só neste navegador.'
      : 'Dá para testar tudo sem login, mas seus dados somem quando você fecha. Entre para salvar e abrir em qualquer aparelho.';
  poeFoto();
  avisoSem();
  poeNome();
  $('ppe').hidden = !!n || !gTem();
  $('pin').hidden = !!n || !gTem();
  $('pout').hidden = !n;
  $('pdel').hidden = !n || !ses;
  $('pse').hidden = !n || !ses || !comEmail();
  $('psite').hidden = gTem();
  $('ppf').className = n ? 'go' : 'lnk la';
  gBotoes();
  mostraParte();
  $('gst').textContent = gTexto();
  telaApp();
}
function abre(v) {
  $('pm').hidden = !v;
  $('per').setAttribute('aria-expanded', v);
  $('pe2').textContent = '';
  $('pe2').classList.remove('feito');
  if (v) {
    ($('pin').hidden ? ($('pout').hidden ? $('psite') : $('pout')) : $('pm')).focus();
  }
}
$('per').onclick = () => abre($('pm').hidden);
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !$('pm').hidden) {
    abre(false);
    $('per').focus();
  }
});
document.addEventListener('pointerdown', e => {
  if (!$('pm').hidden && !e.target.closest('#pm,#per')) abre(false);
});
// Botão oficial, desenhado pelo Google. A resposta é um JWT: aqui ele só mostra nome e e-mail.
// Um servidor nunca deve confiar nele sem antes validar a assinatura.
let gPronto = false;
function lerJwt(t) {
  const b = t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
  return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(b), c => c.charCodeAt(0))));
}
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
async function gNonce() {
  const n = hex(crypto.getRandomValues(new Uint8Array(16)));
  return [n, hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(n)))];
}
// Ícone oficial do Google, do FirebaseUI (Apache 2.0), sem alterações, como pede o guia de marca do login
const G_ICONE =
  '<svg viewBox="0 0 512 512" width="22" height="22" aria-hidden="true"><path fill="#4285f4" d="M482.6,261.4c0,-16.7 -1.5,-32.8 -4.3,-48.3H256v91.3h127c-5.5,29.5 -22.1,54.5 -47.1,71.2v59.2h76.3c44.6,-41.1 70.4,-101.6 70.4,-173.5z"/><path fill="#34a853" d="M256,492c63.7,0 117.1,-21.1 156.2,-57.2l-76.3,-59.2c-21.1,14.2 -48.2,22.5 -79.9,22.5 -61.5,0 -113.5,-41.5 -132.1,-97.3H45.1v61.2c38.8,77.1 118.6,130 210.9,130z"/><path fill="#fbbc05" d="M123.9,300.8c-4.7,-14.2 -7.4,-29.3 -7.4,-44.8s2.7,-30.7 7.4,-44.8V150H45.1C29.1,181.9 20,217.9 20,256c0,38.1 9.1,74.1 25.1,106l78.8,-61.2z"/><path fill="#ea4335" d="M256,113.9c34.7,0 65.8,11.9 90.2,35.3l67.7,-67.7C373,43.4 319.6,20 256,20c-92.3,0 -172.1,52.9 -210.9,130l78.8,61.2c18.6,-55.8 70.6,-97.3 132.1,-97.3z"/></svg>';
const gCara = (b, t = 'Entrar com o Google') => {
  b.innerHTML = G_ICONE + '<span>' + t + '</span>';
};
async function entraApp(b, er) {
  if (b.disabled) return;
  b.disabled = true;
  er.textContent = '';
  gCara(b, 'Entrando…');
  b.classList.add('indo');
  try {
    const [n, h] = await gNonce(),
      r = await NAT('login', { nonce: h });
    if (r.token) await gEntrou(r.token, n);
    else if (r.erro != null || !/cancel+ed by the user/i.test(r.cancelado || '')) {
      er.textContent = 'O login não foi concluído. Confira a internet e tente de novo.';
      window.avisaErro?.('login app: ' + (r.erro ?? r.cancelado));
    }
  } finally {
    b.disabled = false;
    b.classList.remove('indo');
    gCara(b);
  }
}
async function gBotao(e, w) {
  if (!NAT) {
    await gInicia();
    e.textContent = '';
    google.accounts.id.renderButton(e, gEstilo(w));
    return;
  }
  const b = document.createElement('button'),
    er = document.createElement('p');
  b.type = 'button';
  b.className = 'gbt';
  gCara(b);
  er.className = 'err';
  er.setAttribute('role', 'alert');
  b.onclick = () => entraApp(b, er);
  e.replaceChildren(b, er);
}
async function gInicia() {
  await gScript();
  if (!gPronto) {
    const [nonce, nHash] = NV ? await gNonce() : [];
    if (!gPronto)
      google.accounts.id.initialize({ client_id: gId(), nonce: nHash, callback: r => gEntrou(r.credential, nonce) });
    gPronto = true;
  }
}
async function gEntrou(credential, nonce) {
  try {
    const u = lerJwt(credential);
    perfil = { nome: String(u.name || ''), email: String(u.email || ''), foto: String(u.picture || '') };
    gFotoRuim = false;
  } catch {
    $('ente').textContent = 'O login não foi concluído. Tente de novo.';
    return;
  }
  const guarda = () => {
    try {
      guardaEm('juros-perfil', JSON.stringify(perfil));
    } catch {}
  };
  if (NV) {
    try {
      await nvTroca('id_token', { provider: 'google', id_token: credential, nonce });
      await nvLiga();
    } catch {
      sair('Não consegui abrir sua conta agora. Tente entrar de novo em alguns minutos.', true);
      return;
    }
  }
  guarda();
  fechaEnt();
  semCamada('ent');
  sobra();
  verPerfil();
  $('per').focus({ preventScroll: true });
  if ($('pm').hidden && location.hash === '#perfil-lembrete') {
    $('gst').textContent = 'Você entrou como ' + perfil.email + '. Agora clique em "' + $('gin').textContent + '".';
    $('gin').focus({ preventScroll: true });
  } else if (!$('pm').hidden) $('pout').focus();
}

const gEstilo = w => ({
  type: 'standard',
  theme: 'outline',
  size: 'large',
  text: 'signin_with',
  shape: 'rectangular',
  logo_alignment: 'center',
  width: w,
  locale: 'pt-BR',
});
const semVisita = () => {
  semLogin = false;
  try {
    sessionStorage.removeItem('sem-login');
  } catch {}
};
// guardaFila: a sessão acabou sozinha, então o que falta enviar espera a mesma pessoa entrar de novo
function sair(msg, guardaFila) {
  travaTira();
  semVisita();
  const x = ses;
  perfil = null;
  gPronto = false;
  entCor = null;
  window.google?.accounts?.id?.disableAutoSelect();
  if (NAT) {
    NAT('sair');
    if (avPode() && (avUlt !== null || avLiga(avLe()))) {
      avUlt = '[]';
      NAT('avisar', { itens: [] });
    }
  }
  for (const k in gTok) delete gTok[k];
  try {
    guardaEm('juros-perfil');
  } catch {}
  if (x) {
    if (x.ate > Date.now())
      fetch(NV.url + '/auth/v1/logout?scope=local', {
        method: 'POST',
        headers: { apikey: NV.chave, Authorization: 'Bearer ' + x.a },
      }).catch(() => {});
    guardaSes(null);
    offApaga(x.id, !guardaFila);
    COLS = null;
    pronto = true;
    ['gv', 'lval', 'sv', 'sq'].forEach(i => ($(i).value = ''));
    $('lgm').checked = true;
    $('lgm').onchange();
    delete S.b.tr;
    ANT = structuredClone({ loc: S.b.loc, cart: S.b.cart });
    save();
    doLocal();
    $('cst').textContent = '';
    formularios();
    carteira();
  }
  $('pdz').hidden = $('hst').hidden = true;
  sobra();
  verPerfil();
  if (msg) abreEnt('entrar', msg);
}
