// Monta o que o site entrega (public/) a partir de codigo/. Rode depois de mudar qualquer arquivo daqui:
//   npm run juntar
// As partes do app dividem o mesmo espaço de nomes e entram na ordem do número. O navegador recebe tudo sem
// comentários, sem espaços e com os nomes internos encurtados. Isso deixa o site mais leve; não é proteção:
// o que é segredo nunca pode estar em codigo/, porque tudo que vai para o navegador pode ser lido.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ESBUILD = 'esbuild@0.25.12';
const raiz = fileURLToPath(new URL('..', import.meta.url));
const NUCLEO = ['calculo', 'comprovante', 'extrato', 'holerite', 'b3', 'tema', 'erros'];
const lista = pasta => readdirSync(`${raiz}codigo/${pasta}`).sort().map(n => `codigo/${pasta}/${n}`);
const texto = caminhos => caminhos.map(c => readFileSync(raiz + c, 'utf8'));
const FONTES = [...lista('app'), ...lista('estilo'), ...lista('telas'), ...lista('nucleo'), 'codigo/juntar.mjs'];
const SAIDAS = ['public/app.js', 'public/estilo.css', 'public/index.html', ...NUCLEO.map(n => `public/${n}.js`)];

// Impressão digital de um grupo de arquivos: os testes usam para saber se faltou rodar este script
export const marca = caminhos => createHash('sha256').update(texto(caminhos).join('\0').replace(/\r\n/g, '\n')).digest('hex');
export const confere = () => ({ fontes: marca(FONTES), saidas: marca(SAIDAS) });
export const juntaApp = () => `{\n${texto(lista('app')).join('\n')}}\n`;

function enxuga(entrada, tipo) {
  return execFileSync('npx', ['--yes', ESBUILD, '--minify', `--loader=${tipo}`, '--charset=utf8', '--target=es2022', '--log-level=warning'], { input: entrada, cwd: raiz, maxBuffer: 1e8, shell: process.platform === 'win32' });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  writeFileSync(`${raiz}public/app.js`, enxuga(juntaApp(), 'js'));
  writeFileSync(`${raiz}public/estilo.css`, enxuga(texto(lista('estilo')).join('\n'), 'css'));
  writeFileSync(`${raiz}public/index.html`, texto(lista('telas')).join(''));
  for (const n of NUCLEO) writeFileSync(`${raiz}public/${n}.js`, enxuga(texto([`codigo/nucleo/${n}.js`])[0], 'js'));
  writeFileSync(`${raiz}codigo/marca.json`, JSON.stringify(confere(), null, 1) + '\n');
  console.log('Pronto: public/ montado a partir de codigo/');
}
