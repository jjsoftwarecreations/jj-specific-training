package com.jjsoftwarecreations.specifictraining;

import android.app.Activity;
import android.content.Intent;
import android.content.res.Configuration;
import android.media.AudioManager;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.lang.ref.WeakReference;

/** La única pantalla: muestra la app web, que viaja dentro del APK, y la conecta con el teléfono. */
public class MainActivity extends Activity {
    static final int PIDE_GUARDAR = 1;
    static final int PIDE_ABRIR = 2;
    static final int PIDE_AVISOS = 3;
    private static final int COPIA_MAXIMA = 8_000_000;

    private static WeakReference<MainActivity> abierta = new WeakReference<>(null);

    private WebView web;
    private Puente puente;
    boolean visible;
    String porGuardar;

    static MainActivity abierta() {
        return abierta.get();
    }

    @Override
    protected void onCreate(Bundle estado) {
        super.onCreate(estado);
        abierta = new WeakReference<>(this);
        setVolumeControlStream(AudioManager.STREAM_MUSIC);
        puente = new Puente(this);
        crearWeb();
    }

    private void crearWeb() {
        web = new WebView(this);
        WebSettings ajustes = web.getSettings();
        ajustes.setJavaScriptEnabled(true);
        ajustes.setAllowContentAccess(false);
        ajustes.setSupportZoom(false);
        // Respeta la letra grande del sistema hasta donde el cronómetro sigue cabiendo en la pantalla.
        float letra = getResources().getConfiguration().fontScale;
        ajustes.setTextZoom(Math.round(100 * Math.max(0.9f, Math.min(1.15f, letra))));
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setBackgroundColor(getColor(R.color.papel));
        web.setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_IMPORTANT, false);
        web.setWebChromeClient(new WebChromeClient());
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView vista, WebResourceRequest pedido) {
                puente.abre(pedido.getUrl().toString());
                return true;
            }

            @Override
            public boolean onRenderProcessGone(WebView vista, RenderProcessGoneDetail detalle) {
                // Android cerró el navegador para liberar memoria. Los datos están en disco: se abre otro.
                vista.destroy();
                crearWeb();
                return true;
            }
        });
        web.addJavascriptInterface(puente, "Nativo");
        setContentView(web);
        web.loadUrl("file:///android_asset/index.html");
    }

    /** Llama a una función de la app web desde cualquier hilo. */
    void llama(final String funcion, final String argumento) {
        runOnUiThread(new Runnable() {
            @Override
            public void run() {
                if (web != null) web.evaluateJavascript("window." + funcion + "?.(" + argumento + ")", null);
            }
        });
    }

    @Override
    protected void onResume() {
        super.onResume();
        visible = true;
        web.onResume();
        llama("alVolver", "");
    }

    @Override
    protected void onPause() {
        super.onPause();
        visible = false;
        if (!EntrenoService.estaAndando()) web.onPause();
    }

    @Override
    protected void onDestroy() {
        if (isFinishing()) stopService(new Intent(this, EntrenoService.class));
        if (abierta.get() == this) abierta = new WeakReference<>(null);
        puente.cierra();
        web.destroy();
        web = null;
        super.onDestroy();
    }

    @Override
    public void onBackPressed() {
        web.evaluateJavascript("window.atras?.()", new ValueCallback<String>() {
            @Override
            public void onReceiveValue(String quedo) {
                if (!"true".equals(quedo)) moveTaskToBack(true);
            }
        });
    }

    @Override
    public void onConfigurationChanged(Configuration nueva) {
        super.onConfigurationChanged(nueva);
        llama("alTema", "");
    }

    void mantenerEncendida(boolean si) {
        if (si) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    }

    @Override
    public void onRequestPermissionsResult(int cual, String[] permisos, int[] respuestas) {
        super.onRequestPermissionsResult(cual, permisos, respuestas);
        if (cual == PIDE_AVISOS) llama("alVolver", "");
    }

    @Override
    protected void onActivityResult(int cual, int resultado, Intent datos) {
        super.onActivityResult(cual, resultado, datos);
        Uri archivo = resultado == RESULT_OK && datos != null ? datos.getData() : null;
        if (cual == PIDE_GUARDAR) {
            llama("alExportar", String.valueOf(archivo != null && escribe(archivo, porGuardar)));
            porGuardar = null;
        } else if (cual == PIDE_ABRIR && archivo != null) {
            llama("alImportar", Puente.comoTexto(lee(archivo)));
        }
    }

    private boolean escribe(Uri archivo, String texto) {
        try (OutputStream salida = getContentResolver().openOutputStream(archivo, "wt")) {
            salida.write(texto.getBytes("UTF-8"));
            return true;
        } catch (IOException | RuntimeException e) {
            return false;
        }
    }

    private String lee(Uri archivo) {
        try (InputStream entrada = getContentResolver().openInputStream(archivo)) {
            ByteArrayOutputStream junto = new ByteArrayOutputStream();
            byte[] parte = new byte[16384];
            int n;
            while ((n = entrada.read(parte)) > 0 && junto.size() < COPIA_MAXIMA) junto.write(parte, 0, n);
            return junto.toString("UTF-8");
        } catch (IOException | RuntimeException e) {
            return "";
        }
    }
}
