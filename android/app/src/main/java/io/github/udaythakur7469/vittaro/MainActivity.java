package io.github.udaythakur7469.vittaro;

import android.content.Intent;
import android.os.Bundle;
import android.view.WindowManager;

import androidx.activity.OnBackPressedCallback;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    static final String EXTRA_ACTION = "vittaro_action";
    /** What the home-screen widget asked for ("add_expense" or "add_income"). The app reads it once, after unlock. */
    static volatile String pendingAction = null;

    private static void remember(Intent i) {
        if (i == null) return;
        String a = i.getStringExtra(EXTRA_ACTION);
        if ("add_expense".equals(a) || "add_income".equals(a) || "review".equals(a)) pendingAction = a;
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
        // Screenshots and the recent-apps preview are blocked from the very first frame.
        // The app turns this off only if you switch the setting off.
        getWindow().setFlags(WindowManager.LayoutParams.FLAG_SECURE, WindowManager.LayoutParams.FLAG_SECURE);
    }
}
