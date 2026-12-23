package com.jjsoftwarecreations.specifictraining;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Android borra las alarmas al apagarse: al encender, al actualizar la app o al cambiar la hora se ponen otra vez. */
public class Arranque extends BroadcastReceiver {
    @Override
    public void onReceive(Context contexto, Intent pedido) {
        Avisos.programa(contexto);
        WidgetHoy.refresca(contexto);
    }
}
