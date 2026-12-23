package com.jjsoftwarecreations.specifictraining;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.widget.RemoteViews;

import org.json.JSONObject;

import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

/** La sesión de hoy en la pantalla de inicio del teléfono. */
public class WidgetHoy extends AppWidgetProvider {
    @Override
    public void onUpdate(Context contexto, AppWidgetManager widgets, int[] ids) {
        widgets.updateAppWidget(ids, vista(contexto));
    }

    static void refresca(Context contexto) {
        AppWidgetManager widgets = AppWidgetManager.getInstance(contexto);
        if (widgets != null) widgets.updateAppWidget(new ComponentName(contexto, WidgetHoy.class), vista(contexto));
    }

    private static RemoteViews vista(Context contexto) {
        JSONObject datos = Avisos.datos(contexto);
        JSONObject sesion = Avisos.sesionDeHoy(datos);
        int racha = datos.optInt("racha");
        String seguidas = racha > 1 ? racha + " sesiones seguidas" : "";

        String titulo;
        String estado;
        if (!datos.has("dias")) {
            titulo = contexto.getString(R.string.nombre);
            estado = "Toca para poner tu meta";
        } else if (sesion == null) {
            titulo = "Hoy descansas";
            estado = seguidas;
        } else {
            titulo = sesion.optString("titulo");
            estado = sesion.optBoolean("lista") ? "Registrada. " + seguidas : sesion.optInt("minutos") + " min. Toca para empezar";
        }

        String fecha = new SimpleDateFormat("EEEE, d 'de' MMMM", new Locale("es")).format(new Date());
        RemoteViews vista = new RemoteViews(contexto.getPackageName(), R.layout.widget);
        vista.setTextViewText(R.id.fecha, fecha.substring(0, 1).toUpperCase(Locale.ROOT) + fecha.substring(1));
        vista.setTextViewText(R.id.titulo, titulo);
        vista.setTextViewText(R.id.estado, estado);
        vista.setOnClickPendingIntent(R.id.widget, Avisos.abrirApp(contexto));
        return vista;
    }
}
