package online.wenwu.zongyang;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.job.JobInfo;
import android.app.job.JobScheduler;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;

/**
 * 通知这一摊的公共部分：渠道、发通知、以及后台检查任务的排期。
 *
 * 为什么不用 FCM：国内多数 ROM 没有 Google 服务框架，推送根本到不了；
 * 厂商推送（小米/华为/OPPO…）要各家分别申请、各集成一套 SDK，
 * 会把现在「零第三方依赖、四步手工出包」的做法彻底打破。
 * 所以走系统自带的 JobScheduler 定时查一次 —— 不需要任何依赖，
 * 代价是应用关着时最长有一个周期的延迟。
 */
public final class Notifier {

    static final String SITE = "https://wenwu.online/";

    static final String PREFS = "zy-notify";
    static final String KEY_LAST_UNREAD = "last-unread";        // 上次通知时的未读数，用来只在「变多」时提醒
    static final String KEY_NOTIFIED_VERSION = "notified-version";
    static final String KEY_ASKED_NOTIFY_PERM = "asked-notify-perm";

    private static final String CH_MESSAGE = "zy-messages";
    private static final String CH_UPDATE = "zy-updates";

    static final int ID_MESSAGE = 1001;
    static final int ID_UPDATE = 1002;

    private static final int JOB_ID = 7001;
    /* 安卓允许的周期性任务最短就是 15 分钟，写更小也会被系统拉回这个值 */
    private static final long PERIOD_MS = 15 * 60 * 1000L;

    /** 通知点开后要跳到站内哪个页面 */
    static final String EXTRA_OPEN_PATH = "zy-open-path";

    private Notifier() { }

    static SharedPreferences prefs(Context ctx) {
        return ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    /**
     * 排期后台检查。
     *
     * 已经排过就不再排 —— 重复 schedule 同一个 id 会把周期计时器清零，
     * 用户每开一次应用就清一次的话，后台那次检查永远等不到。
     */
    static void scheduleIfNeeded(Context ctx) {
        JobScheduler js = (JobScheduler) ctx.getSystemService(Context.JOB_SCHEDULER_SERVICE);
        if (js == null) return;
        if (isScheduled(js)) return;

        JobInfo.Builder job = new JobInfo.Builder(JOB_ID, new ComponentName(ctx, NotifyJobService.class))
                .setPeriodic(PERIOD_MS)
                .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
                .setPersisted(true);       // 重启后自己回来（要 RECEIVE_BOOT_COMPLETED 权限）
        try {
            js.schedule(job.build());
        } catch (Exception ignored) {
            /* 个别 ROM 会限制任务数量，排不上就算了，不能因此崩掉 */
        }
    }

    private static boolean isScheduled(JobScheduler js) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                return js.getPendingJob(JOB_ID) != null;
            }
            for (JobInfo info : js.getAllPendingJobs()) {
                if (info.getId() == JOB_ID) return true;
            }
        } catch (Exception ignored) { /* 查不到就当没排过，顶多多排一次 */ }
        return false;
    }

    private static void ensureChannels(Context ctx, NotificationManager nm) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;

        NotificationChannel messages = new NotificationChannel(
                CH_MESSAGE, "新消息", NotificationManager.IMPORTANCE_DEFAULT);
        messages.setDescription("聊天里有人找你，或者收到好友申请");
        // 桌面图标角标。默认本来就是 true，写出来是为了别被以后改渠道的人顺手关掉
        messages.setShowBadge(true);

        NotificationChannel updates = new NotificationChannel(
                CH_UPDATE, "版本更新", NotificationManager.IMPORTANCE_LOW);
        updates.setDescription("有新版本可以更新时提醒一次");
        updates.setShowBadge(true);

        nm.createNotificationChannel(messages);
        nm.createNotificationChannel(updates);
    }

    /**
     * 发一条通知。点开进应用并跳到 path（比如 /chat）。
     *
     * number 是给桌面角标用的：安卓 8 起，支持数字角标的桌面会把它显示成图标上的
     * 「3」，不支持的就退回成一个小圆点。传 0 表示不带数字（版本更新那条就不需要）。
     */
    static void post(Context ctx, int id, String channelId, String title, String text, String path, int number) {
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        ensureChannels(ctx, nm);

        Intent open = new Intent(ctx, MainActivity.class);
        open.putExtra(EXTRA_OPEN_PATH, path);
        open.addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);

        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) flags |= PendingIntent.FLAG_IMMUTABLE;
        PendingIntent pending = PendingIntent.getActivity(ctx, id, open, flags);

        Notification.Builder builder;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            builder = new Notification.Builder(ctx, channelId);
        } else {
            builder = new Notification.Builder(ctx);
            builder.setPriority(Notification.PRIORITY_DEFAULT);
        }
        builder.setSmallIcon(R.drawable.ic_notification)
                .setContentTitle(title)
                .setContentText(text)
                .setAutoCancel(true)
                .setContentIntent(pending);
        builder.setStyle(new Notification.BigTextStyle().bigText(text));
        if (number > 0) builder.setNumber(number);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) builder.setColor(0xFF1B4332);

        try {
            nm.notify(id, builder.build());
        } catch (SecurityException ignored) {
            /* 安卓 13 上用户没给通知权限，静默跳过 */
        }
    }

    static void postMessages(Context ctx, String title, String text, int unread) {
        post(ctx, ID_MESSAGE, CH_MESSAGE, title, text, "/chat", unread);
    }

    static void postUpdate(Context ctx, String title, String text) {
        post(ctx, ID_UPDATE, CH_UPDATE, title, text, "/download", 0);
    }

    static void cancel(Context ctx, int id) {
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) nm.cancel(id);
    }

    /** "3.2.0" 比 "3.1.3" 新返回 true；位数不齐按 0 补，和网页端 appUpdate.js 同一套规则 */
    static boolean isNewer(String candidate, String current) {
        String[] a = String.valueOf(candidate).split("\\.");
        String[] b = String.valueOf(current).split("\\.");
        int len = Math.max(a.length, b.length);
        for (int i = 0; i < len; i += 1) {
            int x = i < a.length ? parse(a[i]) : 0;
            int y = i < b.length ? parse(b[i]) : 0;
            if (x != y) return x > y;
        }
        return false;
    }

    private static int parse(String value) {
        try {
            return Integer.parseInt(value.trim());
        } catch (Exception e) {
            return 0;
        }
    }
}
