package com.noor.islamiccompanion;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import androidx.core.content.ContextCompat;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.content.res.AssetFileDescriptor;
import android.media.AudioAttributes;
import android.media.MediaPlayer;
import android.media.RingtoneManager;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import org.json.JSONObject;

/** Plays the adhan with Stop and Snooze buttons. */
public class NoorAlarmService extends Service {
    static final String PLAY = "noor.alarm.PLAY";
    static final String STOP = "noor.alarm.STOP";
    static final String SNOOZE = "noor.alarm.SNOOZE";
    private static final String CHANNEL = "prayer-alarm";
    private static final int RINGING = 20;
    private static final int AFTER = 21;

    private final Handler handler = new Handler(Looper.getMainLooper());
    private final Runnable timeUp = () -> end(true);
    private MediaPlayer player;
    private JSONObject entry = new JSONObject();

    private static String say(Context context, String english, String tamil) {
        return NoorWidget.say(NoorWidget.data(context), english, tamil);
    }

    private static Notification.Builder builder(Context context, String channel, JSONObject entry) {
        Notification.Builder builder;
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel c = new NotificationChannel(channel, channel.equals(CHANNEL) ? say(context, "Prayer alarm", "தொழுகை அலாரம்") : say(context, "Prayer reminder", "தொழுகை நினைவூட்டல்"),
                NotificationManager.IMPORTANCE_HIGH);
            if (channel.equals(CHANNEL)) c.setSound(null, null); // the adhan is the sound
            ContextCompat.getSystemService(context, NotificationManager.class).createNotificationChannel(c);
            builder = new Notification.Builder(context, channel);
        } else {
            builder = new Notification.Builder(context).setPriority(Notification.PRIORITY_HIGH);
        }
        PendingIntent open = PendingIntent.getActivity(context, 42, new Intent(context, MainActivity.class).putExtra("open", "prayers"),
            PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        return builder.setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
            .setContentTitle(entry.optString("title", say(context, "Prayer time", "தொழுகை நேரம்")))
            .setContentText(entry.optString("text"))
            .setContentIntent(open)
            .setCategory(Notification.CATEGORY_ALARM)
            .setVisibility(Notification.VISIBILITY_PUBLIC);
    }

    /** When Android refuses the service: at least a notification with the phone's alarm sound. */
    static void notifyOnly(Context context, String json) {
        try {
            Notification.Builder b = builder(context, "prayer-reminder", new JSONObject(json)).setAutoCancel(true);
            if (Build.VERSION.SDK_INT < 26) b.setSound(RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM));
            ContextCompat.getSystemService(context, NotificationManager.class).notify(AFTER, b.build());
        } catch (Exception e) {
            // nothing more can be done
        }
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        String action = intent == null ? null : intent.getAction();
        if (PLAY.equals(action)) {
            try {
                entry = new JSONObject(intent.getStringExtra("entry"));
            } catch (Exception e) {
                entry = new JSONObject();
            }
            ring();
        } else if (SNOOZE.equals(action)) {
            snooze(this, entry, 5);
            end(false);
        } else {
            end(false);
        }
        return START_NOT_STICKY;
    }

    static void snooze(Context context, JSONObject entry, int minutes) {
        try {
            JSONObject again = new JSONObject(entry.toString()).put("at", System.currentTimeMillis() + minutes * 60000L);
            NoorAlarmReceiver.prefs(context).edit().putString("extra", again.toString()).apply();
            NoorAlarmReceiver.schedule(context);
        } catch (Exception e) {
            // no snooze
        }
    }

    private void ring() {
        Notification note = builder(this, CHANNEL, entry)
            .setOngoing(true)
            .addAction(button(say(this, "Stop", "நிறுத்து"), STOP, 1))
            .addAction(button(say(this, "Snooze 5 min", "5 நிமிடம் தள்ளிவை"), SNOOZE, 2))
            .build();
        if (Build.VERSION.SDK_INT >= 29) startForeground(RINGING, note, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
        else startForeground(RINGING, note);
        NoorMediaPlugin.alarm(entry, true);

        String sound = entry.optString("sound", "azaan-short");
        boolean shortAdhan = sound.equals("azaan-short") || sound.equals("adhan-short");
        String file = shortAdhan ? "adhan/a1.mp3"
            : sound.equals("azaan-long") || sound.equals("adhan-long") ? "adhan/a4.mp3"
            : sound.equals("soft-bell") ? "alarm/bell.wav"
            : sound.equals("gentle-pulse") ? "alarm/pulse.wav"
            : "alarm/chime.wav";
        release();
        try (AssetFileDescriptor asset = getAssets().openFd("public/audio/" + file)) {
            player = new MediaPlayer();
            player.setWakeMode(this, PowerManager.PARTIAL_WAKE_LOCK);
            player.setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM)
                .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC).build());
            player.setDataSource(asset.getFileDescriptor(), asset.getStartOffset(), asset.getLength());
            player.setOnCompletionListener(p -> end(true));
            player.prepare();
            player.start();
        } catch (Exception e) {
            notifyOnly(this, entry.toString());
            end(false);
            return;
        }
        handler.removeCallbacks(timeUp);
        handler.postDelayed(timeUp, shortAdhan ? 15500 : 5 * 60000);
    }

    private Notification.Action button(String label, String action, int code) {
        PendingIntent intent = PendingIntent.getService(this, code, new Intent(this, NoorAlarmService.class).setAction(action),
            PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        return new Notification.Action.Builder(android.R.drawable.ic_lock_idle_alarm, label, intent).build();
    }

    /** leaveNote keeps a quiet, swipeable record of the prayer after the sound has finished. */
    private void end(boolean leaveNote) {
        handler.removeCallbacks(timeUp);
        release();
        stopForeground(true);
        if (leaveNote) {
            ContextCompat.getSystemService(this, NotificationManager.class).notify(AFTER,
                builder(this, CHANNEL, entry).setAutoCancel(true).setOnlyAlertOnce(true).build());
        }
        NoorMediaPlugin.alarm(entry, false);
        stopSelf();
    }

    private void release() {
        if (player != null) {
            player.release();
            player = null;
        }
    }

    @Override
    public void onDestroy() {
        handler.removeCallbacks(timeUp);
        release();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
