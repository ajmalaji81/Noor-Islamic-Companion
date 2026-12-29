package com.noor.islamiccompanion;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import androidx.core.content.ContextCompat;
import org.json.JSONArray;
import org.json.JSONObject;

/** Sets the next prayer alarm with Android and rings it. Works while the app is closed. */
public class NoorAlarmReceiver extends BroadcastReceiver {
    private static final String FIRE = "noor.alarm.FIRE";

    static SharedPreferences prefs(Context context) {
        return context.getSharedPreferences("noor-alarms", Context.MODE_PRIVATE);
    }

    /** Sets the one alarm that is due next: from the month's list, or a snooze or test. */
    static synchronized void schedule(Context context) {
        long now = System.currentTimeMillis();
        long fired = prefs(context).getLong("fired", 0);
        // a "fired" time far ahead means the clock was wrong and has been put right
        long after = fired > now + 3600000 ? now : Math.max(now, fired);
        JSONObject next = null;
        try {
            JSONArray list = new JSONArray(prefs(context).getString("list", "[]"));
            for (int i = 0; i < list.length() && next == null; i++) {
                if (list.getJSONObject(i).getLong("at") > after) next = list.getJSONObject(i);
            }
            String extraText = prefs(context).getString("extra", null);
            if (extraText != null) {
                JSONObject extra = new JSONObject(extraText);
                if (extra.getLong("at") > after && (next == null || extra.getLong("at") < next.getLong("at"))) next = extra;
            }
        } catch (Exception e) {
            return;
        }
        AlarmManager alarms = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        Intent intent = new Intent(context, NoorAlarmReceiver.class).setAction(FIRE);
        if (next != null) intent.putExtra("entry", next.toString());
        PendingIntent fire = PendingIntent.getBroadcast(context, 40, intent,
            PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        if (next == null) {
            alarms.cancel(fire);
            return;
        }
        long at = next.optLong("at");
        PendingIntent show = PendingIntent.getActivity(context, 41, new Intent(context, MainActivity.class),
            PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        if (Build.VERSION.SDK_INT >= 31 && !alarms.canScheduleExactAlarms()) {
            alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, fire); // may be a few minutes late
        } else {
            alarms.setAlarmClock(new AlarmManager.AlarmClockInfo(at, show), fire);
        }
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        String entry = intent.getStringExtra("entry");
        if (!FIRE.equals(intent.getAction()) || entry == null) {
            schedule(context); // phone restarted, app updated or clock changed
            return;
        }
        long at = 0;
        try {
            at = new JSONObject(entry).getLong("at");
        } catch (Exception e) {
            return;
        }
        prefs(context).edit().putLong("fired", at).apply();
        schedule(context); // the following one is set before anything is played
        Intent play = new Intent(context, NoorAlarmService.class).setAction(NoorAlarmService.PLAY).putExtra("entry", entry);
        try {
            ContextCompat.startForegroundService(context, play);
        } catch (Exception e) {
            NoorAlarmService.notifyOnly(context, entry);
        }
    }
}
