package com.noor.islamiccompanion;

import android.app.Activity;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProviderInfo;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.drawable.GradientDrawable;
import android.os.Bundle;
import android.view.Gravity;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import java.util.Locale;

/** Opened by the phone when a widget is added or reconfigured: pick its colour from pictures. */
public class WidgetConfigActivity extends Activity {
    private static final String[] COLOURS = { "green", "translucent", "dark" };

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        setResult(RESULT_CANCELED); // leaving without a choice adds nothing
        final int id = getIntent().getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, AppWidgetManager.INVALID_APPWIDGET_ID);
        AppWidgetProviderInfo info = AppWidgetManager.getInstance(this).getAppWidgetInfo(id);
        if (info == null) {
            finish();
            return;
        }
        String className = info.provider.getClassName();
        final String name = className.substring(className.lastIndexOf('.') + 7).toLowerCase(Locale.US);
        boolean tamil = "ta".equals(NoorWidget.data(this).optString("lang"));
        String[] labels = tamil
            ? new String[] { "பச்சை", "ஒளி ஊடுருவும் பச்சை", "ஒளி ஊடுருவும் கருப்பு" }
            : new String[] { "Green", "Translucent green", "Transparent black" };
        setTitle(tamil ? "விட்ஜெட் நிறம்" : "Widget colour");

        int picture = getResources().getIdentifier("widget_bare_" + name, "drawable", getPackageName());
        LinearLayout list = new LinearLayout(this);
        list.setOrientation(LinearLayout.VERTICAL);
        list.setPadding(dp(20), dp(8), dp(20), dp(16));
        for (int i = 0; i < COLOURS.length; i++) {
            final String colour = COLOURS[i];
            // a stand-in wallpaper shows what is see-through
            FrameLayout wall = new FrameLayout(this);
            GradientDrawable paper = new GradientDrawable(GradientDrawable.Orientation.TL_BR,
                new int[] { 0xFFF7B267, 0xFF8ECAE6, 0xFFB388EB });
            paper.setCornerRadius(dp(16));
            wall.setBackground(paper);
            wall.setPadding(dp(10), dp(10), dp(10), dp(10));
            ImageView shot = new ImageView(this);
            shot.setBackgroundResource(colour.equals("dark") ? R.drawable.widget_bg_dark
                : colour.equals("translucent") ? R.drawable.widget_bg_translucent : R.drawable.widget_bg);
            shot.setImageResource(picture);
            shot.setAdjustViewBounds(true);
            shot.setMaxHeight(dp(130));
            shot.setMaxWidth(dp(240));
            wall.addView(shot, new FrameLayout.LayoutParams(-2, -2, Gravity.CENTER));
            TextView label = new TextView(this);
            label.setText(labels[i]);
            label.setGravity(Gravity.CENTER);
            label.setPadding(0, dp(4), 0, dp(14));
            LinearLayout choice = new LinearLayout(this);
            choice.setOrientation(LinearLayout.VERTICAL);
            choice.addView(wall);
            choice.addView(label);
            choice.setClickable(true);
            choice.setOnClickListener(view -> {
                NoorWidget.prefs(this).edit().putString("bg_" + id, colour).apply();
                NoorWidget.refreshAll(this);
                setResult(RESULT_OK, new Intent().putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, id));
                finish();
            });
            list.addView(choice);
        }
        ScrollView scroll = new ScrollView(this);
        scroll.addView(list);
        setContentView(scroll);
    }

    private int dp(int value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }
}
