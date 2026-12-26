package de.safar.app;

import android.Manifest;
import android.app.Activity;
import android.content.*;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.net.wifi.WifiManager;
import android.os.*;
import android.provider.MediaStore;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.util.Base64;
import android.view.*;
import android.webkit.*;
import java.io.*;
import java.security.SecureRandom;
import java.util.*;
import java.util.concurrent.*;

/** Eine WebView mit der Safar-App, dazu Server, Vorlesen, Kamera und GPS des Geräts. */
public class Main extends Activity {
    static final String HOST = "app.safar.invalid", HOME = "https://" + HOST + "/index.html";
    private WebView web; private Server server; private String pin; private volatile String base; private TextToSpeech tts; private volatile boolean voice; private WifiManager.MulticastLock lock;
    private final ExecutorService io = Executors.newFixedThreadPool(4); private SharedPreferences prefs;
    private PermissionRequest camAsk; private GeolocationPermissions.Callback geoAsk; private String geoOrigin; private ValueCallback<Uri[]> fileAsk; private boolean photoWait;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b); prefs = getSharedPreferences("safar", MODE_PRIVATE); base = prefs.getString("base", null);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); getWindow().setStatusBarColor(Color.rgb(251, 245, 233)); getWindow().setNavigationBarColor(Color.BLACK); getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR);
        web = new WebView(this); web.setBackgroundColor(Color.rgb(251, 245, 233)); setContentView(web); WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setGeolocationEnabled(true); s.setMediaPlaybackRequiresUserGesture(false); s.setAllowFileAccess(false); s.setAllowContentAccess(true); s.setTextZoom(100); s.setSupportZoom(false);
        web.addJavascriptInterface(new Bridge(), "SafarNative");
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl(); if (!HOST.equals(u.getHost())) return "blob".equals(u.getScheme()) || "data".equals(u.getScheme()) ? null : none(); String p = u.getPath(); if (p == null || p.equals("/")) p = "/index.html";
                try { String m = Server.mime(p); int i = m.indexOf(';'); return new WebResourceResponse(i < 0 ? m : m.substring(0, i), i < 0 ? null : "utf-8", getAssets().open("web" + p)); } catch (IOException e) { return none(); }
            }
            @Override public boolean shouldOverrideUrlLoading(WebView v, String url) { return !HOST.equals(Uri.parse(url).getHost()); }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public void onPermissionRequest(final PermissionRequest r) { runOnUiThread(new Runnable() { public void run() {
                if (!HOST.equals(r.getOrigin().getHost()) || !Arrays.asList(r.getResources()).contains(PermissionRequest.RESOURCE_VIDEO_CAPTURE)) { r.deny(); return; }
                if (has(Manifest.permission.CAMERA)) r.grant(new String[]{PermissionRequest.RESOURCE_VIDEO_CAPTURE}); else { camAsk = r; requestPermissions(new String[]{Manifest.permission.CAMERA}, 1); } } }); }
            @Override public void onGeolocationPermissionsShowPrompt(String o, GeolocationPermissions.Callback c) { if (!HOST.equals(Uri.parse(o).getHost())) { c.invoke(o, false, false); return; } if (has(Manifest.permission.ACCESS_FINE_LOCATION)) c.invoke(o, true, false); else { geoAsk = c; geoOrigin = o; requestPermissions(new String[]{Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION}, 2); } }
            @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> c, FileChooserParams p) { if (fileAsk != null) fileAsk.onReceiveValue(null); fileAsk = c; if (has(Manifest.permission.CAMERA)) photo(); else { photoWait = true; requestPermissions(new String[]{Manifest.permission.CAMERA}, 3); } return true; }
        });
        tts = new TextToSpeech(this, new TextToSpeech.OnInitListener() { public void onInit(int st) { if (st != TextToSpeech.SUCCESS) return; int l = tts.setLanguage(Locale.GERMAN); voice = l >= 0; tts.setSpeechRate(.9f); tts.setOnUtteranceProgressListener(new UtteranceProgressListener() { @Override public void onStart(String i) { } @Override public void onDone(String i) { js("window.SafarSaid&&SafarSaid('" + i + "')"); } @Override public void onError(String i) { onDone(i); } }); } });
        if (prefs.getBoolean("host", false)) try { io.submit(new Callable<Boolean>() { public Boolean call() { return host(); } }).get(5, TimeUnit.SECONDS); } catch (Exception e) { } web.loadUrl(HOME);
    }
    private static WebResourceResponse none() { WebResourceResponse r = new WebResourceResponse("text/plain", "utf-8", new ByteArrayInputStream(new byte[0])); r.setStatusCodeAndReasonPhrase(404, "Nicht gefunden"); return r; }
    private boolean has(String p) { return checkSelfPermission(p) == PackageManager.PERMISSION_GRANTED; }
    private void js(final String s) { runOnUiThread(new Runnable() { public void run() { if (web != null) web.evaluateJavascript(s, null); } }); }

    @Override public void onRequestPermissionsResult(int c, String[] p, int[] g) {
        boolean ok = g.length > 0 && g[0] == PackageManager.PERMISSION_GRANTED;
        if (c == 1 && camAsk != null) { if (ok) camAsk.grant(new String[]{PermissionRequest.RESOURCE_VIDEO_CAPTURE}); else camAsk.deny(); camAsk = null; }
        if (c == 2 && geoAsk != null) { geoAsk.invoke(geoOrigin, ok, false); geoAsk = null; }
        if (c == 3 && photoWait) { photoWait = false; if (ok) photo(); else done(null); }
    }
    private void done(Uri u) { if (fileAsk != null) { fileAsk.onReceiveValue(u == null ? null : new Uri[]{u}); fileAsk = null; } }
    private void photo() {
        try { File f = Photo.file(this); f.getParentFile().mkdirs(); f.delete(); Uri u = Photo.uri(); Intent i = new Intent(MediaStore.ACTION_IMAGE_CAPTURE); i.putExtra(MediaStore.EXTRA_OUTPUT, u); i.setClipData(ClipData.newRawUri("", u)); i.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION); startActivityForResult(i, 7); } catch (ActivityNotFoundException e) { done(null); }
    }
    @Override protected void onActivityResult(int c, int r, Intent d) { if (c == 7) done(r == RESULT_OK && Photo.file(this).length() > 0 ? Photo.uri() : null); }
    @Override public void onBackPressed() { web.evaluateJavascript("!!(window.SafarBack&&SafarBack())", new ValueCallback<String>() { public void onReceiveValue(String v) { if (!"true".equals(v)) moveTaskToBack(true); } }); }
    @Override protected void onDestroy() { if (tts != null) tts.shutdown(); if (server != null) server.close(); if (lock != null && lock.isHeld()) lock.release(); io.shutdownNow(); WebView w = web; web = null; if (w != null) w.destroy(); super.onDestroy(); }

    private synchronized boolean host() {
        if (server != null) return true;
        try { pin = new java.math.BigInteger(130, new SecureRandom()).toString(32); server = new Server(new Server.Files() { public InputStream open(String p) throws IOException { return getAssets().open("web/" + p); } }, new File(getFilesDir(), "daten.json"), pin, 8080);
            WifiManager w = (WifiManager) getApplicationContext().getSystemService(WIFI_SERVICE); if (w != null) { lock = w.createMulticastLock("safar"); lock.setReferenceCounted(false); lock.acquire(); } prefs.edit().putBoolean("host", true).apply(); return true; } catch (Exception e) { return false; }
    }
    private synchronized String local() { return server == null ? null : "http://127.0.0.1:" + server.port(); }

    /** Nur diese Methoden sieht die Web-App. */
    public final class Bridge {
        @JavascriptInterface public boolean startHost() { return host(); }
        @JavascriptInterface public String hostUrl() { String l = local(), a = Server.address(); return l == null || a == null ? "" : "http://" + a + ":" + l.substring(l.lastIndexOf(':') + 1); }
        @JavascriptInterface public boolean canSpeak() { return voice; }
        @JavascriptInterface public void speak(String id, String t) { Bundle b = new Bundle(); if (!id.matches("[a-z0-9]+") || t.length() > 3000 || tts.speak(t, TextToSpeech.QUEUE_FLUSH, b, id) != TextToSpeech.SUCCESS) js("window.SafarSaid&&SafarSaid('" + (id.matches("[a-z0-9]+") ? id : "") + "')"); }
        @JavascriptInterface public void stopSpeak() { tts.stop(); }
        @JavascriptInterface public void api(final int id, final String method, final String path, final String body, final boolean boss) {
            io.execute(new Runnable() { public void run() { String u = boss ? local() : base; Object[] r = u == null ? new Object[]{0, "{}"} : Server.call(u, "POST".equals(method) ? "POST" : "GET", path, "POST".equals(method) ? body : null, boss ? pin : null, 5000); js("SafarCb(" + id + "," + r[0] + "," + quote((String) r[1]) + ")"); } });
        }
        /** Lehrkraft-Gerät suchen: Adresse aus dem QR-Code, dieses Gerät, zuletzt benutzte Adresse, Hotspot, Rundruf im WLAN */
        @JavascriptInterface public void find(final int id, final String code, final String hint) {
            io.execute(new Runnable() { public void run() { String u = null; if (code.matches("[A-Z0-9]{6}")) { List<String> l = new ArrayList<String>(); if (hint != null && hint.matches("https?://[A-Za-z0-9.:-]+")) l.add(hint); l.add(local()); l.add(base); String g = gateway(); if (g != null) l.add("http://" + g + ":8080"); u = Server.find(code, l); } if (u != null) { base = u; prefs.edit().putString("base", u).apply(); } js("SafarCb(" + id + "," + (u == null ? 404 : 200) + ",'{}')"); } });
        }
        @JavascriptInterface public String savePdf(String b64, String name) { try { return store(Base64.decode(b64, Base64.DEFAULT), name.replaceAll("[^A-Za-z0-9 ._-]", "")); } catch (Exception e) { return ""; } }
    }
    private String gateway() { try { WifiManager w = (WifiManager) getApplicationContext().getSystemService(WIFI_SERVICE); int g = w.getDhcpInfo().gateway; return g == 0 ? null : (g & 255) + "." + (g >> 8 & 255) + "." + (g >> 16 & 255) + "." + (g >> 24 & 255); } catch (Exception e) { return null; } }
    private static String quote(String s) { return Json.write(s).replace("<", "\\u003c"); }
    private String store(byte[] d, String name) throws IOException {
        if (Build.VERSION.SDK_INT >= 29) { ContentValues v = new ContentValues(); v.put("_display_name", name); v.put("mime_type", "application/pdf"); v.put("relative_path", "Download/"); Uri u = getContentResolver().insert(Uri.parse("content://media/external/downloads"), v); if (u == null) return ""; OutputStream o = getContentResolver().openOutputStream(u); o.write(d); o.close(); return "Downloads"; }
        File dir = getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS); FileOutputStream o = new FileOutputStream(new File(dir, name)); o.write(d); o.close(); return "Android/data/de.safar.app";
    }
}
