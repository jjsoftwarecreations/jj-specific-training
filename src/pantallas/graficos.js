// Gráficos en SVG. Todos se pueden leer tocando, con las flechas del teclado o en una tabla.
import { crudo, diasEntre, fechaCorta, html, limitar, mesCorto, numero, sumarDias } from '../nucleo/util.js';

const corto = (n) => Math.round(n * 10) / 10;
const ANCHO = 340;
let siguiente = 0;
/** Gráficos en pantalla: cómo encontrar el dato bajo el dedo y cómo leerlo. */
const enPantalla = new Map();
export const olvidarGraficos = () => enPantalla.clear();

/** Divisiones redondas para un eje: 0, 50, 100… o cada 15, 30 o 60 segundos si es tiempo. */
function divisiones(minimo, maximo, enSegundos) {
  const rango = maximo - minimo || 1;
  const base = 10 ** Math.floor(Math.log10(rango / 4));
  const pasos = enSegundos ? [15, 30, 60, 120, 300, 600] : [1, 2, 5, 10].map((n) => n * base);
  const paso = pasos.find((p) => rango / p <= 5) ?? pasos.at(-1);
  const lista = [];
  for (let v = Math.ceil(minimo / paso) * paso; v <= maximo + 1e-9; v += paso) lista.push(v);
  return lista;
}

const tabla = (columnas, filas) => html`
  <details class="tabla">
    <summary>Ver tabla</summary>
    <div class="rueda">
      <table>
        <thead><tr>${columnas.map((c) => html`<th>${c}</th>`)}</tr></thead>
        <tbody>${filas.map((fila) => html`<tr>${fila.map((c) => html`<td>${c}</td>`)}</tr>`)}</tbody>
      </table>
    </div>
  </details>`;

function marco({ titulo, detalle, leyenda, lectura, dibujo, alto, columnas, filas, id }) {
  return html`
    <figure class="grafico" data-grafico="${id}">
      <figcaption><h3>${titulo}</h3>${detalle && html`<p>${detalle}</p>`}</figcaption>
      ${leyenda && html`<div class="leyenda">${leyenda.map(([clase, texto]) => html`<span><i class="${clase}"></i>${texto}</span>`)}</div>`}
      <p class="lectura" aria-live="polite">${lectura}</p>
      <svg viewBox="0 0 ${ANCHO} ${alto}" tabindex="0" role="img" aria-label="${titulo}">${crudo(dibujo)}</svg>
      ${tabla(columnas, filas)}
    </figure>`;
}

const rejilla = (valores, y, ver, izquierda) =>
  valores
    .map(
      (v) =>
        `<path class="rejilla" d="M${izquierda} ${corto(y(v))}H${ANCHO}"/><text x="${izquierda - 5}" y="${corto(y(v) + 3.5)}" text-anchor="end">${ver(v)}</text>`,
    )
    .join('');

/** Columnas por semana: lo planeado detrás, en claro, y lo hecho delante. */
export function columnas({ titulo, datos, actual, unidad }) {
  const id = ++siguiente;
  const [alto, izquierda, abajo, arriba] = [156, 30, 20, 8];
  const tope = Math.max(1, ...datos.map((d) => Math.max(d.plan, d.hecho)));
  const ejes = divisiones(0, tope);
  const paso = (ANCHO - izquierda) / datos.length;
  const ancho = Math.min(24, paso - 2);
  const y = (v) => arriba + (alto - arriba - abajo) * (1 - v / tope);
  const columna = (i, valor, clase, parte) => {
    if (!valor) return '';
    const w = ancho * parte;
    const x = izquierda + i * paso + (paso - w) / 2;
    const h = alto - abajo - y(valor);
    const r = Math.min(4, w / 2, h);
    return `<path class="${clase}" d="M${corto(x)} ${alto - abajo}v${corto(r - h)}q0 ${-r} ${r} ${-r}h${corto(w - 2 * r)}q${r} 0 ${r} ${r}V${alto - abajo}Z"/>`;
  };
  const cada = datos.length > 14 ? 4 : datos.length > 8 ? 2 : 1;
  const leer = (i) => `Semana ${i + 1}: ${numero(datos[i].hecho, 1)} de ${numero(datos[i].plan, 1)} ${unidad}`;
  enPantalla.set(String(id), {
    cuantos: datos.length,
    en: (x) => limitar(Math.floor((x - izquierda) / paso), 0, datos.length - 1),
    x: (i) => izquierda + (i + 0.5) * paso,
    leer,
  });
  return marco({
    id,
    titulo,
    alto,
    leyenda: [['cuadro hecho', 'Hecho'], ['cuadro planeado', 'Plan']],
    lectura: `${leer(actual - 1)}. Toca otra barra para verla.`,
    dibujo:
      rejilla(ejes, y, (v) => numero(v), izquierda) +
      datos.map((d, i) => columna(i, d.plan, 'planeado', 1) + columna(i, d.hecho, 'hecho', 0.62)).join('') +
      datos
        .map((_, i) => (i % cada ? '' : `<text x="${corto(izquierda + (i + 0.5) * paso)}" y="${alto - 6}" text-anchor="middle">${i + 1}</text>`))
        .join('') +
      `<path class="cursor" d="M0 ${arriba}V${alto - abajo}" hidden/>`,
    columnas: ['Semana', 'Plan', 'Hecho'],
    filas: datos.map((d, i) => [i + 1, `${numero(d.plan, 1)} ${unidad}`, `${numero(d.hecho, 1)} ${unidad}`]),
  });
}

/**
 * Marcas en el tiempo, contra las metas de cada control.
 * `alReves`: el número más bajo va arriba, como en la carrera, donde menos es mejor.
 */
export function linea({ titulo, detalle, marcas, metas, desde, hasta, ver, enSegundos, alReves }) {
  const id = ++siguiente;
  const [alto, izquierda, derecha, abajo, arriba] = [172, 38, 14, 20, 16];
  const valores = [...marcas, ...metas].map((m) => m.valor);
  const margen = (Math.max(...valores) - Math.min(...valores) || 1) * 0.12;
  const [minimo, maximo] = [Math.min(...valores) - margen, Math.max(...valores) + margen];
  const dias = Math.max(1, diasEntre(desde, hasta));
  const x = (fecha) => izquierda + ((ANCHO - izquierda - derecha) * diasEntre(desde, fecha)) / dias;
  const y = (v) => {
    const t = (v - minimo) / (maximo - minimo);
    return arriba + (alto - arriba - abajo) * (alReves ? t : 1 - t);
  };
  const camino = (lista) => `M${lista.map((m) => `${corto(x(m.fecha))} ${corto(y(m.valor))}`).join('L')}`;
  const puntos = (lista, clase, radio) =>
    lista.map((m) => `<circle class="${clase}" cx="${corto(x(m.fecha))}" cy="${corto(y(m.valor))}" r="${radio}"/>`).join('');
  const meses = [];
  for (let f = desde; f <= hasta; f = sumarDias(f, 1))
    if (f.endsWith('-01') && x(f) > izquierda + 8 && x(f) < ANCHO - derecha - 8)
      meses.push(`<text x="${corto(x(f))}" y="${alto - 6}" text-anchor="middle">${mesCorto(f)}</text>`);
  const etiqueta = (m, clase) => {
    const alFinal = x(m.fecha) > ANCHO - 60;
    return `<text class="${clase}" x="${corto(x(m.fecha) + (alFinal ? 6 : 0))}" y="${corto(y(m.valor) - 9)}" text-anchor="${alFinal ? 'end' : 'middle'}">${ver(m.valor)}</text>`;
  };

  const todos = [...marcas.map((m) => ({ ...m, esMarca: true })), ...metas].sort((a, b) => a.fecha.localeCompare(b.fecha));
  const leer = (i) => {
    const m = todos[i];
    return m.esMarca ? `${ver(m.valor)}, el ${fechaCorta(m.fecha)}` : `${ver(m.valor)} es la meta del ${fechaCorta(m.fecha)}`;
  };
  const cerca = (px) => todos.reduce((mejor, m, i) => (Math.abs(x(m.fecha) - px) < Math.abs(x(todos[mejor].fecha) - px) ? i : mejor), 0);
  enPantalla.set(String(id), { cuantos: todos.length, en: cerca, x: (i) => x(todos[i].fecha), leer });

  const ultima = marcas.at(-1);
  return marco({
    id,
    titulo,
    detalle,
    alto,
    leyenda: [['punto hecho', 'Tus marcas'], ['punto meta', 'Metas de los controles']],
    lectura: ultima ? `Última: ${leer(todos.findIndex((m) => m.esMarca && m.fecha === ultima.fecha))}` : `Aún sin medir. ${leer(0)}`,
    dibujo:
      rejilla(divisiones(minimo, maximo, enSegundos), y, ver, izquierda) +
      meses.join('') +
      `<path class="linea-meta" d="${camino(metas)}"/>${puntos(metas, 'punto-meta', 3.4)}` +
      (marcas.length > 1 ? `<path class="linea-hecha" d="${camino(marcas)}"/>` : '') +
      puntos(marcas, 'punto-hecho', 4.6) +
      (ultima ? etiqueta(ultima, 'valor') : '') +
      etiqueta(metas.at(-1), '') +
      `<path class="cursor" d="M0 ${arriba}V${alto - abajo}" hidden/>`,
    columnas: ['Fecha', '', 'Valor'],
    filas: todos.map((m) => [fechaCorta(m.fecha), m.esMarca ? 'Marca' : 'Meta', ver(m.valor)]),
  });
}

/** Barras horizontales con su cuenta. */
export function barras(titulo, datos) {
  const tope = Math.max(...datos.map(([, n]) => n));
  return html`
    <figure class="grafico">
      <figcaption><h3>${titulo}</h3></figcaption>
      <ul class="barras">
        ${datos.map(([texto, n]) => html`<li><span>${texto}</span><i style="--parte:${n / tope}"></i><b>${n}</b></li>`)}
      </ul>
    </figure>`;
}

/**
 * La ruta: de la marca de hoy a la meta, pasando por cada control.
 * `avance` va de 0 a 1 y dice por dónde va la persona.
 */
export function ruta({ puntos, avance, hoy, ver, seMueve }) {
  const alto = 96;
  const [inicio, fin] = [puntos[0], puntos.at(-1)];
  const dias = Math.max(1, diasEntre(inicio.fecha, fin.fecha));
  const x = (fecha) => 12 + ((ANCHO - 24) * diasEntre(inicio.fecha, fecha)) / dias;
  const y = (v) => 16 + ((alto - 40) * (v - fin.valor)) / (inicio.valor - fin.valor || 1);
  const camino = puntos.map((p) => [x(p.fecha), y(p.valor)]);
  const d = `M${camino.map((p) => p.map(corto).join(' ')).join('L')}`;

  const hasta = 12 + (ANCHO - 24) * limitar(avance, 0, 1);
  const i = Math.max(1, camino.findIndex((p) => p[0] >= hasta - 0.01));
  const [a, b] = [camino[i - 1], camino[i]];
  const t = b[0] === a[0] ? 1 : (hasta - a[0]) / (b[0] - a[0]);
  const aqui = [hasta, a[1] + (b[1] - a[1]) * t];
  const giro = (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;
  const recorrido = [...camino.slice(0, i), aqui];
  return crudo(`
    <svg class="ruta${seMueve ? ' se-mueve' : ''}" viewBox="0 0 ${ANCHO} ${alto}" role="img" aria-label="Tu ruta hasta la meta">
      <path class="por-hacer" d="${d}"/>
      <path class="recorrido" pathLength="1" d="M${recorrido.map((p) => p.map(corto).join(' ')).join('L')}"/>
      ${puntos
        .slice(1)
        .map((p, n) => {
          const [px, py] = camino[n + 1].map(corto);
          const final = n === puntos.length - 2;
          return `<circle class="parada${p.fecha < hoy ? ' pasada' : ''}" cx="${px}" cy="${py}" r="${final ? 5.5 : 4}"/><text x="${final ? ANCHO - 4 : px}" y="${corto(py + 18)}" text-anchor="${final ? 'end' : 'middle'}">${ver(p.valor)}</text>`;
        })
        .join('')}
      <g transform="translate(${aqui.map(corto).join(' ')}) rotate(${corto(giro)})"><path class="flecha" d="M-8-6 11 0-8 6-4.5 0Z"/></g>
    </svg>`);
}

/* ---------- leer un gráfico con el dedo o el teclado ---------- */

function mostrar(figura, i) {
  const grafico = enPantalla.get(figura.dataset.grafico);
  grafico.elegido = i;
  figura.querySelector('.lectura').textContent = grafico.leer(i);
  const cursor = figura.querySelector('.cursor');
  cursor.removeAttribute('hidden');
  cursor.setAttribute('transform', `translate(${corto(grafico.x(i))})`);
}

export function tocarGrafico(evento) {
  const svg = evento.target.closest?.('.grafico > svg');
  if (!svg) return;
  const figura = svg.parentElement;
  const { left, width } = svg.getBoundingClientRect();
  mostrar(figura, enPantalla.get(figura.dataset.grafico).en(((evento.clientX - left) / width) * ANCHO));
}

/** Devuelve true si la tecla movió la lectura. */
export function teclaEnGrafico(tecla) {
  const figura = document.activeElement?.closest?.('.grafico');
  const paso = { ArrowRight: 1, ArrowLeft: -1 }[tecla];
  if (!figura || !paso || document.activeElement.tagName !== 'svg') return false;
  const { elegido = -1, cuantos } = enPantalla.get(figura.dataset.grafico);
  mostrar(figura, limitar(elegido + paso, 0, cuantos - 1));
  return true;
}
