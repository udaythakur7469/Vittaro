package io.github.udaythakur7469.vittaro;

import java.util.regex.Pattern;

/** The same list as NOT_PAID in the app: wording that means no money moved. */
final class NotPaid {
    private static final Pattern P = Pattern.compile("\\b(otp|offer|apply now|pre-?approved|eligible|will be (debited|credited|deducted)|has requested|is requesting|collect request|limit (is|has|was) (now |been )?(revised|increased|updated|changed)|transactions? limit|statement is|failed|declined)\\b", Pattern.CASE_INSENSITIVE);

    private NotPaid() {}

    static boolean matches(String body) {
        return body != null && P.matcher(body).find();
    }
}
