# Yol Haritası

> Tarih: 2026-12-03
> Durum: taslak

## Faz 0 — İskelet ve mock API

**Durum:** Tamamlandı.

- Expo + TypeScript + Expo Router iskeleti.
- Giriş, iş listesi/detayı, form listesi/detayı, profil.
- Şema tabanlı form renderer: pest, dezenfeksiyon, yağlı kanal.
- Demo imza ve durum geçişleri.
- Mock API.

## Faz 1 — Gerçek API ve auth

**Durum:** Kısmen — giriş gerçek Odoo oturumuyla çalışıyor (merkezi kurulumda `/web/session/authenticate`, `/saha/` kurulumunda `/web/login` formu); mobil API modülü ve token'lı `/api/mobile/v1` yok.

- Odoo mobil API modülü (`/api/mobile/v1`).
- Login, token yenileme, cihaz iptali.
- `bootstrap`, iş listesi, iş detayı.
- Form listesi/detayı, kaydetme, imza, tamamla/kapat.
- Gerçek Odoo staging ortamıyla uçtan uca test.

**Çıkış kriteri:** Pilot kullanıcı gerçek Odoo'ya login olup işlerini ve formlarını görebiliyor.

## Faz 2 — Offline ve saha özellikleri

**Durum:** Kısmen — SQLite/localStorage önbellek, outbox + başarısız kuyruğu, fotoğraf sıkıştırma/kuyruk, imza canvas'ı ve iş bazlı konum tamam; idempotency/çakışma yönetimi ve vardiya bazlı GPS yok.

- SQLite önbellek + outbox.
- Idempotency ve çakışma yönetimi.
- Fotoğraf çekme, sıkıştırma, yükleme kuyruğu.
- Gerçek imza canvas'ı.
- Vardiya bazlı GPS takibi.

**Çıkış kriteri:** İnternetsiz form/imza/foto tamamlanıp bağlantı gelince senkronize oluyor.

## Faz 3 — Mağaza ve bildirim

- Push bildirim (iş atama/hatırlatma).
- EAS Build preview/production.
- iOS TestFlight/unlisted App Store; Android Play closed testing.
- Mağaza gizlilik metinleri, arka plan konum gerekçesi.

**Çıkış kriteri:** Uygulama mağaza incelemesinden geçti ve pilot kullanıcılara dağıtıldı.

## Faz 4 — Ölçek ve kurumsal

- Çok tenant yönetimi ve sürüm uyumluluğu.
- MDM/ABM/Managed Google Play.
- White-label (yalnızca premium).
- Gelişmiş raporlama/analitik.

## Riskler

| Risk | Etki | Önlem |
|---|---|---|
| Offline çakışma | Veri kaybı/çift kayıt | Idempotency + expected_write_date + test |
| Mağaza incelemesi | Gecikme | Demo hesap, gizlilik, arka plan konum gerekçesi |
| Sürüm uyumsuzluğu | App/backend kopması | API sürümleme + min_app_version |
| Background GPS reddi | Özellik eksik | Vardiya bazlı, kullanıcı kontrollü, açık gerekçe |
| Gerçek imza deneyimi | Kullanılabilirlik | Canvas testi, cihaz bazlı doğrulama |

## Açık sorular

1. İlk pilot sektör: pest / dezenfeksiyon / yağlı kanal?
2. Formu ofis mi oluşturuyor, saha personeli mi?
3. Formu kim kapatıyor?
4. Mağaza hesapları hazır mı?
5. White-label gerekli mi?
