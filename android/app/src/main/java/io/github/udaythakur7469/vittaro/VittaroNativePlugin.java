package io.github.udaythakur7469.vittaro;

import android.Manifest;
import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Build;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyPermanentlyInvalidatedException;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import android.view.WindowManager;

import androidx.activity.result.ActivityResult;
import androidx.biometric.BiometricManager;
import androidx.biometric.BiometricPrompt;
import androidx.core.content.ContextCompat;
import androidx.fragment.app.FragmentActivity;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;

import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/**
 * The only door between Vittaro's screens and the phone. Everything here is small on purpose.
 *  - setSecure:        block screenshots and the recent-apps preview
 *  - biometricStatus / bioEnroll / bioUnlock / bioClear: fingerprint or face unlock backed by the Android Keystore
 *  - saveFile:         let you pick where a backup or export is saved (system file picker)
 *  - smsEnable / drainSms: bank message detection
 */
@CapacitorPlugin(
        name = "VittaroNative",
        permissions = {
                @Permission(strings = {Manifest.permission.RECEIVE_SMS}, alias = "sms"),
                @Permission(strings = {Manifest.permission.POST_NOTIFICATIONS}, alias = "notifications")
        }
)
public class VittaroNativePlugin extends Plugin {
    private static final String BIO_ALIAS = "vittaro_quick_unlock";
    private static final int AUTH = BiometricManager.Authenticators.BIOMETRIC_STRONG;

    /* ---------- screenshots ---------- */

    @PluginMethod
    public void setSecure(PluginCall call) {
        final boolean on = Boolean.TRUE.equals(call.getBoolean("enabled", true));
        getContext().getSharedPreferences(MainActivity.UI_PREFS, Context.MODE_PRIVATE).edit().putBoolean(MainActivity.PREF_SECURE, on).apply();
        getActivity().runOnUiThread(() -> {
            if (on) getActivity().getWindow().setFlags(WindowManager.LayoutParams.FLAG_SECURE, WindowManager.LayoutParams.FLAG_SECURE);
            else getActivity().getWindow().clearFlags(WindowManager.LayoutParams.FLAG_SECURE);
            call.resolve();
        });
    }

    /* ---------- fingerprint and face ---------- */

    @PluginMethod
    public void biometricStatus(PluginCall call) {
        int r = BiometricManager.from(getContext()).canAuthenticate(AUTH);
        JSObject o = new JSObject();
        o.put("available", r == BiometricManager.BIOMETRIC_SUCCESS);
        call.resolve(o);
    }

    private SecretKey bioKey(boolean createNew) throws Exception {
        KeyStore ks = KeyStore.getInstance("AndroidKeyStore");
        ks.load(null);
        if (createNew && ks.containsAlias(BIO_ALIAS)) ks.deleteEntry(BIO_ALIAS);
        if (ks.containsAlias(BIO_ALIAS)) return (SecretKey) ks.getKey(BIO_ALIAS, null);
        KeyGenParameterSpec.Builder b = new KeyGenParameterSpec.Builder(BIO_ALIAS, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setKeySize(256)
                .setUserAuthenticationRequired(true)
                .setInvalidatedByBiometricEnrollment(true);
        if (Build.VERSION.SDK_INT >= 30) {
            b.setUserAuthenticationParameters(0, KeyProperties.AUTH_BIOMETRIC_STRONG);
        }
        KeyGenerator kg = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
        kg.init(b.build());
        return kg.generateKey();
    }

    private void prompt(PluginCall call, String title, String negative, BiometricPrompt.CryptoObject crypto, final BiometricPrompt.AuthenticationCallback cb) {
        final FragmentActivity act = getActivity();
        act.runOnUiThread(() -> {
            BiometricPrompt.PromptInfo info = new BiometricPrompt.PromptInfo.Builder()
                    .setTitle(title)
                    .setNegativeButtonText(negative)
                    .setAllowedAuthenticators(AUTH)
                    .build();
            new BiometricPrompt(act, ContextCompat.getMainExecutor(act), cb).authenticate(info, crypto);
        });
    }

    private void fail(PluginCall call, String code, String msg) {
        call.reject(msg, code);
    }

    /** Takes the data key from the app, locks it with a key that only your fingerprint or face can open, and hands back the locked copy. */
    @PluginMethod
    public void bioEnroll(final PluginCall call) {
        final String keyB64 = call.getString("key");
        if (keyB64 == null) {
            fail(call, "BAD_ARGS", "Missing key");
            return;
        }
        try {
            final byte[] raw = Base64.decode(keyB64, Base64.NO_WRAP);
            final Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
            c.init(Cipher.ENCRYPT_MODE, bioKey(true));
            prompt(call, call.getString("title", "Turn on quick unlock"), "Cancel", new BiometricPrompt.CryptoObject(c), new BiometricPrompt.AuthenticationCallback() {
                @Override
                public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult result) {
                    try {
                        Cipher cc = result.getCryptoObject().getCipher();
                        byte[] ct = cc.doFinal(raw);
                        JSObject o = new JSObject();
                        o.put("blob", Base64.encodeToString(cc.getIV(), Base64.NO_WRAP) + ":" + Base64.encodeToString(ct, Base64.NO_WRAP));
                        call.resolve(o);
                    } catch (Exception e) {
                        fail(call, "FAILED", "Could not lock the key");
                    }
                }

                @Override
                public void onAuthenticationError(int code, CharSequence msg) {
                    fail(call, "CANCELLED", String.valueOf(msg));
                }
            });
        } catch (Exception e) {
            fail(call, "FAILED", "Quick unlock is not available");
        }
    }

    /** Asks for your fingerprint or face, then returns the data key. */
    @PluginMethod
    public void bioUnlock(final PluginCall call) {
        final String blob = call.getString("blob");
        if (blob == null || !blob.contains(":")) {
            fail(call, "KEY_INVALIDATED", "No saved key");
            return;
        }
        try {
            String[] p = blob.split(":");
            final byte[] iv = Base64.decode(p[0], Base64.NO_WRAP);
            final byte[] ct = Base64.decode(p[1], Base64.NO_WRAP);
            final Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
            try {
                c.init(Cipher.DECRYPT_MODE, bioKey(false), new GCMParameterSpec(128, iv));
            } catch (KeyPermanentlyInvalidatedException e) {
                fail(call, "KEY_INVALIDATED", "Fingerprints or face data changed");
                return;
            }
            prompt(call, call.getString("title", "Unlock Vittaro"), "Use PIN", new BiometricPrompt.CryptoObject(c), new BiometricPrompt.AuthenticationCallback() {
                @Override
                public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult result) {
                    try {
                        byte[] raw = result.getCryptoObject().getCipher().doFinal(ct);
                        JSObject o = new JSObject();
                        o.put("key", Base64.encodeToString(raw, Base64.NO_WRAP));
                        call.resolve(o);
                    } catch (Exception e) {
                        fail(call, "KEY_INVALIDATED", "Saved key could not be opened");
                    }
                }

                @Override
                public void onAuthenticationError(int code, CharSequence msg) {
                    fail(call, "CANCELLED", String.valueOf(msg));
                }
            });
        } catch (KeyPermanentlyInvalidatedException e) {
            fail(call, "KEY_INVALIDATED", "Fingerprints or face data changed");
        } catch (Exception e) {
            fail(call, "KEY_INVALIDATED", "Quick unlock is not available");
        }
    }

    @PluginMethod
    public void bioClear(PluginCall call) {
        try {
            KeyStore ks = KeyStore.getInstance("AndroidKeyStore");
            ks.load(null);
            if (ks.containsAlias(BIO_ALIAS)) ks.deleteEntry(BIO_ALIAS);
        } catch (Exception ignored) {
        }
        call.resolve();
    }

    /* ---------- saving files ---------- */

    @PluginMethod
    public void saveFile(PluginCall call) {
        String name = call.getString("name", "Vittaro-file");
        String mime = call.getString("mime", "application/octet-stream");
        if (call.getString("text") == null) {
            call.reject("Nothing to save");
            return;
        }
        Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        i.addCategory(Intent.CATEGORY_OPENABLE);
        i.setType(mime);
        i.putExtra(Intent.EXTRA_TITLE, name);
        startActivityForResult(call, i, "saveFileResult");
    }

    @ActivityCallback
    private void saveFileResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        JSObject o = new JSObject();
        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null || result.getData().getData() == null) {
            o.put("saved", false);
            call.resolve(o);
            return;
        }
        Uri uri = result.getData().getData();
        try (OutputStream out = getContext().getContentResolver().openOutputStream(uri, "wt")) {
            if (out == null) throw new IllegalStateException("no stream");
            out.write(call.getString("text", "").getBytes(StandardCharsets.UTF_8));
            out.flush();
            o.put("saved", true);
            call.resolve(o);
        } catch (Exception e) {
            call.reject("Could not write the file");
        }
    }

    /* ---------- reminders and widget ---------- */

    @PluginMethod
    public void scheduleReminders(PluginCall call) {
        try {
            Reminders.schedule(getContext(), call.getArray("items", new JSArray()));
            call.resolve();
        } catch (Exception e) {
            call.reject("Could not set reminders");
        }
    }

    @PluginMethod
    public void setAlertSheet(PluginCall call) {
        try {
            String json = call.getString("json", "");
            new org.json.JSONObject(json);
            AlertEngine.save(getContext(), json);
            call.resolve();
        } catch (Exception e) {
            call.reject("Could not save the alert sheet");
        }
    }

    @PluginMethod
    public void clearAlertSheet(PluginCall call) {
        AlertEngine.clear(getContext());
        call.resolve();
    }

    @PluginMethod
    public void takeLaunchAction(PluginCall call) {
        JSObject o = new JSObject();
        String a = MainActivity.pendingAction;
        MainActivity.pendingAction = null;
        o.put("action", a == null ? "" : a);
        call.resolve(o);
    }

    /** Removes Vittaro's notifications from the phone once there is nothing left to deal with. */
    @PluginMethod
    public void clearNotifications(PluginCall call) {
        ((android.app.NotificationManager) getContext().getSystemService(android.content.Context.NOTIFICATION_SERVICE)).cancelAll();
        call.resolve();
    }

    @PluginMethod
    public void notifyNow(PluginCall call) {
        Reminders.show(getContext(), call.getInt("id", 77), call.getString("title", "Vittaro"), call.getString("body", ""));
        call.resolve();
    }

    @PluginMethod
    public void setWidget(PluginCall call) {
        SafeWidget.push(getContext(), call.getString("title", "Safe to spend today"), call.getString("amount", "Rs ••••"), call.getString("sub", ""));
        call.resolve();
    }

    /* ---------- automatic backup folder ---------- */

    @PluginMethod
    public void pickFolder(PluginCall call) {
        Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE);
        i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION);
        startActivityForResult(call, i, "pickFolderResult");
    }

    @ActivityCallback
    private void pickFolderResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        JSObject o = new JSObject();
        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null || result.getData().getData() == null) {
            o.put("picked", false);
            call.resolve(o);
            return;
        }
        Uri tree = result.getData().getData();
        getContext().getContentResolver().takePersistableUriPermission(tree, Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
        prefs().edit().putString("backup_tree", tree.toString()).apply();
        o.put("picked", true);
        call.resolve(o);
    }

    private androidx.documentfile.provider.DocumentFile folder() {
        String t = prefs().getString("backup_tree", null);
        if (t == null) return null;
        androidx.documentfile.provider.DocumentFile d = androidx.documentfile.provider.DocumentFile.fromTreeUri(getContext(), Uri.parse(t));
        return d != null && d.canWrite() ? d : null;
    }

    @PluginMethod
    public void writeToFolder(PluginCall call) {
        androidx.documentfile.provider.DocumentFile dir = folder();
        String name = call.getString("name"), text = call.getString("text");
        if (dir == null || name == null || text == null) {
            call.reject("Folder not available");
            return;
        }
        androidx.documentfile.provider.DocumentFile f = null;
        try {
            f = dir.createFile("application/octet-stream", name);
            if (f == null) throw new IllegalStateException("create failed");
            try (OutputStream out = getContext().getContentResolver().openOutputStream(f.getUri(), "wt")) {
                if (out == null) throw new IllegalStateException("no stream");
                out.write(text.getBytes(StandardCharsets.UTF_8));
                out.flush();
            }
            call.resolve();
        } catch (Exception e) {
            if (f != null) f.delete();
            call.reject("Could not write the backup");
        }
    }

    /** Keeps the newest few automatic backups and removes older ones. Only files that start with the given prefix are touched. */
    @PluginMethod
    public void pruneFolder(PluginCall call) {
        androidx.documentfile.provider.DocumentFile dir = folder();
        String prefix = call.getString("prefix", "Vittaro-auto-");
        int keep = call.getInt("keep", 7);
        if (dir == null || !prefix.startsWith("Vittaro-")) {
            call.resolve();
            return;
        }
        java.util.List<androidx.documentfile.provider.DocumentFile> list = new java.util.ArrayList<>();
        for (androidx.documentfile.provider.DocumentFile f : dir.listFiles()) {
            String n = f.getName();
            if (f.isFile() && n != null && n.startsWith(prefix) && n.endsWith(".vittaro")) list.add(f);
        }
        java.util.Collections.sort(list, (a, b) -> Long.compare(b.lastModified(), a.lastModified()));
        for (int i = keep; i < list.size(); i++) list.get(i).delete();
        call.resolve();
    }

    /* ---------- about this install ---------- */

    private static String hex(byte[] d, boolean colons) {
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < d.length; i++) {
            if (colons && i > 0) sb.append(':');
            sb.append(String.format("%02X", d[i]));
        }
        return sb.toString();
    }

    /** Reads the real fingerprints of the installed app so you can compare them with the ones published with a release. */
    @PluginMethod
    public void appInfo(PluginCall call) {
        try {
            Context c = getContext();
            android.content.pm.PackageManager pm = c.getPackageManager();
            String pkg = c.getPackageName();
            byte[] certBytes;
            if (Build.VERSION.SDK_INT >= 28) {
                android.content.pm.PackageInfo pi = pm.getPackageInfo(pkg, android.content.pm.PackageManager.GET_SIGNING_CERTIFICATES);
                certBytes = pi.signingInfo.getApkContentsSigners()[0].toByteArray();
            } else {
                @SuppressWarnings("deprecation")
                android.content.pm.PackageInfo pi = pm.getPackageInfo(pkg, android.content.pm.PackageManager.GET_SIGNATURES);
                @SuppressWarnings("deprecation")
                byte[] b = pi.signatures[0].toByteArray();
                certBytes = b;
            }
            java.security.MessageDigest cert = java.security.MessageDigest.getInstance("SHA-256");
            java.security.MessageDigest apk = java.security.MessageDigest.getInstance("SHA-256");
            try (java.io.InputStream in = new java.io.FileInputStream(c.getApplicationInfo().sourceDir)) {
                byte[] buf = new byte[65536];
                int n;
                while ((n = in.read(buf)) > 0) apk.update(buf, 0, n);
            }
            JSObject o = new JSObject();
            o.put("certSha256", hex(cert.digest(certBytes), true));
            o.put("apkSha256", hex(apk.digest(), false).toLowerCase());
            o.put("versionName", pm.getPackageInfo(pkg, 0).versionName);
            call.resolve(o);
        } catch (Exception e) {
            call.reject("Could not read app details");
        }
    }

    @PluginMethod
    public void openUrl(PluginCall call) {
        String url = call.getString("url", "");
        if (!url.startsWith("https://github.com/udaythakur7469/")) {
            call.reject("Link not allowed");
            return;
        }
        Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        getContext().startActivity(i);
        call.resolve();
    }

    /** Message shapes the user marked as "not a payment", so they are skipped while the app is closed. */
    @PluginMethod
    public void setIgnored(PluginCall call) {
        java.util.Set<String> out = new java.util.HashSet<>();
        JSArray sigs = call.getArray("sigs", new JSArray());
        for (int i = 0; i < sigs.length(); i++) out.add(NotPay.hash(sigs.optString(i)));
        getContext().getSharedPreferences(SmsReceiver.PREFS, Context.MODE_PRIVATE).edit().putStringSet("not_payment", out).apply();
        call.resolve();
    }

    @PluginMethod
    public void setCover(PluginCall call) {
        getContext().getSharedPreferences(MainActivity.UI_PREFS, Context.MODE_PRIVATE).edit()
                .putBoolean(MainActivity.PREF_COVER, Boolean.TRUE.equals(call.getBoolean("enabled", false))).apply();
        call.resolve();
    }

    /* ---------- updates ---------- */

    /**
     * Downloads a release APK from Vittaro's own GitHub releases, checks that it is Vittaro, signed with the same key and newer,
     * and hands it to Android's installer. Android asks the user to confirm.
     */
    @PluginMethod
    public void installUpdate(PluginCall call) {
        final String url = call.getString("url", ""), sha = call.getString("sha256", "");
        if (!url.toLowerCase(java.util.Locale.ROOT).startsWith("https://github.com/udaythakur7469/vittaro/releases/download/")) {
            call.reject("Link not allowed");
            return;
        }
        final Context c = getContext();
        if (Build.VERSION.SDK_INT >= 26 && !c.getPackageManager().canRequestPackageInstalls()) {
            Intent s = new Intent(android.provider.Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + c.getPackageName()));
            s.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            c.startActivity(s);
            JSObject o = new JSObject();
            o.put("needsPermission", true);
            call.resolve(o);
            return;
        }
        new Thread(() -> {
            java.io.File apk = new java.io.File(c.getCacheDir(), "vittaro-update.apk");
            try {
                java.net.HttpURLConnection h = (java.net.HttpURLConnection) new java.net.URL(url).openConnection();
                h.setConnectTimeout(15000);
                h.setReadTimeout(30000);
                if (h.getResponseCode() != 200) throw new Exception("Download failed");
                java.security.MessageDigest md = java.security.MessageDigest.getInstance("SHA-256");
                try (java.io.InputStream in = h.getInputStream(); java.io.OutputStream out = new java.io.FileOutputStream(apk)) {
                    byte[] buf = new byte[65536];
                    int n;
                    long total = h.getContentLength(), done = 0;
                    int last = -1;
                    while ((n = in.read(buf)) > 0) {
                        out.write(buf, 0, n);
                        md.update(buf, 0, n);
                        done += n;
                        int pct = total > 0 ? (int) (done * 100 / total) : 0;
                        if (pct != last) {
                            last = pct;
                            JSObject p = new JSObject();
                            p.put("pct", pct);
                            notifyListeners("updateProgress", p);
                        }
                    }
                }
                StringBuilder got = new StringBuilder();
                for (byte b : md.digest()) got.append(String.format(java.util.Locale.ROOT, "%02x", b & 0xff));
                if (!sha.isEmpty() && !sha.equalsIgnoreCase(got.toString())) throw new Exception("The file did not match its checksum");
                // Android refuses an update signed with a different key or older than the installed app.
                android.content.pm.PackageInfo next = c.getPackageManager().getPackageArchiveInfo(apk.getPath(), 0);
                if (next == null || !c.getPackageName().equals(next.packageName)) throw new Exception("That file is not Vittaro");
                Uri file = androidx.core.content.FileProvider.getUriForFile(c, c.getPackageName() + ".fileprovider", apk);
                Intent i = new Intent(Intent.ACTION_VIEW);
                i.setDataAndType(file, "application/vnd.android.package-archive");
                i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                c.startActivity(i);
                call.resolve(new JSObject());
            } catch (Exception e) {
                apk.delete();
                call.reject(e.getMessage() == null ? "Could not download the update" : e.getMessage());
            }
        }).start();
    }

    /* ---------- bank messages ---------- */

    private SharedPreferences prefs() {
        return getContext().getSharedPreferences(SmsReceiver.PREFS, Context.MODE_PRIVATE);
    }

    @PluginMethod
    public void smsEnable(PluginCall call) {
        boolean want = Boolean.TRUE.equals(call.getBoolean("enabled", false));
        if (!want) {
            prefs().edit().putBoolean(SmsReceiver.KEY_SMS_ON, false).apply();
            SmsQueue.clear(getContext());
            AlertEngine.clear(getContext());
            JSObject o = new JSObject();
            o.put("granted", false);
            call.resolve(o);
            return;
        }
        if (getPermissionState("sms") != PermissionState.GRANTED) {
            requestPermissionForAlias("sms", call, "smsPermResult");
            return;
        }
        askNotifications(call);
    }

    @PermissionCallback
    private void smsPermResult(PluginCall call) {
        if (getPermissionState("sms") != PermissionState.GRANTED) {
            JSObject o = new JSObject();
            o.put("granted", false);
            call.resolve(o);
            return;
        }
        askNotifications(call);
    }

    private void askNotifications(PluginCall call) {
        if (Build.VERSION.SDK_INT >= 33 && getPermissionState("notifications") != PermissionState.GRANTED) {
            requestPermissionForAlias("notifications", call, "notifPermResult");
            return;
        }
        finishEnable(call);
    }

    @PermissionCallback
    private void notifPermResult(PluginCall call) {
        // Notifications are a nicety. Detection still works if they are refused.
        finishEnable(call);
    }

    /* Reminders need this on Android 13 and newer, whether or not bank messages are on. */
    @PluginMethod
    public void requestNotifications(PluginCall call) {
        if (Build.VERSION.SDK_INT >= 33 && getPermissionState("notifications") != PermissionState.GRANTED) {
            requestPermissionForAlias("notifications", call, "notifOnlyResult");
            return;
        }
        notifOnlyResult(call);
    }

    @PermissionCallback
    private void notifOnlyResult(PluginCall call) {
        JSObject o = new JSObject();
        o.put("granted", Build.VERSION.SDK_INT < 33 || getPermissionState("notifications") == PermissionState.GRANTED);
        call.resolve(o);
    }

    private void finishEnable(PluginCall call) {
        prefs().edit().putBoolean(SmsReceiver.KEY_SMS_ON, true).apply();
        JSObject o = new JSObject();
        o.put("granted", true);
        call.resolve(o);
    }

    @PluginMethod
    public void drainSms(PluginCall call) {
        JSObject o = new JSObject();
        JSArray arr = new JSArray();
        org.json.JSONArray q = SmsQueue.drain(getContext());
        for (int i = 0; i < q.length(); i++) arr.put(q.opt(i));
        o.put("messages", arr);
        call.resolve(o);
    }
}
