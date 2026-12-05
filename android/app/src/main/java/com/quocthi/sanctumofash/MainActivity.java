package com.quocthi.sanctumofash;

import android.app.Activity;
import android.graphics.Color;
import android.os.Bundle;
import android.view.Gravity;
import android.view.InputDevice;
import android.view.KeyEvent;
import android.view.MotionEvent;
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

import java.util.Locale;

/**
 * Sanctum of Ash on the TV: a full-screen WebView that opens the game on GitHub Pages.
 * The app reads the gamepad itself and sends it to the game (window.__padNative), because the WebView
 * does not pass gamepads to the page. The game keeps its saves in the WebView's storage, which stays
 * on the TV until the app is uninstalled or its data is cleared.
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

    // Gamepad state sent to the game: buttons by key events and by axes (triggers, D-pad hat), two sticks
    private int keyMask = 0;
    private int axisMask = 0;
    private float lx, ly, rx, ry;
    private String padName = "";
    private boolean sendQueued = false;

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
        s.setUserAgentString(s.getUserAgentString() + " SanctumTV/1.1");
        s.setCacheMode(WebSettings.LOAD_NO_CACHE);   // always the newest game from GitHub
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

    // ---------- Gamepad → game ----------
    private static boolean isPad(InputDevice dev, int source) {
        int s = dev != null ? dev.getSources() : source;
        return (s & InputDevice.SOURCE_GAMEPAD) == InputDevice.SOURCE_GAMEPAD
                || (s & InputDevice.SOURCE_JOYSTICK) == InputDevice.SOURCE_JOYSTICK;
    }

    // Android key code → button number of the web "standard" gamepad layout (A=0, B=1, X=2, Y=3, …)
    private static int padButton(int code) {
        switch (code) {
            case KeyEvent.KEYCODE_BUTTON_A: case KeyEvent.KEYCODE_DPAD_CENTER: return 0;
            case KeyEvent.KEYCODE_BUTTON_B: case KeyEvent.KEYCODE_BACK: return 1;
            case KeyEvent.KEYCODE_BUTTON_X: return 2;
            case KeyEvent.KEYCODE_BUTTON_Y: return 3;
            case KeyEvent.KEYCODE_BUTTON_L1: return 4;
            case KeyEvent.KEYCODE_BUTTON_R1: return 5;
            case KeyEvent.KEYCODE_BUTTON_L2: return 6;
            case KeyEvent.KEYCODE_BUTTON_R2: return 7;
            case KeyEvent.KEYCODE_BUTTON_SELECT: return 8;
            case KeyEvent.KEYCODE_BUTTON_START: case KeyEvent.KEYCODE_MENU: return 9;
            case KeyEvent.KEYCODE_BUTTON_THUMBL: return 10;
            case KeyEvent.KEYCODE_BUTTON_THUMBR: return 11;
            case KeyEvent.KEYCODE_DPAD_UP: return 12;
            case KeyEvent.KEYCODE_DPAD_DOWN: return 13;
            case KeyEvent.KEYCODE_DPAD_LEFT: return 14;
            case KeyEvent.KEYCODE_DPAD_RIGHT: return 15;
            case KeyEvent.KEYCODE_BUTTON_MODE: return 16;
            default: return -1;
        }
    }

    private final Runnable sendPad = () -> {
        sendQueued = false;
        String name = padName.replace("\\", "\\\\").replace("\"", "\\\"");
        web.evaluateJavascript(String.format(Locale.US,
                "window.__padNative&&window.__padNative(%d,%.3f,%.3f,%.3f,%.3f,\"%s\")",
                keyMask | axisMask, lx, ly, rx, ry, name), null);
    };

    // At most one message to the game per screen frame
    private void queueSend(InputDevice dev) {
        if (dev != null) padName = dev.getName();
        if (!sendQueued) {
            sendQueued = true;
            web.postOnAnimation(sendPad);
        }
    }

    @Override
    public boolean dispatchGenericMotionEvent(MotionEvent ev) {
        InputDevice dev = ev.getDevice();
        if (isPad(dev, ev.getSource()) && ev.getAction() == MotionEvent.ACTION_MOVE) {
            lx = ev.getAxisValue(MotionEvent.AXIS_X);
            ly = ev.getAxisValue(MotionEvent.AXIS_Y);
            // Right stick: Z / RZ on most controllers (Xbox layout), RX / RY on the others
            boolean zStick = dev == null || dev.getMotionRange(MotionEvent.AXIS_Z) != null;
            rx = ev.getAxisValue(zStick ? MotionEvent.AXIS_Z : MotionEvent.AXIS_RX);
            ry = ev.getAxisValue(zStick ? MotionEvent.AXIS_RZ : MotionEvent.AXIS_RY);
            float lt = Math.max(ev.getAxisValue(MotionEvent.AXIS_LTRIGGER), ev.getAxisValue(MotionEvent.AXIS_BRAKE));
            float rt = Math.max(ev.getAxisValue(MotionEvent.AXIS_RTRIGGER), ev.getAxisValue(MotionEvent.AXIS_GAS));
            float hx = ev.getAxisValue(MotionEvent.AXIS_HAT_X);
            float hy = ev.getAxisValue(MotionEvent.AXIS_HAT_Y);
            int m = 0;
            if (lt > 0.5f) m |= 1 << 6;
            if (rt > 0.5f) m |= 1 << 7;
            if (hy < -0.5f) m |= 1 << 12;
            if (hy > 0.5f) m |= 1 << 13;
            if (hx < -0.5f) m |= 1 << 14;
            if (hx > 0.5f) m |= 1 << 15;
            axisMask = m;
            queueSend(dev);
            return true;
        }
        return super.dispatchGenericMotionEvent(ev);
    }

    @Override
    public boolean dispatchKeyEvent(KeyEvent ev) {
        int code = ev.getKeyCode();
        boolean up = ev.getAction() == KeyEvent.ACTION_UP;
        // Gamepad buttons go to the game; the TV remote keeps working as before
        if (isPad(ev.getDevice(), ev.getSource())) {
            int b = padButton(code);
            if (b >= 0) {
                if (ev.getAction() == KeyEvent.ACTION_DOWN) keyMask |= 1 << b;
                else if (up) keyMask &= ~(1 << b);
                queueSend(ev.getDevice());
                if (!loaded && up && b == 0) reload();
                return true;
            }
        }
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
