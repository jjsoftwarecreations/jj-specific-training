// Dibuja la pantalla que toca y escucha toques, teclas y campos.
import './compatible.js';
import { ACCIONES, CAMBIOS, FORMULARIOS, alGuardar, atras, avisar, cerrarPregunta, recibirCopia } from './acciones.js';
import * as entrenar from './entrenar.js';
import { app, hoy, plan } from './estado.js';
import { animar } from './nucleo/figura.js';
import { faseDe } from './nucleo/pasos.js';
import { esAndroid, esNoche, pintarBarra } from './nucleo/telefono.js';
import { html } from './nucleo/util.js';
import { ajustes } from './pantallas/ajustes.js';
import { actualizar, cronometro } from './pantallas/cronometro.js';
import { olvidarGraficos, teclaEnGrafico, tocarGrafico } from './pantallas/graficos.js';
import { hoy as pantallaDeHoy, sesion } from './pantallas/hoy.js';
import { icono } from './pantallas/iconos.js';
import { anotarMarca, marcas } from './pantallas/marcas.js';
import { meta } from './pantallas/meta.js';
import { plan as pantallaDelPlan } from './pantallas/plan.js';
import { progreso } from './pantallas/progreso.js';
import { cierre, registrar } from './pantallas/registrar.js';
import { ejercicio, tecnica } from './pantallas/tecnica.js';

const PESTANAS = {
  hoy: ['Hoy', pantallaDeHoy],
  plan: ['Plan', pantallaDelPlan],
  tecnica: ['Técnica', tecnica],
  marcas: ['Marcas', marcas],
  progreso: ['Progreso', progreso],
};
const PAGINAS = { sesion, ejercicio, registrar, cierre, anotarMarca, ajustes, meta };

const raiz = document.getElementById('app');

const navegacion = () => html`
  <nav class="navegacion" aria-label="Secciones">
    <b class="marca-app">JJ Specific<br>Training</b>
    ${Object.entries(PESTANAS).map(
      ([id, [nombre]]) =>
        html`<button type="button" data-accion="pestana" data-valor="${id}" ${app.pestana === id ? 'aria-current=page' : ''}>${icono(id)}<span>${nombre}</span></button>`,
    )}
  </nav>`;

const cintaDelEjemplo = () => html`
  <p class="cinta">Ejemplo con datos inventados. <button type="button" class="enlace" data-accion="abrir" data-valor="meta">Poner mi meta</button></p>`;

function tema() {
  const { tema: elegido } = app.datos.ajustes;
  const oscuro = elegido === 'oscuro' || (elegido === 'auto' && esNoche());
  document.documentElement.dataset.tema = oscuro ? 'oscuro' : 'claro';
  const color = getComputedStyle(document.documentElement);
  const fase = entrenar.abierto?.crono.paso && faseDe(entrenar.abierto.crono.paso);
  pintarBarra((color.getPropertyValue(fase ? `--fase-${fase}` : '--papel').trim() || '#ffffff'), !oscuro && fase !== 'trabajo');
}

/** Cómo volver a encontrar un control después de redibujar, para no perder el foco del teclado. */
function rastro(control) {
  if (!control || !raiz.contains(control)) return null;
  const { accion, valor } = control.dataset;
  return accion ? `[data-accion="${accion}"][data-valor="${CSS.escape(valor)}"]` : null;
}

const lugar = () => (entrenar.abierto ? 'cronómetro' : `${app.pestana} ${app.pila.map((p) => `${p.pagina} ${JSON.stringify(p.valor)}`)}`);
let antes;

function dibujar() {
  const foco = rastro(document.activeElement);
  olvidarGraficos();
  const abierta = app.pila.at(-1);
  if (entrenar.abierto) raiz.innerHTML = String(cronometro(entrenar.abierto));
  else if (!plan() || abierta?.pagina === 'meta') raiz.innerHTML = String(html`<main class="pagina-meta">${meta()}</main>`);
  else {
    const contenido = abierta ? PAGINAS[abierta.pagina](abierta.valor) : PESTANAS[app.pestana][1]();
    raiz.innerHTML = String(html`
      ${app.datos.esDemo && !esAndroid && cintaDelEjemplo()} ${navegacion()}
      <main class="pagina-${abierta ? abierta.pagina : app.pestana}">${contenido}</main>`);
  }
  document.body.classList.toggle('con-pie', Boolean(raiz.querySelector('.pie')));
  tema();
  if (entrenar.abierto) actualizar(raiz, entrenar.abierto.crono, Date.now());
  if (foco) raiz.querySelector(foco)?.focus({ preventScroll: true });
  if (antes !== lugar()) scrollTo(0, app.volverA ?? 0);
  app.volverA = undefined;
  antes = lugar();
  animar();
}
entrenar.alRepintar(dibujar);

async function hacer(boton) {
  const { accion, valor } = boton.dataset;
  if (boton.closest('dialog')) cerrarPregunta();
  try {
    if ((await ACCIONES[accion](valor, boton)) !== false) dibujar();
  } catch (error) {
    // Cancelar el menú de compartir también llega aquí.
    if (error.name !== 'AbortError') avisar('Este equipo no lo permitió.');
  }
}

document.addEventListener('click', (e) => {
  const boton = e.target.closest('[data-accion]');
  if (boton && !boton.disabled) hacer(boton);
});

document.addEventListener('submit', (e) => {
  e.preventDefault();
  FORMULARIOS[e.target.dataset.formulario](e.target);
  dibujar();
  raiz.querySelector('.error')?.scrollIntoView({ block: 'center' });
});

document.addEventListener('input', ({ target }) => CAMBIOS[target.dataset.cambio]?.(target));

/* ---------- los botones de más y menos responden al apoyar el dedo y repiten si se deja puesto ---------- */

let repite;
const soltar = () => clearTimeout(repite);

document.addEventListener('pointerdown', (e) => {
  tocarGrafico(e);
  const boton = e.target.closest('[data-paso]');
  if (!boton) return;
  const [que, cambio] = boton.dataset.paso.split(' ');
  const mover = () => entrenar.mover(que, Number(cambio));
  mover();
  soltar();
  if (que === 'contar') return;
  repite = setTimeout(function otra() {
    if (!boton.isConnected) return;
    mover();
    repite = setTimeout(otra, 90);
  }, 420);
});
for (const evento of ['pointerup', 'pointercancel', 'blur']) addEventListener(evento, soltar);
document.addEventListener('pointermove', (e) => (e.pointerType === 'mouse' || e.pressure > 0) && tocarGrafico(e));

document.addEventListener('keydown', (e) => {
  if (teclaEnGrafico(e.key)) return e.preventDefault();
  const boton = document.activeElement?.closest?.('[data-paso]');
  if (boton && (e.key === 'Enter' || e.key === ' ')) {
    const [que, cambio] = boton.dataset.paso.split(' ');
    entrenar.mover(que, Number(cambio));
    return e.preventDefault();
  }
  if (e.key === 'Escape' && !e.defaultPrevented && !document.getElementById('dialogo').open && (app.pila.length || entrenar.abierto)) {
    atras();
    dibujar();
  }
  // Con el cronómetro abierto, la barra espaciadora hace lo mismo que el botón grande.
  if (entrenar.abierto && e.key === ' ' && !e.target.closest('button')) {
    e.preventDefault();
    const grande = raiz.querySelector('[data-accion="hecho"]') ?? raiz.querySelector('[data-accion="pausar"]');
    if (grande) hacer(grande);
  }
});

/* ---------- lo que llama Android ---------- */

let dia = hoy();
/** Al volver a la app: si cambió el día, la pantalla de hoy es otra. */
function alVolver() {
  if (entrenar.abierto) return entrenar.tic();
  if (dia !== hoy()) {
    dia = hoy();
    app.opcion.corta = false;
    alGuardar();
  }
  // Con un formulario a medio llenar no se redibuja, para no borrar lo escrito.
  if (raiz.querySelector('form')) tema();
  else dibujar();
}

Object.assign(window, {
  atras: () => {
    const quedo = atras();
    if (quedo) dibujar();
    return quedo;
  },
  alVolver,
  alTic: entrenar.tic,
  alTema: tema,
  alImportar: recibirCopia,
  alExportar: (listo) => avisar(listo ? 'Copia guardada.' : 'No se guardó la copia.'),
  /** Los botones del aviso fijo mientras se entrena. */
  desdeElAviso(cual) {
    if (!entrenar.abierto) return;
    const { paso } = entrenar.abierto.crono;
    if (cual === 'pausa') entrenar.pausar();
    else if (paso.aMano) entrenar.hecho();
    else entrenar.saltar();
    dibujar();
  },
});

matchMedia('(prefers-color-scheme: dark)').addEventListener('change', tema);
document.addEventListener('visibilitychange', () => !document.hidden && (animar(), !esAndroid && alVolver()));
setInterval(() => dia !== hoy() && alVolver(), 30000);

dibujar();
alGuardar();

if (!esAndroid && location.protocol.startsWith('http')) navigator.serviceWorker?.register('sw.js');
