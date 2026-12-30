package io.github.udaythakur7469.vittaro;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.widget.RemoteViews;

/** The home-screen widget. It shows only what the app last handed over. By default that is hidden dots, never an amount. */
public class SafeWidget extends AppWidgetProvider {
    static final String K_TITLE = "w_title", K_AMOUNT = "w_amount", K_SUB = "w_sub";

    @Override
    public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
        for (int id : ids) m.updateAppWidget(id, views(c));
    }

    static RemoteViews views(Context c) {
        SharedPreferences sp = c.getSharedPreferences(SmsReceiver.PREFS, Context.MODE_PRIVATE);
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_safe);
        v.setTextViewText(R.id.w_title, sp.getString(K_TITLE, "Safe to spend today"));
        v.setTextViewText(R.id.w_amount, sp.getString(K_AMOUNT, "Rs ••••"));
        v.setTextViewText(R.id.w_sub, sp.getString(K_SUB, "Tap to open after unlock"));
        Intent open = new Intent(c, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        v.setOnClickPendingIntent(R.id.w_root, PendingIntent.getActivity(c, 2, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
        v.setOnClickPendingIntent(R.id.w_add_exp, quick(c, "add_expense", 3));
        v.setOnClickPendingIntent(R.id.w_add_inc, quick(c, "add_income", 4));
        return v;
    }

    /** A button that opens Vittaro. The app still asks for your PIN first, then goes to the Add screen. Nothing is added from the widget itself. */
    private static PendingIntent quick(Context c, String what, int code) {
        Intent i = new Intent(c, MainActivity.class).setAction("io.github.udaythakur7469.vittaro.QUICK." + what)
                .putExtra(MainActivity.EXTRA_ACTION, what).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return PendingIntent.getActivity(c, code, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    static void push(Context c, String title, String amount, String sub) {
        c.getSharedPreferences(SmsReceiver.PREFS, Context.MODE_PRIVATE).edit()
                .putString(K_TITLE, title).putString(K_AMOUNT, amount).putString(K_SUB, sub).apply();
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        int[] ids = m.getAppWidgetIds(new ComponentName(c, SafeWidget.class));
        for (int id : ids) m.updateAppWidget(id, views(c));
    }
}
