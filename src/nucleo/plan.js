// Arma el plan: qué toca cada día, desde hoy hasta la fecha de la prueba.
// Sale completo de la meta (marcas de hoy, marcas que se buscan, fecha y días por semana): con la misma meta
// siempre da el mismo plan, así que no hace falta guardarlo.
import { kilometrosDe, minutosDe } from './pasos.js';
import { ES_MEDICION, armarSesion } from './sesiones.js';
import { diaSemana, diasEntre, entre, limitar, lunes, sumarDias } from './util.js';

export const DISTANCIAS = [3, 5, 10];
export const DIAS_POR_SEMANA = [3, 4, 5, 6];
export const SEMANAS = { minimo: 4, maximo: 30 };

/** Qué toca cada día, de lunes (0) a domingo (6). Con varias opciones, se turnan por semana. */
const SEMANA_TIPO = {
  3: [[0, 'Empuje', 'Tracción'], [2, 'Intervalos', 'Umbral'], [5, 'Circuito', 'Suave']],
  4: [[0, 'Empuje'], [1, 'Intervalos'], [3, 'Tracción'], [5, 'Suave', 'Circuito', 'Umbral']],
  5: [[0, 'Empuje'], [1, 'Intervalos'], [2, 'Tracción'], [3, 'Suave'], [5, 'Circuito', 'Umbral']],
  6: [[0, 'Empuje'], [1, 'Intervalos'], [2, 'Tracción'], [3, 'Suave'], [4, 'Umbral'], [5, 'Circuito']],
};

const LEMAS = {
  Arranque: 'Coger el hábito',
  Base: 'Aguante y técnica',
  Fuerza: 'Más trabajo',
  Ritmo: 'A velocidad de prueba',
  Descarga: 'Llegar fresco',
};

/** Reparte las semanas en etapas. Quien ya venía entrenando no pasa por el arranque. */
function etapas(total, { prueba, enForma }) {
  // La descarga cubre de 10 a 16 días. Si la prueba cae a inicio de semana, hace falta una semana más.
  const descarga = total < 8 ? 1 : diaSemana(prueba) < 3 ? 3 : 2;
  const arranque = enForma ? 0 : total < 8 ? 1 : total < 16 ? 2 : 3;
  const medio = total - descarga - arranque;
  const base = Math.max(1, Math.round(medio * 0.4));
  const ritmo = Math.max(1, Math.round(medio * 0.25));
  const cuantas = { Arranque: arranque, Base: base, Fuerza: medio - base - ritmo, Ritmo: ritmo, Descarga: descarga };
  return Object.entries(cuantas).flatMap(([fase, n]) => Array(n).fill(fase));
}

/** Cada cuatro semanas hay control, salvo cerca del final: ahí la medida es la prueba. */
const tieneControl = (semana, total) => semana % 4 === 0 && semana <= total - 3;

/** Cuánto trabajo lleva la semana, de 0 a 1. Sube hasta la descarga y afloja cuando hay control. */
function cargaDe(semana, fases) {
  const tope = fases.lastIndexOf('Ritmo') + 1;
  if (semana > tope) return semana === fases.length ? 0.3 : 0.5;
  const inicial = fases[0] === 'Arranque' ? 0.3 : 0.55;
  const carga = entre(inicial, 1, (semana - 1) / Math.max(1, tope - 1));
  return tieneControl(semana, fases.length) ? carga * 0.6 : carga;
}

/** Tiempo equivalente en otra distancia, con la fórmula de Riegel. */
export const equivale = (segundos, de, a) => segundos * (a / de) ** 1.06;

/**
 * Lo que se espera poder hacer en una fecha, si todo avanza parejo hasta la prueba.
 * Parte de las marcas iniciales o del último ajuste hecho antes de esa fecha: ajustar no cambia lo que ya pasó.
 */
export function nivelEn(meta, fecha) {
  const ajuste = meta.ajustes?.filter((a) => a.fecha <= fecha).at(-1);
  const desde = ajuste?.fecha ?? meta.desde;
  const marcas = { ...meta.hoy, ...ajuste?.marcas };
  const t = limitar(diasEntre(desde, fecha) / Math.max(1, diasEntre(desde, meta.prueba)), 0, 1);
  const en = (prueba) => Math.round(entre(marcas[prueba], meta.llegar[prueba], t));
  const carrera = en('carrera');
  return {
    carrera,
    flexiones: en('flexiones'),
    abdominales: en('abdominales'),
    dominadas: en('dominadas'),
    ritmo5: equivale(carrera, meta.distancia, 5) / 5,
  };
}

/** Los tipos de sesión de una semana, por fecha. */
function calendario(meta, semana, inicio, total) {
  const dias = SEMANA_TIPO[meta.dias].map(([d, ...opciones]) => [
    sumarDias(inicio, (semana - 1) * 7 + d),
    opciones[(semana - 1) % opciones.length],
  ]);
  if (!tieneControl(semana, total)) return dias;
  // El control de fuerza va a media semana y el de carrera cierra, con el día anterior libre.
  const ultimo = dias.at(-1);
  const fuerza = dias[meta.dias > 3 ? dias.findIndex(([, tipo]) => tipo === 'Tracción') : 0];
  fuerza[1] = 'Control de fuerza';
  ultimo[1] = 'Control de carrera';
  return dias.filter(([fecha]) => fecha !== sumarDias(ultimo[0], -1));
}

/**
 * El plan completo.
 * `meta`: { desde, prueba, dias, distancia, hoy, llegar, enForma, ajustes }, con las marcas en segundos o repeticiones.
 */
export function crearPlan(meta) {
  const inicio = lunes(meta.desde);
  const total = Math.floor(diasEntre(inicio, meta.prueba) / 7) + 1;
  const fases = etapas(total, meta);
  const van = {};
  const largas = [{ fecha: meta.desde, km: meta.distancia }];
  const semanas = fases.map((fase, i) => ({
    numero: i + 1,
    lunes: sumarDias(inicio, i * 7),
    fase,
    lema: LEMAS[fase],
    sesiones: [],
  }));

  function agregar(semana, fecha, tipo) {
    const situacion = {
      nivel: nivelEn(meta, fecha),
      carga: cargaDe(semana.numero, fases),
      fase: semana.fase,
      distancia: meta.distancia,
      largo: (meta.distancia / 5) ** 0.4,
      vuelta: van[tipo] ?? 0,
    };
    van[tipo] = situacion.vuelta + 1;

    let sesion;
    let km;
    // Fuera de los controles, ninguna sesión pasa en más de 10 % a la más larga de los últimos 30 días.
    const recientes = largas.filter((x) => x.fecha === meta.desde || diasEntre(x.fecha, fecha) <= 30);
    const tope = 1.1 * Math.max(...recientes.map((x) => x.km));
    do {
      sesion = armarSesion(tipo, situacion);
      km = kilometrosDe(sesion.bloques);
      situacion.largo *= 0.92;
    } while (km > tope && !ES_MEDICION.has(tipo));
    largas.push({ fecha, km });

    semana.sesiones.push({
      ...sesion,
      fecha,
      semana: semana.numero,
      fase: semana.fase,
      km,
      minutos: minutosDe(sesion.bloques),
    });
  }

  for (const semana of semanas) {
    for (const [fecha, tipo] of calendario(meta, semana.numero, inicio, total)) {
      // Desde dos días antes de la prueba ya no se entrena: solo una activación corta.
      if (fecha >= meta.desde && diasEntre(fecha, meta.prueba) > 2) agregar(semana, fecha, tipo);
    }
    for (const [antes, tipo] of [[2, 'Activación'], [0, 'Prueba']]) {
      const fecha = sumarDias(meta.prueba, -antes);
      if (lunes(fecha) === semana.lunes && fecha >= meta.desde) agregar(semana, fecha, tipo);
    }
  }

  const sesiones = semanas.flatMap((s) => s.sesiones);
  return {
    meta,
    inicio,
    total,
    semanas,
    sesiones,
    porFecha: new Map(sesiones.map((s) => [s.fecha, s])),
    controles: sesiones
      .filter((s) => s.tipo === 'Control de carrera' || s.tipo === 'Prueba')
      .map((s) => ({ fecha: s.fecha, esPrueba: s.tipo === 'Prueba', objetivo: nivelEn(meta, s.fecha) })),
  };
}

/** Qué está mal en una meta, por campo. Vacío si se puede armar el plan. */
export function revisarMeta(meta, hoy) {
  const errores = {};
  const semanas = meta.prueba ? Math.floor(diasEntre(lunes(hoy), meta.prueba) / 7) + 1 : 0;
  if (!meta.prueba) errores.prueba = 'Elige la fecha de tu prueba.';
  else if (semanas < SEMANAS.minimo) errores.prueba = `Hacen falta al menos ${SEMANAS.minimo} semanas para que el plan sirva.`;
  else if (semanas > SEMANAS.maximo) errores.prueba = `Elige una fecha a menos de ${SEMANAS.maximo} semanas.`;

  const limites = { carrera: [2.5 * 60, 12 * 60], flexiones: [1, 200], abdominales: [1, 200], dominadas: [0, 60] };
  for (const [prueba, [minimo, maximo]] of Object.entries(limites)) {
    const { [prueba]: ahora } = meta.hoy;
    const { [prueba]: despues } = meta.llegar;
    const porKm = prueba === 'carrera' ? meta.distancia : 1;
    const vale = (x) => x / porKm >= minimo && x / porKm <= maximo;
    if (![ahora, despues].every(Number.isFinite)) errores[prueba] = 'Escribe tu marca de hoy y tu meta.';
    else if (!vale(ahora) || !vale(despues)) errores[prueba] = 'Uno de los dos números no parece una marca real.';
    else if (prueba === 'carrera' ? despues > ahora : despues < ahora) errores[prueba] = 'La meta debe ser igual o mejor que tu marca de hoy.';
  }
  return errores;
}
