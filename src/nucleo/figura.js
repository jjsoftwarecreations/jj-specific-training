// Dibuja y mueve la figura de cada ejercicio, vista de lado. Cada cuadro de `ejercicios.json` es una pose:
// dónde van hombro, cadera, manos y pies (el piso está en y = 150) y hacia qué lado doblan codo y rodilla (1 o -1).
// Los puntos que terminan en 2 son del brazo y la pierna del fondo. `ms` es lo que tarda en llegar a esa pose.
import { EJERCICIOS } from './ejercicios.js';
import { crudo, entre } from './util.js';

const RADIAN = Math.PI / 180;
const BRAZO = 21.6; // del hombro al codo y del codo a la mano
const PIERNA = 30.2; // de la cadera a la rodilla y de la rodilla al tobillo

const punto = (p, q, t) => [entre(p[0], q[0], t), entre(p[1], q[1], t)];
const corto = (n) => Math.round(n * 10) / 10;
const trazo = (...puntos) => `M${puntos.map((p) => `${corto(p[0])} ${corto(p[1])}`).join('L')}`;

/** Codo o rodilla: el punto que deja los dos huesos del mismo largo. */
function articulacion(p, q, largo, lado) {
  const [dx, dy] = [q[0] - p[0], q[1] - p[1]];
  const separados = Math.hypot(dx, dy) || 1e-6;
  const medio = punto(p, q, 0.5);
  if (separados >= 2 * largo) return medio;
  const alto = Math.sqrt(largo * largo - (separados * separados) / 4) * lado;
  return [medio[0] - (dy / separados) * alto, medio[1] + (dx / separados) * alto];
}

/** Completa una pose con los codos y las rodillas que no trae escritos. */
function completar(p) {
  const pose = {
    ...p,
    punta: p.punta ?? 0,
    codo: p.codo ?? articulacion(p.hombro, p.mano, BRAZO, p.doblaCodo ?? 1),
    rodilla: p.rodilla ?? articulacion(p.cadera, p.pie, PIERNA, p.doblaRodilla ?? -1),
  };
  if (p.mano2) pose.codo2 = p.codo2 ?? articulacion(p.hombro, p.mano2, BRAZO, p.doblaCodo2 ?? 1);
  if (p.pie2) {
    pose.rodilla2 = p.rodilla2 ?? articulacion(p.cadera, p.pie2, PIERNA, p.doblaRodilla2 ?? -1);
    pose.punta2 = p.punta2 ?? pose.punta;
  }
  return pose;
}

const NORMAL = { doblaCodo: 1, doblaCodo2: 1, doblaRodilla: -1, doblaRodilla2: -1, punta: 0 };

/** La pose que hay entre dos cuadros. */
function intermedia(a, b, t) {
  const pose = {};
  for (const parte of new Set([...Object.keys(a), ...Object.keys(b)])) {
    if (parte === 'ms') continue;
    let [desde, hasta] = [a[parte], b[parte]];
    // Si solo uno de los dos trae el codo o la rodilla, en el otro se calcula.
    if (/^(codo|rodilla)/.test(parte)) [desde, hasta] = [completar(a)[parte], completar(b)[parte]];
    if (Array.isArray(desde)) pose[parte] = punto(desde, hasta, t);
    else pose[parte] = entre(desde ?? NORMAL[parte] ?? 0, hasta ?? NORMAL[parte] ?? 0, t);
  }
  return pose;
}

/** La zancada se dibuja con una tabla: en cada fase, avance y altura del pie, y ángulo de la punta. */
const ZANCADA = [
  [0, 15, 0, -4],
  [0.17, -2, 0, 0],
  [0.35, -25, -7, 42],
  [0.5, -35, -27, 88],
  [0.65, -13, -35, 96],
  [0.8, 15, -27, 22],
  [0.92, 23, -8, -10],
  [1, 15, 0, -4],
];

function corriendo(fase) {
  const pierna = (f) => {
    const u = ((f % 1) + 1) % 1;
    const i = ZANCADA.findIndex(([hasta], n) => n && u <= hasta);
    const [a, b] = [ZANCADA[i - 1], ZANCADA[i]];
    const t = (u - a[0]) / (b[0] - a[0]);
    const suave = t * t * (3 - 2 * t);
    return a.map((x, n) => entre(x, b[n], suave));
  };
  const rebote = Math.cos(fase * 4 * Math.PI + 0.5) * 2.1;
  const cadera = [108, 84 + rebote];
  const hombro = [115, 41.5 + rebote];
  const braceo = Math.sin(fase * 2 * Math.PI + 0.6);
  const mano = (z) => [hombro[0] + 6 + z * 15, hombro[1] + 21 - Math.max(0, z) * 9 - Math.min(0, z) * 3];
  const [cerca, lejos] = [pierna(fase), pierna(fase + 0.5)];
  return {
    hombro,
    cadera,
    cabeza: -84,
    mano: mano(-braceo),
    mano2: mano(braceo),
    pie: [cadera[0] + cerca[1], 143 + cerca[2]],
    punta: cerca[3],
    pie2: [cadera[0] + lejos[1], 143 + lejos[2]],
    punta2: lejos[3],
  };
}

/* ---------- los objetos: sillas, barra, cajón, mochila ---------- */

const linea = (x1, y1, x2, y2, ancho = 3) =>
  `<path class="objeto-linea" d="${trazo([x1, y1], [x2, y2])}" stroke-width="${ancho}"/>`;
const caja = (x, y, ancho, alto, radio = 1) =>
  `<rect class="objeto" x="${corto(x)}" y="${corto(y)}" width="${ancho}" height="${alto}" rx="${radio}"/>`;
const circulo = ([x, y], radio, clase = 'objeto') => `<circle class="${clase}" cx="${corto(x)}" cy="${corto(y)}" r="${radio}"/>`;
const tela = (p, q, ancho) => `<path class="tela" d="${trazo(p, q)}" stroke-width="${ancho}"/>`;
const disco = (centro) => circulo(centro, 17) + circulo(centro, 5, 'hueco');

function mochila({ hombro, cadera }, lado) {
  const [x, y] = punto(hombro, cadera, 0.38);
  const [dx, dy] = [cadera[0] - hombro[0], cadera[1] - hombro[1]];
  const largo = Math.hypot(dx, dy) || 1;
  const giro = Math.atan2(dy, dx) / RADIAN - 90;
  const centro = [x - (dy / largo) * 13 * lado, y + (dx / largo) * 13 * lado];
  return `<g transform="translate(${centro.map(corto).join(' ')}) rotate(${corto(giro)})">${caja(-6.5, -14, 13, 28, 4)}<path class="objeto-linea" d="M-6.5 3H6.5" stroke-width="1.2"/></g>`;
}

/** Cada objeto dice qué va detrás y qué va delante de la figura, y cuánto espacio necesita: [x mínima, x máxima, y mínima]. */
const UTILERIA = {
  silla: { espacio: [32, 84, 70], detras: () => linea(38, 72, 38, 150) + linea(38, 116.5, 80, 116.5, 5) + linea(78, 117, 78, 150) },
  banca: { espacio: [30, 88, 110], detras: () => linea(34, 114.5, 84, 114.5, 6) + linea(40, 115, 40, 150) + linea(78, 115, 78, 150) },
  barra: { espacio: [110, 134, -4], detras: () => linea(122, -6, 122, 13, 2.5), delante: () => circulo([122, 14], 4.6) },
  mesa: { espacio: [46, 156, 84], detras: () => linea(62, 93, 62, 150) + linea(140, 93, 140, 150) + caja(50, 86, 104, 7, 1.5) },
  disco: { espacio: [70, 144, 40], detras: ({ mano }) => disco(mano) },
  discoEnHombros: { espacio: [82, 130, 20], detras: ({ mano }) => disco([mano[0], mano[1] - 2]) },
  escalon: { espacio: [106, 163, 140], detras: () => caja(109, 143, 52, 7) },
  pared: { espacio: [140, 155, 8], detras: () => linea(151, 8, 151, 143, 4) },
  caja: { espacio: [140, 200, 118], detras: () => caja(146, 120, 50, 30, 2) },
  cajaAtras: { espacio: [34, 86, 120], detras: () => caja(38, 126, 44, 24, 2) },
  mochila: { detras: (pose) => mochila(pose, 1) },
  mochilaAlFrente: { delante: (pose) => mochila(pose, -1) },
  toalla: {
    delante: ({ mano: [x, y] }) => tela([119.5, 13], [x - 1, y + 7], 4) + tela([124.5, 13], [x + 1.5, y + 7], 4),
  },
  toallaEnManos: { delante: ({ mano, mano2 }) => tela(mano, mano2, 6) },
  pesa: {
    delante: ({ mano, hombro }) => circulo([mano[0] + (mano[0] - hombro[0]) * 0.22, mano[1] + (mano[1] - hombro[1]) * 0.22], 8),
  },
};

/* ---------- dibujo ---------- */

const cabezaDe = ({ hombro, cabeza }) => [hombro[0] + Math.cos(cabeza * RADIAN) * 17, hombro[1] + Math.sin(cabeza * RADIAN) * 17];

/** La planta del pie: talón y punta, del lado contrario a la canilla. */
function planta(rodilla, tobillo, angulo) {
  const [c, s] = [Math.cos(angulo * RADIAN), Math.sin(angulo * RADIAN)];
  const canilla = [tobillo[0] - rodilla[0], tobillo[1] - rodilla[1]];
  const lado = -s * canilla[0] + c * canilla[1] < 0 ? -1 : 1;
  const en = (a, b) => [tobillo[0] + c * a - s * b * lado, tobillo[1] + s * a + c * b * lado];
  return [en(-3, 3.2), en(10, 4)];
}

function dibujar(sinCompletar, ejercicio) {
  const p = completar(sinCompletar);
  const clase = (zona) => `cuerpo${ejercicio.resalta.includes(zona) ? ' trabaja' : ''}`;
  const parte = (que, ancho, ...puntos) => `<path class="${que}" stroke-width="${ancho}" d="${trazo(...puntos)}"/>`;
  const objetos = (donde) => (ejercicio.utileria ?? []).map((o) => UTILERIA[o][donde]?.(p) ?? '').join('');

  let capas = objetos('detras');
  if (p.pie2) capas += parte('fondo', 10, p.cadera, p.rodilla2, p.pie2) + parte('fondo', 5.5, ...planta(p.rodilla2, p.pie2, p.punta2));
  if (p.mano2) capas += parte('fondo', 7.5, p.hombro, p.codo2, p.mano2);
  capas += circulo(cabezaDe(p), 9, 'cabeza');
  capas += parte(clase('torso'), 16, punto(p.hombro, p.cadera, 0.05), punto(p.hombro, p.cadera, 0.97));
  capas += parte(clase('pantorrilla'), 8.5, p.rodilla, p.pie) + parte(clase('muslo'), 11.5, p.cadera, p.rodilla);
  capas += parte('cuerpo', 5.5, ...planta(p.rodilla, p.pie, p.punta));
  capas += parte('borde', 11, p.hombro, p.codo, p.mano);
  capas += parte(clase('antebrazo'), 7.2, p.codo, p.mano) + parte(clase('brazo'), 8, p.hombro, p.codo);
  return capas + objetos('delante');
}

const encuadres = {};

/** El recuadro más ajustado que contiene todo el movimiento. */
function encuadre(ejercicio) {
  if (encuadres[ejercicio.id]) return encuadres[ejercicio.id];
  let [izquierda, derecha, arriba] = [Infinity, -Infinity, Infinity];
  const incluir = ([x, y], margen) => {
    izquierda = Math.min(izquierda, x - margen);
    derecha = Math.max(derecha, x + margen);
    arriba = Math.min(arriba, y - margen);
  };
  const poses = ejercicio.carrera ? [0, 0.25, 0.5, 0.75].map(corriendo) : ejercicio.cuadros;
  for (const p of poses.map(completar)) {
    incluir(cabezaDe(p), 11);
    for (const parte of ['hombro', 'cadera', 'mano', 'mano2']) if (p[parte]) incluir(p[parte], 9);
    for (const parte of ['pie', 'pie2']) if (p[parte]) incluir(p[parte], 13);
    for (const parte of ['codo', 'codo2', 'rodilla', 'rodilla2']) if (p[parte]) incluir(p[parte], 7);
    if (ejercicio.utileria?.includes('mochila')) incluir(p.hombro, 24);
  }
  for (const objeto of ejercicio.utileria ?? []) {
    const [x1, x2, y] = UTILERIA[objeto].espacio ?? [izquierda, derecha, arriba];
    [izquierda, derecha, arriba] = [Math.min(izquierda, x1), Math.max(derecha, x2), Math.min(arriba, y)];
  }
  const [ancho, alto] = [derecha - izquierda + 8, 158 - arriba];
  // En grande va siempre en proporción 4:3, para que al cambiar de ejercicio no salte el tamaño.
  const amplio = Math.max(ancho, (alto * 4) / 3);
  const centro = (izquierda + derecha) / 2;
  const recuadro = (w, h) => [centro - w / 2, 154 - h, w, h].map(corto);
  encuadres[ejercicio.id] = { justo: recuadro(ancho, alto), amplio: recuadro(amplio, Math.max(alto, (amplio * 3) / 4)) };
  return encuadres[ejercicio.id];
}

const quieta = ({ carrera, cuadros, cuadroFijo = 1 }) =>
  carrera ? corriendo(0.08) : cuadros[Math.min(cuadroFijo, cuadros.length - 1)];

/** La figura como SVG. Con `viva`, el animador la mueve mientras esté en pantalla. */
export function figura(id, { viva = false, clase = '' } = {}) {
  const ejercicio = EJERCICIOS[id];
  const marco = encuadre(ejercicio)[viva ? 'amplio' : 'justo'];
  return crudo(
    `<svg class="figura ${viva ? 'viva ' : ''}${clase}" data-figura="${id}" viewBox="${marco.join(' ')}" aria-hidden="true">` +
      `<path class="piso" d="M${marco[0]} 150.6H${corto(marco[0] + marco[2])}"/><g>${dibujar(quieta(ejercicio), ejercicio)}</g></svg>`,
  );
}

const PAUSA = 90; // entre un cuadro y el siguiente, en milisegundos

function poseEn(ejercicio, ms) {
  if (ejercicio.carrera) return corriendo((ms / 1000) * 1.32 * Math.sqrt(ejercicio.carrera));
  const { cuadros } = ejercicio;
  let resta = ms % cuadros.reduce((total, c) => total + c.ms + PAUSA, 0);
  let i = 0;
  while (resta > cuadros[i].ms + PAUSA) {
    resta -= cuadros[i].ms + PAUSA;
    i = (i + 1) % cuadros.length;
  }
  const t = Math.min(1, resta / cuadros[i].ms);
  const suave = t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2;
  return intermedia(cuadros.at(i - 1), cuadros[i], suave);
}

let animando = false;

/** Un solo animador para toda la app. Se detiene cuando no queda ninguna figura viva en pantalla. */
export function animar() {
  if (animando || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  animando = true;
  requestAnimationFrame(function cuadro(ms) {
    const vivas = document.querySelectorAll('.figura.viva');
    animando = vivas.length > 0 && !document.hidden;
    if (!animando) return;
    for (const svg of vivas) {
      const ejercicio = EJERCICIOS[svg.dataset.figura];
      svg.lastElementChild.innerHTML = dibujar(poseEn(ejercicio, ms), ejercicio);
    }
    requestAnimationFrame(cuadro);
  });
}
