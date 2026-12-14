package com.example.ssschat;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ClipData;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.SystemClock;
import android.provider.MediaStore;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.util.Log;
import android.view.HapticFeedbackConstants;
import android.view.MotionEvent;
import android.view.View;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.ProgressBar;
import android.widget.Toast;

import androidx.annotation.NonNull;
import androidx.appcompat.app.AppCompatActivity;
import androidx.core.content.FileProvider;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;

/**
 * Native shell around the SSS social web application.
 *
 * The site is bundled in app/src/main/assets/www and served to the WebView
 * from https://appassets.androidplatform.net. That origin is a secure
 * context, which is what the browser needs for getUserMedia (camera,
 * microphone and MediaRecorder) and for localStorage.
 */
public class MainActivity extends AppCompatActivity {

    private static final String APP_HOST = "appassets.androidplatform.net";
    private static final String APP_BASE = "https://" + APP_HOST + "/assets/www/index.html";

    private static final int REQ_FILE_CHOOSER = 1001;
    private static final int REQ_PERMISSIONS = 1002;
    private static final String EXTRA_ROUTE = "sss_route";

    private WebView webView;
    private ProgressBar pageProgress;
    private View offlineView;
    private String pendingRoute;
    private ValueCallback<Uri[]> filePathCallback;
    private Uri cameraOutputUri;
    private SpeechRecognizer speechRecognizer;
    private boolean speechListening;
    private String pendingSpeechLanguage;
    private static final int REQ_SPEECH = 1003;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        setContentView(R.layout.activity_main);

        webView = findViewById(R.id.webview);
        pageProgress = findViewById(R.id.pageProgress);
        offlineView = findViewById(R.id.offlineView);
        pendingRoute = getIntent() == null ? null : getIntent().getStringExtra(EXTRA_ROUTE);

        View root = findViewById(R.id.appRoot);
        WindowInsetsControllerCompat controller =
                WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        controller.setAppearanceLightStatusBars(true);
        controller.setAppearanceLightNavigationBars(true);

        ViewCompat.setOnApplyWindowInsetsListener(root, (view, insets) -> {
            Insets bars = insets.getInsets(WindowInsetsCompat.Type.systemBars());
            Insets cutout = insets.getInsets(WindowInsetsCompat.Type.displayCutout());
            Insets ime = insets.getInsets(WindowInsetsCompat.Type.ime());
            int left = Math.max(bars.left, cutout.left);
            int top = Math.max(bars.top, cutout.top);
            int right = Math.max(bars.right, cutout.right);
            int bottom = Math.max(Math.max(bars.bottom, cutout.bottom), ime.bottom);
            view.setPadding(left, top, right, bottom);
            return insets;
        });
        ViewCompat.requestApplyInsets(root);

        findViewById(R.id.retryButton).setOnClickListener(v -> {
            offlineView.setVisibility(View.GONE);
            webView.reload();
        });

        configureWebView();
        ensureRuntimePermissions();
        webView.loadUrl(APP_BASE);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        if (intent != null && intent.getStringExtra(EXTRA_ROUTE) != null) {
            pendingRoute = intent.getStringExtra(EXTRA_ROUTE);
            applyPendingRoute();
        }
    }

    private void applyPendingRoute() {
        if (webView == null || pendingRoute == null) return;
        String route = pendingRoute.replaceAll("[^a-zA-Z]", "");
        pendingRoute = null;
        webView.evaluateJavascript(
                "window.SssRoute && window.SssRoute('" + route + "')", null);
    }

    @SuppressLint("SetJavaScriptEnabled")
    private void configureWebView() {
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(true);
        settings.setLoadWithOverviewMode(true);
        settings.setUseWideViewPort(true);
        settings.setSupportZoom(false);
        settings.setBuiltInZoomControls(false);
        settings.setDisplayZoomControls(false);
        settings.setTextZoom(100);
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE);
        settings.setUserAgentString(settings.getUserAgentString() + " SSSApp/1.0");

        CookieManager cookies = CookieManager.getInstance();
        cookies.setAcceptCookie(true);
        cookies.setAcceptThirdPartyCookies(webView, true);

        if ((getApplicationInfo().flags & android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) != 0) {
            WebView.setWebContentsDebuggingEnabled(true);
        }

        webView.setBackgroundColor(0xFFFFFFFF);
        webView.setLayerType(View.LAYER_TYPE_SOFTWARE, null);
        webView.setWebViewClient(new LocalContentClient());
        webView.setWebChromeClient(new MediaChromeClient());
        webView.addJavascriptInterface(new NativeBridge(), "SssNative");
        webView.setOverScrollMode(View.OVER_SCROLL_NEVER);
    }

    /** Small bridge for things the browser cannot do alone. */
    public class NativeBridge {
        @JavascriptInterface
        public void share(String text) {
            runOnUiThread(() -> {
                Intent send = new Intent(Intent.ACTION_SEND);
                send.setType("text/plain");
                send.putExtra(Intent.EXTRA_TEXT, text);
                startActivity(Intent.createChooser(send, "Share SSS post"));
            });
        }

        @JavascriptInterface
        public void haptic() {
            runOnUiThread(() -> webView.performHapticFeedback(HapticFeedbackConstants.KEYBOARD_TAP));
        }

        @JavascriptInterface
        public void setBarStyle(boolean dark) {
            runOnUiThread(() -> {
                WindowInsetsControllerCompat controller =
                        WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
                controller.setAppearanceLightStatusBars(!dark);
                controller.setAppearanceLightNavigationBars(!dark);
                // match the system bars to the theme, otherwise a white
                // navigation bar shows up under the dark UI
                int barColor = dark ? 0xFF121212 : 0xFFFFFFFF;
                getWindow().setStatusBarColor(barColor);
                getWindow().setNavigationBarColor(barColor);
            });
        }

        @JavascriptInterface
        public void startSpeech(String languageTag) {
            runOnUiThread(() -> startSpeechRecognition(languageTag));
        }

        @JavascriptInterface
        public void stopSpeech() {
            runOnUiThread(MainActivity.this::stopSpeechRecognition);
        }
    }

    /* ---------------- speech to text ---------------- */
    private void startSpeechRecognition(String languageTag) {
        if (!SpeechRecognizer.isRecognitionAvailable(this)) {
            emitSpeechError(7, "Speech recognition is not available on this device.");
            return;
        }
        if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            pendingSpeechLanguage = languageTag;
            requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, REQ_SPEECH);
            return;
        }
        stopSpeechRecognition();
        speechRecognizer = SpeechRecognizer.createSpeechRecognizer(this);
        speechListening = true;
        speechRecognizer.setRecognitionListener(new RecognitionListener() {
            @Override public void onReadyForSpeech(Bundle params) {}
            @Override public void onBeginningOfSpeech() {}
            @Override public void onRmsChanged(float rmsdB) {}
            @Override public void onBufferReceived(byte[] buffer) {}
            @Override public void onEndOfSpeech() {}

            @Override
            public void onError(int error) {
                speechListening = false;
                emitSpeechError(error, speechErrorMessage(error));
            }

            @Override
            public void onResults(Bundle results) {
                speechListening = false;
                String text = firstSpeechResult(results);
                if (text != null && !text.isEmpty()) {
                    emitSpeech("onResult", text);
                }
                emitSpeechEnd();
            }

            @Override
            public void onPartialResults(Bundle partialResults) {
                String text = firstSpeechResult(partialResults);
                if (text != null && !text.isEmpty()) {
                    emitSpeech("onPartial", text);
                }
            }

            @Override
            public void onEvent(int eventType, Bundle params) {}
        });
        Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, languageTag == null ? "en-US" : languageTag);
        intent.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true);
        intent.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 3);
        try {
            speechRecognizer.startListening(intent);
        } catch (Exception e) {
            speechListening = false;
            emitSpeechError(8, e.getMessage() == null ? "Could not start speech recognition." : e.getMessage());
        }
    }

    private void stopSpeechRecognition() {
        if (speechRecognizer != null) {
            try { speechRecognizer.stopListening(); } catch (Exception ignored) {}
            try { speechRecognizer.cancel(); } catch (Exception ignored) {}
            try { speechRecognizer.destroy(); } catch (Exception ignored) {}
            speechRecognizer = null;
        }
        if (speechListening) {
            speechListening = false;
            emitSpeechEnd();
        }
    }

    private String firstSpeechResult(Bundle bundle) {
        if (bundle == null) return null;
        ArrayList<String> matches = bundle.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
        return matches == null || matches.isEmpty() ? null : matches.get(0);
    }

    private String speechErrorMessage(int error) {
        switch (error) {
            case SpeechRecognizer.ERROR_AUDIO: return "Audio recording error.";
            case SpeechRecognizer.ERROR_CLIENT: return "Speech client error.";
            case SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS: return "Microphone permission is needed for dictation.";
            case SpeechRecognizer.ERROR_NETWORK: return "No internet for speech recognition.";
            case SpeechRecognizer.ERROR_NETWORK_TIMEOUT: return "Speech recognition timed out.";
            case SpeechRecognizer.ERROR_NO_MATCH: return "No speech was recognized. Try again.";
            case SpeechRecognizer.ERROR_RECOGNIZER_BUSY: return "Speech recognition is busy.";
            case SpeechRecognizer.ERROR_SERVER: return "Speech server error.";
            case SpeechRecognizer.ERROR_SPEECH_TIMEOUT: return "No speech was detected.";
            default: return "Speech recognition error " + error + ".";
        }
    }

    private void emitSpeech(String method, String text) {
        if (webView == null) return;
        String js = "window.SssSpeech && window.SssSpeech." + method + "("
                + org.json.JSONObject.quote(text) + ")";
        webView.evaluateJavascript(js, null);
    }

    private void emitSpeechError(int code, String message) {
        if (webView == null) return;
        String js = "window.SssSpeech && window.SssSpeech.onError(" + code + ","
                + org.json.JSONObject.quote(message) + ")";
        webView.evaluateJavascript(js, null);
    }

    private void emitSpeechEnd() {
        if (webView == null) return;
        webView.evaluateJavascript("window.SssSpeech && window.SssSpeech.onEnd()", null);
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, @NonNull String[] permissions, @NonNull int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == REQ_SPEECH) {
            String language = pendingSpeechLanguage;
            pendingSpeechLanguage = null;
            if (grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED) {
                startSpeechRecognition(language == null ? "en-US" : language);
            } else {
                emitSpeechError(9, "Microphone permission was denied.");
            }
        }
    }

    private final class LocalContentClient extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            Uri uri = request.getUrl();
            if (uri != null && APP_HOST.equals(uri.getHost())) {
                String path = uri.getPath();
                if (path != null && path.startsWith("/assets/www/")) {
                    String assetPath = "www/" + path.substring("/assets/www/".length());
                    try {
                        InputStream stream = getAssets().open(assetPath);
                        String mime = mimeFor(assetPath);
                        String encoding = isText(mime) ? "UTF-8" : null;
                        return new WebResourceResponse(mime, encoding, stream);
                    } catch (IOException e) {
                        return new WebResourceResponse(
                                "text/plain",
                                "UTF-8",
                                new ByteArrayInputStream("Not found".getBytes(StandardCharsets.UTF_8))
                        );
                    }
                }
            }
            return super.shouldInterceptRequest(view, request);
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            Uri uri = request.getUrl();
            if (uri == null || APP_HOST.equals(uri.getHost())) {
                return false;
            }
            try {
                startActivity(new Intent(Intent.ACTION_VIEW, uri));
            } catch (Exception ignored) {
                // No browser installed for this scheme; leave the WebView alone.
                return true;
            }
            return true;
        }

        @Override
        public void onPageStarted(WebView view, String url, android.graphics.Bitmap favicon) {
            super.onPageStarted(view, url, favicon);
            if (pageProgress != null) {
                pageProgress.setProgress(5);
                pageProgress.setVisibility(View.VISIBLE);
            }
            if (offlineView != null) offlineView.setVisibility(View.GONE);
        }

        @Override
        public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
            super.onReceivedError(view, request, error);
            if (request != null && request.isForMainFrame() && offlineView != null) {
                offlineView.setVisibility(View.VISIBLE);
                if (pageProgress != null) pageProgress.setVisibility(View.GONE);
            }
        }

        @Override
        public void onPageFinished(WebView view, String url) {
            super.onPageFinished(view, url);
            if (pageProgress != null) pageProgress.setVisibility(View.GONE);
            view.scrollTo(0, 0);
            applyPendingRoute();
            view.invalidate();
            view.postDelayed(() -> { view.invalidate(); view.requestLayout(); }, 400);
            view.postDelayed(() -> view.invalidate(), 1500);
            view.postDelayed(() -> {
                try {
                    long t = SystemClock.uptimeMillis();
                    MotionEvent down = MotionEvent.obtain(t, t, MotionEvent.ACTION_DOWN, 1, 1, 0);
                    MotionEvent up = MotionEvent.obtain(t, t + 40, MotionEvent.ACTION_UP, 1, 1, 0);
                    view.dispatchTouchEvent(down);
                    view.dispatchTouchEvent(up);
                    down.recycle();
                    up.recycle();
                } catch (Exception ignored) {
                }
            }, 900);
            view.postDelayed(() -> {
                view.invalidate();
                view.evaluateJavascript(
                        "(function(){try{if(document.activeElement&&document.activeElement.blur)document.activeElement.blur();window.scrollTo(0,0);}catch(e){};return JSON.stringify({iw:innerWidth,sw:document.documentElement.scrollWidth,sx:scrollX,dpr:devicePixelRatio,bw:document.body.getBoundingClientRect().width});})()",
                        value -> Log.d("SSS_METRICS", String.valueOf(value))
                );
            }, 600);
        }
    }

    private final class MediaChromeClient extends WebChromeClient {
        @Override
        public void onProgressChanged(WebView view, int newProgress) {
            super.onProgressChanged(view, newProgress);
            if (pageProgress == null) return;
            pageProgress.setProgress(newProgress);
            pageProgress.setVisibility(newProgress >= 100 ? View.GONE : View.VISIBLE);
        }

        @Override
        public void onPermissionRequest(final PermissionRequest request) {
            runOnUiThread(() -> {
                if (hasCameraAndMic()) {
                    request.grant(request.getResources());
                } else {
                    request.deny();
                    ensureRuntimePermissions();
                }
            });
        }

        @Override
        public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback,
                                         FileChooserParams params) {
            if (filePathCallback != null) {
                filePathCallback.onReceiveValue(null);
            }
            filePathCallback = callback;

            Intent content = new Intent(Intent.ACTION_GET_CONTENT);
            content.addCategory(Intent.CATEGORY_OPENABLE);
            content.setType("*/*");

            String[] accept = params.getAcceptTypes();
            if (accept != null) {
                for (String type : accept) {
                    if (type != null && !type.trim().isEmpty()) {
                        content.setType(type);
                        break;
                    }
                }
            }
            if (params.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE) {
                content.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
            }

            List<Intent> extra = new ArrayList<>();
            if (hasCameraPermission()) {
                Intent camera = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
                cameraOutputUri = createCaptureUri("jpg");
                if (cameraOutputUri != null) {
                    camera.putExtra(MediaStore.EXTRA_OUTPUT, cameraOutputUri);
                    camera.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION
                            | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
                    extra.add(camera);
                }
            }

            Intent chooser = Intent.createChooser(content, "Choose a photo or video");
            if (!extra.isEmpty()) {
                chooser.putExtra(Intent.EXTRA_INITIAL_INTENTS, extra.toArray(new Intent[0]));
            }
            try {
                startActivityForResult(chooser, REQ_FILE_CHOOSER);
                return true;
            } catch (Exception e) {
                filePathCallback = null;
                Toast.makeText(MainActivity.this,
                        "No file picker available on this device.",
                        Toast.LENGTH_SHORT).show();
                return false;
            }
        }
    }

    private Uri createCaptureUri(String extension) {
        try {
            File dir = new File(getCacheDir(), "captures");
            if (!dir.exists() && !dir.mkdirs()) {
                return null;
            }
            File file = new File(dir, "capture_" + System.currentTimeMillis() + "." + extension);
            return FileProvider.getUriForFile(
                    this,
                    getPackageName() + ".fileprovider",
                    file
            );
        } catch (Exception e) {
            return null;
        }
    }

    @Override
    @SuppressWarnings("deprecation")
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode != REQ_FILE_CHOOSER) {
            return;
        }
        if (filePathCallback == null) {
            return;
        }

        Uri[] result = null;
        if (resultCode == Activity.RESULT_OK) {
            if (data != null) {
                ClipData clip = data.getClipData();
                if (clip != null && clip.getItemCount() > 0) {
                    result = new Uri[clip.getItemCount()];
                    for (int i = 0; i < clip.getItemCount(); i++) {
                        result[i] = clip.getItemAt(i).getUri();
                    }
                } else if (data.getData() != null) {
                    result = new Uri[]{data.getData()};
                }
            }
            if ((result == null || result.length == 0) && cameraOutputUri != null) {
                result = new Uri[]{cameraOutputUri};
            }
        }

        filePathCallback.onReceiveValue(result);
        filePathCallback = null;
        cameraOutputUri = null;
    }

    private boolean hasCameraPermission() {
        return checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED;
    }

    private boolean hasCameraAndMic() {
        return hasCameraPermission()
                && checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED;
    }

    private void ensureRuntimePermissions() {
        if (Build.VERSION.SDK_INT < 23) {
            return;
        }
        List<String> needed = new ArrayList<>();
        if (checkSelfPermission(Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) {
            needed.add(Manifest.permission.CAMERA);
        }
        if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            needed.add(Manifest.permission.RECORD_AUDIO);
        }
        if (!needed.isEmpty()) {
            requestPermissions(needed.toArray(new String[0]), REQ_PERMISSIONS);
        }
    }

    private String mimeFor(String path) {
        int dot = path.lastIndexOf('.');
        String ext = dot >= 0 ? path.substring(dot + 1).toLowerCase() : "";
        switch (ext) {
            case "html":
                return "text/html";
            case "js":
            case "mjs":
                return "application/javascript";
            case "css":
                return "text/css";
            case "json":
                return "application/json";
            case "svg":
                return "image/svg+xml";
            case "woff":
                return "font/woff";
            case "woff2":
                return "font/woff2";
            case "png":
                return "image/png";
            case "jpg":
            case "jpeg":
                return "image/jpeg";
            case "webp":
                return "image/webp";
            case "mp4":
                return "video/mp4";
            case "webm":
                return "video/webm";
            default:
                String guessed = android.webkit.MimeTypeMap.getSingleton()
                        .getMimeTypeFromExtension(ext);
                return guessed != null ? guessed : "application/octet-stream";
        }
    }

    private boolean isText(String mime) {
        return mime.startsWith("text/")
                || mime.equals("application/javascript")
                || mime.equals("application/json")
                || mime.equals("image/svg+xml");
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
        } else {
            super.onBackPressed();
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (webView != null) {
            webView.onResume();
        }
    }

    @Override
    protected void onPause() {
        if (webView != null) {
            webView.onPause();
        }
        super.onPause();
    }

    @Override
    protected void onDestroy() {
        stopSpeechRecognition();
        if (webView != null) {
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }
}
