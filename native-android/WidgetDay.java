package com.noor.islamiccompanion;

import android.content.Context;
import android.widget.RemoteViews;
import org.json.JSONObject;
import org.json.JSONArray;

public class WidgetDay extends NoorWidget {
    private static final int[] NAMES = { R.id.n0, R.id.n1, R.id.n2, R.id.n3, R.id.n4 };
    private static final int[] TIMES = { R.id.t0, R.id.t1, R.id.t2, R.id.t3, R.id.t4 };

    @Override
    protected RemoteViews draw(Context context, JSONObject data) {
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_day);
        JSONObject next = nextPrayer(data);
        // after Isha the list moves on to tomorrow
        String key = next == null ? today() : next.optString("day");
        JSONObject info = day(data, key);
        views.setTextViewText(R.id.title, next == null ? say(data, "Open Noor to update", "புதுப்பிக்க நூரைத் திறக்கவும்") : info == null ? data.optString("place") : info.optString("hijri"));
        JSONArray prayers = data.optJSONArray("prayers");
        int row = 0;
        for (int i = 0; prayers != null && i < prayers.length() && row < 5; i++) {
            JSONObject p = prayers.optJSONObject(i);
            if (p == null || !p.optString("day").equals(key)) continue;
            boolean isNext = next != null && p.optLong("at") == next.optLong("at");
            int colour = isNext ? 0xFFFFD36B : 0xFFFFFFFF;
            views.setTextViewText(NAMES[row], (isNext ? "▶ " : "") + p.optString("name"));
            views.setTextViewText(TIMES[row], p.optString("time"));
            views.setTextColor(NAMES[row], colour);
            views.setTextColor(TIMES[row], colour);
            row++;
        }
        views.setOnClickPendingIntent(R.id.root, open(context, "prayers", 12));
        return views;
    }
}
