import { verMarca } from '../nucleo/consejos.js';
import { nombrePrueba, resumenSemana, semanaDe } from '../nucleo/registro.js';
import { cuantos, diaCorto, diasEntre, fechaCompleta, fechaCorta, html, mayuscula, numero, numeroDeDia, sumarDias } from '../nucleo/util.js';
import { app, situacion } from '../estado.js';
import { ruta } from './graficos.js';
import { icono, sello } from './iconos.js';
import { filaDeSesion } from './piezas.js';

/** El dibujo de la ruta de la carrera, desde la marca inicial hasta la meta. */
export function rutaDelPlan({ plan, hoy }, seMueve) {
  const { meta } = plan;
  return ruta({
    puntos: [
      { fecha: meta.desde, valor: meta.hoy.carrera },
      ...plan.controles.map((c) => ({ fecha: c.fecha, valor: c.objetivo.carrera })),
    ],
    avance: diasEntre(meta.desde, hoy) / diasEntre(meta.desde, meta.prueba),
    hoy,
    ver: (v) => verMarca('carrera', v),
    seMueve,
  });
}

function filaDeSemana(semana, actual) {
  const { plan, registros, hoy } = situacion();
  const abierta = (app.semanaAbierta ?? actual) === semana.numero;
  const dias = [0, 1, 2, 3, 4, 5, 6].map((i) => sumarDias(semana.lunes, i));
  const r = resumenSemana(semana, registros);
  return html`
    <li class="${semana.numero === actual ? 'actual' : ''}">
      <button type="button" class="fila-semana" data-accion="abrirSemana" data-valor="${semana.numero}" aria-expanded="${abierta}">
        <span><b>Semana ${semana.numero}</b><small>${fechaCorta(semana.lunes)} al ${fechaCorta(dias[6])}</small></span>
        <span class="sellos">${dias.map((f) => sello(plan.porFecha.get(f), registros, hoy))}</span>
      </button>
      ${
        abierta &&
        html`
          <p class="cuenta">
            ${
              semana.numero <= actual
                ? `${r.hechas} de ${r.planeadas} sesiones, ${r.minutos} min hechos de ${r.minutosPlan}.`
                : `${cuantos(r.planeadas, 'sesión', 'sesiones')}, ${r.minutosPlan} min y ${numero(r.kmPlan)} km.`
            }
          </p>
          <ul class="dias">
            ${dias.map((f) => {
              const sesion = plan.porFecha.get(f);
              if (sesion) return filaDeSesion(sesion);
              return html`<li class="dia libre"><span class="fecha">${mayuscula(diaCorto(f))}<b>${numeroDeDia(f)}</b></span><span class="texto">${f < plan.meta.desde || f > plan.meta.prueba ? 'Fuera del plan' : 'Descanso'}</span></li>`;
            })}
          </ul>`
      }
    </li>`;
}

export function plan() {
  const s = situacion();
  const { plan: p, hoy } = s;
  const { meta } = p;
  const actual = semanaDe(p, hoy);
  const faltan = diasEntre(hoy, meta.prueba);
  const fases = [];
  for (const semana of p.semanas) {
    if (fases.at(-1)?.fase !== semana.fase) fases.push({ fase: semana.fase, lema: semana.lema, semanas: [] });
    fases.at(-1).semanas.push(semana);
  }
  return html`
    <h1>Tu ruta</h1>
    <p class="bajada">
      ${p.total} semanas para pasar de ${verMarca('carrera', meta.hoy.carrera)} a ${verMarca('carrera', meta.llegar.carrera)} en ${meta.distancia} km.
    </p>
    ${rutaDelPlan(s)}
    <button type="button" class="tarjeta-meta" data-accion="abrir" data-valor="meta">
      ${icono('meta')}
      <span>
        <b>${faltan > 0 ? `Faltan ${cuantos(faltan, 'día', 'días')}` : faltan === 0 ? 'Hoy es la prueba' : 'La prueba ya pasó'}</b>
        <small>${fechaCompleta(meta.prueba)}. ${nombrePrueba('carrera', meta)}, flexiones, abdominales y dominadas.</small>
      </span>
      <em>Cambiar</em>
    </button>
    ${fases.map(
      ({ fase, lema, semanas }) => html`
        <h2>${fase} <small>${lema}</small></h2>
        <ul class="semanas">${semanas.map((semana) => filaDeSemana(semana, actual))}</ul>`,
    )}`;
}
