package com.noor.islamiccompanion;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.Service;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.hardware.GeomagneticField;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.media.AudioAttributes;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.SystemClock;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.widget.RemoteViews;
import org.json.JSONObject;

/** Turns the Qibla widget's arrow with the phone for half a minute after it is tapped. */
public class WidgetCompassService extends Service implements SensorEventListener {
    private static final long RUN_MS = 30000;
    private static final long FRAME_MS = 150; // widgets cannot redraw much faster than this
    private static final String CHANNEL = "qibla-compass";

    private final Handler handler = new Handler(Looper.getMainLooper());
    private final Runnable end = this::finish;
    private SensorManager sensors;
    private float bearing;
    private float declination;
    private float heading = Float.NaN;
    private long drawnAt;
    private boolean facing;
    private boolean tamilText;

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        tamilText = "ta".equals(NoorWidget.data(this).optString("lang"));
        startInForeground();
        JSONObject q = NoorWidget.data(this).optJSONObject("qibla");
        sensors = (SensorManager) getSystemService(SENSOR_SERVICE);
        Sensor rotation = sensors.getDefaultSensor(Sensor.TYPE_ROTATION_VECTOR);
        if (q == null || rotation == null) {
            draw(null, rotation == null ? say("This phone has no compass", "இந்தக் கைப்பேசியில் திசைகாட்டி இல்லை") : say("Open Noor to update", "புதுப்பிக்க நூரைத் திறக்கவும்"), false);
            stopSelf();
            return START_NOT_STICKY;
        }
        bearing = (float) q.optDouble("bearing");
        // the sensor points to magnetic north; the Qibla angle is measured from true north
        declination = new GeomagneticField((float) q.optDouble("lat"), (float) q.optDouble("lng"), 0, System.currentTimeMillis()).getDeclination();
        sensors.unregisterListener(this);
        sensors.registerListener(this, rotation, SensorManager.SENSOR_DELAY_UI);
        handler.removeCallbacks(end);
        handler.postDelayed(end, RUN_MS);
        return START_NOT_STICKY;
    }

    private void startInForeground() {
        Notification.Builder builder;
        if (Build.VERSION.SDK_INT >= 26) {
            getSystemService(NotificationManager.class).createNotificationChannel(
                new NotificationChannel(CHANNEL, say("Qibla widget compass", "கிப்லா விட்ஜெட் திசைகாட்டி"), NotificationManager.IMPORTANCE_LOW));
            builder = new Notification.Builder(this, CHANNEL);
        } else {
            builder = new Notification.Builder(this);
        }
        Notification note = builder.setSmallIcon(android.R.drawable.ic_menu_compass).setContentTitle(say("Qibla compass is on", "கிப்லா திசைகாட்டி இயங்குகிறது")).build();
        if (Build.VERSION.SDK_INT >= 34) startForeground(8, note, ServiceInfo.FOREGROUND_SERVICE_TYPE_SHORT_SERVICE);
        else startForeground(8, note);
    }

    @Override
    public void onSensorChanged(SensorEvent event) {
        float[] matrix = new float[9];
        float[] angles = new float[3];
        SensorManager.getRotationMatrixFromVector(matrix, event.values);
        SensorManager.getOrientation(matrix, angles);
        float now = (float) Math.toDegrees(angles[0]) + declination;
        // smoothed the short way round the circle
        heading = Float.isNaN(heading) ? now : heading + (((now - heading) % 360 + 540) % 360 - 180) * 0.25f;
        if (SystemClock.elapsedRealtime() - drawnAt < FRAME_MS) return;
        drawnAt = SystemClock.elapsedRealtime();
        float turn = ((bearing - heading) % 360 + 540) % 360 - 180; // degrees to turn; 0 = facing the Kaaba
        boolean onTarget = Math.abs(turn) <= 5;
        if (onTarget && !facing) buzz();
        facing = onTarget;
        String text = onTarget ? say("✓ Facing the Qibla", "✓ கிப்லாவை நோக்கியுள்ளீர்கள்")
            : say("Turn ", "திரும்புக ") + Math.abs(Math.round(turn)) + "° " + (turn > 0 ? say("right", "வலம்") : say("left", "இடம்"));
        draw(WidgetQibla.dial(this, turn, -heading, onTarget), text, true);
    }

    private String say(String english, String tamil) {
        return tamilText ? tamil : english;
    }

    private void draw(android.graphics.Bitmap dial, String text, boolean live) {
        AppWidgetManager manager = AppWidgetManager.getInstance(this);
        draw(manager, WidgetQibla.class, R.layout.widget_qibla, dial, text, live);
        draw(manager, WidgetMini.class, R.layout.widget_mini, dial, null, live);
    }

    private void draw(AppWidgetManager manager, Class<?> type, int layout, android.graphics.Bitmap dial, String text, boolean live) {
        for (int id : manager.getAppWidgetIds(new ComponentName(this, type))) {
            RemoteViews views = new RemoteViews(getPackageName(), layout);
            if (dial != null) views.setImageViewBitmap(R.id.dial, dial);
            if (text != null) views.setTextViewText(R.id.bearing, text);
            // only the changed parts are sent, so tap actions and the colour stay
            if (live) {
                manager.partiallyUpdateAppWidget(id, views);
            } else {
                NoorWidget.background(views, NoorWidget.colourOf(this, NoorWidget.data(this), type == WidgetMini.class ? "mini" : "qibla", id));
                manager.updateAppWidget(id, views);
            }
        }
    }

    private void buzz() {
        Vibrator vibrator = (Vibrator) getSystemService(VIBRATOR_SERVICE);
        if (vibrator == null || !vibrator.hasVibrator()) return;
        // without a usage, Android drops vibrations asked for while the app is not on screen
        AudioAttributes usage = new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).build();
        if (Build.VERSION.SDK_INT >= 26) vibrator.vibrate(VibrationEffect.createOneShot(150, VibrationEffect.DEFAULT_AMPLITUDE), usage);
        else vibrator.vibrate(150, usage);
    }

    private void finish() {
        if (sensors != null) sensors.unregisterListener(this);
        NoorWidget.refreshAll(this); // back to the still picture
        stopForeground(true);
        stopSelf();
    }

    // Android 14 ends short services that run too long
    public void onTimeout(int startId) {
        finish();
    }

    @Override
    public void onDestroy() {
        handler.removeCallbacks(end);
        if (sensors != null) sensors.unregisterListener(this);
    }

    @Override
    public void onAccuracyChanged(Sensor sensor, int accuracy) { }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
