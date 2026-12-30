package br.com.mitchellsec.rendario;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Avisos no celular. A página manda a lista pronta e ela fica só neste aparelho: nada passa por servidor.
 * Um alarme por vez, o do próximo aviso. Ele é refeito quando o aparelho liga ou o aplicativo é atualizado.
 */
public class Avisos extends BroadcastReceiver {

    private static final String CANAL = "avisos", LISTA = "lista", ALARME = "br.com.mitchellsec.rendario.AVISO";
    /** Com o aparelho desligado por mais tempo que isto, o aviso perdeu o sentido e não aparece. */
    private static final long VELHO = 36 * 60 * 60 * 1000L;
    private static final int MAXIMO = 60;

    @Override
    public void onReceive(Context c, Intent i) {
        String a = i.getAction();
        if (ALARME.equals(a) || Intent.ACTION_BOOT_COMPLETED.equals(a) || Intent.ACTION_MY_PACKAGE_REPLACED.equals(a)
                || Intent.ACTION_TIME_CHANGED.equals(a)) confere(c);
    }

    private static SharedPreferences guardados(Context c) {
        return c.getSharedPreferences("avisos", Context.MODE_PRIVATE);
    }

    /** Troca a lista inteira. Lista vazia desliga tudo. */
    static void troca(Context c, JSONArray itens) throws JSONException {
        JSONArray l = new JSONArray();
        for (int n = 0; n < itens.length() && l.length() < MAXIMO; n++) {
            JSONObject o = itens.getJSONObject(n);
            l.put(new JSONObject().put("q", o.getLong("q")).put("t", curto(o.getString("t"))).put("x", curto(o.optString("x"))).put("h", tela(o.optString("h"))));
        }
        guardados(c).edit().putString(LISTA, l.toString()).apply();
        confere(c);
    }

    static boolean permitido(Context c) {
        NotificationManager n = c.getSystemService(NotificationManager.class);
        cria(n);
        NotificationChannel canal = n.getNotificationChannel(CANAL);
        return n.areNotificationsEnabled() && (canal == null || canal.getImportance() != NotificationManager.IMPORTANCE_NONE);
    }

    /** Só o nome de uma tela do Rendário, nunca um endereço. */
    static String tela(String t) {
        return t != null && t.matches("[a-z-]{1,24}") ? t : "inicio";
    }

    private static String curto(String t) {
        return t.length() > 160 ? t.substring(0, 160) : t;
    }

    /** Mostra o que chegou a hora e agenda o próximo. */
    private static synchronized void confere(Context c) {
        long agora = System.currentTimeMillis(), proximo = Long.MAX_VALUE;
        JSONArray resta = new JSONArray();
        try {
            JSONArray l = new JSONArray(guardados(c).getString(LISTA, "[]"));
            for (int n = 0; n < l.length(); n++) {
                JSONObject o = l.getJSONObject(n);
                long q = o.getLong("q");
                if (q > agora) {
                    resta.put(o);
                    proximo = Math.min(proximo, q);
                } else if (agora - q < VELHO) {
                    mostra(c, o.getString("t"), o.optString("x"), o.optString("h"));
                }
            }
        } catch (JSONException estragada) {
            resta = new JSONArray();
            proximo = Long.MAX_VALUE;
        }
        guardados(c).edit().putString(LISTA, resta.toString()).apply();
        AlarmManager a = c.getSystemService(AlarmManager.class);
        PendingIntent p = PendingIntent.getBroadcast(c, 0, new Intent(c, Avisos.class).setAction(ALARME), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        a.cancel(p);
        // Hora aproximada: não precisa da permissão de alarme exato e gasta menos bateria
        if (proximo != Long.MAX_VALUE) a.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, proximo, p);
    }

    private static void cria(NotificationManager n) {
        NotificationChannel k = new NotificationChannel(CANAL, "Avisos e lembretes", NotificationManager.IMPORTANCE_DEFAULT);
        k.setDescription("Contas, vencimentos e lembretes que você ligou no Rendário");
        k.setLockscreenVisibility(Notification.VISIBILITY_PRIVATE);
        n.createNotificationChannel(k);
    }

    static void mostra(Context c, String titulo, String texto, String tela) {
        if (!permitido(c)) return;
        int id = (titulo + texto).hashCode();
        Intent abre = new Intent(c, Abertura.class).putExtra("tela", tela(tela)).setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent p = PendingIntent.getActivity(c, id, abre, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        // Com a tela bloqueada e o conteúdo escondido, aparece só esta versão
        Notification escondida = base(c).setContentTitle("Rendário").setContentText("Você tem um aviso").build();
        c.getSystemService(NotificationManager.class).notify(id, base(c).setContentTitle(titulo).setContentText(texto)
                .setStyle(new Notification.BigTextStyle().bigText(texto)).setContentIntent(p).setAutoCancel(true)
                .setVisibility(Notification.VISIBILITY_PRIVATE).setPublicVersion(escondida).build());
    }

    private static Notification.Builder base(Context c) {
        return new Notification.Builder(c, CANAL).setSmallIcon(R.drawable.aviso).setColor(0xFF7A5F00);
    }
}
