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

import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.Calendar;

/**
 * Asks GitHub once a day, around 5 am, whether a newer release exists and shows one notification per new version.
 * Nothing about you is sent. Android may delay the alarm to save battery.
 */
public final class UpdateCheck extends BroadcastReceiver {
    private static final String LATEST = "https://api.github.com/repos/udaythakur7469/vittaro/releases/latest";
    private static final String CHANNEL = "updates";
    private static final int ID = 4712;

    static void schedule(Context c) {
        Calendar at = Calendar.getInstance();
        at.set(Calendar.HOUR_OF_DAY, 5);
        at.set(Calendar.MINUTE, 0);
        at.set(Calendar.SECOND, 0);
        if (at.getTimeInMillis() <= System.currentTimeMillis()) at.add(Calendar.DAY_OF_YEAR, 1);
        PendingIntent pi = PendingIntent.getBroadcast(c, ID, new Intent(c, UpdateCheck.class),
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at.getTimeInMillis(), pi);
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        final Context c = context.getApplicationContext();
        schedule(c);
        final PendingResult done = goAsync();
        new Thread(() -> {
            try {
                check(c);
            } catch (Exception ignored) {
                // Offline or GitHub unreachable: tomorrow's check will try again.
            } finally {
                done.finish();
            }
        }).start();
    }

    private static void check(Context c) throws Exception {
        HttpURLConnection h = (HttpURLConnection) new URL(LATEST).openConnection();
        h.setConnectTimeout(4000);
        h.setReadTimeout(4000);
        h.setRequestProperty("Accept", "application/vnd.github+json");
        if (h.getResponseCode() != 200) return;
        StringBuilder sb = new StringBuilder();
        try (BufferedReader r = new BufferedReader(new InputStreamReader(h.getInputStream(), StandardCharsets.UTF_8))) {
            String line;
            while ((line = r.readLine()) != null) sb.append(line);
        }
        String latest = new JSONObject(sb.toString()).optString("tag_name", "").replaceFirst("^[vV]", "");
        String mine = c.getPackageManager().getPackageInfo(c.getPackageName(), 0).versionName;
        SharedPreferences sp = c.getSharedPreferences(MainActivity.UI_PREFS, Context.MODE_PRIVATE);
        if (!newer(latest, mine) || latest.equals(sp.getString("notified", ""))) return;
        if (Build.VERSION.SDK_INT >= 33
                && ContextCompat.checkSelfPermission(c, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            return;
        }
        if (Build.VERSION.SDK_INT >= 26) {
            ((NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE))
                    .createNotificationChannel(new NotificationChannel(CHANNEL, "App updates", NotificationManager.IMPORTANCE_DEFAULT));
        }
        Intent open = new Intent(c, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP)
                .putExtra(MainActivity.EXTRA_ACTION, "updates");
        PendingIntent pi = PendingIntent.getActivity(c, ID, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        NotificationManagerCompat.from(c).notify(ID, new NotificationCompat.Builder(c, CHANNEL)
                .setSmallIcon(android.R.drawable.stat_sys_download_done)
                .setContentTitle("Vittaro " + latest + " is available")
                .setContentText("Tap to update.")
                .setAutoCancel(true)
                .setContentIntent(pi)
                .build());
        sp.edit().putString("notified", latest).apply();
    }

    static boolean newer(String a, String b) {
        String[] x = a.split("\\."), y = b.split("\\.");
        for (int i = 0; i < Math.max(x.length, y.length); i++) {
            int p = num(x, i), q = num(y, i);
            if (p != q) return p > q;
        }
        return false;
    }

    private static int num(String[] parts, int i) {
        if (i >= parts.length) return 0;
        String d = parts[i].replaceAll("[^0-9].*$", "");
        return d.isEmpty() ? 0 : Integer.parseInt(d);
    }
}
