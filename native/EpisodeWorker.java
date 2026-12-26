package com.wayanime.app;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.os.Build;
import android.util.Log;

import androidx.annotation.NonNull;
import androidx.core.app.NotificationCompat;
import androidx.work.Worker;
import androidx.work.WorkerParameters;

import org.json.JSONArray;
import org.json.JSONObject;
import org.jsoup.Jsoup;
import org.jsoup.nodes.Document;
import org.jsoup.nodes.Element;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLDecoder;
import java.util.HashSet;
import java.util.Set;

/** يفحص المسلسلات التركية المتابَعة (قائمتي + متابعة المشاهدة) حتى والتطبيق مغلق، ولا ينبه إلا لحلقة فيها رابط مشاهدة. */
public class EpisodeWorker extends Worker {

    private static final String TAG = "WA-EpisodeWorker";
    private static final String CHANNEL_ID = "wa_episodes";
    static final String PREFS = "wa_notify";
    private static final int MAX_NOTIFS = 5;  // أقصى عدد إشعارات فـ المرة
    private static final String UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";

    public EpisodeWorker(@NonNull Context context, @NonNull WorkerParameters params) {
        super(context, params);
    }

    @NonNull
    @Override
    public Result doWork() {
        try {
            SharedPreferences p = getApplicationContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
            JSONArray series = new JSONArray(p.getString("series", "[]"));
            JSONArray bases = new JSONArray(p.getString("bases", "[]"));
            Set<String> followed = new HashSet<>();
            int sent = 0, ok = 0;

            for (int i = 0; i < series.length() && !isStopped(); i++) {
                try {
                    JSONObject a = series.getJSONObject(i);
                    String id = a.getString("id");
                    String key = "tr_" + id;
                    followed.add(key);
                    Document doc = page(bases, URLDecoder.decode(id.substring(3).replace("+", "%2B"), "UTF-8"));
                    // المتابَع قد يكون صفحة حلقة: ننتقل لصفحة المسلسل
                    Element parent = doc.selectFirst("div.info h1 a[href*=/yeni-show/]");
                    if (parent != null && !doc.location().contains("/yeni-show/")) doc = fetch(parent.absUrl("href"));
                    ok++;

                    int count = 0, max = 0;
                    String link = "", last = "";
                    for (Element el : doc.select("article.postEp")) {
                        Element an = el.selectFirst("a[href]");
                        if (an == null) continue;
                        count++;
                        Element n = el.selectFirst("div.episodeNum span:last-child");
                        int num = n == null ? 0 : leadingInt(n.text());
                        if (link.isEmpty()) link = an.absUrl("href");   // الأحدث هو الأول فـ الصفحة
                        if (num > max) { max = num; last = an.absUrl("href"); }
                    }
                    if (max == 0) { max = count; last = link; }
                    if (max == 0) continue;

                    int old = p.getInt(key, -1);
                    if (old >= 0 && max > old) {
                        if (sent >= MAX_NOTIFS) continue;                                   // يبقى للفحص القادم
                        if (fetch(last).selectFirst("a.fullscreen-clickable[href]") == null) continue; // ما زال بلا رابط
                        show(getApplicationContext(), id, a.optString("name"), "الحلقة " + max + " متوفرة الآن",
                                a.optString("poster"), String.valueOf(max));
                        sent++;
                    }
                    // أول مرة: نسجل فقط بلا إشعار
                    p.edit().putInt(key, Math.max(max, old)).apply();
                } catch (Exception e) {
                    Log.w(TAG, "skip series", e);
                }
            }
            // ننسى المسلسلات التي لم تعد متابَعة، باش ما تجيش إشعارات قديمة إذا رجعات
            for (String k : new HashSet<>(p.getAll().keySet())) {
                if (k.startsWith("tr_") && !followed.contains(k) && !isStopped()) p.edit().remove(k).apply();
            }
            return ok == 0 && series.length() > 0 ? Result.retry() : Result.success();
        } catch (Exception e) {
            Log.e(TAG, "check failed", e);
            return Result.retry();
        }
    }

    /** يجرب الدومينات بالترتيب (نفس قائمة التطبيق). */
    private static Document page(JSONArray bases, String path) throws Exception {
        Exception last = new Exception("no domain");
        for (int i = 0; i < bases.length(); i++) {
            try { return fetch(bases.getString(i) + path); } catch (Exception e) { last = e; }
        }
        throw last;
    }

    private static Document fetch(String url) throws Exception {
        return Jsoup.connect(url).userAgent(UA).header("Accept-Language", "ar,en;q=0.8").timeout(15000).get();
    }

    private static int leadingInt(String s) {
        int i = 0;
        s = s.trim();
        while (i < s.length() && i < 6 && Character.isDigit(s.charAt(i))) i++;
        return i == 0 ? 0 : Integer.parseInt(s.substring(0, i));
    }

    static void show(Context ctx, String id, String title, String body, String image, String ep) {
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT >= 26) {
            nm.createNotificationChannel(new NotificationChannel(
                    CHANNEL_ID, "حلقات جديدة", NotificationManager.IMPORTANCE_DEFAULT));
        }
        Intent intent = ctx.getPackageManager().getLaunchIntentForPackage(ctx.getPackageName());
        intent.addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP);
        intent.putExtra("wa_id", id);
        intent.putExtra("wa_ep", ep);
        intent.putExtra("wa_name", title);
        intent.putExtra("wa_poster", image);
        PendingIntent pi = PendingIntent.getActivity(ctx, id.hashCode(), intent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        NotificationCompat.Builder b = new NotificationCompat.Builder(ctx, CHANNEL_ID)
                .setSmallIcon(android.R.drawable.ic_media_play)
                .setContentTitle(title)
                .setContentText(body)
                .setContentIntent(pi)
                .setAutoCancel(true);
        if (image != null && image.startsWith("http")) {
            try (InputStream in = new URL(image).openStream()) {
                Bitmap bmp = BitmapFactory.decodeStream(in);
                if (bmp != null) b.setLargeIcon(bmp);
            } catch (Exception ignored) { }
        }
        nm.notify(id.hashCode(), b.build());
    }
}
