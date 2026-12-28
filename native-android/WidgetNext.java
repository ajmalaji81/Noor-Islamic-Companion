package com.noor.islamiccompanion;

import android.content.Context;
import android.widget.RemoteViews;
import org.json.JSONObject;
import android.os.Build;
import android.os.SystemClock;
import android.view.View;

public class WidgetNext extends NoorWidget {
    @Override
    protected RemoteViews draw(Context context, JSONObject data) {
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_next);
        JSONObject next = nextPrayer(data);
        views.setTextViewText(R.id.title, next == null ? say(data, "Noor", "நூர்") : say(data, "Next prayer • ", "அடுத்த தொழுகை • ") + data.optString("place"));
        views.setTextViewText(R.id.name, next == null ? say(data, "Open the app to update", "புதுப்பிக்க செயலியைத் திறக்கவும்") : next.optString("name"));
        views.setTextViewText(R.id.time, next == null ? "" : next.optString("time"));
        if (next != null && Build.VERSION.SDK_INT >= 24) {
            long base = SystemClock.elapsedRealtime() + next.optLong("at") - System.currentTimeMillis();
            views.setChronometer(R.id.countdown, base, say(data, "in %s", "இன்னும் %s"), true);
            views.setChronometerCountDown(R.id.countdown, true);
            views.setViewVisibility(R.id.countdown, View.VISIBLE);
        } else {
            views.setViewVisibility(R.id.countdown, View.GONE);
        }
        views.setOnClickPendingIntent(R.id.root, open(context, "prayers", 11));
        return views;
    }
}
