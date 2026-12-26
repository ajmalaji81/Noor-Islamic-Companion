package com.noor.islamiccompanion;

import android.os.Bundle;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(NoorMediaPlugin.class);
        super.onCreate(savedInstanceState);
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
}
