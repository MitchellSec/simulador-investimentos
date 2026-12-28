// Coloca o APK no site: copia o arquivo, liga o aplicativo ao endereço (assetlinks) e, na versão final, avisa quem já usa.
// Uso: node android/publicar.mjs teste|final arquivo.apk CERTIFICADO_SHA256
import { copyFileSync, existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const [tipo, apk, cert] = process.argv.slice(2);
if (!['teste', 'final'].includes(tipo)) throw new Error('Tipo deve ser teste ou final');
if (!/^([0-9A-F]{2}:){31}[0-9A-F]{2}$/.test(cert ?? '')) throw new Error('Certificado inválido');

const final = tipo === 'final';
const pacote = 'br.com.mitchellsec.rendario' + (final ? '' : '.teste');
const arquivo = final ? 'rendario.apk' : 'rendario-teste.apk';
copyFileSync(apk, `public/${arquivo}`);

const LINKS = 'public/assetlinks.json';
const outros = existsSync(LINKS) ? JSON.parse(readFileSync(LINKS, 'utf8')).filter(x => x.target.package_name !== pacote) : [];
writeFileSync(LINKS, JSON.stringify([...outros, {
  relation: ['delegate_permission/common.handle_all_urls'],
  target: { namespace: 'android_app', package_name: pacote, sha256_cert_fingerprints: [cert] },
}], null, 2) + '\n');

if (final) {
  const g = Object.fromEntries(readFileSync('android/gradle.properties', 'utf8').split('\n').filter(l => /^\w+=/.test(l)).map(l => l.trim().split('=')));
  const v = JSON.parse(readFileSync('public/versao.json', 'utf8'));
  v.apk = {
    codigo: Number(g.appCodigo), versao: g.appVersao, arquivo,
    tamanho: `${(statSync(apk).size / 1048576).toFixed(1).replace('.', ',')} MB`,
    data: new Date().toISOString().slice(0, 10), android: '8',
    sha256: createHash('sha256').update(readFileSync(apk)).digest('hex'),
  };
  writeFileSync('public/versao.json', JSON.stringify(v, null, 1) + '\n');
}
console.log(`${arquivo} pronto (${pacote})`);
