package com.puchito.gastos;

import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import androidx.activity.EdgeToEdge;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    private boolean isDarkTheme = false;

    private final class PuchitoNativeBridge {
        @JavascriptInterface
        public void setTheme(final boolean dark) {
            runOnUiThread(() -> applyThemeChrome(dark));
        }

        @JavascriptInterface
        public void openExternalUrl(final String url) {
            if (url == null || (!url.startsWith("https://") && !url.startsWith("http://"))) {
                return;
            }
            runOnUiThread(() -> {
                try {
                    Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
                    intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    startActivity(intent);
                } catch (Exception ignored) {
                }
            });
        }
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            WindowManager.LayoutParams lp = getWindow().getAttributes();
            lp.layoutInDisplayCutoutMode =
                WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(lp);
        }

        // Apply exact cutout (top camera punch-hole) + navigation bar / keyboard insets
        // so header clears the selfie camera and bottom dock never overlaps Android's nav buttons.
        View contentView = findViewById(android.R.id.content);
        if (contentView != null) {
            ViewCompat.setOnApplyWindowInsetsListener(contentView, (v, windowInsets) -> {
                Insets cutout = windowInsets.getInsets(WindowInsetsCompat.Type.displayCutout());
                Insets navBars = windowInsets.getInsets(WindowInsetsCompat.Type.navigationBars());
                Insets ime = windowInsets.getInsets(WindowInsetsCompat.Type.ime());
                boolean keyboardVisible = windowInsets.isVisible(WindowInsetsCompat.Type.ime());

                int left = Math.max(cutout.left, navBars.left);
                int top = cutout.top;
                int right = Math.max(cutout.right, navBars.right);
                int bottom = keyboardVisible ? ime.bottom : navBars.bottom;

                v.setPadding(left, top, right, bottom);

                // Zero out consumed systemBars, cutout, and IME insets so Chromium WebView >= 139
                // does NOT double-shrink its visualViewport, while preserving inset propagation
                // (avoids Chromium bug 461332423 caused by returning CONSUMED).
                return new WindowInsetsCompat.Builder(windowInsets)
                    .setInsets(
                        WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout(),
                        Insets.NONE
                    )
                    .setInsets(WindowInsetsCompat.Type.ime(), Insets.NONE)
                    .setVisible(WindowInsetsCompat.Type.ime(), false)
                    .build();
            });
            ViewCompat.requestApplyInsets(contentView);
        }

        if (this.bridge != null) {
            WebView webView = this.bridge.getWebView();
            if (webView != null) {
                webView.addJavascriptInterface(new PuchitoNativeBridge(), "PuchitoNative");
            }
        }

        applyThemeChrome(isDarkTheme);
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) {
            applyThemeChrome(isDarkTheme);
        }
    }

    @SuppressWarnings("deprecation")
    private void applyThemeChrome(boolean dark) {
        isDarkTheme = dark;
        int bgColor = Color.parseColor(dark ? "#17151F" : "#F6F5F0");

        getWindow().getDecorView().setBackgroundColor(bgColor);
        getWindow().setNavigationBarColor(bgColor);
        getWindow().setStatusBarColor(bgColor);

        View contentView = findViewById(android.R.id.content);
        if (contentView != null) {
            contentView.setBackgroundColor(bgColor);
        }

        WindowInsetsControllerCompat controller =
            WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        if (controller != null) {
            controller.setAppearanceLightStatusBars(!dark);
            controller.setAppearanceLightNavigationBars(!dark);
            controller.setSystemBarsBehavior(
                WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
            );
            controller.hide(WindowInsetsCompat.Type.statusBars());
        }
    }
}
