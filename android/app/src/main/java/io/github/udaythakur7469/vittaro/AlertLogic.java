package io.github.udaythakur7469.vittaro;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * Decides whether a new bank debit should raise a budget or unusual-spending alert while Vittaro is closed.
 * It works only from the small "alert sheet" the app saved the last time it was unlocked:
 * budget limits and what is already spent, merchant-to-category rules, and typical amounts. No transaction history.
 * No Android imports, so it can be tested on a plain Java runtime.
 *
 * Sheet fields (all amounts in paise):
 *   startMs, endMs            the current budget month
 *   budget, spent             overall monthly budget and what is already spent (including messages waiting for review)
 *   cats: {id: {n,b,v}}       per category: name, budget, spent
 *   rules: {MERCHANT: catId}  merchant to category rules you taught
 *   avg: {catId: paise}       typical size of a spend in that category over the last 90 days
 *   fmt: [...]                formats you taught for unknown banks
 *   set: {budget,unusual,lockAmt,quiet,qs,qe,a80,a100}
 */
final class AlertLogic {
    private AlertLogic() {}

    static final class Alert {
        final String title, body, kind;
        Alert(String kind, String title, String body) { this.kind = kind; this.title = title; this.body = body; }
    }

    static long num(Object o) {
        if (o instanceof Number) return ((Number) o).longValue();
        try { return o == null ? 0 : Long.parseLong(String.valueOf(o)); } catch (Exception e) { return 0; }
    }

    static boolean flag(Object o, boolean dflt) {
        if (o == null) return dflt;
        if (o instanceof Boolean) return (Boolean) o;
        if (o instanceof Number) return ((Number) o).intValue() != 0;
        return dflt;
    }

    /** Rupee text with Indian digit grouping, e.g. 12345600 paise gives "Rs 1,23,456". */
    static String rs(long paise) {
        long r = Math.round(paise / 100.0);
        String s = Long.toString(Math.abs(r)), out;
        if (s.length() <= 3) out = s;
        else {
            String last3 = s.substring(s.length() - 3), rest = s.substring(0, s.length() - 3);
            StringBuilder sb = new StringBuilder();
            for (int i = 0; i < rest.length(); i++) {
                if (i > 0 && (rest.length() - i) % 2 == 0) sb.append(',');
                sb.append(rest.charAt(i));
            }
            out = sb + "," + last3;
        }
        return "Rs " + (r < 0 ? "-" : "") + out;
    }

    @SuppressWarnings("unchecked")
    static List<Alert> evaluate(Map<String, Object> sheet, long amt, String merchant, long nowMs) {
        List<Alert> out = new ArrayList<>();
        if (sheet == null || amt <= 0) return out;
        long start = num(sheet.get("startMs")), end = num(sheet.get("endMs"));
        if (end > 0 && (nowMs < start || nowMs >= end)) return out; // the saved month is over; the app refreshes it when opened
        Map<String, Object> set = sheet.get("set") instanceof Map ? (Map<String, Object>) sheet.get("set") : new HashMap<>();
        boolean wantBudget = flag(set.get("budget"), true), wantUnusual = flag(set.get("unusual"), true), lock = flag(set.get("lockAmt"), false);
        boolean a80 = flag(set.get("a80"), true), a100 = flag(set.get("a100"), true);
        String cat = null, key = merchant == null ? "" : merchant.toUpperCase(Locale.ROOT);
        if (!key.isEmpty() && sheet.get("rules") instanceof Map) {
            Object c = ((Map<String, Object>) sheet.get("rules")).get(key);
            if (c != null) cat = String.valueOf(c);
        }
        Map<String, Object> cats = sheet.get("cats") instanceof Map ? (Map<String, Object>) sheet.get("cats") : null;
        Map<String, Object> cm = cat != null && cats != null && cats.get(cat) instanceof Map ? (Map<String, Object>) cats.get(cat) : null;

        // 1. the category budget (one alert at most; "used up" wins over "80%")
        if (cm != null && wantBudget) {
            long b = num(cm.get("b")), v = num(cm.get("v"));
            Alert a = cross(b, v, amt, a80, a100, String.valueOf(cm.get("n")), lock);
            if (a != null) out.add(a);
        }
        // 2. the overall monthly budget
        if (wantBudget) {
            long b = num(sheet.get("budget")), v = num(sheet.get("spent"));
            Alert a = cross(b, v, amt, a80, a100, "Monthly", lock);
            if (a != null) out.add(a);
        }
        // 3. unusually large for its category (3 times the usual and more than Rs 1,000: the same rule the app uses)
        if (wantUnusual && cat != null && sheet.get("avg") instanceof Map) {
            long avg = num(((Map<String, Object>) sheet.get("avg")).get(cat));
            if (avg > 0 && amt > avg * 3 && amt > 100000) {
                String nm = cm != null ? String.valueOf(cm.get("n")) : "this category";
                out.add(new Alert("unusual", lock ? "Unusual spending" : "Unusual spending",
                        lock ? rs(amt) + " on " + nm + " is " + String.format(Locale.ROOT, "%.1f", (double) amt / avg) + "x your usual." : "Open Vittaro to take a look."));
            }
        }
        // remember it, so the next message is measured from here
        if (cm != null) cm.put("v", num(cm.get("v")) + amt);
        sheet.put("spent", num(sheet.get("spent")) + amt);
        return out;
    }

    private static Alert cross(long budget, long spent, long amt, boolean a80, boolean a100, String name, boolean lock) {
        if (budget <= 0) return null;
        double before = (double) spent / budget, after = (double) (spent + amt) / budget;
        if (before < 1 && after >= 1 && a100)
            return new Alert("budget", lock ? name + " budget is used up" : "Budget alert",
                    lock ? "Over by " + rs(spent + amt - budget) + "." : "Open Vittaro to see which budget.");
        if (before < 0.8 && after >= 0.8 && after < 1 && a80)
            return new Alert("budget", lock ? name + " budget at " + Math.round(after * 100) + "%" : "Budget alert",
                    lock ? rs(budget - spent - amt) + " left." : "Open Vittaro to see which budget.");
        return null;
    }

    /** True when the clock time (minutes after midnight) is inside quiet hours such as 22:00 to 07:00. */
    static boolean inQuiet(int minutes, String qs, String qe) {
        int s = mins(qs), e = mins(qe);
        return s > e ? (minutes >= s || minutes < e) : (minutes >= s && minutes < e);
    }

    static int mins(String hhmm) {
        try { String[] p = hhmm.split(":"); return Integer.parseInt(p[0]) * 60 + Integer.parseInt(p[1]); } catch (Exception e) { return 0; }
    }
}
