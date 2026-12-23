import ESTUDIOS from '../datos/estudios.json';
import { EJERCICIOS, GRUPOS } from '../nucleo/ejercicios.js';
import { figura } from '../nucleo/figura.js';
import { fechaCorta, html, numero, sinTildes } from '../nucleo/util.js';
import { app, situacion } from '../estado.js';
import { icono } from './iconos.js';
import { bloquesDe, boton, encabezado, filaDeSesion } from './piezas.js';

const tarjeta = ({ id, nombre, trabaja }) => html`
  <li>
    <button type="button" class="ejercicio" data-accion="verEjercicio" data-valor="${id}">
      <span class="mini">${figura(id)}</span>
      <span class="texto"><b>${nombre}</b><small>${trabaja}</small></span>
    </button>
  </li>`;

/** La lista de ejercicios que calza con lo buscado. Se redibuja sola al escribir. */
export function biblioteca() {
  const busca = sinTildes(app.buscar.trim());
  const calza = (e) => sinTildes(`${e.nombre} ${e.trabaja} ${e.grupo}`).includes(busca);
  const grupos = GRUPOS.map((grupo) => [grupo, Object.values(EJERCICIOS).filter((e) => e.grupo === grupo && calza(e))]);
  const con = grupos.filter(([, lista]) => lista.length);
  if (!con.length) return html`<p class="vacio">No hay un ejercicio con ese nombre. Prueba con «flexiones» o «salto».</p>`;
  return con.map(([grupo, lista]) => html`<h2>${grupo}</h2><ul class="ejercicios">${lista.map(tarjeta)}</ul>`);
}

export const tecnica = () => html`
  <h1>Técnica</h1>
  <p class="bajada">Cómo se hace cada ejercicio, qué errores evitar y cómo hacerlo más fácil.</p>
  <input id="buscar" type="search" placeholder="Buscar ejercicio" value="${app.buscar}" aria-label="Buscar ejercicio" data-cambio="buscar">
  <div id="biblioteca">${biblioteca()}</div>
  <h2>En qué se basa el plan</h2>
  <ul class="estudios">
    ${ESTUDIOS.map(
      (e) => html`<li>
        <b>${e.tema}</b>
        <p>${e.hallazgo}</p>
        <p class="en-el-plan">${e.enElPlan}</p>
        ${boton('abrirEnlace', e.enlace, e.autores, 'enlace')}
      </li>`,
    )}
  </ul>`;

const usa = (sesion, id) => bloquesDe(sesion).some((b) => b.ej === id || b.de?.some((e) => e.ej === id));

export function ejercicio(id) {
  const e = EJERCICIOS[id];
  const { plan, estado, hoy } = situacion();
  const proximas = plan ? plan.sesiones.filter((s) => s.fecha >= hoy && usa(s, id)).slice(0, 3) : [];
  const carga = estado.cargas[id];
  const alterno = EJERCICIOS[e.sinEquipo?.ejercicio];
  return html`
    ${encabezado(e.nombre, e.trabaja)}
    <div class="dos-columnas parejas">
      <div>
        <div class="escenario">${figura(id, { viva: true })}</div>
        <h2>Cómo se hace</h2>
        <ol class="pasos">${e.pasos.map((t) => html`<li>${t}</li>`)}</ol>
        <h2>Errores comunes</h2>
        <ul class="errores">${e.errores.map((t) => html`<li>${icono('cerrar')}<span>${t}</span></li>`)}</ul>
      </div>
      <div>
        <p class="consejo">${e.consejo}</p>
        ${e.masFacil && html`<h2>Si te cuesta</h2><p>${e.masFacil}</p>`}
        ${alterno && html`<h2>Si no tienes equipo</h2><ul class="ejercicios">${tarjeta(alterno)}</ul>`}
        ${carga && html`<h2>Tu último peso</h2><p>${numero(carga.kilos, 1)} kg, el ${fechaCorta(carga.fecha)}.</p>`}
        ${proximas.length > 0 && html`<h2>Cuándo te toca</h2><ul class="dias">${proximas.map(filaDeSesion)}</ul>`}
        <p class="letra-chica">Si sientes un dolor agudo, para. Si dura más de 3 días, ve al médico.</p>
      </div>
    </div>`;
}
