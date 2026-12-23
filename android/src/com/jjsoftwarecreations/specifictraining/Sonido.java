package com.jjsoftwarecreations.specifictraining;

import android.content.Context;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioFormat;
import android.media.AudioManager;
import android.media.AudioTrack;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;

import java.util.Locale;

/** Pitidos, vibración y la voz del teléfono en español. Mientras habla, baja el volumen de la música. */
class Sonido {
    private static final int MUESTRAS = 44100; // por segundo

    /** Notas de cada señal: { frecuencia, milisegundos }; 0 es silencio. Mismo orden que en `telefono.js`. */
    private static final int[][][] NOTAS = {
            {},
            {{880, 90}}, // cuenta
            {{1175, 110}, {0, 30}, {1568, 320}}, // empieza
            {{784, 160}, {0, 30}, {523, 300}}, // descansa
            {{784, 150}, {988, 150}, {1175, 150}, {1568, 480}}, // termina
            {{990, 45}}, // toque
    };
    private static final long[][] VIBRACIONES = {
            {},
            {0, 60},
            {0, 120, 70, 300},
            {0, 350},
            {0, 150, 80, 150, 80, 500},
            {0, 25},
    };
    private static final String[] PAISES = {"US", "MX", "EC", "ES"};

    private final Context contexto;
    private final AudioManager audio;
    private final AudioTrack[] pistas = new AudioTrack[NOTAS.length];
    private final AudioAttributes comoMusica = new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).build();
    private final AudioFocusRequest bajarMusica =
            new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK)
                    .setAudioAttributes(comoMusica)
                    .build();

    private TextToSpeech voz;
    private boolean vozLista;
    private String pendiente;

    Sonido(Context contexto) {
        this.contexto = contexto.getApplicationContext();
        audio = contexto.getSystemService(AudioManager.class);
    }

    /* ---------- pitidos ---------- */

    synchronized void tono(int senal) {
        if (pistas[senal] == null) pistas[senal] = pista(onda(NOTAS[senal]));
        AudioTrack pista = pistas[senal];
        if (pista.getPlayState() != AudioTrack.PLAYSTATE_STOPPED) pista.stop();
        pista.reloadStaticData();
        pista.play();
    }

    private static short[] onda(int[][] notas) {
        int largo = 0;
        for (int[] nota : notas) largo += MUESTRAS * nota[1] / 1000;
        short[] onda = new short[largo];
        int n = 0;
        for (int[] nota : notas) {
            int duracion = MUESTRAS * nota[1] / 1000;
            for (int i = 0; i < duracion; i++, n++) {
                // Sube en 4 ms y baja en 25, para que no suene un chasquido.
                double volumen = Math.min(1, Math.min(i / (MUESTRAS * 0.004), (duracion - i) / (MUESTRAS * 0.025)));
                double fase = 2 * Math.PI * nota[0] * i / MUESTRAS;
                onda[n] = (short) (21000 * volumen * (0.82 * Math.sin(fase) + 0.18 * Math.sin(2 * fase)));
            }
        }
        return onda;
    }

    private AudioTrack pista(short[] onda) {
        AudioTrack pista = new AudioTrack.Builder()
                .setAudioAttributes(comoMusica)
                .setAudioFormat(new AudioFormat.Builder()
                        .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                        .setSampleRate(MUESTRAS)
                        .setChannelMask(AudioFormat.CHANNEL_OUT_MONO)
                        .build())
                .setTransferMode(AudioTrack.MODE_STATIC)
                .setBufferSizeInBytes(onda.length * 2)
                .build();
        pista.write(onda, 0, onda.length);
        return pista;
    }

    void vibra(int senal) {
        // Como alarma, para que también vibre con la pantalla apagada.
        contexto.getSystemService(Vibrator.class).vibrate(
                VibrationEffect.createWaveform(VIBRACIONES[senal], -1),
                new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).build());
    }

    /* ---------- voz ---------- */

    synchronized void habla(String texto) {
        if (!vozLista) {
            pendiente = texto;
            if (voz == null) voz = new TextToSpeech(contexto, new TextToSpeech.OnInitListener() {
                @Override
                public void onInit(int estado) {
                    if (estado == TextToSpeech.SUCCESS) prepara();
                }
            });
            return;
        }
        audio.requestAudioFocus(bajarMusica);
        voz.speak(texto, TextToSpeech.QUEUE_FLUSH, null, texto);
    }

    private synchronized void prepara() {
        if (voz == null || !enEspanol()) return;
        voz.setAudioAttributes(new AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_MEDIA)
                .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                .build());
        voz.setOnUtteranceProgressListener(new UtteranceProgressListener() {
            @Override
            public void onStart(String id) {
            }

            @Override
            public void onDone(String id) {
                audio.abandonAudioFocusRequest(bajarMusica);
            }

            @Override
            public void onError(String id) {
                audio.abandonAudioFocusRequest(bajarMusica);
            }
        });
        vozLista = true;
        if (pendiente != null) habla(pendiente);
    }

    /** Prefiere el español de América; si no hay ninguno, la app se queda con los pitidos. */
    private boolean enEspanol() {
        for (String pais : PAISES)
            if (voz.setLanguage(new Locale("es", pais)) >= TextToSpeech.LANG_AVAILABLE) return true;
        return false;
    }

    synchronized void calla() {
        pendiente = null;
        if (!vozLista) return;
        voz.stop();
        audio.abandonAudioFocusRequest(bajarMusica);
    }

    synchronized void cierra() {
        calla();
        if (voz != null) voz.shutdown();
        voz = null;
        vozLista = false;
        for (AudioTrack pista : pistas) if (pista != null) pista.release();
    }
}
