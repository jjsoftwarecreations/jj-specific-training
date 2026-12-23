// Los módulos importan JSON sin más, como lo entiende esbuild. Para probarlos se empaquetan igual que la app.
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const RAIZ = new URL('../', import.meta.url).pathname;

/** Carga juntos los módulos del núcleo. */
export async function nucleo() {
  const contents = ['consejos', 'cronometro', 'demo', 'ejercicios', 'pasos', 'plan', 'registro', 'sesiones', 'util']
    .map((m) => `export * from './src/nucleo/${m}.js';`)
    .join('\n');
  const { outputFiles } = await build({
    stdin: { contents, resolveDir: RAIZ },
    bundle: true,
    write: false,
    format: 'esm',
  });
  const archivo = join(mkdtempSync(join(tmpdir(), 'training-')), 'nucleo.mjs');
  writeFileSync(archivo, outputFiles[0].text);
  return import(pathToFileURL(archivo));
}

/** Azar que siempre se repite, para que una falla se pueda volver a ver. */
export function azarFijo(semilla = 1) {
  let s = semilla;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}
