// La biblioteca de ejercicios, con lo que el plan necesita saber de cada uno.
import datos from '../datos/ejercicios.json';

export const EJERCICIOS = Object.fromEntries(Object.entries(datos).map(([id, e]) => [id, { id, ...e }]));

export const GRUPOS = [
  'Carrera',
  'Empuje',
  'Tracción',
  'Core',
  'Pierna',
  'Pliometría',
  'Potencia',
  'Cuerpo completo',
  'Agarre',
  'Calentamiento',
];

/** Cuánto toma, en segundos, hacer esas repeticiones. En los de una pierna, cuenta las dos. */
export const tiempoDe = (id, reps) => {
  const { segundosPorRep = 2, porPierna } = EJERCICIOS[id];
  return reps * segundosPorRep * (porPierna ? 2 : 1);
};

export const plural = (id) => EJERCICIOS[id].corto ?? EJERCICIOS[id].nombre.toLowerCase();

/** «1 repetición», «8 repeticiones por pierna» */
export const repeticiones = (id, n) =>
  `${n} ${n === 1 ? 'repetición' : 'repeticiones'}${EJERCICIOS[id].porPierna ? ' por pierna' : ''}`;

/** El mismo trabajo sin barra, pesas ni cajón. */
export function cambiarSinEquipo(bloque) {
  if (bloque.de) return { ...bloque, de: bloque.de.map(cambiarSinEquipo) };
  const cambio = EJERCICIOS[bloque.ej]?.sinEquipo;
  if (!cambio) return bloque;
  const { ejercicio, factor, minimo = 1 } = cambio;
  const otro = { ...bloque, ej: ejercicio };
  if (bloque.sinEquipo) otro.texto = bloque.sinEquipo;
  if (bloque.que === 'escalera') otro.reps = bloque.reps.map((n) => n * factor);
  else if (bloque.reps) otro.reps = Math.max(minimo, Math.round(bloque.reps * factor));
  else if (bloque.segundos) otro.segundos = Math.round((bloque.segundos * factor) / 5) * 5;
  return otro;
}
