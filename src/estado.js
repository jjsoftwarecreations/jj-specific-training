// Lo que está pasando ahora en la app. Las pantallas lo leen; solo las acciones lo cambian.
import { crearDemo } from './nucleo/demo.js';
import { crearPlan } from './nucleo/plan.js';
import { esAndroid, guardar as escribir, leer } from './nucleo/telefono.js';
import { dia } from './nucleo/util.js';

const HABITOS = [
  { id: 'ropa', texto: 'Dejé lista la ropa para mañana' },
  { id: 'sueno', texto: 'Dormí 7 horas o más' },
  { id: 'agua', texto: 'Tomé agua durante el día' },
  { id: 'movilidad', texto: 'Estiré 5 minutos' },
];

/** Lo que se guarda. Las sesiones no: el plan se vuelve a armar con la meta. */
export const vacio = () => ({
  version: 1,
  meta: null,
  registros: {}, // por fecha de la sesión
  marcas: [], // anotadas aparte: { fecha, carrera, flexiones, abdominales, dominadas }
  habitos: { lista: HABITOS, dias: {} },
  cargas: {}, // el último peso usado en cada ejercicio: { kilos, fecha }
  ajustes: { voz: true, pitidos: true, vibracion: true, tema: 'auto', equipo: 'con', avisoNoche: true, avisoDomingo: true },
  enCurso: null, // entrenamiento en pausa
  porRegistrar: null, // lo que midió el cronómetro y todavía no se confirma
  esDemo: false,
});

/** Completa lo que falte en un dato guardado o en una copia. Devuelve null si no es de esta app. */
export function sanear(dato) {
  if (!dato || typeof dato.registros !== 'object' || !Array.isArray(dato.marcas)) return null;
  const base = vacio();
  return {
    ...base,
    ...dato,
    ajustes: { ...base.ajustes, ...dato.ajustes },
    habitos: { ...base.habitos, ...dato.habitos },
  };
}

export const hoy = () => dia();

export const app = {
  // En la web abre con el ejemplo, para que se vea funcionando; en el teléfono empieza por la meta.
  datos: sanear(leer()) ?? (esAndroid ? vacio() : sanear(crearDemo(hoy()))),
  pestana: 'hoy',
  /** Páginas abiertas encima de la pestaña: { pagina, valor }. */
  pila: [],
  opcion: { equipo: null, corta: false },
  semanaAbierta: null,
  buscar: '',
  grafico: 'minutos',
};

export const guardar = () => escribir(app.datos);

let ultimo = {};
/** El plan de la meta actual. Se arma una vez y se vuelve a usar mientras la meta no cambie. */
export function plan() {
  const { meta } = app.datos;
  if (ultimo.meta !== meta) ultimo = { meta, plan: meta && crearPlan(meta) };
  return ultimo.plan;
}

/** Lo que casi todas las cuentas necesitan. */
export const situacion = () => ({ plan: plan(), registros: app.datos.registros, estado: app.datos, hoy: hoy() });
