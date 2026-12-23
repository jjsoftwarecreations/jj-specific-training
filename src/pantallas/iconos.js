// Iconos dibujados para la app, en una caja de 24 × 24. `lleno` va relleno y `grueso`, con trazo más ancho.
import { crudo } from '../nucleo/util.js';

const altavoz = '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5Z"/>';

const DIBUJOS = {
  hoy: '<path d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z"/><path class="lleno" d="m15.8 8.2-2.2 5.4-5.4 2.2 2.2-5.4Z"/>',
  plan: '<path d="M5 19c6 0 2-7 7-7s1-7 7-7"/><circle class="lleno" cx="5" cy="19" r="1.8"/><circle class="lleno" cx="12" cy="12" r="1.8"/><circle class="lleno" cx="19" cy="5" r="1.8"/>',
  tecnica: '<circle class="lleno" cx="17.5" cy="7" r="2"/><path d="M3.5 17.5 10 13l5-2.5v7M3.5 17.5V19M2 20.5h20"/>',
  marcas: '<circle cx="12" cy="13.5" r="7.5"/><path d="M12 13.5V9M9.5 2.8h5M12 3v3M18 7l1.6-1.6"/>',
  progreso: '<path d="M3.5 4v16.5H21"/><path d="m6.5 16 4-4.5 3.5 2.5L20 6.5"/>',
  ajustes: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  atras: '<path d="M14.5 5 8 12l6.5 7"/>',
  adelante: '<path d="M9.5 5 16 12l-6.5 7"/>',
  cerrar: '<path d="M6 6l12 12M18 6 6 18"/>',
  pausa: '<path class="grueso" d="M8 5v14M16 5v14"/>',
  seguir: '<path class="lleno" d="M8 5v14l11-7Z"/>',
  siguiente: '<path class="lleno" d="M6 5v14l9-7Z"/><path class="grueso" d="M18 5v14"/>',
  anterior: '<path class="lleno" d="M18 5v14l-9-7Z"/><path class="grueso" d="M6 5v14"/>',
  listo: '<path class="grueso" d="m5 12.5 4.5 4.5L19 7.5"/>',
  mas: '<path class="grueso" d="M12 5v14M5 12h14"/>',
  menos: '<path class="grueso" d="M5 12h14"/>',
  editar: '<path d="M5 19l1-4L16.5 4.5l3 3L9 18Z"/>',
  voz: `${altavoz}<path d="M15.5 9a4.5 4.5 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>`,
  pitidos: `${altavoz}<path d="M15.5 9a4.5 4.5 0 0 1 0 6"/>`,
  mudo: `${altavoz}<path d="m16 9.5 5 5M21 9.5l-5 5"/>`,
  meta: '<path d="M5.5 21V3.5M5.5 4.5h12l-2.5 4 2.5 4h-12"/>',
};

export const icono = (nombre) => crudo(`<svg class="icono" viewBox="0 0 24 24" aria-hidden="true">${DIBUJOS[nombre]}</svg>`);

/** Estado de una sesión: siempre forma y color, nunca solo color. */
const SELLOS = {
  hecha: ['hecha', '<circle class="lleno" cx="10" cy="10" r="8.5"/><path class="marca" d="m6 10.3 2.7 2.7L14 7.6"/>'],
  corta: ['hecha en versión corta', '<circle cx="10" cy="10" r="8"/><path class="lleno" d="M10 2a8 8 0 0 1 0 16Z"/>'],
  medias: ['a medias', '<circle cx="10" cy="10" r="8"/><path d="M6 10h8"/>'],
  no: ['no se hizo', '<circle cx="10" cy="10" r="8"/><path d="m7.2 7.2 5.6 5.6m0-5.6-5.6 5.6"/>'],
  pendiente: ['sin registrar', '<circle cx="10" cy="10" r="8"/><circle class="lleno" cx="10" cy="10" r="1.6"/>'],
  hoy: ['hoy', '<circle cx="10" cy="10" r="8"/><circle class="lleno" cx="10" cy="10" r="3"/>'],
  futura: ['por venir', '<circle cx="10" cy="10" r="8"/>'],
  descanso: ['descanso', '<path d="M6 10h8"/>'],
};

export function sello(sesion, registros, hoy) {
  const registro = sesion && registros[sesion.fecha];
  const cual = !sesion
    ? 'descanso'
    : registro
      ? registro.estado
      : sesion.fecha < hoy
        ? 'pendiente'
        : sesion.fecha === hoy
          ? 'hoy'
          : 'futura';
  const [lectura, dibujo] = SELLOS[cual];
  return crudo(`<svg class="sello ${cual}" viewBox="0 0 20 20" role="img" aria-label="${lectura}">${dibujo}</svg>`);
}
