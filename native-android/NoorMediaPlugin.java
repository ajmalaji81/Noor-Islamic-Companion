package com.noor.islamiccompanion;

import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.app.AlarmManager;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.location.LocationManager;
import androidx.core.location.LocationManagerCompat;
import java.util.ArrayList;
import java.util.List;
import android.os.PowerManager;
import android.provider.Settings;
import androidx.core.app.ActivityCompat;
import androidx.core.app.NotificationManagerCompat;
import org.json.JSONObject;
import android.media.AudioAttributes;
import android.os.Build;
import android.os.VibrationEffect;
import android.hardware.GeomagneticField;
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

    /** Degrees from magnetic north to true north at this place, for the compass. */
    @PluginMethod
    public void declination(PluginCall call) {
        Double lat = call.getDouble("lat");
        Double lng = call.getDouble("lng");
        if (lat == null || lng == null) {
            call.reject("no-place");
            return;
        }
        JSObject result = new JSObject();
        result.put("degrees", new GeomagneticField(lat.floatValue(), lng.floatValue(), 0, System.currentTimeMillis()).getDeclination());
        call.resolve(result);
    }

    /** A month of prayer times, quotes and the tasbih, for the home screen widgets. */
    @PluginMethod
    public void setWidgetData(PluginCall call) {
        NoorWidget.prefs(getContext()).edit().putString("data", call.getString("json", "{}")).apply();
        NoorWidget.refreshAll(getContext());
        call.resolve();
    }

    /** Tasbih taps made on the widget since last asked, and the screen a widget wants opened. */
    @PluginMethod
    public void takeWidgetState(PluginCall call) {
        JSObject result = new JSObject();
        result.put("taps", NoorWidget.takeTaps(getContext()));
        result.put("open", NoorWidget.pendingOpen);
        NoorWidget.pendingOpen = null;
        call.resolve(result);
    }

    /** Asks the home screen to place one of the widgets (Android 8 and later). */
    @PluginMethod
    public void pinWidget(PluginCall call) {
        Class<?> type;
        switch (call.getString("name", "")) {
            case "next": type = WidgetNext.class; break;
            case "day": type = WidgetDay.class; break;
            case "quote": type = WidgetQuote.class; break;
            case "tasbih": type = WidgetTasbih.class; break;
            case "qibla": type = WidgetQibla.class; break;
            case "mini": type = WidgetMini.class; break;
            default: call.reject("unknown"); return;
        }
        NoorWidget.prefs(getContext()).edit().putString("next_" + call.getString("name"), call.getString("colour", "green")).apply();
        AppWidgetManager manager = AppWidgetManager.getInstance(getContext());
        if (Build.VERSION.SDK_INT >= 26 && manager.isRequestPinAppWidgetSupported()
                && manager.requestPinAppWidget(new ComponentName(getContext(), type), null, null)) call.resolve();
        else call.reject("not-supported");
    }

    @PluginMethod
    public void locationStatus(PluginCall call) {
        JSObject status = new JSObject();
        status.put("granted", granted("android.permission.ACCESS_COARSE_LOCATION") || granted("android.permission.ACCESS_FINE_LOCATION"));
        LocationManager manager = (LocationManager) getContext().getSystemService(Context.LOCATION_SERVICE);
        status.put("enabled", manager != null && LocationManagerCompat.isLocationEnabled(manager));
        call.resolve(status);
    }

    /**
     * Asks for location once, together with notifications: two separate requests
     * at the same moment would make Android drop one of them.
     */
    @PluginMethod
    public void askPermissions(PluginCall call) {
        JSObject result = new JSObject();
        boolean asked = NoorAlarmReceiver.prefs(getContext()).getBoolean("askedLocation", false);
        result.put("asked", !asked);
        if (!asked) {
            List<String> wanted = new ArrayList<>();
            wanted.add("android.permission.ACCESS_FINE_LOCATION");
            wanted.add("android.permission.ACCESS_COARSE_LOCATION");
            if (Build.VERSION.SDK_INT >= 33 && !granted("android.permission.POST_NOTIFICATIONS")) {
                wanted.add("android.permission.POST_NOTIFICATIONS");
            }
            NoorAlarmReceiver.prefs(getContext()).edit().putBoolean("askedLocation", true).putBoolean("asked", true).apply();
            ActivityCompat.requestPermissions(getActivity(), wanted.toArray(new String[0]), 78);
        }
        call.resolve(result);
    }

    private boolean granted(String permission) {
        return ActivityCompat.checkSelfPermission(getContext(), permission) == PackageManager.PERMISSION_GRANTED;
    }

    @PluginMethod
    public void openLocationSettings(PluginCall call) {
        try {
            getContext().startActivity(new Intent(Settings.ACTION_LOCATION_SOURCE_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            call.resolve();
        } catch (Exception e) {
            call.reject(e.getMessage());
        }
    }

    /** The month's alarms; Android rings them even when the app is closed. */
    @PluginMethod
    public void setAlarms(PluginCall call) {
        NoorAlarmReceiver.prefs(getContext()).edit().putString("list", call.getString("json", "[]")).apply();
        NoorAlarmReceiver.schedule(getContext());
        // Android 13+ shows no notification until it is allowed: asked once
        if (Build.VERSION.SDK_INT >= 33 && !NoorAlarmReceiver.prefs(getContext()).getBoolean("asked", false)) {
            NoorAlarmReceiver.prefs(getContext()).edit().putBoolean("asked", true).apply();
            askForNotifications();
        }
        call.resolve();
    }

    private void askForNotifications() {
        ActivityCompat.requestPermissions(getActivity(), new String[] { "android.permission.POST_NOTIFICATIONS" }, 77);
    }

    /** Rings once in a few seconds, so the closed or locked phone can be tried. */
    @PluginMethod
    public void testAlarm(PluginCall call) {
        try {
            JSONObject entry = new JSONObject()
                .put("at", System.currentTimeMillis() + 15000)
                .put("title", NoorWidget.say(NoorWidget.data(getContext()), "Prayer alarm test", "அலாரம் சோதனை"))
                .put("text", NoorWidget.say(NoorWidget.data(getContext()), "Alarms work on this phone", "இந்தக் கைப்பேசியில் அலாரம் வேலை செய்கிறது"))
                .put("sound", call.getString("sound", "azaan-short"));
            NoorAlarmReceiver.prefs(getContext()).edit().putString("extra", entry.toString()).apply();
            NoorAlarmReceiver.schedule(getContext());
            call.resolve();
        } catch (Exception e) {
            call.reject(e.getMessage());
        }
    }

    @PluginMethod
    public void stopAlarm(PluginCall call) {
        int snooze = call.getInt("snooze", 0);
        if (snooze > 0 && ringing != null) NoorAlarmService.snooze(getContext(), ringing, snooze);
        getContext().stopService(new Intent(getContext(), NoorAlarmService.class));
        ringing = null;
        call.resolve();
    }

    @PluginMethod
    public void alarmStatus(PluginCall call) {
        AlarmManager alarms = (AlarmManager) getContext().getSystemService(Context.ALARM_SERVICE);
        PowerManager power = (PowerManager) getContext().getSystemService(Context.POWER_SERVICE);
        JSObject status = new JSObject();
        status.put("notifications", NotificationManagerCompat.from(getContext()).areNotificationsEnabled());
        status.put("exact", Build.VERSION.SDK_INT < 31 || alarms.canScheduleExactAlarms());
        status.put("battery", Build.VERSION.SDK_INT < 23 || power.isIgnoringBatteryOptimizations(getContext().getPackageName()));
        call.resolve(status);
    }

    @PluginMethod
    public void openAlarmSettings(PluginCall call) {
        String type = call.getString("type", "");
        String own = getContext().getPackageName();
        try {
            if (type.equals("notifications") && Build.VERSION.SDK_INT >= 33
                    && ActivityCompat.checkSelfPermission(getContext(), "android.permission.POST_NOTIFICATIONS") != PackageManager.PERMISSION_GRANTED
                    && ActivityCompat.shouldShowRequestPermissionRationale(getActivity(), "android.permission.POST_NOTIFICATIONS")) {
                askForNotifications();
            } else {
                Intent intent;
                if (type.equals("notifications") && Build.VERSION.SDK_INT >= 26) {
                    intent = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, own);
                } else if (type.equals("exact") && Build.VERSION.SDK_INT >= 31) {
                    intent = new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, Uri.parse("package:" + own));
                } else if (type.equals("battery") && Build.VERSION.SDK_INT >= 23) {
                    intent = new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS);
                } else {
                    intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + own));
                }
                getContext().startActivity(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            }
            call.resolve();
        } catch (Exception e) {
            call.reject(e.getMessage());
        }
    }

    private static JSONObject ringing;

    /** Tells an open page that an alarm started or stopped. */
    static void alarm(JSONObject entry, boolean on) {
        ringing = on ? entry : ringing;
        if (instance == null) return;
        JSObject data = new JSObject();
        data.put("on", on);
        data.put("title", entry.optString("title"));
        data.put("text", entry.optString("text"));
        instance.notifyListeners("alarm", data);
    }

    static void send(String action) {
        if (instance == null) return;
        JSObject data = new JSObject();
        data.put("action", action);
        instance.notifyListeners("action", data);
    }
}
