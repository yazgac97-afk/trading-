package com.eray.shredder;

import android.annotation.SuppressLint;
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
import android.speech.*;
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
        vaultOpen = true; loaded = false; if (web != null) { root.removeView(web); web.destroy(); } web = new Web(this); web.setBackgroundColor(0xFF101215); web.setOverScrollMode(View.OVER_SCROLL_NEVER); root.addView(web, new FrameLayout.LayoutParams(-1, -1));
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
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) { if (main && r.isForMainFrame()) vaultOpen = true; try { return serve(r.getUrl()); } catch (IOException e) { return empty(404); } }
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
    @Override protected void onPause() { super.onPause(); send("hide", "", "null"); if (earOn) earStop(); }
    /* speech to text: Android's own recogniser; it goes on over pauses until it is told to stop */
    private SpeechRecognizer ear; private String earId = "", earLang = "", earNext = ""; private volatile boolean earOn; private long earLevel; private int earTry;
    private void earSay(String id, String k, Object v) { try { send("ear", id, new JSONObject().put(k, v).toString()); } catch (JSONException e) { Log.w(TAG, "ear"); } }
    @Override public void onRequestPermissionsResult(int code, String[] p, int[] r) { super.onRequestPermissionsResult(code, p, r); if (code != 77) return; if (r.length > 0 && r[0] == PackageManager.PERMISSION_GRANTED) earStart(earNext, earLang); else earSay(earNext, "err", "NotAllowedError"); }
    private void earAsk(String id, String lang) { earLang = lang; earNext = id; if (checkSelfPermission("android.permission.RECORD_AUDIO") == PackageManager.PERMISSION_GRANTED) earStart(id, lang); else requestPermissions(new String[]{"android.permission.RECORD_AUDIO"}, 77); }
    private void earStart(String id, String lang) {
        earDrop(); earId = id; earLang = lang; earTry = 0; boolean local = Build.VERSION.SDK_INT >= 31 && SpeechRecognizer.isOnDeviceRecognitionAvailable(this); if (offline && !local) { earSay(id, "err", "offline"); return; } if (!local && !SpeechRecognizer.isRecognitionAvailable(this)) { earSay(id, "err", "none"); return; }
        ear = offline ? SpeechRecognizer.createOnDeviceSpeechRecognizer(this) : SpeechRecognizer.isRecognitionAvailable(this) ? SpeechRecognizer.createSpeechRecognizer(this) : SpeechRecognizer.createOnDeviceSpeechRecognizer(this); earOn = true;
        ear.setRecognitionListener(new RecognitionListener() {
            private String first(Bundle b) { ArrayList<String> l = b == null ? null : b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION); return l == null || l.isEmpty() || l.get(0) == null ? "" : l.get(0).trim(); } private boolean mine() { return earId.equals(id); }
            private void done(Bundle b) { String t = first(b); if (!t.isEmpty()) { earTry = 0; earSay(id, "text", t); } }
            public void onReadyForSpeech(Bundle b) { if (mine()) earSay(id, "ready", 1); } public void onBeginningOfSpeech() { } public void onBufferReceived(byte[] b) { } public void onEndOfSpeech() { } public void onEvent(int t, Bundle b) { }
            public void onRmsChanged(float v) { long n = SystemClock.uptimeMillis(); if (mine() && n - earLevel > 90) { earLevel = n; earSay(id, "level", Math.max(0, Math.min(1, (v + 1) / 11))); } }
            public void onPartialResults(Bundle b) { String t = first(b); if (mine() && !t.isEmpty()) earSay(id, "part", t); }
            public void onResults(Bundle b) { if (!mine()) return; done(b); again(0); }
            @Override public void onSegmentResults(Bundle b) { if (mine()) done(b); } @Override public void onEndOfSegmentedSession() { if (mine()) again(0); }
            private void again(int wait) { if (!earOn) { earEnd(id); return; } ui.postDelayed(() -> { if (earOn && mine()) earGo(); else if (mine()) earEnd(id); }, wait); }
            public void onError(int c) { if (!mine()) return; if (!earOn) { earEnd(id); return; } if (c == SpeechRecognizer.ERROR_NO_MATCH || c == SpeechRecognizer.ERROR_SPEECH_TIMEOUT) { again(50); return; } if ((c == SpeechRecognizer.ERROR_RECOGNIZER_BUSY || c == SpeechRecognizer.ERROR_CLIENT || c == 11) && earTry++ < 4) { again(350); return; }
                earSay(id, "err", c == SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS ? "NotAllowedError" : c == SpeechRecognizer.ERROR_AUDIO ? "NotReadableError" : c == SpeechRecognizer.ERROR_NETWORK || c == SpeechRecognizer.ERROR_NETWORK_TIMEOUT || c == SpeechRecognizer.ERROR_SERVER ? "network" : c == 12 || c == 13 ? "language" : "code " + c); earDrop(); }
        }); earGo();
    }
    private void earGo() {
        String main = earLang.equals("en") ? "en-US" : "tr-TR"; Intent i = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM).putExtra(RecognizerIntent.EXTRA_LANGUAGE, main).putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true).putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, getPackageName()).putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, offline);
        if (Build.VERSION.SDK_INT >= 33) i.putExtra(RecognizerIntent.EXTRA_ENABLE_FORMATTING, RecognizerIntent.FORMATTING_OPTIMIZE_QUALITY).putExtra(RecognizerIntent.EXTRA_SEGMENTED_SESSION, RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS).putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS, 20000);
        if (Build.VERSION.SDK_INT >= 34 && earLang.isEmpty()) { ArrayList<String> both = new ArrayList<>(Arrays.asList("tr-TR", "en-US")); i.putExtra(RecognizerIntent.EXTRA_ENABLE_LANGUAGE_DETECTION, true).putStringArrayListExtra(RecognizerIntent.EXTRA_LANGUAGE_DETECTION_ALLOWED_LANGUAGES, both).putExtra(RecognizerIntent.EXTRA_ENABLE_LANGUAGE_SWITCH, RecognizerIntent.LANGUAGE_SWITCH_BALANCED).putStringArrayListExtra(RecognizerIntent.EXTRA_LANGUAGE_SWITCH_ALLOWED_LANGUAGES, both); }
        try { ear.startListening(i); } catch (RuntimeException e) { earSay(earId, "err", "none"); earDrop(); }
    }
    /** The last words are still on their way when he stops; they are waited for, but not for ever. */
    private void earStop() { if (!earOn) return; earOn = false; String id = earId; if (ear != null) ear.stopListening(); ui.postDelayed(() -> { if (earId.equals(id) && !earOn) earEnd(id); }, 5000); }
    private void earEnd(String id) { earDrop(); earSay(id, "end", 1); }
    private void earDrop() { earOn = false; earId = ""; SpeechRecognizer e = ear; ear = null; if (e != null) { e.cancel(); e.destroy(); } }
    @Override protected void onStop() { super.onStop(); send("hide", "", "null"); }
    @Override protected void onDestroy() { earDrop(); if (tts != null) tts.shutdown(); stopService(new Intent(this, Work.class)); if (web != null) web.destroy(); super.onDestroy(); }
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
    private String loadKey() { return unseal(keyFile()); }
    private String unseal(File f) { try { byte[] b = read(new FileInputStream(f)); Cipher c = Cipher.getInstance("AES/GCM/NoPadding"); c.init(Cipher.DECRYPT_MODE, secret(), new GCMParameterSpec(128, b, 0, 12)); return new String(c.doFinal(b, 12, b.length - 12), StandardCharsets.UTF_8); } catch (Exception e) { return ""; } }
    private boolean seal(File f, String v) { if (v.isEmpty()) { f.delete(); return true; } try { Cipher c = Cipher.getInstance("AES/GCM/NoPadding"); c.init(Cipher.ENCRYPT_MODE, secret()); byte[] x = c.doFinal(v.getBytes(StandardCharsets.UTF_8)); File t = new File(f.getPath() + ".new"); try (OutputStream o = new FileOutputStream(t)) { o.write(c.getIV()); o.write(x); } move(t, f); return true; } catch (Exception e) { Log.w(TAG, "key " + e.getClass().getSimpleName()); return false; } }
    private volatile boolean vaultOpen; // the page may read the keys of its data sources once, when it starts

    /* ---- web pages for the AI: public addresses only ---- */
    static boolean inside(InetAddress a) { byte[] b = a.getAddress(); if (a.isLoopbackAddress() || a.isAnyLocalAddress() || a.isLinkLocalAddress() || a.isSiteLocalAddress() || a.isMulticastAddress()) return true; if (b.length == 4) { int x = b[0] & 255, y = b[1] & 255; return x == 0 || x == 100 && y >= 64 && y < 128 || x == 198 && (y == 18 || y == 19) || x == 192 && y == 0 && b[2] == 0 || x >= 224; } return (b[0] & 0xfe) == 0xfc || b[0] == 0 && b[1] == 0x64 && (b[2] & 255) == 0xff && (b[3] & 255) == 0x9b; }
    private static void open(String host) throws IOException { for (InetAddress a : InetAddress.getAllByName(host)) if (inside(a)) throw new IOException("closed: this phone and the local network are closed"); }
    private WebView page; private Runnable pageEnd;
    /** Pages that build themselves with scripts are drawn behind the app, without any access to it, and then read. */
    @SuppressLint("SetJavaScriptEnabled") private void drawPage(String id, String url) {
        endPage(); final WebView w = new WebView(this); final int[] st = {200}; final boolean[] over = {false}; page = w; boolean plain = BuildConfig.DEBUG && !testApi.isEmpty(); WebSettings s = w.getSettings(); s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setAllowFileAccess(false); s.setAllowContentAccess(false); s.setBlockNetworkImage(true); s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW); s.setMediaPlaybackRequiresUserGesture(true); s.setGeolocationEnabled(false); s.setSupportMultipleWindows(false); s.setUserAgentString(s.getUserAgentString().replace("; wv)", ")").replaceAll(" Version/[\\d.]+", "") + " Shredder");
        ServiceWorkerController.getInstance().getServiceWorkerWebSettings().setBlockNetworkLoads(true); final Map<String, Boolean> seen = new ConcurrentHashMap<>();
        w.setWebChromeClient(new WebChromeClient() { @Override public boolean onJsAlert(WebView v, String u, String m, JsResult r) { r.cancel(); return true; } @Override public boolean onJsConfirm(WebView v, String u, String m, JsResult r) { r.cancel(); return true; } @Override public boolean onJsPrompt(WebView v, String u, String m, String d, JsPromptResult r) { r.cancel(); return true; } @Override public boolean onConsoleMessage(ConsoleMessage m) { return true; } });
        w.setWebViewClient(new WebViewClient() {
            private boolean ok(Uri u) { String h = u.getHost(); if (offline || h == null || HOST.equals(h)) return false; if (plain && "127.0.0.1".equals(h)) return true; if (!"https".equals(u.getScheme())) return false; return seen.computeIfAbsent(h, x -> { try { open(x); return true; } catch (IOException e) { return false; } }); }
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) { String c = String.valueOf(r.getUrl().getScheme()); return c.equals("data") || c.equals("blob") || ok(r.getUrl()) ? null : empty(403); }
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { String c = String.valueOf(r.getUrl().getScheme()), h = String.valueOf(r.getUrl().getHost()); return offline || HOST.equals(h) || !(c.equals("https") || plain && h.equals("127.0.0.1")); }
            @Override public void onReceivedHttpError(WebView v, WebResourceRequest r, WebResourceResponse e) { if (r.isForMainFrame()) st[0] = e.getStatusCode(); }
            @Override public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) { if (r.isForMainFrame() && !over[0]) { over[0] = true; failed(id, new IOException(String.valueOf(e.getDescription()))); endPage(); } }
            @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) { if (!over[0]) { over[0] = true; failed(id, new IOException("the page could not be drawn")); } endPage(); return true; }
        });
        pageEnd = () -> over[0] = true; root.addView(w, 0, new FrameLayout.LayoutParams(1280, 2200)); w.loadUrl(url); final int[] last = {-1, 0, 0};
        ui.postDelayed(new Runnable() { @Override public void run() { if (over[0]) return; w.evaluateJavascript("document.readyState==='loading'||!document.body?0:document.body.innerText.length", r -> { if (over[0]) return; int n = 0; try { n = Integer.parseInt(r); } catch (NumberFormatException e) { /* not ready */ } last[1] = n == last[0] && n > 0 ? last[1] + 1 : 0; last[0] = n; if (last[1] >= 3 || ++last[2] > 46) w.evaluateJavascript("document.documentElement.outerHTML.slice(0,3e6)", h -> { if (over[0]) return; over[0] = true; try { result(id, "{\"status\":" + st[0] + ",\"url\":" + JSONObject.quote(String.valueOf(w.getUrl())) + ",\"html\":" + (h == null ? "\"\"" : h) + "}"); } finally { endPage(); } }); else ui.postDelayed(this, 400); }); } }, 700);
    }
    private void endPage() { if (pageEnd != null) { pageEnd.run(); pageEnd = null; } WebView w = page; page = null; if (w != null) { String u = w.getUrl(); root.removeView(w); w.stopLoading(); w.destroy(); android.webkit.CookieManager.getInstance().removeAllCookies(null); try { Uri x = Uri.parse(String.valueOf(u)); if (x.getHost() != null && !HOST.equals(x.getHost())) WebStorage.getInstance().deleteOrigin(x.getScheme() + "://" + x.getHost()); } catch (Exception e) { /* nothing was stored */ } } }

    /* ---- the address a browser comes back to after a sign-in ---- */
    private volatile ServerSocket loop;
    private void loopEnd() { ServerSocket s = loop; loop = null; if (s != null) try { s.close(); } catch (IOException e) { /* closed */ } }
    private void loopRun(String id, String yes, String no) {
        ServerSocket sv = loop; long end = System.currentTimeMillis() + 300000; try { while (sv != null) { int left = (int) (end - System.currentTimeMillis()); if (left <= 0) throw new SocketTimeoutException(); sv.setSoTimeout(left); try (Socket c = sv.accept()) { c.setSoTimeout(5000); String l = new BufferedReader(new InputStreamReader(c.getInputStream(), StandardCharsets.ISO_8859_1)).readLine(); String[] p = l == null ? new String[0] : l.split(" "); boolean mine = p.length > 1 && p[1].startsWith("/done"); Uri u = Uri.parse("http://127.0.0.1" + (mine ? p[1] : "/")); String code = mine ? u.getQueryParameter("code") : null, bad = mine ? u.getQueryParameter("error_description") == null ? u.getQueryParameter("error") : u.getQueryParameter("error_description") : null; String[] t = (code != null ? yes : no).split("\\|", 2);
            byte[] b = (mine ? "<!doctype html><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width\"><title>Shredder</title><body style=\"font:18px system-ui;display:grid;place-items:center;height:90vh;text-align:center\"><div><h2>" + t[0] + "</h2><p>" + t[1] + "</p></div>" : "").getBytes(StandardCharsets.UTF_8); OutputStream o = c.getOutputStream(); o.write(("HTTP/1.1 " + (mine ? "200 OK" : "404 Not Found") + "\r\nContent-Type: text/html; charset=utf-8\r\nContent-Length: " + b.length + "\r\nConnection: close\r\n\r\n").getBytes(StandardCharsets.ISO_8859_1)); o.write(b); o.flush();
            if (code != null) { result(id, new JSONObject().put("code", code).toString()); return; } if (bad != null) { result(id, new JSONObject().put("error", bad).toString()); return; } } catch (SocketTimeoutException e) { if (System.currentTimeMillis() >= end) throw e; } } } catch (SocketTimeoutException e) { result(id, "{\"error\":\"late\"}"); } catch (Exception e) { result(id, "{\"error\":\"closed\"}"); }
    }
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
        @JavascriptInterface public void offline(boolean v) { offline = v; if (v) { for (HttpURLConnection c : calls.values()) io.execute(c::disconnect); ui.post(MainActivity.this::endPage); } }
        @JavascriptInterface public void editing(boolean v) { edit = v; }
        @JavascriptInterface public void look(String theme, String lang) {
            boolean auto = theme.equals("auto"), day = auto && (getResources().getConfiguration().uiMode & android.content.res.Configuration.UI_MODE_NIGHT_MASK) != android.content.res.Configuration.UI_MODE_NIGHT_YES; String k = auto ? (day ? "white" : "") : theme; boolean light = k.equals("white") || k.equals("paper") || k.equals("silver") || k.equals("ttw");
            int bar = switch (k) { case "tt-black" -> 0xFF070707; case "tt-bluegrid" -> 0xFF111C2C; case "tt-slate" -> 0xFF21262C; case "forest" -> 0xFF141D19; case "white" -> 0xFFFFFFFF; case "paper" -> 0xFFFAF5EA; case "silver" -> 0xFFE6E9ED; case "ttc" -> 0xFF4B4B4B; case "ttd" -> 0xFF323232; case "ttk" -> 0xFF121212; case "ttw" -> 0xFFF2F2F2; case "ttn" -> 0xFF181D24; case "hc" -> 0xFF000000; default -> 0xFF15181C; };
            ui.post(() -> { root.setBackgroundColor(bar); getWindow().setStatusBarColor(Color.TRANSPARENT); getWindow().setNavigationBarColor(Color.TRANSPARENT); WindowInsetsController w = getWindow().getInsetsController(); int m = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS; if (w != null) w.setSystemBarsAppearance(light ? m : 0, m); });
        }
        @JavascriptInterface public long memory() { Debug.MemoryInfo m = new Debug.MemoryInfo(); Debug.getMemoryInfo(m); return m.getTotalPss() / 1024; }
        @JavascriptInterface public void busy(String s, int p) { ui.post(() -> work(s, p)); }
        @JavascriptInterface public String cfg(String v) throws IOException { File f = new File(getFilesDir(), "models.json"); if (!v.isEmpty()) try (OutputStream o = new FileOutputStream(f)) { o.write(v.getBytes(StandardCharsets.UTF_8)); } return f.isFile() ? new String(read(new FileInputStream(f)), StandardCharsets.UTF_8) : ""; }
        @JavascriptInterface public boolean keySet(String v) {
            if (!seal(keyFile(), v)) return false; key = v; return true;
        }
        /* keys of data sources and MCP servers */
        private File vaultFile() { return new File(getFilesDir(), "vault.bin"); }
        @JavascriptInterface public boolean vaultOk() { try { secret(); return true; } catch (Exception e) { return false; } }
        @JavascriptInterface public String vaultLoad() { if (!vaultOpen) return ""; vaultOpen = false; return unseal(vaultFile()); }
        @JavascriptInterface public boolean vaultSave(String v) { return seal(vaultFile(), v); }
        /* speech to text */
        @JavascriptInterface public boolean earCan() { return SpeechRecognizer.isRecognitionAvailable(MainActivity.this) || Build.VERSION.SDK_INT >= 31 && SpeechRecognizer.isOnDeviceRecognitionAvailable(MainActivity.this); }
        @JavascriptInterface public void ear(String id, String lang) { ui.post(() -> earAsk(id, lang)); }
        @JavascriptInterface public void earStop(String id) { ui.post(() -> { if (earId.equals(id)) MainActivity.this.earStop(); }); }
        @JavascriptInterface public void earDrop(String id) { ui.post(() -> { if (earId.equals(id)) MainActivity.this.earDrop(); }); }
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
        /** Web pages, open APIs and MCP servers. With guard, addresses inside the phone and the local network are refused. The AI key is never added here. */
        @JavascriptInterface public void fetch(String id, String method, String url, String headers, String body, boolean guard) {
            io.execute(() -> {
                HttpURLConnection c = null; try {
                    if (offline) throw new IOException("offline"); URL u = new URL(url); if (!u.getProtocol().equals("https") && !(BuildConfig.DEBUG && !testApi.isEmpty())) throw new IOException("closed: only https addresses"); if (guard) open(u.getHost()); c = (HttpURLConnection) u.openConnection(); calls.put(id, c); if (stopped.contains(id)) return; c.setInstanceFollowRedirects(false); c.setConnectTimeout(20000); c.setReadTimeout(method.equals("GET") && !guard ? 0 : 120000); c.setUseCaches(false); c.setRequestMethod(method); JSONObject q = new JSONObject(headers); for (Iterator<String> i = q.keys(); i.hasNext(); ) { String k = i.next(); c.setRequestProperty(k, q.getString(k)); }
                    if (!method.equals("GET") && !method.equals("DELETE")) { byte[] b = body.getBytes(StandardCharsets.UTF_8); c.setDoOutput(true); c.setFixedLengthStreamingMode(b.length); /* so that it can never be sent twice */ try (OutputStream o = c.getOutputStream()) { o.write(b); } }
                    int s = c.getResponseCode(); JSONObject h = new JSONObject(); for (Map.Entry<String, List<String>> e : c.getHeaderFields().entrySet()) if (e.getKey() != null && !e.getKey().startsWith("X-Android") && !e.getKey().equalsIgnoreCase("set-cookie")) h.put(e.getKey().toLowerCase(Locale.ROOT), String.join(", ", e.getValue())); send("h", id, new JSONObject().put("s", s).put("h", h).toString());
                    InputStream in = s >= 400 ? c.getErrorStream() : c.getInputStream(); if (in != null) { byte[] b = new byte[49152]; int n; while ((n = in.read(b)) > 0 && !stopped.contains(id)) part(id, b, n); in.close(); } send("h", id, "{\"end\":1}");
                } catch (Throwable e) { if (!stopped.contains(id)) send("h", id, "{\"err\":" + JSONObject.quote(scrub(e instanceof UnknownHostException ? "the address was not found" : String.valueOf(e.getMessage()))) + "}"); } finally { calls.remove(id); stopped.remove(id); if (c != null) c.disconnect(); }
            });
        }
        @JavascriptInterface public void draw(String id, String url) { ui.post(() -> drawPage(id, url)); }
        @JavascriptInterface public void drawStop() { ui.post(MainActivity.this::endPage); }
        @JavascriptInterface public int loopStart() { loopEnd(); for (int p = 41731; p < 41734; p++) try { ServerSocket s = new ServerSocket(); s.setReuseAddress(true); s.bind(new InetSocketAddress(InetAddress.getByAddress(new byte[]{127, 0, 0, 1}), p), 4); loop = s; return p; } catch (IOException e) { /* the next one */ } return 0; }
        @JavascriptInterface public void loopWait(String id, String yes, String no) { io.execute(() -> loopRun(id, yes, no)); }
        @JavascriptInterface public void loopStop() { loopEnd(); }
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
