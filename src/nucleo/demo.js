// Datos inventados para mostrar la app: una persona a mitad de su plan, con días buenos y días perdidos.
// Las fechas se cuentan desde hoy, así que el ejemplo nunca se vence.
import { crearPlan } from './plan.js';
import { pasosDe, resumirAnotado } from './pasos.js';
import { limitar, lunes, sumarDias, ultimosDias } from './util.js';

const SEMANAS_ANTES = 9;
const SEMANAS_DESPUES = 7;

/** Azar que siempre se repite: el ejemplo sale igual cada vez. */
function azarFijo(semilla) {
  let s = semilla;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

const MOTIVOS = ['tiempo', 'trabajo', 'tiempo', 'clima', 'cansancio', 'tiempo', 'olvido'];
const NOTAS = ['Buen ritmo', 'Costó la última serie', 'Me sentí ligero', 'Con lluvia, pero salió'];

export function crearDemo(hoy) {
  const azar = azarFijo(20261222);
  const meta = {
    desde: sumarDias(lunes(hoy), -7 * SEMANAS_ANTES),
    prueba: sumarDias(lunes(hoy), 7 * SEMANAS_DESPUES + 5),
    dias: 6,
    distancia: 5,
    hoy: { carrera: 1725, flexiones: 21, abdominales: 27, dominadas: 3 },
    llegar: { carrera: 1500, flexiones: 45, abdominales: 50, dominadas: 8 },
  };

  const registros = {};
  const plan = crearPlan(meta);
  const pasadas = plan.sesiones.filter((s) => s.fecha < hoy);
  let faltas = 0;
  pasadas.forEach((sesion, i) => {
    const suerte = azar();
    // Las últimas seis salieron bien, para que la racha se vea.
    const reciente = i >= pasadas.length - 6;
    const falta = !reciente && suerte < 0.1 && !sesion.tipo.startsWith('Control');
    const estado = falta ? 'no' : !reciente && suerte < 0.16 ? 'medias' : suerte < 0.24 ? 'corta' : 'hecha';
    const comun = { estado, tipo: sesion.tipo, titulo: sesion.titulo, hechaEl: sesion.fecha };
    if (falta) {
      registros[sesion.fecha] = { ...comun, motivo: MOTIVOS[faltas++ % MOTIVOS.length] };
      return;
    }
    const parte = { hecha: 1, corta: 0.5, medias: 0.5 }[estado];
    const pasos = pasosDe(sesion.bloques);
    const { reps } = resumirAnotado(pasos, pasos.map((p) => ({ hecho: true, ...(p.clase === 'maximo' && { reps: p.meta }) })));
    registros[sesion.fecha] = {
      ...comun,
      minutos: Math.max(8, Math.round(sesion.minutos * parte + azar() * 3)),
      esfuerzo: limitar(Math.round((sesion.tipo === 'Suave' ? 3 : 6) + azar() * 3), 1, 10),
      reps: Object.fromEntries(Object.entries(reps).map(([id, n]) => [id, Math.round(n * parte)])),
      ...(sesion.km && { km: Math.round(sesion.km * parte * 10) / 10 }),
      ...(azar() < 0.12 && { nota: NOTAS[Math.floor(azar() * NOTAS.length)] }),
    };
  });

  // En los controles va un poco por delante en fuerza y casi justo en la carrera.
  plan.sesiones.forEach((sesion) => {
    const registro = registros[sesion.fecha];
    if (!registro || !sesion.tipo.startsWith('Control')) return;
    const { objetivo } = plan.controles.find((c) => c.fecha >= sesion.fecha);
    const { carrera, flexiones, abdominales, dominadas } = objetivo;
    registro.marcas =
      sesion.tipo === 'Control de carrera'
        ? { carrera: carrera - 9 }
        : { flexiones: flexiones + 2, abdominales: abdominales - 1, dominadas };
    registro.estado = 'hecha';
  });

  const habitos = {};
  for (const fecha of ultimosDias(hoy, 14).slice(0, -1))
    habitos[fecha] = ['ropa', 'sueno', 'agua', 'movilidad'].filter((_, i) => azar() < [0.8, 0.62, 0.9, 0.5][i]);
  habitos[hoy] = ['ropa'];

  return {
    meta,
    registros,
    marcas: [{ fecha: sumarDias(meta.desde, -2), ...meta.hoy }],
    habitos: { dias: habitos },
    esDemo: true,
  };
}
