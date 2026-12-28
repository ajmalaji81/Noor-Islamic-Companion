package com.noor.islamiccompanion;

import android.content.Context;
import android.widget.RemoteViews;
import org.json.JSONObject;

public class WidgetQuote extends NoorWidget {
    @Override
    protected RemoteViews draw(Context context, JSONObject data) {
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_quote);
        JSONObject info = day(data, today());
        views.setTextViewText(R.id.arabic, info == null ? "" : info.optString("arabic"));
        views.setTextViewText(R.id.text, info == null ? say(data, "Open Noor to update", "புதுப்பிக்க நூரைத் திறக்கவும்") : info.optString("text"));
        views.setTextViewText(R.id.source, info == null ? "" : info.optString("source"));
        views.setOnClickPendingIntent(R.id.root, open(context, "quotes", 13));
        return views;
    }
}
