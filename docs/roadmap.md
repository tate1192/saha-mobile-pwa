# Yol Haritası

> Tarih: 2026-12-03
> Durum: taslak

## Faz 0 — İskelet ve mock API

**Durum:** Tamamlandı.

- Expo + TypeScript + Expo Router iskeleti.
- Giriş, iş listesi/detayı, profil.
- Durum geçişleri ve konum.
- Mock API.

## Faz 1 — Gerçek API ve auth

- Odoo mobil API modülü (`/api/mobile/v1`).
- Login, token yenileme, cihaz iptali.
- `bootstrap`, iş listesi, iş detayı.
- Gerçek Odoo staging ortamıyla uçtan uca test.

**Çıkış kriteri:** Pilot kullanıcı gerçek Odoo'ya login olup işlerini görebiliyor.

## Faz 2 — Offline ve saha özellikleri

- SQLite önbellek + outbox.
- Idempotency ve çakışma yönetimi.
- Vardiya bazlı GPS takibi.

**Çıkış kriteri:** İnternetsiz iş durumu/konum güncellenip bağlantı gelince senkronize oluyor.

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

## Açık sorular

1. İlk pilot sektör: pest / dezenfeksiyon / yağlı kanal?
2. Mağaza hesapları hazır mı?
3. White-label gerekli mi?