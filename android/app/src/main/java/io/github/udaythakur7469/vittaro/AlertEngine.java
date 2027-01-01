package io.github.udaythakur7469.vittaro;

import android.content.Context;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.HashMap;
import java.util.Iterator;
import java.util.List;
import java.util.Map;

import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/**
 * Budget and unusual-spending alerts while Vittaro is closed.
 *
 * Your data is locked behind your PIN, so Android cannot read it while the app is closed. To still warn you, the app saves a small
 * "alert sheet" each time you unlock it: budget limits and what is spent so far, merchant rules, typical amounts, and any bank formats
 * you taught. It is encrypted with an Android Keystore key (the same kind that protects waiting bank messages), which does NOT need your PIN.
 * It holds no transaction list, no account numbers and no message text. You can switch it off in Notifications, which deletes it.
 */
final class AlertEngine {
    private static final String ALIAS = "vittaro_alert_sheet";
    private static final String FILE = "alert_sheet.bin";
    private static final Object LOCK = new Object();

    private AlertEngine() {}

    private static SecretKey key() throws Exception {
        KeyStore ks = KeyStore.getInstance("AndroidKeyStore");
        ks.load(null);
        if (ks.containsAlias(ALIAS)) return (SecretKey) ks.getKey(ALIAS, null);
        KeyGenerator kg = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
        kg.init(new KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setKeySize(256)
                .build());
        return kg.generateKey();
    }

    static void save(Context c, String json) throws Exception {
        synchronized (LOCK) {
            Cipher ci = Cipher.getInstance("AES/GCM/NoPadding");
            ci.init(Cipher.ENCRYPT_MODE, key());
            byte[] iv = ci.getIV(), ct = ci.doFinal(json.getBytes(StandardCharsets.UTF_8));
            File tmp = new File(c.getFilesDir(), FILE + ".tmp");
            try (FileOutputStream out = new FileOutputStream(tmp)) {
                out.write(iv);
                out.write(ct);
                out.getFD().sync();
            }
            File dst = new File(c.getFilesDir(), FILE);
            if (!tmp.renameTo(dst)) {
                dst.delete();
                tmp.renameTo(dst);
            }
        }
    }

    private static String load(Context c) {
        synchronized (LOCK) {
            try {
                File f = new File(c.getFilesDir(), FILE);
                if (!f.exists()) return null;
                byte[] all = new byte[(int) f.length()];
                try (FileInputStream in = new FileInputStream(f)) {
                    int off = 0;
                    while (off < all.length) {
                        int n = in.read(all, off, all.length - off);
                        if (n < 0) break;
                        off += n;
                    }
                }
                if (all.length < 13) return null;
                byte[] iv = new byte[12];
                System.arraycopy(all, 0, iv, 0, 12);
                Cipher ci = Cipher.getInstance("AES/GCM/NoPadding");
                ci.init(Cipher.DECRYPT_MODE, key(), new GCMParameterSpec(128, iv));
                return new String(ci.doFinal(all, 12, all.length - 12), StandardCharsets.UTF_8);
            } catch (Exception e) {
                return null;
            }
        }
    }

    static void clear(Context c) {
        synchronized (LOCK) {
            new File(c.getFilesDir(), FILE).delete();
        }
    }

    /** True only when the message reports money that really moved, so offers and requests stay silent. */
    static boolean isPayment(Context c, String sender, String body) {
        try {
            String json = load(c);
            Object fmt = json == null ? null : toMap(new JSONObject(json)).get("fmt");
            @SuppressWarnings("unchecked")
            List<Object> formats = fmt instanceof List ? (List<Object>) fmt : null;
            SmsParser.Result r = SmsParser.parseAny(sender, body, formats);
            return r != null && "parsed".equals(r.status) && !NotPaid.matches(body);
        } catch (Throwable e) {
            return false;
        }
    }

    /** Called for every bank message that arrives while reading is switched on. Never throws. */
    static void onSms(Context c, String sender, String body) {
        try {
            String json = load(c);
            if (json == null) return;
            Map<String, Object> sheet = toMap(new JSONObject(json));
            @SuppressWarnings("unchecked")
            List<Object> fmt = sheet.get("fmt") instanceof List ? (List<Object>) sheet.get("fmt") : null;
            SmsParser.Result r = SmsParser.parseAny(sender, body, fmt);
            if (r == null || !"parsed".equals(r.status) || !"debit".equals(r.dir) || NotPaid.matches(body)) return;
            long now = System.currentTimeMillis();
            List<AlertLogic.Alert> alerts = AlertLogic.evaluate(sheet, r.amt, r.merchant, now);
            save(c, toJson(sheet).toString());
            @SuppressWarnings("unchecked")
            Map<String, Object> set = sheet.get("set") instanceof Map ? (Map<String, Object>) sheet.get("set") : new HashMap<String, Object>();
            long at = now;
            if (AlertLogic.flag(set.get("quiet"), true)) {
                Calendar cal = Calendar.getInstance();
                String qs = String.valueOf(set.get("qs") == null ? "22:00" : set.get("qs")), qe = String.valueOf(set.get("qe") == null ? "07:00" : set.get("qe"));
                if (AlertLogic.inQuiet(cal.get(Calendar.HOUR_OF_DAY) * 60 + cal.get(Calendar.MINUTE), qs, qe)) {
                    int m = AlertLogic.mins(qe);
                    cal.set(Calendar.HOUR_OF_DAY, m / 60);
                    cal.set(Calendar.MINUTE, m % 60);
                    cal.set(Calendar.SECOND, 0);
                    cal.set(Calendar.MILLISECOND, 0);
                    if (cal.getTimeInMillis() <= now) cal.add(Calendar.DAY_OF_YEAR, 1);
                    at = cal.getTimeInMillis();
                }
            }
            int n = 0;
            for (AlertLogic.Alert a : alerts) {
                int id = (int) ((now % 1000000) * 10 + (n++)) + 100000;
                if (at > now + 1000) Reminders.later(c, id, at, a.title, a.body);
                else Reminders.show(c, id, a.title, a.body);
            }
        } catch (Throwable ignored) {
            // An alert is a convenience. If anything goes wrong the message is still queued and staged when the app is opened.
        }
    }

    static Map<String, Object> toMap(JSONObject o) throws Exception {
        Map<String, Object> m = new HashMap<>();
        for (Iterator<String> it = o.keys(); it.hasNext(); ) {
            String k = it.next();
            m.put(k, conv(o.get(k)));
        }
        return m;
    }

    private static Object conv(Object v) throws Exception {
        if (v instanceof JSONObject) return toMap((JSONObject) v);
        if (v instanceof JSONArray) {
            JSONArray a = (JSONArray) v;
            List<Object> l = new ArrayList<>();
            for (int i = 0; i < a.length(); i++) l.add(conv(a.get(i)));
            return l;
        }
        if (v == JSONObject.NULL) return null;
        return v;
    }

    @SuppressWarnings("unchecked")
    static Object toJson(Object v) throws Exception {
        if (v instanceof Map) {
            JSONObject o = new JSONObject();
            for (Map.Entry<String, Object> e : ((Map<String, Object>) v).entrySet()) o.put(e.getKey(), toJson(e.getValue()));
            return o;
        }
        if (v instanceof List) {
            JSONArray a = new JSONArray();
            for (Object x : (List<Object>) v) a.put(toJson(x));
            return a;
        }
        return v;
    }
}
