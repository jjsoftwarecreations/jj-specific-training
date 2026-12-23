package com.jjsoftwarecreations.specifictraining;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

import org.json.JSONException;
import org.json.JSONObject;

import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Date;
import java.util.Locale;

/**
 * Los dos recordatorios: a las 20:00 si falta registrar la sesión, y el domingo a las 19:00 con el resumen.
 * Lo que dicen lo deja escrito la app web cada vez que guarda. También refresca el widget al cambiar el día.
 */
public class Avisos extends BroadcastReceiver {
    private static final String CANAL = "recordatorios";
    private static final String NOCHE = "noche";
    private static final String DOMINGO = "domingo";
    private static final String MEDIANOCHE = "medianoche";

    static String hoy() {
        return new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date());
    }

    static JSONObject datos(Context contexto) {
        try {
            return new JSONObject(Puente.lee(contexto, "avisos"));
        } catch (JSONException e) {
            return new JSONObject();
        }
    }

    /** La sesión de hoy, o null si toca descanso. */
    static JSONObject sesionDeHoy(JSONObject datos) {
        JSONObject dias = datos.optJSONObject("dias");
        return dias == null ? null : dias.optJSONObject(hoy());
    }

    static PendingIntent abrirApp(Context contexto) {
        Intent app = new Intent(contexto, MainActivity.class).setFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        return PendingIntent.getActivity(contexto, 0, app, PendingIntent.FLAG_IMMUTABLE);
    }

    static void programa(Context contexto) {
        JSONObject datos = datos(contexto);
        pon(contexto, NOCHE, datos.optBoolean(NOCHE) ? proxima(20, 0, 0) : 0);
        pon(contexto, DOMINGO, datos.optBoolean(DOMINGO) ? proxima(19, 0, Calendar.SUNDAY) : 0);
        pon(contexto, MEDIANOCHE, proxima(0, 1, 0));
    }

    /** La próxima vez que sea esa hora y, si `dia` no es 0, ese día de la semana. */
    private static long proxima(int hora, int minuto, int dia) {
        Calendar cuando = Calendar.getInstance();
        long ahora = cuando.getTimeInMillis();
        cuando.set(Calendar.HOUR_OF_DAY, hora);
        cuando.set(Calendar.MINUTE, minuto);
        cuando.set(Calendar.SECOND, 0);
        while (cuando.getTimeInMillis() <= ahora || (dia != 0 && cuando.get(Calendar.DAY_OF_WEEK) != dia))
            cuando.add(Calendar.DATE, 1);
        return cuando.getTimeInMillis();
    }

    private static void pon(Context contexto, String cual, long cuando) {
        AlarmManager alarmas = contexto.getSystemService(AlarmManager.class);
        PendingIntent pedido = PendingIntent.getBroadcast(contexto, 0,
                new Intent(contexto, Avisos.class).setAction(cual), PendingIntent.FLAG_IMMUTABLE);
        if (cuando == 0) alarmas.cancel(pedido);
        else alarmas.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, cuando, pedido);
    }

    @Override
    public void onReceive(Context contexto, Intent pedido) {
        JSONObject datos = datos(contexto);
        JSONObject sesion = sesionDeHoy(datos);
        if (NOCHE.equals(pedido.getAction()) && sesion != null && !sesion.optBoolean("lista")) {
            avisa(contexto, 2, "¿Hiciste la sesión de hoy?", sesion.optString("titulo") + ", "
                    + sesion.optInt("minutos") + " min. Regístrala o haz la versión corta.");
        } else if (DOMINGO.equals(pedido.getAction())) {
            JSONObject resumenes = datos.optJSONObject("resumen");
            String resumen = resumenes == null ? "" : resumenes.optString(hoy());
            if (!resumen.isEmpty()) avisa(contexto, 3, "Así cerró tu semana", resumen);
        }
        WidgetHoy.refresca(contexto);
        programa(contexto);
    }

    private static void avisa(Context contexto, int id, String titulo, String texto) {
        NotificationManager avisos = contexto.getSystemService(NotificationManager.class);
        avisos.createNotificationChannel(
                new NotificationChannel(CANAL, "Recordatorios", NotificationManager.IMPORTANCE_DEFAULT));
        avisos.notify(id, new Notification.Builder(contexto, CANAL)
                .setSmallIcon(R.drawable.ic_aviso)
                .setColor(contexto.getColor(R.color.icono))
                .setContentTitle(titulo)
                .setContentText(texto)
                .setStyle(new Notification.BigTextStyle().bigText(texto))
                .setContentIntent(abrirApp(contexto))
                .setAutoCancel(true)
                .build());
    }
}
