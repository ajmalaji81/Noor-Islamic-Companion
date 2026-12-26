package com.noor.islamiccompanion;

import android.content.Context;
import android.content.Intent;
import android.media.AudioAttributes;
import android.os.Build;
import android.os.VibrationEffect;
import android.os.Vibrator;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Lets the web player show a media notification and receive its buttons. */
@CapacitorPlugin(name = "NoorMedia")
public class NoorMediaPlugin extends Plugin {
    private static NoorMediaPlugin instance;
    private boolean showing = false;

    private boolean voiceReady = false;
    private PluginCall speaking;
    private int utterance = 0;

    @Override
    public void load() {
        instance = this;
    }

    @PluginMethod
    public void update(PluginCall call) {
        Intent intent = new Intent(getContext(), NoorMediaService.class)
            .setAction(NoorMediaService.UPDATE)
            .putExtra("title", call.getString("title", "Quran"))
            .putExtra("subtitle", call.getString("subtitle", ""))
            .putExtra("playing", Boolean.TRUE.equals(call.getBoolean("playing", true)));
        try {
            ContextCompat.startForegroundService(getContext(), intent);
            showing = true;
            call.resolve();
        } catch (Exception e) {
            call.reject(e.getMessage());
        }
    }

    @PluginMethod
    public void stop(PluginCall call) {
        if (showing) {
            showing = false;
            // sent as a command so it is handled after any update still on its way
            try {
                getContext().startService(new Intent(getContext(), NoorMediaService.class).setAction(NoorMediaService.STOP));
            } catch (Exception e) {
                getContext().stopService(new Intent(getContext(), NoorMediaService.class));
            }
        }
        call.resolve();
    }

    /** Buzzes with Android's own vibrator; the web view's vibrate is ignored on many phones. */
    @PluginMethod
    public void vibrate(PluginCall call) {
        Vibrator vibrator = (Vibrator) getContext().getSystemService(Context.VIBRATOR_SERVICE);
        if (vibrator == null || !vibrator.hasVibrator()) {
            call.reject("no-vibrator");
            return;
        }
        long ms = call.getInt("ms", 60);
        // twice for a completed set: wait, buzz, pause, buzz
        long[] pattern = call.getInt("times", 1) > 1 ? new long[] { 0, ms, 90, ms } : new long[] { 0, ms };
        AudioAttributes media = new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).build();
        if (Build.VERSION.SDK_INT >= 26) vibrator.vibrate(VibrationEffect.createWaveform(pattern, -1), media);
        else vibrator.vibrate(pattern, -1, media);
        call.resolve();
    }

    static void send(String action) {
        if (instance == null) return;
        JSObject data = new JSObject();
        data.put("action", action);
        instance.notifyListeners("action", data);
    }
}
