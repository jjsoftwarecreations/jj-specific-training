import { alCerrar, TRAS_NO_PODER } from '../nucleo/consejos.js';
import { ESTADOS, MOTIVOS, PRUEBAS, nombrePrueba } from '../nucleo/registro.js';
import { fechaLarga, html, mayuscula } from '../nucleo/util.js';
import { app, situacion } from '../estado.js';
import { loHecho, siguiente } from './hoy.js';
import { campoMarca, campoNumero } from './marcas.js';
import { boton, encabezado, opciones } from './piezas.js';
import { rutaDelPlan } from './plan.js';

/** Qué marcas se preguntan según el tipo de sesión. */
const QUE_MIDE = {
  'Control de fuerza': ['flexiones', 'abdominales', 'dominadas'],
  'Control de carrera': ['carrera'],
  Prueba: Object.keys(PRUEBAS),
};

const eleccion = (nombre, lista, elegida, clase) => html`
  <div class="${clase}">
    ${lista.map(
      ([valor, texto]) =>
        html`<label><input type="radio" name="${nombre}" value="${valor}" ${valor === elegida ? 'checked' : ''}><span>${texto}</span></label>`,
    )}
  </div>`;

/** Lo que trae el formulario: lo ya guardado o, si viene del cronómetro, lo que midió. */
export function borrador(fecha) {
  const { porRegistrar, registros } = app.datos;
  return porRegistrar?.fecha === fecha ? { ...registros[fecha], ...porRegistrar } : (registros[fecha] ?? {});
}

export function registrar({ fecha, estado, escrito }) {
  const { plan, registros } = situacion();
  const sesion = plan.porFecha.get(fecha);
  const antes = escrito ?? borrador(fecha);
  const elegido = estado ?? antes.estado ?? 'hecha';
  const hizo = elegido !== 'no';
  const incompleta = elegido === 'no' || elegido === 'medias';
  const minutos = antes.minutos ?? Math.round(sesion.minutos * (elegido === 'corta' || elegido === 'medias' ? 0.5 : 1));
  return html`
    ${encabezado('Registrar', `${sesion.titulo}. ${mayuscula(fechaLarga(fecha))}.`)}
    <form data-formulario="registro" data-fecha="${fecha}" data-estado="${elegido}">
      ${opciones('elegirEstado', Object.entries(ESTADOS), elegido, 'Cómo salió')}
      ${
        incompleta &&
        html`<fieldset>
          <legend>${hizo ? '¿Qué te cortó?' : '¿Qué te frenó?'}</legend>
          ${eleccion('motivo', Object.entries(MOTIVOS), antes.motivo, 'motivos')}
        </fieldset>`
      }
      ${
        hizo &&
        html`
          <div class="en-fila">
            ${campoNumero('minutos', 'Minutos', minutos, 'min')}
            ${sesion.km > 0 && campoNumero('km', 'Distancia', String(antes.km ?? sesion.km).replace('.', ','), 'km', true)}
          </div>
          ${(QUE_MIDE[sesion.tipo] ?? []).map((p) => campoMarca(p, nombrePrueba(p, plan.meta), antes.marcas?.[p]))}
          <fieldset>
            <legend>¿Qué tan duro fue?</legend>
            ${eleccion('esfuerzo', Array.from({ length: 10 }, (_, i) => [i + 1, i + 1]), antes.esfuerzo, 'esfuerzo')}
            <p class="extremos"><small>Suave</small><small>Al límite</small></p>
          </fieldset>`
      }
      <label>Nota<textarea name="nota" rows="2" maxlength="400" placeholder="Opcional. Cómo te sentiste, qué cambiaste">${antes.nota ?? ''}</textarea></label>
      <div class="pie ${registros[fecha] ? 'dos' : ''}">
        <button class="boton lleno grande">Guardar</button>
        ${registros[fecha] && boton('borrarRegistro', fecha, 'Borrar registro')}
      </div>
    </form>`;
}

/** Después de guardar: cómo va la semana, qué se hizo y qué sigue. */
export function cierre(fecha) {
  const s = situacion();
  const { plan, registros, hoy } = s;
  const { estado, motivo, esfuerzo } = registros[fecha];
  const sesion = plan.porFecha.get(fecha);
  const proxima = plan.sesiones.find((x) => x.fecha > fecha && !registros[x.fecha]);
  const hizo = estado !== 'no';
  const ajuste = hizo && ajustePropuesto(fecha);
  return html`
    <div class="cierre">
      ${rutaDelPlan(s, true)}
      <h1>${{ no: 'Queda anotado', medias: 'La mitad también suma' }[estado] ?? 'Sesión hecha'}</h1>
      <p class="mensaje">${hizo ? alCerrar({ plan, registros, hoy, fecha }) : TRAS_NO_PODER[motivo]}</p>
      ${hizo && loHecho(fecha)}
      ${ajuste && html`<div class="destacado"><span><b>${ajuste}</b><small>El plan se vuelve a armar desde hoy con tus marcas nuevas. La meta y la fecha no cambian.</small></span>${boton('ajustarPlan', fecha, 'Ajustar', 'boton chico lleno')}</div>`}
      ${hizo && esfuerzo >= 8 && sesion.tipo === 'Suave' && html`<p>Un día suave no debería costar tanto. La próxima, baja el ritmo hasta poder hablar.</p>`}
      ${proxima && siguiente(proxima, hoy)}
      <div class="pie">${boton('inicio', '', 'Volver a Hoy', 'boton lleno grande')}</div>
    </div>`;
}

/** Si el control salió lejos de lo esperado, conviene volver a armar el plan. Devuelve el porqué, o null. */
function ajustePropuesto(fecha) {
  const { plan, registros } = situacion();
  const { tipo, hechaEl, marcas = {} } = registros[fecha];
  if (tipo !== 'Control de carrera' || !marcas.carrera) return null;
  if (plan.meta.ajustes?.some((a) => a.fecha > hechaEl)) return null; // ya se ajustó
  const objetivo = plan.controles.find((c) => c.fecha === fecha)?.objetivo.carrera;
  const diferencia = objetivo ? marcas.carrera / objetivo - 1 : 0;
  if (diferencia < -0.02) return 'Vas más rápido de lo planeado';
  if (diferencia > 0.03) return 'Los ritmos te están quedando altos';
  return null;
}
