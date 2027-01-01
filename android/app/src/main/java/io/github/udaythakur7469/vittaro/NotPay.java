package io.github.udaythakur7469.vittaro;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Locale;

/** The same "shape" of a message as msgSig() in the app. Only a hash of it is kept outside the encrypted data. */
final class NotPay {
    private NotPay() {}

    static String signature(String sender, String body) {
        String head = (sender == null ? "" : sender).toUpperCase(Locale.ROOT).replaceFirst("^[A-Z]{2}-", "").replaceFirst("-[A-Z]$", "");
        String text = (body == null ? "" : body).toLowerCase(Locale.ROOT)
                .replaceAll("(https?://|www\\.)[^ \\t\\r\\n]+", "~")
                .replaceAll("[0-9]+([.,][0-9]+)*", "#")
                .replaceAll("#[-/ ]?(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*[-/ ]?#", "#")
                .replaceAll("[ \\t\\r\\n]+", " ")
                .trim();
        return head + "|" + text;
    }

    static String hash(String signature) {
        try {
            byte[] d = MessageDigest.getInstance("SHA-256").digest(signature.getBytes(StandardCharsets.UTF_8));
            StringBuilder out = new StringBuilder();
            for (byte b : d) out.append(String.format(Locale.ROOT, "%02x", b & 0xff));
            return out.toString();
        } catch (Exception e) {
            return "";
        }
    }
}
