import { TRAS_NO_PODER, verMarca } from '../nucleo/consejos.js';
import {
  MOTIVOS,
  PARA_HABITO,
  PRUEBAS,
  cumplimiento,
  debidas,
  logros,
  marcasDe,
  motivos,
  nombrePrueba,
  racha,
  repeticionesTotales,
  resumenSemana,
  semanaDe,
  semanasDeHabito,
  vale,
} from '../nucleo/registro.js';
import { cuantos, html, numero, sumar, ultimosDias } from '../nucleo/util.js';
import { app, situacion } from '../estado.js';
import { barras, columnas, linea } from './graficos.js';
import { icono } from './iconos.js';
import { boton, opciones } from './piezas.js';

const cifra = (titulo, valor, detalle) => html`<div><dt>${titulo}</dt><dd>${valor}</dd>${detalle && html`<small>${detalle}</small>`}</div>`;

function cifras({ plan, registros, hoy }) {
  const lista = debidas(plan, registros, hoy);
  const semanas = plan.semanas.map((s) => resumenSemana(s, registros));
  const minutos = sumar(semanas, (s) => s.minutos);
  const { actual, mejor } = racha(plan, registros, hoy);
  const hechas = sumar(lista, (s) => vale(registros[s.fecha]));
  return html`
    <dl class="cifras">
      ${cifra('Cumplimiento', `${Math.round(cumplimiento(plan, registros, hoy) * 100)} %`, `${numero(hechas, 1)} de ${lista.length} sesiones`)}
      ${cifra('Racha', actual, `la mejor, ${mejor}`)}
      ${cifra('Tiempo', minutos < 120 ? `${minutos} min` : `${numero(minutos / 60, 1)} h`, 'entrenando')}
      ${cifra('Carrera', `${numero(sumar(semanas, (s) => s.km), 1)} km`, 'en este plan')}
    </dl>`;
}

function habito({ plan, registros, hoy, estado }) {
  const { seguidas, pide } = semanasDeHabito(plan, registros, hoy);
  const { lista, dias } = estado.habitos;
  const fechas = ultimosDias(hoy, 14);
  const hecho = (fecha, id) => dias[fecha]?.includes(id);
  return html`
    <section>
      <h2>El hábito</h2>
      <p>
        ${
          seguidas >= PARA_HABITO.semanas
            ? `Llevas ${seguidas} semanas seguidas con ${pide} sesiones o más. Pasaste el punto en que suele volverse hábito.`
            : `Semanas seguidas con ${pide} sesiones o más: ${seguidas} de ${PARA_HABITO.semanas}.`
        }
      </p>
      <div class="tira" aria-hidden="true">
        ${Array.from({ length: PARA_HABITO.semanas }, (_, i) => html`<i class="${i < seguidas ? 'si' : ''}"></i>`)}
      </div>
      ${lista.map(
        ({ id, texto }) => html`
          <div class="habito">
            <span>${texto}</span><em>${fechas.filter((f) => hecho(f, id)).length} de 14 días</em>
            <p aria-hidden="true">${fechas.map((f) => html`<i class="${hecho(f, id) ? 'si' : ''}"></i>`)}</p>
          </div>`,
      )}
    </section>`;
}

const GRAFICOS = {
  minutos: ['Minutos', 'min', (s) => [s.minutosPlan, s.minutos]],
  sesiones: ['Sesiones', 'sesiones', (s) => [s.planeadas, s.hechas]],
  km: ['Kilómetros', 'km', (s) => [s.kmPlan, s.km]],
};

function semanas({ plan, registros, hoy }) {
  const [nombre, unidad, datos] = GRAFICOS[app.grafico];
  return html`
    <section>
      <h2>Semana a semana</h2>
      ${opciones('elegirGrafico', Object.entries(GRAFICOS).map(([id, [texto]]) => [id, texto]), app.grafico, 'Qué mostrar')}
      ${columnas({
        titulo: `${nombre} por semana`,
        unidad,
        actual: semanaDe(plan, hoy),
        datos: plan.semanas.map((s) => {
          const [planeado, hecho] = datos(resumenSemana(s, registros));
          return { plan: planeado, hecho };
        }),
      })}
    </section>`;
}

function haciaLaMeta({ plan, estado }) {
  const { meta } = plan;
  return Object.keys(PRUEBAS).map((prueba) => {
    const marcas = marcasDe(estado, prueba);
    const desde = marcas[0]?.fecha < meta.desde ? marcas[0].fecha : meta.desde;
    return linea({
      titulo: nombrePrueba(prueba, meta),
      detalle: prueba === 'carrera' ? 'Más arriba es más rápido.' : '',
      marcas,
      metas: plan.controles.map((c) => ({ fecha: c.fecha, valor: c.objetivo[prueba] })),
      desde,
      hasta: meta.prueba,
      ver: (v) => verMarca(prueba, v),
      enSegundos: PRUEBAS[prueba].enSegundos,
      alReves: PRUEBAS[prueba].mejor < 0,
    });
  });
}

function loQueFrena({ registros }) {
  const lista = motivos(registros);
  if (!lista.length) return '';
  return html`<section>${barras('Qué te frena', lista.map(([id, n]) => [MOTIVOS[id], n]))}<p>${TRAS_NO_PODER[lista[0][0]]}</p></section>`;
}

function metasChicas({ plan, estado, hoy }) {
  const lista = logros(plan, estado, hoy);
  const listas = lista.filter((l) => l.listo);
  const faltan = lista.filter((l) => !l.listo).sort((a, b) => (b.cerca ?? b.va / b.de) - (a.cerca ?? a.va / a.de));
  const detalle = (l) =>
    l.prueba ? (l.marca ? `tu mejor: ${verMarca(l.prueba, l.marca)}` : 'aún sin medir') : `vas en ${numero(l.va)} de ${numero(l.de)}`;
  return html`
    <section>
      <h2>Por el camino <small>${listas.length} de ${lista.length}</small></h2>
      <ul class="logros">
        ${listas.map((l) => html`<li class="listo"><i>${icono('listo')}</i><span>${l.texto}</span></li>`)}
        ${faltan.map((l) => html`<li><i></i><span>${l.texto}<small>${detalle(l)}</small></span></li>`)}
      </ul>
    </section>`;
}

export function progreso() {
  const s = situacion();
  const total = repeticionesTotales(s.registros);
  return html`
    <h1>Progreso</h1>
    ${cifras(s)}
    <div class="tablero">
      ${semanas(s)} ${habito(s)}
      ${haciaLaMeta(s)}
      ${loQueFrena(s)}
      <section>
        <h2>Repeticiones en total</h2>
        <dl class="cifras tres">
          ${cifra('Flexiones', numero(total.flexiones))} ${cifra('Abdominales', numero(total.abdominales))} ${cifra('Dominadas', numero(total.dominadas))}
        </dl>
      </section>
    </div>
    ${metasChicas(s)}
    ${boton('compartir', '', 'Compartir mi resumen', 'boton ancho')}
    <p class="letra-chica">${cuantos(Object.values(s.registros).length, 'sesión registrada', 'sesiones registradas')} en este equipo.</p>`;
}
