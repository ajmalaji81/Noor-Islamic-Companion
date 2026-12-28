package com.noor.islamiccompanion;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.widget.RemoteViews;
import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Date;
import java.util.Locale;
import org.json.JSONArray;
import org.json.JSONObject;

/** Base of the home screen widgets: they draw what the app last saved (see js/widgets.js). */
public abstract class NoorWidget extends AppWidgetProvider {
    static final String REFRESH = "noor.widget.REFRESH";
    static String pendingOpen; // screen asked for by a tapped widget

    protected abstract RemoteViews draw(Context context, JSONObject data) throws Exception;

    static SharedPreferences prefs(Context context) {
        return context.getSharedPreferences("noor-widgets", Context.MODE_PRIVATE);
    }

    static JSONObject data(Context context) {
        try {
            return new JSONObject(prefs(context).getString("data", "{}"));
        } catch (Exception e) {
            return new JSONObject();
        }
    }

    static synchronized int takeTaps(Context context) {
        int taps = prefs(context).getInt("taps", 0);
        prefs(context).edit().putInt("taps", 0).apply();
        return taps;
    }

    /** Chosen when the widget is first drawn and kept from then on. */
    static String colourOf(Context context, JSONObject data, String name, int id) {
        SharedPreferences prefs = prefs(context);
        String colour = prefs.getString("bg_" + id, null);
        if (colour != null) return colour;
        JSONObject chosen = data.optJSONObject("colours");
        colour = prefs.getString("next_" + name, chosen == null ? "green" : chosen.optString(name, "green"));
        prefs.edit().putString("bg_" + id, colour).remove("next_" + name).apply();
        return colour;
    }

    private static final Class<?>[] ALL = { WidgetNext.class, WidgetDay.class, WidgetQuote.class, WidgetTasbih.class, WidgetQibla.class, WidgetMini.class };

    /** The words in the language chosen in the app. */
    static String say(JSONObject data, String english, String tamil) {
        return "ta".equals(data.optString("lang")) ? tamil : english;
    }

    static void background(RemoteViews views, String colour) {
        views.setInt(R.id.root, "setBackgroundResource", colour.equals("dark") ? R.drawable.widget_bg_dark
            : colour.equals("translucent") ? R.drawable.widget_bg_translucent : R.drawable.widget_bg);
    }

    static void refreshAll(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        JSONObject data = data(context);
        boolean any = false;
        for (Class<?> type : ALL) {
            int[] ids = manager.getAppWidgetIds(new ComponentName(context, type));
            if (ids.length == 0) continue;
            any = true;
            try {
                NoorWidget widget = (NoorWidget) type.newInstance();
                String name = type.getSimpleName().substring("Widget".length()).toLowerCase(Locale.US);
                for (int id : ids) {
                    String bg = colourOf(context, data, name, id);
                    RemoteViews views = widget.draw(context, data);
                    background(views, bg);
                    manager.updateAppWidget(id, views);
                }
            } catch (Exception e) {
                // one widget failing must not stop the others
            }
        }
        if (any) schedule(context, data);
    }

    /** Redraws at the next prayer or at midnight. Inexact, so no alarm permission is needed. */
    private static void schedule(Context context, JSONObject data) {
        Calendar midnight = Calendar.getInstance();
        midnight.add(Calendar.DAY_OF_MONTH, 1);
        midnight.set(Calendar.HOUR_OF_DAY, 0);
        midnight.set(Calendar.MINUTE, 0);
        midnight.set(Calendar.SECOND, 5);
        long at = midnight.getTimeInMillis();
        JSONObject next = nextPrayer(data);
        if (next != null) at = Math.min(at, next.optLong("at") + 1000);
        Intent intent = new Intent(context, WidgetNext.class).setAction(REFRESH);
        PendingIntent pending = PendingIntent.getBroadcast(context, 1, intent,
            PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        AlarmManager alarms = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (android.os.Build.VERSION.SDK_INT >= 23) alarms.setAndAllowWhileIdle(AlarmManager.RTC, at, pending);
        else alarms.set(AlarmManager.RTC, at, pending);
    }

    static JSONObject nextPrayer(JSONObject data) {
        JSONArray prayers = data.optJSONArray("prayers");
        if (prayers == null) return null;
        long now = System.currentTimeMillis();
        for (int i = 0; i < prayers.length(); i++) {
            JSONObject p = prayers.optJSONObject(i);
            if (p != null && p.optLong("at") > now) return p;
        }
        return null;
    }

    static JSONObject day(JSONObject data, String key) {
        JSONArray days = data.optJSONArray("days");
        for (int i = 0; days != null && i < days.length(); i++) {
            JSONObject d = days.optJSONObject(i);
            if (d != null && d.optString("day").equals(key)) return d;
        }
        return null;
    }

    static String today() {
        return new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date());
    }

    /** Tapping opens this screen of the app. */
    static PendingIntent open(Context context, String view, int code) {
        Intent intent = new Intent(context, MainActivity.class)
            .putExtra("open", view)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        return PendingIntent.getActivity(context, code, intent,
            PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        refreshAll(context);
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        super.onReceive(context, intent);
        if (REFRESH.equals(intent.getAction())) refreshAll(context);
    }
}
