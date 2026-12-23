package com.jjsoftwarecreations.specifictraining;

import android.Manifest;
import android.app.NotificationManager;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import android.util.AtomicFile;
import android.view.View;
import android.view.Window;
import android.view.WindowInsetsController;
import android.webkit.JavascriptInterface;

import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;

/** Lo que la app web puede pedirle al teléfono. Del otro lado está `src/nucleo/telefono.js`. */
public class Puente {
    private final MainActivity actividad;
    private final Sonido sonido;

    Puente(MainActivity actividad) {
        this.actividad = actividad;
        this.sonido = new Sonido(actividad);
    }

    void cierra() {
        sonido.cierra();
    }

    /** Un texto de Java como texto de JavaScript, con sus comillas. */
    static String comoTexto(String texto) {
        return JSONObject.quote(texto).replace("\u2028", "\\u2028").replace("\u2029", "\\u2029");
    }

    /* ---------- datos: un archivo por clave, escrito de una sola vez para que un corte no lo dañe ---------- */

    private static AtomicFile archivo(Context contexto, String clave) {
        return new AtomicFile(new File(contexto.getFilesDir(), clave.replaceAll("[^a-z_]", "") + ".json"));
    }

    static synchronized String lee(Context contexto, String clave) {
        try {
            return new String(archivo(contexto, clave).readFully(), "UTF-8");
        } catch (IOException e) {
            return "";
        }
    }

    static synchronized boolean escribe(Context contexto, String clave, String valor) {
        AtomicFile archivo = archivo(contexto, clave);
        FileOutputStream salida = null;
        try {
            salida = archivo.startWrite();
            salida.write(valor.getBytes("UTF-8"));
            archivo.finishWrite(salida);
            return true;
        } catch (IOException e) {
            if (salida != null) archivo.failWrite(salida);
            return false;
        }
    }

    @JavascriptInterface
    public String leer(String clave) {
        return lee(actividad, clave);
    }

    @JavascriptInterface
    public boolean guardar(String clave, String valor) {
        // Lo primero que se guarda en el día deja aparte cómo estaba todo antes.
        String hoy = Avisos.hoy();
        if (!hoy.equals(lee(actividad, "dia_de_la_copia"))) {
            String antes = lee(actividad, clave);
            if (!antes.isEmpty()) escribe(actividad, clave + "_ayer", antes);
            escribe(actividad, "dia_de_la_copia", hoy);
        }
        return escribe(actividad, clave, valor);
    }

    /* ---------- sonido, voz y vibración ---------- */

    @JavascriptInterface
    public void tono(int senal) {
        sonido.tono(senal);
    }

    @JavascriptInterface
    public void vibra(int senal) {
        sonido.vibra(senal);
    }

    @JavascriptInterface
    public void habla(String texto) {
        sonido.habla(texto);
    }

    @JavascriptInterface
    public void calla() {
        sonido.calla();
    }

    /* ---------- pantalla ---------- */

    @JavascriptInterface
    public void pantalla(final boolean encendida) {
        actividad.runOnUiThread(new Runnable() {
            @Override
            public void run() {
                actividad.mantenerEncendida(encendida);
            }
        });
    }

    @JavascriptInterface
    public boolean noche() {
        int modo = actividad.getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK;
        return modo == Configuration.UI_MODE_NIGHT_YES;
    }

    /** Pinta la barra de estado y la de navegación del color de la app. */
    @JavascriptInterface
    public void barra(String color, final boolean iconosOscuros) {
        final int pintura = Color.parseColor(color);
        actividad.runOnUiThread(new Runnable() {
            @Override
            public void run() {
                Window ventana = actividad.getWindow();
                ventana.setStatusBarColor(pintura);
                ventana.setNavigationBarColor(pintura);
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                    int claras = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS
                            | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
                    ventana.getInsetsController().setSystemBarsAppearance(iconosOscuros ? claras : 0, claras);
                } else {
                    int claras = View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
                    ventana.getDecorView().setSystemUiVisibility(iconosOscuros ? claras : 0);
                }
            }
        });
    }

    /* ---------- entrenamiento en curso ---------- */

    /** `termina`: cuándo acaba el paso, en milisegundos, o 0 si no tiene tiempo fijo. */
    @JavascriptInterface
    public void entreno(String titulo, String texto, String termina, boolean pausado) {
        EntrenoService.muestra(actividad, titulo, texto, Long.parseLong(termina), pausado);
    }

    @JavascriptInterface
    public void finEntreno() {
        actividad.stopService(new Intent(actividad, EntrenoService.class));
    }

    /* ---------- recordatorios y widget ---------- */

    @JavascriptInterface
    public void avisos(String datos) {
        escribe(actividad, "avisos", datos);
        Avisos.programa(actividad);
        WidgetHoy.refresca(actividad);
    }

    @JavascriptInterface
    public boolean permisoAvisos() {
        return actividad.getSystemService(NotificationManager.class).areNotificationsEnabled();
    }

    @JavascriptInterface
    public void pideAvisos() {
        actividad.runOnUiThread(new Runnable() {
            @Override
            public void run() {
                if (permisoAvisos()) return;
                boolean primeraVez = lee(actividad, "pidio_avisos").isEmpty();
                String permiso = Manifest.permission.POST_NOTIFICATIONS;
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU
                        && (primeraVez || actividad.shouldShowRequestPermissionRationale(permiso))) {
                    escribe(actividad, "pidio_avisos", "si");
                    actividad.requestPermissions(new String[]{permiso}, MainActivity.PIDE_AVISOS);
                } else {
                    // Android ya no deja preguntar: hay que activarlo en los ajustes del teléfono.
                    lanza(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                            .putExtra(Settings.EXTRA_APP_PACKAGE, actividad.getPackageName()));
                }
            }
        });
    }

    /* ---------- compartir, copias y enlaces ---------- */

    private void lanza(Intent pedido) {
        try {
            actividad.startActivity(pedido);
        } catch (RuntimeException e) {
            // No hay una app que lo abra.
        }
    }

    @JavascriptInterface
    public void comparte(String texto) {
        Intent envio = new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, texto);
        lanza(Intent.createChooser(envio, "Enviar resumen"));
    }

    @JavascriptInterface
    public void exporta(final String nombre, final String contenido) {
        actividad.runOnUiThread(new Runnable() {
            @Override
            public void run() {
                actividad.porGuardar = contenido;
                Intent pedido = new Intent(Intent.ACTION_CREATE_DOCUMENT)
                        .addCategory(Intent.CATEGORY_OPENABLE)
                        .setType("application/json")
                        .putExtra(Intent.EXTRA_TITLE, nombre);
                if (!pide(pedido, MainActivity.PIDE_GUARDAR)) actividad.llama("alExportar", "false");
            }
        });
    }

    @JavascriptInterface
    public void importa() {
        actividad.runOnUiThread(new Runnable() {
            @Override
            public void run() {
                Intent pedido = new Intent(Intent.ACTION_OPEN_DOCUMENT)
                        .addCategory(Intent.CATEGORY_OPENABLE)
                        .setType("*/*");
                pide(pedido, MainActivity.PIDE_ABRIR);
            }
        });
    }

    private boolean pide(Intent pedido, int cual) {
        try {
            actividad.startActivityForResult(pedido, cual);
            return true;
        } catch (RuntimeException e) {
            return false; // el teléfono no trae selector de archivos
        }
    }

    @JavascriptInterface
    public void abre(String direccion) {
        if (direccion.startsWith("https://")) lanza(new Intent(Intent.ACTION_VIEW, Uri.parse(direccion)));
    }

    @JavascriptInterface
    public String version() throws PackageManager.NameNotFoundException {
        return actividad.getPackageManager().getPackageInfo(actividad.getPackageName(), 0).versionName;
    }
}
