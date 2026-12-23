import { DIAS_POR_SEMANA, DISTANCIAS } from '../nucleo/plan.js';
import { PRUEBAS, marcasDe, mejorMarca, nombrePrueba } from '../nucleo/registro.js';
import { esAndroid } from '../nucleo/telefono.js';
import { html, lunes, sumarDias } from '../nucleo/util.js';
import { app, hoy } from '../estado.js';
import { campoMarca } from './marcas.js';
import { boton, encabezado, opciones } from './piezas.js';

const enBlanco = () => ({ prueba: sumarDias(lunes(hoy()), 12 * 7 + 5), dias: 5, distancia: 5, hoy: {}, llegar: {} });

/** Lo que se está escribiendo en el formulario. Al volver a la pantalla sigue ahí. */
export function metaEnEdicion() {
  if (app.meta) return app.meta;
  const { meta, esDemo } = app.datos;
  if (!meta || esDemo) app.meta = enBlanco();
  else {
    app.meta = { ...meta, hoy: { ...meta.hoy }, llegar: { ...meta.llegar } };
    // Las marcas de hoy son las más nuevas que haya anotado.
    for (const prueba of Object.keys(PRUEBAS)) {
      const ultima = marcasDe(app.datos, prueba).filter((m) => m.fecha >= meta.desde);
      if (ultima.length) app.meta.hoy[prueba] = mejorMarca(ultima, prueba).valor;
    }
  }
  return app.meta;
}

export function meta() {
  const m = metaEnEdicion();
  const errores = app.erroresDeMeta ?? {};
  const primera = !app.datos.meta;
  const error = (campo) => errores[campo] && html`<p class="error" role="alert">${errores[campo]}</p>`;
  return html`
    ${
      primera
        ? html`<header class="bienvenida"><h1>JJ Specific Training</h1><p class="bajada">Dime cuándo es tu prueba y cómo estás hoy. Te armo el plan completo hasta ese día.</p></header>`
        : encabezado('Tu meta', app.datos.esDemo ? 'Pon la tuya y el ejemplo se borra.' : 'Si cambias algo, el plan se vuelve a armar desde hoy. Lo ya registrado se queda.')
    }
    <form data-formulario="meta" class="form-meta">
      <label>¿Cuándo es la prueba?<input name="prueba" type="date" value="${m.prueba}" min="${sumarDias(hoy(), 21)}">${error('prueba')}</label>
      <div class="campo"><span>Días de entrenamiento por semana</span>${opciones('metaDias', DIAS_POR_SEMANA.map((n) => [n, n]), m.dias, 'Días por semana')}</div>
      <div class="campo"><span>Distancia de la carrera</span>${opciones('metaDistancia', DISTANCIAS.map((n) => [n, `${n} km`]), m.distancia, 'Distancia')}</div>
      ${Object.keys(PRUEBAS).map(
        (p) => html`<fieldset class="par">
          <legend>${nombrePrueba(p, m)}</legend>
          ${campoMarca(p, 'Hoy', m.hoy[p], `hoy.${p}`)} ${campoMarca(p, 'Meta', m.llegar[p], `llegar.${p}`)} ${error(p)}
        </fieldset>`,
      )}
      <p class="letra-chica">¿No sabes una marca? Pon lo que creas: el primer control la corrige. Esta app no reemplaza a un entrenador ni a un médico.</p>
      <div class="pie ${primera && esAndroid ? 'dos' : ''}">
        <button class="boton lleno grande">Armar mi plan</button>
        ${primera && esAndroid && boton('verEjemplo', '', 'Ver un ejemplo')}
      </div>
    </form>`;
}
