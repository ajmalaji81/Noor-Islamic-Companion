package com.noor.islamiccompanion;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.media.MediaMetadata;
import android.media.session.MediaSession;
import android.media.session.PlaybackState;
import android.os.Build;
import android.os.IBinder;

/** Keeps the app alive while the Quran plays and shows the controls. */
public class NoorMediaService extends Service {
    static final String UPDATE = "noor.UPDATE";
    static final String STOP = "noor.STOP";
    private static final String CHANNEL = "quran-playback";
    private static final int ID = 7;

    private MediaSession session;

    @Override
    public void onCreate() {
        super.onCreate();
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel channel = new NotificationChannel(CHANNEL, say("Quran recitation", "குர்ஆன் ஓதுதல்"), NotificationManager.IMPORTANCE_LOW);
            getSystemService(NotificationManager.class).createNotificationChannel(channel);
        }
        session = new MediaSession(this, "Noor");
        session.setCallback(new MediaSession.Callback() {
            @Override public void onPlay() { NoorMediaPlugin.send("play"); }
            @Override public void onPause() { NoorMediaPlugin.send("pause"); }
            @Override public void onSkipToNext() { NoorMediaPlugin.send("next"); }
            @Override public void onSkipToPrevious() { NoorMediaPlugin.send("prev"); }
            @Override public void onStop() { NoorMediaPlugin.send("stop"); }
        });
        session.setActive(true);
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        String action = intent == null ? null : intent.getAction();
        if (UPDATE.equals(action)) {
            show(intent.getStringExtra("title"), intent.getStringExtra("subtitle"), intent.getBooleanExtra("playing", true));
        } else if (action == null || STOP.equals(action)) {
            stopForeground(true);
            stopSelf();
        } else {
            NoorMediaPlugin.send(action); // a button on the notification
        }
        return START_NOT_STICKY;
    }

    private void show(String title, String subtitle, boolean playing) {
        session.setMetadata(new MediaMetadata.Builder()
            .putString(MediaMetadata.METADATA_KEY_TITLE, title)
            .putString(MediaMetadata.METADATA_KEY_ARTIST, subtitle)
            .build());
        session.setPlaybackState(new PlaybackState.Builder()
            .setActions(PlaybackState.ACTION_PLAY | PlaybackState.ACTION_PAUSE | PlaybackState.ACTION_PLAY_PAUSE
                | PlaybackState.ACTION_SKIP_TO_NEXT | PlaybackState.ACTION_SKIP_TO_PREVIOUS | PlaybackState.ACTION_STOP)
            .setState(playing ? PlaybackState.STATE_PLAYING : PlaybackState.STATE_PAUSED,
                PlaybackState.PLAYBACK_POSITION_UNKNOWN, 1f)
            .build());

        // tapping the notification returns to the surah that is playing
        PendingIntent open = PendingIntent.getActivity(this, 0,
            new Intent(this, MainActivity.class).putExtra("openPlaying", true),
            PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);

        Notification.Builder builder = Build.VERSION.SDK_INT >= 26
            ? new Notification.Builder(this, CHANNEL)
            : new Notification.Builder(this);
        builder.setSmallIcon(android.R.drawable.ic_media_play)
            .setContentTitle(title)
            .setContentText(subtitle)
            .setContentIntent(open)
            .setOngoing(playing)
            .setShowWhen(false)
            .setVisibility(Notification.VISIBILITY_PUBLIC)
            .addAction(button(android.R.drawable.ic_media_previous, say("Previous surah", "முந்தைய சூரா"), "prev", 1))
            .addAction(playing
                ? button(android.R.drawable.ic_media_pause, "Pause", "pause", 2)
                : button(android.R.drawable.ic_media_play, "Play", "play", 3))
            .addAction(button(android.R.drawable.ic_media_next, say("Next surah", "அடுத்த சூரா"), "next", 4))
            .addAction(button(android.R.drawable.ic_menu_close_clear_cancel, "Stop", "stop", 5))
            .setStyle(new Notification.MediaStyle()
                .setMediaSession(session.getSessionToken())
                .setShowActionsInCompactView(0, 1, 2));

        if (Build.VERSION.SDK_INT >= 29) {
            startForeground(ID, builder.build(), ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
        } else {
            startForeground(ID, builder.build());
        }
    }

    private Notification.Action button(int icon, String label, String action, int code) {
        PendingIntent intent = PendingIntent.getService(this, code,
            new Intent(this, NoorMediaService.class).setAction(action),
            PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        return new Notification.Action.Builder(icon, label, intent).build();
    }

    @Override
    public void onTaskRemoved(Intent rootIntent) {
        stopForeground(true);
        stopSelf();
    }

    @Override
    public void onDestroy() {
        session.release();
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    private String say(String english, String tamil) {
        return NoorWidget.say(NoorWidget.data(this), english, tamil);
    }
}
