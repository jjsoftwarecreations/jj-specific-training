// Convierte los bloques de una sesión en los pasos que lleva el cronómetro.
import { EJERCICIOS, tiempoDe } from './ejercicios.js';
import { sumar } from './util.js';

const CONVERTIR = {
  calentar({ ej, texto }, agregar) {
    agregar({
      clase: 'prepara',
      ej: 'lubricacion',
      nombre: 'Lubricación articular',
      segundos: 60,
      texto: 'Círculos de tobillos, rodillas, cadera y hombros.',
    });
    agregar({ clase: 'prepara', ej, nombre: 'Calienta', texto: `${texto}.`, estimado: 45, aMano: true });
  },

  trotar: ({ segundos }, agregar) =>
    agregar({
      clase: 'prepara',
      ej: 'trote',
      nombre: 'Trote progresivo',
      texto: 'Empieza muy suave y sube poco a poco.',
      segundos,
      seCorre: true,
    }),

  enfriar: (_, agregar) =>
    agregar({ clase: 'prepara', ej: 'trote', nombre: 'Enfría', texto: 'Camina hasta recuperar el aire.', segundos: 60 }),

  descansar: ({ segundos }, agregar) => agregar({ clase: 'descanso', segundos }),

  series({ ej, veces, reps, segundos, descanso, porLado }, agregar) {
    for (let n = 1; n <= veces; n++) {
      const serie = { clase: 'serie', ej, n, de: veces };
      if (reps) agregar({ ...serie, reps, estimado: tiempoDe(ej, reps), aMano: true });
      else if (porLado) {
        agregar({ ...serie, segundos, lado: 'izquierdo' });
        agregar({ ...serie, segundos, lado: 'derecho' });
      } else agregar({ ...serie, segundos });
      if (descanso) agregar({ clase: 'descanso', segundos: descanso });
    }
  },

  'cada minuto'({ minutos, de }, agregar) {
    for (let n = 1; n <= minutos; n++)
      agregar({ clase: 'minuto', ...de[(n - 1) % de.length], segundos: 60, n, de: minutos });
  },

  escalera({ ej, reps, pausas, veces, descanso }, agregar) {
    for (let vuelta = 1; vuelta <= veces; vuelta++)
      reps.forEach((r, i) => {
        agregar({
          clase: 'serie',
          ej,
          reps: r,
          n: i + 1,
          de: reps.length,
          vuelta,
          vueltas: veces,
          escalera: reps,
          estimado: tiempoDe(ej, r) + 4,
          aMano: true,
        });
        agregar({ clase: 'descanso', segundos: pausas[i] ?? descanso });
      });
  },

  'al máximo': ({ ej, prueba, meta, segundos }, agregar) =>
    agregar({ clase: 'maximo', ej, prueba, meta, segundos, aMano: !segundos, estimado: segundos ?? 45 }),

  correr: ({ ej, metros, segundos, ritmo, libre, prueba, meta }, agregar) =>
    agregar({
      clase: 'correr',
      ej,
      metros,
      segundos,
      ritmo: libre ? undefined : ritmo,
      prueba,
      meta,
      aMano: Boolean(metros),
      estimado: segundos ?? segundosEn(metros, ritmo),
      km: metros ? metros / 1000 : segundos / medio(ritmo),
    }),

  tandas({ ej, veces, metros, segundos, ritmo, pausa, como }, agregar) {
    const paso = metros || ritmo ? CONVERTIR.correr : null;
    for (let n = 1; n <= veces; n++) {
      if (paso) paso({ ej, metros, segundos, ritmo }, (p) => agregar({ ...p, n, de: veces }));
      else agregar({ clase: 'correr', ej, segundos, n, de: veces, km: segundos / 240 });
      agregar({ clase: 'recupera', ej: 'trote', nombre: como === 'trotando' ? 'Trota suave' : 'Camina', segundos: pausa, n, de: veces });
    }
  },

  rondas({ veces, minutos, de, metros, ritmo }, agregar) {
    const estacion = { clase: 'rondas', ej: de[0].ej, lista: de };
    const unaRonda = sumar(de, ({ ej, reps }) => tiempoDe(ej, reps)) * 1.15 + 5;
    if (minutos) agregar({ ...estacion, segundos: minutos * 60, rondas: null });
    else if (metros) {
      for (let n = 1; n <= veces; n++) {
        CONVERTIR.correr({ ej: 'intervalo', metros, ritmo }, (p) => agregar({ ...p, n, de: veces, enCircuito: true }));
        agregar({ ...estacion, rondas: 1, n, de: veces, aMano: true, estimado: unaRonda });
      }
    } else agregar({ ...estacion, rondas: veces, aMano: true, estimado: unaRonda * veces });
  },
};

const medio = ([a, b]) => (a + b) / 2;
const segundosEn = (metros, ritmo) => (metros / 1000) * medio(ritmo);
const esPausa = (paso) => paso.clase === 'descanso' || paso.clase === 'recupera';

/**
 * Los pasos de la sesión, en orden.
 * Los que llevan `segundos` avanzan solos al terminar; los que son `aMano`, cuando la persona toca el botón.
 * `estimado` e `inicio` dicen cuánto debería tomar cada uno y en qué momento empieza.
 */
export function pasosDe(bloques) {
  const pasos = [];
  bloques.forEach((bloque, i) => {
    CONVERTIR[bloque.que](bloque, (paso) => {
      const antes = pasos.at(-1);
      // Después de la última repetición de un bloque no hacen falta dos pausas seguidas: queda la más larga.
      if (esPausa(paso) && antes && esPausa(antes)) antes.segundos = Math.max(antes.segundos, paso.segundos);
      else pasos.push({ ...paso, bloque: i });
    });
  });
  while (esPausa(pasos.at(-1))) pasos.pop();
  const cierre = pasos.length - 1;
  if (pasos[cierre].nombre === 'Enfría' && esPausa(pasos[cierre - 1])) pasos.splice(cierre - 1, 1);

  let inicio = 0;
  for (const paso of pasos) {
    paso.estimado = Math.round(paso.estimado ?? paso.segundos);
    paso.inicio = inicio;
    inicio += paso.estimado;
  }
  return pasos;
}

export const segundosDe = (pasos) => sumar(pasos, (p) => p.estimado);
export const minutosDe = (bloques) => Math.round(segundosDe(pasosDe(bloques)) / 60);

/** Kilómetros corridos. El trote de calentar cuenta; las pausas, no. */
export const kilometrosDe = (bloques) =>
  Math.round(sumar(pasosDe(bloques), (p) => p.km ?? (p.seCorre ? p.segundos / 420 : 0)) * 10) / 10;

/** De qué color va la pantalla en cada paso. */
export const faseDe = (paso) => (esPausa(paso) ? 'descanso' : paso.clase === 'prepara' ? 'prepara' : 'trabajo');

/* ---------- versión corta ---------- */

const MINUTOS_CORTA = 11;

function recortar(bloque) {
  const { que, veces, minutos, segundos, metros } = bloque;
  if (que === 'trotar') return { ...bloque, segundos: Math.min(segundos, 180) };
  if (que === 'cada minuto') return { ...bloque, minutos: Math.max(bloque.de.length * 2, Math.round(minutos * 0.3) * 2) };
  if (que === 'rondas' && minutos) return { ...bloque, minutos: Math.min(minutos, 7) };
  if (que === 'correr' && segundos) return { ...bloque, segundos: Math.min(segundos, 480) };
  if (que === 'correr' && metros > 800) return { ...bloque, metros: 800 };
  if (que === 'tandas' && segundos >= 240) return { ...bloque, veces: 1, segundos: Math.min(480, segundos * veces) };
  if (que === 'tandas' && metros > 400) return { ...bloque, veces: 3, metros: 400, pausa: 75 };
  if (veces > 1) return { ...bloque, veces: Math.max(2, Math.ceil(veces * 0.6)) };
  return bloque;
}

/** Para los días difíciles: el mismo ritmo con menos vueltas, en unos 10 minutos. */
export function versionCorta(bloques) {
  const quedan = bloques.filter((b) => b.papel || ['calentar', 'trotar', 'enfriar'].includes(b.que)).map(recortar);
  // Si todavía es larga, quita vueltas de lo principal y al final deja solo eso.
  while (minutosDe(quedan) > MINUTOS_CORTA) {
    const largo = quedan.find((b) => b.papel && b.veces > 2);
    if (largo) largo.veces--;
    else if (quedan.some((b) => b.papel === 'apoyo')) quedan.splice(quedan.findIndex((b) => b.papel === 'apoyo'), 1);
    else break;
  }
  return quedan;
}

/* ---------- lo que se hizo ---------- */

/** Suma lo anotado en el cronómetro: repeticiones por ejercicio, marcas de los controles, rondas y kilómetros. */
export function resumirAnotado(pasos, anotado) {
  const reps = {};
  const marcas = {};
  let rondas = 0;
  let km = 0;
  const contar = (ej, n) => {
    if (n) reps[ej] = (reps[ej] ?? 0) + n * (EJERCICIOS[ej].porPierna ? 2 : 1);
  };
  pasos.forEach((paso, i) => {
    const a = anotado[i];
    if (!a) return;
    if (paso.reps && a.hecho) contar(paso.ej, a.reps ?? paso.reps);
    if (paso.clase === 'maximo' && a.reps) {
      contar(paso.ej, a.reps);
      marcas[paso.prueba] = a.reps;
    }
    if (paso.clase === 'rondas') {
      const hechas = a.rondas ?? (a.hecho && paso.rondas ? paso.rondas : 0);
      for (const { ej, reps: r } of paso.lista) contar(ej, r * hechas);
      if (paso.rondas === null) rondas += hechas;
    }
    if (paso.prueba === 'carrera' && a.hecho) marcas.carrera = a.segundos;
    if (a.hecho) km += paso.km ?? (paso.seCorre ? paso.segundos / 420 : 0);
  });
  return { reps, marcas, ...(rondas && { rondas }), ...(km && { km: Math.round(km * 10) / 10 }) };
}
