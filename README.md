# Saha Mobile

> Odoo 19 tabanlı saha operasyon backend'i için Expo / React Native mobil istemcisi.
> Durum: giriş gerçek Odoo oturumuyla çalışır (merkezi kurulumda sunucu adresi → veritabanı → kullanıcı/şifre, müşteri domainindeki `/saha/` kurulumunda tek adım e-posta + şifre). **İş/form verisi hâlâ mock API'den gelir**; `field_operation_mobile` modülü ve `/api/mobile/v1` henüz yok.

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

> İş/form verisi mock'tur; gerçek Odoo'ya yalnızca giriş ve veritabanı listesi gider. Sayfa yenilenince demo verileri sıfırlanır.
>
> Demo butonu yalnızca `__DEV__` veya `EXPO_PUBLIC_DEMO_MODE=true` build'de görünür.
> Üretim build'inde alanlar boş başlar.

## Özellikler

- **Giriş:** sunucu adresi → veritabanı → kullanıcı/şifre (müşteri domaininden `/saha/` alt yolundan kurulan build'de tek adım: e-posta + şifre, DB `dbfilter`'dan gelir — `docs/deploy-customer.md`); demo giriş; oturum `SecureStore`'da (web'de `localStorage`).
- **İşlerim:** Bugün / Yaklaşan / Tümü filtreleri, durum rozetleri, öncelik, ekip, adres.
- **İş detayı:** müşteri, adres, harita/yol tarifi, plan, açıklama, bağlı formlar; cihazdan konum alma; **Servise başla** / **İşi bitir**.
- **Formlarım:** Açık / Tamamlanan / Tümü; form merkezli ve işe bağlı formlar.
- **Form detayı:** şema tabanlı pest / dezenfeksiyon / yağlı kanal alanları; satır ekleme; cihazda çizilen müşteri/personel imzası (PNG); kamera/galeriden fotoğraf; **Kaydet**, **Formu tamamla**, **Formu kapat**.
- **Profil:** tenant, yetenekler, sürüm, mock API bilgisi, çıkış.
- **Karanlık mod:** sistem temasını izler veya Profil’den **Sistem / Açık / Koyu** seçilir; seçim hatırlanır.
- **Offline:** kullanıcı/tenant kapsamlı önbellek (native SQLite, web localStorage); logout’ta temizlenir. Durum/form/imza/fotoğraf/konum işlemleri outbox’a alınır; bağlantı gelince otomatik senkronize olur. Kalıcı hatalar ayrı “başarısız” listesine düşer; Tekrar dene/Temizle.

## Ekranlar

> Mock verilerle alınmıştır.

<p>
  <img src="docs/screenshots/login.png" width="210" alt="Giriş" />
  <img src="docs/screenshots/jobs.png" width="210" alt="İşlerim" />
  <img src="docs/screenshots/job-detail.png" width="210" alt="İş detayı" />
  <img src="docs/screenshots/form-signed.png" width="210" alt="Form ve imza" />
</p>

Giriş akışı (URL → veritabanı → kimlik bilgileri):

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
  (tabs)/            # İşlerim, Formlarım, Profil
  job/[id].tsx       # İş detayı
  form/[id].tsx      # Form detayı
src/
  api/               # tipler, mock API, query key'leri
  auth/              # SecureStore + Zustand
  components/        # ortak UI
  forms/             # şema tabanlı FormRenderer
  theme/             # renkler, boşluklar
  utils/             # tarih, etiket, onay
docs/                # mimari, API, yol haritası, ekran görüntüleri
```

- **Stack:** Expo SDK 58, React Native 0.88, TypeScript strict, Expo Router, TanStack Query, Zustand.
- **Mock API:** `src/api/mock.ts`; ekranlar `src/api/client.ts` üzerinden `api` kullanır.
- **Gerçek API'ye geçiş:** `client.ts` içindeki `mockApi` yerine HTTP implementasyonu; ekranlar değişmez.
- **Form motoru:** `src/forms/FormRenderer.tsx`; sunucudan gelen şema ile alan üretir.
- **Auth:** `src/auth/store.ts`; token `SecureStore` (web'de `localStorage`).

## Dokümanlar

| Dosya | İçerik |
|---|---|
| [docs/architecture.md](docs/architecture.md) | Mobil uygulama mimarisi, offline stratejisi, yetki modeli |
| [docs/api.md](docs/api.md) | Mobil API sözleşmesi taslağı |
| [docs/roadmap.md](docs/roadmap.md) | Fazlar ve sonraki adımlar |
| [docs/deploy-customer.md](docs/deploy-customer.md) | Müşteri Odoo domainine `/saha/` kurulumu (nginx, env, build) |

## Doğrulama

```bash
npm run ci          # typecheck + unit tests + web export
npx expo-doctor
```

Web önizlemede giriş → iş listesi → iş detayı → form → demo imza → tamamla/kapat akışı test edildi.

## Web deploy

`app.json` içinde `web.output: "single"` (SPA) kullanılır. Statik sunucuda tüm rotalar
`index.html`'e fallback edilmelidir; aksi halde `/jobs` gibi adresler doğrudan açıldığında 404 döner.

`npm run export:web`, çıktıyı `scripts/patch-web-html.mjs` ile yamalar: `lang="tr"`, koyu tema
ilk boyama arka planı, `theme-color` ve `overscroll-behavior`. Doğrudan `npx expo export` kullanırsan
ardından `node scripts/patch-web-html.mjs` çalıştır.

- `npx serve dist -s`
- Nginx: `try_files $uri $uri/ /index.html;`

`scripts/deploy_web.sh` build + PWA katmanını (manifest, `sw.js`, ikonlar, `index.html` enjeksiyonu)
ve rsync/nginx reload'u tek adımda yapar; müşteri domaini kurulumu için `docs/deploy-customer.md`.

## Lisans

AGPL-3.0-only. Ayrıntı: [LICENSE](LICENSE).

## Sıradaki adım

1. Odoo tarafındaki mobil API modülünü ve `/api/mobile/v1` sözleşmesini tamamla (`/bootstrap` yetenekleri de buradan gelecek).
2. Mock API yerine HTTP istemcisini bağla (`src/api/raw.ts` → HTTP; jobs, forms, sign, media).
3. Offline outbox için gerçek API idempotency/çakışma kurallarını bağla.
4. Push bildirim ve vardiya bazlı arka plan GPS'i ekle.
5. EAS Build production profilini al (preview APK `eas.json` içinde hazır).
