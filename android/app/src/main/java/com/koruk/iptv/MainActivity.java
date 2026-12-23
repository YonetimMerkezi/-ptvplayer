package com.koruk.iptv;

import android.app.AlertDialog;
import android.os.Build;
import android.os.Bundle;
import android.os.SystemClock;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.media.AudioManager;
import android.content.res.Configuration;
import android.view.KeyEvent;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.WebView;

import androidx.activity.OnBackPressedCallback;
import androidx.core.content.ContextCompat;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import androidx.lifecycle.Lifecycle;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    private long lastVolumeKeyAt = 0; // ses tuşu sayfaya en son ne zaman doğrudan iletildi (telefon)
    private BroadcastReceiver volumeReceiver;

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        IptvPlayerPlugin.handlePipAction(intent);
        IptvPlayerPlugin.handleLaunch(intent);
    }

    @Override
    public void onUserLeaveHint() {
        super.onUserLeaveHint();
        if (Build.VERSION.SDK_INT < 31) IptvPlayerPlugin.enterPipFromUserLeave();
    }

    @Override
    public void onPictureInPictureModeChanged(boolean isInPictureInPictureMode, Configuration newConfig) {
        super.onPictureInPictureModeChanged(isInPictureInPictureMode, newConfig);
        IptvPlayerPlugin.onPipModeChanged(isInPictureInPictureMode);
        if (!isInPictureInPictureMode) {
            hideSystemBars();
            // Pencere X ile kapatıldıysa etkinlik görünür duruma dönmez; yayın duraklatılır.
            if (!getLifecycle().getCurrentState().isAtLeast(Lifecycle.State.STARTED)) IptvPlayerPlugin.onPipDismissed();
        }
    }

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(IptvPlayerPlugin.class);
        super.onCreate(savedInstanceState);

        // Görsel önbelleği: afiş, logo, rozet ve bayrak resimleri cihazda kalır (ImageCache); WebView istemcisi Capacitor'unkiyle aynıdır, yalnız görsel istekleri önce önbelleğe sorar.
        ImageCache.init(getApplicationContext());
        if (getBridge() != null) getBridge().setWebViewClient(new ImageWebViewClient(getBridge()));
        // Fragmanlar ve önizlemeler dokunuş beklemeden sesli oynayabilsin; sessiz başlamış fragmanın sesi kumandanın ses tuşuyla da açılabilsin
        // (WebView varsayılanı: ses ancak bir dokunuşla açılır; kumanda tuşu sayfaya betikle iletildiğinden dokunuş sayılmaz).
        if (getBridge() != null && getBridge().getWebView() != null) getBridge().getWebView().getSettings().setMediaPlaybackRequiresUserGesture(false);
        watchVolume();

        // Capacitor çekirdeği geri tuşunu işlemez (bunu @capacitor/app eklentisi yapar); işlenmezse uygulama doğrudan kapanır.
        getOnBackPressedDispatcher().addCallback(this, backCallback);

        setupFullscreen();
        focusWebView();
        IptvPlayerPlugin.handleLaunch(getIntent()); // bildirimden soğuk açılış
    }

    // Geri tuşu: karar sayfanındır. window.zevoraBack() bir adım geri gider (açık pencere/kategori/oynatıcı kapanır, TV'de odak menüye alınır) ve true döner;
    // gidilecek yer kalmadıysa uygulamadan çıkılacaktır: önce sorulur (window.zevoraExit: sayfadaki onay penceresi; sayfa yanıt veremiyorsa sistem penceresi).
    // Karar WebView.canGoBack() ya da TV algılamasına bırakılmaz: Chromium, kullanıcı etkileşimi saymadığı geçmiş adımlarını atlar (iç sayfadayken bile "geri gidilemez" diyebilir),
    // TV olarak algılanmayan kutu/televizyonda da uyarı hiç çıkmıyordu.
    private final OnBackPressedCallback backCallback = new OnBackPressedCallback(true) {
        @Override
        public void handleOnBackPressed() {
            final WebView web = getBridge() != null ? getBridge().getWebView() : null;
            if (web == null) {
                askExit();
                return;
            }
            final boolean[] answered = {false};
            web.evaluateJavascript("(function(){try{return window.zevoraBack?(window.zevoraBack()?1:0):-1}catch(e){return -1}})()", (v) -> {
                if (answered[0]) {
                    if ("1".equals(v) && exitDialog != null) exitDialog.dismiss(); // geç yanıt: sayfa geri gitti, çıkış sorusu gereksiz
                    return;
                }
                answered[0] = true;
                if ("1".equals(v)) return;
                if (!"0".equals(v) && web.canGoBack()) web.goBack(); // sayfa betiği yüklenmemiş ya da hata verdi: WebView geçmişi
                else atRoot(web);
            });
            web.postDelayed(() -> {
                if (answered[0]) return;
                answered[0] = true;
                askExit(); // sayfa donmuş: kullanıcı uygulamada kilitli kalmasın
            }, 3000);
        }
    };

    private void atRoot(WebView web) {
        // Telefonda yayın sürerken ana ekranda Geri: uygulama kapanmaz, yayın küçük pencerede (PiP) devam eder
        if (!IptvPlayerPlugin.tvMode && IptvPlayerPlugin.enterPipFromUserLeave()) return;
        web.evaluateJavascript("(function(){try{return window.zevoraExit&&window.zevoraExit()?1:0}catch(e){return 0}})()", (v) -> {
            if (!"1".equals(v)) askExit();
        });
    }

    // Sayfadaki onay penceresi açılamıyorsa (sayfa yüklenmedi, şifre ekranı) sistem penceresi
    private AlertDialog exitDialog;

    private void askExit() {
        if (isFinishing() || (exitDialog != null && exitDialog.isShowing())) return;
        exitDialog = new AlertDialog.Builder(this)
                .setMessage("Uygulamadan çıkılsın mı?")
                .setPositiveButton("Çık", (d, w) -> leaveApp())
                .setNegativeButton("Vazgeç", null)
                .create();
        exitDialog.setOnShowListener((d) -> exitDialog.getButton(AlertDialog.BUTTON_NEGATIVE).requestFocus());
        exitDialog.show();
    }

    // Uygulamadan çıkış: sistemin kendi Geri davranışı. Android 12+ uygulamayı kapatmayıp arka plana alabilir; işleyici kapalı bırakılırsa uygulamaya dönüldüğünde
    // Geri tuşu sayfaya sorulmadan uygulamayı kapatır. Bu yüzden hemen geri açılır.
    void leaveApp() {
        backCallback.setEnabled(false);
        try {
            getOnBackPressedDispatcher().onBackPressed();
        } finally {
            backCallback.setEnabled(true);
        }
    }

    // TV kumandasının yön/Tamam tuşları WebView'e ulaşsın: WebView ilk açılışta odakta olmalı.
    private void focusWebView() {
        WebView web = getBridge() != null ? getBridge().getWebView() : null;
        if (web == null) return;
        web.setFocusable(true);
        web.setFocusableInTouchMode(true);
        web.requestFocus();
    }

    // Kanal +/-, medya, menü ve renkli tuşlar sayfaya olay olarak iletilir (WebView bunları klavye olayına çevirmez); ses tuşları ayrıca sisteme de gider.
    @Override
    public boolean dispatchKeyEvent(KeyEvent e) {
        if (e.getAction() == KeyEvent.ACTION_DOWN) {
            String name = RemoteKeys.nameOf(e.getKeyCode());
            if (RemoteKeys.isVolume(name)) {
                if (e.getRepeatCount() == 0) RemoteKeys.send(name); // yalnız haber verilir; tuş sisteme de gider (ses düzeyi değişir)
                lastVolumeKeyAt = SystemClock.uptimeMillis(); // ses yayını bu tuşu ikinci kez iletmesin
            } else if (name != null && RemoteKeys.send(name)) return true;
        }
        return super.dispatchKeyEvent(e);
    }

    // Android TV'de ses tuşları uygulamaya hiç ulaşmaz (sistem sesi doğrudan değiştirir, dispatchKeyEvent'e gelmez). Cihazın kendi ses düzeyi
    // değişince bu, sayfaya ses tuşu olarak iletilir: sessiz fragmanın sesi ses tuşuyla açılır. Telefonda tuş zaten yukarıdan geldiyse
    // (son 600 ms) ikinci kez gönderilmez. Ses TV'ye HDMI-CEC ile gidiyorsa cihazın düzeyi değişmez, olay gelmez (Tamam tuşu sesi açar).
    private void watchVolume() {
        volumeReceiver = new BroadcastReceiver() {
            @Override
            public void onReceive(Context context, Intent intent) {
                if (intent.getIntExtra("android.media.EXTRA_VOLUME_STREAM_TYPE", -1) != AudioManager.STREAM_MUSIC) return;
                if (SystemClock.uptimeMillis() - lastVolumeKeyAt < 600) return;
                int now = intent.getIntExtra("android.media.EXTRA_VOLUME_STREAM_VALUE", -1);
                int prev = intent.getIntExtra("android.media.EXTRA_PREV_VOLUME_STREAM_VALUE", -1);
                if (now < 0 || prev < 0 || now == prev) return;
                RemoteKeys.send(now > prev ? "AudioVolumeUp" : "AudioVolumeDown");
            }
        };
        try {
            ContextCompat.registerReceiver(this, volumeReceiver, new IntentFilter("android.media.VOLUME_CHANGED_ACTION"), ContextCompat.RECEIVER_NOT_EXPORTED);
        } catch (RuntimeException ignored) {
            volumeReceiver = null;
        }
    }

    @Override
    public void onDestroy() {
        if (volumeReceiver != null) {
            try { unregisterReceiver(volumeReceiver); } catch (IllegalArgumentException ignored) { }
            volumeReceiver = null;
        }
        super.onDestroy();
    }

    // Uygulamanın tamamı tam ekran: durum/gezinme çubukları gizli, pencere kamera çentiğinin altına da çizilir.
    // Çentik payı CSS'e gerçek ölçüyle verilir (WebView'in env(safe-area-inset-*) değeri dönüşte bayat kalabiliyor).
    private void setupFullscreen() {
        Window w = getWindow();
        WindowCompat.setDecorFitsSystemWindows(w, false);
        if (Build.VERSION.SDK_INT >= 28) {
            WindowManager.LayoutParams lp = w.getAttributes();
            lp.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            w.setAttributes(lp);
        }
        hideSystemBars();

        View content = findViewById(android.R.id.content);
        if (content == null) return;
        ViewCompat.setOnApplyWindowInsetsListener(content, (v, insets) -> {
            Insets cut = insets.getInsets(WindowInsetsCompat.Type.displayCutout());
            Insets ime = insets.getInsets(WindowInsetsCompat.Type.ime());
            // Ekran klavyesi açılınca içerik klavyenin üstüne oturur (sistem çubukları gizli olduğundan kendimiz yaparız).
            v.setPadding(0, 0, 0, Build.VERSION.SDK_INT >= 30 ? ime.bottom : 0); // eski sürümlerde klavye payı güvenilir ölçülemez
            SafeArea.set(cut.left, cut.top, cut.right, cut.bottom);
            return WindowInsetsCompat.CONSUMED;
        });
        ViewCompat.requestApplyInsets(content);
    }

    private void hideSystemBars() {
        Window w = getWindow();
        WindowInsetsControllerCompat c = WindowCompat.getInsetsController(w, w.getDecorView());
        if (c == null) return;
        c.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        c.hide(WindowInsetsCompat.Type.systemBars());
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus && !isInPictureInPictureMode()) {
            hideSystemBars(); // klavye/iletişim kutusundan dönünce çubuklar yeniden gizlenir
            focusWebView();
        }
    }
}
