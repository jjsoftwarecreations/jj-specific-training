import { esAndroid, puedeAvisar, version } from '../nucleo/telefono.js';
import { html } from '../nucleo/util.js';
import { app } from '../estado.js';
import { boton, botonIcono, encabezado, opciones } from './piezas.js';

const interruptor = (ajuste, texto, detalle) => html`
  <li>
    <button type="button" role="switch" aria-checked="${app.datos.ajustes[ajuste]}" data-accion="cambiarAjuste" data-valor="${ajuste}">
      <span>${texto}${detalle && html`<small>${detalle}</small>`}</span><i></i>
    </button>
  </li>`;

export function ajustes() {
  const { ajustes: a, habitos, esDemo } = app.datos;
  return html`
    ${encabezado('Ajustes')}
    <h2>Cronómetro</h2>
    <ul class="interruptores">
      ${interruptor('voz', 'Voz', 'Dice el ejercicio, las repeticiones y el descanso')}
      ${interruptor('pitidos', 'Pitidos', 'Cuenta 3, 2, 1 antes de cada cambio')} ${interruptor('vibracion', 'Vibración')}
    </ul>
    ${boton('probarSonido', '', 'Probar sonido', 'boton ancho')}

    <h2>Equipo que sueles tener</h2>
    ${opciones('ajustarEquipo', [['con', 'Con equipo'], ['sin', 'Sin equipo']], a.equipo, 'Equipo')}
    <p class="letra-chica">Con equipo: barra de dominadas, pesas y un cajón. Sin equipo: una mesa firme, una silla y una mochila.</p>

    ${
      esAndroid &&
      html`<h2>Avisos</h2>
        <ul class="interruptores">
          ${interruptor('avisoNoche', 'A las 20:00, si falta registrar', 'No avisa si ya la registraste')}
          ${interruptor('avisoDomingo', 'El domingo a las 19:00', 'El resumen de tu semana')}
        </ul>
        ${puedeAvisar() === false && boton('avisar', '', 'Permitir avisos', 'boton lleno ancho')}`
    }

    <h2>Apariencia</h2>
    ${opciones('ajustarTema', [['auto', 'Automática'], ['claro', 'Día'], ['oscuro', 'Noche']], a.tema, 'Apariencia')}

    <h2>Hábitos diarios</h2>
    <ul class="editar-habitos">
      ${habitos.lista.map(
        ({ id, texto }) =>
          html`<li><input value="${texto}" maxlength="60" aria-label="Hábito" data-cambio="habito" data-id="${id}">${botonIcono('quitarHabito', id, 'cerrar', `Quitar «${texto}»`)}</li>`,
      )}
    </ul>
    ${habitos.lista.length < 7 && boton('agregarHabito', '', 'Agregar un hábito', 'boton ancho')}

    <h2>Tus datos</h2>
    <p>Todo se guarda solo en este equipo. Haz una copia antes de cambiar de teléfono o de borrar la app.</p>
    <div class="botones">
      ${boton('exportar', '', 'Guardar una copia')} ${boton('importar', '', 'Cargar una copia')} ${boton('compartir', '', 'Compartir mi resumen')}
      ${boton('abrir', 'meta', esDemo ? 'Poner mi meta' : 'Cambiar mi meta')}
    </div>
    ${boton('borrarTodo', '', 'Borrar todos mis datos', 'enlace peligro')}
    <p class="letra-chica">JJ Specific Training ${version() ?? 'en el navegador'}. No reemplaza a un entrenador ni a un médico.</p>`;
}
