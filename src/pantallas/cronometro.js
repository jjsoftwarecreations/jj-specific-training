// La pantalla del cronómetro. El color llena todo y dice en qué fase se está: trabajo, descanso o preparación.
import { verMarca } from '../nucleo/consejos.js';
import { EJERCICIOS, plural, repeticiones } from '../nucleo/ejercicios.js';
import { figura } from '../nucleo/figura.js';
import { faseDe, segundosDe } from '../nucleo/pasos.js';
import { crudo, cuantos, distancia, duracion, duracionHablada, html, mayuscula, mmss, numero, ritmo, tiempoEn } from '../nucleo/util.js';
import { app } from '../estado.js';
import { icono } from './iconos.js';
import { boton, botonIcono } from './piezas.js';

const RADIAN = Math.PI / 180;
const corto = (n) => Math.round(n * 10) / 10;

export const tituloDe = (paso) => {
  if (paso.clase === 'descanso') return 'Descansa';
  if (paso.clase === 'rondas') return paso.rondas === null ? 'Las que alcances' : 'Ronda completa';
  if (paso.clase === 'correr' && paso.metros) return distancia(paso.metros);
  return paso.nombre ?? EJERCICIOS[paso.ej].nombre;
};

/** Cómo se anuncia un paso que viene: «Sigue: flexiones». */
const enCorto = (paso) => (paso.clase === 'rondas' ? 'la ronda' : tituloDe(paso).toLowerCase());

function subtitulo(paso, pasos) {
  const { clase, n, de, lado, vuelta, vueltas, escalera } = paso;
  if (clase === 'descanso') {
    const antes = trabajoAnterior(pasos, pasos.indexOf(paso));
    return antes?.de > 1 && !antes.escalera ? `Van ${antes.n} de ${antes.de}` : '';
  }
  if (clase === 'recupera') return de - n ? `Quedan ${de - n} de ${de}` : 'Fue la última';
  if (clase === 'minuto') return `Minuto ${n} de ${de}`;
  if (escalera) return `Peldaño ${n} de ${de}${vueltas > 1 ? `, escalera ${vuelta} de ${vueltas}` : ''}`;
  if (de > 1) return `${{ serie: 'Serie', rondas: 'Ronda' }[clase] ?? (paso.enCircuito ? 'Ronda' : 'Repetición')} ${n} de ${de}${lado ? `, lado ${lado}` : ''}`;
  return lado ? `Lado ${lado}` : '';
}

/** El último paso en que se trabajó. En el descanso se puede corregir lo que se hizo ahí. */
export function trabajoAnterior(pasos, i) {
  for (let j = i - 1; j >= 0; j--) if (faseDe(pasos[j]) !== 'descanso') return pasos[j];
  return null;
}

export const kilosDe = (ej) => app.datos.cargas[ej]?.kilos ?? EJERCICIOS[ej].carga.inicial;

const vueltas = (metros) => (metros % 400 === 0 ? `${cuantos(metros / 400, 'vuelta', 'vueltas')} a una pista de 400 m.` : '');

function detalle(crono, equipo) {
  const { paso, pasos, i } = crono;
  const sigue = pasos[i + 1];
  const anotado = crono.anotado[i] ?? {};
  const renglon = (texto) => texto && html`<p>${texto}</p>`;
  switch (paso.clase) {
    case 'serie':
      return renglon(EJERCICIOS[paso.ej].pasos[1]);
    case 'minuto':
      return anotado.hecho ? html`<p><b>Descansa lo que queda del minuto.</b></p>` : renglon('Lo que sobre del minuto, descansas.');
    case 'maximo':
      return renglon(`Meta: ${paso.meta}.`);
    case 'rondas':
      return html`<ul class="lista-ronda">${paso.lista.map(({ ej, reps }) => html`<li><b>${reps}</b><span>${plural(ej)}</span></li>`)}</ul>`;
    case 'correr':
      if (paso.meta) return html`${renglon(`Meta: ${mmss(paso.meta)}. No salgas más rápido que ${mmss(paso.ritmo[0])} por kilómetro.`)}`;
      if (paso.metros) return html`${renglon(`A ${ritmo(paso.ritmo)}.`)} ${renglon(vueltas(paso.metros))}`;
      return renglon(paso.ritmo ? `A ${ritmo(paso.ritmo)}.` : paso.ej === 'recta' ? 'Rápido y suelto, sin llegar al esprint.' : 'Debes poder hablar en frases completas.');
    case 'prepara':
      return renglon(paso.texto);
    default:
      return sigue && html`<p>Sigue: <b>${enCorto(sigue)}</b>${sigue.reps ? `, ${repeticiones(sigue.ej, sigue.reps)}` : sigue.segundos ? `, ${duracion(sigue.segundos)}` : ''}${equipo === 'con' && EJERCICIOS[sigue.ej]?.carga ? `, con ${numero(kilosDe(sigue.ej), 1)} kg` : ''}.</p>`;
  }
}

const contador = (que, texto, valor, unidad) => html`
  <div class="contador">
    <span>${texto}</span>
    <button type="button" data-paso="${que} -1" aria-label="Menos">${icono('menos')}</button>
    <b data-valor-de="${que}">${valor ?? '?'}${unidad && html`<small>${unidad}</small>`}</b>
    <button type="button" data-paso="${que} 1" aria-label="Más">${icono('mas')}</button>
  </div>`;

/** Lo que se puede corregir en este paso: peso, rondas o lo que se hizo en la serie anterior. */
function contadores(crono, equipo) {
  const { paso, pasos, i, anotado } = crono;
  if (paso.clase === 'serie' && equipo === 'con' && EJERCICIOS[paso.ej].carga) return contador('kilos', 'Peso', numero(kilosDe(paso.ej), 1), 'kg');
  if (paso.clase === 'rondas' && paso.rondas !== 1)
    return contador('rondas', paso.rondas ? `Rondas de ${paso.rondas}` : 'Rondas completas', anotado[i]?.rondas ?? 0);
  if (paso.clase !== 'descanso') return '';
  const antes = trabajoAnterior(pasos, i);
  if (!antes || !(antes.reps || antes.clase === 'maximo')) return '';
  const n = pasos.indexOf(antes);
  return contador('anterior', antes.reps ? 'Anotaste' : '¿Cuántas hiciste?', anotado[n]?.reps ?? antes.reps);
}

function textoDelBoton({ paso, anotado, i }) {
  if (paso.clase === 'minuto') return anotado[i]?.hecho ? '' : 'Hecho';
  if (paso.clase === 'rondas') {
    const van = anotado[i]?.rondas ?? 0;
    if (paso.rondas === 1) return 'Ronda hecha';
    return paso.rondas && van >= paso.rondas - 1 ? 'Última ronda hecha' : 'Ronda hecha';
  }
  if (paso.clase === 'serie') return paso.reps ? 'Serie hecha' : '';
  if (paso.clase === 'maximo') return paso.segundos ? '' : 'Terminé';
  if (paso.clase === 'correr') return paso.metros ? 'Llegué' : '';
  return paso.aMano ? 'Listo, seguir' : 'Seguir ya';
}

/** Los botones a los lados de la esfera: repeticiones o segundos. */
function costados({ paso }) {
  if (paso.reps) return [['reps -1', icono('menos'), 'Una repetición menos'], ['reps 1', icono('mas'), 'Una repetición más']];
  if (!paso.segundos || paso.clase === 'maximo' || paso.clase === 'rondas') return null;
  const s = faseDe(paso) === 'descanso' ? 15 : paso.segundos >= 300 ? 60 : 5;
  const texto = s === 60 ? '1 min' : s;
  return [[`tiempo -${s}`, `−${texto}`, 'Menos tiempo'], [`tiempo ${s}`, `+${texto}`, 'Más tiempo']];
}

const enCirculo = (angulo, radio) => [100 + Math.sin(angulo * RADIAN) * radio, 100 - Math.cos(angulo * RADIAN) * radio].map(corto).join(' ');

/** La esfera. Con series muestra un tramo por serie; con tiempo, 72 marcas que se van apagando. */
function esfera({ paso }) {
  if (paso.clase === 'serie' && paso.reps) {
    const separa = paso.de > 1 ? 7 : 0.01;
    const tramos = Array.from({ length: paso.de }, (_, i) => {
      const [a, b] = [(i * 360) / paso.de + separa / 2, ((i + 1) * 360) / paso.de - separa / 2];
      const estado = i < paso.n - 1 ? 'hecho' : i === paso.n - 1 ? 'actual' : '';
      return `<path class="tramo ${estado}" d="M${enCirculo(a, 90)}A90 90 0 ${b - a > 180 ? 1 : 0} 1 ${enCirculo(b, 90)}"/>`;
    });
    return crudo(`<svg viewBox="-2 -6 204 208" aria-hidden="true">${tramos.join('')}</svg>`);
  }
  const marcas = Array.from({ length: 72 }, (_, i) => {
    const [desde, ancho] = i % 6 === 0 ? [80, 3.4] : [i % 2 ? 88 : 85, 2.2];
    return `<path class="marca encendida" d="M${enCirculo(i * 5, desde)}L${enCirculo(i * 5, 96)}" stroke-width="${ancho}"/>`;
  });
  return crudo(`<svg viewBox="-2 -6 204 208" aria-hidden="true">${marcas.join('')}<path class="aguja" d="M100 0 93.5 13.5h13Z"/></svg>`);
}

/** Avance de la sesión: un tramo por bloque, del largo de lo que dura. */
function regla({ pasos, i }) {
  const bloques = [];
  pasos.forEach((p, n) => {
    const b = (bloques[p.bloque] ??= { dura: 0, hecho: 0 });
    b.dura += p.estimado;
    if (n < i) b.hecho += p.estimado;
  });
  return html`<div class="regla" aria-hidden="true">
    ${bloques.filter(Boolean).map((b) => html`<i style="flex:${Math.max(20, b.dura)};--parte:${b.hecho / b.dura}"></i>`)}
  </div>`;
}

export function cronometro({ crono, sesion, equipo }) {
  const { paso, pasos, i, pausado, anotado } = crono;
  const { voz, pitidos } = app.datos.ajustes;
  const fase = faseDe(paso);
  // En el descanso se ve el ejercicio que viene.
  const muestra = fase === 'descanso' ? (pasos[i + 1]?.ej ?? 'trote') : paso.ej;
  const lados = costados(crono);
  const lado = (n) => lados && html`<button type="button" class="lado" data-paso="${lados[n][0]}" aria-label="${lados[n][2]}">${lados[n][1]}</button>`;
  const principal = textoDelBoton(crono);
  const contando = paso.clase === 'maximo';
  return html`
    <section class="cronometro fase-${fase} paso-${paso.clase} ${pausado ? 'en-pausa' : ''}" aria-label="Cronómetro">
      <header>
        ${botonIcono('salirDelCronometro', '', 'cerrar', 'Salir')}
        <p>${sesion.titulo}</p>
        ${botonIcono('cambiarSonido', '', voz ? 'voz' : pitidos ? 'pitidos' : 'mudo', 'Cambiar el sonido')}
      </header>
      ${regla(crono)}
      <div class="escena">
        <div class="titulo"><h2>${mayuscula(tituloDe(paso))}</h2><p>${subtitulo(paso, pasos)}</p></div>
        ${
          contando
            ? html`<button type="button" class="contar" data-paso="contar 1"><b data-valor-de="contar">${anotado[i]?.reps ?? 0}</b><small>${paso.ej === 'flexion' && matchMedia('(pointer: coarse)').matches ? 'Pon el teléfono bajo tu cara y toca con la nariz en cada repetición.' : 'Toca aquí en cada repetición.'}</small></button>`
            : html`<div class="dibujo">${figura(muestra, { viva: true })}</div>`
        }
        <div class="esfera-y-lados">
          ${lado(0)}
          <div class="esfera">${esfera(crono)}<div><b class="numero"></b><small class="unidad"></small></div></div>
          ${lado(1)}
        </div>
        <div class="detalle">${detalle(crono, equipo)}</div>
        ${contadores(crono, equipo)}
        ${principal && boton('hecho', '', principal, 'boton grande')}
      </div>
      <footer>
        <div>
          ${botonIcono('pasoAnterior', '', 'anterior', 'Paso anterior')}
          <button type="button" class="pausa" data-accion="pausar">${icono(pausado ? 'seguir' : 'pausa')}${pausado ? 'Seguir' : 'Pausa'}</button>
          ${botonIcono('saltarPaso', '', 'siguiente', 'Siguiente paso')}
        </div>
        <p class="total"></p>
      </footer>
    </section>`;
}

/** Lo que cambia a cada instante: el número grande, las marcas de la esfera y el tiempo total. */
export function actualizar(raiz, crono, ahora) {
  const { paso, pasos, i, pausado } = crono;
  const numeroGrande = raiz.querySelector('.numero');
  if (!numeroGrande || !paso) return;
  const queda = crono.queda(ahora);
  const va = crono.va(ahora);
  const anotado = crono.anotado[i] ?? {};
  const segundos = Math.max(0, Math.ceil(queda ?? 0));

  let texto;
  let unidad = '';
  let parte = null;
  if (paso.clase === 'serie' && paso.reps) {
    const reps = anotado.reps ?? paso.reps;
    [texto, unidad] = [reps, `${repeticiones(paso.ej, reps).replace(/^\d+ /, '')}, ${mmss(va)}`];
  } else if (paso.clase === 'minuto' && !anotado.hecho) {
    [texto, unidad, parte] = [anotado.reps ?? paso.reps, `quedan ${segundos} s`, queda / crono.dura];
  } else if (queda !== null) {
    const enMinutos = segundos >= 60;
    [texto, unidad, parte] = [enMinutos ? mmss(segundos) : segundos, enMinutos ? '' : 'segundos', Math.max(0, queda / crono.dura)];
  } else {
    const meta = paso.meta && paso.clase === 'correr' ? paso.meta : paso.metros && (paso.metros / 1000) * paso.ritmo[1];
    texto = mmss(va);
    if (meta) [unidad, parte] = [`meta ${paso.meta ? mmss(meta) : tiempoEn(paso.metros, paso.ritmo)}`, Math.max(0, 1 - va / meta)];
  }

  if (numeroGrande.textContent !== String(texto)) {
    numeroGrande.textContent = texto;
    numeroGrande.dataset.largo = String(texto).length;
  }
  const letraChica = raiz.querySelector('.unidad');
  if (letraChica.textContent !== unidad) letraChica.textContent = unidad;
  if (parte !== null) {
    const encendidas = Math.round(parte * 72);
    raiz.querySelectorAll('.marca').forEach((m, n) => m.classList.toggle('encendida', n >= 72 - encendidas));
    raiz.querySelector('.aguja')?.setAttribute('transform', `rotate(${corto((1 - parte) * 360)} 100 100)`);
  }
  const faltan = Math.max(1, Math.round((segundosDe(pasos) - paso.inicio - Math.min(va, paso.estimado)) / 60));
  const total = raiz.querySelector('.total');
  const lectura = pausado ? `En pausa. Llevas ${mmss(crono.total(ahora))}.` : `Llevas ${mmss(crono.total(ahora))}. Faltan unos ${faltan} min.`;
  if (total.textContent !== lectura) total.textContent = lectura;
}

/* ---------- lo que se oye ---------- */

/** Lo que dice la voz al empezar un paso. */
export function anuncio(crono) {
  const { paso, pasos, i } = crono;
  const sigue = pasos[i + 1];
  const nombre = tituloDe(paso);
  switch (paso.clase) {
    case 'descanso':
      return `Descansa ${duracionHablada(paso.segundos)}. ${sigue ? `Sigue ${enCorto(sigue)}.` : ''}`;
    case 'recupera':
      return `${nombre} ${duracionHablada(paso.segundos)}.`;
    case 'serie':
      if (paso.lado === 'derecho') return 'Cambia de lado.';
      return `${nombre}. ${paso.reps ? repeticiones(paso.ej, paso.reps) : duracionHablada(paso.segundos)}.`;
    case 'minuto':
      return `${paso.reps} ${plural(paso.ej)}.`;
    case 'maximo':
      return `${nombre} al máximo${paso.segundos ? `, ${duracionHablada(paso.segundos)}` : ''}. ¡Ya!`;
    case 'rondas':
      return `${paso.segundos ? `${duracionHablada(paso.segundos)}. ` : ''}${paso.lista.map(({ ej, reps }) => `${reps} ${plural(ej)}`).join(', ')}.`;
    case 'correr':
      return paso.metros ? `Corre ${paso.metros < 1000 ? `${paso.metros} metros` : cuantos(paso.metros / 1000, 'kilómetro', 'kilómetros')}.` : `${nombre}, ${duracionHablada(paso.segundos)}.`;
    default:
      return paso.segundos ? `${nombre}, ${duracionHablada(paso.segundos)}.` : paso.texto;
  }
}

/** Título y texto del aviso fijo en la barra del teléfono. */
export function paraElAviso(crono) {
  const { paso, pasos, i } = crono;
  const sigue = pasos[i + 1];
  const titulo = `${mayuscula(tituloDe(paso))}${paso.de > 1 ? `, ${paso.n} de ${paso.de}` : ''}`;
  if (faseDe(paso) === 'descanso') return [titulo, sigue ? `Sigue: ${enCorto(sigue)}` : ''];
  return [titulo, paso.reps ? repeticiones(paso.ej, paso.reps) : paso.meta && paso.clase === 'correr' ? `Meta: ${verMarca('carrera', paso.meta)}` : ''];
}
