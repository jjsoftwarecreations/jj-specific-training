// Los mensajes que ve la persona. Salen siempre de sus datos: qué hizo, qué le falta y qué toca hoy.
import { PARA_HABITO, PRUEBAS, esMejor, marcasDe, mejorMarca, nombrePrueba, racha, resumenSemana, semanaDe, vale } from './registro.js';
import { cuantos, diasEntre, duracion, fechaCorta, fechaLarga, mmss, numero } from './util.js';

const PARA_HOY = {
  Suave: [
    'Hoy se gana yendo despacio. Si puedes hablar, vas al ritmo correcto.',
    'Este es el trabajo que sostiene los últimos kilómetros.',
    'Que se sienta fácil es la idea. No aceleres.',
  ],
  Intervalos: [
    'La primera repetición, contenida. La última, la mejor.',
    'Repeticiones parejas valen más que una espectacular.',
    'Hoy sube el motor. Respeta la pausa completa.',
  ],
  Umbral: [
    'Entra despacio al ritmo. El minuto que ahorras al inicio lo pagas al final.',
    'Fuerte pero controlado: termina pudiendo hacer un minuto más.',
  ],
  Empuje: [
    'Cuerpo recto y rango completo: así cuentan el día de la prueba.',
    'Haz bien la primera serie y copia esa técnica en las demás.',
    'Cada serie limpia de hoy es una repetición más en el control.',
  ],
  Tracción: [
    'Deja una o dos dominadas guardadas en cada serie. Así progresan más.',
    'Hombros abajo antes de tirar. Calidad antes que cantidad.',
    'Descansa completo: hoy buscas fuerza, no cansancio.',
  ],
  Circuito: [
    'Elige un ritmo que puedas mantener hasta la última ronda.',
    'Respira antes de cada estación y no pares.',
  ],
  'Control de fuerza': ['Es una foto de hoy, no una sentencia. Con ella se ajusta el plan.'],
  'Control de carrera': ['El número que salga sirve, sea cual sea.'],
  Activación: ['Corta y suelta. Hoy no se gana forma, se guarda.'],
  Prueba: ['Llegaste. Haz el primer kilómetro como lo entrenaste y confía.'],
};

const deHoy = (sesion) => {
  const opciones = PARA_HOY[sesion.tipo];
  return opciones[sesion.semana % opciones.length];
};

/** El consejo práctico de cada tipo de sesión: [título, texto]. */
export const CONSEJO = {
  Suave: ['A qué hora', 'Con calor el pulso sube solo. Temprano o al caer la tarde cuesta menos.'],
  Intervalos: ['Dónde', 'En una pista de 400 m es más fácil medir. Si corres en la calle, busca un tramo plano y sin cruces.'],
  Umbral: ['Cómo saber si vas bien', 'Respiras fuerte, pero podrías decir una frase corta. Si no puedes, baja un poco.'],
  Empuje: ['El orden importa', 'Los saltos van primero porque necesitan piernas frescas. No los dejes para el final.'],
  Tracción: ['Descansa completo', 'Un minuto más de pausa vale más que una repetición forzada.'],
  Circuito: ['Reparte el esfuerzo', 'Parte las series grandes desde el inicio: 15 flexiones pueden ser 8 y 7 con dos respiros.'],
  'Control de fuerza': ['Antes de medirte', 'No entrenes fuerte el día anterior. Pide a alguien que cuente.'],
  'Control de carrera': ['Antes de medirte', 'Come algo ligero dos horas antes y usa los zapatos de siempre.'],
  Activación: ['Hoy', 'Si te sientes pesado, haz solo el trote. Guardar energía también es entrenar.'],
  Prueba: ['Antes de empezar', 'No estrenes nada y llega con media hora de sobra.'],
};

/** Qué decirle a quien no pudo. */
export const TRAS_NO_PODER = {
  tiempo: 'La próxima, prueba la versión corta: dura unos 10 minutos y también cuenta.',
  trabajo: 'Pasa. Sigue con la próxima, sin recuperar esta.',
  cansancio: 'Si es cansancio de verdad, descansar fue buena idea. Duerme temprano y sigue mañana.',
  dolor: 'Si el dolor te hace cojear, empeora al moverte o dura más de 3 días, ve al médico.',
  enfermedad: 'No entrenes con fiebre. Al volver, haz la versión corta un par de días.',
  clima: 'Para la próxima, la versión sin equipo se hace en casa.',
  viaje: 'La versión sin equipo cabe en un cuarto de hotel.',
  olvido: 'Deja la ropa lista desde la noche anterior.',
  ganas: 'Comprométete solo con el calentamiento. Casi siempre, después de eso, sigues.',
};

export function mensajeDeHoy({ plan, registros, hoy }) {
  const sesion = plan.porFecha.get(hoy);
  const pasadas = plan.sesiones.filter((s) => s.fecha < hoy);
  const [penultima, ultima] = [pasadas.at(-2), pasadas.at(-1)];
  const falto = (s) => s && !vale(registros[s.fecha]);

  if (sesion && vale(registros[hoy])) return alCerrar({ plan, registros, hoy, fecha: hoy });
  if (ultima && !registros[ultima.fecha] && diasEntre(ultima.fecha, hoy) <= 2)
    return `El ${fechaLarga(ultima.fecha).split(/[ ,]/)[0]} quedó sin registrar. Márcalo aunque no lo hayas hecho: así sabes qué te frena.`;
  if (!sesion) return 'El cuerpo se hace más fuerte mientras descansa. Camina, duerme bien y deja lista la ropa.';
  if (falto(ultima) && falto(penultima)) return 'Van dos sesiones seguidas sin hacer. Hoy basta con la versión corta para retomar.';
  if (falto(ultima)) return 'Faltar un día no rompe el hábito. Hoy lo retomas.';

  const { actual } = racha(plan, registros, hoy);
  if (actual >= 5 && actual % 5 === 0) return `Llevas ${actual} sesiones seguidas. ${deHoy(sesion)}`;
  const { hechas } = resumenSemana(plan.semanas[sesion.semana - 1], registros);
  if (hechas === PARA_HABITO.sesiones - 1 && plan.meta.dias >= PARA_HABITO.sesiones)
    return 'Con la de hoy llegas a 4 esta semana, el mínimo para que se vuelva hábito.';
  return deHoy(sesion);
}

/** La frase al terminar de registrar. */
export function alCerrar({ plan, registros, hoy, fecha }) {
  const { estado, motivo } = registros[fecha];
  if (estado === 'no') return TRAS_NO_PODER[motivo ?? 'tiempo'];
  const semana = resumenSemana(plan.semanas[semanaDe(plan, fecha) - 1], registros);
  const faltan = semana.planeadas - semana.hechas;
  const quedan = faltan ? ` Te ${faltan === 1 ? 'queda' : 'quedan'} ${faltan} esta semana.` : '';
  if (estado === 'medias') return `Cuenta como media sesión.${quedan}`;
  if (!faltan) return `Semana ${semana.numero} completa: ${semana.hechas} de ${semana.planeadas}.`;
  const { actual } = racha(plan, registros, hoy);
  return actual >= 3 ? `Van ${actual} sesiones seguidas.${quedan}` : `Una más.${quedan}`;
}

export const verMarca = (prueba, valor) => (PRUEBAS[prueba].enSegundos ? mmss(valor) : numero(valor));

/** Compara las marcas recién anotadas con la meta de ese control y con las anteriores. */
export function compararMarcas({ plan, estado, fecha }) {
  const registro = estado.registros[fecha];
  const { meta } = plan;
  const control = plan.controles.find((c) => c.fecha === fecha || diasEntre(fecha, c.fecha) < 7 && diasEntre(fecha, c.fecha) > 0);
  return Object.entries(registro?.marcas ?? {}).map(([prueba, valor]) => {
    const frases = [`${nombrePrueba(prueba, meta)}: ${verMarca(prueba, valor)}.`];
    const objetivo = control?.objetivo[prueba];
    if (objetivo)
      frases.push(
        esMejor(prueba, objetivo, valor) ? `La meta era ${verMarca(prueba, objetivo)}.` : `Meta de ${verMarca(prueba, objetivo)} cumplida.`,
      );
    const antes = mejorMarca(marcasDe(estado, prueba).filter((m) => m.fecha < registro.hechaEl), prueba);
    if (!antes) frases.push('Es tu primera marca medida.');
    else if (esMejor(prueba, valor, antes.valor)) {
      const mejora = Math.abs(valor - antes.valor);
      const cuanto = PRUEBAS[prueba].enSegundos ? duracion(mejora) : numero(mejora);
      frases.push(`Mejoras ${cuanto} sobre la del ${fechaCorta(antes.fecha)}.`);
    } else frases.push(`Tu mejor sigue siendo ${verMarca(prueba, antes.valor)}, del ${fechaCorta(antes.fecha)}.`);
    return frases.join(' ');
  });
}

/** El resumen en texto, para enviarlo a un entrenador o guardarlo. */
export function resumenEnTexto({ plan, estado, hoy }) {
  const { registros } = estado;
  const { meta } = plan;
  const semana = semanaDe(plan, hoy);
  const { actual, mejor } = racha(plan, registros, hoy);
  const lineas = [
    `Mi plan al ${fechaLarga(hoy)}`,
    `Semana ${semana} de ${plan.total}. Prueba el ${fechaLarga(meta.prueba)}.`,
    `Racha: ${cuantos(actual, 'sesión', 'sesiones')}. La mejor: ${mejor}.`,
    '',
    'Marcas',
    ...Object.keys(PRUEBAS).map((prueba) => {
      const lista = marcasDe(estado, prueba).slice(-4);
      const vistas = lista.map((m) => `${verMarca(prueba, m.valor)} (${fechaCorta(m.fecha)})`).join(', ') || 'sin medir';
      return `${nombrePrueba(prueba, meta)}: ${vistas}. Meta: ${verMarca(prueba, meta.llegar[prueba])}`;
    }),
    '',
    'Últimas semanas',
    ...plan.semanas.slice(Math.max(0, semana - 4), semana).map((s) => {
      const r = resumenSemana(s, registros);
      return `Semana ${r.numero}: ${r.hechas} de ${r.planeadas} sesiones, ${r.minutos} min, ${numero(r.km, 1)} km`;
    }),
  ];
  return lineas.join('\n');
}
