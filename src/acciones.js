// Lo que puede hacer la persona. Cada acción cambia el estado y después se redibuja la pantalla;
// las que devuelven false ya actualizaron lo suyo y no hace falta.
import * as entrenar from './entrenar.js';
import { app, guardar, hoy, plan, sanear, situacion, vacio } from './estado.js';
import { resumenEnTexto } from './nucleo/consejos.js';
import { crearDemo } from './nucleo/demo.js';
import { revisarMeta } from './nucleo/plan.js';
import { pasosDe, resumirAnotado } from './nucleo/pasos.js';
import { PRUEBAS, racha, resumenSemana, semanaDe, vale } from './nucleo/registro.js';
import * as telefono from './nucleo/telefono.js';
import { cuantos, diasEntre, fechaLarga, numero, sumarDias } from './nucleo/util.js';
import { biblioteca } from './pantallas/tecnica.js';
import { metaEnEdicion } from './pantallas/meta.js';
import { bloquesElegidos } from './pantallas/piezas.js';
import { borrador } from './pantallas/registrar.js';

/* ---------- avisos y preguntas ---------- */

let ocultar;
export function avisar(texto) {
  const aviso = document.getElementById('aviso');
  aviso.textContent = texto;
  aviso.hidden = false;
  clearTimeout(ocultar);
  ocultar = setTimeout(() => (aviso.hidden = true), 3500);
}

/** `botones`: [acción, valor, texto, clase]. Cualquiera cierra la pregunta. */
function preguntar(titulo, texto, botones) {
  const dialogo = document.getElementById('dialogo');
  dialogo.querySelector('h2').textContent = titulo;
  dialogo.querySelector('p').textContent = texto;
  dialogo.querySelector('div').replaceChildren(
    ...botones.map(([accion, valor, etiqueta, clase = 'boton']) => {
      const boton = document.createElement('button');
      Object.assign(boton, { type: 'button', className: clase, textContent: etiqueta });
      Object.assign(boton.dataset, { accion, valor });
      return boton;
    }),
  );
  if (!dialogo.open) dialogo.showModal();
  return false;
}
export const cerrarPregunta = () => document.getElementById('dialogo').close();
const confirmar = (titulo, texto, accion, valor, etiqueta) =>
  preguntar(titulo, texto, [['nada', '', 'Cancelar'], [accion, valor, etiqueta, 'boton lleno']]);

/* ---------- ir de un lado a otro ---------- */

const abrir = (pagina, valor) => void app.pila.push({ pagina, valor, desde: scrollY });

function inicio() {
  app.pila = [];
  app.pestana = 'hoy';
}

/** Botón «atrás»: devuelve false cuando ya no hay a dónde volver. */
export function atras() {
  if (document.getElementById('dialogo').open) cerrarPregunta();
  else if (entrenar.abierto) ACCIONES.salirDelCronometro();
  else if (app.pila.length) {
    const { pagina, desde } = app.pila.pop();
    if (pagina === 'meta') app.meta = app.erroresDeMeta = null;
    app.volverA = desde;
  } else if (app.pestana !== 'hoy') inicio();
  else return false;
  return true;
}

/* ---------- guardar lo que se hizo ---------- */

/** Le pasa a Android lo que necesita para los avisos y para el widget. */
export function alGuardar() {
  if (!telefono.esAndroid || !app.datos.meta) return;
  const { plan: p, registros, hoy: fecha } = situacion();
  const { avisoNoche, avisoDomingo } = app.datos.ajustes;
  const semana = p.semanas[semanaDe(p, fecha) - 1];
  const r = resumenSemana(semana, registros);
  telefono.programarAvisos({
    noche: avisoNoche,
    domingo: avisoDomingo,
    hasta: p.meta.prueba,
    racha: racha(p, registros, fecha).actual,
    dias: Object.fromEntries(
      p.sesiones
        .filter((s) => s.fecha >= fecha)
        .map((s) => [s.fecha, { titulo: s.titulo, minutos: s.minutos, lista: Boolean(registros[s.fecha]) }]),
    ),
    resumen: {
      [sumarDias(semana.lunes, 6)]: `Semana ${r.numero}: ${r.hechas} de ${r.planeadas} sesiones, ${r.minutos} min, ${numero(r.km, 1)} km.`,
    },
  });
}

function salvar() {
  guardar();
  alGuardar();
}

const campo = (form, nombre) => form.elements[nombre]?.value.trim() ?? '';
const comoNumero = (texto) => (texto === '' ? null : Number(texto.replace(',', '.')));
const comoTiempo = (form, nombre) => {
  const [min, s] = [campo(form, `${nombre}.min`), campo(form, `${nombre}.s`)];
  return min === '' && s === '' ? null : Number(min) * 60 + Number(s);
};
const marcaEn = (form, prueba, nombre = prueba) =>
  PRUEBAS[prueba].enSegundos ? comoTiempo(form, nombre) : comoNumero(campo(form, nombre));

function marcasDelFormulario(form) {
  const marcas = {};
  for (const prueba of Object.keys(PRUEBAS)) {
    const valor = marcaEn(form, prueba);
    if (valor > 0) marcas[prueba] = valor;
  }
  return marcas;
}

/** Lo escrito en el formulario de registro, con lo que ya había medido el cronómetro. */
function leerRegistro(form) {
  const { fecha, estado } = form.dataset;
  const sesion = plan().porFecha.get(fecha);
  const antes = borrador(fecha);
  const comun = {
    estado,
    tipo: sesion.tipo,
    titulo: sesion.titulo,
    hechaEl: antes.hechaEl ?? (app.datos.porRegistrar?.fecha === fecha || fecha > hoy() ? hoy() : fecha),
    ...(campo(form, 'nota') && { nota: campo(form, 'nota') }),
    ...((estado === 'no' || estado === 'medias') && campo(form, 'motivo') && { motivo: campo(form, 'motivo') }),
  };
  if (estado === 'no') return comun;
  const marcas = marcasDelFormulario(form);
  const km = comoNumero(campo(form, 'km'));
  return {
    ...comun,
    minutos: comoNumero(campo(form, 'minutos')) || sesion.minutos,
    ...(km > 0 && { km }),
    ...(campo(form, 'esfuerzo') && { esfuerzo: Number(campo(form, 'esfuerzo')) }),
    ...(Object.keys(marcas).length && { marcas }),
    ...(antes.rondas && { rondas: antes.rondas }),
    reps: antes.reps ?? (estado === 'hecha' ? repeticionesDelPlan(sesion) : {}),
  };
}

/** Si se registra sin cronómetro, cuenta las repeticiones que traía la sesión. */
function repeticionesDelPlan(sesion) {
  const pasos = pasosDe(bloquesElegidos(sesion));
  return resumirAnotado(pasos, pasos.map(() => ({ hecho: true }))).reps;
}

function leerMeta(form) {
  const meta = metaEnEdicion();
  meta.prueba = campo(form, 'prueba');
  for (const cuando of ['hoy', 'llegar'])
    for (const prueba of Object.keys(PRUEBAS)) meta[cuando][prueba] = marcaEn(form, prueba, `${cuando}.${prueba}`);
  return meta;
}

/** Quien hizo ocho sesiones en las últimas tres semanas no necesita empezar de cero. */
const vieneEntrenando = () =>
  !app.datos.esDemo && Object.values(app.datos.registros).filter((r) => vale(r) && diasEntre(r.hechaEl, hoy()) <= 21).length >= 8;

export const FORMULARIOS = {
  registro(form) {
    const { fecha, estado } = form.dataset;
    if (estado === 'no' && !campo(form, 'motivo')) return void avisar('Elige qué te frenó.');
    app.datos.registros[fecha] = leerRegistro(form);
    if (app.datos.porRegistrar?.fecha === fecha) app.datos.porRegistrar = null;
    app.opcion.corta = false;
    salvar();
    app.pila = [{ pagina: 'cierre', valor: fecha }];
  },

  marca(form) {
    const marcas = marcasDelFormulario(form);
    if (!Object.keys(marcas).length) return void avisar('Escribe al menos una marca.');
    app.datos.marcas.push({ fecha: campo(form, 'fecha') || hoy(), ...marcas });
    app.datos.marcas.sort((a, b) => a.fecha.localeCompare(b.fecha));
    salvar();
    atras();
    avisar('Marca guardada.');
  },

  meta(form) {
    const meta = leerMeta(form);
    app.erroresDeMeta = revisarMeta(meta, hoy());
    if (Object.keys(app.erroresDeMeta).length) return void avisar('Revisa los datos marcados.');
    const enForma = vieneEntrenando();
    if (app.datos.esDemo) app.datos = { ...vacio(), ajustes: app.datos.ajustes };
    // Es un plan nuevo desde hoy: un entrenamiento a medias del anterior ya no tiene dónde ir.
    Object.assign(app.datos, { meta: { ...meta, desde: hoy(), enForma, ajustes: [] }, enCurso: null, porRegistrar: null });
    Object.assign(app, { meta: null, erroresDeMeta: null, semanaAbierta: null });
    salvar();
    inicio();
    avisar(`Listo: ${cuantos(plan().sesiones.length, 'sesión', 'sesiones')} hasta tu prueba.`);
  },
};

/* ---------- acciones ---------- */

const ajustar = (nombre, valor) => {
  app.datos.ajustes[nombre] = valor;
  salvar();
};

export const ACCIONES = {
  nada: () => {},
  inicio,
  atras,
  abrir,
  pestana(pestana) {
    app.pila = [];
    app.pestana = pestana;
    app.semanaAbierta = null;
  },
  verSesion: (fecha) => (fecha === hoy() && !app.pila.length && app.pestana === 'hoy' ? scrollTo(0, 0) : abrir('sesion', fecha)),
  verEjercicio: (id) => abrir('ejercicio', id),
  abrirEnlace: (url) => (telefono.abrirEnlace(url), false),
  abrirSemana(n) {
    const abierta = app.semanaAbierta ?? semanaDe(plan(), hoy());
    app.semanaAbierta = abierta === Number(n) ? 0 : Number(n);
  },

  // Cómo se ve o se hace la sesión
  elegirEquipo: (equipo) => void (app.opcion.equipo = equipo),
  elegirCorta: (corta) => void (app.opcion.corta = corta === 'si'),
  elegirGrafico: (grafico) => void (app.grafico = grafico),

  // Entrenar
  empezar(fecha) {
    const { enCurso } = app.datos;
    if (enCurso?.fecha === fecha) return entrenar.retomar();
    if (enCurso)
      return confirmar('Hay otro entrenamiento en pausa', 'Si empiezas este, el otro se descarta.', 'empezarIgual', fecha, 'Empezar este');
    return entrenar.empezar(fecha);
  },
  empezarIgual: entrenar.empezar,
  retomar: entrenar.retomar,
  hecho: entrenar.hecho,
  saltarPaso: entrenar.saltar,
  pasoAnterior: entrenar.anterior,
  pausar: entrenar.pausar,
  cambiarSonido() {
    const { ajustes } = app.datos;
    // Tres modos: voz y pitidos, solo pitidos, y silencio.
    const [voz, pitidos, texto] = ajustes.voz
      ? [false, true, 'Solo pitidos.']
      : ajustes.pitidos
        ? [false, false, 'Sin sonido.']
        : [true, true, 'Voz y pitidos.'];
    Object.assign(ajustes, { voz, pitidos });
    if (!voz) telefono.callar();
    guardar();
    avisar(texto);
  },
  salirDelCronometro() {
    if (!entrenar.abierto.crono.pausado) entrenar.pausar();
    preguntar('Entrenamiento en pausa', '¿Qué quieres hacer?', [
      ['seguirEntrenando', '', 'Seguir entrenando', 'boton lleno'],
      ['terminarAntes', '', 'Terminar y registrar'],
      ['dejarEnPausa', '', 'Dejarlo en pausa'],
      ['descartar', '', 'Descartar', 'enlace peligro'],
    ]);
  },
  seguirEntrenando: () => entrenar.abierto.crono.pausado && entrenar.pausar(),
  terminarAntes: () => void entrenar.terminar(false),
  dejarEnPausa() {
    entrenar.salvar();
    entrenar.cerrar();
    inicio();
  },
  descartar: entrenar.descartar,

  // Registrar
  registrar(valor) {
    const [fecha, estado] = valor.split(' ');
    abrir('registrar', { fecha, estado });
  },
  elegirEstado(estado, boton) {
    const pagina = app.pila.at(-1);
    pagina.valor = { fecha: pagina.valor.fecha, estado, escrito: { ...borrador(pagina.valor.fecha), ...leerRegistro(boton.closest('form')) } };
    if (estado === 'corta' || estado === 'medias') delete pagina.valor.escrito.minutos;
  },
  borrarRegistro: (fecha) => confirmar('¿Borrar este registro?', 'La sesión vuelve a quedar sin registrar.', 'borrarRegistroYa', fecha, 'Borrar'),
  borrarRegistroYa(fecha) {
    delete app.datos.registros[fecha];
    salvar();
    inicio();
    avisar('Registro borrado.');
  },
  borrarMarca: (i) => confirmar('¿Borrar esta marca?', 'No se puede deshacer.', 'borrarMarcaYa', i, 'Borrar'),
  borrarMarcaYa(i) {
    app.datos.marcas.splice(Number(i), 1);
    salvar();
  },
  habito(id) {
    const { dias } = app.datos.habitos;
    const hechos = dias[hoy()] ?? [];
    dias[hoy()] = hechos.includes(id) ? hechos.filter((h) => h !== id) : [...hechos, id];
    if (app.datos.ajustes.vibracion) telefono.vibrar('toque');
    guardar();
  },

  // La meta
  abrirMeta: () => abrir('meta'),
  metaDias(n, boton) {
    leerMeta(boton.closest('form')).dias = Number(n);
  },
  metaDistancia(n, boton) {
    leerMeta(boton.closest('form')).distancia = Number(n);
  },
  verEjemplo() {
    app.datos = sanear(crearDemo(hoy()));
    salvar();
    inicio();
  },
  /** Con las marcas de la semana de ese control, cambia lo que viene. Lo que ya pasó se queda igual. */
  ajustarPlan(fecha) {
    const { meta, registros } = app.datos;
    const { sesiones } = plan().semanas[semanaDe(plan(), fecha) - 1];
    const marcas = Object.assign({}, ...sesiones.map((s) => registros[s.fecha]?.marcas));
    app.datos.meta = { ...meta, ajustes: [...(meta.ajustes ?? []), { fecha: sumarDias(hoy(), 1), marcas }] };
    // Una sesión adelantada que quedó a medias también cambia: sus pasos ya no serían los mismos.
    if (app.datos.enCurso?.fecha > hoy()) app.datos.enCurso = null;
    salvar();
    avisar('Plan ajustado a tus marcas.');
  },

  // Ajustes
  cambiarAjuste(nombre) {
    ajustar(nombre, !app.datos.ajustes[nombre]);
    if (nombre.startsWith('aviso') && app.datos.ajustes[nombre]) telefono.pedirAvisos();
  },
  ajustarEquipo(equipo) {
    app.opcion.equipo = null;
    ajustar('equipo', equipo);
  },
  ajustarTema: (tema) => ajustar('tema', tema),
  probarSonido() {
    telefono.sonar('empieza');
    telefono.hablar('Flexiones. 12 repeticiones.');
    return false;
  },
  avisar() {
    ajustar('yaPregunto', true);
    telefono.pedirAvisos();
  },
  noAvisar: () => ajustar('yaPregunto', true),
  agregarHabito() {
    app.datos.habitos.lista = [...app.datos.habitos.lista, { id: `h${Date.now()}`, texto: 'Nuevo hábito' }];
    guardar();
  },
  quitarHabito(id) {
    app.datos.habitos.lista = app.datos.habitos.lista.filter((h) => h.id !== id);
    guardar();
  },

  // Los datos
  async compartir() {
    const como = await telefono.compartir(resumenEnTexto(situacion()));
    if (como === 'copiado') avisar('Resumen copiado.');
    return false;
  },
  exportar() {
    telefono.exportar(`JJ_Specific_Training_${hoy()}.json`, JSON.stringify({ app: 'jj-specific-training', fecha: hoy(), datos: app.datos }));
    return false;
  },
  importar: () => (telefono.importar(), false),
  cargarCopia() {
    app.datos = app.copia;
    app.copia = null;
    salvar();
    inicio();
    avisar('Copia cargada.');
  },
  borrarTodo: () => confirmar('¿Borrar todos tus datos?', 'Se pierden el plan, las sesiones y las marcas. Si dudas, guarda una copia antes.', 'borrarTodoYa', '', 'Borrar todo'),
  borrarTodoYa() {
    app.datos = { ...vacio(), ajustes: app.datos.ajustes };
    app.meta = null;
    salvar();
    inicio();
    avisar('Datos borrados.');
  },
};

/** Llega el texto de un archivo elegido por la persona. */
export function recibirCopia(texto) {
  let copia;
  try {
    copia = JSON.parse(texto);
  } catch {
    copia = null;
  }
  const datos = copia?.app === 'jj-specific-training' && sanear(copia.datos);
  if (!datos) return avisar('Ese archivo no es una copia de esta app.');
  app.copia = datos;
  return confirmar('¿Cargar esta copia?', `Es del ${fechaLarga(copia.fecha)}. Reemplaza lo que tienes ahora.`, 'cargarCopia', '', 'Cargar copia');
}

/** Campos que cambian mientras se escribe. */
export const CAMBIOS = {
  buscar(campoDeTexto) {
    app.buscar = campoDeTexto.value;
    document.getElementById('biblioteca').innerHTML = String(biblioteca());
  },
  habito({ dataset, value }) {
    app.datos.habitos.lista.find((h) => h.id === dataset.id).texto = value;
    guardar();
  },
};
