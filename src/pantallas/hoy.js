import { CONSEJO, alCerrar, compararMarcas, mensajeDeHoy } from '../nucleo/consejos.js';
import { EJERCICIOS } from '../nucleo/ejercicios.js';
import { figura } from '../nucleo/figura.js';
import { ESTADOS, MOTIVOS, resumenSemana, semanaDe, vale } from '../nucleo/registro.js';
import { esAndroid, puedeAvisar } from '../nucleo/telefono.js';
import { cuantos, diaCorto, diasEntre, fechaLarga, html, mayuscula, numero, numeroDeDia, sumarDias } from '../nucleo/util.js';
import { app, situacion } from '../estado.js';
import { icono, sello } from './iconos.js';
import {
  boton,
  botonIcono,
  bloquesElegidos,
  elegirVersion,
  enResumen,
  encabezado,
  filaDeSesion,
  listaDeBloques,
  protagonista,
} from './piezas.js';

/** La portada de una sesión: el ejercicio principal en movimiento y lo esencial. */
const portada = (sesion, plan) => html`
  <section class="portada">
    <div class="dibujo">${figura(protagonista(sesion), { viva: true })}</div>
    <div class="titular">
      <p>Semana ${sesion.semana} de ${plan.total}, ${sesion.fase.toLowerCase()}</p>
      <h1>${sesion.titulo}</h1>
      <p class="resumen">${enResumen(sesion)}</p>
    </div>
  </section>`;

const cuerpo = (sesion) => html`
  ${elegirVersion(sesion)} ${listaDeBloques(bloquesElegidos(sesion))}
  <h2>Por qué toca esto</h2>
  <p>${sesion.porque}</p>
  <h2>${CONSEJO[sesion.tipo][0]}</h2>
  <p>${CONSEJO[sesion.tipo][1]}</p>`;

/** Lo que quedó anotado de una sesión. */
export function resultado(fecha) {
  const r = app.datos.registros[fecha];
  const partes = [
    r.minutos && `${r.minutos} min`,
    r.km && `${numero(r.km, 1)} km`,
    r.esfuerzo && `esfuerzo ${r.esfuerzo} de 10`,
    r.rondas && cuantos(r.rondas, 'ronda', 'rondas'),
    r.motivo && MOTIVOS[r.motivo].toLowerCase(),
  ].filter(Boolean);
  return html`
    <div class="resultado ${r.estado}">
      ${sello({ fecha }, app.datos.registros, fecha)}
      <div>
        <b>${{ corta: 'Hecha, versión corta', no: 'No la hiciste' }[r.estado] ?? ESTADOS[r.estado]}</b>
        ${partes.length > 0 && html`<p>${mayuscula(partes.join(', '))}.</p>`} ${r.nota && html`<p><em>${r.nota}</em></p>`}
      </div>
      ${botonIcono('registrar', fecha, 'editar', 'Editar el registro')}
    </div>`;
}

/** Repeticiones y marcas que salieron de una sesión. */
export function loHecho(fecha) {
  const { plan, estado } = situacion();
  const { reps = {} } = estado.registros[fecha];
  const hechas = Object.entries(reps).filter(([, n]) => n);
  const marcas = compararMarcas({ plan, estado, fecha });
  return html`
    ${marcas.length > 0 && html`<ul class="notas">${marcas.map((m) => html`<li>${m}</li>`)}</ul>`}
    ${
      hechas.length > 0 &&
      html`<h2>Lo que hiciste</h2>
        <ul class="hecho">
          ${hechas.map(([id, n]) => html`<li><b>${numero(n)}</b> ${EJERCICIOS[id].corto ?? EJERCICIOS[id].nombre}</li>`)}
        </ul>`
    }`;
}

/** La próxima sesión, con su día. */
export const siguiente = (sesion, hoy) => {
  const en = diasEntre(hoy, sesion.fecha);
  return html`<h2>${en === 1 ? 'Mañana' : mayuscula(fechaLarga(sesion.fecha))}</h2><ul class="dias">${filaDeSesion(sesion)}</ul>`;
};

function semana(numeroSemana) {
  const { plan, registros, hoy } = situacion();
  const actual = plan.semanas[numeroSemana - 1];
  const { hechas, planeadas } = resumenSemana(actual, registros);
  return html`
    <section class="tu-semana">
      <h2>Tu semana <small>${hechas} de ${planeadas} sesiones</small></h2>
      <div class="semana">
        ${[0, 1, 2, 3, 4, 5, 6].map((i) => {
          const fecha = sumarDias(actual.lunes, i);
          const sesion = plan.porFecha.get(fecha);
          return html`<button type="button" class="${fecha === hoy ? 'hoy' : ''}" data-accion="verSesion" data-valor="${fecha}" ${sesion ? '' : 'disabled'}>
            <small>${mayuscula(diaCorto(fecha))}</small>${sello(sesion, registros, hoy)}<span>${numeroDeDia(fecha)}</span>
          </button>`;
        })}
      </div>
    </section>`;
}

function habitos() {
  const { hoy, estado } = situacion();
  const { lista, dias } = estado.habitos;
  const hechos = dias[hoy] ?? [];
  if (!lista.length) return '';
  return html`
    <section>
      <h2>Hábitos de hoy <small>${lista.filter((h) => hechos.includes(h.id)).length} de ${lista.length}</small></h2>
      <ul class="habitos">
        ${lista.map(
          ({ id, texto }) =>
            html`<li><button type="button" role="checkbox" aria-checked="${hechos.includes(id)}" data-accion="habito" data-valor="${id}"><i>${icono('listo')}</i>${texto}</button></li>`,
        )}
      </ul>
    </section>`;
}

function sinRegistrar() {
  const { plan, registros, hoy } = situacion();
  const pendientes = plan.sesiones.filter((s) => s.fecha < hoy && diasEntre(s.fecha, hoy) < 10 && !registros[s.fecha]).reverse();
  if (!pendientes.length) return '';
  return html`
    <section>
      <h2>Sin registrar</h2>
      <ul class="pendientes">
        ${pendientes.map(
          (s) => html`<li>
            <span><b>${s.titulo}</b><small>${mayuscula(fechaLarga(s.fecha))}</small></span>
            ${boton('registrar', `${s.fecha} hecha`, 'La hice', 'boton chico')} ${boton('registrar', `${s.fecha} no`, 'No', 'boton chico')}
          </li>`,
        )}
      </ul>
    </section>`;
}

function avisosPendientes() {
  const { datos } = app;
  const { enCurso, porRegistrar } = datos;
  const { plan } = situacion();
  return html`
    ${
      enCurso &&
      html`<button type="button" class="destacado" data-accion="retomar">
        ${icono('seguir')}<span><b>Tienes un entrenamiento en pausa</b><small>${plan.porFecha.get(enCurso.fecha)?.titulo ?? 'Toca para continuar'}</small></span>
      </button>`
    }
    ${
      porRegistrar &&
      html`<button type="button" class="destacado" data-accion="registrar" data-valor="${porRegistrar.fecha}">
        ${icono('editar')}<span><b>Falta guardar tu último entrenamiento</b><small>${cuantos(porRegistrar.minutos, 'minuto', 'minutos')}. Toca para revisarlo.</small></span>
      </button>`
    }
    ${
      esAndroid && !datos.ajustes.yaPregunto && puedeAvisar() === false &&
      html`<div class="destacado">
        <span><b>¿Te aviso?</b><small>A las 20:00 si falta registrar la sesión, y el domingo con tu resumen.</small></span>
        ${boton('noAvisar', '', 'Ahora no', 'boton chico')} ${boton('avisar', '', 'Sí', 'boton chico lleno')}
      </div>`
    }`;
}

export function hoy() {
  const { plan, registros, hoy: fecha, estado } = situacion();
  const sesion = plan.porFecha.get(fecha);
  const proxima = plan.sesiones.find((s) => s.fecha > fecha);
  const registrada = sesion && registros[fecha];
  const termino = fecha > plan.meta.prueba;

  const dia = termino
    ? html`<section class="portada simple">
          <div class="titular"><h1>Terminaste el plan</h1><p class="resumen">${cuantos(Object.values(registros).filter(vale).length, 'sesión hecha', 'sesiones hechas')}</p></div>
        </section>
        <p class="mensaje">Lo que sigue es otra meta. Tus registros y tus marcas se quedan.</p>
        ${boton('abrirMeta', '', 'Poner una meta nueva', 'boton lleno ancho')}`
    : registrada
      ? html`${portada(sesion, plan)} ${resultado(fecha)}
          <p class="mensaje">${alCerrar({ plan, registros, hoy: fecha, fecha })}</p>
          ${loHecho(fecha)} ${proxima && siguiente(proxima, fecha)}`
      : sesion
        ? html`${portada(sesion, plan)}
            <p class="mensaje">${mensajeDeHoy({ plan, registros, hoy: fecha })}</p>
            ${cuerpo(sesion)}`
        : html`<section class="portada simple">
              <div class="titular"><p>Semana ${semanaDe(plan, fecha)} de ${plan.total}</p><h1>Hoy descansas</h1></div>
            </section>
            <p class="mensaje">${mensajeDeHoy({ plan, registros, hoy: fecha })}</p>
            ${proxima && siguiente(proxima, fecha)}`;

  return html`
    <header class="arriba"><p>${mayuscula(fechaLarga(fecha))}</p>${botonIcono('abrir', 'ajustes', 'ajustes', 'Ajustes')}</header>
    ${avisosPendientes()}
    <div class="dos-columnas">
      <div>${dia}</div>
      <aside>${sinRegistrar()} ${!termino && semana(semanaDe(plan, fecha))} ${habitos()}</aside>
    </div>
    ${
      sesion && !registrada && !estado.enCurso && !termino &&
      html`<div class="pie tres">
        ${boton('empezar', fecha, 'Empezar', 'boton lleno grande')} ${boton('registrar', `${fecha} ${app.opcion.corta ? 'corta' : 'hecha'}`, 'Ya la hice')}
        ${boton('registrar', `${fecha} no`, 'No pude')}
      </div>`
    }`;
}

/** La página de cualquier otra sesión del plan. */
export function sesion(fecha) {
  const { plan, registros, hoy: actual } = situacion();
  const s = plan.porFecha.get(fecha);
  const registro = registros[fecha];
  return html`
    ${encabezado(s.titulo, `${mayuscula(fechaLarga(fecha))}. Semana ${s.semana}, ${s.fase.toLowerCase()}.`)}
    <section class="portada">
      <div class="dibujo">${figura(protagonista(s), { viva: true })}</div>
      <div class="titular"><p>${s.tipo}</p><p class="resumen">${enResumen(s)}</p></div>
    </section>
    ${registro && html`${resultado(fecha)} ${loHecho(fecha)}`} ${cuerpo(s)}
    <div class="pie dos">
      ${boton('empezar', fecha, registro ? 'Repetir con cronómetro' : fecha > actual ? 'Adelantarla hoy' : 'Empezar', 'boton lleno grande')}
      ${boton('registrar', fecha, registro ? 'Editar registro' : 'Registrar')}
    </div>`;
}
