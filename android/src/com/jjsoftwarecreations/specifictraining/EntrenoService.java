package com.jjsoftwarecreations.specifictraining;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.graphics.drawable.Icon;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;

/** Mantiene el cronómetro andando con la pantalla apagada o en otra app, y lo muestra en la barra de avisos. */
public class EntrenoService extends Service {
    private static final String CANAL = "entreno";
    private static final int ID = 1;
    private static final long CADA = 250;
    private static final long LO_MAS_LARGO = 3 * 60 * 60 * 1000L;

    private static EntrenoService andando;
    private static String titulo = "";
    private static String texto = "";
    private static long termina;
    private static boolean pausado;

    private final Handler reloj = new Handler(Looper.getMainLooper());
    private final Runnable tic = new Runnable() {
        @Override
        public void run() {
            // Con la app a la vista, ella misma lleva el tiempo.
            MainActivity actividad = MainActivity.abierta();
            if (actividad != null && !actividad.visible) actividad.llama("alTic", "");
            reloj.postDelayed(this, CADA);
        }
    };
    private PowerManager.WakeLock despierto;

    static boolean estaAndando() {
        return andando != null;
    }

    /** `cuando`: a qué hora acaba el paso, en milisegundos, o 0 si no tiene tiempo fijo. */
    static void muestra(Context contexto, String nuevoTitulo, String nuevoTexto, long cuando, boolean enPausa) {
        titulo = nuevoTitulo;
        texto = nuevoTexto;
        termina = cuando;
        pausado = enPausa;
        if (andando != null) {
            contexto.getSystemService(NotificationManager.class).notify(ID, andando.aviso());
            return;
        }
        try {
            contexto.startForegroundService(new Intent(contexto, EntrenoService.class));
        } catch (RuntimeException e) {
            // Si Android no deja iniciarlo, el cronómetro sigue mientras la app esté abierta.
        }
    }

    @Override
    public void onCreate() {
        super.onCreate();
        NotificationChannel canal =
                new NotificationChannel(CANAL, "Entrenamiento en curso", NotificationManager.IMPORTANCE_LOW);
        canal.setShowBadge(false);
        getSystemService(NotificationManager.class).createNotificationChannel(canal);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE)
            startForeground(ID, aviso(), ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE);
        else startForeground(ID, aviso());
        andando = this;
        despierto = getSystemService(PowerManager.class)
                .newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, getPackageName() + ":entreno");
        despierto.acquire(LO_MAS_LARGO);
        reloj.postDelayed(tic, CADA);
    }

    /** Los botones del aviso llegan aquí como acción y se le pasan a la app. */
    @Override
    public int onStartCommand(Intent pedido, int banderas, int id) {
        MainActivity actividad = MainActivity.abierta();
        if (actividad == null) stopSelf();
        else if (pedido != null && pedido.getAction() != null)
            actividad.llama("desdeElAviso", Puente.comoTexto(pedido.getAction()));
        return START_NOT_STICKY;
    }

    private Notification.Action boton(String accion, String letrero) {
        PendingIntent pedido = PendingIntent.getService(this, 0,
                new Intent(this, EntrenoService.class).setAction(accion), PendingIntent.FLAG_IMMUTABLE);
        return new Notification.Action.Builder(Icon.createWithResource(this, R.drawable.ic_aviso), letrero, pedido).build();
    }

    private Notification aviso() {
        Notification.Builder aviso = new Notification.Builder(this, CANAL)
                .setSmallIcon(R.drawable.ic_aviso)
                .setColor(getColor(R.color.icono))
                .setContentTitle(titulo)
                .setContentText(pausado ? "En pausa" : texto)
                .setContentIntent(Avisos.abrirApp(this))
                .setOngoing(true)
                .setOnlyAlertOnce(true)
                .setCategory(Notification.CATEGORY_STOPWATCH)
                .setVisibility(Notification.VISIBILITY_PUBLIC)
                .addAction(boton("pausa", pausado ? "Seguir" : "Pausa"))
                .addAction(boton("siguiente", "Siguiente"));
        boolean conCuenta = !pausado && termina > System.currentTimeMillis();
        aviso.setShowWhen(conCuenta);
        if (conCuenta) aviso.setUsesChronometer(true).setChronometerCountDown(true).setWhen(termina);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S)
            aviso.setForegroundServiceBehavior(Notification.FOREGROUND_SERVICE_IMMEDIATE);
        return aviso.build();
    }

    @Override
    public void onTaskRemoved(Intent pedido) {
        stopSelf();
    }

    @Override
    public void onDestroy() {
        andando = null;
        reloj.removeCallbacks(tic);
        if (despierto.isHeld()) despierto.release();
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent pedido) {
        return null;
    }
}
