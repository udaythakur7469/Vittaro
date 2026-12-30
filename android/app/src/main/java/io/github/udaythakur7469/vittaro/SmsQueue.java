package io.github.udaythakur7469.vittaro;

import android.content.Context;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;

import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/**
 * Holds bank messages that arrived while Vittaro was closed or locked.
 * The file is encrypted with an Android Keystore key that never leaves the phone's secure hardware or keystore.
 * The app reads and clears it after you unlock.
 */
final class SmsQueue {
    private static final String ALIAS = "vittaro_sms_queue";
    private static final String FILE = "sms_queue.bin";
    private static final int MAX = 200;
    private static final Object LOCK = new Object();

    private SmsQueue() {}

    private static SecretKey key() throws Exception {
        KeyStore ks = KeyStore.getInstance("AndroidKeyStore");
        ks.load(null);
        if (ks.containsAlias(ALIAS)) {
            return (SecretKey) ks.getKey(ALIAS, null);
        }
        KeyGenerator kg = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
        kg.init(new KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setKeySize(256)
                .build());
        return kg.generateKey();
    }

    private static JSONArray read(Context c) throws Exception {
        File f = new File(c.getFilesDir(), FILE);
        if (!f.exists()) return new JSONArray();
        byte[] all;
        try (FileInputStream in = new FileInputStream(f)) {
            all = new byte[(int) f.length()];
            int off = 0;
            while (off < all.length) {
                int n = in.read(all, off, all.length - off);
                if (n < 0) break;
                off += n;
            }
        }
        if (all.length < 13) return new JSONArray();
        byte[] iv = new byte[12];
        System.arraycopy(all, 0, iv, 0, 12);
        Cipher ci = Cipher.getInstance("AES/GCM/NoPadding");
        ci.init(Cipher.DECRYPT_MODE, key(), new GCMParameterSpec(128, iv));
        byte[] plain = ci.doFinal(all, 12, all.length - 12);
        return new JSONArray(new String(plain, StandardCharsets.UTF_8));
    }

    private static void write(Context c, JSONArray arr) throws Exception {
        Cipher ci = Cipher.getInstance("AES/GCM/NoPadding");
        ci.init(Cipher.ENCRYPT_MODE, key());
        byte[] iv = ci.getIV();
        byte[] ct = ci.doFinal(arr.toString().getBytes(StandardCharsets.UTF_8));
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

    static void add(Context c, String sender, String body, long ts) {
        synchronized (LOCK) {
            try {
                JSONArray arr = read(c);
                JSONObject o = new JSONObject();
                o.put("sender", sender);
                o.put("body", body);
                o.put("ts", ts);
                arr.put(o);
                if (arr.length() > MAX) {
                    JSONArray cut = new JSONArray();
                    for (int i = arr.length() - MAX; i < arr.length(); i++) cut.put(arr.get(i));
                    arr = cut;
                }
                write(c, arr);
            } catch (Exception ignored) {
                // If the queue cannot be saved, the message is simply not staged. It is never written unencrypted.
            }
        }
    }

    /** Returns every waiting message and empties the queue. */
    static JSONArray drain(Context c) {
        synchronized (LOCK) {
            try {
                JSONArray arr = read(c);
                if (arr.length() > 0) write(c, new JSONArray());
                return arr;
            } catch (Exception e) {
                new File(c.getFilesDir(), FILE).delete();
                return new JSONArray();
            }
        }
    }

    static void clear(Context c) {
        synchronized (LOCK) {
            new File(c.getFilesDir(), FILE).delete();
        }
    }

    static String b64(byte[] b) {
        return Base64.encodeToString(b, Base64.NO_WRAP);
    }
}
