// Ayudas pequeñas: la plantilla con la que se dibujan las pantallas, fechas, tiempos y números.

const SEGUROS = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

class Marcado {
  constructor(texto) {
    this.texto = texto;
  }
  toString() {
    return this.texto;
  }
}

const pasar = (valor) => {
  if (valor instanceof Marcado) return valor.texto;
  if (Array.isArray(valor)) return valor.map(pasar).join('');
  if (valor === false) return '';
  return String(valor ?? '').replace(/[&<>"']/g, (c) => SEGUROS[c]);
};

/** Plantilla que escapa todo lo que recibe, salvo lo que ya salió de otra. Lo que sea `false` no se dibuja. */
export const html = (partes, ...valores) =>
  new Marcado(partes.reduce((junto, parte, i) => junto + pasar(valores[i - 1]) + parte));

/** Para los dibujos, que arma la propia app. */
export const crudo = (texto) => new Marcado(texto);

/* ---------- textos ---------- */

export const cuantos = (n, uno, varios) => `${numero(n)} ${n === 1 ? uno : varios}`;
export const mayuscula = (texto) => texto && texto[0].toUpperCase() + texto.slice(1);
export const sinTildes = (texto) =>
  texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

/** «uno, dos y tres» */
export const enLista = (partes) =>
  partes.length < 2 ? (partes[0] ?? '') : `${partes.slice(0, -1).join(', ')} y ${partes.at(-1)}`;

/* ---------- números ---------- */

export const limitar = (n, minimo, maximo) => Math.min(maximo, Math.max(minimo, n));
export const entre = (a, b, t) => a + (b - a) * t;
export const sumar = (lista, de = (x) => x) => lista.reduce((total, x) => total + de(x), 0);
export const numero = (n, decimales = 0) =>
  n.toLocaleString('es-EC', { maximumFractionDigits: decimales, useGrouping: n >= 10000 });

/* ---------- fechas: siempre como AAAA-MM-DD, en la hora del teléfono ---------- */

const dosCifras = (n) => String(n).padStart(2, '0');

export const dia = (fecha = new Date()) =>
  `${fecha.getFullYear()}-${dosCifras(fecha.getMonth() + 1)}-${dosCifras(fecha.getDate())}`;

// A mediodía, para que un cambio de hora no mueva la fecha.
const mediodia = (texto) => new Date(`${texto}T12:00:00`);

export function sumarDias(texto, n) {
  const fecha = mediodia(texto);
  fecha.setDate(fecha.getDate() + n);
  return dia(fecha);
}

/** Días de calendario entre dos fechas. */
export const diasEntre = (desde, hasta) => Math.round((mediodia(hasta) - mediodia(desde)) / 864e5);

/** 0 es lunes y 6 es domingo. */
export const diaSemana = (texto) => (mediodia(texto).getDay() + 6) % 7;
export const lunes = (texto) => sumarDias(texto, -diaSemana(texto));

const comoFecha = (opciones) => (texto) => mediodia(texto).toLocaleDateString('es-EC', opciones).replace('.', '');
export const fechaLarga = comoFecha({ weekday: 'long', day: 'numeric', month: 'long' });
export const fechaCorta = comoFecha({ day: 'numeric', month: 'short' });
export const fechaCompleta = comoFecha({ day: 'numeric', month: 'long', year: 'numeric' });
export const diaCorto = comoFecha({ weekday: 'short' });
export const mesCorto = comoFecha({ month: 'short' });
export const numeroDeDia = (texto) => mediodia(texto).getDate();

/** Las últimas n fechas, de la más vieja a hoy. */
export const ultimosDias = (hoy, n) => Array.from({ length: n }, (_, i) => sumarDias(hoy, i - n + 1));

/* ---------- tiempos ---------- */

/** 95 → «1:35» */
export function mmss(segundos) {
  const s = Math.max(0, Math.round(segundos));
  return `${Math.floor(s / 60)}:${dosCifras(s % 60)}`;
}

/** 95 → «1 min 35 s» */
export function duracion(segundos) {
  const s = Math.round(segundos);
  if (s < 60) return `${s} s`;
  return `${Math.floor(s / 60)} min${s % 60 ? ` ${s % 60} s` : ''}`;
}

/** 95 → «un minuto con 35 segundos», para decirlo en voz alta. */
export function duracionHablada(segundos) {
  const s = Math.round(segundos);
  const minutos = Math.floor(s / 60);
  const resto = s % 60;
  if (!minutos) return `${s} segundos`;
  const enMinutos = minutos === 1 ? 'un minuto' : `${minutos} minutos`;
  if (!resto) return enMinutos;
  return `${enMinutos} ${resto === 30 ? 'y medio' : `con ${resto} segundos`}`;
}

/** 400 → «400 m»; 1500 → «1,5 km» */
export const distancia = (metros) => (metros < 1000 ? `${metros} m` : `${numero(metros / 1000, 2)} km`);

/** Ritmo en segundos por kilómetro → «4:50–5:00/km» */
export const ritmo = ([rapido, lento]) => `${mmss(rapido)}–${mmss(lento)}/km`;

/** Lo que toma esa distancia a ese ritmo: 400 m → «1:56–2:00» */
export const tiempoEn = (metros, [rapido, lento]) => `${mmss((metros / 1000) * rapido)}–${mmss((metros / 1000) * lento)}`;
