package de.safar.app;

import java.io.*;
import java.net.*;
import java.nio.charset.Charset;
import java.security.MessageDigest;
import java.util.*;
import java.util.concurrent.*;

/** Server im Gerät der Lehrkraft. Gleiche Regeln wie server.mjs: mit PIN alles, sonst nur das eigene Team. */
final class Server {
    interface Files { InputStream open(String path) throws IOException; }
    static final int UDP = 48080; static final Charset U = Charset.forName("UTF-8");
    private static final Set<String> TEAM = new HashSet<String>(Arrays.asList("animal", "here", "order", "stage", "found", "cur", "help", "coming", "pos", "movedAt", "seenAt", "startedAt", "signalOk", "bat", "at", "qr"));
    private final Files web; private final File data; private final String pin; private final ServerSocket sock; private DatagramSocket udp;
    private final ExecutorService pool = Executors.newFixedThreadPool(12);
    private Map<String, Object> trip; private Map<String, Object> teams = new LinkedHashMap<String, Object>();
    private final Map<String, long[]> fails = new HashMap<String, long[]>();

    Server(Files web, File data, String pin, int port) throws IOException {
        this.web = web; this.data = data; this.pin = pin; load(); ServerSocket s = null;
        for (int p = port; s == null; p++) try { ServerSocket t = new ServerSocket(); t.setReuseAddress(true); t.bind(new InetSocketAddress(p)); s = t; } catch (IOException e) { if (p > port + 8) throw e; }
        sock = s;
        Thread a = new Thread("safar-http") { public void run() { while (!sock.isClosed()) try { final Socket c = sock.accept(); c.setSoTimeout(15000); pool.execute(new Runnable() { public void run() { serve(c); } }); } catch (Exception e) { if (sock.isClosed()) return; } } }; a.setDaemon(true); a.start();
        Thread b = new Thread("safar-udp") { public void run() { listen(); } }; b.setDaemon(true); b.start();
    }
    int port() { return sock.getLocalPort(); }
    void close() { try { sock.close(); } catch (IOException e) { } if (udp != null) udp.close(); pool.shutdownNow(); }

    /** Antwortet Teams, die ihren Code suchen: „SAFAR? K7PM4X“ → „SAFAR! 8080“ */
    private void listen() {
        try { udp = new DatagramSocket(null); udp.setReuseAddress(true); udp.bind(new InetSocketAddress(UDP)); byte[] buf = new byte[64];
            while (!udp.isClosed()) { DatagramPacket p = new DatagramPacket(buf, buf.length); udp.receive(p); String m = new String(p.getData(), 0, p.getLength(), U); if (m.matches("SAFAR\\? [A-Z0-9]{6}") && has(m.substring(7))) { byte[] r = ("SAFAR! " + port()).getBytes(U); udp.send(new DatagramPacket(r, r.length, p.getSocketAddress())); } }
        } catch (Exception e) { /* Suche ist nur Komfort, die Adresse steht auch im QR-Code */ }
    }
    private synchronized boolean has(String c) { return teams.containsKey(c); }

    private void load() {
        try { InputStream in = new FileInputStream(data); Map<String, Object> m = Json.obj(Json.parse(new String(all(in, 5000000), U))); in.close(); trip = Json.obj(m.get("trip")); Map<String, Object> t = Json.obj(m.get("teams")); if (t != null) teams = t; } catch (Exception e) { }
    }
    private void save() throws IOException {
        File n = new File(data.getPath() + ".neu"); FileOutputStream o = new FileOutputStream(n); try { o.write(Json.write(state()).getBytes(U)); o.getFD().sync(); } finally { o.close(); }
        if (!n.renameTo(data)) throw new IOException("speichern");
    }
    private Map<String, Object> state() { Map<String, Object> m = new LinkedHashMap<String, Object>(); m.put("trip", trip); m.put("teams", teams); return m; }
    static Map<String, Object> merge(Map<String, Object> a, Map<String, Object> b) {
        Map<String, Object> o = new LinkedHashMap<String, Object>(); if (a != null) o.putAll(a);
        for (Map.Entry<String, Object> e : b.entrySet()) { Map<String, Object> x = Json.obj(o.get(e.getKey())), y = Json.obj(e.getValue()); o.put(e.getKey(), x != null && y != null ? merge(x, y) : e.getValue()); } return o;
    }
    static byte[] all(InputStream in, int max) throws IOException { ByteArrayOutputStream o = new ByteArrayOutputStream(); byte[] b = new byte[16384]; int n; while ((n = in.read(b)) > 0) { o.write(b, 0, n); if (o.size() > max) throw new IOException("zu groß"); } return o.toByteArray(); }

    private static String line(InputStream in) throws IOException { StringBuilder b = new StringBuilder(); int c; while ((c = in.read()) >= 0 && c != '\n') { if (c != '\r') b.append((char) c); if (b.length() > 8192) throw new IOException("Kopf"); } return c < 0 && b.length() == 0 ? null : b.toString(); }
    private void serve(Socket c) {
        try { InputStream in = new BufferedInputStream(c.getInputStream()); OutputStream out = new BufferedOutputStream(c.getOutputStream()); String r = line(in); if (r == null) return; String[] p = r.split(" "); if (p.length < 2) return;
            Map<String, String> h = new HashMap<String, String>(); String l; int k = 0; while ((l = line(in)) != null && l.length() > 0) { if (++k > 100) return; int i = l.indexOf(':'); if (i > 0) h.put(l.substring(0, i).trim().toLowerCase(Locale.ROOT), l.substring(i + 1).trim()); }
            String path = URLDecoder.decode(p[1].split("[?#]")[0], "UTF-8"); byte[] body = new byte[0]; int n = h.containsKey("content-length") ? Integer.parseInt(h.get("content-length")) : 0;
            if (n < 0 || n > 200000) { send(out, 413, "application/json", "{}".getBytes(U)); return; } if (n > 0) { body = new byte[n]; new DataInputStream(in).readFully(body); }
            if (path.startsWith("/api/")) { Object[] a; try { a = api(p[0], path.substring(5), h.get("x-pin"), new String(body, U), c.getInetAddress().getHostAddress()); } catch (RuntimeException e) { a = new Object[]{400, "{}"}; } send(out, (Integer) a[0], "application/json; charset=utf-8", ((String) a[1]).getBytes(U)); return; }
            if (path.equals("/")) path = "/index.html"; if (path.contains("..") || path.contains("\\")) { send(out, 404, "text/plain", new byte[0]); return; }
            byte[] f; try { InputStream x = web.open(path.substring(1)); f = all(x, 5000000); x.close(); } catch (IOException e) { send(out, 404, "text/plain", "Nicht gefunden".getBytes(U)); return; } send(out, 200, mime(path), f);
        } catch (Exception e) { } finally { try { c.close(); } catch (IOException e) { } }
    }
    static String mime(String p) { return p.endsWith(".html") ? "text/html; charset=utf-8" : p.endsWith(".js") ? "text/javascript; charset=utf-8" : p.endsWith(".css") ? "text/css; charset=utf-8" : p.endsWith(".png") ? "image/png" : p.endsWith(".woff2") ? "font/woff2" : p.endsWith(".webmanifest") ? "application/manifest+json" : "application/octet-stream"; }
    private static void send(OutputStream o, int code, String type, byte[] b) throws IOException { o.write(("HTTP/1.1 " + code + (code == 200 ? " OK" : " Fehler") + "\r\nContent-Type: " + type + "\r\nContent-Length: " + b.length + "\r\nCache-Control: no-store\r\nX-Content-Type-Options: nosniff\r\nConnection: close\r\n\r\n").getBytes(U)); o.write(b); o.flush(); }

    /** @return {Status, JSON} */
    synchronized Object[] api(String method, String a, String given, String body, String ip) throws IOException {
        if (a.equals("ping")) return new Object[]{200, "{\"safar\":1}"};
        long now = System.currentTimeMillis(); long[] f = fails.get(ip); if (f != null && f[1] < now - 60000) { fails.remove(ip); f = null; } if (f != null && f[0] >= 40) return new Object[]{429, "{}"};
        boolean boss = given != null && MessageDigest.isEqual(given.getBytes(U), pin.getBytes(U)); if (given != null && !boss) { miss(ip, now); return new Object[]{401, "{}"}; }
        Map<String, Object> op = null; if (method.equals("POST")) { op = Json.obj(Json.parse(body)); if (op == null) return new Object[]{400, "{}"}; }
        if (a.equals("all")) return boss ? new Object[]{200, Json.write(state())} : new Object[]{401, "{}"};
        if (a.equals("trip") && op != null) { if (!boss) return new Object[]{403, "{}"}; if (op.get("del") != null) trip = null; else if (Json.obj(op.get("set")) != null) trip = Json.obj(op.get("set")); else if (trip != null) trip = merge(trip, Json.obj(op.get("upd"))); save(); return new Object[]{200, "{}"}; }
        if (!a.matches("team/[A-Z0-9]{6}")) return new Object[]{404, "{}"}; String c = a.substring(5); Map<String, Object> t = Json.obj(teams.get(c));
        if (op == null) { if (t == null && !boss) miss(ip, now); Map<String, Object> r = new LinkedHashMap<String, Object>(); Object tr = null; if (t != null) tr = trip; else if (trip != null && trip.get("ended") != null) { Map<String, Object> e = new LinkedHashMap<String, Object>(); e.put("ended", trip.get("ended")); tr = e; } r.put("trip", tr); r.put("team", t); return new Object[]{200, Json.write(r)}; }
        if (boss) { if (op.get("del") != null) teams.remove(c); else if (Json.obj(op.get("set")) != null) teams.put(c, op.get("set")); else if (t != null) teams.put(c, merge(t, Json.obj(op.get("upd")))); else return new Object[]{404, "{}"}; }
        else { Map<String, Object> u = Json.obj(op.get("upd")); if (t == null || u == null) return new Object[]{403, "{}"}; Map<String, Object> ok = new LinkedHashMap<String, Object>(); for (Map.Entry<String, Object> e : u.entrySet()) if (TEAM.contains(e.getKey())) ok.put(e.getKey(), e.getValue()); teams.put(c, merge(t, ok)); }
        save(); return new Object[]{200, "{}"};
    }
    private void miss(String ip, long now) { long[] f = fails.get(ip); if (f == null) fails.put(ip, new long[]{1, now}); else f[0]++; }

    /** Adresse im WLAN oder Hotspot */
    static String address() {
        String best = null; try { for (NetworkInterface n : Collections.list(NetworkInterface.getNetworkInterfaces())) { if (!n.isUp() || n.isLoopback()) continue; String nm = n.getName(); for (InetAddress a : Collections.list(n.getInetAddresses())) if (a instanceof Inet4Address && a.isSiteLocalAddress()) { boolean w = nm.startsWith("wlan") || nm.startsWith("ap") || nm.startsWith("swlan") || nm.startsWith("softap"); if (best == null || w) best = a.getHostAddress(); } } } catch (Exception e) { } return best;
    }
    /** Sucht das Gerät der Lehrkraft, das diesen Code kennt. */
    static String find(String code, List<String> first) {
        for (String u : first) if (u != null && knows(u, code)) return u;
        DatagramSocket s = null; try { s = new DatagramSocket(); s.setBroadcast(true); s.setSoTimeout(700); byte[] q = ("SAFAR? " + code).getBytes(U);
            Set<InetAddress> to = new LinkedHashSet<InetAddress>(); to.add(InetAddress.getByName("255.255.255.255")); for (NetworkInterface n : Collections.list(NetworkInterface.getNetworkInterfaces())) for (InterfaceAddress a : n.getInterfaceAddresses()) if (a.getBroadcast() != null) to.add(a.getBroadcast());
            for (int k = 0; k < 4; k++) { for (InetAddress a : to) try { s.send(new DatagramPacket(q, q.length, a, UDP)); } catch (IOException e) { } try { DatagramPacket p = new DatagramPacket(new byte[64], 64); s.receive(p); String m = new String(p.getData(), 0, p.getLength(), U); if (m.matches("SAFAR! \\d{2,5}")) { String u = "http://" + p.getAddress().getHostAddress() + ":" + m.substring(7); if (knows(u, code)) return u; } } catch (SocketTimeoutException e) { } }
        } catch (Exception e) { } finally { if (s != null) s.close(); } return null;
    }
    static boolean knows(String base, String code) { Object[] r = call(base, "GET", "team/" + code, null, null, 1800); if ((Integer) r[0] != 200) return false; try { return Json.obj(Json.obj(Json.parse((String) r[1])).get("team")) != null; } catch (RuntimeException e) { return false; } }
    static Object[] call(String base, String method, String path, String body, String pin, int ms) {
        HttpURLConnection c = null; try { c = (HttpURLConnection) new URL(base + "/api/" + path).openConnection(); c.setConnectTimeout(ms); c.setReadTimeout(ms * 3); c.setUseCaches(false); c.setInstanceFollowRedirects(false); if (pin != null) c.setRequestProperty("X-Pin", pin); c.setRequestMethod(method);
            if (body != null) { byte[] b = body.getBytes(U); c.setDoOutput(true); c.setRequestProperty("Content-Type", "application/json"); c.setFixedLengthStreamingMode(b.length); OutputStream o = c.getOutputStream(); o.write(b); o.close(); }
            int code = c.getResponseCode(); InputStream in = code < 400 ? c.getInputStream() : c.getErrorStream(); String s = in == null ? "{}" : new String(all(in, 5000000), U); return new Object[]{code, s};
        } catch (Exception e) { return new Object[]{0, "{}"}; } finally { if (c != null) c.disconnect(); }
    }
}
