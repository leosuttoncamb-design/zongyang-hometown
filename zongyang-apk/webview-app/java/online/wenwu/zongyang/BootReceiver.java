package online.wenwu.zongyang;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/**
 * 开机后把后台检查重新排上。
 *
 * 任务本身是 setPersisted(true) 的，理论上重启后系统会自己恢复；
 * 但国产 ROM 上这条并不总是成立，多这么一道兜底不花什么代价。
 * （代价是这个接收器在部分 ROM 上要用户允许「自启动」才会被调用。）
 */
public class BootReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null) return;
        String action = intent.getAction();
        if (!Intent.ACTION_BOOT_COMPLETED.equals(action)
                && !"android.intent.action.QUICKBOOT_POWERON".equals(action)) return;
        Notifier.scheduleIfNeeded(context);
    }
}
