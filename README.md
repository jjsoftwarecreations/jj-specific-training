# JJ Specific Training

[![Pruebas](https://github.com/jjsoftwarecreations/jj-specific-training/actions/workflows/pruebas.yml/badge.svg)](https://github.com/jjsoftwarecreations/jj-specific-training/actions/workflows/pruebas.yml)

App que arma un plan de entrenamiento para una prueba física (carrera, flexiones, abdominales y dominadas) y te lleva por cada sesión con un cronómetro que habla. Funciona en el navegador y en Android, sin cuentas y sin internet.

**Builds a training plan up to the day of your fitness test and coaches every session with a talking timer.** [More in English](#in-english)

### [▶ Probarlo ahora · Live demo](https://jjsoftwarecreations.github.io/jj-specific-training/) · [Descargar para Android (APK)](https://github.com/jjsoftwarecreations/jj-specific-training/releases/latest)

![Demostración: en el teléfono y en la computadora, una persona empieza la sesión de hoy, el cronómetro la guía por series y descansos, la registra y mira su progreso](docs/demo.gif)

La demostración abre con una persona inventada, a mitad de su plan.

## Qué hace

- **Arma el plan completo** con tu fecha, tus marcas de hoy y las que buscas: de 4 a 30 semanas, de 3 a 6 días por semana y para 3, 5 o 10 km. Las cantidades y los ritmos salen de tus marcas y cambian cada semana.
- **Te guía en cada sesión.** El color de la pantalla dice si toca trabajar, descansar o prepararse; una figura muestra el ejercicio y la voz avisa lo que sigue. En Android sigue contando con la pantalla apagada.
- **Se adapta al día que tengas.** Cada sesión tiene versión sin equipo y versión corta, de unos 10 minutos.
- **Se corrige sola.** Hay un control cada cuatro semanas. Si sales lejos de lo esperado, ofrece ajustar los ritmos desde el día siguiente.
- **Enseña la técnica** de 42 ejercicios: pasos, errores comunes y cómo hacerlos más fáciles.
- **Muestra el avance:** cumplimiento, racha, marcas contra metas, qué te frena y los hábitos de cada día.
- **Android:** aviso fijo con el cronómetro, recordatorio a las 20:00 si falta registrar, resumen los domingos y widget con la sesión de hoy.

![Cinco pantallas: la ruta hasta la prueba, la técnica de un ejercicio, las marcas, los hábitos con el progreso y el modo noche](docs/pantallas.png)

> No reemplaza a un entrenador ni a un médico. [La base del plan](src/datos/estudios.json) son nueve estudios publicados; la app los resume y enlaza en la pestaña Técnica.

## Cómo está hecho

JavaScript sin framework, empaquetado con esbuild en **una sola página de 236 KB** con letras, figuras y datos adentro. Esa misma página es la versión web y la que muestra la app de Android.

```
src/datos/          los ejercicios, con los cuadros de su animación, y los estudios, en JSON
src/nucleo/         la lógica, sin interfaz:
  plan.js             de la meta al calendario: etapas, carga, controles y descarga
  sesiones.js         las recetas de cada tipo de sesión
  pasos.js            de una sesión a los pasos del cronómetro, y de vuelta a lo que se hizo
  cronometro.js       recibe la hora y dice qué pasó; no sabe nada de la pantalla
  registro.js         cumplimiento, racha, marcas y metas chicas
  figura.js           dibuja y anima a la persona con cinemática inversa
src/pantallas/      una función por pantalla: recibe el estado y devuelve HTML ya escapado
src/entrenar.js     une el cronómetro con la pantalla, la voz y lo que se guarda
src/acciones.js     lo que puede hacer la persona; cada acción cambia el estado
web/                instalación en el teléfono y modo sin internet
android/            actividad con WebView, servicio del cronómetro, recordatorios y widget
```

Tres decisiones que sostienen el resto:

- **El plan no se guarda, se calcula.** Con la misma meta siempre sale el mismo plan. Lo guardado son la meta y lo que hizo la persona, así que mejorar una receta no rompe los datos de nadie.
- **El cronómetro no cuenta, compara horas.** Si el teléfono se duerme, al despertar recorre los pasos que ya se cumplieron y se detiene donde hace falta tocar.
- **Nada queda en el aire.** Se guarda cada cinco segundos y al cambiar de paso. Si la app se cierra a mitad de la sesión, o justo después, lo hecho espera ahí.

El APK pesa menos de 200 KB y se arma sin Gradle: [`armar.sh`](android/armar.sh) usa directamente las herramientas del SDK. No pide permiso de internet.

## Usarlo en tu equipo

Necesitas Node 22 o superior.

```bash
npm ci
npm run build        # deja la app en dist/; abre dist/index.html
npm test             # 40 pruebas
npm run lint
bash android/armar.sh   # opcional: arma el APK (JDK y SDK de Android 34 o superior)
```

## Pruebas

- **Del plan:** 84 metas distintas, de quien no hace una dominada a quien hace 18. En todas: una sesión por fecha, cantidades posibles, día libre antes de medirse, descarga al final y ninguna carrera más de 10 % sobre la más larga de los últimos 30 días.
- **Del cronómetro:** avisos, pausas, teléfono dormido y retomar después de cerrar la app.
- **De las pantallas:** recorren la app ya armada como una persona. Entrenan los diez tipos de sesión de principio a fin, con equipo, sin equipo y en versión corta.
- **En Android:** en emuladores con Android 13, 14 y 15 empieza una sesión, apaga la pantalla, comprueba que el cronómetro siguió, cierra la app de golpe, la retoma y guarda. En Android 8, sin actualizar, comprueba que avise qué falta.

Corren en GitHub Actions. Si pasan, la demo se publica sola.

## In English

JJ Specific Training turns a date, today's marks and target marks into a full training plan (4–30 weeks, 3–6 days a week) for a 3, 5 or 10 km run plus push-ups, sit-ups and pull-ups. Every session runs on a full-screen timer: colour tells work from rest, an animated figure shows the exercise, and a voice announces what comes next. Checkpoints every four weeks feed back into the plan. Each session also has a no-equipment and a 10-minute version.

It is a single 236 KB page built with vanilla JavaScript and esbuild, installable as a PWA and wrapped in an Android app under 200 KB with a foreground service, reminders and a home-screen widget. The plan generator is a pure function tested against 84 different goals; the timer is driven by timestamps, so it survives a sleeping phone or a killed app. No accounts, no network permission.

---

© 2026 JJ Software Creations. Código publicado como muestra de trabajo. Todos los derechos reservados. La letra B612 tiene [su propia licencia](src/fuentes/OFL.txt).
