// Lleva el tiempo de un entrenamiento. No sabe nada de la pantalla: recibe la hora y dice qué pasó.

export class Cronometro {
  /** `dato` viene de `dato()`, para retomar un entrenamiento que quedó en pausa. */
  constructor(pasos, dato) {
    this.pasos = pasos;
    Object.assign(
      this,
      { i: 0, empezo: 0, pasoDesde: 0, ajuste: 0, pausado: 0, enPausa: 0, anotado: {}, termino: 0 },
      dato,
    );
    this.ultimoAviso = null;
  }

  dato() {
    const { i, empezo, pasoDesde, ajuste, pausado, enPausa, anotado, termino } = this;
    return { i, empezo, pasoDesde, ajuste, pausado, enPausa, anotado, termino };
  }

  empezar(ahora) {
    this.empezo = this.pasoDesde = ahora;
  }

  get paso() {
    return this.pasos[this.i];
  }

  /** Segundos que dura el paso, con lo que la persona haya sumado o quitado. */
  get dura() {
    return this.paso?.segundos ? this.paso.segundos + this.ajuste : null;
  }

  /** Segundos que lleva este paso. */
  va(ahora) {
    return ((this.pausado || ahora) - this.pasoDesde) / 1000;
  }

  queda(ahora) {
    return this.dura === null ? null : this.dura - this.va(ahora);
  }

  /** Segundos de entrenamiento, sin contar las pausas. */
  total(ahora) {
    return ((this.termino || this.pausado || ahora) - this.empezo - this.enPausa) / 1000;
  }

  pausar(ahora) {
    if (!this.pausado && !this.termino) this.pausado = ahora;
  }

  seguir(ahora) {
    if (!this.pausado) return;
    const parado = ahora - this.pausado;
    this.pasoDesde += parado;
    this.enPausa += parado;
    this.pausado = 0;
  }

  ajustar(segundos) {
    if (this.dura === null) return;
    this.ajuste = Math.max(this.ajuste + segundos, 5 - this.paso.segundos);
    this.ultimoAviso = null;
  }

  anotar(dato, i = this.i) {
    this.anotado[i] = { ...this.anotado[i], ...dato };
  }

  ir(i, ahora) {
    this.seguir(ahora);
    Object.assign(this, { i, pasoDesde: ahora, ajuste: 0, ultimoAviso: null });
    if (i >= this.pasos.length) this.termino = ahora;
  }

  /** Da el paso por hecho y sigue. */
  hecho(ahora) {
    this.anotar({ segundos: Math.round(this.va(ahora)), hecho: true });
    this.ir(this.i + 1, ahora);
  }

  saltar(ahora) {
    this.anotar({ segundos: Math.round(this.va(ahora)), hecho: false });
    this.ir(this.i + 1, ahora);
  }

  /** Vuelve a empezar el paso; si recién empezaba, regresa al anterior. */
  volver(ahora) {
    this.ir(this.i > 0 && this.va(ahora) < 4 ? this.i - 1 : this.i, ahora);
  }

  /**
   * Avanza lo que toque y cuenta lo ocurrido desde la última vez: `cuenta` (3, 2, 1), `diez` y `paso`.
   * Si el teléfono estuvo dormido, recorre todos los pasos que ya se cumplieron.
   */
  avanzar(ahora) {
    const eventos = [];
    while (!this.pausado && !this.termino && this.dura !== null) {
      const falta = this.queda(ahora);
      if (falta > 0) {
        const segundo = Math.ceil(falta);
        if (segundo <= 3 && segundo !== this.ultimoAviso) eventos.push({ que: 'cuenta', segundo });
        else if (segundo === 10 && this.ultimoAviso !== 10 && this.paso.clase === 'descanso' && this.dura > 20)
          eventos.push({ que: 'diez' });
        if (segundo <= 3 || segundo === 10) this.ultimoAviso = segundo;
        break;
      }
      this.hecho(this.pasoDesde + this.dura * 1000);
      eventos.push({ que: 'paso' });
    }
    return eventos;
  }
}
