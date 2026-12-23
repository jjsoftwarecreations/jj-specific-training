// Piezas que se repiten en varias pantallas.
import { EJERCICIOS, plural } from '../nucleo/ejercicios.js';
import { figura } from '../nucleo/figura.js';
import { ES_MEDICION } from '../nucleo/sesiones.js';
import { minutosDe, versionCorta } from '../nucleo/pasos.js';
import { FAMILIAS } from '../nucleo/registro.js';
import {
  cuantos,
  diaCorto,
  distancia,
  duracion,
  enLista,
  html,
  mayuscula,
  mmss,
  numero,
  numeroDeDia,
  ritmo,
  sumar,
  tiempoEn,
} from '../nucleo/util.js';
import { app, hoy } from '../estado.js';
import { icono, sello } from './iconos.js';

export const boton = (accion, valor, contenido, clase = 'boton') =>
  html`<button type="button" class="${clase}" data-accion="${accion}" data-valor="${valor ?? ''}">${contenido}</button>`;

export const botonIcono = (accion, valor, nombre, lectura) =>
  html`<button type="button" class="boton-icono" data-accion="${accion}" data-valor="${valor ?? ''}" aria-label="${lectura}">${icono(nombre)}</button>`;

export const encabezado = (titulo, detalle) => html`
  <header class="encabezado">
    ${botonIcono('atras', '', 'atras', 'Volver')}
    <div><h1>${titulo}</h1>${detalle && html`<p>${detalle}</p>`}</div>
  </header>`;

/** Grupo de opciones donde se elige una. `opciones`: [valor, texto]. */
export const opciones = (accion, lista, elegida, lectura) => html`
  <div class="opciones" role="radiogroup" aria-label="${lectura}">
    ${lista.map(
      ([valor, texto]) =>
        html`<button type="button" role="radio" aria-checked="${String(valor) === String(elegida)}" data-accion="${accion}" data-valor="${valor}">${texto}</button>`,
    )}
  </div>`;

/** Fila de una sesión en una lista de días. */
export const filaDeSesion = (sesion) => html`
  <li>
    <button type="button" class="dia" data-accion="verSesion" data-valor="${sesion.fecha}">
      <span class="fecha">${mayuscula(diaCorto(sesion.fecha))}<b>${numeroDeDia(sesion.fecha)}</b></span>
      <span class="texto"><b>${sesion.titulo}</b><small>${sesion.tipo}, ${sesion.minutos} min</small></span>
      ${sello(sesion, app.datos.registros, hoy())}
    </button>
  </li>`;

/* ---------- qué hay que hacer en una sesión, bloque por bloque ---------- */

const veces = (n, que) => html`${n}<i>×</i>${que}`;
const descansa = (segundos) => (segundos ? `Descansa ${duracion(segundos)}.` : '');
/** «1:56–2:00 (4:50–5:00/km)»; en 1 km, el tiempo y el ritmo son lo mismo. */
const aRitmo = (metros, r) => tiempoEn(metros, r) + (metros === 1000 ? '' : ` (${ritmo(r)})`);

/** Cada función devuelve la fila de un bloque: ejercicio, nombre, detalle y la cantidad que va a la derecha. */
const FILAS = {
  calentar: ({ ej, texto }) => ({ ej, nombre: 'Calentamiento', detalle: `Lubricación articular 1 min, luego ${texto}.` }),
  trotar: ({ segundos }) => ({
    ej: 'trote',
    nombre: 'Trote progresivo',
    detalle: 'Empieza muy suave y sube poco a poco.',
    cantidad: duracion(segundos),
  }),
  enfriar: () => ({ ej: 'trote', nombre: 'Enfría', detalle: 'Camina hasta recuperar el aire.', cantidad: '1 min' }),
  descansar: ({ segundos }) => ({ nombre: 'Descansa', cantidad: duracion(segundos) }),
  series: ({ ej, veces: n, reps, segundos, descanso, porLado }) => ({
    ej,
    detalle: n > 1 ? descansa(descanso) : '',
    cantidad: n > 1 ? veces(n, reps ?? duracion(segundos)) : (reps ?? duracion(segundos)),
    unidad: porLado ? 'por lado' : EJERCICIOS[ej].porPierna ? 'por pierna' : '',
  }),
  'cada minuto': ({ minutos, de }) => ({
    ej: de[0].ej,
    nombre: `Cada minuto, durante ${minutos}`,
    detalle: de.length > 1 ? 'Un ejercicio por minuto, por turnos. Lo que sobre, descansas.' : 'Lo que sobre del minuto, descansas.',
    lista: de,
  }),
  escalera: ({ ej, reps, veces: n, descanso }) => ({
    ej,
    detalle: n > 1 ? `${n} escaleras. ${descansa(descanso).replace('.', ' entre una y otra.')}` : 'Una sola vez, con pausas cortas entre peldaños.',
    cantidad: reps.join('-'),
  }),
  'al máximo': ({ ej, meta, segundos }) => ({
    ej,
    nombre: `${EJERCICIOS[ej].nombre} al máximo`,
    detalle: `Meta de este control: ${meta}.`,
    cantidad: segundos ? duracion(segundos) : 'máx.',
  }),
  correr: ({ ej, metros, segundos, ritmo: r, libre, meta }) => ({
    ej,
    nombre: meta ? 'A tu mejor ritmo' : undefined,
    detalle: libre
      ? 'Debes poder hablar en frases completas.'
      : meta
        ? `Meta: ${mmss(meta)}. No salgas más rápido que ${mmss(r[0])} por kilómetro.`
        : `En ${aRitmo(metros, r)}.`,
    cantidad: metros ? distancia(metros) : duracion(segundos),
  }),
  tandas: ({ ej, veces: n, metros, segundos, ritmo: r, pausa, como }) => ({
    ej,
    detalle: [
      metros && `Cada una en ${aRitmo(metros, r)}.`,
      segundos && r && `A ${ritmo(r)}.`,
      n > 1 && `Recupera ${duracion(pausa)} ${como}.`,
    ]
      .filter(Boolean)
      .join(' '),
    cantidad: n > 1 ? veces(n, metros ? distancia(metros) : duracion(segundos)) : duracion(segundos),
  }),
  rondas: ({ veces: n, minutos, de, metros, ritmo: r }) => ({
    ej: metros ? 'intervalo' : de[0].ej,
    nombre: minutos ? `Las rondas que alcances en ${minutos} min` : `${n} rondas seguidas`,
    detalle: metros ? `Cada ronda empieza con ${distancia(metros)} en ${tiempoEn(metros, r)}.` : 'Sin parar, a un ritmo que puedas sostener.',
    lista: de,
  }),
};

const chip = ({ ej, reps }) =>
  html`<li><button type="button" data-accion="verEjercicio" data-valor="${ej}"><b>${reps}</b> ${plural(ej)}</button></li>`;

export const listaDeBloques = (bloques) => html`
  <ol class="bloques">
    ${bloques.map((bloque) => {
      const { ej, nombre = EJERCICIOS[ej]?.nombre, detalle, cantidad, unidad, lista } = FILAS[bloque.que](bloque);
      const fila = html`
        <span class="mini">${ej && figura(ej)}</span>
        <span class="texto"><b>${nombre}</b>${detalle && html`<small>${detalle}</small>`}</span>
        ${cantidad && html`<span class="cantidad">${cantidad}${unidad && html`<small>${unidad}</small>`}</span>`}`;
      return html`<li>
        ${ej ? html`<button type="button" class="bloque" data-accion="verEjercicio" data-valor="${ej}">${fila}</button>` : html`<div class="bloque">${fila}</div>`}
        ${lista && html`<ul class="chips">${lista.map(chip)}</ul>`}
      </li>`;
    })}
  </ol>`;

/* ---------- una sesión ---------- */

export const equipoDe = () => app.opcion.equipo ?? app.datos.ajustes.equipo;
export const tieneCorta = (sesion) => !ES_MEDICION.has(sesion.tipo);

/** Los bloques de la sesión, con equipo o sin él. */
export const bloquesDe = (sesion, equipo = equipoDe()) => (equipo === 'sin' && sesion.sinEquipo) || sesion.bloques;

/** Los que se van a hacer: también depende de si se eligió la versión corta. */
export const bloquesElegidos = (sesion) =>
  app.opcion.corta && tieneCorta(sesion) ? versionCorta(bloquesDe(sesion)) : bloquesDe(sesion);

export function elegirVersion(sesion) {
  const completa = bloquesDe(sesion);
  return html`
    <div class="versiones">
      ${sesion.sinEquipo && opciones('elegirEquipo', [['con', 'Con equipo'], ['sin', 'Sin equipo']], equipoDe(), 'Equipo')}
      ${
        tieneCorta(sesion) &&
        opciones(
          'elegirCorta',
          [['no', `Completa, ${minutosDe(completa)} min`], ['si', `Corta, ${minutosDe(versionCorta(completa))} min`]],
          app.opcion.corta ? 'si' : 'no',
          'Duración',
        )
      }
    </div>`;
}

/** El ejercicio que representa a la sesión en la portada. */
export function protagonista(sesion) {
  const bloques = bloquesElegidos(sesion);
  const { ej, de, metros, que } = bloques.find((b) => b.papel === 'principal') ?? bloques.find((b) => b.prueba) ?? bloques[0];
  return que === 'rondas' && metros ? 'intervalo' : (ej ?? de[0].ej);
}

/** Lo que suma la sesión, en pocas palabras: «18 min, 85 flexiones y 60 abdominales». */
export function enResumen(sesion) {
  const bloques = bloquesElegidos(sesion);
  const suma = {};
  for (const { ej, veces: n = 1, reps, de, minutos } of bloques) {
    if (Array.isArray(reps)) suma[ej] = (suma[ej] ?? 0) + n * reps.reduce((a, b) => a + b);
    else if (reps) suma[ej] = (suma[ej] ?? 0) + n * reps;
    if (de && !minutos) for (const e of de) suma[e.ej] = (suma[e.ej] ?? 0) + n * e.reps;
  }
  const familias = Object.values(FAMILIAS)
    .map((ids) => [ids[0], sumar(ids, (id) => suma[id] ?? 0)])
    .filter(([, total]) => total);
  return enLista([
    `${minutosDe(bloques)} min`,
    ...(sesion.km && !app.opcion.corta ? [`${numero(sesion.km, 1)} km`] : []),
    ...familias.map(([id, total]) => cuantos(total, plural(id).slice(0, -1), plural(id))),
  ].slice(0, 3));
}
