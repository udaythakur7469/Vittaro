package io.github.udaythakur7469.vittaro;

import android.Manifest;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;
import android.provider.Telephony;
import android.telephony.SmsMessage;

import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.regex.Pattern;

/**
 * Listens for new text messages. Only messages that look like bank alerts are kept:
 * the sender must be a short-code style header such as AD-HDFCBK-S (not a person's phone number)
 * and the text must mention money. Everything else is ignored and never stored.
 * Nothing leaves the phone. The message is kept encrypted until the app is unlocked.
 */
public class SmsReceiver extends BroadcastReceiver {
    static final String PREFS = "vittaro_native";
    static final String KEY_SMS_ON = "sms_on";
    static final String CHANNEL = "staged";

    private static final Pattern HEADER = Pattern.compile("^[A-Za-z]{2}-[A-Za-z0-9]{3,10}(-[A-Za-z])?$|^[A-Za-z][A-Za-z0-9]{4,10}$");
    private static final Pattern MONEY = Pattern.compile("(?i)(rs\\.?|inr|\u20B9|debited|credited|a/c|acct|upi)");

    @Override
    public void onReceive(Context ctx, Intent intent) {
        if (intent == null || !Telephony.Sms.Intents.SMS_RECEIVED_ACTION.equals(intent.getAction())) return;
        SharedPreferences sp = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        if (!sp.getBoolean(KEY_SMS_ON, false)) return;
        SmsMessage[] parts = Telephony.Sms.Intents.getMessagesFromIntent(intent);
        if (parts == null || parts.length == 0) return;
        Map<String, StringBuilder> bySender = new LinkedHashMap<>();
        long ts = System.currentTimeMillis();
        for (SmsMessage m : parts) {
            if (m == null || m.getOriginatingAddress() == null || m.getMessageBody() == null) continue;
            StringBuilder sb = bySender.get(m.getOriginatingAddress());
            if (sb == null) {
                sb = new StringBuilder();
                bySender.put(m.getOriginatingAddress(), sb);
            }
            sb.append(m.getMessageBody());
            ts = m.getTimestampMillis();
        }
        boolean kept = false;
        for (Map.Entry<String, StringBuilder> e : bySender.entrySet()) {
            String sender = e.getKey(), body = e.getValue().toString();
            if (!HEADER.matcher(sender).matches()) continue;
            if (!MONEY.matcher(body).find()) continue;
            if (sp.getStringSet("not_payment", java.util.Collections.<String>emptySet()).contains(NotPay.hash(NotPay.signature(sender, body)))) continue;
            SmsQueue.add(ctx, sender, body, ts);
            AlertEngine.onSms(ctx, sender, body);
            if (AlertEngine.isPayment(ctx, sender, body)) kept = true;
        }
        if (kept) notifyStaged(ctx);
    }

    private static void notifyStaged(Context ctx) {
        if (Build.VERSION.SDK_INT >= 33
                && ContextCompat.checkSelfPermission(ctx, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            return;
        }
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT >= 26 && nm.getNotificationChannel(CHANNEL) == null) {
            NotificationChannel ch = new NotificationChannel(CHANNEL, "Bank messages to review", NotificationManager.IMPORTANCE_DEFAULT);
            ch.setDescription("Tells you a new transaction is waiting for you to confirm");
            ch.setLockscreenVisibility(android.app.Notification.VISIBILITY_SECRET);
            nm.createNotificationChannel(ch);
        }
        Intent open = new Intent(ctx, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent pi = PendingIntent.getActivity(ctx, 0, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        // No amounts or names here, so nothing private shows on a locked screen.
        NotificationCompat.Builder b = new NotificationCompat.Builder(ctx, CHANNEL)
                .setSmallIcon(android.R.drawable.ic_dialog_info)
                .setContentTitle("Transaction to review")
                .setContentText("Open Vittaro to confirm it.")
                .setVisibility(NotificationCompat.VISIBILITY_SECRET)
                .setAutoCancel(true)
                .setContentIntent(pi);
        NotificationManagerCompat.from(ctx).notify(4711, b.build());
    }
}
