package io.github.udaythakur7469.vittaro;

import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.widget.FrameLayout;
import android.widget.ImageView;

import androidx.activity.OnBackPressedCallback;
import androidx.core.content.ContextCompat;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    static final String EXTRA_ACTION = "vittaro_action";
    /** What the home-screen widget asked for ("add_expense" or "add_income"). The app reads it once, after unlock. */
    static volatile String pendingAction = null;

    private static void remember(Intent i) {
        if (i == null) return;
        String a = i.getStringExtra(EXTRA_ACTION);
        if ("add_expense".equals(a) || "add_income".equals(a) || "review".equals(a) || "updates".equals(a)) pendingAction = a;
        i.removeExtra(EXTRA_ACTION);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        remember(intent);
    }

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(VittaroNativePlugin.class);
        super.onCreate(savedInstanceState);
        remember(getIntent());
        // Back closes a drawer or goes to the previous page. On the first page it puts the app in the background.
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                getBridge().getWebView().evaluateJavascript(
                        "window.vittaroBack ? window.vittaroBack() : false",
                        handled -> { if (!"true".equals(handled)) moveTaskToBack(true); });
            }
        });
        // Screenshots and the recent-apps preview are blocked from the first frame, unless you switched that off.
        if (prefs().getBoolean(PREF_SECURE, true)) {
            getWindow().setFlags(WindowManager.LayoutParams.FLAG_SECURE, WindowManager.LayoutParams.FLAG_SECURE);
        }
        UpdateCheck.schedule(this);
    }

    static final String UI_PREFS = "vittaro_ui", PREF_SECURE = "secure", PREF_COVER = "cover";
    private View cover;

    private SharedPreferences prefs() {
        return getSharedPreferences(UI_PREFS, Context.MODE_PRIVATE);
    }

    /** With instant auto-lock, a logo screen hides the last page while you are away, so it never flashes on return. */
    @Override
    public void onPause() {
        if (cover == null && prefs().getBoolean(PREF_COVER, false)) {
            FrameLayout f = new FrameLayout(this);
            f.setBackgroundColor(ContextCompat.getColor(this, R.color.app_bg));
            ImageView logo = new ImageView(this);
            logo.setImageResource(R.mipmap.ic_launcher);
            int size = Math.round(96 * getResources().getDisplayMetrics().density);
            f.addView(logo, new FrameLayout.LayoutParams(size, size, Gravity.CENTER));
            ((ViewGroup) getWindow().getDecorView()).addView(f, new ViewGroup.LayoutParams(-1, -1));
            cover = f;
        }
        super.onPause();
    }

    @Override
    public void onResume() {
        super.onResume();
        final View shown = cover;
        if (shown == null) return;
        cover = null;
        // Give the page a moment to draw the lock screen before uncovering it.
        getBridge().getWebView().evaluateJavascript("1", v ->
                shown.postDelayed(() -> ((ViewGroup) getWindow().getDecorView()).removeView(shown), 250));
    }
}
