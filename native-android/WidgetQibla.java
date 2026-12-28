package com.noor.islamiccompanion;

import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.widget.RemoteViews;
import org.json.JSONObject;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.RectF;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Path;

public class WidgetQibla extends NoorWidget {
    /** A dial with an arrow to the Kaaba; north is at the top unless the phone is being followed. */
    static Bitmap dial(Context context, float bearing, float north, boolean facing) {
        int size = 220;
        float mid = size / 2f;
        Bitmap bitmap = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888);
        Canvas canvas = new Canvas(bitmap);
        Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
        paint.setStyle(Paint.Style.STROKE);
        paint.setStrokeWidth(6);
        paint.setColor(0x66FFFFFF);
        canvas.drawCircle(mid, mid, mid - 6, paint);
        paint.setStyle(Paint.Style.FILL);
        paint.setColor(0xFFFFFFFF);
        paint.setTextSize(30);
        paint.setTextAlign(Paint.Align.CENTER);
        canvas.save();
        canvas.rotate(north, mid, mid);
        canvas.drawText("N", mid, 40, paint);
        canvas.restore();
        canvas.save();
        canvas.rotate(bearing, mid, mid);
        Path arrow = new Path();
        arrow.moveTo(mid, 66);
        arrow.lineTo(mid + 22, mid + 20);
        arrow.lineTo(mid, mid);
        arrow.lineTo(mid - 22, mid + 20);
        arrow.close();
        paint.setColor(facing ? 0xFF4ADE80 : 0xFFFFD36B);
        canvas.drawPath(arrow, paint);
        canvas.restore();
        // the Kaaba sits where the arrow points, always upright
        double angle = Math.toRadians(bearing);
        float x = mid + (float) (Math.sin(angle) * 68);
        float y = mid - (float) (Math.cos(angle) * 68);
        Bitmap kaaba = BitmapFactory.decodeResource(context.getResources(), R.drawable.widget_kaaba);
        canvas.drawBitmap(kaaba, null, new RectF(x - 36, y - 36, x + 36, y + 36), new Paint(Paint.FILTER_BITMAP_FLAG));
        return bitmap;
    }

    @Override
    protected RemoteViews draw(Context context, JSONObject data) {
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_qibla);
        JSONObject q = data.optJSONObject("qibla");
        if (q != null) {
            views.setImageViewBitmap(R.id.dial, dial(context, (float) q.optDouble("bearing"), 0, false));
            views.setTextViewText(R.id.bearing, say(data, "Tap for live compass", "நேரடித் திசைகாட்டிக்குத் தட்டவும்"));
        } else {
            views.setTextViewText(R.id.bearing, say(data, "Open Noor to update", "புதுப்பிக்க நூரைத் திறக்கவும்"));
        }
        Intent live = new Intent(context, WidgetCompassService.class);
        int flags = PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT;
        views.setOnClickPendingIntent(R.id.root, Build.VERSION.SDK_INT >= 26
            ? PendingIntent.getForegroundService(context, 3, live, flags)
            : PendingIntent.getService(context, 3, live, flags));
        views.setTextViewText(R.id.openApp, say(data, "Open ›", "திற ›"));
        views.setOnClickPendingIntent(R.id.openApp, open(context, "qibla", 15));
        return views;
    }
}
