package com.noor.islamiccompanion;

import android.content.Context;
import android.widget.RemoteViews;
import org.json.JSONObject;
import android.app.PendingIntent;
import android.content.Intent;
import android.media.AudioAttributes;
import android.os.Build;
import android.os.VibrationEffect;
import android.os.Vibrator;

public class WidgetTasbih extends NoorWidget {
    private static final String TAP = "noor.widget.TAP";

    @Override
    protected RemoteViews draw(Context context, JSONObject data) {
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_tasbih);
        JSONObject t = data.optJSONObject("tasbih");
        if (t == null) t = new JSONObject();
        int target = t.optInt("target", 33);
        int count = t.optInt("count") + prefs(context).getInt("taps", 0);
        if (target > 0) count %= target;
        String label = t.optString("label", "Tasbih");
        String goal = target > 0 ? "/ " + target : say(data, "no limit", "வரம்பில்லை");
        if (t.optBoolean("fatimah")) {
            label = count < 33 ? say(data, "SubhanAllah", "ஸுப்ஹானல்லாஹ்") : count < 66 ? say(data, "Alhamdulillah", "அல்ஹம்துலில்லாஹ்") : say(data, "Allahu Akbar", "அல்லாஹு அக்பர்");
            goal = count < 66 ? "/ 33" : "/ 34";
            count = count < 33 ? count : count < 66 ? count - 33 : count - 66;
        }
        views.setTextViewText(R.id.label, label);
        views.setTextViewText(R.id.count, String.valueOf(count));
        views.setTextViewText(R.id.goal, goal);
        views.setTextViewText(R.id.openApp, say(data, "Open ›", "திற ›"));
        PendingIntent tap = PendingIntent.getBroadcast(context, 2, new Intent(context, WidgetTasbih.class).setAction(TAP),
            PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        views.setOnClickPendingIntent(R.id.root, tap);
        views.setOnClickPendingIntent(R.id.openApp, open(context, "tasbih", 14));
        return views;
    }

    /** Did the last tap finish a set? Fatimah has three: at 33, 66 and the full round. */
    static boolean completed(JSONObject data, int taps) {
        JSONObject t = data.optJSONObject("tasbih");
        int target = t == null ? 33 : t.optInt("target", 33);
        if (target <= 0) return false;
        int count = (t == null ? 0 : t.optInt("count")) + taps;
        int inRound = count % target;
        if (t != null && t.optBoolean("fatimah") && (inRound == 33 || inRound == 66)) return true;
        return count > 0 && inRound == 0;
    }

    private static void buzz(Context context, boolean done) {
        Vibrator vibrator = (Vibrator) context.getSystemService(Context.VIBRATOR_SERVICE);
        if (vibrator == null || !vibrator.hasVibrator()) return;
        AudioAttributes usage = new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).build();
        long[] twice = { 0, 140, 90, 260 }; // short, pause, long: "completed"
        if (Build.VERSION.SDK_INT >= 26) {
            vibrator.vibrate(done ? VibrationEffect.createWaveform(twice, -1)
                : VibrationEffect.createOneShot(40, VibrationEffect.DEFAULT_AMPLITUDE), usage);
        } else if (done) {
            vibrator.vibrate(twice, -1, usage);
        } else {
            vibrator.vibrate(40, usage);
        }
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        super.onReceive(context, intent);
        if (!TAP.equals(intent.getAction())) return;
        synchronized (NoorWidget.class) {
            prefs(context).edit().putInt("taps", prefs(context).getInt("taps", 0) + 1).apply();
        }
        buzz(context, completed(data(context), prefs(context).getInt("taps", 0)));
        refreshAll(context);
    }
}
