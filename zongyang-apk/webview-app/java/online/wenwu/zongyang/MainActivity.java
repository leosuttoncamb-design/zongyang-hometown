package online.wenwu.zongyang;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.DownloadManager;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.CookieManager;
import android.webkit.GeolocationPermissions;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.content.res.AssetManager;
import android.webkit.MimeTypeMap;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;

/**
 * 整个应用就这一个页面：一个铺满屏幕的 WebView，装着 wenwu.online。
 *
 * 要点：
 *  - UA 末尾加上 ZongyangApp/2.0，网站据此判断"已经装了 APP"，就不再显示下载按钮
 *  - 返回键先在网页历史里退，退到头了才退出应用
 *  - 站内链接留在应用里；站外链接（比如别人的网站）交给系统浏览器
 *  - 安装包、录音这些浏览器行为要自己接管，WebView 默认什么都不做
 */
public class MainActivity extends Activity {

    private static final String HOME_URL = "https://wenwu.online/";
    private static final String HOST = "wenwu.online";

    // 网页里 <input type="file"> 和麦克风申请都要在 Activity 这一层接住，
    // 因为它们最终都得走系统的 startActivityForResult / requestPermissions。
    private static final int REQ_FILE = 3001;
    private static final int REQ_MIC = 3002;
    private static final int REQ_NOTIFY = 3003;

    // 后台检查任务据此判断「人是不是就在应用里」——是的话不发通知，
    // 网页那边本来就有红点，再弹一条纯属打扰
    static volatile boolean isForeground = false;

    private WebView web;
    private TextView errorView;
    private ValueCallback<Uri[]> filePicker;     // 一次只可能有一个文件选择在飞
    private PermissionRequest pendingMicRequest; // 等系统授权框结果的那个网页请求
    private View splash;                 // 原生启动页，盖在 WebView 上
    private boolean splashGone = false;
    private boolean loadFailed = false;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);

        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.parseColor("#f5f0e8"));

        web = new WebView(this);
        web.setLayoutParams(new ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);          // 站内的界面偏好用它（登录态走 cookie，见下面 onPause 的 flush）
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false); // 方言音频要能自动播
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setAllowFileAccess(true);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        // UA 末尾追加应用版本号，网页端靠它做两件事：
        //   1. 判断能不能接住第三方登录的回跳（见 src/utils/platform.js）
        //   2. 比对 /downloads/latest.json 决定要不要提示更新（见 src/utils/appUpdate.js）
        // 版本号从 PackageInfo 读而不是写死 —— 写死过一次，清单都升到 2.1.1 了
        // UA 里还是 2.1，网页那边就没法判断用户到底装的是哪一版。
        s.setUserAgentString(s.getUserAgentString() + " ZongyangApp/" + appVersionName());
        // 系统字体放大不该把布局撑坏 —— 原生应用的排版是固定的
        s.setTextZoom(100);

        /*
         * 下面三样是「看起来像网页」的主要来源，原生应用都没有：
         *   1. 长按弹出「复制 / 全选 / 网页搜索」菜单
         *   2. 滑到顶/底时的蓝色光晕（overscroll glow）
         *   3. 滚动条
         * 注意：关掉长按也意味着长按图片不再弹「保存图片」。
         */
        web.setLongClickable(false);
        web.setHapticFeedbackEnabled(false);
        web.setOnLongClickListener(new View.OnLongClickListener() {
            @Override public boolean onLongClick(View v) { return true; }
        });
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setVerticalScrollBarEnabled(false);
        web.setHorizontalScrollBarEnabled(false);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            s.setMixedContentMode(WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE);
        }

        CookieManager cm = CookieManager.getInstance();
        cm.setAcceptCookie(true);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            cm.setAcceptThirdPartyCookies(web, true);
        }

        // 网页起不来时给一句人话，而不是 WebView 那个英文报错页
        errorView = new TextView(this);
        errorView.setText("连不上枞阳\n\n检查一下网络，然后下拉重试。");
        errorView.setTextColor(Color.parseColor("#4a4a5e"));
        errorView.setTextSize(15);
        errorView.setPadding(64, 0, 64, 0);
        errorView.setLineSpacing(12f, 1f);
        errorView.setVisibility(View.GONE);
        FrameLayout.LayoutParams elp = new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        elp.gravity = android.view.Gravity.CENTER;
        errorView.setLayoutParams(elp);

        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest req) {
                return handleUrl(req.getUrl());
            }

            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest req) {
                return serveLocal(req.getUrl(), req.getMethod());
            }

            @SuppressWarnings("deprecation")
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, String url) {
                return serveLocal(Uri.parse(url), "GET");
            }

            @SuppressWarnings("deprecation")
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, String url) {
                return handleUrl(Uri.parse(url));
            }

            @Override
            public void onPageFinished(WebView v, String url) {
                if (!loadFailed) {
                    errorView.setVisibility(View.GONE);
                    web.setVisibility(View.VISIBLE);
                }
                // 页面就绪，撤掉启动页。再等一小会儿让首屏画完，避免闪一下白
                web.postDelayed(new Runnable() {
                    @Override public void run() { hideSplash(); }
                }, 220);
                askNotificationPermissionOnce();
            }

            @Override
            public void onReceivedError(WebView v, WebResourceRequest req, android.webkit.WebResourceError err) {
                // 只管主文档失败，子资源失败让网页自己处理
                if (req != null && req.isForMainFrame()) showError();
            }

            @SuppressWarnings("deprecation")
            @Override
            public void onReceivedError(WebView v, int code, String desc, String failingUrl) {
                if (failingUrl != null && failingUrl.startsWith(HOME_URL)) showError();
            }
        });

        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onPermissionRequest(final PermissionRequest request) {
                // 方言跟读、拾趣语音评论都要录音。光在这儿 grant 不够，见 grantWebPermission
                runOnUiThread(new Runnable() {
                    public void run() { grantWebPermission(request); }
                });
            }

            @Override
            public void onPermissionRequestCanceled(PermissionRequest request) {
                if (pendingMicRequest == request) pendingMicRequest = null;
            }

            @Override
            public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback cb) {
                cb.invoke(origin, false, false);
            }

            /**
             * 网页里的 <input type="file">。
             *
             * WebView 默认对文件选择**什么都不做** —— 不实现这个回调，点「添加图片 /
             * 添加视频」就是一点反应都没有，用户报的「点添加视频弹不出相册」正是这个。
             * 具体挑什么由网页的 accept 决定：createIntent() 会照着它生成
             * ACTION_GET_CONTENT（图片那个 input 带 multiple，这里也会带上多选）。
             */
            @Override
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams params) {
                if (filePicker != null) filePicker.onReceiveValue(null);  // 上一次没收尾的先放掉
                filePicker = cb;
                try {
                    startActivityForResult(Intent.createChooser(params.createIntent(), "选择文件"), REQ_FILE);
                    return true;
                } catch (Exception e) {
                    // 没有能处理的应用（定制 ROM 上遇到过）。必须回一个 null，
                    // 否则网页那个 input 会永远卡在"选择中"，再点就没反应了。
                    filePicker = null;
                    cb.onReceiveValue(null);
                    return true;
                }
            }
        });

        // 网页里的下载链接（安装包等）交给系统下载器，否则点了没反应。
        // 这里用匿名类而不是 lambda，省掉 d8 的脱糖步骤，构建更简单。
        web.setDownloadListener(new android.webkit.DownloadListener() {
            @Override
            public void onDownloadStart(String url, String userAgent, String disposition, String mime, long size) {
                try {
                    DownloadManager.Request r = new DownloadManager.Request(Uri.parse(url));
                    r.setMimeType(mime);
                    r.addRequestHeader("User-Agent", userAgent);
                    r.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
                    r.setDestinationInExternalPublicDir(
                            Environment.DIRECTORY_DOWNLOADS, guessName(url, disposition, mime));
                    DownloadManager dm = (DownloadManager) getSystemService(DOWNLOAD_SERVICE);
                    if (dm != null) dm.enqueue(r);
                } catch (Exception e) {
                    openOutside(Uri.parse(url));
                }
            }
        });

        root.addView(web);
        root.addView(errorView);

        // 启动页要在最上层，且在 setContentView 之前加好 —— 这样第一帧就是它，没有空窗
        splash = buildSplash();
        splash.setLayoutParams(new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        root.addView(splash);

        setContentView(root);

        // 兜底：网络再慢也不能一直卡在启动页上，8 秒后无论如何撤掉
        web.postDelayed(new Runnable() {
            @Override public void run() { hideSplash(); }
        }, 8000);

        // 每 15 分钟查一次新消息 / 新版本（见 Notifier）。已经排过就不会重复排
        Notifier.scheduleIfNeeded(this);

        // 冷启动时如果就是被 zongyang://auth 唤起的，直接带着交接码进站
        String startUrl = urlForIntent(getIntent());
        if (saved != null && startUrl == null) web.restoreState(saved);
        else web.loadUrl(startUrl != null ? startUrl : HOME_URL);
    }

    /**
     * 应用已经在运行时被深度链接唤起会走这里（launchMode=singleTask）。
     * 第三方登录的回跳绝大多数是这种情况：用户在系统浏览器里授权完，
     * 浏览器跳 zongyang://auth?code=xxx，系统把本应用调回前台。
     */
    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        String url = urlForIntent(intent);
        if (url != null && web != null) web.loadUrl(url);
    }

    /**
     * 从 Intent 里取出交接码，拼成本站带 ?handoff= 的地址。
     * 不是登录回跳就返回 null，让调用方走默认逻辑。
     */
    private String urlForIntent(Intent intent) {
        if (intent == null) return null;

        // 从通知点进来的：直接开对应页面（/chat、/download）
        String path = intent.getStringExtra(Notifier.EXTRA_OPEN_PATH);
        if (path != null && path.startsWith("/")) {
            intent.removeExtra(Notifier.EXTRA_OPEN_PATH);   // 只用一次，别在旋转屏幕时又跳一遍
            return HOME_URL.substring(0, HOME_URL.length() - 1) + path;
        }

        Uri data = intent.getData();
        if (data == null) return null;
        if (!"zongyang".equals(data.getScheme()) || !"auth".equals(data.getHost())) return null;

        String code = data.getQueryParameter("code");
        if (code == null || code.isEmpty()) return null;

        // 网页那边读到 handoff 参数后，会拿它连同 PKCE 的 verifier 去换 Cookie
        return HOME_URL + "?handoff=" + Uri.encode(code);
    }

    /**
     * 把站内的静态请求接到 APK 里打包的资源上。
     *
     * 不这么做的话，这个应用就只是「一个只能打开固定网址的浏览器」——
     * 每次打开都要把整站从美国的服务器下一遍，断网直接白屏。
     *
     * 规则（和桌面版 electron/local-server.cjs 一致）：
     *   · /api/、/downloads/  → 返回 null，交给网络，登录聊天拾趣照常工作
     *   · 其它站内路径        → 从 assets/www 读，命中就本地返回，零网络
     *   · 页面路由（/scenery 这类没有后缀的）→ 一律回 index.html，SPA 自己接管
     *   · 本地没有的 → 返回 null 走网络（比如新加的图还没打进包）
     *
     * 关键：URL 的 origin 保持是 https://wenwu.online，所以 cookie、同源接口
     * 全都不受影响。如果改用 WebViewAssetLoader 换成别的域名，登录态就废了。
     */
    private WebResourceResponse serveLocal(Uri uri, String method) {
        if (uri == null || !"GET".equalsIgnoreCase(method)) return null;

        String host = uri.getHost();
        if (host == null || !host.equals(HOST)) return null;   // 站外的不管

        String path = uri.getPath();
        if (path == null) path = "/";

        // 这两类必须走网络
        if (path.startsWith("/api/") || path.startsWith("/downloads/")) return null;

        String assetPath = "www" + path;
        if (path.endsWith("/")) assetPath = "www" + path + "index.html";

        AssetManager am = getAssets();
        java.io.InputStream in = openAsset(am, assetPath);

        // 没命中，且看着像页面路由（没有扩展名），就发 index.html 让前端路由接管
        if (in == null && !hasExtension(path)) {
            in = openAsset(am, "www/index.html");
            if (in != null) {
                return new WebResourceResponse("text/html", "utf-8", in);
            }
        }
        if (in == null) return null;                            // 本地没有 → 走网络

        String mime = guessMime(assetPath);
        WebResourceResponse res = new WebResourceResponse(mime, mime.startsWith("text/") || mime.contains("json") || mime.contains("javascript") ? "utf-8" : null, in);

        java.util.Map<String, String> headers = new java.util.HashMap<>();
        // 本地资源不需要浏览器再缓存一份，但别让它去问服务器
        headers.put("Cache-Control", "no-cache");
        headers.put("X-Served-From", "apk");                    // 排障用：能看出是本地还是网络
        res.setResponseHeaders(headers);
        return res;
    }

    private java.io.InputStream openAsset(AssetManager am, String path) {
        try {
            return am.open(path);
        } catch (java.io.IOException e) {
            return null;
        }
    }

    private boolean hasExtension(String path) {
        int slash = path.lastIndexOf('/');
        int dot = path.lastIndexOf('.');
        return dot > slash + 1;
    }

    private String guessMime(String path) {
        String ext = MimeTypeMap.getFileExtensionFromUrl(path);
        if (ext != null) {
            // 这几个系统表里没有或给得不对，手动兜住
            if (ext.equals("js") || ext.equals("mjs")) return "application/javascript";
            if (ext.equals("json")) return "application/json";
            if (ext.equals("geojson")) return "application/geo+json";
            if (ext.equals("webmanifest")) return "application/manifest+json";
            if (ext.equals("woff2")) return "font/woff2";
            String m = MimeTypeMap.getSingleton().getMimeTypeFromExtension(ext);
            if (m != null) return m;
        }
        return "application/octet-stream";
    }

    /**
     * 原生启动页。
     *
     * 为什么要有：这个应用的内容是从服务器加载的网页，冷启动时有 1～3 秒空窗，
     * 用户看到的就是一片空白 —— 一眼就知道「这是个网页壳」。
     * 微信、QQ 这类应用也要加载，只是它们用启动页把这段时间盖住了。
     *
     * 做法是纯代码搭一个和网站同色的品牌页盖在最上层，页面就绪后淡出。
     * 不用图片资源，省得为各种屏幕密度准备多套图。
     */
    private View buildSplash() {
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setGravity(android.view.Gravity.CENTER);
        box.setBackgroundColor(Color.parseColor("#1b4332"));
        box.setClickable(true);            // 吃掉点击，别让用户戳到底下还没准备好的网页

        TextView title = new TextView(this);
        title.setText("枞阳");
        title.setTextColor(Color.parseColor("#f1cf55"));
        title.setTextSize(android.util.TypedValue.COMPLEX_UNIT_SP, 44);
        title.setTypeface(android.graphics.Typeface.SERIF, android.graphics.Typeface.BOLD);
        title.setLetterSpacing(0.2f);
        title.setGravity(android.view.Gravity.CENTER);

        TextView sub = new TextView(this);
        sub.setText("安徽铜陵 · 千年古县");
        sub.setTextColor(Color.parseColor("#b7ddc7"));
        sub.setTextSize(android.util.TypedValue.COMPLEX_UNIT_SP, 13);
        sub.setLetterSpacing(0.12f);
        sub.setGravity(android.view.Gravity.CENTER);
        LinearLayout.LayoutParams subLp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        subLp.topMargin = dp(10);
        sub.setLayoutParams(subLp);

        ProgressBar spinner = new ProgressBar(this);
        LinearLayout.LayoutParams spLp = new LinearLayout.LayoutParams(dp(26), dp(26));
        spLp.topMargin = dp(38);
        spinner.setLayoutParams(spLp);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            spinner.setIndeterminateTintList(android.content.res.ColorStateList.valueOf(Color.parseColor("#52b788")));
        }

        box.addView(title);
        box.addView(sub);
        box.addView(spinner);
        return box;
    }

    private int dp(int value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }

    /**
     * 安卓 13 起发通知也要用户点头。只问一次 —— 拒了就拒了，
     * 每次打开都弹一遍比不发通知更烦人。想开的人可以去系统设置里改。
     */
    private void askNotificationPermissionOnce() {
        if (Build.VERSION.SDK_INT < 33) return;            // 33 = TIRAMISU，编译期常量避免依赖新 SDK 字段
        if (checkSelfPermission("android.permission.POST_NOTIFICATIONS") == PackageManager.PERMISSION_GRANTED) return;

        android.content.SharedPreferences prefs = Notifier.prefs(this);
        if (prefs.getBoolean(Notifier.KEY_ASKED_NOTIFY_PERM, false)) return;
        prefs.edit().putBoolean(Notifier.KEY_ASKED_NOTIFY_PERM, true).apply();

        requestPermissions(new String[]{ "android.permission.POST_NOTIFICATIONS" }, REQ_NOTIFY);
    }

    /**
     * 网页申请媒体权限（目前只有麦克风）时走这里。
     *
     * 只 grant 给网页是不够的：安卓 6 起 RECORD_AUDIO 是运行时权限，**应用自己**
     * 没拿到的话，WebView 这边放行了也录不到东西，getUserMedia 直接失败 ——
     * 表现就是语音怎么都发不出去。所以先看系统权限，缺了就弹系统授权框，
     * 用户点了允许再回头把权限 grant 给网页（见 onRequestPermissionsResult）。
     */
    private void grantWebPermission(PermissionRequest request) {
        boolean needsMic = false;
        for (String res : request.getResources()) {
            if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(res)) needsMic = true;
        }

        if (needsMic && Build.VERSION.SDK_INT >= Build.VERSION_CODES.M
                && checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            pendingMicRequest = request;
            requestPermissions(new String[]{ Manifest.permission.RECORD_AUDIO }, REQ_MIC);
            return;
        }
        request.grant(request.getResources());
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] permissions, int[] results) {
        if (code == REQ_NOTIFY) return;     // 给不给都行，不影响别的功能
        if (code != REQ_MIC) {
            super.onRequestPermissionsResult(code, permissions, results);
            return;
        }
        PermissionRequest request = pendingMicRequest;
        pendingMicRequest = null;
        if (request == null) return;

        if (results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED) {
            request.grant(request.getResources());
        } else {
            request.deny();   // 网页会收到 NotAllowedError，自己提示"没有麦克风权限"
        }
    }

    /** 文件选择框回来了。取消也要回一个 null，否则网页那个 input 会一直卡着 */
    @Override
    protected void onActivityResult(int code, int result, Intent data) {
        if (code != REQ_FILE) {
            super.onActivityResult(code, result, data);
            return;
        }
        ValueCallback<Uri[]> cb = filePicker;
        filePicker = null;
        if (cb == null) return;
        cb.onReceiveValue(result == RESULT_OK
                ? WebChromeClient.FileChooserParams.parseResult(result, data)
                : null);
    }

    /** 淡出启动页。可能被多处调用（加载完成、加载失败、超时兜底），做成幂等 */
    private void hideSplash() {
        if (splashGone || splash == null) return;
        splashGone = true;
        splash.animate().alpha(0f).setDuration(260).withEndAction(new Runnable() {
            @Override public void run() {
                if (splash != null) splash.setVisibility(View.GONE);
            }
        }).start();
    }

    /** 应用版本号，取不到就退回一个保底值，绝不因为这个崩掉 */
    private String appVersionName() {
        try {
            return getPackageManager().getPackageInfo(getPackageName(), 0).versionName;
        } catch (Exception e) {
            return "0";
        }
    }

    private String guessName(String url, String disposition, String mime) {
        try {
            return android.webkit.URLUtil.guessFileName(url, disposition, mime);
        } catch (Exception e) {
            return "zongyang-download";
        }
    }

    /** true = 我们自己接管了这个跳转，WebView 不用管 */
    private boolean handleUrl(Uri uri) {
        if (uri == null) return false;
        String scheme = uri.getScheme();
        if (scheme == null) return false;

        // 站内的照常在应用里打开
        String host = uri.getHost();
        if (host != null && (host.equals(HOST) || host.endsWith("." + HOST))) return false;

        // 自己的深度链接：交给下面的 onNewIntent 处理，不要再丢给系统（会绕回自己）
        if ("zongyang".equals(scheme)) {
            String url = urlForIntent(new Intent(Intent.ACTION_VIEW, uri));
            if (url != null && web != null) web.loadUrl(url);
            return true;
        }

        // http(s) 的站外链接、以及 tel: mailto: 之类，都丢给系统
        openOutside(uri);
        return true;
    }

    private void openOutside(Uri uri) {
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, uri));
        } catch (Exception ignored) {
            /* 没有能处理的应用就算了，不崩 */
        }
    }

    private void showError() {
        hideSplash();      // 出错也得把启动页撤掉，否则一直卡在那儿
        loadFailed = true;
        web.setVisibility(View.GONE);
        errorView.setVisibility(View.VISIBLE);
    }

    /**
     * 登录凭证现在只走 HttpOnly cookie（网页脚本读不到，站内即使被注入脚本也偷不走）。
     * WebView 的 cookie 是先攒在内存里的，进程被系统杀掉时那份还没落盘的就丢了 ——
     * 表现出来就是「每次重开 APP 都要重新登录」。切到后台时主动 flush 一次。
     */
    @Override
    protected void onResume() {
        super.onResume();
        isForeground = true;
        // 人已经进来了，托盘里那条「有新消息」就没意义了
        Notifier.cancel(this, Notifier.ID_MESSAGE);
    }

    @Override
    protected void onPause() {
        super.onPause();
        isForeground = false;
        CookieManager.getInstance().flush();
    }

    @Override
    public void onBackPressed() {
        if (web != null && web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        if (web != null) web.saveState(out);
    }

    @Override
    protected void onDestroy() {
        if (filePicker != null) {
            filePicker.onReceiveValue(null);
            filePicker = null;
        }
        if (web != null) {
            ViewGroup parent = (ViewGroup) web.getParent();
            if (parent != null) parent.removeView(web);
            web.destroy();
            web = null;
        }
        super.onDestroy();
    }
}
