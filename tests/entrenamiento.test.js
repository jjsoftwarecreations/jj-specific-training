// El cronómetro, lo que se anota y las cuentas que salen de ahí.
import assert from 'node:assert/strict';
import test from 'node:test';
import { nucleo } from './apoyo.js';

const {
  Cronometro,
  alCerrar,
  compararMarcas,
  crearDemo,
  crearPlan,
  cumplimiento,
  logros,
  marcasDe,
  mejorMarca,
  mensajeDeHoy,
  minutosDe,
  motivos,
  pasosDe,
  racha,
  repeticionesTotales,
  resumenEnTexto,
  resumenSemana,
  resumirAnotado,
  semanasDeHabito,
  sumarDias,
} = await nucleo();

const T = Date.parse('2026-03-02T06:00:00Z');
const en = (segundos) => T + segundos * 1000;
const calentar = { que: 'calentar', ej: 'flexion', texto: '10 flexiones' };
const flexiones = { que: 'series', ej: 'flexion', veces: 3, reps: 10, descanso: 60 };

function reloj(bloques) {
  const crono = new Cronometro(pasosDe(bloques));
  crono.empezar(T);
  return crono;
}

/* ---------- cronómetro ---------- */

test('avisa a los tres segundos, a los diez del descanso y pasa solo', () => {
  const crono = reloj([calentar, flexiones]);
  const eventos = (desde, hasta) => {
    const lista = [];
    for (let n = desde * 5; n <= hasta * 5; n++) lista.push(...crono.avanzar(en(n / 5)).map((e) => e.segundo ?? e.que));
    return lista;
  };
  assert.deepEqual(eventos(0, 60), [3, 2, 1, 'paso']);
  assert.equal(crono.paso.nombre, 'Calienta');
  crono.hecho(en(80));
  crono.hecho(en(100)); // la primera serie
  assert.equal(crono.paso.clase, 'descanso');
  assert.deepEqual(eventos(100, 160), ['diez', 3, 2, 1, 'paso']);
  assert.equal(crono.paso.n, 2);
});

test('si el teléfono se duerme, recorre lo que ya se cumplió y se detiene donde hay que tocar', () => {
  const crono = reloj([{ que: 'trotar', segundos: 300 }, { que: 'tandas', ej: 'umbral', veces: 2, segundos: 120, ritmo: [300, 310], pausa: 60, como: 'trotando' }, flexiones]);
  const pasaron = crono.avanzar(en(3000)).filter((e) => e.que === 'paso').length;
  assert.equal(pasaron, 5, 'trote, umbral, pausa, umbral y pausa');
  assert.equal(crono.paso.clase, 'serie');
  assert.equal(crono.pasoDesde, en(300 + 120 + 60 + 120 + 60), 'el tiempo de la serie empieza cuando tocaba');
});

test('la pausa no cuenta y los segundos se pueden mover', () => {
  const crono = reloj([calentar, flexiones]);
  crono.pausar(en(20));
  assert.deepEqual(crono.avanzar(en(500)), []);
  assert.equal(crono.queda(en(500)), 40);
  crono.seguir(en(500));
  assert.equal(crono.total(en(510)), 30);
  crono.ajustar(15);
  assert.equal(crono.queda(en(510)), 45);
  crono.ajustar(-500);
  assert.equal(crono.dura, 5, 'nunca baja de cinco segundos');
});

test('volver repite el paso, o regresa al anterior si recién empezaba', () => {
  const crono = reloj([calentar, flexiones]);
  crono.saltar(en(10));
  crono.volver(en(12));
  assert.equal(crono.i, 0);
  crono.volver(en(40));
  assert.equal(crono.i, 0);
  assert.equal(crono.va(en(41)), 1);
});

test('un entrenamiento en pausa sigue igual después de cerrar la app', () => {
  const crono = reloj([calentar, flexiones]);
  crono.hecho(en(30));
  crono.hecho(en(70));
  crono.anotar({ reps: 9 });
  crono.hecho(en(95));
  crono.pausar(en(110));
  const otro = new Cronometro(crono.pasos, JSON.parse(JSON.stringify(crono.dato())));
  otro.seguir(en(9000));
  assert.equal(otro.paso.clase, 'descanso');
  assert.equal(otro.queda(en(9000)), 45);
  assert.equal(otro.total(en(9000)), 110);
  assert.equal(otro.anotado[2].reps, 9);
});

/* ---------- pasos y lo anotado ---------- */

test('no quedan dos pausas seguidas ni una pausa al final', () => {
  const pasos = pasosDe([flexiones, { que: 'descansar', segundos: 90 }, { ...flexiones, veces: 1 }, { que: 'enfriar' }]);
  assert.deepEqual(
    pasos.map((p) => p.segundos ?? p.reps),
    [10, 60, 10, 60, 10, 90, 10, 60],
  );
  assert.equal(pasos.at(-1).nombre, 'Enfría');
  assert.equal(minutosDe([flexiones]), Math.round((20 * 3 + 120) / 60));
});

test('suma repeticiones, marcas, rondas y kilómetros de lo que de verdad se hizo', () => {
  const pasos = pasosDe([
    flexiones,
    { que: 'series', ej: 'sentadilla-bulgara', veces: 1, reps: 8, descanso: 45 },
    { que: 'al máximo', ej: 'abdominal', prueba: 'abdominales', meta: 40, segundos: 120 },
    { que: 'rondas', minutos: 10, de: [{ ej: 'dominada', reps: 2 }, { ej: 'flexion', reps: 5 }] },
    { que: 'correr', ej: 'prueba-de-carrera', metros: 5000, ritmo: [300, 310], prueba: 'carrera', meta: 1525 },
  ]);
  const donde = (clase, n = 0) => pasos.findIndex((p, i) => p.clase === clase && pasos.slice(0, i).filter((x) => x.clase === clase).length === n);
  const anotado = {
    [donde('serie', 0)]: { hecho: true },
    [donde('serie', 1)]: { hecho: true, reps: 8 },
    [donde('serie', 2)]: { hecho: false }, // saltada
    [donde('serie', 3)]: { hecho: true },
    [donde('maximo')]: { hecho: true, reps: 43 },
    [donde('rondas')]: { hecho: true, rondas: 4 },
    [donde('correr')]: { hecho: true, segundos: 1511 },
  };
  assert.deepEqual(resumirAnotado(pasos, anotado), {
    reps: { flexion: 10 + 8 + 4 * 5, 'sentadilla-bulgara': 16, abdominal: 43, dominada: 8 },
    marcas: { abdominales: 43, carrera: 1511 },
    rondas: 4,
    km: 5,
  });
});

/* ---------- cuentas ---------- */

const meta = {
  desde: '2026-03-02',
  prueba: '2026-05-30',
  dias: 5,
  distancia: 5,
  ajustes: [],
  hoy: { carrera: 1700, flexiones: 20, abdominales: 25, dominadas: 3 },
  llegar: { carrera: 1500, flexiones: 40, abdominales: 45, dominadas: 8 },
};
const plan = crearPlan(meta);
/** Registra las primeras sesiones con esos estados: h(echa), c(orta), m(edias), n(o) o punto si quedó sin registrar. */
function registrar(estados) {
  const nombres = { h: 'hecha', c: 'corta', m: 'medias', n: 'no' };
  const registros = {};
  [...estados].forEach((letra, i) => {
    const { fecha, titulo, tipo } = plan.sesiones[i];
    if (letra !== '.') registros[fecha] = { estado: nombres[letra], titulo, tipo, hechaEl: fecha, minutos: 20, reps: { flexion: 30 }, ...(letra === 'n' && { motivo: 'tiempo' }) };
  });
  return registros;
}
const despuesDe = (n) => sumarDias(plan.sesiones[n - 1].fecha, 1);

test('cumplimiento y racha: media sesión vale la mitad y no corta la racha', () => {
  const registros = registrar('hhncmhh');
  const hoy = despuesDe(7);
  assert.equal(cumplimiento(plan, registros, hoy), 5.5 / 7);
  assert.deepEqual(racha(plan, registros, hoy), { actual: 4, mejor: 4 });
  assert.equal(racha(plan, registrar('hhhh.'), despuesDe(5)).actual, 0, 'sin registrar también corta');
});

test('la sesión de hoy no baja el cumplimiento mientras no se registre', () => {
  const hoy = plan.sesiones[3].fecha;
  assert.equal(cumplimiento(plan, registrar('hhh'), hoy), 1);
  assert.equal(racha(plan, registrar('hhh'), hoy).actual, 3);
});

test('el resumen de la semana y las semanas seguidas', () => {
  const registros = registrar('hhhhn' + 'hhhc.' + 'hh');
  const primera = resumenSemana(plan.semanas[0], registros);
  assert.equal(primera.planeadas, 5);
  assert.equal(primera.hechas, 4);
  assert.equal(primera.minutos, 80);
  assert.equal(semanasDeHabito(plan, registros, despuesDe(12)).seguidas, 2, 'la semana en curso no la corta');
});

test('las marcas anotadas y las de los controles se juntan en orden', () => {
  const control = plan.sesiones.find((s) => s.tipo === 'Control de carrera');
  const estado = {
    marcas: [{ fecha: '2026-02-28', carrera: 1700 }, { fecha: '2026-05-01', carrera: 1640 }],
    registros: { [control.fecha]: { estado: 'hecha', titulo: control.titulo, hechaEl: control.fecha, marcas: { carrera: 1630 } } },
  };
  assert.deepEqual(marcasDe(estado, 'carrera').map((m) => m.valor), [1700, 1630, 1640]);
  assert.equal(mejorMarca(marcasDe(estado, 'carrera'), 'carrera').valor, 1630);
  const [frase] = compararMarcas({ plan, estado, fecha: control.fecha });
  assert.match(frase, /^Carrera de 5 km: 27:10\. .*Mejoras 1 min 10 s sobre la del 28 feb\.$/);
});

test('repeticiones, motivos y metas chicas', () => {
  const registros = registrar('hhhhhhhhhhnn');
  assert.equal(repeticionesTotales(registros).flexiones, 360);
  assert.deepEqual(motivos(registros), [['tiempo', 2]]);
  const listas = logros(plan, { registros, marcas: [] }, despuesDe(12)).filter((l) => l.listo);
  assert.deepEqual(listas.map((l) => l.texto), ['10 sesiones hechas', '10 sesiones seguidas']);
});

test('los mensajes siguen lo que pasó', () => {
  const hoy = plan.sesiones[4].fecha;
  const decir = (estados) => mensajeDeHoy({ plan, registros: registrar(estados), hoy });
  assert.match(decir('hhnn'), /dos sesiones seguidas/);
  assert.match(decir('hhhn'), /Faltar un día/);
  assert.match(decir('hhh.'), /sin registrar/);
  const semana = registrar('hhhhh');
  assert.equal(alCerrar({ plan, registros: semana, hoy, fecha: hoy }), 'Semana 1 completa: 5 de 5.');
});

/* ---------- el ejemplo ---------- */

test('el ejemplo siempre cae a mitad del plan y con días buenos y malos', () => {
  for (const hoy of ['2026-01-01', '2026-07-19', '2027-12-31']) {
    const demo = crearDemo(hoy);
    const suPlan = crearPlan(demo.meta);
    assert.ok(suPlan.sesiones.filter((s) => s.fecha < hoy).every((s) => demo.registros[s.fecha]), hoy);
    assert.ok(Object.keys(demo.registros).every((f) => f < hoy), hoy);
    const cumple = cumplimiento(suPlan, demo.registros, hoy);
    assert.ok(cumple > 0.75 && cumple < 1, `${hoy}: ${cumple}`);
    const texto = resumenEnTexto({ plan: suPlan, estado: { ...demo, registros: demo.registros }, hoy });
    assert.doesNotMatch(texto, /undefined|NaN/);
    assert.match(texto, /Carrera de 5 km: .*Meta: 25:00/);
  }
});
