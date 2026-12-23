// Arma dist/: una sola página con todo adentro, más lo que necesita para instalarse en el teléfono.
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { build } from 'esbuild';

const lee = (ruta) => readFileSync(new URL(`../${ruta}`, import.meta.url), 'utf8');
const DIST = new URL('../dist/', import.meta.url);
const FUENTES = new URL('../src/fuentes/', import.meta.url);

const fuentes = readdirSync(FUENTES)
  .filter((archivo) => archivo.endsWith('.woff2'))
  .map((archivo) => {
    const [, peso, cursiva] = /^b612-(\d+)(-italic)?\.woff2$/.exec(archivo);
    const datos = readFileSync(new URL(archivo, FUENTES), 'base64');
    return `@font-face{font-family:B612;font-weight:${peso};font-style:${cursiva ? 'italic' : 'normal'};font-display:swap;src:url(data:font/woff2;base64,${datos}) format("woff2")}`;
  })
  .join('\n');

// El teléfono más viejo que admite la app trae un navegador de esta época.
const comun = { bundle: true, write: false, minify: true, target: 'chrome88', charset: 'utf8', logLevel: 'warning' };
const compilar = async (entrada, mas) =>
  (await build({ ...comun, entryPoints: [entrada], ...mas })).outputFiles[0].text;

const estilos = await compilar('src/estilos.css');
const codigo = (await compilar('src/arranque.js', { format: 'iife' })).replaceAll('</script', '<\\/script');
const pagina = lee('src/index.html')
  .replace('{{estilos}}', () => `\n${fuentes}\n${estilos}`)
  .replace('{{codigo}}', () => codigo);

rmSync(DIST, { recursive: true, force: true });
mkdirSync(DIST);
cpSync(new URL('../web/', import.meta.url), DIST, { recursive: true });
writeFileSync(new URL('index.html', DIST), pagina);

// Cada versión de la página estrena caché: así el teléfono se entera de que hay una nueva.
const version = createHash('sha256').update(pagina).digest('hex').slice(0, 10);
writeFileSync(new URL('sw.js', DIST), lee('web/sw.js').replace('{{version}}', version));

console.log(`dist/index.html: ${Math.round(pagina.length / 1024)} KB, versión ${version}`);
