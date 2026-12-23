// Recorre la app ya armada (dist/index.html) como lo haría una persona, con el reloj en manos de la prueba.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { JSDOM, VirtualConsole } from 'jsdom';
import { nucleo } from './apoyo.js';

const pagina = readFileSync('dist/index.html', 'utf8');
const { crearDemo, crearPlan, dia, sumarDias } = await nucleo();
const HOY = dia();
const CLAVE = 'jj-specific-training';

/** Abre la app. `guardado` es lo que había en el teléfono; `puente` hace de Android. */
function abrir(t, { guardado, puente } = {}) {
  const errores = [];
  let adelanto = 0;
  const { window } = new JSDOM(pagina, {
    url: 'https://ejemplo.test/',
    runScripts: 'dangerously',
    virtualConsole: new VirtualConsole().on('jsdomError', (e) => errores.push(e.message)),
    beforeParse(w) {
      const ahora = w.Date.now;
      w.Date.now = () => ahora() + adelanto;
      w.scrollTo = () => {};
      w.matchMedia = () => ({ matches: true, addEventListener() {} });
      w.Element.prototype.scrollIntoView = () => {};
      w.HTMLDialogElement.prototype.showModal ??= function abre() {
        this.open = true;
      };
      w.HTMLDialogElement.prototype.close ??= function cierra() {
        this.open = false;
      };
      w.CSS = { escape: (s) => s.replace(/[^\w-]/g, '\\$&') };
      if (puente) w.Nativo = puente;
      if (guardado) w.localStorage.setItem(CLAVE, JSON.stringify(guardado));
    },
  });
  t.after(() => {
    window.close();
    assert.deepEqual(errores, []);
  });
  const d = window.document;
  const listo = () => new Promise((r) => setTimeout(r, 0));
  const visible = () => (d.getElementById('dialogo').open ? d.getElementById('dialogo') : d.getElementById('app'));
  return {
    window,
    d,
    texto: () => visible().textContent.replace(/\s+/g, ' '),
    aviso: () => d.getElementById('aviso').textContent,
    guardado: () => JSON.parse(window.localStorage.getItem(CLAVE)),
    async toca(texto) {
      const botones = [...visible().querySelectorAll('button')];
      const nombre = (b) => (b.textContent.trim() || b.getAttribute('aria-label')).replace(/\s+/g, ' ');
      const boton = botones.find((b) => nombre(b) === texto) ?? botones.find((b) => nombre(b).startsWith(texto));
      assert.ok(boton, `no está el botón «${texto}» en: ${visible().textContent.replace(/\s+/g, ' ').slice(0, 300)}`);
      if (boton.dataset.paso) boton.dispatchEvent(new window.Event('pointerdown', { bubbles: true }));
      else boton.click();
      window.dispatchEvent(new window.Event('pointerup'));
      await listo();
    },
    async escribe(nombre, valor) {
      const campo = d.querySelector(`[name="${nombre}"], #${CSS_ESCAPADO(nombre)}`);
      if (campo.type === 'radio') return d.querySelector(`[name="${nombre}"][value="${valor}"]`).click();
      campo.value = valor;
      campo.dispatchEvent(new window.Event('input', { bubbles: true }));
      await listo();
    },
    /** Deja pasar ese tiempo en el cronómetro. */
    async pasan(segundos) {
      adelanto += segundos * 1000;
      window.alTic();
      await listo();
    },
  };
}
const CSS_ESCAPADO = (s) => s.replace(/[^\w-]/g, '\\$&');

const sano = (app, donde) => assert.doesNotMatch(app.texto(), /undefined|NaN|\[object|null|false/, donde);

/** Un plan propio que empezó hace dos semanas, para que hoy haya sesión el día que sea. */
function propio(cambios = {}) {
  const meta = {
    desde: sumarDias(HOY, -14),
    prueba: sumarDias(HOY, 60),
    dias: 6,
    distancia: 5,
    ajustes: [],
    hoy: { carrera: 1700, flexiones: 20, abdominales: 25, dominadas: 3 },
    llegar: { carrera: 1500, flexiones: 40, abdominales: 45, dominadas: 8 },
  };
  return { version: 1, meta, registros: {}, marcas: [], habitos: {}, cargas: {}, ajustes: {}, ...cambios };
}
const planPropio = crearPlan(propio().meta);
/** La sesión más cercana de ese tipo, de hoy en adelante. */
const proxima = (tipo) => planPropio.sesiones.find((s) => s.fecha >= HOY && s.tipo === tipo);

async function irA(app, fecha) {
  await app.toca('Plan');
  const semana = planPropio.porFecha.get(fecha).semana;
  if (!app.d.querySelector(`.dias [data-valor="${fecha}"]`)) app.d.querySelector(`[data-accion="abrirSemana"][data-valor="${semana}"]`).click();
  await app.pasan(0);
  app.d.querySelector(`.dias [data-valor="${fecha}"]`).click();
  await app.pasan(0);
}

async function irAlPrimero(app, plan) {
  await app.toca('Plan');
  app.d.querySelector(`.dias [data-valor="${plan.sesiones[0].fecha}"]`).click();
  await app.pasan(0);
  app.d.querySelector('[data-accion="empezar"]').click();
  await app.pasan(5);
}

/** Hace la sesión entera: toca «hecho» cuando toca y deja correr lo demás. */
async function hacerTodo(app, { alContar = 0 } = {}) {
  for (let i = 0; i < 400 && app.d.querySelector('.cronometro'); i++) {
    sano(app, `paso ${i}`);
    const clase = app.d.querySelector('.cronometro').className;
    const contador = app.d.querySelector('.contar b');
    for (let n = 0; contador?.textContent === String(n) && n < alContar; n++) await app.toca(app.d.querySelector('.contar').textContent.trim());
    const manual = app.d.querySelector('[data-accion="hecho"]');
    if (manual && !clase.includes('fase-descanso') && !clase.includes('paso-minuto')) {
      await app.pasan(20);
      if (app.d.querySelector('.cronometro')) app.d.querySelector('[data-accion="hecho"]')?.click();
      await app.pasan(0);
    } else await app.pasan(30);
  }
  assert.ok(!app.d.querySelector('.cronometro'), 'el cronómetro no terminó');
}

test('la web abre con el ejemplo y ninguna pantalla muestra huecos', async (t) => {
  const app = abrir(t);
  assert.match(app.texto(), /Ejemplo con datos inventados/);
  for (const pestana of ['Hoy', 'Plan', 'Técnica', 'Marcas', 'Progreso']) {
    await app.toca(pestana);
    sano(app, pestana);
  }
  await app.toca('Hoy');
  await app.toca('Ajustes');
  sano(app, 'Ajustes');
});

test('cada sesión y cada ejercicio del ejemplo se pueden abrir', async (t) => {
  const app = abrir(t);
  const plan = crearPlan(crearDemo(HOY).meta);
  await app.toca('Plan');
  for (const semana of plan.semanas) {
    if (!app.d.querySelector(`.dias [data-valor="${semana.sesiones[0].fecha}"]`))
      app.d.querySelector(`[data-accion="abrirSemana"][data-valor="${semana.numero}"]`).click();
    await app.pasan(0);
    for (const { fecha, titulo } of semana.sesiones) {
      app.d.querySelector(`.dias [data-valor="${fecha}"]`).click();
      await app.pasan(0);
      assert.ok(app.texto().includes(titulo), fecha);
      sano(app, fecha);
      await app.toca('Volver');
    }
  }
  await app.toca('Técnica');
  for (const id of [...app.d.querySelectorAll('.ejercicio')].map((b) => b.dataset.valor)) {
    app.d.querySelector(`[data-valor="${id}"]`).click();
    await app.pasan(0);
    assert.match(app.texto(), /Cómo se hace/);
    sano(app, id);
    await app.toca('Volver');
  }
});

for (const [equipo, corta] of [['Con equipo', false], ['Sin equipo', false], ['Con equipo', true]])
  test(`se entrena con cada tipo de sesión, ${equipo.toLowerCase()}${corta ? ' y en versión corta' : ''}`, async (t) => {
    const app = abrir(t, { guardado: propio() });
    for (const tipo of new Set(planPropio.sesiones.filter((s) => s.fecha >= HOY).map((s) => s.tipo))) {
      const { fecha } = proxima(tipo);
      await irA(app, fecha);
      if (app.texto().includes('Con equipo')) await app.toca(equipo);
      if (corta && app.texto().includes('Corta,')) await app.toca('Corta');
      await app.toca(fecha > HOY ? 'Adelantarla hoy' : 'Empezar');
      await hacerTodo(app, { alContar: 5 });
      assert.match(app.texto(), /¿Qué tan duro fue\?/, tipo);
      await app.toca('Guardar');
      assert.match(app.texto(), /Sesión hecha/, tipo);
      sano(app, tipo);
      const registro = app.guardado().registros[fecha];
      assert.ok(['hecha', 'corta'].includes(registro.estado), `${tipo}: ${registro.estado}`);
      assert.equal(registro.hechaEl, HOY);
      await app.toca('Volver a Hoy');
    }
  });

test('un control de fuerza deja las marcas contadas con el dedo', async (t) => {
  const app = abrir(t, { guardado: propio() });
  const { fecha } = proxima('Control de fuerza');
  await irA(app, fecha);
  await app.toca('Adelantarla hoy');
  await hacerTodo(app, { alContar: 31 });
  assert.equal(app.d.querySelector('[name="flexiones"]').value, '31');
  await app.escribe('dominadas', '6');
  await app.toca('Guardar');
  assert.match(app.texto(), /Flexiones en 2 min: 31\./);
  assert.deepEqual(app.guardado().registros[fecha].marcas, { flexiones: 31, abdominales: 31, dominadas: 6 });
  await app.toca('Marcas');
  assert.match(app.texto(), /Flexiones en 2 min31/);
});

test('un control de carrera lejos de lo planeado ofrece ajustar el plan, y al hacerlo cambian los ritmos', async (t) => {
  const app = abrir(t, { guardado: propio() });
  const { fecha } = proxima('Control de carrera');
  await irA(app, fecha);
  await app.toca('Registrar');
  await app.escribe('carrera.min', '31');
  await app.escribe('carrera.s', '20');
  await app.toca('Guardar');
  assert.match(app.texto(), /Los ritmos te están quedando altos/);
  await app.toca('Ajustar');
  assert.equal(app.aviso(), 'Plan ajustado a tus marcas.');
  const { meta } = app.guardado();
  assert.deepEqual(meta.ajustes, [{ fecha: sumarDias(HOY, 1), marcas: { carrera: 1880 } }]);
  assert.doesNotMatch(app.texto(), /Los ritmos te están quedando altos/);
});

test('si la app se cierra al terminar, lo entrenado espera sin perderse', async (t) => {
  const app = abrir(t, { guardado: propio() });
  const { fecha } = proxima('Empuje');
  await irA(app, fecha);
  await app.toca(fecha > HOY ? 'Adelantarla hoy' : 'Empezar');
  await hacerTodo(app);
  const otra = abrir(t, { guardado: app.guardado() });
  await otra.toca('Falta guardar tu último entrenamiento');
  await otra.toca('Guardar');
  const { registros, porRegistrar } = otra.guardado();
  assert.ok(Object.values(registros[fecha].reps).some((n) => n > 10));
  assert.equal(porRegistrar, null);
});

test('un entrenamiento en pausa se retoma después de cerrar la app', async (t) => {
  const app = abrir(t, { guardado: propio() });
  const { fecha } = proxima('Tracción');
  await irA(app, fecha);
  await app.toca(fecha > HOY ? 'Adelantarla hoy' : 'Empezar');
  await app.pasan(61);
  await app.toca('Listo, seguir');
  await app.toca('Una repetición más');
  await app.toca('Salir');
  await app.toca('Dejarlo en pausa');
  const { reloj } = app.guardado().enCurso;

  const otra = abrir(t, { guardado: app.guardado() });
  await otra.toca('Tienes un entrenamiento en pausa');
  assert.equal(otra.guardado().enCurso.reloj.i, reloj.i);
  assert.deepEqual(otra.guardado().enCurso.reloj.anotado, reloj.anotado);
  await otra.toca('Salir');
  await otra.toca('Descartar');
  assert.equal(otra.guardado().enCurso, null);
});

test('no poder también se registra, con el motivo, y se puede corregir', async (t) => {
  const app = abrir(t, { guardado: propio() });
  const ayer = planPropio.sesiones.filter((s) => s.fecha < HOY).at(-1);
  await irA(app, ayer.fecha);
  await app.toca('Registrar');
  await app.toca('No pude');
  await app.toca('Guardar');
  assert.equal(app.aviso(), 'Elige qué te frenó.');
  await app.escribe('motivo', 'clima');
  await app.escribe('nota', 'Llovió <b>toda</b> la tarde');
  await app.toca('Guardar');
  assert.match(app.texto(), /Queda anotado.*se hace en casa/);
  await app.toca('Volver a Hoy');
  await irA(app, ayer.fecha);
  assert.match(app.texto(), /No la hiciste.*Clima\..*Llovió <b>toda<\/b> la tarde/);
  await app.toca('Editar registro');
  await app.toca('Hecha');
  assert.equal(app.d.querySelector('[name="nota"]').value, 'Llovió <b>toda</b> la tarde');
  await app.toca('Borrar registro');
  await app.toca('Borrar');
  assert.deepEqual(app.guardado().registros, {});
});

test('poner la meta reemplaza el ejemplo; cambiarla conserva lo registrado', async (t) => {
  const app = abrir(t);
  await app.toca('Poner mi meta');
  await app.toca('Armar mi plan');
  assert.match(app.texto(), /Escribe tu marca de hoy y tu meta/);
  await app.toca('3 km');
  await app.toca('4');
  await app.escribe('prueba', sumarDias(HOY, 70));
  const marcas = { 'hoy.carrera.min': 15, 'hoy.carrera.s': 40, 'llegar.carrera.min': 14, 'llegar.carrera.s': 5, 'hoy.flexiones': 18, 'llegar.flexiones': 35, 'hoy.abdominales': 25, 'llegar.abdominales': 40, 'hoy.dominadas': 0, 'llegar.dominadas': 4 };
  for (const [campo, valor] of Object.entries(marcas)) await app.escribe(campo, valor);
  await app.toca('Armar mi plan');
  assert.match(app.aviso(), /^Listo: \d+ sesiones hasta tu prueba\.$/);
  const guardado = app.guardado();
  assert.equal(guardado.esDemo, false);
  assert.deepEqual(guardado.registros, {});
  assert.deepEqual(guardado.meta.hoy, { carrera: 940, flexiones: 18, abdominales: 25, dominadas: 0 });
  assert.equal(guardado.meta.distancia, 3);
  assert.doesNotMatch(app.texto(), /inventados/);
  for (const pestana of ['Plan', 'Marcas', 'Progreso']) {
    await app.toca(pestana);
    sano(app, pestana);
  }

  // Cambiarla con un entrenamiento a medias tampoco rompe nada.
  const { fecha } = crearPlan(guardado.meta).sesiones[0];
  const registros = { [fecha]: { estado: 'hecha', titulo: 'Una', tipo: 'Suave', hechaEl: fecha, minutos: 20, reps: {} } };
  const otra = abrir(t, { guardado: { ...guardado, registros } });
  await irAlPrimero(otra, crearPlan(guardado.meta));
  await otra.toca('Salir');
  await otra.toca('Dejarlo en pausa');
  await otra.toca('Plan');
  await otra.toca('Faltan');
  assert.equal(otra.d.querySelector('[name="hoy.flexiones"]').value, '18');
  await otra.escribe('prueba', sumarDias(HOY, 90));
  await otra.toca('Armar mi plan');
  assert.deepEqual(otra.guardado().registros, registros);
  assert.equal(otra.guardado().meta.prueba, sumarDias(HOY, 90));
  assert.equal(otra.guardado().enCurso, null);
  sano(otra, 'Hoy, después de cambiar la meta');
});

test('la copia guarda la meta y todo lo demás, y una que no es de la app se rechaza', async (t) => {
  let copia;
  const guardado = propio({ registros: { [planPropio.sesiones[0].fecha]: { estado: 'hecha', titulo: 'Una', tipo: 'Suave', hechaEl: HOY, minutos: 20, reps: {} } } });
  const puente = { leer: (cual) => (cual === 'estado' ? JSON.stringify(guardado) : null), guardar: () => true, exporta: (nombre, texto) => (copia = texto), permisoAvisos: () => true, noche: () => false };
  const app = abrir(t, { puente });
  await app.toca('Ajustes');
  await app.toca('Guardar una copia');

  const otra = abrir(t);
  otra.window.alImportar('{"cualquier":"cosa"}');
  assert.equal(otra.aviso(), 'Ese archivo no es una copia de esta app.');
  otra.window.alImportar(copia);
  assert.match(otra.texto(), /¿Cargar esta copia\?/);
  await otra.toca('Cargar copia');
  assert.deepEqual(otra.guardado().meta, guardado.meta);
  assert.deepEqual(otra.guardado().registros, guardado.registros);
});

test('en Android empieza por la meta y le pasa al teléfono los avisos de los días que faltan', async (t) => {
  const vacio = abrir(t, { puente: { leer: () => null, guardar: () => true, noche: () => false } });
  assert.match(vacio.texto(), /Te armo el plan completo hasta ese día/);
  await vacio.toca('Ver un ejemplo');
  assert.doesNotMatch(vacio.texto(), /Te armo el plan/);

  const avisos = [];
  abrir(t, { puente: { leer: () => JSON.stringify(propio()), guardar: () => true, noche: () => false, avisos: (dato) => avisos.push(JSON.parse(dato)) } });
  const { dias, noche } = avisos.at(-1);
  assert.equal(noche, true);
  assert.deepEqual(Object.keys(dias), planPropio.sesiones.filter((s) => s.fecha >= HOY).map((s) => s.fecha));
});

test('los hábitos se marcan, se editan y se quitan', async (t) => {
  const app = abrir(t, { guardado: propio() });
  await app.toca('Tomé agua');
  assert.deepEqual(app.guardado().habitos.dias[HOY], ['agua']);
  await app.toca('Ajustes');
  await app.toca('Quitar «Estiré 5 minutos»');
  await app.toca('Agregar un hábito');
  const nuevo = [...app.d.querySelectorAll('.editar-habitos input')].at(-1);
  nuevo.value = 'Leer 10 páginas';
  nuevo.dispatchEvent(new app.window.Event('input', { bubbles: true }));
  await app.toca('Volver');
  assert.match(app.texto(), /Leer 10 páginas/);
  assert.doesNotMatch(app.texto(), /Estiré/);
});
