import { verMarca } from '../nucleo/consejos.js';
import { PRUEBAS, avanceHacia, esMejor, marcasDe, mejorMarca, nombrePrueba } from '../nucleo/registro.js';
import { enLista, fechaCompleta, fechaCorta, html, mayuscula } from '../nucleo/util.js';
import { situacion } from '../estado.js';
import { boton, botonIcono, encabezado } from './piezas.js';

function camino(prueba) {
  const { plan, estado } = situacion();
  const { meta } = plan;
  const mejor = mejorMarca(marcasDe(estado, prueba), prueba);
  const valor = mejor?.valor ?? meta.hoy[prueba];
  const avance = Math.round(avanceHacia(meta, prueba, valor) * 100);
  return html`
    <li>
      <div class="cabeza"><b>${nombrePrueba(prueba, meta)}</b><strong>${verMarca(prueba, valor)}</strong></div>
      <div class="medidor" role="img" aria-label="${avance} % del camino"><i style="--parte:${avance / 100}"></i></div>
      <div class="extremos">
        <small>Empezaste en ${verMarca(prueba, meta.hoy[prueba])}</small><small>${avance} %</small><small>Meta: ${verMarca(prueba, meta.llegar[prueba])}</small>
      </div>
    </li>`;
}

function tablaDeControles() {
  const { plan, registros, hoy } = situacion();
  const proximo = plan.controles.find((c) => c.fecha >= hoy);
  const semanaDeControl = (fecha) => plan.semanas[plan.porFecha.get(fecha).semana - 1].sesiones;
  const logrado = (control, prueba) => semanaDeControl(control.fecha).map((s) => registros[s.fecha]?.marcas?.[prueba]).find(Boolean);
  return html`
    <h2>Metas de cada control</h2>
    <div class="rueda">
      <table class="controles">
        <thead><tr><th>Fecha</th>${Object.keys(PRUEBAS).map((p) => html`<th>${{ carrera: `${plan.meta.distancia} km` }[p] ?? mayuscula(p)}</th>`)}</tr></thead>
        <tbody>
          ${plan.controles.map(
            (c) => html`<tr class="${c === proximo ? 'proximo' : ''}">
              <td>${fechaCorta(c.fecha)}${c.esPrueba && html`<small>La prueba</small>`}</td>
              ${Object.keys(PRUEBAS).map((prueba) => {
                const meta = c.objetivo[prueba];
                const valor = logrado(c, prueba);
                if (!valor) return html`<td>${verMarca(prueba, meta)}</td>`;
                return html`<td><b class="${esMejor(prueba, meta, valor) ? '' : 'cumplida'}">${verMarca(prueba, valor)}</b><small>meta ${verMarca(prueba, meta)}</small></td>`;
              })}
            </tr>`,
          )}
        </tbody>
      </table>
    </div>`;
}

function anotadas() {
  const { estado, plan } = situacion();
  if (!estado.marcas.length) return '';
  const lasDe = (m) =>
    enLista(Object.keys(PRUEBAS).filter((p) => m[p]).map((p) => (p === 'carrera' ? `${verMarca(p, m[p])} en ${plan.meta.distancia} km` : `${m[p]} ${p}`)));
  return html`
    <h2>Lo que has anotado</h2>
    <ul class="anotadas">
      ${estado.marcas
        .map(
          (m, i) => html`<li>
            <span><b>${fechaCompleta(m.fecha)}</b><small>${lasDe(m)}</small></span>
            ${botonIcono('borrarMarca', i, 'cerrar', `Borrar la marca del ${fechaCorta(m.fecha)}`)}
          </li>`,
        )
        .reverse()}
    </ul>`;
}

export const marcas = () => html`
  <h1>Marcas</h1>
  <p class="bajada">Qué parte del camino a tu meta llevas en cada prueba.</p>
  <ul class="caminos">${Object.keys(PRUEBAS).map(camino)}</ul>
  ${boton('abrir', 'anotarMarca', 'Anotar una marca', 'boton lleno ancho')} ${tablaDeControles()} ${anotadas()}`;

/* ---------- formularios con marcas ---------- */

export const campoNumero = (nombre, texto, valor, unidad, decimal) => html`
  <label>
    ${texto}
    <span class="con-unidad">
      <input name="${nombre}" inputmode="${decimal ? 'decimal' : 'numeric'}" autocomplete="off" maxlength="6" value="${valor ?? ''}">
      ${unidad && html`<em>${unidad}</em>`}
    </span>
  </label>`;

export const campoTiempo = (nombre, texto, segundos) => html`
  <fieldset>
    <legend>${texto}</legend>
    <span class="con-unidad">
      <input name="${nombre}.min" inputmode="numeric" maxlength="3" aria-label="Minutos" value="${segundos ? Math.floor(segundos / 60) : ''}"><em>min</em>
      <input name="${nombre}.s" inputmode="numeric" maxlength="2" aria-label="Segundos" value="${segundos ? String(Math.round(segundos) % 60).padStart(2, '0') : ''}"><em>s</em>
    </span>
  </fieldset>`;

export const campoMarca = (prueba, texto, valor, nombre = prueba) =>
  PRUEBAS[prueba].enSegundos ? campoTiempo(nombre, texto, valor) : campoNumero(nombre, texto, valor);

export function anotarMarca() {
  const { plan, hoy } = situacion();
  return html`
    ${encabezado('Anotar una marca', 'Llena solo lo que mediste.')}
    <form data-formulario="marca">
      <label>Fecha<input name="fecha" type="date" value="${hoy}" max="${hoy}"></label>
      ${Object.keys(PRUEBAS).map((p) => campoMarca(p, nombrePrueba(p, plan.meta)))}
      <div class="pie"><button class="boton lleno grande">Guardar marca</button></div>
    </form>`;
}
