package io.github.udaythakur7469.vittaro;

import android.Manifest;
import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;

import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;

import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Local reminders. The app decides what and when; this class only sets the alarms and shows the notifications.
 * The texts are generic (no names, no amounts) unless the app was told otherwise. Nothing is sent anywhere.
 * Alarms are "inexact", so Android may deliver them a few minutes late to save battery. That needs no special permission.
 */
public final class Reminders {
    static final String CHANNEL = "reminders";
    private static final String KEY = "reminders_json";

    private Reminders() {}

    static void schedule(Context c, JSONArray items) {
        SharedPreferences sp = c.getSharedPreferences(SmsReceiver.PREFS, Context.MODE_PRIVATE);
        cancelAll(c, sp);
        sp.edit().putString(KEY, items.toString()).apply();
        arm(c, items);
    }

    static void rearmFromPrefs(Context c) {
        SharedPreferences sp = c.getSharedPreferences(SmsReceiver.PREFS, Context.MODE_PRIVATE);
        try {
            arm(c, new JSONArray(sp.getString(KEY, "[]")));
        } catch (Exception ignored) {
        }
    }

    private static PendingIntent pending(Context c, int id, String title, String body, int flags) {
        Intent i = new Intent(c, ReminderReceiver.class).setAction("io.github.udaythakur7469.vittaro.REMIND." + id);
        i.putExtra("title", title);
        i.putExtra("body", body);
        return PendingIntent.getBroadcast(c, id, i, flags | PendingIntent.FLAG_IMMUTABLE);
    }

    private static void arm(Context c, JSONArray items) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        long now = System.currentTimeMillis();
        for (int k = 0; k < items.length(); k++) {
            try {
                JSONObject o = items.getJSONObject(k);
                long at = o.getLong("at");
                if (at <= now) continue;
                PendingIntent pi = pending(c, o.getInt("id"), o.getString("title"), o.getString("body"), PendingIntent.FLAG_UPDATE_CURRENT);
                am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
            } catch (Exception ignored) {
            }
        }
    }

    /** One extra reminder at a given time (used for alerts that arrive during quiet hours). */
    static void later(Context c, int id, long at, String title, String body) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pending(c, id, title, body, PendingIntent.FLAG_UPDATE_CURRENT));
    }

    private static void cancelAll(Context c, SharedPreferences sp) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        try {
            JSONArray old = new JSONArray(sp.getString(KEY, "[]"));
            for (int k = 0; k < old.length(); k++) {
                JSONObject o = old.getJSONObject(k);
                PendingIntent pi = pending(c, o.getInt("id"), "", "", PendingIntent.FLAG_NO_CREATE);
                if (pi != null) {
                    am.cancel(pi);
                    pi.cancel();
                }
            }
        } catch (Exception ignored) {
        }
    }

    static void show(Context c, int id, String title, String body) {
        if (Build.VERSION.SDK_INT >= 33
                && ContextCompat.checkSelfPermission(c, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            return;
        }
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT >= 26 && nm.getNotificationChannel(CHANNEL) == null) {
            NotificationChannel ch = new NotificationChannel(CHANNEL, "Reminders", NotificationManager.IMPORTANCE_DEFAULT);
            ch.setDescription("Daily nudge, bills, summaries and backup reminders");
            ch.setLockscreenVisibility(android.app.Notification.VISIBILITY_SECRET);
            nm.createNotificationChannel(ch);
        }
        Intent open = new Intent(c, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent pi = PendingIntent.getActivity(c, 1, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        NotificationCompat.Builder b = new NotificationCompat.Builder(c, CHANNEL)
                .setSmallIcon(android.R.drawable.ic_dialog_info)
                .setContentTitle(title)
                .setContentText(body)
                .setVisibility(NotificationCompat.VISIBILITY_SECRET)
                .setAutoCancel(true)
                .setContentIntent(pi);
        NotificationManagerCompat.from(c).notify(id, b.build());
    }

    public static class ReminderReceiver extends BroadcastReceiver {
        @Override
        public void onReceive(Context c, Intent i) {
            String t = i.getStringExtra("title"), b = i.getStringExtra("body");
            if (t == null || t.isEmpty()) return;
            show(c, (int) (System.currentTimeMillis() % 100000) + 10, t, b == null ? "" : b);
        }
    }

    public static class BootReceiver extends BroadcastReceiver {
        @Override
        public void onReceive(Context c, Intent i) {
            if (i != null && Intent.ACTION_BOOT_COMPLETED.equals(i.getAction())) {
                rearmFromPrefs(c);
                UpdateCheck.schedule(c);
            }
        }
    }
}
