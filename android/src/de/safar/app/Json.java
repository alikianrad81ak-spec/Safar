package de.safar.app;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** Kleines JSON: Map, List, String, Double/Long, Boolean, null. */
final class Json {
    private final String s; private int i;
    private Json(String s) { this.s = s; }
    static Object parse(String s) { Json j = new Json(s); Object v = j.val(0); j.ws(); if (j.i != s.length()) throw new IllegalArgumentException("Rest"); return v; }
    @SuppressWarnings("unchecked") static Map<String, Object> obj(Object o) { return o instanceof Map ? (Map<String, Object>) o : null; }
    private void ws() { while (i < s.length() && " \n\r\t".indexOf(s.charAt(i)) >= 0) i++; }
    private Object val(int d) {
        if (d > 40) throw new IllegalArgumentException("tief"); ws(); char c = s.charAt(i);
        if (c == '{') { Map<String, Object> m = new LinkedHashMap<String, Object>(); i++; ws(); if (s.charAt(i) == '}') { i++; return m; } while (true) { ws(); String k = str(); ws(); exp(':'); m.put(k, val(d + 1)); ws(); if (s.charAt(i) == ',') { i++; continue; } exp('}'); return m; } }
        if (c == '[') { List<Object> l = new ArrayList<Object>(); i++; ws(); if (s.charAt(i) == ']') { i++; return l; } while (true) { l.add(val(d + 1)); ws(); if (s.charAt(i) == ',') { i++; continue; } exp(']'); return l; } }
        if (c == '"') return str();
        if (s.startsWith("true", i)) { i += 4; return Boolean.TRUE; } if (s.startsWith("false", i)) { i += 5; return Boolean.FALSE; } if (s.startsWith("null", i)) { i += 4; return null; }
        int a = i; while (i < s.length() && "+-0123456789.eE".indexOf(s.charAt(i)) >= 0) i++; String n = s.substring(a, i);
        if (n.matches("-?\\d{1,18}")) return Long.valueOf(n); return Double.valueOf(n);
    }
    private void exp(char c) { if (s.charAt(i) != c) throw new IllegalArgumentException("erwartet " + c); i++; }
    private String str() {
        exp('"'); StringBuilder b = new StringBuilder();
        while (true) { char c = s.charAt(i++); if (c == '"') return b.toString(); if (c != '\\') { b.append(c); continue; } c = s.charAt(i++);
            switch (c) { case 'n': b.append('\n'); break; case 't': b.append('\t'); break; case 'r': b.append('\r'); break; case 'b': b.append('\b'); break; case 'f': b.append('\f'); break; case 'u': b.append((char) Integer.parseInt(s.substring(i, i + 4), 16)); i += 4; break; default: b.append(c); } }
    }
    static String write(Object o) { StringBuilder b = new StringBuilder(); w(o, b); return b.toString(); }
    private static void w(Object o, StringBuilder b) {
        if (o == null) b.append("null");
        else if (o instanceof String) q((String) o, b);
        else if (o instanceof Map) { b.append('{'); boolean f = true; for (Map.Entry<?, ?> e : ((Map<?, ?>) o).entrySet()) { if (!f) b.append(','); f = false; q((String) e.getKey(), b); b.append(':'); w(e.getValue(), b); } b.append('}'); }
        else if (o instanceof List) { b.append('['); boolean f = true; for (Object x : (List<?>) o) { if (!f) b.append(','); f = false; w(x, b); } b.append(']'); }
        else if (o instanceof Double && (((Double) o).isNaN() || ((Double) o).isInfinite())) b.append("null");
        else b.append(o);
    }
    private static void q(String s, StringBuilder b) { b.append('"'); for (int k = 0; k < s.length(); k++) { char c = s.charAt(k); if (c == '"' || c == '\\') b.append('\\').append(c); else if (c < 32 || c == 0x2028 || c == 0x2029) b.append(String.format("\\u%04x", (int) c)); else b.append(c); } b.append('"'); }
}
