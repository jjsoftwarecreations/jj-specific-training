// Conduce un entrenamiento: une el cronómetro con la pantalla, la voz y lo que se guarda.
import { app, guardar, hoy, plan } from './estado.js';
import { Cronometro } from './nucleo/cronometro.js';
import { EJERCICIOS } from './nucleo/ejercicios.js';
import { faseDe, pasosDe, resumirAnotado, versionCorta } from './nucleo/pasos.js';
import {
  callar,
  hablar,
  mantenerEncendida,
  mostrarEntreno,
  quitarEntreno,
  sonar,
  vibrar,
} from './nucleo/telefono.js';
import { cuantos, limitar, sumar } from './nucleo/util.js';
import { bloquesDe, bloquesElegidos, equipoDe, tieneCorta } from './pantallas/piezas.js';
import { actualizar, anuncio, kilosDe, paraElAviso, trabajoAnterior } from './pantallas/cronometro.js';

/** El entrenamiento abierto, o null: { crono, sesion, equipo, corta }. */
export let abierto = null;

let repintar = () => {};
export const alRepintar = (hacer) => (repintar = hacer);

const raiz = () => document.getElementById('app');
let guardado = 0;
let latido;

/* ---------- abrir y cerrar ---------- */

function abrir(entrenamiento) {
  abierto = entrenamiento;
  mantenerEncendida(true);
  clearInterval(latido);
  latido = setInterval(tic, 200);
  salvar();
}

export function empezar(fecha) {
  const sesion = plan().porFecha.get(fecha);
  const corta = app.opcion.corta && tieneCorta(sesion);
  const crono = new Cronometro(pasosDe(bloquesElegidos(sesion)));
  crono.empezar(Date.now());
  abrir({ crono, sesion, equipo: equipoDe(), corta });
  anunciar('Empezamos. ');
}

/** Sigue donde quedó, aunque la app se haya cerrado. El tiempo que estuvo cerrada no cuenta. */
export function retomar() {
  const { fecha, equipo, corta, reloj, cuando } = app.datos.enCurso;
  const sesion = plan().porFecha.get(fecha);
  const bloques = bloquesDe(sesion, equipo);
  const crono = new Cronometro(pasosDe(corta ? versionCorta(bloques) : bloques), reloj);
  crono.pausado ||= cuando;
  crono.seguir(Date.now());
  abrir({ crono, sesion, equipo, corta });
}

export function cerrar() {
  clearInterval(latido);
  abierto = null;
  mantenerEncendida(false);
  quitarEntreno();
  callar();
}

/** Deja escrito dónde va, por si el teléfono cierra la app. */
export function salvar() {
  const { crono, sesion, equipo, corta } = abierto;
  guardado = Date.now();
  app.datos.enCurso = { fecha: sesion.fecha, equipo, corta, reloj: crono.dato(), cuando: guardado };
  guardar();
}

export function descartar() {
  app.datos.enCurso = null;
  cerrar();
  guardar();
}

/** Cierra el entrenamiento y deja lo medido listo para registrar. Queda guardado aunque la app se cierre aquí. */
export function terminar(completo) {
  const { crono, sesion, equipo, corta } = abierto;
  const ahora = Date.now();
  crono.seguir(ahora);
  crono.termino ||= ahora;
  const { reps, marcas, rondas, km } = resumirAnotado(crono.pasos, crono.anotado);
  const deTrabajo = crono.pasos.filter((p) => faseDe(p) === 'trabajo');
  const hechos = sumar(deTrabajo, (p) => (crono.anotado[crono.pasos.indexOf(p)]?.hecho ? 1 : 0));
  const minutos = Math.max(1, Math.round(crono.total(ahora) / 60));
  if (completo) {
    senal('termina');
    decir(`Terminaste. ${cuantos(minutos, 'minuto', 'minutos')}. Buen trabajo.`);
  }
  const callarDespues = completo;
  app.datos.enCurso = null;
  app.datos.porRegistrar = {
    fecha: sesion.fecha,
    estado: hechos < deTrabajo.length * 0.6 ? 'medias' : corta ? 'corta' : 'hecha',
    minutos,
    reps,
    marcas,
    equipo,
    ...(rondas && { rondas }),
    ...(km && { km }),
  };
  clearInterval(latido);
  abierto = null;
  mantenerEncendida(false);
  quitarEntreno();
  if (!callarDespues) callar();
  guardar();
  app.pila = [{ pagina: 'registrar', valor: { fecha: sesion.fecha } }];
  return sesion.fecha;
}

/* ---------- el tiempo ---------- */

export function tic() {
  if (!abierto) return;
  const { crono } = abierto;
  const ahora = Date.now();
  let cambio = false;
  for (const evento of crono.avanzar(ahora)) {
    if (evento.que === 'cuenta') senal('cuenta');
    else if (evento.que === 'diez') decir('Diez segundos.');
    else cambio = true;
  }
  if (crono.termino) {
    terminar(true);
    repintar();
  } else if (cambio) pasarA();
  else {
    actualizar(raiz(), crono, ahora);
    if (ahora - guardado > 5000) salvar();
  }
}

/** Después de cambiar de paso: dibuja, avisa y guarda. */
function pasarA() {
  if (abierto.crono.termino) terminar(true);
  else {
    anunciar();
    salvar();
  }
  repintar();
}

/* ---------- lo que hace la persona ---------- */

export function hecho() {
  const { crono, equipo } = abierto;
  const { paso, i } = crono;
  const anotado = crono.anotado[i] ?? {};
  crono.seguir(Date.now());
  if (paso.clase === 'minuto') {
    crono.anotar({ hecho: true, reps: anotado.reps ?? paso.reps });
    senal('toque');
    return;
  }
  if (paso.clase === 'rondas' && paso.rondas !== 1) {
    const van = (anotado.rondas ?? 0) + 1;
    crono.anotar({ rondas: van });
    if (paso.rondas === null || van < paso.rondas) {
      senal('toque');
      decir(paso.rondas ? `Ronda ${van + 1}` : `Van ${van}`);
      salvar();
      return;
    }
  }
  if (paso.clase === 'serie' && equipo === 'con' && EJERCICIOS[paso.ej].carga)
    app.datos.cargas[paso.ej] = { kilos: kilosDe(paso.ej), fecha: hoy() };
  crono.hecho(Date.now());
  pasarA();
}

export function saltar() {
  abierto.crono.saltar(Date.now());
  pasarA();
}

export function anterior() {
  abierto.crono.volver(Date.now());
  pasarA();
}

export function pausar() {
  const { crono } = abierto;
  if (crono.pausado) crono.seguir(Date.now());
  else crono.pausar(Date.now());
  callar();
  avisarEnBarra();
  salvar();
}

/** Los botones de más y menos: segundos, repeticiones, peso, rondas o lo hecho en la serie anterior. */
export function mover(que, cambio) {
  if (!abierto) return;
  const { crono } = abierto;
  const { paso, i, pasos } = crono;
  const anotado = crono.anotado[i] ?? {};
  let valor;
  if (que === 'tiempo') {
    crono.ajustar(cambio);
    avisarEnBarra();
  } else if (que === 'reps') crono.anotar({ reps: (valor = Math.max(0, (anotado.reps ?? paso.reps) + cambio)) });
  else if (que === 'contar') {
    crono.anotar({ reps: (valor = (anotado.reps ?? 0) + 1) });
    if (app.datos.ajustes.vibracion) vibrar('toque');
  } else if (que === 'rondas') crono.anotar({ rondas: (valor = Math.max(0, (anotado.rondas ?? 0) + cambio)) });
  else if (que === 'kilos') {
    const { paso: salto } = EJERCICIOS[paso.ej].carga;
    valor = limitar(kilosDe(paso.ej) + cambio * salto, 0, 300);
    app.datos.cargas[paso.ej] = { kilos: valor, fecha: hoy() };
  } else if (que === 'anterior') {
    const antes = trabajoAnterior(pasos, i);
    const n = pasos.indexOf(antes);
    const hechas = crono.anotado[n]?.reps ?? antes.reps;
    // Si no se había anotado nada, el primer toque propone la meta.
    valor = hechas === undefined ? antes.meta : Math.max(0, hechas + cambio);
    crono.anotar({ reps: valor }, n);
  }
  const lugar = raiz().querySelector(`[data-valor-de="${que}"]`);
  if (lugar) lugar.firstChild.textContent = String(valor).replace('.', ',');
  actualizar(raiz(), crono, Date.now());
  salvar();
}

/* ---------- lo que se oye ---------- */

function senal(cual) {
  const { pitidos, vibracion } = app.datos.ajustes;
  if (pitidos) sonar(cual);
  if (vibracion) vibrar(cual);
}

const decir = (texto) => app.datos.ajustes.voz && hablar(texto);

function anunciar(antes = '') {
  senal(faseDe(abierto.crono.paso) === 'descanso' ? 'descansa' : 'empieza');
  decir(antes + anuncio(abierto.crono));
  avisarEnBarra();
}

function avisarEnBarra() {
  const { crono } = abierto;
  const ahora = Date.now();
  const queda = crono.queda(ahora);
  const termina = queda === null || crono.pausado ? 0 : ahora + queda * 1000;
  mostrarEntreno(...paraElAviso(crono), termina, Boolean(crono.pausado));
}
