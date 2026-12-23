// Java eklentisi gerçek cihazda derlenip çalıştırılmadan önce, yalnız çalışma anında patlayan bilinen tuzakları yakalar.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { nativePlugin } from '../www/js/bridge.js';
import { parseRemoteCmd } from '../www/js/cast.js';
import { fileURLToPath } from 'node:url';

const kaynak = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), '../android/app/src/main/java/com/koruk/iptv/IptvPlayerPlugin.java'),
  'utf8',
);

test('File.createTempFile öneki en az 3 karakter olmalı ("Prefix string too short")', () => {
  const sabitler = Object.fromEntries([...kaynak.matchAll(/String\s+(\w+)\s*=\s*"([^"]*)"\s*;/g)].map((m) => [m[1], m[2]]));
  const cagrilar = [...kaynak.matchAll(/createTempFile\(\s*("([^"]*)"|(\w+))\s*,/g)];
  assert.ok(cagrilar.length > 0, 'createTempFile çağrısı bulunamadı');
  for (const m of cagrilar) {
    const onek = m[2] !== undefined ? m[2] : sabitler[m[3]];
    assert.ok(onek !== undefined, `önek çözülemedi: ${m[0]}`);
    assert.ok(onek.length >= 3, `createTempFile öneki çok kısa: "${onek}"`);
  }
});

test('geçici dosya silme/temizleme aynı öneki kullanır', () => {
  assert.ok(!/startsWith\("dl"\)/.test(kaynak), 'eski kısa önek kalmış');
  assert.ok((kaynak.match(/startsWith\(TMP_PREFIX\)/g) || []).length >= 2);
});

test('geri tuşu: Capacitor çekirdeği işlemez, MainActivity WebView geçmişinde geri gitmeli', () => {
  const main = readFileSync(
    join(dirname(fileURLToPath(import.meta.url)), '../android/app/src/main/java/com/koruk/iptv/MainActivity.java'),
    'utf8',
  );
  assert.match(main, /OnBackPressedCallback/);
  assert.match(main, /canGoBack\(\)/);
  assert.match(main, /goBack\(\)/);
  // gidilecek yer kalmayınca çıkılabilmeli; işleyici çıkıştan sonra kapalı KALMAMALI (Android 12+ uygulama arka planda yaşar, dönüşte Geri doğrudan kapatırdı)
  assert.match(main, /void leaveApp\(\) \{\s+backCallback\.setEnabled\(false\);\s+try \{\s+getOnBackPressedDispatcher\(\)\.onBackPressed\(\);\s+\} finally \{\s+backCallback\.setEnabled\(true\);/);
  assert.equal((main.match(/setEnabled\(false\)/g) || []).length, 1, 'işleyici yalnız çıkış anında kapanır');
});

test('ses/altyazı parça değişimi JS tarafına bildiriliyor', () => {
  assert.match(kaynak, /onTracksChanged\(Tracks tracks\)[\s\S]*notifyListeners\("tracks"/);
});

const oku = (ad) => readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../android/app/src/main/java/com/koruk/iptv/' + ad), 'utf8');

test('uygulama tam ekran: kenardan kenara, çubuklar gizli, çentik alanına da çiziyor', () => {
  const main = oku('MainActivity.java');
  assert.match(main, /setDecorFitsSystemWindows\(\s*\w+,\s*false\s*\)/, 'pencere sistem çubuklarının arkasına çizilmiyor');
  assert.match(main, /Build\.VERSION\.SDK_INT\s*>=\s*28[\s\S]*?layoutInDisplayCutoutMode\s*=\s*WindowManager\.LayoutParams\.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES/);
  assert.match(main, /hide\(WindowInsetsCompat\.Type\.systemBars\(\)\)/, 'durum/gezinme çubukları gizlenmiyor');
  assert.match(main, /BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE/, 'çubuklar kaydırınca geçici görünmeli');
  assert.match(main, /onWindowFocusChanged[\s\S]*?hideSystemBars\(\)/, 'odak dönünce çubuklar yeniden gizlenmiyor');
  // çentik payı sayfaya gerçek ölçüyle iletilir
  assert.match(main, /Type\.displayCutout\(\)/);
  assert.match(main, /SafeArea\.set\(/);
  assert.match(main, /return WindowInsetsCompat\.CONSUMED/, 'tüketilmezse WebView kendi kenar boşluğunu ekler');
});

test('setImmersive artık yalnız yönü değiştirir (tam ekran uygulama genelinde ayarlı)', () => {
  const m = kaynak.match(/public void setImmersive[\s\S]*?\n    }\n/);
  assert.ok(m, 'setImmersive bulunamadı');
  assert.match(m[0], /setRequestedOrientation/);
  assert.doesNotMatch(m[0], /WindowCompat|layoutInDisplayCutoutMode/, 'çentik/çubuk ayarı tekrar buraya taşınmış');
});

test('çentik payı eklenti üzerinden sayfaya gider: getInsets + "insets" olayı', () => {
  assert.match(kaynak, /public void getInsets\(/);
  assert.match(kaynak, /SafeArea\.listen\([\s\S]*?notifyListeners\("insets"/);
  const safe = oku('SafeArea.java');
  assert.match(safe, /static void set\(int l, int t, int r, int b\)/);
});

test('çoklu ekran: her kutu ayrı oynatıcı, yalnız seçili kutu sesli, sesli kutu odak almaz', () => {
  for (const ad of ['multiPlay', 'multiRect', 'multiMute', 'multiStop', 'multiStopAll']) {
    assert.match(kaynak, new RegExp('public void ' + ad + '\\('), ad + ' yok');
  }
  assert.match(kaynak, /setVolume\(/, 'kutu sesi kapatılamıyor');
  assert.match(kaynak, /notifyListeners\("multi"/, 'kutu olayları sayfaya bildirilmiyor');
  // ses var görüntü yok teşhisi: ilk kare, görüntü izi ve çözücü bilgisi sayfaya bildirilir; küçük kutuda çözünürlük sınırlanır
  assert.match(kaynak, /onRenderedFirstFrame\(\)[\s\S]*?"frame"/, 'ilk görüntü karesi bildirilmiyor');
  assert.match(kaynak, /C\.TRACK_TYPE_VIDEO[\s\S]*?"video"/, 'görüntü izi bildirilmiyor');
  assert.match(kaynak, /onVideoDecoderInitialized/, 'çözücü adı alınmıyor');
  assert.match(kaynak, /setViewportSize\(/, 'kutu için çözünürlük sınırı yok');
  assert.match(kaynak, /private int maxMultiScreens\(\)[\s\S]*?"low"\.equals\(activePerformance\) \? 2 : "balanced"\.equals\(activePerformance\) \? 4 : 9/, 'profil bazlı çoklu ekran sınırı yok');
  assert.match(kaynak, /availableRamMb\(\)[\s\S]*?available < 350[\s\S]*?available < 550[\s\S]*?available < 850[\s\S]*?available < 1200/, 'anlık RAM baskısına göre ekran sınırı uygulanmıyor');
  assert.match(kaynak, /slots\.size\(\) >= maxMultiScreens\(\)/, 'sınır aşılınca yeni oynatıcı açılmamalı');
  assert.match(kaynak, /loadControlFor\(slotBuffer, true\)/, 'çoklu ekran tamponu performans profiline uymalı');
  assert.match(kaynak, /applyVideoLimits\(s\.player, true\)/, 'çoklu ekran çözünürlüğü performans profiline (RAM sınıfı) uymalı');
  assert.match(kaynak, /result\.put\("maxMultiScreens", maxMultiScreens\(\)\)/, 'tanılamada desteklenen ekran sayısı gösterilmeli');
  assert.match(kaynak, /setEnableDecoderFallback\(true\)/, 'yedek çözücü kapalı');
  // eklenti kapanınca tüm kutu oynatıcıları bırakılmalı (sızıntı olmasın)
  assert.match(kaynak, /handleOnDestroy[\s\S]*?stopAllSlots\(\)/);
});

const kok = join(dirname(fileURLToPath(import.meta.url)), '..');
const javaPaket = 'android/app/src/%s/java/com/koruk/iptv/ApkUpdate.java';

test('uygulama içi güncelleme (doğrudan APK): APK yalnız kendi önbellek klasöründen kurulur, izin ve dosya sağlayıcı tanımlı', () => {
  const direct = readFileSync(join(kok, javaPaket.replace('%s', 'direct')), 'utf8');
  const m = direct.match(/static void install[\s\S]*?\n    }\n/);
  assert.ok(m, 'install bulunamadı');
  assert.match(m[0], /getCanonicalPath\(\)\.startsWith\(dirPath\)/, 'yol kısıtı yok: rastgele dosya kurulabilirdi');
  assert.match(m[0], /canRequestPackageInstalls\(\)[\s\S]*ACTION_MANAGE_UNKNOWN_APP_SOURCES/);
  assert.match(m[0], /application\/vnd\.android\.package-archive/);
  assert.match(m[0], /getPackageName\(\) \+ "\.fileprovider"/);
  assert.match(direct, /static void download[\s\S]*apkProgress/);
  const manifest = readFileSync(join(kok, 'android/app/src/main/AndroidManifest.xml'), 'utf8');
  assert.match(manifest, /\$\{applicationId\}\.fileprovider/);
  assert.match(readFileSync(join(kok, 'android/app/src/direct/AndroidManifest.xml'), 'utf8'), /REQUEST_INSTALL_PACKAGES/, 'doğrudan sürümde kurulum izni yok');
  // eklenti işi ApkUpdate'e devreder
  assert.match(kaynak, /public void downloadApk[\s\S]*?ApkUpdate\.download\(/);
  assert.match(kaynak, /public void installApk[\s\S]*?ApkUpdate\.install\(/);
});

test('Google Play sürümü: kendini indirip kurma kodu, kurulum izni ve FFmpeg pakette yok', () => {
  const play = readFileSync(join(kok, javaPaket.replace('%s', 'play')), 'utf8');
  assert.doesNotMatch(play, /package-archive|canRequestPackageInstalls|REQUEST_INSTALL|FileProvider|HttpURLConnection\s+conn/, 'Play sürümünde APK kurma kodu olmamalı');
  assert.match(play, /static void download[\s\S]*call\.reject\(/);
  assert.match(play, /static void install[\s\S]*call\.reject\(/);
  const main = readFileSync(join(kok, 'android/app/src/main/AndroidManifest.xml'), 'utf8');
  assert.doesNotMatch(main, /REQUEST_INSTALL_PACKAGES/, 'ortak manifestte kurulum izni olmamalı (Play sürümüne sızar)');
  const gradle = readFileSync(join(kok, 'android/app/build.gradle'), 'utf8');
  assert.match(gradle, /directImplementation "org\.jellyfin\.media3:media3-ffmpeg-decoder/);
  assert.doesNotMatch(gradle, /^\s*implementation "org\.jellyfin/m, 'FFmpeg yalnız directImplementation olmalı');
  assert.match(gradle, /play \{[\s\S]*?buildConfigField "boolean", "PLAY", "true"/);
  assert.match(gradle, /direct \{[\s\S]*?buildConfigField "boolean", "PLAY", "false"/);
  assert.match(gradle, /play \{[^}]*signingConfig signingConfigs\.upload/, 'Play paketi yükleme anahtarıyla imzalanmalı');
  assert.match(gradle, /direct \{[^}]*signingConfig signingConfigs\.iptv/, 'APK anahtarı değişmemeli: kullanıcılar üstüne güncelliyor');
  assert.match(gradle, /debug \{\s*signingConfig signingConfigs\.iptv/);
  assert.doesNotMatch(gradle, /release \{[^}]*signingConfig/, 'release türü imza seçmez (dağıtımdaki imzayı ezer)');
  assert.match(kaynak, /public void distInfo[\s\S]*?BuildConfig\.PLAY/);
});

test('derleme akışı her sürümde version.json yayınlıyor (uygulama içi güncelleme buna bakar)', () => {
  const wf = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../.github/workflows/build-apk.yml'), 'utf8');
  assert.match(wf, /version\.json/);
  assert.match(wf, /gh release create latest iptv-oynatici\.apk version\.json/);
  assert.match(wf, /versionCode:\$code/);
  assert.match(wf, /\.\/gradlew assembleDirectRelease /, 'dağıtılan APK release derlemesi (hata ayıklama derlemesi yavaş)');
  assert.match(wf, /cp android\/app\/build\/outputs\/apk\/direct\/release\/app-direct-release\.apk iptv-oynatici\.apk/);
});

test('Java eklentisindeki her @PluginMethod, köprü sarmalayıcısında (bridge.js) da tanımlı', () => {
  const metotlar = [...kaynak.matchAll(/@PluginMethod\s+public void (\w+)\(/g)].map((m) => m[1]);
  assert.ok(metotlar.length >= 10, 'eklenti metotları bulunamadı');
  const win = { Capacitor: { isNativePlatform: () => true, nativePromise: async () => ({}), addListener: () => ({}) } };
  const js = nativePlugin('IptvPlayer', win);
  const eksik = metotlar.filter((m) => typeof js[m] !== 'function');
  assert.deepEqual(eksik, [], 'bridge.js\'de eksik metotlar (cihazda "is not a function" hatası verir)');
});

// ---- TV kumandası ----
const javaDizin = join(dirname(fileURLToPath(import.meta.url)), '../android/app/src/main/java/com/koruk/iptv/');
const androidDizin = join(dirname(fileURLToPath(import.meta.url)), '../android/app/src/main/');
const oku_ = (f) => readFileSync(join(javaDizin, f), 'utf8');

test('TV kumandası: MainActivity kanal/medya tuşlarını sayfaya iletir ve WebView\'i odakta tutar', () => {
  const main = oku_('MainActivity.java');
  assert.match(main, /public boolean dispatchKeyEvent\(KeyEvent/);
  assert.match(main, /RemoteKeys\.nameOf\([\s\S]*?RemoteKeys\.send\(/);
  // ses tuşları sayfaya yalnız haber verilir (vitrin fragmanının sesi onlara bağlı) ama tüketilmez: sistem ses düzeyi değişmeye devam eder
  assert.match(main, /if \(RemoteKeys\.isVolume\(name\)\) \{\n\s+if \(e\.getRepeatCount\(\) == 0\) RemoteKeys\.send\(name\);[^\n]*\n\s+lastVolumeKeyAt = SystemClock\.uptimeMillis\(\);[^\n]*\n\s+\} else if \(name != null && RemoteKeys\.send\(name\)\) return true;/);
  const rk0 = oku_('RemoteKeys.java');
  assert.match(rk0, /KEYCODE_VOLUME_UP: return "AudioVolumeUp";[\s\S]*KEYCODE_VOLUME_DOWN: return "AudioVolumeDown";[\s\S]*KEYCODE_VOLUME_MUTE: return "AudioVolumeMute";/);
  assert.match(rk0, /static boolean isVolume\(String name\) \{\n\s+return name != null && name\.startsWith\("AudioVolume"\);/);
  assert.match(main, /ACTION_DOWN/, 'tuş yalnız basılırken iletilmeli (bırakılırken ikinci olay olmasın)');
  assert.match(main, /requestFocus\(\)/);
  assert.match(main, /onWindowFocusChanged[\s\S]*?focusWebView\(\)/, 'pencere odağı dönünce WebView yeniden odaklanmalı');
  assert.match(kaynak, /RemoteKeys\.listen\([\s\S]*?notifyListeners\("remote"/);
  assert.match(kaynak, /public void isTv\(/);
});

test('kumanda tuşları: sayfanın dinlediği her ad yerelde üretilir ve yerelin ürettiği her ad sayfada işlenir', () => {
  const rk = oku_('RemoteKeys.java');
  const yerel = new Set([...rk.matchAll(/return "(\w+)";/g)].map((m) => m[1]));
  const ui = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../www/js/player-ui.js'), 'utf8');
  for (const ad of ['MediaPlayPause', 'MediaPlay', 'MediaPause', 'MediaStop', 'MediaFastForward', 'MediaRewind', 'MediaTrackNext', 'MediaTrackPrevious', 'ChannelUp', 'ChannelDown']) {
    assert.ok(yerel.has(ad), `${ad} yerelde üretilmiyor`);
  }
  const appJs = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../www/js/app.js'), 'utf8');
  const uzaktan = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../www/js/remote.js'), 'utf8');
  assert.ok(ui.includes('colorOf(k)'), 'renkli tuşlar oynatıcıda remote.js üzerinden işlenmeli');
  for (const ad of yerel) {
    if (ad === 'ContextMenu') continue; // henüz bir işlevi yok
    if (ad.startsWith('AudioVolume')) { // sistem sesi kendi işini yapar; yalnız vitrin fragmanı bu tuşları dinler (app.js)
      assert.ok(appJs.includes(`'${ad}'`), `${ad} vitrin fragmanında işlenmiyor`);
      continue;
    }
    if (ad.startsWith('ColorF')) assert.ok(uzaktan.includes(`'${ad}'`), `${ad} remote.js'te atanabilir renkler arasında yok`);
    else assert.ok(ui.includes(`'${ad}'`), `${ad} oynatıcı arayüzünde işlenmiyor`);
  }
});

test('Android TV ana ekranı ve sesli arama: manifest, bağımlılık, köprü ve eklenti yöntemleri birbirini tutar', () => {
  const manifest_ = readFileSync(join(androidDizin, 'AndroidManifest.xml'), 'utf8');
  assert.match(manifest_, /com\.android\.providers\.tv\.permission\.WRITE_EPG_DATA/, 'Watch Next yazma izni yok');
  assert.match(manifest_, /<data android:scheme="iptvpro" android:host="play" \/>/, 'iptvpro://play bağlantısı manifestte yok');
  assert.match(manifest_, /android\.speech\.action\.RECOGNIZE_SPEECH/, 'Android 11+ için sesli arama sorgu izni yok');
  const gradle = readFileSync(join(androidDizin, '../../../app/build.gradle'), 'utf8');
  assert.match(gradle, /androidx\.tvprovider:tvprovider/, 'tvprovider bağımlılığı yok');
  for (const ad of ['tvSyncWatchNext', 'voiceSearch', 'planLaunch']) {
    assert.match(kaynak, new RegExp(`public void ${ad}\\(`), `${ad} eklentide yok`);
  }
  assert.match(kaynak, /@ActivityCallback\s+private void voiceResult/, 'sesli arama sonucu ActivityCallback ile alınmalı');
  assert.match(kaynak, /startActivityForResult\(call, \w+, "voiceResult"\)/);
  const tv = oku_('TvHome.java');
  assert.match(tv, /WATCH_NEXT_TYPE_CONTINUE/);
  assert.match(tv, /WatchNextPrograms\.CONTENT_URI/);
  assert.match(tv, /\.delete\(/, 'eski satırlar silinmeden her eşitlemede yinelenir');
});

test('Android TV ana ekran kanalları: köprü, eklenti, onay zinciri ve önizleme programları birbirini tutar', () => {
  const kopru = readFileSync(join(androidDizin, '../../../../www/js/bridge.js'), 'utf8');
  for (const ad of ['tvSyncChannels', 'tvRequestChannels']) {
    assert.match(kaynak, new RegExp(`public void ${ad}\\(`), `${ad} eklentide yok`);
    assert.ok(kopru.includes(`${ad}: call('${ad}')`), `${ad} köprüde yok`);
  }
  assert.match(kaynak, /@ActivityCallback\s+private void channelBrowsableResult/, 'kanal onayı sonucu ActivityCallback ile alınmalı');
  assert.match(kaynak, /startActivityForResult\(call, \w+, "channelBrowsableResult"\)/);
  assert.match(kaynak, /ACTION_REQUEST_CHANNEL_BROWSABLE/);
  const tv = oku_('TvHome.java');
  assert.match(tv, /static synchronized int syncChannels\(/);
  assert.match(tv, /TYPE_PREVIEW/, 'önizleme kanalı türü yok');
  assert.match(tv, /PreviewPrograms\.CONTENT_URI/);
  assert.match(tv, /buildPreviewProgramUri\(/, 'eski kartlar silinmeden her eşitlemede yinelenir');
  assert.match(tv, /SDK_INT < 26/, 'önizleme kanalları Android 8.0 öncesinde denenmemeli');
  assert.match(tv, /ROW_KEYS = \{"movies", "series", "live", "favMovies", "favSeries"\}/);
  assert.match(tv, /st\.put\("asked", false\);\s*\/\/ ana ekrana eklenmesi için sistem onayı/, 'ilk kanal dahil her yeni kanal için onay istenmeli (Android TV kanalı kendiliğinden eklemiyor)');
  assert.doesNotMatch(tv, /st\.put\("asked", first\)/, 'ilk kanalın onayı atlanmamalı');
  const js_limit = readFileSync(join(androidDizin, '../../../../www/js/tvhome.js'), 'utf8').match(/HOME_ROW_LIMIT = (\d+)/);
  assert.ok(js_limit, 'HOME_ROW_LIMIT bulunamadı');
  assert.match(tv, new RegExp(`CH_MAX = ${js_limit[1]};`), 'kanal başına kart sınırı JS ile Java arasında farklı: fazla kart sessizce kesilir');
  assert.match(tv, /Math\.min\(items\.length\(\), CH_MAX\)/);
  assert.match(tv, /put\("display_name", rowTitle\)/, 'satır adı değişince (Yeni eklenen → sağlayıcı kategorisi adı) var olan kanalın adı güncellenmeli');
  assert.match(tv, /import android\.content\.ContentValues;/);
  assert.match(tv, /ver < 2 \|\| "live"\.equals\(key\)/, 'eski kayıtlarda kanal onayı yeniden istenmeli; favori kanallar satırı 3. sürümde bir kez daha sorulur');
  assert.match(tv, /new String\[\] \{"browsable"\}/, 'ana ekrana eklenmiş kanal yeniden sorulmamalı');
});

test('TV modu: setTvMode yatay kilitler; oynatıcıdan çıkınca da kilit sürer; ana ekranda çıkış sorulur', () => {
  const m = kaynak.match(/public void setTvMode[\s\S]*?\n    }\n/);
  assert.ok(m, 'setTvMode bulunamadı');
  assert.match(m[0], /SCREEN_ORIENTATION_SENSOR_LANDSCAPE/);
  assert.match(m[0], /SCREEN_ORIENTATION_UNSPECIFIED/);
  const imm = kaynak.match(/public void setImmersive[\s\S]*?\n    }\n/)[0];
  assert.match(imm, /\|\| tvMode/, 'TV modunda oynatıcıdan çıkınca yön serbest kalmamalı');
  const main = oku_('MainActivity.java');
  // karar sayfanın: TV algılamasına ya da WebView.canGoBack()'e bağlı değil; çıkmadan önce her cihazda sorulur
  const cb = main.match(/handleOnBackPressed\(\) \{[\s\S]*?\n        \}\n    \};/)[0];
  assert.doesNotMatch(cb, /tvMode/, 'TV olarak algılanmayan televizyonda da aynı davranış');
  assert.match(cb, /window\.zevoraBack/);
  assert.match(main, /window\.zevoraExit[\s\S]*?if \(!"1"\.equals\(v\)\) askExit\(\);/, 'sayfa soramıyorsa sistem penceresi sorar');
  assert.match(kaynak, /public void leaveApp\(final PluginCall call\)[\s\S]*?\(\(MainActivity\) getActivity\(\)\)\.leaveApp\(\)/);
  assert.match(oku_('../../../../../../../../www/js/bridge.js'), /leaveApp: call\('leaveApp'\)/, 'köprüde tanımlı olmalı');
});

test('Android TV bildirimi: kumanda başlatıcısı, afiş, dokunmatik ve leanback zorunlu değil, oynatıcı görünümü odak almaz', () => {
  const manifest_ = readFileSync(join(androidDizin, 'AndroidManifest.xml'), 'utf8');
  assert.match(manifest_, /LEANBACK_LAUNCHER/);
  assert.match(manifest_, /android:banner="@drawable\/tv_banner"/);
  assert.match(manifest_, /hardware\.touchscreen"\s+android:required="false"/);
  assert.match(manifest_, /software\.leanback"\s+android:required="false"/);
  assert.ok(readFileSync(join(androidDizin, 'res/drawable/tv_banner.png')).length > 1000, 'afiş boş');
  const layout = readFileSync(join(androidDizin, 'res/layout/iptv_player_view.xml'), 'utf8');
  assert.match(layout, /android:focusable="false"/, 'yerel görünüm odağı çalarsa yön tuşları WebView\'e ulaşmaz');
});

test('yayın kaydı: yalnız ana oynatıcı kayda yazar, çıkışta/yeni yayında kayıt kapanır, liste (m3u8) kayda girmez', () => {
  assert.match(kaynak, /buildExo\(headers, true, loadControlFor\((?:buffer|effectiveBuffer), live\), true, true, compat\)/, 'ana oynatıcı kayıt katmanıyla kurulmalı');
  assert.match(kaynak, /buildExo\(headers, false, loadControlFor\(slotBuffer, true\), false, false, false\)/, 'çoklu ekran kutuları kayda yazmamalı, ses gecikmesi ve uyumlu mod almamalı');
  assert.match(kaynak, /public void stop\(final PluginCall call\)[\s\S]*?StreamRecorder\.stop\(null\)/, 'oynatıcı kapanınca kayıt bitmeli');
  assert.match(kaynak, /if \(!keepRec\) \{\s*StreamRecorder\.stop\(null\);/, 'başka yayına geçilince kayıt bitmeli');
  assert.match(kaynak, /handleOnDestroy\(\)[\s\S]*?StreamRecorder\.stop\(null\)/, 'uygulama kapanınca kayıt dosyası düzgün kapanmalı');
  assert.match(kaynak, /new DefaultDataSource\.Factory\(getContext\(\), http\)/, 'kayıt dosyaları (file://) açılabilmeli');
  const tap = oku('TapDataSource.java');
  assert.match(tap, /m3u8/);
  assert.match(tap, /mpegurl/);
  assert.match(tap, /catch \(RuntimeException/, 'kayıt hatası oynatmayı bozmamalı');
  const manifest = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../android/app/src/main/AndroidManifest.xml'), 'utf8');
  assert.match(manifest, /android\.permission\.WAKE_LOCK/);
});

test('yayın kaydı yöntemleri köprüde de var', () => {
  const pl = nativePlugin('IptvPlayer', { Capacitor: { isNativePlatform: () => true, nativePromise() {}, addListener() {} } });
  for (const m of ['recordStart', 'recordStop', 'recordList', 'recordDelete']) {
    assert.match(kaynak, new RegExp(`public void ${m}\\(`), `${m} Java'da yok`);
    assert.equal(typeof pl[m], 'function', `${m} köprüde yok`);
  }
});

test('telefon kumandası: Java’nın JS’e ilettiği komutlar JS’in kabul ettikleriyle birebir aynı, durum yanıtı ext taşır', () => {
  const govde = kaynak.slice(kaynak.indexOf('private String castCommand('), kaynak.indexOf('private String castStateJson('));
  const iletilen = [...govde.slice(govde.indexOf('case "mute"')).matchAll(/case "(\w+)":/g)].map((m) => m[1]).filter((a) => a !== 'mute');
  const ornek = { next: {}, prev: {}, last: {}, golive: {}, fav: {}, stats: {}, aspect: {}, night: { v: 'low' }, sleep: { v: 30 }, audio: { v: '1' }, text: { v: '' }, key: { v: 'ok' }, mouse: { dx: 5, dy: 5 }, click: {}, scroll: { v: 30 }, type: { v: 'abc' }, screen: { v: 'live' } };
  assert.deepEqual([...iletilen].sort(), Object.keys(ornek).sort(), 'Java ile JS komut listesi ayrışmış');
  for (const [a, ek] of Object.entries(ornek)) assert.equal(parseRemoteCmd({ a, ...ek })?.a, a, `${a} JS’te kabul edilmiyor`);
  assert.match(kaynak, /public void castExt\(/);
  assert.ok(kaynak.includes('",\\"ext\\":" + ext'), 'durum yanıtına ext eklenmiyor');
  assert.match(kaynak, /new JSONObject\(raw\)\.toString\(\)/, 'ext JSON’u doğrulanmadan yanıta gömülmemeli');
});

test('telefondan TV\'ye oynatma: yöntemler köprüde, sunucu eşleşmesiz isteği ve yanlış kod denemelerini reddeder', () => {
  const pl = nativePlugin('IptvPlayer', { Capacitor: { isNativePlatform: () => true, nativePromise() {}, addListener() {} } });
  for (const m of ['castStart', 'castStop', 'castInfo', 'castPairOpen', 'castPairClose', 'castUnpair', 'castNow', 'castExt', 'castDiscover', 'castRequest']) {
    assert.match(kaynak, new RegExp(`public void ${m}\\(`), `${m} Java'da yok`);
    assert.equal(typeof pl[m], 'function', `${m} köprüde yok`);
  }
  const sunucu = oku('CastServer.java');
  // oynat, komut, durum ve eşleşme kaldırma token ister
  for (const yol of ['GET /state', 'POST /play', 'POST /cmd', 'POST /unpair']) {
    const i = sunucu.indexOf(`case "${yol}"`);
    assert.ok(i > 0, `${yol} yok`);
    assert.match(sunucu.slice(i, i + 220), /!authed\) return response\(401/, `${yol} token denetimsiz`);
  }
  assert.match(sunucu, /MAX_PAIR_FAILS = 5/);
  assert.match(sunucu, /pairFails\.incrementAndGet\(\) >= MAX_PAIR_FAILS\) pairCode = null/, 'çok yanlış denemede kod iptal edilmeli');
  assert.match(sunucu, /MessageDigest\.isEqual/, 'kod sabit zamanlı karşılaştırılmalı');
  assert.match(sunucu, /pairCode = null;\s*persist\(\)/, 'kod tek kullanımlık olmalı');
  assert.match(sunucu, /MAX_BODY = 64 \* 1024/);
  assert.doesNotMatch(sunucu, /Access-Control-Allow-Origin/, 'web sayfalarının erişimine açılmamalı (CORS yok)');
  const istemci = oku('CastClient.java');
  assert.match(istemci, /if \(!isLanHost\(host\)\) return new Response/, 'yalnız yerel ağ adreslerine istek atılmalı');
  assert.match(kaynak, /case "stop":[\s\S]*?"castStop"/);
  assert.match(kaynak, /o\.optJSONArray\("targets"\) == null/, 'adressiz oynatma isteği reddedilmeli');
  assert.match(kaynak, /handleOnDestroy\(\)[\s\S]*?cast\.stop\(\)/, 'uygulama kapanınca alıcı kapanmalı');
  const manifest = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../android/app/src/main/AndroidManifest.xml'), 'utf8');
  assert.match(manifest, /android\.permission\.CHANGE_WIFI_MULTICAST_STATE/, 'TV\'nin UDP ile bulunması için çoklu yayın kilidi izni');
  assert.match(kaynak, /holdMulticast\(false\)/, 'alıcı kapanınca çoklu yayın kilidi bırakılmalı');
});

test('ses senkronu: yöntem köprüde, yalnız ana oynatıcıda ses işlemcisi, gecikmede kodlu geçiş kapalı, sınırlar', () => {
  const pl = nativePlugin('IptvPlayer', { Capacitor: { isNativePlatform: () => true, nativePromise() {}, addListener() {} } });
  assert.match(kaynak, /public void setAudioDelay\(/, 'setAudioDelay Java\'da yok');
  assert.equal(typeof pl.setAudioDelay, 'function', 'setAudioDelay köprüde yok');
  assert.match(kaynak, /optInt\("audioDelay", audioDelayMs\)/, 'play çağrısı gecikmeyi almalı');
  assert.match(kaynak, /if \(delay && \(audioDelayMs != 0 \|\| NightCompressor\.isActive\(nightLevel\) \|\| dialogOn\)\)/, 'ses işlemcisi yalnız gecikme, gece modu ya da diyalog vurgulama varken ve ana oynatıcıda takılmalı');
  assert.match(kaynak, /new DefaultAudioSink\.Builder\(\)[\s\S]*?setAudioProcessors\(new AudioProcessor\[\] \{proc, night, dialog\}\)/, 'gecikme ve gece modu PCM ister: kodlu geçiş açık bırakılmamalı');
  assert.match(kaynak, /Math\.max\(-1000, Math\.min\(2000, ms\)\)/, 'gecikme sınırlanmalı');
  assert.match(kaynak, /private void releasePlayer\(\) \{\s*delayProc = null;\s*nightProc = null;/, 'oynatıcı bırakılınca işlemci referansları da bırakılmalı');
  const islemci = oku('AudioDelayProcessor.java');
  assert.match(islemci, /!isLinearPcm\(input\.encoding\)[\s\S]*?return AudioProcessor\.AudioFormat\.NOT_SET/, 'doğrusal PCM dışında (kodlu) ses olduğu gibi geçmeli');
  assert.match(islemci, /ENCODING_PCM_FLOAT/, 'float çıkışlı çözücülerde de gecikme uygulanmalı');
  assert.match(islemci, /protected void onFlush\(\)[\s\S]*?core\.reset\(/, 'değer her sarmada yeniden okunmalı');
  assert.match(kaynak, /public void audioDelayInfo\(/, 'ses hattı tanısı Java\'da yok');
  assert.equal(typeof pl.audioDelayInfo, 'function', 'audioDelayInfo köprüde yok');
});

test('gece modu ve altyazı görünümü: yöntemler köprüde, düzey her açılışta iletilir, işlemci yalnız PCM 16 bitle çalışır', () => {
  const pl = nativePlugin('IptvPlayer', { Capacitor: { isNativePlatform: () => true, nativePromise() {}, addListener() {} } });
  for (const m of ['setNightMode', 'setSubtitleStyle']) {
    assert.match(kaynak, new RegExp('public void ' + m + '\\('), m + ' Java\'da yok');
    assert.equal(typeof pl[m], 'function', m + ' köprüde yok');
  }
  assert.match(kaynak, /optString\("night", nightLevel\)/, 'play çağrısı gece modu düzeyini almalı');
  assert.match(kaynak, /"light"\.equals\(v\) \|\| "medium"\.equals\(v\) \|\| "strong"\.equals\(v\)/, 'bilinmeyen düzey kapalı sayılmalı');
  assert.match(kaynak, /nightProc\.setLevel\(level\);\s*player\.seekTo\(player\.getCurrentPosition\(\)\)/, 'takılı işlemciye düzey anında uygulanır (sarma ile)');
  assert.match(kaynak, /subStyle = call\.getData\(\);/);
  assert.match(kaynak, /playerView\.setVisibility\(View\.VISIBLE\);\s*applySubStyle\(\);/, 'altyazı görünümü her açılışta uygulanmalı');
  assert.match(kaynak, /sv\.setApplyEmbeddedStyles\(false\)/, 'yayının kendi altyazı stili kullanıcı seçimini ezmemeli');
  const isl = oku('NightAudioProcessor.java');
  assert.match(isl, /C\.ENCODING_PCM_16BIT\) return AudioProcessor\.AudioFormat\.NOT_SET/, 'PCM 16 bit dışında ses olduğu gibi geçmeli');
  assert.match(isl, /protected void onFlush\(\)[\s\S]*?NightCompressor\.isActive\(l\)/, 'düzey her sarmada yeniden okunmalı');
  const core = oku('NightCompressor.java');
  assert.match(core, /softClip/, 'tepe değerler yumuşak sınırlanmalı');
  assert.match(core, /GATE_LO/, 'gürültü tabanı yükseltilmemeli');
});

test('veri eşitleme: sunucu /sync yolu yalnız eşleşmiş telefondan, büyük gövde yalnız /sync için; uygulama yanıtı beklenir', () => {
  const here = dirname(fileURLToPath(import.meta.url));
  const server = readFileSync(join(here, '../android/app/src/main/java/com/koruk/iptv/CastServer.java'), 'utf8');
  const plugin = kaynak;
  const bridge = readFileSync(join(here, '../www/js/bridge.js'), 'utf8');
  assert.match(server, /case "POST \/sync": \{\s*if \(!authed\) return response\(401/, '/sync token ister');
  assert.match(server, /"\/sync"\.equals\(r\.path\) && tk != null && tokens\.containsKey\(tk\)/, 'büyük gövde yalnız eşleşmiş telefondan');
  assert.match(server, /len > \(bigOk \? MAX_SYNC_BODY : MAX_BODY\)/);
  assert.match(plugin, /q\.poll\(25, TimeUnit\.SECONDS\)/, 'yanıt zaman aşımıyla beklenir');
  assert.match(plugin, /notifyListeners\("castSync", o\)/);
  assert.match(plugin, /syncWaiting\.remove\(id\)/, 'bekleyen kayıt her durumda temizlenir');
  assert.match(plugin, /Math\.min\(30000, d\.optInt\("timeoutMs", 4000\)\)/, 'eşitleme isteği için uzun zaman aşımı');
  assert.match(bridge, /castSyncReply: call\('castSyncReply'\)/);
});

test('çevrimdışı indirme: hizmet bildirimli ön plan (dataSync), tek iş parçacığı, kaldığı yerden devam, minSdk 22 uyumlu', () => {
  const here = dirname(fileURLToPath(import.meta.url));
  const manifest = readFileSync(join(here, '../android/app/src/main/AndroidManifest.xml'), 'utf8');
  assert.match(manifest, /<service\s+android:name="\.DownloadService"\s+android:exported="false"\s+android:foregroundServiceType="dataSync"/, 'indirme hizmeti manifestte yok');
  assert.match(manifest, /FOREGROUND_SERVICE_DATA_SYNC/);
  const hizmet = oku('DownloadService.java');
  assert.match(hizmet, /startForeground\(Notifier\.DL_ID, n, ServiceInfo\.FOREGROUND_SERVICE_TYPE_DATA_SYNC\)/, 'ön plan türü manifestle uyuşmuyor');
  assert.match(hizmet, /if \(!Downloads\.claim\(\)\) return/, 'ikinci iş parçacığı başlatılmamalı (sağlayıcı bağlantı sınırı)');
  assert.match(hizmet, /if \(!Downloads\.busy\(\)\)[\s\S]*?stopSelf\(\)/, 'iş kalmayınca hizmet kapanmalı');
  const d = oku('Downloads.java');
  assert.match(d, /"Range", "bytes=" \+ from \+ "-"/, 'kaldığı yerden devam (Range) yok');
  assert.match(d, /"Accept-Encoding", "identity"/, 'sıkıştırma Content-Length/Range bilgisini bozar');
  assert.match(d, /code == 206[\s\S]*?cr\[0\] != have/, '206 yanıtının başlangıcı doğrulanmalı');
  assert.match(d, /code == 416/, 'aralık reddi (416) işlenmeli');
  assert.match(d, /renameTo\(fin\)/, 'tamamlanınca .part → son ad');
  assert.doesNotMatch(d, /getContentLengthLong|java\.nio\.file/, 'minSdk 22: API 24+/26+ çağrıları kullanılamaz');
  assert.match(d, /endsWith\("\.m3u8"\)/, 'm3u8 (canlı/parçalı) indirilemez');
  assert.match(d, /notMedia\(type\)/, 'HTML/JSON yanıtı video diye kaydedilmemeli');
  assert.match(d, /isActiveNetworkMetered\(\)/, 'yalnız Wi-Fi seçeneği kotalı ağı denetlemeli');
  assert.match(d, /DOWNLOADING\.equals\(j\.state\)\) j\.state = QUEUED/, 'yarım kalan indirme açılışta sıraya dönmeli');
  // hızlı (çok bağlantılı) indirme
  assert.match(d, /"Range", "bytes=" \+ from \+ "-" \+ to/, 'parça isteği Range aralığıyla yapılmalı');
  assert.match(d, /static volatile int fastConns = 4/, 'varsayılan bağlantı sayısı 4');
  assert.match(d, /j\.fast && code == 206 && have == 0/, 'hızlı yöntem yalnız sunucu Range verince (206) başlar');
  assert.match(d, /r\.rejected = true/, 'fazla bağlantı reddedilirse tek bağlantıya düşmeli');
  assert.match(d, /if \(r\.rejected\) conns = 1/, 'reddedilince kalan parçalar tek bağlantıyla inmeli');
  assert.match(d, /cr\[2\] > 0 && cr\[2\] != total/, 'sunucudaki dosya değiştiyse parçalar birleştirilmemeli');
  assert.match(d, /resetSegs\(app, j, part, false\)[\s\S]*?FR_RESET/, 'tutarsız parça bilgisinde hızlı yöntem bırakılıp baştan başlanmalı (sonsuz döngü yok)');
  assert.match(d, /segsFromString/, 'parça ilerlemesi yan dosyadan okunmalı');
  assert.doesNotMatch(d, /ExecutorService|CompletableFuture/, 'minSdk 22: yalnız temel iş parçacıkları');
  // eklenti: olay + yöntemler, yok olurken dinleyici bırakılır
  assert.match(kaynak, /notifyListeners\("dlProgress", o\)/);
  assert.match(kaynak, /Downloads\.setListener\(null\)/);
  const bridge = readFileSync(join(here, '../www/js/bridge.js'), 'utf8');
  for (const m of ['dlStart', 'dlList', 'dlPause', 'dlPauseAll', 'dlResume', 'dlResumeAll', 'dlRemove']) {
    assert.match(kaynak, new RegExp('public void ' + m + '\\('), m + ' eklentide yok');
    assert.match(bridge, new RegExp(m + ": call\\('" + m + "'\\)"), m + ' köprüde yok');
  }
  const notifier = oku('Notifier.java');
  assert.match(notifier, /CH_DL/);
  assert.match(notifier, /setProgress\(100/);
});

test('metin paylaşımı (rapor, davet): yöntem eklentide ve köprüde, paylaşım menüsü yeni görevde açılır', () => {
  const m = /public void shareText\(final PluginCall call\) \{([\s\S]*?)\n    \}\n/.exec(kaynak);
  assert.ok(m, 'shareText eklentide yok');
  assert.match(m[1], /Intent\.ACTION_SEND/);
  assert.match(m[1], /setType\("text\/plain"\)/);
  assert.match(m[1], /EXTRA_TEXT/);
  assert.match(m[1], /FLAG_ACTIVITY_NEW_TASK/, 'etkinlik dışından açılan menü yeni görevde başlamalı');
  assert.match(m[1], /call\.reject/, 'hata kullanıcıya bildirilmeli');
  assert.match(readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../www/js/bridge.js'), 'utf8'), /shareText: call\('shareText'\)/);
});

test('görüntü çözücü: yöntem köprüde, yazılım öncelikli seçici yalnız videoyu sıralar, iki kurulum dalına da uygulanır', async () => {
  const pl = nativePlugin('IptvPlayer', { Capacitor: { isNativePlatform: () => true, nativePromise() {}, addListener() {} } });
  assert.match(kaynak, /public void setDecoder\(/, 'setDecoder Java\'da yok');
  assert.equal(typeof pl.setDecoder, 'function', 'setDecoder köprüde yok');
  const { DECODER_MODES } = await import('../www/js/decoder.js');
  assert.match(kaynak, /private static String cleanDecoder\(String v\) \{\s*return "software"\.equals\(v\) \|\| "hardware"\.equals\(v\) \? v : "auto";/, 'bilinmeyen kip otomatik sayılmalı');
  for (const [id] of DECODER_MODES) assert.match(kaynak, new RegExp('"' + id + '"'), id + ' kipi yerelde işlenmeli');
  const sel = kaynak.match(/SOFTWARE_FIRST = [\s\S]*?\n    \};/);
  assert.ok(sel, 'SOFTWARE_FIRST seçici bulunmalı');
  assert.match(sel[0], /MediaCodecSelector\.DEFAULT\.getDecoderInfos/, 'çözücü listesi varsayılan seçiciden alınmalı (donanım çözücü yedek kalır)');
  assert.match(sel[0], /startsWith\("video\/"\)\) return all/, 'ses ve diğer türlerin sırası değişmemeli');
  assert.ok(sel[0].indexOf('if (i.softwareOnly)') < sel[0].indexOf('if (!i.softwareOnly)'), 'yazılım çözücüler donanımın önüne alınmalı');
  assert.match(kaynak, /setEnableDecoderFallback\(true\)\.setMediaCodecSelector\(selector\)\.setExtensionRendererMode\(extMode\)\);\s*\} else \{\s*eb = new ExoPlayer\.Builder\(getContext\(\), new IptvRenderersFactory\(getContext\(\), audioFocus \? decoderHost : null\)\.setEnableDecoderFallback\(true\)\.setMediaCodecSelector\(selector\)\.setExtensionRendererMode\(extMode\)\)/, 'seçici ve yazılım ses çözücüsü kipi hem ses işlemcili hem sade kurulumda uygulanmalı');
  assert.match(kaynak, /"software"\.equals\(decoderMode\) \? SOFTWARE_FIRST[\s\S]*?"hardware"\.equals\(decoderMode\) \? HARDWARE_FIRST[\s\S]*?compatMode \? SOFTWARE_FIRST_SD : MediaCodecSelector\.DEFAULT/, 'otomatik kip varsayılan seçiciyi kullanmalı; uyumlu mod yazılım çözücüyü yalnız H.264/MPEG-2 için başa alır, kullanıcının "yazılım" ayarı hepsini');
  assert.match(kaynak, /SOFTWARE_FIRST_SD[\s\S]*?"video\/avc"\.equals\(mimeType\)[\s\S]*?"video\/mpeg2"\.equals\(mimeType\)[\s\S]*?SOFTWARE_FIRST\.getDecoderInfos[\s\S]*?MediaCodecSelector\.DEFAULT\.getDecoderInfos/, 'HEVC (UHD) uyumlu modda donanım çözücüde kalmalı: yazılım çözücü yetişemez');
  assert.match(kaynak, /changed && player != null && !curUrl\.isEmpty\(\)\) \{[\s\S]*?startPlayback\(curUrl/, 'kip değişince açık yayın yeniden kurulmalı');
  assert.match(readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../www/js/bridge.js'), 'utf8'), /setDecoder: call\('setDecoder'\)/);
});

test('yayın önbelleği: JS’teki her düzeyin yerelde karşılığı var, "fast" küçük ve hızlı başlar, canlıda başlama eşikleri sınırlı', async () => {
  const { BUFFER_LEVELS } = await import('../www/js/buffer.js');
  const fn = kaynak.match(/private static DefaultLoadControl loadControlFor\(String level, boolean live\) \{[\s\S]*?return b\.build\(\);/);
  assert.ok(fn, 'loadControlFor bulunmalı');
  for (const [id] of BUFFER_LEVELS) if (id !== 'high') assert.match(fn[0], new RegExp('"' + id + '"\\.equals\\(level\\)'), id + ' düzeyi yerelde işlenmeli');
  // her düzey: min, max, başlama, yeniden başlama (ms)
  const levelOf = (id) => {
    const m = fn[0].match(new RegExp('"' + id + '"\\.equals\\(level\\)\\)\\s*\\{[\\s\\S]*?min = (\\d+); max = (\\d+); start = (\\d+); resume = (\\d+);'));
    assert.ok(m, id + ' düzeyi süreleri ayarlamalı');
    return m.slice(1).map(Number);
  };
  for (const [id] of BUFFER_LEVELS.filter(([x]) => x !== 'high')) {
    const [min, max, play, rebuf] = levelOf(id);
    assert.ok(min <= max && play <= min && rebuf <= min, id + ' — Media3 kısıtları: başlama süreleri en az arabelleği aşamaz');
  }
  const [, , play] = levelOf('fast');
  assert.ok(play <= 1500, 'fast: yarım-bir saniyede başlamalı');
  // varsayılan (high) düzey de aynı kısıtlara uymalı
  const hi = fn[0].match(/\} else \{\s*min = (\d+); max = (\d+); start = (\d+); resume = (\d+);/);
  assert.ok(hi, 'varsayılan düzey süreleri ayarlamalı');
  const [hmin, hmax, hplay, hrebuf] = hi.slice(1).map(Number);
  assert.ok(hmin <= hmax && hplay <= hmin && hrebuf <= hmin);
  assert.match(fn[0], /b\.setBufferDurationsMs\(min, max, start, resume\)/);
});

test('yayın kaydı: paket ortasından başlayan progresif TS kaydedilir; veri yazılamayan kayıt boş sayılıp silinir', () => {
  const rec = oku('StreamRecorder.java');
  assert.match(rec, /PROBE = 3 \* PACKET \+ 1/, 'eşleşme için en az üç paket görülmeli');
  assert.match(rec, /findSync\(src, start, end - start\)/, 'ilk istekte de 0x47 eşleşmesi aranmalı (akış paket ortasından başlayabilir)');
  assert.match(rec, /pend\b[\s\S]*?pendLen/, 'küçük ilk parçalar birleştirilmeli');
  assert.match(rec, /if \(mp4 \? !gotMedia : info\.bytes < PACKET\)[\s\S]*?file\.delete\(\)[\s\S]*?info\.empty = true/, 'boş kayıt silinmeli ve işaretlenmeli');
  assert.match(rec, /Arrays\.fill\(padding, \(byte\) 0xFF\)/, 'kesilen istekten sonra paket hizası korunmalı');
  assert.match(kaynak, /o\.put\("empty", true\)/, 'boş kayıt bilgisi arayüze iletilmeli');
});

test('yayın kaydı: biçim kayıttan önce tanınır; desteklenmeyen yayında baştan uyarılır, fMP4 (HLS) mp4 olarak kaydedilir', () => {
  const sniff = oku('StreamSniff.java');
  assert.match(sniff, /static Verdict verdict\(\)/);
  assert.match(sniff, /fourcc\(b, 4, "styp"\)/, 'fMP4 parçası tanınmalı');
  assert.match(sniff, /#EXT-X-KEY/, 'şifreli HLS işareti okunmalı');
  assert.match(sniff, /MKV biçiminde/);
  const tap = oku('TapDataSource.java');
  assert.match(tap, /StreamSniff\.noteMedia/, 'her istek tanıma için incelenmeli');
  assert.match(tap, /kind == StreamSniff\.TS \|\| kind == StreamSniff\.MP4_FRAG/, 'liste gibi görünen ama TS/fMP4 olan istek de kayda alınmalı');
  const plug = oku('IptvPlayerPlugin.java');
  assert.match(plug, /StreamSniff\.verdict\(\)[\s\S]*?call\.reject\(verdict\.error\)/, 'kaydedilemeyecek yayında kayıt başlamadan reddedilmeli');
  assert.match(plug, /verdict\.init != null \? "\.mp4" : "\.ts"/);
  assert.match(plug, /StreamRecorder\.stop\("nodata"\)/, 'veri gelmeyen kayıt kendiliğinden bitmeli');
  assert.match(plug, /StreamSniff\.reset\(\)/, 'yeni yayında önceki yayının biçimi unutulmalı');
  assert.match(plug, /n\.endsWith\("\.ts"\) \|\| n\.endsWith\("\.mp4"\)/, 'mp4 kayıtlar da listelenmeli');
  const rec = oku('StreamRecorder.java');
  assert.match(rec, /isFragmentStart/);
  assert.match(rec, /pendReq != requester/, 'başka isteğin artığı yeni isteğe karışmamalı');
});

test('hatırlatıcı: bildirimler ayarlardan kapatılmışsa izin durumu bunu bildirir (Android sürümünden bağımsız)', () => {
  const plug = oku('IptvPlayerPlugin.java');
  assert.match(plug, /private boolean notifyAllowed\(\)[\s\S]*?Notifier\.blockedReason\(getContext\(\)\) == null/, 'planStatus.notify sistem ayarındaki bildirim engelini de saymalı');
  const note = oku('Notifier.java');
  assert.match(note, /areNotificationsEnabled\(\)/);
  assert.match(note, /getNotificationChannel\(CH_REMIND\)/);
});

test('yayın kaydı: şifreli HLS (AES-128) parçalar kayıt için çözülür, oynatıcıya giden veri değişmez, SAMPLE-AES baştan reddedilir', () => {
  const sniff = oku('StreamSniff.java');
  assert.match(sniff, /static Crypto cryptoFor\(String uri\)/, 'parça için anahtar+IV verilmeli');
  assert.match(sniff, /static void noteKey\(String uri, byte\[\] key\)/, 'oynatıcının anahtar isteği saklanmalı');
  assert.match(sniff, /static boolean isKeyUri/);
  assert.match(sniff, /seqIv\(r\.seq\)/, 'IV yoksa sıra numarasından türetilmeli');
  assert.match(sniff, /SAMPLE-AES\/DRM/, 'çözülemeyen şifreleme baştan söylenmeli');
  assert.match(sniff, /EXTM3U[\s\S]*?off\+\+|b\[off\] == ' '/, 'listenin başındaki boşluk yok sayılmalı');
  const tap = oku('TapDataSource.java');
  assert.match(tap, /Cipher\.getInstance\("AES\/CBC\/NoPadding"\)/, 'parça akış halinde çözülmeli');
  assert.match(tap, /dataSpec\.position == 0/, 'yalnız baştan okunan parça çözülmeli');
  assert.match(tap, /private void finishCrypto\(\)[\s\S]*?complete[\s\S]*?total % 16 == 0/, 'dolgu yalnız tam okunan parçada ayıklanmalı');
  assert.match(tap, /noteList\(t, t\.length, /, 'liste adresi (göreli yolların tabanı) bildirilmeli');
  assert.match(tap, /StreamSniff\.noteKey\(keyUri/);
  // çözülmüş veri yalnız tanıma/kayda gider; read() tamponu oynatıcıya olduğu gibi döner
  assert.doesNotMatch(tap, /System\.arraycopy\([^;]*buffer, offset/, 'oynatıcıya verilen tampon değiştirilmemeli');
  // tanılama: tanınmayan yayında dosya adı/tür/boyut gösterilir, ama adresin kullanıcı/şifre bölümleri asla
  assert.match(tap, /StreamSniff\.noteMedia\(k, head, headLen, desc\)/, 'istek tanımı tanıma sonucuyla birlikte saklanmalı');
  assert.match(tap, /StreamSniff\.noteError\(e\)/, 'yutulan iç hata tanılamaya yazılmalı');
  assert.match(sniff, /path\.substring\(path\.lastIndexOf\('\/'\) \+ 1\)/, 'yalnız dosya adı gösterilmeli (yolun kalanında kullanıcı/şifre olabilir)');
});

test('indirme: küçük API istekleri (fast) büyük indirmelerden ayrı havuzda çalışır ve kapanışta durdurulur', () => {
  assert.match(kaynak, /ExecutorService apiIo = apiPool\(\)/);
  assert.ok(Number(/API_THREADS = (\d+)/.exec(kaynak)[1]) >= 6, 'yanıt vermeyen birkaç kaynak bütün küçük istekleri bekletmemeli');
  assert.match(kaynak, /call\.getBoolean\("fast", false\)[\s\S]{0,120}apiIo\.execute\(\(\) -> fastDownload\(/);
  assert.match(kaynak, /apiIo\.shutdownNow\(\)/);
});

test('küçük istek: metin yanıtı köprüden döner, sıkıştırılmış/büyük yanıt dosyayla; sistem istemcisi yedek; bağlantılar paylaşılır', () => {
  const m = kaynak.match(/private void fastDownload\([\s\S]*?\n    }\n/);
  assert.ok(m, 'fastDownload yok');
  assert.match(m[0], /0x1f[\s\S]*0x8b/, 'gzip dosyası metin sayılmamalı');
  assert.match(m[0], /n < head\.length && !gz/);
  assert.match(m[0], /res\.close\(\)/, 'yanıt her durumda kapatılmalı (bağlantı sızmasın)');
  assert.match(m[0], /Http\.tryLegacy\(e\)/);
  const http = oku('Http.java');
  assert.match(http, /COMPATIBLE_TLS, ConnectionSpec\.CLEARTEXT/, 'eski TLS ve http adresleri açılmalı');
  assert.match(http, /new ConnectionPool\(/);
  assert.match(oku('ImageCache.java'), /try \(Response c = Http\.get\(url, h\)\)/, 'görsel yanıtı kapatılmalı');
});

test('oynatma hatası: sunucunun HTTP durum kodu hata zincirinden okunup hem tek oynatıcıya hem çoklu ekrana iletilir', () => {
  assert.match(kaynak, /private static int httpStatusOf\(Throwable error\)[\s\S]{0,400}InvalidResponseCodeException\) t\)\.responseCode/);
  const n = (kaynak.match(/int http = httpStatusOf\(error\);\s*if \(http > 0\) o\.put\("http", http\);/g) || []).length;
  assert.equal(n, 2, 'tek oynatıcı ve çoklu ekran hata olayları HTTP kodunu taşımalı');
});

test('ses/altyazı izleri dil kodunu (lang) verir; dil tercihi iz adına bağlı kalmaz', () => {
  assert.ok(/o\.put\("lang",\s*f\.language == null \? "" : f\.language\)/.test(kaynak), 'getTracks iz nesnesine lang konmalı');
});

test('hatırlatıcı bildirimi plan.note varsa metni doğrudan kullanır (abonelik bitiş uyarısı)', () => {
  const notifier = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../android/app/src/main/java/com/koruk/iptv/Notifier.java'), 'utf8');
  assert.ok(/optString\("note", ""\)/.test(notifier), 'Notifier.reminder plan.note okumalı');
});

test('canlı yayın: tampon eşikleri canlıda sınırlı, görüntü donma bekçisi çalışıyor, uyumlu mod TS ayrıştırmasını genişletiyor', () => {
  // canlı yayın gerçek hızda gelir: başlama/yeniden başlama tamponu sınırlanmazsa her takılma uzun donar (JS bekçisi 7 sn'de yayını baştan açar)
  assert.match(kaynak, /loadControlFor\(String level, boolean live\)/);
  assert.match(kaynak, /if \(live\) \{\s*start = Math\.min\(start, 2500\);\s*resume = Math\.min\(resume, 3000\);/);
  assert.match(kaynak, /loadControlFor\((?:buffer|effectiveBuffer), live\)/);
  // bekçi her saniye (tick) çağrılır, kare sayacı ilerlemezse VIDEO_FROZEN bildirir ve uyumlu modu açar
  assert.match(kaynak, /emitTime\(\);\s*watchVideo\(\);/);
  assert.match(kaynak, /private void watchVideo\(\)[\s\S]*?renderedOutputBufferCount[\s\S]*?compat = true;[\s\S]*?"VIDEO_FROZEN"[\s\S]*?notifyListeners\("error"/);
  // sabit resimli (düşük kare hızlı) yayınlar ve duraklatılmış/arka plandaki oynatıcı donmuş sayılmaz
  assert.match(kaynak, /frameRate < 2f/);
  assert.match(kaynak, /!p\.isPlaying\(\)/);
  assert.match(kaynak, /getWindowVisibility\(\) != View\.VISIBLE/);
  // uyumlu mod: yazılım çözücü başta + TS erişim birimi/anahtar kare ayrıştırması geniş; varsayılan modda ayar yok
  assert.match(kaynak, /"software"\.equals\(decoderMode\) \? SOFTWARE_FIRST[\s\S]*?"hardware"\.equals\(decoderMode\) \? HARDWARE_FIRST[\s\S]*?compatMode \? SOFTWARE_FIRST_SD/);
  assert.match(kaynak, /if \(compatMode\) extractors\.setTsExtractorFlags\(DefaultTsPayloadReaderFactory\.FLAG_DETECT_ACCESS_UNITS \| DefaultTsPayloadReaderFactory\.FLAG_ALLOW_NON_IDR_KEYFRAMES\)/);
  assert.match(kaynak, /new DefaultMediaSourceFactory\(base, extractors\)/);
  // aynı yayına yeniden bağlanmada (keepRec) uyumlu mod sürer; başka yayına geçince kapanır
  assert.match(kaynak, /if \(!keepRec\) compat = false;/);
  // iç yeniden kurulumlar canlı bilgisini korur (progressive .ts için Media3 canlı olduğunu bilmez)
  assert.equal((kaynak.match(/startPlayback\(curUrl, lastMime, pos, lastHeaders, lastBuffer, true, lastLive, false\)/g) || []).length, 6); // setDecoder, setSoftAudio, gece modu, diyalog, performans, çözücü yolu
  assert.equal((kaynak.match(/\(lastLive \|\| player\.isCurrentMediaItemLive\(\)\) \? 0L/g) || []).length, 7);
  // JS'ten gelen bayraklar okunuyor
  assert.match(kaynak, /optBoolean\("live", false\)/);
  assert.match(kaynak, /optBoolean\("compat", false\)/);
});

test('canlı yayın teşhisi: çözücü adı, hata zinciri ve çizilen kare Yayın bilgisine ve hata olaylarına konur', () => {
  // çözücü adı Media3'ten (ana oynatıcıya da çoklu ekrandaki gibi dinleyici takılır) ve her oynatıcı kurulumunda sıfırlanır
  assert.match(kaynak, /private volatile String videoDecoder = "";/);
  assert.match(kaynak, /if \(!reuse\) videoDecoder = "";[\s\S]*?if \(!reuse\) \{\s*player = buildExo\(headers, true, loadControlFor\(effectiveBuffer, live\), true, true, compat\);\s*playerSig = sig;\s*attachPlayerListeners\(\);\s*\}/, 'çözücü adı yalnız yeni kurulan oynatıcıda sıfırlanır ve dinleyiciler o zaman bağlanır');
  assert.match(kaynak, /private void attachPlayerListeners\(\) \{\s*player\.addAnalyticsListener\(new AnalyticsListener\(\) \{[\s\S]*?onVideoDecoderInitialized\(AnalyticsListener\.EventTime eventTime, String decoderName, long initializedTimestampMs, long initializationDurationMs\) \{\s*videoDecoder = decoderName == null \? "" : decoderName;/);
  // hata olayı: HTTP kodu + neden zinciri + çözücü; donma olayı: çizilen kare sayısı + çözücü; getStats: çözücü
  assert.match(kaynak, /o\.put\("cause", causeOf\(error\)\);\s*if \(!videoDecoder\.isEmpty\(\)\) o\.put\("decoder", videoDecoder\);/);
  assert.match(kaynak, /o\.put\("message", "VIDEO_FROZEN"\);[\s\S]*?o\.put\("rendered", r\);[\s\S]*?o\.put\("decoder", videoDecoder\);/);
  assert.match(kaynak, /o\.put\("frozen", true\)/, 'donma olayı JS yeniden bağlanma yöneticisine frozen bayrağı taşımalı');
  assert.match(kaynak, /o\.put\("compat", compat\);\s*if \(!videoDecoder\.isEmpty\(\)\) o\.put\("decoder", videoDecoder\);/);
  assert.match(kaynak, /private static String causeOf\(Throwable error\) \{[\s\S]*?getClass\(\)\.getSimpleName\(\)/);
});

test('Android performans tanılaması RAM, CPU, Android sürümü ve donanım video çözücülerini raporlar', () => {
  assert.match(kaynak, /result\.put\("totalRamMb", totalRamMb\)/);
  assert.match(kaynak, /result\.put\("availableRamMb", availableRamMb\)/);
  assert.match(kaynak, /result\.put\("lowRamDevice", lowRamDevice\)/);
  assert.match(kaynak, /result\.put\("maxHeapMb", Runtime\.getRuntime\(\)\.maxMemory\(\)/);
  assert.match(kaynak, /am\.isLowRamDevice\(\)/);
  assert.match(kaynak, /result\.put\("memoryClassMb", am != null \? am\.getMemoryClass\(\) : 0\)/);
  assert.match(kaynak, /result\.put\("cores", Runtime\.getRuntime\(\)\.availableProcessors\(\)\)/);
  assert.match(kaynak, /result\.put\("androidSdk", Build\.VERSION\.SDK_INT\)/);
  assert.match(kaynak, /result\.put\("androidVersion", Build\.VERSION\.RELEASE/);
  assert.match(kaynak, /new android\.media\.MediaCodecList\(\s*android\.media\.MediaCodecList\.REGULAR_CODECS\)/);
  assert.match(kaynak, /result\.put\("videoDecoders", videoDecoders\)/);
  assert.match(kaynak, /result\.put\("maxMultiScreens", maxMultiScreens\(\)\)/, "tanılama ekran sınırını da göstermeli");
  assert.match(kaynak, /for \(Slot slot : slots\.values\(\)\) if \(slot\.player != null\) applyVideoLimits\(slot\.player, true\)/, "profil değişikliği açık çoklu ekranlara uygulanmalı");
  assert.match(kaynak, /private long availableRamMb\(\)[\s\S]*?am\.getMemoryInfo\(info\)[\s\S]*?info\.availMem/ , "anlık boş RAM ölçülmeli");
  assert.match(kaynak, /if \(available < 350\) return 1;[\s\S]*?if \(available < 1200\) return Math\.min\(profileLimit, 4\)/, "bellek baskısında eşzamanlı ekran sayısı azaltılmalı");
  assert.match(kaynak, /result\.put\("availableRamMb", availableRamMb\(\)\)/, "anlık boş RAM tanılamada gösterilmeli");
});

test('yazılım ses çözücüsü: varsayılan kapalı, ayardan açılır; çökme koruması bayrağı yazılır, sağlıklı oynayınca/bırakılınca silinir, açılışta çözücüyü kapatır', async () => {
  const pl = nativePlugin('IptvPlayer', { Capacitor: { isNativePlatform: () => true, nativePromise() {}, addListener() {} } });
  assert.match(kaynak, /public void setSoftAudio\(/, 'setSoftAudio Java\'da yok');
  assert.match(kaynak, /public void getSoftAudio\(/, 'getSoftAudio Java\'da yok');
  assert.equal(typeof pl.setSoftAudio, 'function', 'setSoftAudio köprüde yok');
  assert.equal(typeof pl.getSoftAudio, 'function', 'getSoftAudio köprüde yok');
  assert.match(kaynak, /private volatile boolean softAudio = false;/, 'çözücü varsayılan kapalı olmalı');
  assert.match(kaynak, /softExt \? DefaultRenderersFactory\.EXTENSION_RENDERER_MODE_ON : DefaultRenderersFactory\.EXTENSION_RENDERER_MODE_OFF/, 'kapalıyken eklenti hiç yüklenmemeli');
  // çoklu ekran kutuları (ses odağı istemeyen) çözücüyü kullanmaz: bayrak yalnız ana oynatıcıda yönetilir
  assert.match(kaynak, /final boolean softExt = softAudio && audioFocus;/);
  // Jellyfin paketindeki deneysel FFmpeg video çözücüsü Media3 1.3.1'de olmayan bir yöntemi çağırıp uygulamayı düşürüyordu: eklenti yalnız ses için yüklenmeli
  const fab = kaynak.match(/private class IptvRenderersFactory extends DefaultRenderersFactory \{[\s\S]*?\n    \}\n/);
  assert.ok(fab, 'IptvRenderersFactory bulunmalı');
  assert.match(fab[0], /protected void buildVideoRenderers\(/, 'video çözücü kurulumu geçersiz kılınmalı');
  assert.match(fab[0], /super\.buildVideoRenderers\(context, EXTENSION_RENDERER_MODE_OFF,/, 'video için eklenti kipi hep kapalı olmalı');
  assert.ok(!/new DefaultRenderersFactory\(/.test(kaynak), 'düz DefaultRenderersFactory kullanılmamalı (video eklentisi yüklenir)');
  // bayrak oynatıcı kurulmadan ÖNCE yazılır, commit ile (çökmeden önce diske ulaşmalı)
  const k = kaynak.indexOf('if (softExt) softAudioTrying(true);');
  assert.ok(k > 0 && k < kaynak.indexOf('player = buildExo(headers, true'), 'bayrak buildExo\'dan önce yazılmalı');
  assert.match(kaynak, /putBoolean\("trying", on\)\.commit\(\)/, 'bayrak commit ile yazılmalı');
  assert.match(kaynak, /state == Player\.STATE_READY && softAudioTryingNow[\s\S]*?postDelayed\(softAudioOk, 12000\)/, 'sağlıklı oynama 12 sn sonra bayrağı silmeli');
  const rel = kaynak.match(/private void releasePlayer\(\) \{[\s\S]*?\n    \}/);
  assert.ok(rel && /softAudioTrying\(false\)/.test(rel[0]), 'düzgün bırakılınca bayrak silinmeli');
  const load = kaynak.match(/public void load\(\) \{[\s\S]*?softAudioCrashed = sa\.getBoolean\("crashed", false\);/);
  assert.ok(load, 'load() çözücü durumunu okumalı');
  assert.match(load[0], /getBoolean\("trying", false\)[\s\S]*?putBoolean\("on", false\)[\s\S]*?putBoolean\("crashed", true\)/, 'bayrak kalmışsa çözücü kapatılmalı');
  assert.match(load[0], /if \(!softAudioChecked\)/, 'denetim süreç başına bir kez olmalı (etkinlik yeniden kurulunca yanlış alarm olmasın)');
  const app = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../www/js/app.js'), 'utf8');
  assert.match(app, /nativePlugin\.getSoftAudio\(\)\.then/, 'açılışta yerel durum okunmalı');
  assert.ok(!/nativePlugin\.setSoftAudio\(\{ on: store\.pref/.test(app), 'JS açılışta yerele geri yazmamalı (çökme döngüsü olur)');
});

// ---- görsel önbelleği ----
test('görsel önbelleği: WebView istemcisi bağlı, yalnız dış adresli görsel istekleri önbelleğe girer, önden indirme yalnız ölçüsüz ağda', () => {
  const act = oku_('MainActivity.java');
  assert.ok(/ImageCache\.init\(/.test(act) && /setWebViewClient\(new ImageWebViewClient\(/.test(act), 'MainActivity görsel önbelleğini ve istemciyi kurmuyor');
  const istemci = oku_('ImageWebViewClient.java');
  assert.ok(/extends BridgeWebViewClient/.test(istemci) && /super\.shouldInterceptRequest\(view, request\)/.test(istemci), 'Capacitor istemcisi korunmalı (yerel dosyalar ona ait)');
  const ic = oku_('ImageCache.java');
  assert.ok(/equalsIgnoreCase\(r\.getMethod\(\)\)/.test(ic) && /"GET"/.test(ic), 'yalnız GET istekleri');
  assert.ok(/host\.equals\("localhost"\)/.test(ic), 'uygulamanın kendi (localhost) dosyalarına karışılmamalı');
  assert.ok(/startsWith\("image\/"\)/.test(ic), 'yalnız Accept: image/* istekleri');
  assert.ok(/header\(h, "Range"\) != null/.test(ic), 'Range isteklerine karışılmamalı');
  assert.ok(/getCacheDir\(\)/.test(ic), 'önbellek sistem önbellek klasöründe durmalı (Android yer açabilsin)');
  assert.ok(/MAX_BYTES/.test(ic) && /MAX_ITEM/.test(ic) && /TTL_MS/.test(ic), 'boyut ve süre sınırları');
  assert.ok(/createTempFile\("dl_"/.test(ic), 'geçici dosya öneki en az 3 karakter');
  assert.ok(/new Semaphore\(\d\)/.test(ic) && /GATE\.acquireUninterruptibly\(\);\s*try \{[\s\S]*?fetch\([\s\S]*?\} finally \{\s*GATE\.release\(\)/.test(ic), 'eşzamanlı indirme sınırlı olmalı, izin her durumda geri verilmeli (aksi halde görseller sonsuza dek bekler)');
  assert.ok(/KNOWN\.put\(key, ext\)/.test(ic) && /KNOWN\.clear\(\)/.test(ic), 'bellek içi dizin indirmede dolar, temizlemede boşalır');
  assert.ok(!/String\.format\(/.test(ic), 'anahtar üretiminde her bayt için String.format çağrılmamalı (TV kutusunda yavaş)');
  assert.ok(/return null;/.test(ic) && /catch \(Throwable t\) \{\s*return null;/.test(ic), 'indirilemezse null: WebView görseli kendisi dener');
  const warm = kaynak.match(/public void warmImages\([\s\S]*?\n    }\n/);
  assert.ok(warm && /unmeteredNet\(\)/.test(warm[0]), 'önden indirme ölçülü ağda çalışmamalı');
  assert.ok(/isActiveNetworkMetered\(\)/.test(kaynak), 'ölçüsüz ağ denetimi');
});

// ---- TV eşleştirme QR kodu ----
test('QR eşleştirme: tarayıcı yöntemi köprüde, bağımlılık ve manifest tanımlı, vazgeçme/yokluk ayrı bildirilir', () => {
  const m = kaynak.match(/public void scanQr\([\s\S]*?\n    }\n/);
  assert.ok(m, 'scanQr yöntemi yok');
  assert.ok(/GmsBarcodeScanning\.getClient\(act, opts\)/.test(m[0]) && /FORMAT_QR_CODE/.test(m[0]), 'yalnız QR biçimi, Google kod tarayıcısı');
  assert.ok(/addOnCanceledListener/.test(m[0]) && /o\.put\("text", ""\)/.test(m[0]), 'vazgeçilirse boş metin (hata değil)');
  assert.ok(/call\.reject\("unavailable"\)/.test(m[0]), 'tarayıcı yoksa reddedilir: JS kodu elle girdirir');
  const gradle = readFileSync(join(androidDizin, '../../build.gradle'), 'utf8');
  assert.ok(/play-services-code-scanner:\d/.test(gradle), 'kod tarayıcı bağımlılığı');
  const manifest = readFileSync(join(androidDizin, 'AndroidManifest.xml'), 'utf8');
  assert.ok(/com\.google\.mlkit\.vision\.DEPENDENCIES/.test(manifest), 'tarayıcı modülü önceden indirilsin');
  assert.ok(!/android\.permission\.CAMERA/.test(manifest), 'kamera izni gerekmez (Google tarayıcısı kendi arayüzünü kullanır)');
});

test('Google Play şartları: hedef SDK 36+, ön plan hizmetleri Android 15 süre sınırında durur', () => {
  const vars = readFileSync(join(kok, 'android/variables.gradle'), 'utf8');
  assert.ok(Number(/targetSdkVersion = (\d+)/.exec(vars)[1]) >= 36, 'Play yeni uygulama ve güncellemelerde API 36 hedefi ister');
  assert.ok(Number(/compileSdkVersion = (\d+)/.exec(vars)[1]) >= 36);
  for (const f of ['RecordService.java', 'DownloadService.java']) {
    const kod = readFileSync(join(kok, 'android/app/src/main/java/com/koruk/iptv/', f), 'utf8');
    assert.match(kod, /@Override\s+public void onTimeout\(int startId, int fgsType\) \{[\s\S]*?stopSelf\(\);/, f + ': dataSync süre sınırında hizmet durmalı (yoksa çöker)');
  }
  const cfg = JSON.parse(readFileSync(join(kok, 'capacitor.config.json'), 'utf8'));
  assert.equal(cfg.plugins.SystemBars.insetsHandling, 'disable', 'Capacitor 8 kenar boşluğunu kendisi yönetmemeli: uygulama tam ekran ve çentiği kendi yönetiyor');
});

test('Google Play abonelikleri: Billing yalnız Play sürümünde, doğrudan APK\'da boş uygulama; arayüz köprüsü tam', () => {
  const gradle = readFileSync(join(kok, 'android/app/build.gradle'), 'utf8');
  const surum = /playImplementation "com\.android\.billingclient:billing:(\d+)\./.exec(gradle);
  assert.ok(surum && Number(surum[1]) >= 8, 'Play, Billing Library 8 ve üstünü ister; yalnız play sürümüne eklenmeli');
  assert.ok(!/^\s*implementation "com\.android\.billingclient/m.test(gradle), 'doğrudan APK Billing kitaplığı taşımaz');
  const dizin = join(kok, 'android/app/src');
  const play = readFileSync(join(dizin, 'play/java/com/koruk/iptv/PlayBilling.java'), 'utf8');
  const direkt = readFileSync(join(dizin, 'direct/java/com/koruk/iptv/PlayBilling.java'), 'utf8');
  assert.ok(!/com\.android\.billingclient/.test(direkt), 'doğrudan sürüm Billing sınıflarına dokunmamalı (derlenmez)');
  assert.match(play, /enableAutoServiceReconnection\(\)/);
  assert.match(play, /PendingPurchasesParams/, 'parametresiz enablePendingPurchases() 8.0\'da kaldırıldı');
  assert.match(play, /acknowledgePurchase\(/, '3 gün içinde onaylanmayan abonelik Play tarafından iade edilir');
  assert.match(play, /PurchaseState\.PURCHASED/, 'bekleyen ödeme üyelik açmamalı');
  assert.ok(!/includeSuspendedSubscriptions/.test(play), 'askıya alınmış abonelik erişim vermez');
  for (const yontem of ['products', 'state', 'buy', 'manage']) {
    assert.match(play, new RegExp('void ' + yontem + '\\('), 'play: ' + yontem);
    assert.match(direkt, new RegExp('void ' + yontem + '\\('), 'direct: ' + yontem);
  }
  for (const m of ['billingProducts', 'billingState', 'billingBuy', 'billingManage']) {
    assert.match(kaynak, new RegExp('public void ' + m + '\\('), 'eklenti: ' + m);
    assert.match(readFileSync(join(kok, 'www/js/bridge.js'), 'utf8'), new RegExp(m + ": call\\('" + m + "'\\)"), 'köprü: ' + m);
  }
  const app = readFileSync(join(kok, 'www/js/app.js'), 'utf8');
  assert.match(app, /setBillingReady\(isPlay\(\)\)/, 'üyelik kilitleri yalnız Play sürümünde açılır');
});


test('müzik etiketleri: köprü, eklenti ve yerel sınıf birlikte; oynatma listeleri şarkı sayılmaz', () => {
  const kok = join(dirname(fileURLToPath(import.meta.url)), '..');
  const lib = readFileSync(join(kok, 'android/app/src/main/java/com/koruk/iptv/MediaLibrary.java'), 'utf8');
  assert.match(kaynak, /public void libTags\(/, 'eklenti: libTags');
  assert.match(readFileSync(join(kok, 'www/js/bridge.js'), 'utf8'), /libTags: call\('libTags'\)/, 'köprü: libTags');
  assert.match(lib, /static JSONObject tags\(Context c, Uri uri\)/, 'etiket okuyucu');
  assert.match(lib, /getEmbeddedPicture\(\)/, 'gömülü kapak');
  assert.match(lib, /m3u8\?\|pls/, 'yerel taramada oynatma listeleri elenir');
});

test('kalite tavanı: otomatik modda donanım çözücüye göre (RAM değil), takılınca kademe iner; elle profil ve çoklu ekran RAM sınıfında kalır', () => {
  assert.match(kaynak, /private int capHeight\(boolean multi\) \{[\s\S]*?if \(multi \|\| !"auto"\.equals\(performanceMode\)\) return ram;[\s\S]*?int dec = decoderCapHeight\(\);[\s\S]*?Math\.min\(1080, dec\)[\s\S]*?adaptStep/, 'otomatik tavan çözücü sınırından gelmeli');
  assert.match(kaynak, /int ram = "low"\.equals\(activePerformance\) \? 480 : "balanced"\.equals\(activePerformance\) \? 720 : 1080;/, 'RAM sınıfı tavanı korunmalı');
  assert.match(kaynak, /private static boolean softwareDecoder[\s\S]*?isSoftwareOnly\(\)/, 'yazılım çözücüler sayılmamalı');
  assert.match(kaynak, /vc\.areSizeAndRateSupported\(1920, 1080, 30\)[\s\S]*?areSizeAndRateSupported\(1280, 720, 30\)[\s\S]*?areSizeAndRateSupported\(854, 480, 30\)/, 'tavan çözücünün gerçek yeteneğinden okunmalı');
  assert.match(kaynak, /\.setMaxVideoSize\(widthForHeight\(height\), height\)/);
  assert.match(kaynak, /result\.put\("maxVideo", capHeight\(false\) \+ "p"\)/, 'ayar ekranı gerçek tavanı göstermeli');
  assert.match(kaynak, /result\.put\("decoderCap", decoderCapHeight\(\)\)[\s\S]*?result\.put\("adaptStep", adaptStep\)/, 'tanılama çözücü sınırını ve basamağı göstermeli');
});

test('otomatik kalite basamağı: düşen kare ölçülür, yalnız çok sürümlü yayında ve açılıştan sonra tavan iner; sorunsuzca geri açılır; elle profil seçilince sıfırlanır', () => {
  assert.match(kaynak, /public void onDroppedVideoFrames\(AnalyticsListener\.EventTime eventTime, int droppedFrames, long elapsedMs\) \{\s*noteDroppedFrames\(droppedFrames, elapsedMs\);/);
  assert.match(kaynak, /private void noteDroppedFrames[\s\S]*?!"auto"\.equals\(performanceMode\)[\s\S]*?now - playStartedAt < 8000[\s\S]*?dropMs < 4000[\s\S]*?fps < 5\.0 \|\| videoVariants\(player\) < 2 \|\| capHeight\(false\) <= 480[\s\S]*?adaptStep\+\+[\s\S]*?applyVideoLimits\(player\)[\s\S]*?"qualityNotice"/);
  assert.match(kaynak, /if \(adaptStep > 0 && nowMs - adaptStepAt > 20 \* 60 \* 1000L\) \{ adaptStep--;[\s\S]*?playStartedAt = nowMs;/, 'sorunsuz 20 dk sonra tavan geri açılmalı');
  assert.match(kaynak, /performanceMode = mode;\s*adaptStep = 0;/, 'elle profil seçilince basamak sıfırlanmalı');
  assert.match(kaynak, /private void checkDecoderLimit\(VideoSize size\)[\s\S]*?hardwareDecodes\(f != null \? f\.sampleMimeType : null[\s\S]*?limitUrl = curUrl;[\s\S]*?o\.put\("kind", "limit"\)/);
  assert.match(kaynak, /applyAutoFrameRate\(\);\s*emitVideoSize\(\);\s*checkDecoderLimit\(size\);/, 'çözücü sınırı video boyutu bilinince denetlenmeli');
});

test('oynatıcı yeniden kullanımı: yalnız başka içeriğe geçişte ve kurulum özeti aynıysa; yeniden bağlanma, hata ve 30 geçiş sonrası baştan kurulur', () => {
  assert.match(kaynak, /final boolean reuse = player != null && !keepRec && \(resumed \|\| !url\.equals\(curUrl\)\) && sig\.equals\(playerSig\) && reuseCount < 30 && player\.getPlayerError\(\) == null;/);
  assert.match(kaynak, /private String playerSignature\(JSObject headers, String effectiveBuffer, boolean live\) \{[\s\S]*?effectiveBuffer \+ "\|" \+ live[\s\S]*?headers\.toString\(\)[\s\S]*?procs[\s\S]*?compat[\s\S]*?decoderMode[\s\S]*?softAudio[\s\S]*?audioOnly/, 'özet, kurulumda sabitlenen her ayarı içermeli');
  assert.match(kaynak, /if \(reuse\) \{\s*reuseCount\+\+;[\s\S]*?player\.stop\(\);[\s\S]*?delayProc\.setDelayMs\(audioDelayMs\)[\s\S]*?nightProc\.setLevel\(nightLevel\)[\s\S]*?dialogProc\.setOn\(dialogOn\)[\s\S]*?player\.setVolume\(1f\);[\s\S]*?player\.setRepeatMode\(Player\.REPEAT_MODE_OFF\);[\s\S]*?setTrackSelectionParameters\(new TrackSelectionParameters\.Builder\(getContext\(\)\)\.build\(\)\)[\s\S]*?\} else \{\s*reuseCount = 0;\s*releasePlayer\(\);\s*\}/, 'yeniden kullanımda durum sıfırlanmalı, aksi halde eski oynatıcı bırakılmalı');
  assert.match(kaynak, /if \(reuse \|\| speedReq != 1f\) player\.setPlaybackSpeed\(speedReq\);/, 'yeniden kullanılan oynatıcıda önceki hız taşınmamalı');
});

test('yayın durdurma arayüzü bekletmez: çözücü oynatma iş parçacığında kapanır, oynatıcı sonra bırakılır ya da yeni yayına devredilir', () => {
  const stop = kaynak.match(/public void stop\(final PluginCall call\) \{[\s\S]*?\n    \}/)[0];
  assert.match(stop, /closePlayer\(\);/);
  assert.doesNotMatch(stop, /releasePlayer|\.release\(\)/, 'stop içinde bekleten bırakma olmamalı');
  const close = kaynak.match(/private void closePlayer\(\) \{[\s\S]*?\n    \}/)[0];
  assert.match(close, /player = null;\s+closing = p;[\s\S]*?p\.stop\(\);\s+p\.createMessage\(\(type, payload\) -> main\.post\(\(\) -> finishClose\(p\)\)\)\.send\(\);/);
  assert.match(close, /main\.postDelayed\(\(\) -> finishClose\(p\), 3000\)/, 'ileti gelmezse de bırakılır');
  assert.match(kaynak, /private void finishClose\(ExoPlayer p\) \{\s+if \(closing != p\) return;/);
  assert.match(kaynak, /final boolean resumed = player == null && closing != null;/);
  assert.match(kaynak, /ExoPlayer old = player != null \? player : closing;/, 'uygulama kapanırken kapanmakta olan oynatıcı da bırakılır');
});

test('Amlogic çözücü takılması: yollar aynı yayında sırayla denenir, çalışan hatırlanır, öteki cihazlar etkilenmez', () => {
  const lv = oku('LiveVideoRenderer.java');
  // yalnız Amlogic çözücüsünde ve birkaç kare çizip durunca; ötekilerde eski süreler
  assert.match(kaynak, /final boolean aml = lv != null && r < STUCK_FRAMES && LiveVideoRenderer\.isAmlogic\(videoDecoder\);/);
  assert.match(kaynak, /if \(\(aml \|\| !pathKept\) && nextPath\([\s\S]*?\)\) return;\s*compat = true;/, 'yollar bitmeden JS yeniden bağlanması başlamamalı');
  // her yol bir yayında en çok bir kez: sonsuz döngü olmaz
  assert.match(kaynak, /while \(pathTried < LiveVideoRenderer\.PATHS - 1\) \{\s*pathTried\+\+;/);
  assert.match(kaynak, /if \(!keepRec\) \{ \/\/ çözücü yolları[\s\S]*?pathTried = 0;\s*pathKept = true;/, 'yalnız başka yayına geçince baştan denenir');
  assert.match(kaynak, /if \(!pathKept\) \{\s*decPath\.set\(kind, pathFrom\);/, 'hiçbiri çalışmazsa eski yola dönülür');
  // çalıştığı görülmeden yazılmaz; yayın türüne göre ayrı tutulur (düz yayın etkilenmesin)
  assert.match(kaynak, /if \(!pathKept && lv != null && r >= GOOD_FRAMES\) keepPath\(lv\.kind\(\)\);/);
  assert.match(kaynak, /putInt\("path" \+ kind, decPath\.get\(kind\)\)\.apply\(\)/);
  // çözücü ayarı yalnız Amlogic'te değişir
  assert.match(lv, /if \(opening == null \|\| !isAmlogic\(opening\.name\)\) return m;/);
  assert.match(lv, /if \(all\.isEmpty\(\) \|\| !isAmlogic\(all\.get\(0\)\.name\) \|\| host\.pathFor\(kindOf\(f\)\) != PATH_SOFT\) return all;/);
  const pathNames = kaynak.match(/PATH_NAMES = \{([^}]*)\}/)[1].split(',').length;
  assert.equal(pathNames, Number(lv.match(/PATHS = (\d+);/)[1]), 'her yolun adı olmalı');
  // çoklu ekran kutuları Media3'ün kendi çözücü katmanını kullanır
  assert.match(kaynak, /if \(host == null\) \{\s*super\.buildVideoRenderers\(context, EXTENSION_RENDERER_MODE_OFF,/);
});

test('TV’de görüntü doğrudan video katmanında (SurfaceView), telefonda ve çoklu ekranda arayüz katmanında; ayar değişince görünüm yenilenir', () => {
  const direct = readFileSync(join(androidDizin, 'res/layout/iptv_player_direct.xml'), 'utf8');
  const ui = readFileSync(join(androidDizin, 'res/layout/iptv_player_view.xml'), 'utf8');
  assert.match(direct, /surface_type="surface_view"/);
  assert.match(ui, /surface_type="texture_view"/);
  assert.equal(direct.replace('surface_view', 'texture_view'), ui, 'iki yerleşim yalnız yüzey türünde ayrılmalı');
  assert.match(kaynak, /return !uiLayer && tvDevice\(getContext\(\)\);/);
  assert.match(kaynak, /if \(playerView != null && viewDirect != wantDirect\(\)\) dropView\(\);[\s\S]*?final boolean reuse/, 'görünüm değişimi oynatıcı seçilmeden önce olmalı');
  assert.match(kaynak, /private void dropView\(\) \{\s*releasePlayer\(\);/);
  assert.match(readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../www/js/bridge.js'), 'utf8'), /setVideoLayer: call\('setVideoLayer'\)/);
});
