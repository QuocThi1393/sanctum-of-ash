package com.quocthi.sanctumofash;

import android.app.Activity;
import android.graphics.Color;
import android.os.Bundle;
import android.view.Gravity;
import android.view.InputDevice;
import android.view.KeyEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.TextView;
import android.widget.Toast;

/**
 * Sanctum of Ash on the TV: a full-screen WebView that opens the game on GitHub Pages.
 * The game reads the gamepad itself (Gamepad API) and keeps its saves in the WebView's storage,
 * which stays on the TV until the app is uninstalled or its data is cleared.
 */
public class MainActivity extends Activity {
    // The game on GitHub Pages; "?tv=1" turns on the TV layout (bigger text)
    private static final String GAME_URL = "https://quocthi1393.github.io/sanctum-of-ash/?tv=1";
    private static final int BG = Color.rgb(10, 8, 16);

    private WebView web;
    private FrameLayout splash;
    private TextView status;
    private boolean loaded = false;
    private long lastBack = 0;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);

        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(BG);

        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);                 // the game's saves
        s.setMediaPlaybackRequiresUserGesture(false); // music starts without a click
        s.setUserAgentString(s.getUserAgentString() + " SanctumTV/1.0");
        web.setBackgroundColor(BG);
        web.setWebChromeClient(new WebChromeClient());
        web.setWebViewClient(new WebViewClient() {
            @Override
            public void onPageFinished(WebView view, String url) {
                if (status.getTag() != null) return; // an error page: keep the message up
                loaded = true;
                splash.animate().alpha(0f).setDuration(500).withEndAction(() -> splash.setVisibility(View.GONE));
                web.requestFocus();
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest req, WebResourceError err) {
                if (!req.isForMainFrame()) return;
                loaded = false;
                status.setTag("error");
                status.setText("Không vào được game: kiểm tra mạng rồi bấm OK để thử lại.");
                splash.animate().cancel();
                splash.setAlpha(1f);
                splash.setVisibility(View.VISIBLE);
            }
        });
        root.addView(web, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        // Splash: the big artwork until the game has loaded
        splash = new FrameLayout(this);
        splash.setBackgroundColor(BG);
        ImageView art = new ImageView(this);
        art.setImageResource(R.drawable.splash);
        art.setScaleType(ImageView.ScaleType.CENTER_CROP);
        splash.addView(art, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        status = new TextView(this);
        status.setText("Đang tải...");
        status.setTextColor(Color.WHITE);
        status.setTextSize(20);
        status.setShadowLayer(8, 0, 2, Color.BLACK);
        FrameLayout.LayoutParams lp = new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.BOTTOM | Gravity.CENTER_HORIZONTAL);
        lp.bottomMargin = (int) (32 * getResources().getDisplayMetrics().density);
        splash.addView(status, lp);
        root.addView(splash, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        setContentView(root);
        hideSystemBars();
        web.loadUrl(GAME_URL);
    }

    private void reload() {
        status.setTag(null);
        status.setText("Đang tải...");
        web.loadUrl(GAME_URL);
    }

    @SuppressWarnings("deprecation")
    private void hideSystemBars() {
        getWindow().getDecorView().setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN
                        | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                        | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN);
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) hideSystemBars();
    }

    @Override
    public boolean dispatchKeyEvent(KeyEvent ev) {
        int code = ev.getKeyCode();
        boolean up = ev.getAction() == KeyEvent.ACTION_UP;
        int src = ev.getSource();
        boolean fromPad = (src & InputDevice.SOURCE_GAMEPAD) == InputDevice.SOURCE_GAMEPAD
                || (src & InputDevice.SOURCE_JOYSTICK) == InputDevice.SOURCE_JOYSTICK;
        if (code == KeyEvent.KEYCODE_BACK) {
            // A gamepad's B / Back buttons are read by the game itself; only the TV remote's Back is handled here
            if (fromPad || (ev.getFlags() & KeyEvent.FLAG_FALLBACK) != 0) return true;
            if (up) handleBack();
            return true;
        }
        if (!loaded && up && (code == KeyEvent.KEYCODE_DPAD_CENTER || code == KeyEvent.KEYCODE_ENTER
                || code == KeyEvent.KEYCODE_BUTTON_A)) {
            reload();
            return true;
        }
        return super.dispatchKeyEvent(ev);
    }

    // Back on the remote: the game closes its open menu; with nothing open, press twice to leave
    private void handleBack() {
        if (!loaded) {
            finish();
            return;
        }
        web.evaluateJavascript("(window.__tvBack && window.__tvBack()) ? 1 : 0", value -> {
            if ("1".equals(value)) return;
            long now = System.currentTimeMillis();
            if (now - lastBack < 2000) {
                finish();
            } else {
                lastBack = now;
                Toast.makeText(this, "Bấm Back lần nữa để thoát game", Toast.LENGTH_SHORT).show();
            }
        });
    }

    @Override
    protected void onPause() {
        super.onPause();
        web.onPause();
        web.pauseTimers(); // stops the game loop and music while the app is in the background
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.resumeTimers();
        web.onResume();
        hideSystemBars();
    }

    @Override
    protected void onDestroy() {
        web.destroy();
        super.onDestroy();
    }
}
