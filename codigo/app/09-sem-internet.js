// Sem internet: cópia dos registros neste aparelho e fila do que falta enviar

/* A cópia e a fila ficam no IndexedDB, criptografadas com uma chave que o navegador guarda e não deixa ler.
   Isso protege contra quem copia os arquivos do aparelho, não contra quem abre o app já desbloqueado.
   Sair da conta apaga as duas. */
let semNet = false,
  offN = 0, // quantos registros faltam enviar
  offBd = null,
  offK = null,
  offT = 0,
  offIndo = null;
const offPede = r => new Promise((f, x) => ((r.onsuccess = () => f(r.result)), (r.onerror = () => x(r.error))));
const offAbreBd = () =>
  (offBd ??= new Promise((f, x) => {
    const r = indexedDB.open('rendario-registros', 1);
    r.onupgradeneeded = () => ['chave', 'copia', 'fila'].forEach(n => r.result.createObjectStore(n));
    r.onsuccess = () => f(r.result);
    r.onerror = () => {
      offBd = null;
      x(r.error);
    };
  }));
const offLoja = async (n, m = 'readonly') => (await offAbreBd()).transaction(n, m).objectStore(n);
// grava e só responde quando o navegador confirma que está no disco
async function offGrava(n, faz) {
  const t = (await offAbreBd()).transaction(n, 'readwrite');
  faz(t.objectStore(n));
  await new Promise((f, x) => ((t.oncomplete = f), (t.onabort = t.onerror = () => x(t.error || Error('disco')))));
}
const offChave = () =>
  (offK ??= (async () => {
    const nova = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']),
      l = await offLoja('chave', 'readwrite'),
      tem = await offPede(l.get('k')); // outra aba pode ter criado antes
    if (tem) return tem;
    await offPede(l.put(nova, 'k'));
    return nova;
  })().catch(e => {
    offK = null;
    throw e;
  }));
async function offFecha(o) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  return { iv, c: await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await offChave(), new TextEncoder().encode(JSON.stringify(o))) };
}
const offLe = async x =>
  JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: x.iv }, await offChave(), x.c)));
const offFaixa = dono => IDBKeyRange.bound(dono + '|', dono + '|\uffff');

/* cópia dos registros */
async function offCopia(dono) {
  try {
    const x = await offPede((await offLoja('copia')).get(dono));
    return x ? await offLe(x) : null;
  } catch {
    return null;
  }
}
function offGuarda() {
  clearTimeout(offT);
  const dono = ses?.id;
  if (!manter()) return;
  offT = setTimeout(async () => {
    try {
      if (!dono || ses?.id !== dono) return;
      const x = await offFecha({ em: nvUlt, l: LISTAS.map(k => [k, [...(BRUTO[k] || [])]]) });
      if (ses?.id === dono) await offGrava('copia', l => l.put(x, dono));
    } catch {}
  }, 300);
}

/* fila: uma linha por registro. Mudar de novo o mesmo registro troca a linha, então só a última mudança é enviada */
async function offFila(dono = ses?.id) {
  const l = await offLoja('fila'),
    [ks, vs] = await Promise.all([offPede(l.getAllKeys(offFaixa(dono))), offPede(l.getAll(offFaixa(dono)))]),
    o = await Promise.all(vs.map(async (x, i) => ({ ...(await offLe(x)), chave: ks[i], iv: String(x.iv) })));
  if (ses?.id === dono) offN = o.length;
  return o.sort((a, b) => a.em - b.em);
}
async function offPoe(k, L, dono) {
  if (!manter()) throw Error('sem cópia');
  const x = [];
  for (const [id, d] of L) x.push([`${dono}|${k}|${id}`, await offFecha({ k, id, d, em: Date.now() })]);
  await offGrava('fila', l => x.forEach(([c, v]) => l.put(v, c)));
  await offFila(dono);
}
// tira da fila só se a linha ainda for a que foi enviada: a pessoa pode ter mudado o registro no meio do envio
const offTira = x =>
  offGrava('fila', l => {
    l.get(x.chave).onsuccess = e => String(e.target.result?.iv) === x.iv && l.delete(x.chave);
  });
const offRecusa = s => s >= 400 && s < 500 && ![401, 408, 429].includes(s);
async function offEnvia() {
  const dono = ses?.id;
  let F = [];
  try {
    F = await offFila(dono);
  } catch {
    return [];
  }
  let foi = 0,
    nao = 0;
  // uma lista por vez, tudo junto. Se o banco recusar, vai um por um para achar qual ele não aceita
  const manda = async G => {
    if (ses?.id !== dono) throw Error('outra conta');
    try {
      await nvEnvia(
        G[0].k,
        G.map(x => [x.id, x.d, x.em]),
      );
      foi += G.length;
    } catch (e) {
      if (!offRecusa(e.status)) throw e;
      if (G.length > 1) {
        for (const x of G) await manda([x]);
        return;
      }
      nao++; // insistir neste registro travaria os outros
    }
    for (const x of G) await offTira(x);
  };
  for (const k of LISTAS) {
    const G = F.filter(x => x.k === k);
    if (G.length) await manda(G);
  }
  if (F.length) await offFila(dono);
  if (foi || nao)
    avisaSo(
      [foi && `${foi} ${foi > 1 ? 'registros enviados' : 'registro enviado'}.`, nao && `${nao} não ${nao > 1 ? 'foram aceitos' : 'foi aceito'}. Registre de novo.`]
        .filter(Boolean)
        .join(' '),
    );
}
// põe por cima dos dados o que ainda está na fila
async function offPorCima(dono) {
  try {
    for (const x of await offFila(dono)) x.d ? BRUTO[x.k]?.set(x.id, x.d) : BRUTO[x.k]?.delete(x.id);
  } catch {}
}
async function offApaga(dono, comFila = true) {
  clearTimeout(offT);
  offN = nvUlt = 0;
  semNet = false;
  offTela();
  try {
    await offGrava('copia', l => l.delete(dono));
    if (comFila) await offGrava('fila', l => l.delete(offFaixa(dono)));
  } catch {}
}

/* gravar e apagar: tenta a conta; sem internet, vai para a fila. d vazio apaga */
async function nvEnvia(k, L) {
  const P = L.filter(x => x[1]),
    A = L.filter(x => !x[1]).map(x => x[0]);
  for (let i = 0; i < P.length; i += 200)
    await nv(
      'POST',
      'registros?on_conflict=user_id,lista,id',
      P.slice(i, i + 200).map(([id, dados, em]) => ({ lista: k, id, dados, atualizado_em: new Date(em || Date.now()).toISOString() })),
      'resolution=merge-duplicates,return=minimal',
    );
  for (let i = 0; i < A.length; i += 100)
    await nv('DELETE', `registros?lista=eq.${k}&id=in.(${A.slice(i, i + 100).map(encodeURIComponent).join(',')})`);
}
async function nvMuda(k, L) {
  const dono = ses.id,
    fila = async e => {
      try {
        await offPoe(k, L, dono);
      } catch {
        throw e; // sem lugar para guardar: vale o erro de antes, para ninguém achar que salvou
      }
      offModo(true);
    };
  if (semNet) await fila(Error('rede'));
  else
    try {
      if (offN) await offEnvia();
      await nvEnvia(k, L);
    } catch (e) {
      if (!e.rede) throw e;
      await fila(e);
    }
  if (ses?.id !== dono) return;
  L.forEach(([id, d]) => (d ? BRUTO[k].set(id, d) : BRUTO[k].delete(id)));
  enche(k, [...BRUTO[k]]);
  carteira();
  offGuarda();
}

/* aviso na tela e nova tentativa */
function offTela() {
  $('off').hidden = !ses || !(semNet || offN);
  if ($('off').hidden) return;
  const n = offN ? `${offN} ${offN > 1 ? 'registros' : 'registro'} para enviar` : '',
    d = new Date(nvUlt);
  $('offt').textContent = semNet
    ? `Sem internet. ${n ? n + ' quando ela voltar' : nvUlt ? `Seus dados são de ${diaDe(d) === 'hoje' ? 'hoje' : diaDe(d)} às ${hm(d)}` : 'Mostrando os últimos dados'}.`
    : `${n}.`;
}
function offModo(v) {
  semNet = v;
  offTela();
}
function offTenta() {
  if (!COLS || !ses || !(semNet || offN)) return;
  offIndo ??= nvCarrega()
    .then(carteira, () => {})
    .finally(() => (offIndo = null));
}
addEventListener('online', offTenta);
addEventListener('offline', () => COLS && ses && offModo(true));
setInterval(() => document.hidden || offTenta(), 3e4);
