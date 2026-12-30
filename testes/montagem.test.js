import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { confere, juntaApp } from '../codigo/juntar.mjs';

const ler = c => readFileSync(new URL('../' + c, import.meta.url), 'utf8');
test('public/ foi montado a partir de codigo/ (se falhar, rode: npm run juntar)', () => assert.deepEqual(confere(), JSON.parse(ler('codigo/marca.json'))));
test('as partes juntas formam um JavaScript válido', () => { new vm.Script(juntaApp()); new vm.Script(ler('public/app.js')); });
test('nada que pareça segredo vai para o navegador', () => {
  for (const f of ['app', 'calculo', 'comprovante', 'extrato', 'b3', 'config', 'tema', 'erros', 'sw']) assert.doesNotMatch(ler(`public/${f}.js`), /service_role|sb_secret_|PRIVATE KEY|BRAPI_|apikey=\w{8}/i, f);
});
test('o app inteiro é guardado para abrir sem internet', () => {
  const sw = ler('public/sw.js');
  for (const [, f] of ler('public/index.html').matchAll(/(?:script src|stylesheet" href)="([^":]+)"/g)) assert.ok(sw.includes(`'/${f}'`), f);
});
