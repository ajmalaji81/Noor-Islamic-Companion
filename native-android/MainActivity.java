package com.noor.islamiccompanion;

import android.content.Intent;
import android.os.Bundle;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(NoorMediaPlugin.class);
        super.onCreate(savedInstanceState);
        rememberOpen(getIntent());
        // without this, Back closes the whole app: the page decides where Back goes
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                getBridge().getWebView().evaluateJavascript("Boolean(window.noorBack && window.noorBack())", handled -> {
                    // on Home the app is put aside, not closed, so Quran audio keeps playing
                    if (!"true".equals(handled)) moveTaskToBack(true);
                });
            }
        });
    }

    /** A widget was tapped: the page asks for this when it is ready */
    private void rememberOpen(Intent intent) {
        String open = intent == null ? null : intent.getStringExtra("open");
        if (open != null) {
            NoorWidget.pendingOpen = open;
            intent.removeExtra("open");
        }
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        rememberOpen(intent);
        getBridge().getWebView().evaluateJavascript("window.noorSync && window.noorSync()", null);
        if (intent.getBooleanExtra("openPlaying", false)) {
            getBridge().getWebView().evaluateJavascript("window.noorOpenPlaying && window.noorOpenPlaying()", null);
        }
    }
}
