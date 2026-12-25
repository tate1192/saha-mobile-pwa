# Saha Mobile

> Odoo 19 tabanlı saha operasyon backend'i için Expo / React Native istemcisi
> (native + web PWA).
>
> **Durum:** Giriş gerçek Odoo oturumu ile çalışır (çerez tabanlı, Odoo 19);
> iş/form verisi ise hâlâ `rawApi = mockApi` üzerinden demo veridir.
> `/api/mobile/v1` HTTP istemcisi henüz bağlanmadı.

## Hızlı başlangıç

```bash
npm install
npm run web          # web önizleme
# veya
npm run start        # Expo Go / development build
```

Demo giriş:

| Alan | Değer |
|---|---|
| Sunucu adresi | `https://musteri-a.example.com` |
| Veritabanı | `musteri_a` |
| E-posta | `saha@example.com` |
| Şifre | `demo` |

veya doğrudan **Demo olarak gir** butonu.

> Demo butonu ve ön dolu alanlar yalnızca `__DEV__` ya da
> `EXPO_PUBLIC_DEMO_MODE=true` build'de görünür.
>
> İş/form verisi bu sürümde mock API'den gelir; gerçek Odoo'ya giden tek
> katman oturum açma/doğrulama ve kapatmadır. Demo veriler sayfa
> yenilenince sıfırlanır.

## Özellikler

- **Giriş:** iki mod.
  - *Aynı-origin web* (müşterinin kendi Odoo domaininden `/saha/` alt
    yolundan servis edilen build): **tek adım, e-posta + şifre**. Oturum
    `/web/login` formuyla açılır; Odoo veritabanını host'un `dbfilter`'ından
    çözer. Sunucu adresi ve veritabanı sorulmaz.
  - *Merkezi web / native*: sunucu adresi → veritabanı → kullanıcı/şifre
    (`/web/session/authenticate`).

  Oturum Odoo çerezidir; cihazda saklanan `odoo-...` değeri yalnızca yerel
  oturum işaretidir (bearer token değil). Açılışta oturum
  `/web/session/get_session_info` ile doğrulanır (ağ yoksa oturum ve outbox
  korunur), çıkışta `/web/session/destroy` çağrılır. Gerçek Odoo girişi
  yetki iddia etmez: `capabilities` boştur, yetenekler
  `/api/mobile/v1/bootstrap` ile gelecek. Oturum `SecureStore`'da (web'de
  `localStorage`) tutulur.
- **İşlerim:** Bugün / Yaklaşan / Tümü filtreleri, durum rozetleri, öncelik, ekip, adres.
- **İş detayı:** müşteri, adres, harita/yol tarifi, plan, açıklama, bağlı formlar; cihazdan konum alma; **Servise başla** / **İşi bitir**.
- **Formlarım:** Açık / Tamamlanan / Tümü; form merkezli ve işe bağlı formlar.
- **Form detayı:** şema tabanlı pest / dezenfeksiyon / yağlı kanal alanları; satır ekleme; cihazda çizilen müşteri/personel imzası (PNG); kamera/galeriden fotoğraf; **Kaydet**, **Formu tamamla**, **Formu kapat**.
- **Profil:** tenant, yetenekler, sürüm, API modu, çıkış.
- **Karanlık mod:** sistem temasını izler veya Profil’den **Sistem / Açık / Koyu** seçilir; seçim hatırlanır.
- **Offline:** kullanıcı/tenant kapsamlı önbellek (native SQLite, web localStorage); logout’ta temizlenir. Durum/form/imza/fotoğraf/konum işlemleri outbox’a alınır; bağlantı gelince otomatik senkronize olur. Kalıcı hatalar ayrı “başarısız” listesine düşer; Tekrar dene/Temizle. Reddedilen (failed) operasyonun iyimser cache etkisi sunucu kaydından yeniden kurulur (`src/offline/reconcile.ts`), bekleyen diğer operasyonlar üstüne sırayla uygulanır. Form başına 6 foto sınırı, blob bütçesi ve yetim blob süpürgesi vardır.

## Ekranlar

> Mock verilerle alınmıştır.

<p>
  <img src="docs/screenshots/login.png" width="210" alt="Giriş" />
  <img src="docs/screenshots/jobs.png" width="210" alt="İşlerim" />
  <img src="docs/screenshots/job-detail.png" width="210" alt="İş detayı" />
  <img src="docs/screenshots/form-signed.png" width="210" alt="Form ve imza" />
</p>

Giriş akışı (merkezi/native kurulumda URL → veritabanı → kimlik bilgileri;
müşteri domaininden `/saha/` kurulumunda tek adım):

<p>
  <img src="docs/screenshots/login.png" width="210" alt="Sunucu" />
  <img src="docs/screenshots/login-database.png" width="210" alt="Veritabanı" />
  <img src="docs/screenshots/login-credentials.png" width="210" alt="Giriş" />
</p>

İmza, fotoğraf ve konum:

<p>
  <img src="docs/screenshots/form-signature-photo.png" width="210" alt="İmza ve fotoğraf" />
  <img src="docs/screenshots/signature-dark.png" width="210" alt="Koyu temada imza çizimi" />
  <img src="docs/screenshots/job-location.png" width="210" alt="İş konumu" />
</p>

Offline:

<p>
  <img src="docs/screenshots/offline-banner.png" width="210" alt="Çevrimdışı ve bekleyen işlem" />
  <img src="docs/screenshots/offline-failed.png" width="210" alt="Başarısız işlem kuyruğu" />
</p>

Koyu tema:

<p>
  <img src="docs/screenshots/dark-login.png" width="210" alt="Koyu giriş" />
  <img src="docs/screenshots/dark-jobs.png" width="210" alt="Koyu işler" />
  <img src="docs/screenshots/dark-job-detail.png" width="210" alt="Koyu iş detayı" />
  <img src="docs/screenshots/dark-form-detail.png" width="210" alt="Koyu form" />
</p>

<p>
  <img src="docs/screenshots/dark-profile.png" width="210" alt="Koyu profil" />
  <img src="docs/screenshots/dark-profile-bottom.png" width="210" alt="Koyu profil alt" />
  <img src="docs/screenshots/dark-form-close.png" width="210" alt="Koyu form kapat" />
</p>

## Teknik yapı

```
app/                 # Expo Router rotaları
  login.tsx          # Giriş (aynı-origin tek adım / merkezi 3 adım)
  (tabs)/            # İşlerim, Formlarım, Profil
  job/[id].tsx       # İş detayı
  form/[id].tsx      # Form detayı
src/
  api/               # tipler, mock API, client (api), raw (rawApi), odoo (Odoo RPC/oturum)
  auth/              # SecureStore + Zustand
  offline/           # cache, outbox, flush, sync-ops, optimistic, reconcile, blob-gc, cleanup
  components/        # ortak UI
  forms/             # şema tabanlı FormRenderer
  theme/             # renkler, boşluklar
  utils/             # tarih, etiket, onay
docs/                # mimari, API taslağı, yol haritası, müşteri kurulumu, ekran görüntüleri
scripts/             # deploy_web.sh (build + manifest/sw + nginx hedefi), patch-web-html.mjs
app.config.js        # EXPO_BASE_URL -> experiments.baseUrl (subpath build)
web-overlay/         # sw.js şablonu (BASE deploy anında yazılır)
```

- **Stack:** Expo SDK 58, React Native 0.88, TypeScript strict, Expo Router, TanStack Query, Zustand.
- **Veri katmanı:** ekranlar `src/api/client.ts` içindeki `api` (`offlineApi`) üzerinden
  çalışır; `offlineApi` gerçek çağrıları `src/api/raw.ts`'deki `rawApi`'ye devreder ve
  şimdilik `rawApi = mockApi`'dir. Gerçek sunucu modülleri `tate1192/saha` deposunda:
  `field_operation_api` (auth, işler, meta, push, `/api/mobile/v1`) ve
  `field_operation_forms_api` (form uçları). `/api/mobile/v1` HTTP istemcisi
  `raw.ts`'e yazıldığında ekranlar değişmez.
- **Auth:** `src/api/odoo.ts` (Odoo JSON-RPC + `/web/login` formu, `verifySession`,
  `destroySession`) ve `src/auth/store.ts` (Zustand + kalıcı oturum + offline scope).
- **Form motoru:** `src/forms/FormRenderer.tsx`; sunucudan gelen şema ile alan üretir.
- **Mock API:** `src/api/mock.ts`; demo giriş ve ekran görüntüleri buna dayanır.

## Dokümanlar

| Dosya | İçerik |
|---|---|
| [docs/architecture.md](docs/architecture.md) | Mobil uygulama mimarisi, offline stratejisi, yetki modeli |
| [docs/api.md](docs/api.md) | Mobil API sözleşmesi taslağı (sunucu: `field_operation_api`) |
| [docs/roadmap.md](docs/roadmap.md) | Fazlar ve sonraki adımlar |
| [docs/deploy-customer.md](docs/deploy-customer.md) | Müşteri domaininden aynı-origin `/saha/` kurulumu (nginx + build) |

## Doğrulama

```bash
npm run ci          # typecheck + unit testler + kök web export
npx expo-doctor
```

Gerçek Odoo 19'a karşı (yerel `--no-database-list`, host'u tek DB'ye eşleyen
`--db-filter`, nginx `/saha/` alias + proxy) tarayıcıyla uçtan uca doğrulandı:
yanlış şifre Odoo'nun hatasıyla döner, doğru giriş `/saha/jobs` sayfasına
gider, `/saha/jobs` yenilemesinde oturum ve router taban yolu korunur.

## Web deploy

İki mod vardır; ikisi de `scripts/deploy_web.sh` ile yapılır.

### 1. Müşteri domaininden aynı-origin (`/saha/`)

Her müşterinin Odoo'su kendi domaininde çalıştığı için PWA müşterinin kendi
domaininin alt yolundan servis edilir: CORS proxy'si, host allowlist'i ve
sunucu adresi adımı yoktur. Adımlar ve nginx bloğu:
[docs/deploy-customer.md](docs/deploy-customer.md).

```bash
BASE_PATH=/saha \
EXPO_PUBLIC_SAME_ORIGIN=true \
EXPO_PUBLIC_DEMO_MODE=false \
EXPO_PUBLIC_ODOO_PROXY=false \
TARGET=/var/www/saha \
APP_NAME="Uzman Tem Saha" SHORT_NAME="Uzman Tem" \
PUBLIC_URL=https://uzmantem.com/saha/ \
./scripts/deploy_web.sh
```

- `EXPO_BASE_URL` (app.config.js) `experiments.baseUrl`'e geçer; varlık ve
  router yolları `/saha/...` olur.
- Script manifest.json'ı marka env'leriyle üretir, `sw.js` içindeki `BASE`
  değerini ve `index.html`'deki manifest/sw/apple-touch-icon yollarını yazar.
- SPA fallback `/saha/index.html`'e olmalıdır (nginx bloğunda hazır).

### 2. Merkezi önizleme (kök yol, `mobil.truncservis.com`)

`BASE_PATH` boş bırakılır (varsayılan):

```bash
TARGET=/var/www/mobil ./scripts/deploy_web.sh
```

- Giriş 3 adımlıdır (sunucu → veritabanı → kullanıcı/şifre) ve Odoo'ya
  `/api/odoo/<host>/...` proxy'si üzerinden gider (nginx'te host allowlist'i
  gerekir); `EXPO_PUBLIC_DEMO_MODE` varsayılanı `true`'dur.
- SPA fallback `/index.html`'e olmalıdır.

### Genel notlar

- `npm run export:web` çıktıyı `scripts/patch-web-html.mjs` ile yamalar:
  `lang="tr"`, koyu tema ilk boyama arka planı, `theme-color` ve
  `overscroll-behavior`. Doğrudan `npx expo export` kullanırsan ardından
  `node scripts/patch-web-html.mjs` çalıştır.
- Manifest'i ve service worker'ı elle ekleme; deploy script'i üretir.

## Lisans

AGPL-3.0-only. Ayrıntı: [LICENSE](LICENSE).

## Sıradaki adım

1. `src/api/raw.ts`: `rawApi = mockApi` yerine gerçek `/api/mobile/v1` HTTP
   istemcisini yaz (auth login/refresh/logout, `/me`, `/jobs`, `/jobs/<id>`,
   `/jobs/<id>/status`, `/meta/jobs`, `/meta/lookup`, form uçları; şema:
   `tate1192/saha/field_operation_api` + `field_operation_forms_api`).
2. `/api/mobile/v1/bootstrap` ile `capabilities` ve tenant markasını al;
   Odoo girişi sonrası yetki ekranları buradan gelsin.
3. Offline outbox yazmalarına `X-Client-Request-Id` ve
   `X-Expected-Write-Date` başlıklarını ekle; 409 çakışma yanıtını UI'da işle.
4. Fotoğraf yükleme (`/api/mobile/v1/media`; sunucuda henüz yok) ve push cihaz
   kaydı (`/device/push`) entegrasyonu.
5. EAS Build ile Android/iOS preview build al.
