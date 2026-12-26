# Mimari

> Durum: hedef mimari taslağı; Expo iskeleti mevcut, gerçek API henüz yok.

## 1. İlkeler

1. **Tek mobil uygulama:** Android + iOS aynı kod tabanı.
2. **Backend tek doğruluk kaynağı:** iş kuralları, yetkiler ve veri Odoo'da kalır.
3. **İnce mobil API:** app Odoo iç alan adlarına değil, sürümlü bir sözleşmeye bağlanır.
4. **Tenant-aware:** uygulama birden fazla Odoo veritabanına bağlanabilir; token tenant'a bağlıdır.
5. **Offline-first:** saha bağlantısı kopabilir; iş durumu ve konum kaydı kaybolmaz.
6. **Geriye uyumluluk:** app eski API sürümleriyle de çalışabilir.

## 2. Katmanlar

```
[Mobil app — Expo/React Native]
        │ HTTPS / JSON (/api/mobile/v1)
        ▼
[Odoo 19 + mobil API modülü]
   ├─ iş (field.operation)
   ├─ sektör modülleri (pest / disinfect / grease duct)
   └─ PostgreSQL + filestore
```

| Katman | Sorumluluk |
|---|---|
| Mobil app | Ekran, offline önbellek, GPS, push, tenant seçimi |
| Odoo mobil API | Mobil sözleşme, token, capability, sync |
| Odoo | İş kuralları, yetkiler, stok, rapor |
| PostgreSQL | Tenant verisi |

## 3. Mobil uygulama yapısı

```
app/                       # expo-router ekranları
  (tabs)/                  # İşlerim, Profil
  job/[id].tsx             # İş detayı
src/
  api/                     # tipler, mock API, query key'leri
  auth/                    # SecureStore + Zustand
  components/              # ortak UI
  theme/                   # renkler, boşluklar
  utils/                   # tarih, etiket, onay
```

### Tenant onboarding

1. Kullanıcı uygulamayı açar.
2. **Sunucu adresi** girilir (`https://...`; şema yazılmazsa `https://` eklenir).
3. **Veritabanı** seçilir/listelenir; liste kapalıysa elle girilir.
4. **Kullanıcı adı + şifre** ile giriş yapılır.
5. Login → token; `bootstrap` ile yetenekler ve marka bilgisi gelir.
6. Local SQLite tenant başına ayrı dosyada açılır.

Adım 3 ve 4 gerçek Odoo'ya gider: `src/api/odoo.ts` sırasıyla
`POST /web/database/list` ve `POST /web/session/authenticate` çağırır
(`list_db = True` gerekir). İş verisi hâlâ mock API'den gelir; gerçek veri
`field_operation_mobile` modülüyle açılacak.

Web build'i Odoo'ya doğrudan gidemez (Odoo CORS başlığı göndermiyor). Bu yüzden
`mobil.truncservis.com` üzerinde `/odoo/` yolu `https://truncservis.com/`
adresine proxy'lenir ve build `EXPO_PUBLIC_ODOO_PROXY=true` ile alınır; uygulama
aynı origin'deki `/odoo` tabanını kullanır. Native build doğrudan girilen URL'ye
gider.

Alternatif: QR/tenant kodu ile URL ve DB otomatik çözülebilir.

### Müşteri domaininden (aynı origin) kurulum

Her müşterinin Odoo'su kendi domaininde olduğu için PWA, merkezi origin ve
`/api/odoo/` proxy'si yerine müşterinin domaininin alt yolundan (`/saha/`)
servis edilebilir (`docs/deploy-customer.md`):

- Build: `EXPO_PUBLIC_SAME_ORIGIN=true`, `BASE_PATH=/saha` (`app.config.js`
  `experiments.baseUrl`'e `EXPO_BASE_URL`'i geçirir).
- `apiBase()` boş döner; tüm Odoo çağrıları sayfanın kendi origin'ine göreli
  gider (`/web/...`). CORS, proxy ve allowlist yoktur.
- Giriş tek adım (e-posta + şifre): `/web/session/authenticate` DB adı
  istediği ve `list_db` üretimde genelde kapalı olduğu için oturum
  `/web/login` formuyla açılır (CSRF token GET `/web/login` HTML'inden okunur;
  Odoo `dbfilter` ile host'un veritabanını kendisi çözer). Ardından
  `/web/session/get_session_info` `uid`, `db`, `name`, `username`'i verir ve
  oturum `verifySession`/`destroySession` ile aynı origin'de yönetilir.
- Adres ve veritabanı adımı gösterilmez; tenant kodu session_info'daki `db`'dir.

### Çok tenant davranışı

- Token tenant veritabanına bağlı.
- Local DB tenant başına ayrı; çıkışta temizlenir.
- Push token tenant bazında kaydedilir; bildirimde tenant ID taşınır.
- Kullanıcı birden fazla tenant'a üyeyse hesap değiştirebilir; veriler karışmaz.

## 4. Kimlik doğrulama

- Login → opak cihaz token'ı.
- DB'de yalnız SHA-256 hash'i; `expires_at`, `revoked`, `device_name`, `platform`, `last_used_at`.
- Şifre değişimi / pasif kullanıcı → token iptali.
- İstekler: `Authorization: Bearer ***
- Token native'de yalnızca `SecureStore`'da; loglarda yok.
- Web önizlemede `localStorage` kullanılır (XSS'e açık). Bu yalnızca dahili önizleme içindir;
  üretim web hedefinde httpOnly cookie veya native uygulama tercih edilmelidir.

## 5. Capability modeli

`GET /bootstrap` yanıtı:

```json
{
  "tenant": {"code": "demo", "name": "Demo", "branding": {}},
  "user": {"id": 12, "name": "Ali", "groups": []},
  "capabilities": [
    "jobs.view",
    "jobs.execute",
    "gps.track"
  ],
  "api_version": "v1",
  "min_app_version": "1.2.0"
}
```

App Odoo grup adlarını bilmez; yalnızca bu listeye göre sekme/aksiyon gösterir.
Sunucu her istekte yetkiyi yeniden doğrular.

Gerçek Odoo girişi (`src/api/odoo.ts`) yetki iddia etmez: `capabilities` boştur.
Oturum, cihazda saklanan işaretle değil Odoo çereziyle ayakta kalır; açılışta
`/web/session/get_session_info` ile doğrulanır, çıkışta `/web/session/destroy`
çağrılır.

## 6. Offline stratejisi

- İşler, sözlükler ve kullanıcı profili önbelleklenir.
- Native'de `expo-sqlite`, web'de `localStorage` anahtar-değer deposu kullanılır.
- Anahtarlar tenant + kullanıcı kapsamlıdır (`saha.<tenant>.<user>.*`); logout ve süresi geçmiş oturum bu kapsamı temizler.
- İş durumu ve konum outbox'a yazılır; bağlantı gelince gönderilir.
- Konum: `expo-location` foreground izni; `GeoPoint` (`lat`, `lng`, `accuracy`, `captured_at`, `source`) iş kaydına yazılır. Taze fix için 30 dk güvenlik tavanı ve **Vazgeç** var; yalnızca 30 dk'dan yeni son bilinen konum yedek olarak kullanılır ve `source: last_known` ile işaretlenir.
- TanStack Query `networkMode: 'always'`; çevrimdışı mutation'lar pause edilmez, offline API'ye düşer.
- `SyncProvider` kuyruğun tamamını işler. Ağ hataları exponential backoff (`nextAttemptAt`) ile bekletilir; 4xx/iş kuralı hataları ayrı “başarısız” listesine alınır ve kuyruğu kilitlemez. Sunucu yazımı başarılıysa cache yazımı best-effort'tur; kota hatası operasyonu `failed` yapmaz. Sunucunun reddettiği operasyonun iyimser cache etkisi geri alınır: kayıt sunucudan yeniden okunur, bekleyen operasyonlar üstüne yeniden uygulanır (`src/offline/reconcile.ts`).
- `OfflineBanner`: bekleyen/başarısız sayısı, `Senkronize et`, `Tekrar dene`, `Temizle`.
- Her mutasyonda `client_uuid` / `Idempotency-Key` (gerçek API için).
- `expected_write_date` ile çakışma; `409` + sunucu kaydı.
- `updated_since` ile delta çekme.

## 7. GPS, push

- **Push:** Expo Notifications; cihaz token'ı tenant bazında saklanır.

## 8. Güvenlik

- TLS zorunlu; HSTS.
- Token yalnız SecureStore'da; loglarda yok.
- DB'de token hash'i; `hmac.compare_digest`.
- Login rate limit; Odoo `_check_credentials` gecikmesi.
- Cihaz listesi + iptal.
- `list_db=False`, `dbfilter`, master password (Odoo tarafı).
- DB portu dışarı kapalı; tenant DB user'ı en az yetki.
- KVKK: konum verisi için aydınlatma, saklama, silme.

## 9. Tema (açık/koyu)

- `src/theme/index.ts` iki palet: `lightColors` / `darkColors`.
- `src/theme/ThemeProvider.tsx` → `AppThemeProvider` + `useTheme()`.
- Mod: `system | light | dark`; seçim `SecureStore` (web’de `localStorage`) ile kalıcı.
- `app.json` → `userInterfaceStyle: "automatic"`; Android için `expo-system-ui`; splash koyu varyant.
- Bileşenler statik renk yerine `useTheme()` + `lightStyles/darkStyles` kullanır.
- Profil ekranında **Sistem / Açık / Koyu** seçimi.
- Web `single` export sonrası `scripts/patch-web-html.mjs` ilk boyama/overscroll arka planını yamalar.

## 10. Dağıtım

- **Android:** EAS Build → AAB → Google Play (iç/closed testing).
- **iOS:** EAS Build → IPA → App Store Connect/TestFlight; uzun vadede unlisted/public App Store.
- **Güncelleme:** EAS Update (JS) + mağaza sürümü (native).
- **Sürüm uyumluluğu:** `min_app_version` ile zorunlu güncelleme; API `v1` sabit.

## 11. Sıradaki adımlar

1. Gerçek API istemcisi (`login`, `jobs`, `jobs/<id>/status`, `gps`).
2. SQLite + outbox + çakışma yönetimi.
3. GPS takibi.
4. Push + EAS Build.