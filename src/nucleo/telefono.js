// Lo que la app le pide al equipo: guardar, sonar, hablar, vibrar, avisar. En Android va por el puente de la
// actividad (`Puente.java`); en el navegador, con lo que traiga. Si algo no está, la app sigue sin eso.
const nativo = globalThis.Nativo ?? null;
export const esAndroid = Boolean(nativo);

const intentar = (hacer) => {
  try {
    return hacer();
  } catch {
    return undefined;
  }
};

/* ---------- guardar ---------- */

const CLAVE = 'jj-specific-training';

/** Lo guardado, o null. Si el archivo principal se dañó, prueba con el respaldo del día anterior. */
export function leer() {
  const copias = nativo ? ['estado', 'estado_ayer'].map((c) => () => nativo.leer(c)) : [() => localStorage.getItem(CLAVE)];
  for (const copia of copias) {
    const dato = intentar(() => JSON.parse(copia()));
    if (dato) return dato;
  }
  return null;
}

export const guardar = (dato) =>
  intentar(() => {
    const texto = JSON.stringify(dato);
    if (nativo) return nativo.guardar('estado', texto);
    localStorage.setItem(CLAVE, texto);
    return true;
  }) ?? false;

/* ---------- sonido, voz y vibración ---------- */

/** Notas de cada señal: [frecuencia, milisegundos]. Las mismas de `Sonido.java`. */
const SENALES = {
  cuenta: { n: 1, notas: [[880, 90]], vibra: [60] },
  empieza: { n: 2, notas: [[1175, 110], [0, 30], [1568, 320]], vibra: [120, 70, 300] },
  descansa: { n: 3, notas: [[784, 160], [0, 30], [523, 300]], vibra: [350] },
  termina: { n: 4, notas: [[784, 150], [988, 150], [1175, 150], [1568, 480]], vibra: [150, 80, 150, 80, 500] },
  toque: { n: 5, notas: [[990, 45]], vibra: [25] },
};

let audio;
function tocar(notas) {
  audio ??= new AudioContext();
  let desde = audio.currentTime;
  for (const [frecuencia, ms] of notas) {
    const hasta = desde + ms / 1000;
    if (frecuencia) {
      const nota = audio.createOscillator();
      const volumen = audio.createGain();
      nota.frequency.value = frecuencia;
      volumen.gain.setValueAtTime(0.0001, desde);
      volumen.gain.exponentialRampToValueAtTime(0.2, desde + 0.008);
      volumen.gain.setValueAtTime(0.2, Math.max(desde + 0.009, hasta - 0.03));
      volumen.gain.exponentialRampToValueAtTime(0.0001, hasta);
      nota.connect(volumen).connect(audio.destination);
      nota.start(desde);
      nota.stop(hasta);
    }
    desde = hasta;
  }
}

export const sonar = (senal) => intentar(() => (nativo ? nativo.tono(SENALES[senal].n) : tocar(SENALES[senal].notas)));
export const vibrar = (senal) =>
  intentar(() => (nativo ? nativo.vibra(SENALES[senal].n) : navigator.vibrate?.(SENALES[senal].vibra)));

export const callar = () => intentar(() => (nativo ? nativo.calla() : speechSynthesis.cancel()));
export const hablar = (texto) =>
  intentar(() => {
    if (nativo) return nativo.habla(texto);
    const frase = new SpeechSynthesisUtterance(texto);
    const voces = speechSynthesis.getVoices().filter((v) => v.lang.startsWith('es'));
    frase.voice = voces.find((v) => /419|US|MX|EC|CO/.test(v.lang)) ?? voces[0] ?? null;
    frase.lang = frase.voice?.lang ?? 'es-EC';
    speechSynthesis.cancel();
    return speechSynthesis.speak(frase);
  });

/* ---------- pantalla ---------- */

let vigilia;
/** Que la pantalla no se apague mientras corre el cronómetro. */
export function mantenerEncendida(si) {
  if (nativo) return intentar(() => nativo.pantalla(si));
  if (si) navigator.wakeLock?.request('screen').then((v) => (vigilia = v), () => {});
  else vigilia?.release();
}

export const esNoche = () =>
  nativo ? Boolean(intentar(() => nativo.noche())) : matchMedia('(prefers-color-scheme: dark)').matches;

/** Pinta la barra de estado del teléfono del color de la app. */
export function pintarBarra(color, iconosOscuros) {
  if (nativo) intentar(() => nativo.barra(color, iconosOscuros));
  else document.querySelector('meta[name="theme-color"]')?.setAttribute('content', color);
}

/* ---------- entrenamiento en curso y avisos: solo en Android ---------- */

/** El aviso fijo con el cronómetro. `termina`: cuándo acaba el paso, en milisegundos, o 0. */
export const mostrarEntreno = (titulo, texto, termina, pausado) =>
  intentar(() => nativo?.entreno(titulo, texto, String(Math.round(termina)), pausado));
export const quitarEntreno = () => intentar(() => nativo?.finEntreno());

export const programarAvisos = (dato) => intentar(() => nativo?.avisos(JSON.stringify(dato)));
export const puedeAvisar = () => (nativo ? Boolean(intentar(() => nativo.permisoAvisos())) : null);
export const pedirAvisos = () => intentar(() => nativo?.pideAvisos());

/* ---------- compartir y copias ---------- */

/** Devuelve 'copiado' si no hubo menú de compartir y el texto quedó en el portapapeles. */
export async function compartir(texto) {
  if (nativo) return nativo.comparte(texto);
  if (navigator.share && matchMedia('(pointer: coarse)').matches) return navigator.share({ text: texto });
  await navigator.clipboard.writeText(texto);
  return 'copiado';
}

export function exportar(nombre, texto) {
  if (nativo) return nativo.exporta(nombre, texto);
  const enlace = document.createElement('a');
  enlace.href = URL.createObjectURL(new Blob([texto], { type: 'application/json' }));
  enlace.download = nombre;
  enlace.click();
  URL.revokeObjectURL(enlace.href);
}

/** Abre el selector de archivos. El texto llega a `window.alImportar`. */
export function importar() {
  if (nativo) return nativo.importa();
  const campo = document.createElement('input');
  campo.type = 'file';
  campo.accept = '.json,application/json';
  campo.onchange = async () => campo.files[0] && globalThis.alImportar(await campo.files[0].text());
  campo.click();
}

export const abrirEnlace = (url) => (nativo ? intentar(() => nativo.abre(url)) : open(url, '_blank', 'noopener'));
export const version = () => intentar(() => nativo?.version()) ?? null;
