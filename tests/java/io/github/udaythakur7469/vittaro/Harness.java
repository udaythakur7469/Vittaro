package io.github.udaythakur7469.vittaro;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Paths;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** Test helper (not part of the app): reads a JSON file, runs the Android-side parser and alert logic, prints one line per result. */
public class Harness {
    static String s; static int i;
    static void ws() { while (i < s.length() && Character.isWhitespace(s.charAt(i))) i++; }
    static Object val() {
        ws(); char c = s.charAt(i);
        if (c == '{') { Map<String, Object> m = new LinkedHashMap<>(); i++; ws(); if (s.charAt(i) == '}') { i++; return m; }
            while (true) { ws(); String k = str(); ws(); i++; m.put(k, val()); ws(); if (s.charAt(i++) == '}') return m; } }
        if (c == '[') { List<Object> l = new ArrayList<>(); i++; ws(); if (s.charAt(i) == ']') { i++; return l; }
            while (true) { l.add(val()); ws(); if (s.charAt(i++) == ']') return l; } }
        if (c == '"') return str();
        if (s.startsWith("true", i)) { i += 4; return Boolean.TRUE; }
        if (s.startsWith("false", i)) { i += 5; return Boolean.FALSE; }
        if (s.startsWith("null", i)) { i += 4; return null; }
        int j = i; while (j < s.length() && "+-0123456789.eE".indexOf(s.charAt(j)) >= 0) j++;
        String n = s.substring(i, j); i = j;
        return n.contains(".") || n.contains("e") || n.contains("E") ? (Object) Double.valueOf(n) : (Object) Long.valueOf(n);
    }
    static String str() {
        StringBuilder b = new StringBuilder(); i++;
        while (s.charAt(i) != '"') {
            char c = s.charAt(i++);
            if (c == '\\') { char d = s.charAt(i++);
                switch (d) { case 'n': b.append('\n'); break; case 't': b.append('\t'); break; case 'r': b.append('\r'); break;
                    case 'b': b.append('\b'); break; case 'f': b.append('\f'); break;
                    case 'u': b.append((char) Integer.parseInt(s.substring(i, i + 4), 16)); i += 4; break; default: b.append(d); }
            } else b.append(c);
        }
        i++; return b.toString();
    }

    @SuppressWarnings("unchecked")
    public static void main(String[] a) throws Exception {
        s = new String(Files.readAllBytes(Paths.get(a[0])), StandardCharsets.UTF_8); i = 0;
        Map<String, Object> root = (Map<String, Object>) val();
        List<Object> rules = (List<Object>) root.get("rules");
        StringBuilder out = new StringBuilder();
        for (Object o : (List<Object>) root.get("msgs")) {
            Map<String, Object> m = (Map<String, Object>) o;
            SmsParser.Result r = SmsParser.parseAny(String.valueOf(m.get("sender")), String.valueOf(m.get("body")), rules);
            out.append("P|").append(r.status).append('|').append(r.dir).append('|').append(r.amt).append('|').append(r.merchant).append('\n');
        }
        Map<String, Object> sheet = (Map<String, Object>) root.get("sheet");
        if (sheet != null) for (Object o : (List<Object>) root.get("cases")) {
            Map<String, Object> c = (Map<String, Object>) o;
            List<AlertLogic.Alert> al = AlertLogic.evaluate(sheet, AlertLogic.num(c.get("amt")), String.valueOf(c.get("merchant")), AlertLogic.num(c.get("now")));
            out.append("A");
            for (AlertLogic.Alert x : al) out.append('|').append(x.kind).append(':').append(x.title).append(':').append(x.body);
            out.append('\n');
        }
        System.out.print(out);
    }
}
