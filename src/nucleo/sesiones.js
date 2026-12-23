// Las sesiones del plan. Cada una es una lista de bloques: de ahí salen el texto que se lee, el cronómetro,
// los minutos y los kilómetros. Las cantidades se calculan con el nivel de la persona en esa semana.
import { cambiarSinEquipo } from './ejercicios.js';
import { distancia as enMetros, enLista, entre, limitar } from './util.js';

/* ---------- bloques ---------- */

const calentar = (ej, texto, sinEquipo) => ({ que: 'calentar', ej, texto, sinEquipo });
const trotar = (segundos) => ({ que: 'trotar', segundos });
const series = (ej, veces, reps, descanso) => ({ que: 'series', ej, veces, reps, descanso });
const aguantar = (ej, veces, segundos, descanso, porLado) => ({ que: 'series', ej, veces, segundos, descanso, porLado });
const cadaMinuto = (minutos, de) => ({ que: 'cada minuto', minutos, de });
const escalera = (ej, reps, pausas, veces, descanso) => ({ que: 'escalera', ej, reps, pausas, veces, descanso });
const alMaximo = (ej, prueba, meta, segundos) => ({ que: 'al máximo', ej, prueba, meta, segundos });
const descansar = (segundos) => ({ que: 'descansar', segundos });
const correr = (ej, metros, ritmo) => ({ que: 'correr', ej, metros, ritmo });
const suave = (segundos, ritmo) => ({ que: 'correr', ej: 'trote', segundos, ritmo, libre: true });
const tandas = (ej, veces, tramo, pausa, como) => ({ que: 'tandas', ej, veces, ...tramo, pausa, como });
const rondas = (cuanto, de, tramo) => ({ que: 'rondas', ...cuanto, de, ...tramo });
const enfriar = () => ({ que: 'enfriar' });

const principal = (bloque) => ({ ...bloque, papel: 'principal' });
const apoyo = (bloque) => ({ ...bloque, papel: 'apoyo' });

/* ---------- cantidades ---------- */

const parte = (maximo, fraccion, minimo = 3) => Math.max(minimo, Math.round(maximo * fraccion));
const aCinco = (n) => Math.round(n / 5) * 5;
/** Un rango de ritmo alrededor del de 5 km, en segundos por kilómetro. */
const cerca = (ritmo5, desde, hasta) => [ritmo5 * desde, ritmo5 * hasta];
const abdominales = ({ nivel }, veces, fraccion, descanso) =>
  series('abdominal', veces, parte(nivel.abdominales, fraccion), descanso);

/** El ejercicio de brazos de un circuito: remo mientras no salgan dos dominadas. */
const tirar = ({ nivel }, fraccion) =>
  nivel.dominadas < 2 ? { ej: 'remo-bajo-mesa', reps: 5 } : { ej: 'dominada', reps: parte(nivel.dominadas, fraccion, 1) };

/* ---------- fuerza ---------- */

const EMPUJE = [
  (s) => {
    const veces = 3 + Math.round(s.carga * 2);
    const reps = parte(s.nivel.flexiones, 0.5);
    return {
      titulo: `${veces} × ${reps} flexiones`,
      bloques: [
        series('saltitos', 2, 20, 30),
        principal(series('flexion', veces, reps, 60)),
        apoyo(abdominales(s, 3, 0.5, 40)),
        aguantar('plancha', 2, aCinco(entre(20, 50, s.carga)), 20),
      ],
    };
  },
  (s) => {
    const veces = 2 + Math.round(s.carga * 2);
    const reps = parte(s.nivel.flexiones, 0.35);
    return {
      titulo: `${veces} × ${reps} con pies en una silla`,
      bloques: [
        series('sentadilla-con-salto', 3, 5, 45),
        principal(series('flexion-pies-en-silla', veces, reps, 75)),
        series('flexion', 2, parte(s.nivel.flexiones, 0.45), 60),
        apoyo(abdominales(s, 3, 0.5, 35)),
        aguantar('plancha-lateral', 1, aCinco(entre(15, 40, s.carga)), 15, true),
      ],
    };
  },
  (s) => {
    const reps = [0.6, 0.43, 0.26].map((f) => parte(s.nivel.flexiones, f));
    const veces = s.carga > 0.7 ? 2 : 1;
    return {
      titulo: `Escalera de ${enLista(reps.map(String))} flexiones`,
      bloques: [
        s.nivel.flexiones >= 20 ? series('flexion-explosiva', 3, 4, 60) : series('flexion-lenta', 2, 4, 60),
        principal(escalera('flexion', reps, [45, 45], veces, 120)),
        apoyo(abdominales(s, 3, 0.55, 40)),
        aguantar('hollow', 3, aCinco(entre(15, 40, s.carga)), 20),
      ],
    };
  },
  (s) => {
    const minutos = 2 * Math.round(entre(3, 7, s.carga));
    return {
      titulo: `${minutos} minutos: flexiones y abdominales`,
      bloques: [
        series('saltitos', 2, 20, 30),
        principal(
          cadaMinuto(minutos, [
            { ej: 'flexion', reps: parte(s.nivel.flexiones, 0.35) },
            { ej: 'abdominal', reps: parte(s.nivel.abdominales, 0.4) },
          ]),
        ),
        series('flexion-lenta', 2, parte(s.nivel.flexiones, 0.2), 60),
        apoyo(aguantar('plancha', 3, aCinco(entre(20, 45, s.carga)), 20)),
      ],
    };
  },
];

const PIERNAS = [
  (s) => [
    apoyo(series('salto-al-cajon', 3, 5, 45)),
    series('sentadilla-bulgara', 1 + Math.round(s.carga * 2), 8, 45),
    series('talones', 2, 12, 30),
  ],
  (s) => [
    apoyo(series('power-clean', 2 + Math.round(s.carga * 2), 3, 75)),
    series('sentadilla-bulgara', 2, 8, 45),
    series('salto-una-pierna', 2, 8, 40),
  ],
  (s) => [
    apoyo(series('sentadilla-con-barra', 2 + Math.round(s.carga * 2), 6, 90)),
    series('salto-de-caida', 3, 4, 60),
    series('puente-una-pierna', 2, 10, 30),
  ],
];

/** Con menos de dos dominadas todavía no hay series: se gana fuerza bajando lento y aguantando arriba. */
const PRIMERAS_DOMINADAS = () => ({
  titulo: '5 × 2 negativas de dominada',
  bloques: [
    principal(series('dominada-negativa', 5, 2, 75)),
    aguantar('aguante-en-barra', 3, 10, 45),
    series('remo-bajo-mesa', 3, 8, 60),
  ],
});

const DOMINADAS = [
  (s) => {
    const veces = 4 + Math.round(s.carga * 2);
    const reps = parte(s.nivel.dominadas, 0.5, 1);
    return {
      titulo: `${veces} × ${reps} ${reps === 1 ? 'dominada' : 'dominadas'}`,
      bloques: [principal(series('dominada', veces, reps, 75)), series('dominada-negativa', 2, 1, 45)],
    };
  },
  (s) => {
    const alto = limitar(Math.round(s.nivel.dominadas * 0.6), 2, 6);
    const reps = Array.from({ length: Math.min(alto, 4) }, (_, i) => i + 1 + Math.max(0, alto - 4));
    return {
      titulo: `Escalera de ${enLista(reps.map(String))} dominadas`,
      bloques: [
        principal(escalera('dominada', reps, reps.slice(1).map(() => 20), 2 + Math.round(s.carga), 75)),
        aguantar('colgado-con-toalla', 2, 20, 35),
      ],
    };
  },
  (s) => {
    const minutos = 2 * Math.round(entre(3, 5, s.carga));
    return {
      titulo: `${minutos} minutos de dominadas`,
      bloques: [
        principal(cadaMinuto(minutos, [{ ej: 'dominada', reps: parte(s.nivel.dominadas, 0.35, 1) }])),
        aguantar('colgado', 2, 25, 30),
      ],
    };
  },
  (s) => ({
    titulo: 'Dominadas con mochila',
    bloques: [
      principal(series('dominada-con-mochila', 2 + Math.round(s.carga * 2), parte(s.nivel.dominadas, 0.35, 2), 100)),
      series('dominada', 2, parte(s.nivel.dominadas, 0.5, 1), 75),
    ],
  }),
];

function traccion(s) {
  const { dominadas } = s.nivel;
  const opciones = dominadas >= 6 ? DOMINADAS : DOMINADAS.slice(0, 3);
  const { titulo, bloques } = dominadas < 2 ? PRIMERAS_DOMINADAS() : opciones[s.vuelta % opciones.length](s);
  return { titulo, bloques: [...bloques, ...PIERNAS[s.vuelta % PIERNAS.length](s)] };
}

/* ---------- carrera ---------- */

/** Metros por repetición, cuántas y cuánta pausa, según la etapa. */
const INTERVALOS = {
  Arranque: [[200, 8, 60], [400, 6, 75]],
  Base: [[400, 7, 75], [600, 5, 90]],
  Fuerza: [[600, 6, 90], [800, 5, 120]],
  Ritmo: [[1000, 4, 120], [400, 9, 60]],
  Descarga: [[400, 7, 75], [200, 9, 60]],
};

function intervalos(s) {
  const opciones = INTERVALOS[s.fase];
  const [metros, tope, pausa] = opciones[s.vuelta % opciones.length];
  const veces = Math.max(metros < 600 ? 4 : 3, Math.round(tope * entre(0.4, 1, s.carga) * s.largo));
  return {
    titulo: `${veces} × ${enMetros(metros)}`,
    bloques: [
      trotar(300),
      principal(tandas('intervalo', veces, { metros, ritmo: cerca(s.nivel.ritmo5, 0.94, 0.98) }, pausa, 'caminando')),
      enfriar(),
    ],
  };
}

function umbral(s) {
  const total = entre(8, 24, s.carga) * s.largo;
  const veces = s.fase === 'Ritmo' && s.vuelta % 2 ? 1 : total > 16 && s.vuelta % 2 ? 3 : 2;
  const minutos = Math.max(4, Math.round(total / veces));
  return {
    titulo: `${veces} × ${minutos} min a ritmo umbral`,
    bloques: [
      trotar(300),
      principal(
        tandas('umbral', veces, { segundos: minutos * 60, ritmo: cerca(s.nivel.ritmo5, 1.06, 1.1) }, 120, 'trotando'),
      ),
      enfriar(),
    ],
  };
}

const aTrote = (s) => cerca(s.nivel.ritmo5, 1.28, 1.45);

function trote(s) {
  const minutos = Math.round(entre(12, 36, s.carga) * s.largo);
  const reps = (de, f) => parte(s.nivel[de], f);
  return {
    titulo: `Trote suave de ${minutos} min`,
    bloques: [
      principal(suave(minutos * 60, aTrote(s))),
      tandas('recta', 3, { segundos: 15 }, 45, 'caminando'),
      series('flexion', 1, reps('flexiones', 0.5), 30),
      series('abdominal', 1, reps('abdominales', 0.5), 0),
    ],
  };
}

const CIRCUITOS = [
  (s) => {
    const veces = 2 + Math.round(s.carga * 3);
    return {
      titulo: `${veces} rondas de 400 m y fuerza`,
      bloques: [
        principal(
          rondas(
            { veces },
            [
              { ej: 'flexion', reps: parte(s.nivel.flexiones, 0.3) },
              { ej: 'abdominal', reps: parte(s.nivel.abdominales, 0.3) },
              { ej: 'sentadilla', reps: 15 },
            ],
            { metros: 400, ritmo: cerca(s.nivel.ritmo5, 1, 1.07) },
          ),
        ),
      ],
    };
  },
  (s) => {
    const minutos = Math.round(entre(6, 15, s.carga));
    return {
      titulo: `Las rondas que alcances en ${minutos} min`,
      bloques: [
        principal(
          rondas({ minutos }, [
            tirar(s, 0.3),
            { ej: 'flexion', reps: parte(s.nivel.flexiones, 0.25) },
            { ej: 'sentadilla', reps: 12 },
          ]),
        ),
        descansar(90),
        apoyo(correr('intervalo', 800, cerca(s.nivel.ritmo5, 1.02, 1.1))),
      ],
    };
  },
  (s) => {
    const veces = 3 + Math.round(s.carga * 2);
    return {
      titulo: `${veces} rondas de burpees y swings`,
      bloques: [
        principal(
          rondas({ veces }, [
            { ej: 'burpee', reps: Math.round(entre(4, 9, s.carga)) },
            { ej: 'swing', reps: 12 },
            { ej: 'abdominal', reps: parte(s.nivel.abdominales, 0.3) },
          ]),
        ),
        descansar(120),
        apoyo(correr('intervalo', 800, cerca(s.nivel.ritmo5, 1.02, 1.1))),
      ],
    };
  },
  (s) => {
    const veces = 2 + Math.round(s.carga * 4);
    return {
      titulo: `1 km, ${veces} rondas y 1 km`,
      bloques: [
        principal(correr('intervalo', 1000, cerca(s.nivel.ritmo5, 1.04, 1.12))),
        apoyo(
          rondas({ veces }, [
            tirar(s, 0.25),
            { ej: 'flexion', reps: parte(s.nivel.flexiones, 0.2) },
            { ej: 'sentadilla', reps: 12 },
          ]),
        ),
        correr('intervalo', 1000, cerca(s.nivel.ritmo5, 1.04, 1.14)),
      ],
    };
  },
];

function circuito(s) {
  const { titulo, bloques } = CIRCUITOS[s.vuelta % CIRCUITOS.length](s);
  return { titulo, bloques: [trotar(270), ...bloques, enfriar()] };
}

/* ---------- medirse ---------- */

const metros = (s) => s.distancia * 1000;
const ritmoDe = (s) => [0.985, 1.015].map((f) => (s.nivel.carrera / s.distancia) * f);
const medirCarrera = (s) => ({ ...correr('prueba-de-carrera', metros(s), ritmoDe(s)), prueba: 'carrera', meta: s.nivel.carrera });
const medirFuerza = (s, pausa) => [
  alMaximo('flexion', 'flexiones', s.nivel.flexiones, 120),
  descansar(pausa),
  alMaximo('abdominal', 'abdominales', s.nivel.abdominales, 120),
  descansar(pausa),
  alMaximo('dominada', 'dominadas', Math.max(1, s.nivel.dominadas)),
];

const controlDeFuerza = (s) => ({ titulo: 'Control de fuerza', bloques: medirFuerza(s, 240) });
const controlDeCarrera = (s) => ({
  titulo: `Control de ${enMetros(metros(s))}`,
  bloques: [trotar(420), tandas('recta', 3, { segundos: 15 }, 45, 'caminando'), medirCarrera(s), enfriar()],
});
const activacion = (s) => ({
  titulo: 'Activación: 10 min y 3 rectas',
  bloques: [principal(suave(600, aTrote(s))), tandas('recta', 3, { segundos: 15 }, 45, 'caminando')],
});
const prueba = (s) => ({
  titulo: 'El día de la prueba',
  bloques: [...medirFuerza(s, 600), descansar(900), medirCarrera(s), enfriar()],
});

/* ---------- por qué toca cada una ---------- */

const PORQUE = {
  Empuje: 'Más flexiones y abdominales por minuto. Los saltos van primero, con las piernas frescas.',
  Tracción: 'Dominadas lejos del límite, que así progresan más, y fuerza de piernas para correr con menos esfuerzo.',
  Intervalos: 'Correr rápido a ratos es lo que más sube tu motor por minuto invertido.',
  Umbral: 'Sube el ritmo que puedes sostener sin ahogarte.',
  Suave: 'Construye el aguante que sostiene los últimos kilómetros. Debe sentirse fácil.',
  Circuito: 'Correr con brazos y abdomen cansados, para que ese cansancio no te sorprenda.',
  'Control de fuerza': 'Mide dónde estás. Con ese dato el plan se ajusta.',
  'Control de carrera': 'Corre como el día de la prueba. Con tu tiempo se ajustan los ritmos.',
  Activación: 'Despierta las piernas sin cansarlas. La forma ya está hecha.',
  Prueba: 'Para esto entrenaste. Sale como la practicaste.',
};

/** Las que son siempre iguales con equipo o sin él, y no tienen versión corta. */
export const ES_MEDICION = new Set(['Control de fuerza', 'Control de carrera', 'Prueba']);

const RECETAS = {
  Empuje: (s) => EMPUJE[s.vuelta % EMPUJE.length](s),
  Tracción: traccion,
  Intervalos: intervalos,
  Umbral: umbral,
  Suave: trote,
  Circuito: circuito,
  'Control de fuerza': controlDeFuerza,
  'Control de carrera': controlDeCarrera,
  Activación: activacion,
  Prueba: prueba,
};

const CALENTAMIENTO = {
  Empuje: ['flexion', '10 flexiones suaves'],
  Tracción: ['dominada', '2 dominadas suaves o 20 segundos colgado', '5 remos suaves bajo una mesa'],
  'Control de fuerza': ['flexion', '10 flexiones suaves y 10 sentadillas'],
  Prueba: ['flexion', '10 flexiones suaves y 5 minutos de trote'],
};

/**
 * Arma una sesión.
 * `situacion`: nivel esperado esa semana, carga (0 a 1), fase, distancia de la prueba y cuántas van de ese tipo.
 */
export function armarSesion(tipo, situacion) {
  const { titulo, bloques: todos } = RECETAS[tipo](situacion);
  // En la descarga se quitan las series accesorias: menos trabajo, con la misma intensidad.
  const bloques = situacion.fase === 'Descarga' ? todos.filter((b) => b.papel || b.que !== 'series') : todos;
  const con = CALENTAMIENTO[tipo] ? [calentar(...CALENTAMIENTO[tipo]), ...bloques] : bloques;
  const sin = con.map(cambiarSinEquipo);
  const cambia = !ES_MEDICION.has(tipo) && JSON.stringify(sin) !== JSON.stringify(con);
  return { tipo, titulo, bloques: con, sinEquipo: cambia ? sin : null, porque: PORQUE[tipo] };
}
