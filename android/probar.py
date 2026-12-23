"""Instala el APK en el teléfono o emulador conectado y entrena como una persona: empieza una sesión, apaga la
pantalla, comprueba que el cronómetro siguió, cierra la app de golpe y la retoma donde iba.

Uso: python3 android/probar.py jj-specific-training.apk [carpeta para las capturas]
"""

import os
import re
import subprocess
import sys
import time
import xml.etree.ElementTree as xml
from pathlib import Path

PAQUETE = 'com.jjsoftwarecreations.specifictraining'
NAVEGADOR_MINIMO = 88  # el mismo de herramientas/armar.mjs

apk = sys.argv[1]
capturas = Path(sys.argv[2] if len(sys.argv) > 2 else 'capturas')


def adb(*orden):
    return subprocess.run(['adb', *orden], check=True, capture_output=True).stdout


def shell(orden):
    return adb('shell', orden).decode(errors='replace')


def en_pantalla():
    """Lo que se lee ahora mismo: (tipo de control, texto, centro)."""
    shell('uiautomator dump /sdcard/pantalla.xml || true')
    try:
        arbol = xml.fromstring(adb('exec-out', 'cat', '/sdcard/pantalla.xml'))
    except (xml.ParseError, subprocess.CalledProcessError):
        return []
    visto = []
    for nodo in arbol.iter('node'):
        texto = nodo.get('text') or nodo.get('content-desc')
        if texto:
            x1, y1, x2, y2 = map(int, re.findall(r'-?\d+', nodo.get('bounds')))
            visto.append((nodo.get('class'), texto, ((x1 + x2) // 2, (y1 + y2) // 2)))
    return visto


def falla(problema):
    """Termina con una foto, los errores del teléfono y por qué Android cerró la app, si la cerró."""
    foto('fallo')
    cierre = shell(f'dumpsys activity exit-info {PAQUETE}')
    print(shell('logcat -d -b crash'), cierre, sep='\n')
    if 'DEPENDENCY DIED' in cierre:
        # En un emulador nuevo, los servicios de Google se actualizan solos y Android cierra las apps que los usan.
        print(f'{problema}\nAndroid cerró la app al reiniciar los servicios de Google: se prueba de nuevo.', flush=True)
        tecla('WAKEUP')
        shell('wm dismiss-keyguard')
        adb('uninstall', PAQUETE)
        os.execv(sys.executable, [sys.executable, *sys.argv])
    sys.exit(problema)


def espera(patron, tipo='', segundos=90):
    """El primer texto que calce con `patron` y su centro."""
    limite = time.monotonic() + segundos
    while True:
        visto = en_pantalla()
        for clase, texto, centro in visto:
            if clase.endswith(tipo) and re.search(patron, texto):
                return texto, centro
        if time.monotonic() > limite:
            falla(f'No apareció «{patron}». En pantalla: {[texto for _, texto, _ in visto][:40]}')
        time.sleep(1)


def toca(patron):
    _, (x, y) = espera(patron, 'Button')
    shell(f'input tap {x} {y}')


def tecla(nombre):
    shell(f'input keyevent KEYCODE_{nombre}')


def foto(nombre):
    (capturas / f'{nombre}.png').write_bytes(adb('exec-out', 'screencap', '-p'))


def abre():
    shell(f'am start -W -n {PAQUETE}/.MainActivity')


def comprueba(bien, problema):
    if not bien:
        falla(problema)


def lleva():
    """Segundos de entrenamiento, según la línea de abajo del cronómetro."""
    minutos, segundos = re.search(r'Llevas (\d+):(\d+)', espera('Llevas')[0]).groups()
    return int(minutos) * 60 + int(segundos)


capturas.mkdir(parents=True, exist_ok=True)
shell('settings put global hide_error_dialogs 1')  # los avisos de otras apps taparían la pantalla
shell('settings put global animator_duration_scale 0')  # sin animaciones, para que se pueda leer la pantalla
adb('install', '-r', apk)
version = int(shell('getprop ro.build.version.sdk'))
if version >= 33:
    shell(f'pm grant {PAQUETE} android.permission.POST_NOTIFICATIONS')
abre()

android = shell('getprop ro.build.version.release').strip()
encontrado = re.search(r'Current WebView package.*?, (\d+)', shell('dumpsys webviewupdate'))
navegador = int(encontrado[1]) if encontrado else NAVEGADOR_MINIMO
if navegador < NAVEGADOR_MINIMO:
    espera('Actualiza Chrome')
    time.sleep(5)
    foto('navegador-antiguo')
    print(f'Android {android} con WebView {navegador}: la app avisa que hay que actualizarlo.')
    sys.exit()

espera('Te armo el plan completo')
foto('1-meta')
toca('Ver un ejemplo')
espera('Tu semana|Hoy descansas|Semana 10 de 17')
foto('2-hoy')
comprueba(PAQUETE in shell('dumpsys alarm'), 'No quedaron programados los recordatorios')

# Si hoy es domingo, el ejemplo descansa: se adelanta la sesión de mañana.
if any('Hoy descansas' in texto for _, texto, _ in en_pantalla()):
    toca('^Lun')
    toca('Adelantarla hoy')
else:
    toca('^Empezar$')
espera('Pausa')
foto('3-cronometro')
antes, inicio = lleva(), time.monotonic()

tecla('SLEEP')
time.sleep(12)
comprueba('EntrenoService' in shell(f'dumpsys activity services {PAQUETE}'), 'El servicio no está andando')
aviso = shell('dumpsys notification --noredact')
comprueba(PAQUETE in aviso and 'Entrenamiento en curso' in aviso, 'No hay aviso del entrenamiento')
tecla('WAKEUP')
shell('wm dismiss-keyguard')
# Recién encendida, Android puede dar todavía el texto de antes: se lee de nuevo hasta que coincida con el reloj.
for _ in range(10):
    pasaron = int(time.monotonic() - inicio)
    despues = lleva()
    if despues - antes >= pasaron - 2:
        break
    time.sleep(1)
comprueba(
    despues - antes >= pasaron - 2,
    f'El cronómetro se detuvo con la pantalla apagada: pasaron {pasaron} s y contó {despues - antes}',
)
foto('4-al-encender')

shell(f'am force-stop {PAQUETE}')
abre()
toca('Tienes un entrenamiento en pausa')
comprueba(lleva() >= despues - 6, 'Al retomar se perdió tiempo')
foto('5-retomado')

toca('^Salir$')
toca('Terminar y registrar')
espera('Qué tan duro fue|Qué te cortó')
foto('6-registrar')
toca('^Guardar$')
espera('Sesión hecha|La mitad también suma')
foto('7-cierre')
toca('Volver a Hoy')
espera('Tu semana')
tecla('BACK')
time.sleep(2)
comprueba(f'{PAQUETE}/.MainActivity' not in shell('dumpsys activity activities | grep -E "ResumedActivity"'), 'Atrás no salió de la app')

print(f'Android {android} con WebView {navegador}: entrena, sigue con la pantalla apagada, retoma y guarda.')
