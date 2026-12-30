package io.github.udaythakur7469.vittaro;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Bank message reader for the Android side. It is a line-for-line port of the rules in src/js/12-sms.js and
 * src/js/54-teach.js (the app's own reader), and a test checks that both give the same answers on the same messages.
 * It has no Android imports on purpose, so it can be tested on a plain Java runtime.
 * It only needs the direction, the amount and the merchant: that is all the closed-app alerts use.
 */
final class SmsParser {
    private SmsParser() {}

    static final class Result {
        String status;   // "parsed", "unknown" or "ignored"
        String reason = "";
        String bank = "";
        String dir = "";
        long amt;        // paise
        String merchant = "";
    }

    private static final String[][] BANKS = {
            {"SBI", "^(SBI|CBSSBI|ATMSBI|SBMSMS)"}, {"PNB", "^PNB"}, {"HDFC", "^HDFC"}, {"ICICI", "^ICICI"}, {"AXIS", "^AXIS"},
            {"KOTAK", "^(KOTAK|KMBL)"}, {"BOB", "^(BOB|BARODA)"}, {"CANARA", "^CAN(ARA|BNK)"}, {"IDFC", "^IDFC"},
            {"INDUSIND", "^INDUS"}, {"YES", "^YES(BNK|BK|BANK)"}, {"UNION", "^(UNIONB|UBOI|UNIBNK)"}, {"BOI", "^(BOI|BANKOF)"},
            {"INDIAN", "^(INDBNK|INDIANB)"}, {"PSB", "^(PSB|PUNSIN)"}, {"FEDERAL", "^(FEDBNK|FEDERAL)"}, {"IPPB", "^(IPPB|IPBMSG)"},
            {"AU", "^(AUBANK|AUSFB)"}
    };

    private static Pattern p(String re) { return Pattern.compile(re); }
    private static Pattern pi(String re) { return Pattern.compile(re, Pattern.CASE_INSENSITIVE); }

    static String normalize(String s) {
        return s == null ? "" : s.replaceAll("[\\s\\u00A0\\u1680\\u2000-\\u200A\\u2028\\u2029\\u202F\\u205F\\u3000\\uFEFF]+", " ").trim();
    }

    /** The part of the sender name that identifies the bank, e.g. "AD-HDFCBK-S" gives "HDFCBK". */
    static String header(String sender) {
        if (sender == null) return "";
        String[] parts = sender.toUpperCase(Locale.ROOT).replaceAll("\\s", "").split("-", -1);
        if (parts.length >= 3) return parts[1];
        if (parts.length == 2) return parts[0].matches("^[A-Z]{2}$") ? parts[1] : parts[0];
        return parts[0];
    }

    static String bankOf(String sender) {
        if (sender == null || sender.isEmpty()) return null;
        String tok = header(sender);
        for (String[] b : BANKS) if (Pattern.compile(b[1]).matcher(tok).find()) return b[0];
        return null;
    }

    static long money(String s) {
        try {
            String t = s.replace(",", "");
            if (t.isEmpty()) return 0;
            double d = Double.parseDouble(t);
            long v = (long) Math.floor(d * 100 + 0.5);
            return v;
        } catch (Exception e) {
            return 0;
        }
    }

    private static final Pattern AMT1 = pi("(?:rs\\.?|inr|\u20B9)\\s*([\\d,]+(?:\\.\\d{1,2})?)");
    private static final Pattern AMT2 = pi("([\\d,]+(?:\\.\\d{1,2})?)\\s*(?:rs\\.?|inr)\\b");
    private static final Pattern AMT_BEFORE = p("(bal|balance|limit|avl|available|clr|outstanding|due)\\W*$");

    static long amount(String t) {
        Matcher m = AMT1.matcher(t);
        while (m.find()) {
            String before = t.substring(Math.max(0, m.start() - 16), m.start()).toLowerCase(Locale.ROOT);
            if (AMT_BEFORE.matcher(before).find()) continue;
            long v = money(m.group(1));
            if (v > 0) return v;
        }
        Matcher m2 = AMT2.matcher(t);
        while (m2.find()) {
            long v = money(m2.group(1));
            if (v > 0) return v;
        }
        return 0;
    }

    private static final Pattern M_UPI = pi("\\bfor\\s+UPI[-/]\\s*([A-Za-z0-9][A-Za-z0-9 &'_-]{1,30}?)(?=\\s+(?:ref|on|if|not|call)|[.;,]|$)");
    private static final Pattern M_CRED = pi(";\\s*([A-Za-z0-9][A-Za-z0-9 &'_.-]{1,30}?)\\s+credited\\b");
    private static final Pattern M_VPA = pi("\\bVPA\\s+([\\w.\\-]+)@[\\w]+");
    private static final Pattern M_TO = pi("\\b(?:to|at)\\s+([\\w.\\-]+)@[\\w]+");
    private static final Pattern M_FROM = pi("\\b(?:from|by)\\s+([\\w.\\-]+)@[\\w]+");
    private static final Pattern M_BAD = pi("^(a/c|acct|account|card|your|the|rs|inr|\u20B9|neft|imps|rtgs|mobile|\\d)");
    private static final Pattern M_BAD2 = pi("^(NEFT|IMPS|RTGS)\\b");
    private static final String M_TAIL = "(?=\\s+(?:on|via|thru|through|using|ref|refno|upi|dt|date|avl|bal|if|not|call|towards|for)\\b|\\s*\\(|[.;,]|$)";
    private static final Pattern M_DEBIT = pi("\\b(?:to|at)\\s+(?:VPA\\s+)?([A-Za-z0-9@][^.;,\\n]*?)" + M_TAIL);
    private static final Pattern M_CREDIT = pi("\\b(?:from|by)\\s+(?:VPA\\s+)?([A-Za-z0-9@][^.;,\\n]*?)" + M_TAIL);

    static String pretty(String s) {
        String x = s.replaceAll("[._\\-]+", " ").replaceAll("\\d{6,}", "").trim();
        StringBuilder sb = new StringBuilder();
        Matcher m = Pattern.compile("\\b\\w").matcher(x);
        int last = 0;
        while (m.find()) {
            sb.append(x, last, m.start()).append(m.group().toUpperCase(Locale.ROOT));
            last = m.end();
        }
        sb.append(x.substring(last));
        return sb.toString();
    }

    static String merchant(String t, String dir) {
        Matcher m = M_UPI.matcher(t);
        if (m.find()) return m.group(1).trim();
        m = M_CRED.matcher(t);
        if (m.find()) return m.group(1).trim();
        m = M_VPA.matcher(t);
        if (m.find()) return pretty(m.group(1));
        m = M_TO.matcher(t);
        if (dir.equals("debit") && m.find()) return pretty(m.group(1));
        m = M_FROM.matcher(t);
        if (dir.equals("credit") && m.find()) return pretty(m.group(1));
        Matcher x = (dir.equals("credit") ? M_CREDIT : M_DEBIT).matcher(t);
        while (x.find()) {
            String c = x.group(1).trim();
            if (c.isEmpty() || M_BAD.matcher(c).find()) continue;
            if (M_BAD2.matcher(c).find()) continue;
            return c.replaceAll("@[\\w.]+$", "").trim();
        }
        return "";
    }

    private static final Pattern OTP = p("\\b(otp|one[- ]time|verification code|do not share|never share|cvv)\\b");
    private static final Pattern FAILED = p("\\b(failed|declined|unsuccessful|not successful|could not be processed|reversal failed|insufficient)\\b");
    private static final Pattern NOTICE = p("\\b(will be debited|to be debited|will be auto|scheduled|e-?mandate|mandate|upcoming|payment due|minimum (?:amount )?due|total (?:amt|amount) due|due (?:date|on|by)|statement|bill (?:is )?(?:generated|due))\\b");
    private static final Pattern DEBIT = p("\\b(debited|debit|spent|sent|paid|withdrawn|purchase|purchased|payment of|transferred from|dr)\\b");
    private static final Pattern CREDIT = p("\\b(credited|credit|received|deposited|refund|refunded|reversed|reversal|cr)\\b");
    private static final Pattern ACCT = pi("\\b(a/c|acct|account|card|upi)\\b");
    private static final Pattern PROMO = p("\\b(offer|reward points|limited period|pre-?approved|click here|apply now|win )\\b");
    private static final Pattern CC = p("\\bcredit card\\b");
    private static final Pattern CC_OK = p("\\b(credited|refund|reversed|received)\\b");
    private static final Pattern LOOKS = p("\\b(debit|credit|paid|spent|sent|received|withdraw|transfer|purchase|txn|transaction)");
    private static final Pattern DIGIT = p("\\d");
    private static final Pattern BAL_TAIL = p("\\b(bal(ance)?|avl)\\b[^.]*$");

    private static int search(Pattern re, String s) {
        Matcher m = re.matcher(s);
        return m.find() ? m.start() : -1;
    }

    static Result parseSms(String sender, String body) {
        Result r = new Result();
        String raw = normalize(body);
        String bank = bankOf(sender);
        if (bank == null) { r.status = "ignored"; r.reason = "sender"; return r; }
        if (raw.isEmpty()) { r.status = "ignored"; r.reason = "empty"; return r; }
        String low = raw.toLowerCase(Locale.ROOT);
        if (OTP.matcher(low).find()) { r.status = "ignored"; r.reason = "otp"; return r; }
        if (FAILED.matcher(low).find()) { r.status = "ignored"; r.reason = "failed"; return r; }
        if (NOTICE.matcher(low).find()) { r.status = "ignored"; r.reason = "notice"; return r; }
        int di = search(DEBIT, low), ci = search(CREDIT, low);
        boolean hasAcct = ACCT.matcher(raw).find();
        if (PROMO.matcher(low).find() && !hasAcct) { r.status = "ignored"; r.reason = "promo"; return r; }
        long amt = amount(raw);
        String dir = null;
        if (di >= 0 && (ci < 0 || di < ci)) dir = "debit";
        else if (ci >= 0 && (di < 0 || ci < di)) dir = "credit";
        if (CC.matcher(low).find() && "credit".equals(dir) && di < 0 && !CC_OK.matcher(low).find()) dir = null;
        if (amt == 0 || dir == null) {
            String head = low.substring(0, Math.min(25, low.length()));
            if (LOOKS.matcher(low).find() && DIGIT.matcher(low).find() && !BAL_TAIL.matcher(head).find()) {
                r.status = "unknown"; r.bank = bank; return r;
            }
            r.status = "ignored"; r.reason = "not a transaction"; return r;
        }
        r.status = "parsed"; r.bank = bank; r.dir = dir; r.amt = amt; r.merchant = merchant(raw, dir);
        return r;
    }

    /* ---- formats the person taught (see src/js/54-teach.js) ---- */

    private static final Pattern FMT_STOP = pi("^(on|via|thru|through|using|ref|refno|upi|dt|date|avl|bal|if|not|call|towards|for)$");
    private static final Pattern FMT_TOK = p("^[^a-z0-9\u20B9@/]+|[^a-z0-9\u20B9@/]+$");

    static String fmtTok(String w) {
        return FMT_TOK.matcher(w == null ? "" : w.toLowerCase(Locale.ROOT)).replaceAll("");
    }

    @SuppressWarnings("unchecked")
    static Result applyTaught(Map<String, Object> rule, String raw) {
        List<Object> amtPre = (List<Object>) rule.get("amtPre"), merPre = (List<Object>) rule.get("merPre");
        StringBuilder re = new StringBuilder();
        if (amtPre != null && !amtPre.isEmpty()) {
            for (int i = 0; i < amtPre.size(); i++) {
                if (i > 0) re.append("\\W+");
                re.append(Pattern.quote(String.valueOf(amtPre.get(i))));
            }
            re.append("\\W{0,3}");
        } else re.append("^");
        re.append("(?:rs\\.?|inr|\u20B9)?\\s*([\\d,]+(?:\\.\\d{1,2})?)");
        long amt = 0;
        Matcher am = pi(re.toString()).matcher(raw);
        if (am.find()) amt = money(am.group(1));
        if (!(amt > 0)) amt = amount(raw);
        String dirWord = String.valueOf(rule.get("dirWord") == null ? "" : rule.get("dirWord")), dir = null;
        if (!dirWord.isEmpty() && pi("(?:^|\\W)" + Pattern.quote(dirWord) + "(?:\\W|$)").matcher(raw).find()) dir = String.valueOf(rule.get("dir"));
        if (amt == 0 || dir == null) return null;
        String[] tk = raw.split(" ", -1);
        String[] tt = new String[tk.length];
        for (int i = 0; i < tk.length; i++) tt[i] = fmtTok(tk[i]);
        int start = -1, n = merPre == null ? 0 : merPre.size();
        if (n == 0) start = 0;
        else {
            for (int j = 0; j + n <= tt.length; j++) {
                boolean ok = true;
                for (int k = 0; k < n; k++) if (!tt[j + k].equals(String.valueOf(merPre.get(k)))) { ok = false; break; }
                if (ok) { start = j + n; break; }
            }
        }
        List<String> parts = new ArrayList<>();
        if (start >= 0) {
            for (int i = start; i < tk.length && parts.size() < 5; i++) {
                String w = tk[i];
                if (i > start && FMT_STOP.matcher(fmtTok(w)).find()) break;
                parts.add(w.replaceAll("[^A-Za-z0-9 &'@._-]", "").replaceAll("[.]+$", ""));
                if (w.matches("(?s).*[.,;:]$")) break;
            }
        }
        Result r = new Result();
        r.status = "parsed"; r.dir = dir; r.amt = amt; r.merchant = String.join(" ", parts).trim();
        return r;
    }

    /** Taught formats first, then the built-in rules. rules may be null. */
    @SuppressWarnings("unchecked")
    static Result parseAny(String sender, String body, List<Object> rules) {
        String raw = normalize(body), h = header(sender);
        if (rules != null) {
            for (Object o : rules) {
                Map<String, Object> rule = (Map<String, Object>) o;
                if (!h.equals(String.valueOf(rule.get("sender")))) continue;
                Result x = applyTaught(rule, raw);
                if (x != null) { x.bank = h; return x; }
            }
        }
        return parseSms(sender, body);
    }
}
