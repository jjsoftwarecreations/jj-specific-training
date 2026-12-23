// El plan tiene que salir bien con cualquier meta, no solo con la del ejemplo.
import assert from 'node:assert/strict';
import test from 'node:test';
import { azarFijo, nucleo } from './apoyo.js';

const { DIAS_POR_SEMANA, DISTANCIAS, EJERCICIOS, SEMANAS, crearPlan, dia, diasEntre, kilometrosDe, minutosDe, pasosDe, revisarMeta, sumar, sumarDias, versionCorta } =
  await nucleo();

const HOY = '2026-03-04'; // un miércoles
const azar = azarFijo(7);
const entre = (a, b) => Math.round(a + azar() * (b - a));

/** Metas de todo tipo: de quien empieza de cero a quien ya compite. */
const METAS = [];
for (const dias of DIAS_POR_SEMANA)
  for (const distancia of DISTANCIAS)
    for (const semanas of [4, 7, 8, 12, 17, 24, 30]) {
      const carrera = entre(230, 480) * distancia;
      const [flexiones, abdominales, dominadas] = [entre(1, 60), entre(3, 70), entre(0, 18)];
      METAS.push({
        desde: HOY,
        prueba: sumarDias(HOY, (semanas - 1) * 7 + entre(-2, 4)),
        dias,
        distancia,
        enForma: azar() < 0.3,
        ajustes: [],
        hoy: { carrera, flexiones, abdominales, dominadas },
        llegar: {
          carrera: Math.round(carrera * (0.8 + azar() * 0.2)),
          flexiones: flexiones + entre(0, 30),
          abdominales: abdominales + entre(0, 30),
          dominadas: dominadas + entre(0, 8),
        },
      });
    }

const PLANES = METAS.map((meta) => ({ meta, plan: crearPlan(meta), nombre: `${meta.dias} días, ${meta.distancia} km, hasta el ${meta.prueba}` }));
const cadaSesion = (revisar) => {
  for (const { plan, nombre } of PLANES) for (const s of plan.sesiones) revisar(s, `${nombre}: ${s.fecha}, ${s.titulo}`, plan);
};
const esMedicion = (s) => s.tipo.startsWith('Control') || s.tipo === 'Prueba';
const ejerciciosDe = (bloques) => bloques.flatMap((b) => [b.ej, ...(b.de ?? []).map((e) => e.ej)]).filter(Boolean);

test('las metas de prueba son válidas', () => {
  for (const { meta, nombre } of PLANES) assert.deepEqual(revisarMeta(meta, HOY), {}, nombre);
});

test('hay una sesión por fecha, en orden, y la última es la prueba', () => {
  for (const { meta, plan, nombre } of PLANES) {
    const fechas = plan.sesiones.map((s) => s.fecha);
    assert.deepEqual(fechas, [...new Set(fechas)].sort(), nombre);
    assert.ok(fechas[0] >= meta.desde, nombre);
    assert.equal(fechas.at(-1), meta.prueba, nombre);
    assert.equal(plan.sesiones.at(-1).tipo, 'Prueba', nombre);
    for (const semana of plan.semanas) assert.ok(semana.sesiones.length <= meta.dias + 1, nombre);
  }
});

test('ninguna sesión sale vacía, eterna o con cantidades imposibles', () => {
  cadaSesion((s, donde) => {
    assert.ok(s.minutos >= 7 && s.minutos <= (esMedicion(s) ? 170 : 75), `${donde}: ${s.minutos} min`);
    for (const bloques of [s.bloques, s.sinEquipo].filter(Boolean)) {
      for (const id of ejerciciosDe(bloques)) assert.ok(EJERCICIOS[id], `${donde}: no existe ${id}`);
      for (const paso of pasosDe(bloques)) {
        assert.ok(Number.isInteger(paso.estimado) && paso.estimado > 0, `${donde}: ${paso.clase} de ${paso.estimado} s`);
        assert.ok(paso.aMano || paso.segundos > 0, `${donde}: ${paso.clase} no termina nunca`);
        for (const { reps } of [paso, ...(paso.lista ?? [])]) if (reps !== undefined) assert.ok(Number.isInteger(reps) && reps > 0, `${donde}: ${reps} repeticiones`);
      }
    }
  });
});

test('sin equipo no aparece nada que pida barra, pesas o cajón', () => {
  cadaSesion((s, donde) => {
    if (esMedicion(s)) return;
    for (const id of ejerciciosDe(s.sinEquipo ?? s.bloques)) assert.ok(!EJERCICIOS[id].sinEquipo, `${donde}: ${id}`);
  });
});

test('la versión corta cabe en unos diez minutos y siempre es más corta', () => {
  cadaSesion((s, donde) => {
    if (esMedicion(s)) return;
    for (const bloques of [s.bloques, s.sinEquipo].filter(Boolean)) {
      const corta = minutosDe(versionCorta(bloques));
      assert.ok(corta >= 3 && corta <= 14, `${donde}: ${corta} min`);
      assert.ok(corta <= minutosDe(bloques), donde);
    }
  });
});

test('ninguna carrera pasa en más de 10 % a la más larga de los últimos 30 días', () => {
  for (const { meta, plan, nombre } of PLANES) {
    plan.sesiones.forEach((s, i) => {
      if (esMedicion(s)) return;
      const recientes = plan.sesiones.slice(0, i).filter((x) => diasEntre(x.fecha, s.fecha) <= 30);
      const tope = Math.max(meta.distancia, ...recientes.map((x) => x.km)) * 1.1;
      assert.ok(s.km <= tope + 0.051, `${nombre}: ${s.titulo}, ${s.km} km de ${tope}`);
      assert.equal(s.km, kilometrosDe(s.bloques));
    });
  }
});

test('se llega descansado: día libre antes de medirse y menos trabajo al final', () => {
  for (const { meta, plan, nombre } of PLANES) {
    for (const { fecha } of plan.controles) assert.ok(!plan.porFecha.has(sumarDias(fecha, -1)), `${nombre}: ${fecha}`);
    if (plan.total < 8) continue;
    // Los últimos 14 días contra los 14 más cargados del plan.
    const minutosHasta = (fecha) =>
      sumar(plan.sesiones.filter((s) => !esMedicion(s) && s.fecha < fecha && diasEntre(s.fecha, fecha) <= 14), (s) => s.minutos);
    const queda = minutosHasta(meta.prueba) / Math.max(...plan.sesiones.map((s) => minutosHasta(s.fecha)));
    assert.ok(queda > 0.3 && queda < 0.85, `${nombre}: queda el ${Math.round(queda * 100)} %`);
  }
});

test('hay control cada cuatro semanas y la meta de cada uno queda entre hoy y la prueba', () => {
  for (const { meta, plan, nombre } of PLANES) {
    const esperados = Math.floor(Math.max(0, plan.total - 3) / 4);
    assert.equal(plan.controles.length, esperados + 1, nombre);
    let antes = { ...meta.hoy };
    for (const { objetivo } of plan.controles) {
      assert.ok(objetivo.carrera <= antes.carrera && objetivo.flexiones >= antes.flexiones, nombre);
      antes = objetivo;
    }
    assert.equal(antes.carrera, meta.llegar.carrera);
    assert.equal(antes.dominadas, meta.llegar.dominadas);
  }
});

test('la misma meta siempre da el mismo plan', () => {
  assert.deepEqual(crearPlan(METAS[20]).sesiones, crearPlan(structuredClone(METAS[20])).sesiones);
});

test('ajustar el plan cambia lo que viene, no lo que ya pasó', () => {
  const { meta, plan } = PLANES.find((p) => p.plan.total > 15 && p.meta.dias === 5);
  const [{ fecha, objetivo }] = plan.controles;
  const desde = sumarDias(fecha, 1);
  const nuevo = crearPlan({ ...meta, ajustes: [{ fecha: desde, marcas: { carrera: objetivo.carrera + 120 } }] });
  const partir = (p) => [p.sesiones.filter((s) => s.fecha < desde), p.sesiones.filter((s) => s.fecha >= desde)];
  const [[antes, despues], [antesNuevo, despuesNuevo]] = [partir(plan), partir(nuevo)];
  assert.deepEqual(antesNuevo, antes);
  assert.deepEqual(despuesNuevo.map((s) => s.fecha), despues.map((s) => s.fecha));
  const ritmo = (lista) => lista.flatMap((s) => s.bloques).find((b) => b.que === 'tandas' && b.ritmo).ritmo[0];
  assert.ok(ritmo(despuesNuevo) > ritmo(despues), 'los ritmos deben aflojar');
  assert.equal(nuevo.controles.at(-1).objetivo.carrera, meta.llegar.carrera);
});

test('una meta con errores dice qué corregir', () => {
  const bien = METAS[0];
  const errores = (cambio) => Object.keys(revisarMeta({ ...bien, ...cambio }, HOY));
  assert.deepEqual(errores({ prueba: '' }), ['prueba']);
  assert.deepEqual(errores({ prueba: sumarDias(HOY, 8) }), ['prueba']);
  assert.deepEqual(errores({ prueba: sumarDias(HOY, 7 * (SEMANAS.maximo + 1)) }), ['prueba']);
  assert.deepEqual(errores({ hoy: { ...bien.hoy, flexiones: null } }), ['flexiones']);
  assert.deepEqual(errores({ hoy: { ...bien.hoy, dominadas: NaN } }), ['dominadas']);
  assert.deepEqual(errores({ hoy: { ...bien.hoy, carrera: 60 } }), ['carrera']);
  assert.deepEqual(errores({ llegar: { ...bien.llegar, abdominales: 1 } }), ['abdominales']);
});

test('las fechas no se corren con el cambio de hora', () => {
  assert.equal(dia(new Date(2026, 0, 31, 23, 59)), '2026-01-31');
  assert.equal(sumarDias('2026-01-31', 1), '2026-02-01');
  assert.equal(diasEntre('2026-02-27', '2026-03-02'), 3);
  assert.equal(diasEntre('2026-10-20', '2026-11-10'), 21);
});
