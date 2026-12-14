package online.wenwu.zongyang;

import android.app.job.JobParameters;
import android.app.job.JobService;
import android.content.SharedPreferences;
import android.webkit.CookieManager;

import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;

/**
 * 每 15 分钟醒一次，看看有没有新消息 / 新版本，有就发条通知。
 *
 * 登录态直接借 WebView 的 Cookie —— 会话 cookie 是 HttpOnly 的，网页脚本读不到，
 * 但 CookieManager 里有，原生这边取得到，所以不需要单独为通知做一套鉴权。
 *
 * 一切失败都静默：后台任务不该因为断网、服务器抽风之类的事情打扰用户，
 * 更不该崩掉（崩了系统会把后续排期也一并取消）。
 */
public class NotifyJobService extends JobService {

    @Override
    public boolean onStartJob(final JobParameters params) {
        new Thread(new Runnable() {
            @Override
            public void run() {
                try {
                    checkMessages();
                    checkUpdate();
                } catch (Throwable ignored) {
                    /* 后台任务不能崩 */
                }
                jobFinished(params, false);
            }
        }).start();
        return true;      // 活还在后台线程里干着
    }

    @Override
    public boolean onStopJob(JobParameters params) {
        return true;      // 被系统打断就等下一个周期，不用补跑
    }

    /* ── 新消息 ── */

    private void checkMessages() {
        String cookie = cookie();
        if (cookie == null) return;                       // 没登录过，不用查

        String body = httpGet(Notifier.SITE + "api/social/unread", cookie);
        if (body == null) return;                         // 断网或未登录（401）

        int total;
        String from;
        try {
            JSONObject json = new JSONObject(body);
            total = json.optInt("total", 0);
            from = json.optString("latestFrom", "");
        } catch (Exception e) {
            return;
        }

        SharedPreferences prefs = Notifier.prefs(this);
        int last = prefs.getInt(Notifier.KEY_LAST_UNREAD, 0);
        // 记住这次的数，读完消息后未读数会掉下来，下次再涨才算「新的」
        prefs.edit().putInt(Notifier.KEY_LAST_UNREAD, total).apply();

        if (total <= last) return;                        // 没有变多
        if (total <= 0) return;
        if (MainActivity.isForeground) return;            // 人就在应用里，网页那边自己会红点提示

        String title = from.isEmpty() ? "枞阳" : from;
        String text = total == 1 ? "发来 1 条新消息" : ("有 " + total + " 条新消息");
        Notifier.postMessages(this, title, text, total);   // total 同时用作桌面角标的数字
    }

    /* ── 新版本 ── */

    private void checkUpdate() {
        String body = httpGet(Notifier.SITE + "downloads/latest.json", null);
        if (body == null) return;

        String latest;
        String notes;
        try {
            JSONObject android = new JSONObject(body).optJSONObject("android");
            if (android == null) return;
            latest = android.optString("version", "");
            notes = android.optString("notes", "");
        } catch (Exception e) {
            return;
        }
        if (latest.isEmpty() || !Notifier.isNewer(latest, versionName())) return;

        SharedPreferences prefs = Notifier.prefs(this);
        // 同一个版本只提醒一次，否则每 15 分钟弹一下没人受得了
        if (latest.equals(prefs.getString(Notifier.KEY_NOTIFIED_VERSION, ""))) return;
        prefs.edit().putString(Notifier.KEY_NOTIFIED_VERSION, latest).apply();

        Notifier.postUpdate(this, "新版本 " + latest + " 可以更新了",
                notes.isEmpty() ? "点开去下载页更新" : notes);
    }

    /* ── 小工具 ── */

    private String cookie() {
        try {
            String value = CookieManager.getInstance().getCookie(Notifier.SITE);
            return value == null || value.isEmpty() ? null : value;
        } catch (Throwable e) {
            return null;      // 个别 ROM 上在服务里初始化 WebView 会抛，忍了
        }
    }

    private String versionName() {
        try {
            return getPackageManager().getPackageInfo(getPackageName(), 0).versionName;
        } catch (Exception e) {
            return "0";
        }
    }

    private String httpGet(String url, String cookie) {
        HttpURLConnection conn = null;
        BufferedReader reader = null;
        try {
            conn = (HttpURLConnection) new URL(url).openConnection();
            conn.setConnectTimeout(10000);
            conn.setReadTimeout(15000);
            conn.setRequestProperty("Accept", "application/json");
            conn.setRequestProperty("Cache-Control", "no-cache");
            conn.setRequestProperty("User-Agent", "ZongyangApp/" + versionName());
            if (cookie != null) conn.setRequestProperty("Cookie", cookie);

            if (conn.getResponseCode() != 200) return null;

            reader = new BufferedReader(new InputStreamReader(conn.getInputStream(), "UTF-8"));
            StringBuilder out = new StringBuilder();
            String line;
            while ((line = reader.readLine()) != null) out.append(line);
            return out.toString();
        } catch (Exception e) {
            return null;
        } finally {
            try { if (reader != null) reader.close(); } catch (Exception ignored) { }
            if (conn != null) conn.disconnect();
        }
    }
}
