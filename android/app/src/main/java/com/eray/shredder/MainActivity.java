package com.eray.shredder;

import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.graphics.Color;
import android.graphics.Insets;
import android.net.Uri;
import android.os.*;
import android.print.*;
import android.provider.*;
import android.security.keystore.*;
import android.speech.tts.*;
import android.util.Base64;
import android.util.Log;
import android.view.*;
import android.webkit.*;
import android.widget.FrameLayout;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.security.*;
import java.util.*;
import java.util.concurrent.*;
import java.util.zip.*;
import javax.crypto.*;
import javax.crypto.spec.GCMParameterSpec;
import org.json.*;

/** The Android shell: files, key, network and system dialogs. Everything else is the same code as on the desktop. */
public class MainActivity extends Activity {
    static final String HOST = "appassets.androidplatform.net", HOME = "https://" + HOST + "/index.html", TAG = "Shredder"; // the library's storage is tied to this address: never change it
    static final String CSP = "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data: blob:; connect-src 'self'; worker-src 'self' blob:; media-src 'self' blob:; base-uri 'none'; form-action 'none'; frame-src 'none'; object-src 'none'";
    static final String API = "https://api.anthropic.com";
    private FrameLayout root; private Web web; private WebView printer; private final ExecutorService io = Executors.newCachedThreadPool(); private final Handler ui = new Handler(Looper.getMainLooper());
    private volatile boolean offline, busy; private boolean serving; private volatile String key; private String testApi = ""; private final Map<String, HttpURLConnection> calls = new ConcurrentHashMap<>(); private final Set<String> stopped = ConcurrentHashMap.newKeySet();
    private final List<String> queued = new ArrayList<>(); private boolean loaded; private TextToSpeech tts; private final SparseArrayCompat pending = new SparseArrayCompat(); private int req = 100; private ValueCallback<Uri[]> chooser; private File restoreDir;

    interface Done { void run(Intent data) throws Exception; }
    static class SparseArrayCompat extends android.util.SparseArray<Done> { }

    /** Drawing and timers must go on while a run is in progress and the window is hidden. */
    class Web extends WebView {
        int real = VISIBLE; Web(Context c) { super(c); }
        @Override protected void onWindowVisibilityChanged(int v) { real = v; super.onWindowVisibilityChanged(busy ? VISIBLE : v); }
        void settle() { super.onWindowVisibilityChanged(busy ? VISIBLE : real); }
        private ActionMode.Callback2 none(ActionMode.Callback cb) { return new ActionMode.Callback2() { // the app shows its own selection menu
            public boolean onCreateActionMode(ActionMode m, Menu n) { boolean r = cb.onCreateActionMode(m, n); if (!edit) n.clear(); return r; } public boolean onPrepareActionMode(ActionMode m, Menu n) { boolean r = cb.onPrepareActionMode(m, n); if (!edit) n.clear(); return r; }
            public boolean onActionItemClicked(ActionMode m, MenuItem i) { return cb.onActionItemClicked(m, i); } public void onDestroyActionMode(ActionMode m) { cb.onDestroyActionMode(m); }
            @Override public void onGetContentRect(ActionMode m, View v, android.graphics.Rect r) { if (cb instanceof ActionMode.Callback2) ((ActionMode.Callback2) cb).onGetContentRect(m, v, r); else super.onGetContentRect(m, v, r); } }; }
        @Override public ActionMode startActionMode(ActionMode.Callback cb, int type) { return super.startActionMode(none(cb), type); }
    }
    private volatile boolean edit; // a text field has the focus: keep Android's own cut, copy and paste

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b); getWindow().setDecorFitsSystemWindows(false); root = new FrameLayout(this); root.setBackgroundColor(0xFF15181C); setContentView(root);
        if (BuildConfig.DEBUG) { WebView.setWebContentsDebuggingEnabled(true); String a = getIntent().getStringExtra("api"); if (a != null && a.startsWith("http://127.0.0.1:")) testApi = a; }
        root.setOnApplyWindowInsetsListener((v, in) -> { Insets i = in.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime()); v.setPadding(i.left, i.top, i.right, i.bottom); return WindowInsets.CONSUMED; });
        if (Build.VERSION.SDK_INT >= 33) getOnBackInvokedDispatcher().registerOnBackInvokedCallback(android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::goBack);
        clean(new File(getCacheDir(), "t")); key = loadKey(); take(getIntent()); open();
    }
    private static void clean(File d) { File[] l = d.listFiles(); if (l != null) for (File f : l) f.delete(); d.mkdirs(); }
    private void open() {
        loaded = false; if (web != null) { root.removeView(web); web.destroy(); } web = new Web(this); web.setBackgroundColor(0xFF101215); web.setOverScrollMode(View.OVER_SCROLL_NEVER); root.addView(web, new FrameLayout.LayoutParams(-1, -1));
        WebSettings s = web.getSettings(); s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setAllowFileAccess(false); s.setAllowContentAccess(false); s.setTextZoom(100); s.setUseWideViewPort(true); s.setLoadWithOverviewMode(false); s.setSupportZoom(false); s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW); s.setMediaPlaybackRequiresUserGesture(false); s.setCacheMode(WebSettings.LOAD_NO_CACHE); s.setGeolocationEnabled(false);
        web.addJavascriptInterface(new Api(), "Native"); web.setWebViewClient(client(true)); web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onConsoleMessage(ConsoleMessage m) { if (m.messageLevel() == ConsoleMessage.MessageLevel.ERROR || m.messageLevel() == ConsoleMessage.MessageLevel.WARNING && m.message().matches("(ocr|analysis) .*")) Log.w(TAG, "js " + scrub(m.message()) + " " + m.sourceId() + ":" + m.lineNumber()); return true; }
            @Override public boolean onShowFileChooser(WebView w, ValueCallback<Uri[]> cb, FileChooserParams p) { if (chooser != null) chooser.onReceiveValue(null); chooser = cb; boolean many = p.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE; String[] t = p.getAcceptTypes(); boolean img = t.length > 0 && t[0].startsWith("image/"); if (p.isCaptureEnabled()) { camera(); return true; } Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(img ? "image/*" : "*/*").putExtra(Intent.EXTRA_ALLOW_MULTIPLE, many); start(i, d -> { ValueCallback<Uri[]> c = chooser; chooser = null; List<Uri> l = uris(d); c.onReceiveValue(l.isEmpty() ? null : l.toArray(new Uri[0])); }); return true; }
        });
        web.addOnLayoutChangeListener((v, l, t, r, bt, ol, ot, or, ob) -> { if (r - l != or - ol) metrics(); }); web.loadUrl(HOME);
    }
    private void metrics() { send("metrics", "", "{\"w\":" + width() + "}"); }
    /** The two screens of a foldable can differ in pixel density as well as in size. */
    @Override public void onConfigurationChanged(android.content.res.Configuration c) { super.onConfigurationChanged(c); metrics(); ui.postDelayed(this::metrics, 400); ui.postDelayed(this::metrics, 1200); }
    private int width() { int w = web == null ? 0 : web.getWidth(); if (w == 0) { Rect0 r = new Rect0(); w = r.w; } return Math.round(w / getResources().getDisplayMetrics().density); }
    private class Rect0 { final int w = getWindowManager().getCurrentWindowMetrics().getBounds().width(); }

    /* ---- pages and files for the web view; nothing is ever loaded from the network ---- */
    private WebViewClient client(boolean main) {
        return new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) { try { return serve(r.getUrl()); } catch (IOException e) { return empty(404); } }
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { String u = r.getUrl().toString(); if (HOST.equals(r.getUrl().getHost())) return false; if (main && u.startsWith("http") && !offline) view(r.getUrl(), null); return true; }
            @Override public void onPageFinished(WebView v, String u) { if (!main) { PrintManager m = getSystemService(PrintManager.class); String n = printName; m.print(n, v.createPrintDocumentAdapter(n), new PrintAttributes.Builder().setMediaSize(PrintAttributes.MediaSize.ISO_A4).build()); } }
            @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) { Log.w(TAG, "renderer gone, crash=" + d.didCrash()); if (main) { work("", -1); open(); } return true; }
        };
    }
    static final Map<String, String> MIME = Map.ofEntries(Map.entry("html", "text/html"), Map.entry("js", "text/javascript"), Map.entry("mjs", "text/javascript"), Map.entry("css", "text/css"), Map.entry("woff2", "font/woff2"), Map.entry("wasm", "application/wasm"), Map.entry("json", "application/json"), Map.entry("txt", "text/plain"));
    private WebResourceResponse empty(int c) { return new WebResourceResponse("text/plain", "utf-8", c, c == 404 ? "Not Found" : "Blocked", new HashMap<>(), new ByteArrayInputStream(new byte[0])); }
    private WebResourceResponse serve(Uri u) throws IOException {
        if (!HOST.equals(u.getHost())) return empty(403); String p = u.getPath() == null || u.getPath().equals("/") ? "/index.html" : u.getPath(); if (p.contains("..")) return empty(403);
        Map<String, String> h = new HashMap<>(); h.put("Content-Security-Policy", CSP); h.put("X-Content-Type-Options", "nosniff"); h.put("Cache-Control", "no-store"); String ext = p.substring(p.lastIndexOf('.') + 1), mime = MIME.getOrDefault(ext, "application/octet-stream"); File f = null;
        if (p.startsWith("/doc/")) f = doc(p.substring(5)); else if (p.startsWith("/tmp/")) f = tmp(p.substring(5)); else if (p.equals("/mirror/shredder.db")) f = new File(getFilesDir(), "mirror/shredder.db");
        if (f == null) return new WebResourceResponse(mime, mime.startsWith("text/") ? "utf-8" : null, 200, "OK", h, getAssets().open("www" + p + (ext.equals("gz") ? ".bin" : "")));
        if (!f.isFile()) return empty(404); long size = f.length(), a = 0, b = size - 1; String r = u.getQueryParameter("r"); if (r != null) { String[] x = r.split("-"); a = Math.min(Long.parseLong(x[0]), size); b = Math.min(Long.parseLong(x[1]), size - 1); h.put("Content-Range", "bytes " + a + "-" + b + "/" + size); }
        InputStream in = new FileInputStream(f); long skip = a; while (skip > 0) { long n = in.skip(skip); if (n <= 0) break; skip -= n; } return new WebResourceResponse(mime, null, 200, "OK", h, new Part(new BufferedInputStream(in, 1 << 16), b - a + 1));
    }
    static class Part extends FilterInputStream {
        long left; Part(InputStream i, long n) { super(i); left = Math.max(0, n); }
        @Override public int read() throws IOException { if (left <= 0) return -1; int c = super.read(); if (c >= 0) left--; return c; }
        @Override public int read(byte[] b, int o, int n) throws IOException { if (left <= 0) return -1; int c = super.read(b, o, (int) Math.min(n, left)); if (c > 0) left -= c; return c; }
        @Override public int available() { return (int) Math.min(Integer.MAX_VALUE, left); }
    }
    private File doc(String id) { if (!id.matches("[\\w-]{6,64}")) throw new IllegalArgumentException("bad id"); File d = new File(getFilesDir(), "files"); d.mkdirs(); return new File(d, id + ".pdf"); }
    private File tmp(String n) { if (!n.matches("[\\w.-]{1,64}")) throw new IllegalArgumentException("bad name"); File d = new File(getCacheDir(), "t"); d.mkdirs(); return new File(d, n); }

    /* ---- messages to the page ---- */
    private void send(String type, String id, String json) { ui.post(() -> { if (web != null) web.evaluateJavascript("window.__n&&__n(" + JSONObject.quote(type) + "," + JSONObject.quote(id) + "," + json + ")", null); }); }
    private void result(String id, String json) { send("r", id, json); }
    private void failed(String id, Throwable e) { Log.w(TAG, "native " + e.getClass().getSimpleName() + " " + scrub(String.valueOf(e.getMessage()))); result(id, "{\"error\":" + JSONObject.quote(scrub(String.valueOf(e.getMessage()))) + "}"); }
    private String scrub(String s) { String k = key; if (k != null && !k.isEmpty()) s = s.replace(k, "[key]"); return s.replaceAll("sk-ant-[\\w-]+", "[key]"); }
    private interface Job { void run() throws Exception; }
    private void bg(String id, Job j) { io.execute(() -> { try { j.run(); } catch (Throwable e) { failed(id, e); } }); }

    /* ---- back, sharing, life cycle ---- */
    private void goBack() { if (web == null) { finish(); return; } web.evaluateJavascript("window.__back?__back():false", r -> { if (!"true".equals(r)) moveTaskToBack(true); }); }
    @SuppressWarnings("deprecation") @Override public void onBackPressed() { goBack(); }
    private void take(Intent i) {
        if (i == null || (i.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0) return; List<Uri> l = new ArrayList<>(); String a = i.getAction();
        if (Intent.ACTION_VIEW.equals(a) && i.getData() != null) l.add(i.getData()); else if (Intent.ACTION_SEND.equals(a)) { Uri u = i.getParcelableExtra(Intent.EXTRA_STREAM); if (u != null) l.add(u); } else if (Intent.ACTION_SEND_MULTIPLE.equals(a)) { List<Uri> m = i.getParcelableArrayListExtra(Intent.EXTRA_STREAM); if (m != null) l.addAll(m); }
        synchronized (queued) { for (Uri u : l) if ("content".equals(u.getScheme())) queued.add(u.toString()); } if (loaded) flush();
    }
    private void flush() { String s; synchronized (queued) { if (queued.isEmpty()) return; s = new JSONArray(queued).toString(); queued.clear(); } send("files", "", s); }
    @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); setIntent(i); take(i); }
    @Override protected void onPause() { super.onPause(); send("hide", "", "null"); }
    @Override protected void onStop() { super.onStop(); send("hide", "", "null"); }
    @Override protected void onDestroy() { if (tts != null) tts.shutdown(); stopService(new Intent(this, Work.class)); if (web != null) web.destroy(); super.onDestroy(); }
    /** The camera app writes the picture into Pictures/Shredder; an unused entry is removed again. */
    private void camera() {
        ContentValues v = new ContentValues(); v.put("_display_name", "Shredder_" + System.currentTimeMillis() + ".jpg"); v.put("mime_type", "image/jpeg"); v.put("relative_path", "Pictures/Shredder"); Uri u = null; try { u = getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, v); } catch (Exception e) { Log.w(TAG, "camera " + e.getMessage()); } final Uri f = u; ValueCallback<Uri[]> c = chooser; chooser = null; if (f == null) { c.onReceiveValue(null); return; }
        Intent i = new Intent(MediaStore.ACTION_IMAGE_CAPTURE).putExtra(MediaStore.EXTRA_OUTPUT, f).addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION); i.setClipData(ClipData.newRawUri("", f));
        start(i, d -> { boolean ok; try (InputStream s = getContentResolver().openInputStream(f)) { ok = s != null && s.read() >= 0; } catch (Exception e) { ok = false; } if (!ok) getContentResolver().delete(f, null, null); c.onReceiveValue(ok ? new Uri[]{f} : null); });
    }
    private void start(Intent i, Done d) { int n = ++req; pending.put(n, d); try { startActivityForResult(i, n); } catch (ActivityNotFoundException e) { pending.remove(n); try { d.run(null); } catch (Exception x) { Log.w(TAG, "" + x); } } }
    @Override protected void onActivityResult(int n, int code, Intent d) { super.onActivityResult(n, code, d); Done f = pending.get(n); pending.remove(n); if (f != null) try { f.run(code == RESULT_OK ? d : null); } catch (Exception e) { Log.w(TAG, "" + e); } }
    private static List<Uri> uris(Intent d) { List<Uri> l = new ArrayList<>(); if (d == null) return l; ClipData c = d.getClipData(); if (c != null) for (int i = 0; i < c.getItemCount(); i++) l.add(c.getItemAt(i).getUri()); else if (d.getData() != null) l.add(d.getData()); return l; }
    private boolean view(Uri u, String type) { Intent i = new Intent(Intent.ACTION_VIEW).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK); if (type == null) i.setData(u); else i.setDataAndType(u, type); try { startActivity(i); return true; } catch (Exception e) { return false; } }
    private void work(String text, int pct) {
        boolean on = !text.isEmpty(), was = busy; busy = on; if (on) { if (!was && Build.VERSION.SDK_INT >= 33 && checkSelfPermission("android.permission.POST_NOTIFICATIONS") != PackageManager.PERMISSION_GRANTED && !getPreferences(0).getBoolean("asked", false)) { getPreferences(0).edit().putBoolean("asked", true).apply(); requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"}, 1); }
            try { if (!serving) { startForegroundService(new Intent(this, Work.class).putExtra("t", text).putExtra("p", pct)); serving = true; } else getSystemService(NotificationManager.class).notify(Work.ID, Work.note(this, text, pct)); } catch (Exception e) { Log.w(TAG, "work " + e.getMessage()); } } else if (was) { serving = false; stopService(new Intent(this, Work.class)); getSystemService(NotificationManager.class).cancel(Work.ID); }
        if (on != was && web != null) web.settle();
    }

    /* ---- key: encrypted with a key that never leaves Android's key store ---- */
    private File keyFile() { return new File(getFilesDir(), "key.bin"); }
    private SecretKey secret() throws Exception { KeyStore s = KeyStore.getInstance("AndroidKeyStore"); s.load(null); if (s.containsAlias("shredder")) return ((KeyStore.SecretKeyEntry) s.getEntry("shredder", null)).getSecretKey(); KeyGenerator g = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore"); g.init(new KeyGenParameterSpec.Builder("shredder", KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT).setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).setKeySize(256).build()); return g.generateKey(); }
    private String loadKey() { try { byte[] b = read(new FileInputStream(keyFile())); Cipher c = Cipher.getInstance("AES/GCM/NoPadding"); c.init(Cipher.DECRYPT_MODE, secret(), new GCMParameterSpec(128, b, 0, 12)); return new String(c.doFinal(b, 12, b.length - 12), StandardCharsets.UTF_8); } catch (Exception e) { return ""; } }
    static byte[] read(InputStream in) throws IOException { try (InputStream i = in) { ByteArrayOutputStream o = new ByteArrayOutputStream(); byte[] b = new byte[65536]; int n; while ((n = i.read(b)) > 0) o.write(b, 0, n); return o.toByteArray(); } }
    static void copy(InputStream in, OutputStream out) throws IOException { try (InputStream i = in; OutputStream o = out) { byte[] b = new byte[1 << 18]; int n; while ((n = i.read(b)) > 0) o.write(b, 0, n); } }
    private String nameOf(Uri u) { String n = null; try (Cursor c = getContentResolver().query(u, new String[]{OpenableColumns.DISPLAY_NAME}, null, null, null)) { if (c != null && c.moveToFirst()) n = c.getString(0); } catch (Exception e) { /* fall back to the address */ } if (n == null) n = u.getLastPathSegment(); if (n == null) n = "belge.pdf"; n = n.substring(n.lastIndexOf('/') + 1); return n.toLowerCase(Locale.ROOT).endsWith(".pdf") ? n : n + ".pdf"; }
    static void move(File a, File b) throws IOException { b.getParentFile().mkdirs(); java.nio.file.Files.move(a.toPath(), b.toPath(), java.nio.file.StandardCopyOption.REPLACE_EXISTING); }
    static void wipe(File f) { File[] l = f.listFiles(); if (l != null) for (File x : l) wipe(x); f.delete(); }
    private volatile String printName = "Shredder";

    /** Methods the page can call. */
    class Api {
        @JavascriptInterface public String info() throws JSONException {
            android.content.pm.PackageInfo w = WebView.getCurrentWebViewPackage(); JSONObject o = new JSONObject().put("version", BuildConfig.VERSION_NAME).put("key", !key.isEmpty()).put("os", Build.VERSION.RELEASE).put("web", w == null ? "" : w.versionName).put("test", BuildConfig.DEBUG && !testApi.isEmpty()).put("api", testApi).put("w", width()).put("top", root.getPaddingTop()); synchronized (queued) { o.put("files", new JSONArray(queued)); queued.clear(); } loaded = true; return o.toString();
        }
        @JavascriptInterface public void log(String m) { Log.i(TAG, scrub(m)); }
        @JavascriptInterface public void offline(boolean v) { offline = v; if (v) for (HttpURLConnection c : calls.values()) io.execute(c::disconnect); }
        @JavascriptInterface public void editing(boolean v) { edit = v; }
        @JavascriptInterface public void look(String theme, String lang) {
            boolean auto = theme.equals("auto"), day = auto && (getResources().getConfiguration().uiMode & android.content.res.Configuration.UI_MODE_NIGHT_MASK) != android.content.res.Configuration.UI_MODE_NIGHT_YES; String k = auto ? (day ? "white" : "") : theme; boolean light = k.equals("white") || k.equals("paper") || k.equals("silver");
            int bar = switch (k) { case "tt-black" -> 0xFF070707; case "tt-bluegrid" -> 0xFF111C2C; case "tt-slate" -> 0xFF21262C; case "forest" -> 0xFF141D19; case "white" -> 0xFFFFFFFF; case "paper" -> 0xFFFAF5EA; case "silver" -> 0xFFE6E9ED; default -> 0xFF15181C; };
            ui.post(() -> { root.setBackgroundColor(bar); getWindow().setStatusBarColor(Color.TRANSPARENT); getWindow().setNavigationBarColor(Color.TRANSPARENT); WindowInsetsController w = getWindow().getInsetsController(); int m = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS; if (w != null) w.setSystemBarsAppearance(light ? m : 0, m); });
        }
        @JavascriptInterface public long memory() { Debug.MemoryInfo m = new Debug.MemoryInfo(); Debug.getMemoryInfo(m); return m.getTotalPss() / 1024; }
        @JavascriptInterface public void busy(String s, int p) { ui.post(() -> work(s, p)); }
        @JavascriptInterface public String cfg(String v) throws IOException { File f = new File(getFilesDir(), "models.json"); if (!v.isEmpty()) try (OutputStream o = new FileOutputStream(f)) { o.write(v.getBytes(StandardCharsets.UTF_8)); } return f.isFile() ? new String(read(new FileInputStream(f)), StandardCharsets.UTF_8) : ""; }
        @JavascriptInterface public boolean keySet(String v) {
            if (v.isEmpty()) { keyFile().delete(); key = ""; return true; } try { Cipher c = Cipher.getInstance("AES/GCM/NoPadding"); c.init(Cipher.ENCRYPT_MODE, secret()); byte[] x = c.doFinal(v.getBytes(StandardCharsets.UTF_8)); try (OutputStream o = new FileOutputStream(keyFile())) { o.write(c.getIV()); o.write(x); } key = v; return true; } catch (Exception e) { Log.w(TAG, "key " + e.getClass().getSimpleName()); return false; }
        }
        /* network: only the AI service, only when not offline */
        @JavascriptInterface public void http(String id, String method, String url, String body) {
            io.execute(() -> {
                String base = testApi.isEmpty() ? API : testApi; HttpURLConnection c = null; try {
                    if (offline) throw new IOException("offline"); if (!url.startsWith(base + "/v1/")) throw new IOException("address not allowed"); c = (HttpURLConnection) new URL(url).openConnection(); calls.put(id, c); c.setInstanceFollowRedirects(false); c.setConnectTimeout(30000); c.setReadTimeout(600000); c.setUseCaches(false); c.setRequestMethod(method); c.setRequestProperty("x-api-key", key); c.setRequestProperty("anthropic-version", "2026-10-21"); c.setRequestProperty("content-type", "application/json"); c.setRequestProperty("accept-encoding", "identity");
                    if (!method.equals("GET")) { byte[] b = body.getBytes(StandardCharsets.UTF_8); c.setDoOutput(true); c.setFixedLengthStreamingMode(b.length); try (OutputStream o = c.getOutputStream()) { o.write(b); } }
                    int s = c.getResponseCode(); JSONObject h = new JSONObject(); for (String k : new String[]{"content-type", "retry-after"}) { String v = c.getHeaderField(k); if (v != null) h.put(k, v); } send("h", id, new JSONObject().put("s", s).put("m", c.getResponseMessage()).put("h", h).toString());
                    InputStream in = s >= 400 ? c.getErrorStream() : c.getInputStream(); if (s >= 400) { String t = in == null ? "" : scrub(new String(read(in), StandardCharsets.UTF_8)); part(id, t.getBytes(StandardCharsets.UTF_8), t.getBytes(StandardCharsets.UTF_8).length); } else { byte[] b = new byte[32768]; int n; while ((n = in.read(b)) > 0 && !stopped.contains(id)) part(id, b, n); in.close(); }
                    send("h", id, "{\"end\":1}");
                } catch (Throwable e) { if (!stopped.contains(id)) send("h", id, "{\"err\":" + JSONObject.quote(scrub(String.valueOf(e.getMessage()))) + "}"); } finally { calls.remove(id); stopped.remove(id); if (c != null) c.disconnect(); }
            });
        }
        private void part(String id, byte[] b, int n) { if (n > 0) send("h", id, "{\"b\":\"" + Base64.encodeToString(b, 0, n, Base64.NO_WRAP) + "\"}"); }
        @JavascriptInterface public void httpCancel(String id) { HttpURLConnection c = calls.get(id); if (c != null) { stopped.add(id); io.execute(c::disconnect); } }
        /* temporary files */
        @JavascriptInterface public boolean tmpWrite(String n, String b64, boolean append) { try (OutputStream o = new FileOutputStream(tmp(n), append)) { o.write(Base64.decode(b64, Base64.DEFAULT)); return true; } catch (IOException e) { Log.w(TAG, "tmp " + e.getMessage()); return false; } }
        @JavascriptInterface public void tmpDrop(String n) { tmp(n).delete(); }
        /* documents */
        @JavascriptInterface public void pick(String id, boolean folder, boolean multi) {
            ui.post(() -> start(folder ? new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE) : new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("application/pdf").putExtra(Intent.EXTRA_ALLOW_MULTIPLE, multi), d -> { if (!folder || d == null) { JSONArray a = new JSONArray(); for (Uri u : uris(d)) a.put(u.toString()); result(id, a.toString()); return; } Uri tree = d.getData(); bg(id, () -> { JSONArray a = new JSONArray(); walk(tree, DocumentsContract.getTreeDocumentId(tree), a, 0); result(id, a.toString()); }); }));
        }
        private void walk(Uri tree, String dir, JSONArray out, int lvl) { try (Cursor c = getContentResolver().query(DocumentsContract.buildChildDocumentsUriUsingTree(tree, dir), new String[]{"document_id", "mime_type", "_display_name"}, null, null, null)) { while (c != null && c.moveToNext()) { String m = c.getString(1), n = c.getString(2); if (DocumentsContract.Document.MIME_TYPE_DIR.equals(m)) { if (lvl < 5 && !n.startsWith(".")) walk(tree, c.getString(0), out, lvl + 1); } else if ("application/pdf".equals(m) || n.toLowerCase(Locale.ROOT).endsWith(".pdf")) out.put(DocumentsContract.buildDocumentUriUsingTree(tree, c.getString(0)).toString()); } } }
        @JavascriptInterface public void importUri(String id, String uri) {
            bg(id, () -> { Uri u = Uri.parse(uri); InputStream src; String name; if (BuildConfig.DEBUG && "file".equals(u.getScheme())) { src = new FileInputStream(u.getPath()); name = new File(u.getPath()).getName(); } else { if (!"content".equals(u.getScheme())) throw new IOException("not allowed"); src = getContentResolver().openInputStream(u); name = nameOf(u); } String t = "im" + id; File f = tmp(t); MessageDigest h = MessageDigest.getInstance("SHA-256"); copy(new DigestInputStream(src, h), new FileOutputStream(f));
                byte[] head = new byte[1024]; int n; try (InputStream i = new FileInputStream(f)) { n = Math.max(0, i.read(head)); } if (!new String(head, 0, n, StandardCharsets.ISO_8859_1).contains("%PDF")) { f.delete(); result(id, "{\"bad\":1}"); return; } StringBuilder x = new StringBuilder(); for (byte b : h.digest()) x.append(String.format("%02x", b)); result(id, new JSONObject().put("hash", x).put("size", f.length()).put("name", name).put("tmp", t).toString()); });
        }
        @JavascriptInterface public boolean commitDoc(String t, String id) { try { move(tmp(t), doc(id)); return true; } catch (IOException e) { return false; } }
        @JavascriptInterface public void dropDoc(String id) { doc(id).delete(); }
        @JavascriptInterface public boolean openDoc(String id, String name) { return doc(id).isFile() && view(Files.uri(MainActivity.this, "doc", id, name), "application/pdf"); }
        @JavascriptInterface public boolean openUri(String s) { Uri u = Uri.parse(s.split("#")[0]); String t = getContentResolver().getType(u); return view(u, t == null ? "*/*" : t); }
        @JavascriptInterface public void link(String u) { if (!offline && u.matches("https?://.+")) ui.post(() -> view(Uri.parse(u), null)); }
        @JavascriptInterface public void saveAs(String id, String t, String name, String mime) { ui.post(() -> start(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(mime).putExtra(Intent.EXTRA_TITLE, name), d -> { if (d == null) { tmp(t).delete(); result(id, "null"); return; } bg(id, () -> { Uri u = d.getData(); copy(new FileInputStream(tmp(t)), getContentResolver().openOutputStream(u, "wt")); tmp(t).delete(); result(id, JSONObject.quote(u + "#/" + label(u, name))); }); })); }
        private String label(Uri u, String def) { try (Cursor c = getContentResolver().query(u, new String[]{OpenableColumns.DISPLAY_NAME}, null, null, null)) { if (c != null && c.moveToFirst() && c.getString(0) != null) return c.getString(0); } catch (Exception e) { /* use the default */ } return def; }
        @JavascriptInterface public void print(String t, String name) { ui.post(() -> { printName = name; printer = new WebView(MainActivity.this); printer.getSettings().setJavaScriptEnabled(false); printer.setWebViewClient(client(false)); io.execute(() -> { try { String h = new String(read(new FileInputStream(tmp(t))), StandardCharsets.UTF_8); tmp(t).delete(); ui.post(() -> printer.loadDataWithBaseURL("https://" + HOST + "/", h, "text/html", "utf-8", null)); } catch (IOException e) { Log.w(TAG, "print " + e.getMessage()); } }); }); }
        /** What is on the clipboard, read only when the reader presses Paste. */
        @JavascriptInterface public String paste() { JSONObject o = new JSONObject(); try { ClipData c = getSystemService(ClipboardManager.class).getPrimaryClip(); if (c != null && c.getItemCount() > 0) { ClipData.Item i = c.getItemAt(0); String t = i.getUri() == null ? null : getContentResolver().getType(i.getUri()); if (t != null && t.startsWith("image/")) o.put("png", "data:" + t + ";base64," + Base64.encodeToString(read(getContentResolver().openInputStream(i.getUri())), Base64.NO_WRAP)); else o.put("text", String.valueOf(i.coerceToText(MainActivity.this))); } } catch (Exception e) { Log.w(TAG, "paste " + e.getMessage()); } return o.toString(); }
        @JavascriptInterface public void clip(String text, String html, String png) { try { ClipData c; if (!png.isEmpty()) { String n = "clip" + System.currentTimeMillis(); tmpWrite(n, png, false); c = ClipData.newUri(getContentResolver(), "Shredder", Files.uri(MainActivity.this, "tmp", n, "shredder.png")); } else c = html.isEmpty() ? ClipData.newPlainText("Shredder", text) : ClipData.newHtmlText("Shredder", text, html); getSystemService(ClipboardManager.class).setPrimaryClip(c); } catch (Exception e) { Log.w(TAG, "clip " + e.getMessage()); } }
        /* second copy of the library, backup and restore */
        @JavascriptInterface public boolean mirror(String t) { try { move(tmp(t), new File(getFilesDir(), "mirror/shredder.db")); return true; } catch (IOException e) { return false; } }
        @JavascriptInterface public void backup(String id, String db, String name, String manifest) {
            ui.post(() -> start(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("application/octet-stream").putExtra(Intent.EXTRA_TITLE, name), d -> { if (d == null) { tmp(db).delete(); result(id, "null"); return; } bg(id, () -> { Uri u = d.getData(); long[] r = zip(getContentResolver().openOutputStream(u, "wt"), tmp(db), manifest); tmp(db).delete(); result(id, new JSONObject().put("path", u + "#/" + label(u, name)).put("size", r[0]).put("files", r[1]).toString()); }); }));
        }
        private long[] zip(OutputStream out, File db, String manifest) throws Exception {
            File[] l = new File(getFilesDir(), "files").listFiles((x, n) -> n.endsWith(".pdf")); if (l == null) l = new File[0]; long[] total = {0, l.length}; JSONObject m = new JSONObject(manifest).put("files", l.length);
            try (ZipOutputStream z = new ZipOutputStream(new BufferedOutputStream(new FilterOutputStream(out) { @Override public void write(byte[] b, int o, int n) throws IOException { out.write(b, o, n); total[0] += n; } }, 1 << 18))) { z.setLevel(3); z.putNextEntry(new ZipEntry("manifest.json")); z.write(m.toString().getBytes(StandardCharsets.UTF_8)); z.closeEntry(); stored(z, "shredder.db", db); for (File f : l) stored(z, "files/" + f.getName(), f); } return total;
        }
        /** Stored with size and checksum in front, which every version of the desktop app can read. */
        private void stored(ZipOutputStream z, String n, File f) throws IOException { CRC32 c = new CRC32(); byte[] b = new byte[1 << 18]; int k; try (InputStream i = new FileInputStream(f)) { while ((k = i.read(b)) > 0) c.update(b, 0, k); } ZipEntry e = new ZipEntry(n); e.setMethod(ZipEntry.STORED); e.setSize(f.length()); e.setCompressedSize(f.length()); e.setCrc(c.getValue()); z.putNextEntry(e); try (InputStream i = new FileInputStream(f)) { while ((k = i.read(b)) > 0) z.write(b, 0, k); } z.closeEntry(); }
        @JavascriptInterface public void backupPick(String id) { ui.post(() -> start(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*"), d -> { if (d == null) { result(id, "null"); return; } Uri u = d.getData(); bg(id, () -> { copy(getContentResolver().openInputStream(u), new FileOutputStream(tmp("restore.zip"))); manifest(id); }); })); }
        private void manifest(String id) throws JSONException { String m = null; try (ZipFile z = new ZipFile(tmp("restore.zip"))) { ZipEntry e = z.getEntry("manifest.json"); if (e != null && z.getEntry("shredder.db") != null) m = new String(read(z.getInputStream(e)), StandardCharsets.UTF_8); } catch (IOException e) { /* not a backup */ } result(id, new JSONObject().put("manifest", m).toString()); }
        @JavascriptInterface public void restoreUnpack(String id) { bg(id, () -> { restoreDir = new File(getFilesDir(), "files.new"); wipe(restoreDir); restoreDir.mkdirs(); try (ZipFile z = new ZipFile(tmp("restore.zip"))) { for (Enumeration<? extends ZipEntry> e = z.entries(); e.hasMoreElements(); ) { ZipEntry x = e.nextElement(); if (x.getName().equals("shredder.db")) copy(z.getInputStream(x), new FileOutputStream(tmp("restore.db"))); else if (x.getName().matches("files/[\\w-]+\\.pdf")) copy(z.getInputStream(x), new FileOutputStream(new File(restoreDir, x.getName().substring(6)))); } } result(id, "true"); }); }
        /** The current library moves aside; it is not deleted. */
        @JavascriptInterface public boolean restoreKeep() { try { File k = new File(getFilesDir(), "before-restore-" + System.currentTimeMillis()), f = new File(getFilesDir(), "files"), m = new File(getFilesDir(), "mirror/shredder.db"); if (m.isFile()) { k.mkdirs(); move(m, new File(k, "shredder.db")); } if (f.isDirectory()) move(f, new File(k, "files")); move(restoreDir, f); copy(new FileInputStream(tmp("restore.db")), new FileOutputStream(m)); return true; } catch (IOException e) { Log.w(TAG, "restore " + e.getMessage()); return false; } }
        @JavascriptInterface public void restoreDone() { tmp("restore.zip").delete(); tmp("restore.db").delete(); }
        /* tests only: the system file dialogs cannot be driven from a test */
        @JavascriptInterface public void testBackup(String id, String db, String manifest) { if (BuildConfig.DEBUG) bg(id, () -> { long[] r = zip(new FileOutputStream(tmp("restore.zip")), tmp(db), manifest); result(id, "[" + r[0] + "," + r[1] + "]"); }); }
        @JavascriptInterface public void testManifest(String id) { if (BuildConfig.DEBUG) bg(id, () -> manifest(id)); }
        /* voices */
        @JavascriptInterface public void voices(String id) {
            ui.post(() -> { Runnable r = () -> { JSONArray a = new JSONArray(); try { Set<Voice> v = tts.getVoices(); if (v != null) for (Voice x : v) if (!x.isNetworkConnectionRequired() && !x.getFeatures().contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED)) a.put(new JSONObject().put("name", x.getName()).put("lang", x.getLocale().toLanguageTag())); } catch (Exception e) { Log.w(TAG, "tts " + e.getMessage()); } result(id, a.toString()); };
                if (tts != null) { r.run(); return; } tts = new TextToSpeech(MainActivity.this, s -> { if (s != TextToSpeech.SUCCESS) { tts = null; result(id, "[]"); return; } tts.setOnUtteranceProgressListener(new UtteranceProgressListener() { public void onStart(String u) { } public void onDone(String u) { send("tts", u, "\"end\""); } public void onError(String u) { send("tts", u, "\"error\""); } }); r.run(); }); });
        }
        @JavascriptInterface public void speak(String id, String text, String voice, String lang, float rate) { ui.post(() -> { if (tts == null) { send("tts", id, "\"error\""); return; } try { for (Voice v : tts.getVoices()) if (v.getName().equals(voice)) { tts.setVoice(v); break; } } catch (Exception e) { tts.setLanguage(Locale.forLanguageTag(lang)); } tts.setSpeechRate(rate); tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, id); }); }
        @JavascriptInterface public void speakStop() { ui.post(() -> { if (tts != null) tts.stop(); }); }
    }
}
