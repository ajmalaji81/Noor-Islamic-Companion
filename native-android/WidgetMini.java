package com.noor.islamiccompanion;

import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.widget.RemoteViews;
import org.json.JSONObject;

/** One-cell Qibla compass: only the dial. Tapping it follows the phone for half a minute. */
public class WidgetMini extends NoorWidget {
    @Override
    protected RemoteViews draw(Context context, JSONObject data) {
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_mini);
        JSONObject q = data.optJSONObject("qibla");
        if (q != null) views.setImageViewBitmap(R.id.dial, WidgetQibla.dial(context, (float) q.optDouble("bearing"), 0, false));
        Intent live = new Intent(context, WidgetCompassService.class);
        int flags = PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT;
        views.setOnClickPendingIntent(R.id.root, q == null ? open(context, "qibla", 16) : Build.VERSION.SDK_INT >= 26
            ? PendingIntent.getForegroundService(context, 3, live, flags)
            : PendingIntent.getService(context, 3, live, flags));
        return views;
    }
}
