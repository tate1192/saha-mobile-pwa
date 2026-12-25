# Saha Mobil — Agent Notes

Bu proje, Odoo 19 tabanlı saha operasyon backend'i için Expo/React Native mobil istemcisidir.

## Stack

- Expo SDK 58, React Native 0.88, React 19, TypeScript strict.
- Expo Router (`app/` dizini).
- TanStack Query (sunucu durumu), Zustand (oturum), react-hook-form/zod (ileride form doğrulama).
- Mock API: `src/api/mock.ts`; seam: `src/api/client.ts`.

## Yapı

```
app/                 # Expo Router rotaları (src/app değil)
  (tabs)/            # İşlerim, Formlarım, Profil
  job/[id].tsx       # İş detayı
  form/[id].tsx      # Form detayı
src/
  api/               # tipler, mock, query key'leri
  auth/              # SecureStore + Zustand oturum
  components/        # ortak UI
  forms/             # şema tabanlı form renderer
  theme/             # renkler, boşluklar
  utils/             # tarih, etiket, onay
docs/                # mimari, API, yol haritası
```

## Komutlar

```bash
npm run start          # Expo dev server
npm run web            # web önizleme
npm run typecheck      # tsc --noEmit
npm test               # vitest (mock state machine)
npm run ci             # typecheck + test + web export
npm run export:web     # statik web bundle (dist/)
npm run doctor         # expo-doctor
```

Yeni native paket eklerken `npx expo install <paket>` kullan; sürümü SDK 58'e göre çözer.

## Kurallar

- Ekranlarda doğrudan `fetch` yok; `src/api/client.ts` üzerinden `api` kullan.
- Sorgu anahtarları `src/api/query-keys.ts` içinde; mutation sonrası ilgili key'leri invalidate et.
- Türkçe UI; tarihleri `src/utils/date.ts` ile biçimlendir.
- Formlar şema tabanlıdır (`FormRenderer`); yeni sektör alanları mock şemaya ve ileride API şemasına eklenir.
- Renkler `src/theme` içinden; ekranlarda sabit hex kullanma.
- Tema için `useTheme()` kullan; `colors` statik import etme. Stiller `createStyles(colors)` + `lightStyles/darkStyles` deseninde.
- Web `single` export'ta `app/+html.tsx` kullanılmaz; `scripts/patch-web-html.mjs` `npm run export:web` içinde çalışır.
- Yeni ekran/bileşen eklerken açık ve koyu temayı birlikte kontrol et.
- Kritik onaylar için `src/utils/confirm.ts` (web + native uyumlu).
- Ekranlar `api` (`src/api/client.ts`) üzerinden çalışır; offline önbellek/outbox `src/offline` altında. Mutation'larda `networkMode: 'always'` korunmalı.
- Yeni mutation eklerken offline karşılığını `src/offline/api.ts` ve `outbox.ts` içine ekle.
- Cache/outbox anahtarları tenant+kullanıcı kapsamlıdır; logout temizliğini bozma. Kalıcı iş kuralı hatalarını kuyruğu kilitlemeden `failed` listesine al.
- Gerçek Odoo girişi yetki vermez (`capabilities: []`); yetenekler `/api/mobile/v1/bootstrap` ile gelir. Oturum Odoo çerezine bağlıdır: açılışta `verifySession`, çıkışta `destroySession` çağrılır; ağ yoksa oturum silinmez. `failed` operasyonların iyimser cache etkisi `src/offline/reconcile.ts` ile geri alınır — yeni mutation eklerken bunu bozma.
- Aynı-origin müşteri kurulumu (`EXPO_PUBLIC_SAME_ORIGIN=true`, `/saha/` alt yolu, `docs/deploy-customer.md`): `apiBase()` boş döner, giriş tek adım `authenticateSameOrigin()` ile `/web/login` formundan yapılır (DB `dbfilter`'dan gelir); sunucu adresi/DB adımını geri ekleme. Merkezi kurulumda (`SAME_ORIGIN=false`) eski 3 adımlı akış ve `/api/odoo/<host>` proxy'si korunur.
- İmza `data:image/png` data URL olarak outbox'ta taşınır. Fotoğraf byte'ları `blob.<photoId>` anahtarında, outbox/cache yalnızca metadata tutar; form başına 6 foto sınırını, web 4M / native 200M blob bütçesini ve kapanışta blob serbest bırakmayı (`src/offline/blob-gc.ts`) koru. Konum `GeoPoint` olarak `job.location` operasyonuna yazılır.
- `ios/` ve `android/` klasörlerini elle oluşturma; `app.json`/config plugin kullan.
- Expo Go, native modülleri sınırlı içerir; yeni native modül eklendiğinde development build gerekir.

## Doğrulama

Bitirmeden önce:

```bash
npm run typecheck
npm test
npm run export:web
```

Web önizlemede giriş, iş listesi, iş detayı, form doldurma, demo imza ve durum geçişlerini kontrol et.
