// Lo que la persona anota y las cuentas que salen de ahí: cumplimiento, racha, semanas, marcas y repeticiones.
import { diasEntre, limitar, sumar } from './util.js';

export const ESTADOS = { hecha: 'Hecha', corta: 'Corta', medias: 'A medias', no: 'No pude' };

export const MOTIVOS = {
  tiempo: 'Falta de tiempo',
  trabajo: 'Trabajo o estudio',
  cansancio: 'Cansancio',
  dolor: 'Dolor o molestia',
  enfermedad: 'Enfermedad',
  clima: 'Clima',
  viaje: 'Viaje',
  olvido: 'Se me olvidó',
  ganas: 'Falta de ganas',
};

/** Las cuatro pruebas del plan. En `carrera` gana el número más bajo. */
export const PRUEBAS = {
  carrera: { nombre: 'Carrera', enSegundos: true, mejor: -1 },
  flexiones: { nombre: 'Flexiones en 2 min', mejor: 1 },
  abdominales: { nombre: 'Abdominales en 2 min', mejor: 1 },
  dominadas: { nombre: 'Dominadas estrictas', mejor: 1 },
};

export const nombrePrueba = (prueba, meta) =>
  prueba === 'carrera' ? `Carrera de ${meta.distancia} km` : PRUEBAS[prueba].nombre;

const VALE = { hecha: 1, corta: 1, medias: 0.5, no: 0 };
export const vale = (registro) => VALE[registro?.estado] ?? 0;

/** Las sesiones que ya tocaban. La de hoy cuenta desde que se registra. */
export const debidas = (plan, registros, hoy) =>
  plan.sesiones.filter((s) => s.fecha < hoy || (s.fecha === hoy && registros[s.fecha]));

export function cumplimiento(plan, registros, hoy) {
  const lista = debidas(plan, registros, hoy);
  return lista.length ? sumar(lista, (s) => vale(registros[s.fecha])) / lista.length : 0;
}

/** Sesiones seguidas con algo hecho. */
export function racha(plan, registros, hoy) {
  let actual = 0;
  let mejor = 0;
  for (const s of debidas(plan, registros, hoy)) {
    actual = vale(registros[s.fecha]) ? actual + 1 : 0;
    mejor = Math.max(mejor, actual);
  }
  return { actual, mejor };
}

/** Lo planeado y lo hecho en una semana del plan. */
export function resumenSemana(semana, registros) {
  const hechas = semana.sesiones.filter((s) => vale(registros[s.fecha]));
  const km = (s) => registros[s.fecha].km ?? s.km * vale(registros[s.fecha]);
  return {
    numero: semana.numero,
    planeadas: semana.sesiones.length,
    hechas: hechas.length,
    minutosPlan: sumar(semana.sesiones, (s) => s.minutos),
    minutos: sumar(hechas, (s) => registros[s.fecha].minutos ?? s.minutos),
    kmPlan: sumar(semana.sesiones, (s) => s.km),
    km: sumar(hechas, km),
  };
}

export const semanaDe = (plan, fecha) => limitar(Math.floor(diasEntre(plan.inicio, fecha) / 7) + 1, 1, plan.total);

/** Semanas seguidas con cuatro sesiones o más: el mínimo que se asocia con formar el hábito. */
export const PARA_HABITO = { sesiones: 4, semanas: 6 };
export function semanasDeHabito(plan, registros, hoy) {
  const actual = semanaDe(plan, hoy);
  // Con tres días por semana, la meta es cumplirlos todos.
  const pide = Math.min(PARA_HABITO.sesiones, plan.meta.dias);
  let seguidas = 0;
  let mejor = 0;
  for (const semana of plan.semanas.slice(0, actual)) {
    if (resumenSemana(semana, registros).hechas >= pide) seguidas++;
    else if (semana.numero < actual) seguidas = 0;
    mejor = Math.max(mejor, seguidas);
  }
  return { seguidas, mejor, pide };
}

/** Todas las marcas de una prueba, de la más vieja a la más nueva: las anotadas aparte y las de los controles. */
export function marcasDe({ registros, marcas }, prueba) {
  const sueltas = marcas.map((m) => ({ fecha: m.fecha, valor: m[prueba], de: 'Anotada' }));
  const deSesiones = Object.values(registros).map((r) => ({ fecha: r.hechaEl, valor: r.marcas?.[prueba], de: r.titulo }));
  return [...sueltas, ...deSesiones].filter((m) => m.valor > 0).sort((a, b) => a.fecha.localeCompare(b.fecha));
}

export const esMejor = (prueba, a, b) => (a - b) * PRUEBAS[prueba].mejor > 0;
export const mejorMarca = (lista, prueba) =>
  lista.reduce((mejor, m) => (!mejor || esMejor(prueba, m.valor, mejor.valor) ? m : mejor), null);

/** Qué parte del camino entre la marca inicial y la meta lleva recorrida, de 0 a 1. */
export function avanceHacia(meta, prueba, valor) {
  const camino = meta.llegar[prueba] - meta.hoy[prueba];
  if (!camino) return esMejor(prueba, meta.llegar[prueba], valor) ? 0 : 1;
  return limitar((valor - meta.hoy[prueba]) / camino, 0, 1);
}

/** Variantes que suman a la misma cuenta. */
export const FAMILIAS = {
  flexiones: ['flexion', 'flexion-lenta', 'flexion-pies-en-silla', 'flexion-con-mochila', 'flexion-explosiva', 'burpee'],
  abdominales: ['abdominal'],
  dominadas: ['dominada', 'dominada-con-mochila', 'dominada-negativa'],
};

/** Repeticiones hechas en todo el plan. */
export function repeticionesTotales(registros) {
  const contar = (ids) => sumar(Object.values(registros), (r) => sumar(ids, (id) => r.reps?.[id] ?? 0));
  return Object.fromEntries(Object.entries(FAMILIAS).map(([familia, ids]) => [familia, contar(ids)]));
}

/** Motivos de las sesiones que no salieron, del más frecuente al menos. */
export function motivos(registros) {
  const veces = {};
  for (const { motivo } of Object.values(registros)) if (motivo) veces[motivo] = (veces[motivo] ?? 0) + 1;
  return Object.entries(veces).sort((a, b) => b[1] - a[1]);
}

/** Metas chicas que se van cumpliendo por el camino. */
export function logros(plan, estado, hoy) {
  const { registros } = estado;
  const { meta } = plan;
  const hechas = Object.values(registros).filter(vale).length;
  const km = sumar(plan.semanas, (s) => resumenSemana(s, registros).km);
  const reps = repeticionesTotales(registros);
  const cuenta = (texto, va, de) => ({ texto, va: Math.min(Math.floor(va), de), de, listo: va >= de });
  const medio = (prueba, t) => meta.hoy[prueba] + (meta.llegar[prueba] - meta.hoy[prueba]) * t;
  const marca = (prueba, valor, texto) => {
    const mejor = mejorMarca(marcasDe(estado, prueba), prueba);
    const listo = Boolean(mejor) && !esMejor(prueba, valor, mejor.valor);
    return { texto, prueba, marca: mejor?.valor, cerca: mejor ? avanceHacia(meta, prueba, mejor.valor) : 0, listo };
  };
  return [
    cuenta('10 sesiones hechas', hechas, 10),
    cuenta('10 sesiones seguidas', racha(plan, registros, hoy).mejor, 10),
    cuenta(`${PARA_HABITO.semanas} semanas seguidas cumpliendo`, semanasDeHabito(plan, registros, hoy).mejor, PARA_HABITO.semanas),
    cuenta('50 sesiones hechas', hechas, 50),
    cuenta('50 km corridos', km, 50),
    cuenta('150 km corridos', km, 150),
    cuenta('1000 flexiones', reps.flexiones, 1000),
    cuenta('3000 flexiones', reps.flexiones, 3000),
    cuenta('200 dominadas', reps.dominadas, 200),
    marca('carrera', medio('carrera', 0.5), 'Mitad del camino en la carrera'),
    marca('carrera', meta.llegar.carrera, 'La meta de la carrera'),
    marca('flexiones', meta.llegar.flexiones, `${meta.llegar.flexiones} flexiones en 2 minutos`),
    marca('abdominales', meta.llegar.abdominales, `${meta.llegar.abdominales} abdominales en 2 minutos`),
    marca('dominadas', meta.llegar.dominadas, `${meta.llegar.dominadas} dominadas estrictas`),
  ];
}
