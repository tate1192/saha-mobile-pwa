# Mobil API Taslağı

> Durum: taslak · Tarih: 2026-12-02
> Base URL: `https://<server>/api/mobile/v1`
> Modül: `field_operation_mobile`

## 1. İlkeler

- Sürümlü: `/api/mobile/v1`; kırıcı değişiklikte `v2`.
- Tenant'a özel: token yalnızca üretildiği DB'de geçerli.
- Odoo yetkileri: istekler kullanıcı env'i ile çalışır; kayıt kuralları geçerli.
- JSON; tarihler ISO 8601 UTC (`YYYY-MM-DDTHH:MM:SSZ`).
- Hata gövdesi: `{"error": {"code": "...", "message": "...", "details": {}}}`.

## 2. Auth

### Login

```
POST /auth/login
{
  "server_url": "https://musteri-a.example.com",
  "db": "musteri_a",
  "login": "worker@example.com",
  "password": "...",
  "device_name": "Ali - Samsung A54",
  "platform": "android"
}
```

Yanıt:

```json
{
  "token": "opaque-random-token",
  "expires_at": "2026-03-02T12:00:00Z",
  "user": {"id": 12, "name": "Ali Veli"},
  "tenant": {
    "code": "musteri_a",
    "name": "Müşteri A",
    "server_url": "https://musteri-a.example.com",
    "database": "musteri_a"
  },
  "capabilities": ["jobs.view", "jobs.execute", "gps.track"]
}
```

- `POST /auth/databases` → `{server_url}` ile veritabanı listesi (Odoo `list_db` kapalıysa 403; app elle girişe düşer).
- `POST /auth/refresh` → süre uzat.
- `POST /auth/logout` → token iptal.
- `GET /me` → profil + yetenekler.
- Tüm istekler: `Authorization: Bearer ***

### Token saklama

- DB: `mobile_device` (user, device_name, platform, token_hash, expires_at, revoked, last_used_at).
- Hash: SHA-256; karşılaştırma `hmac.compare_digest`.
- Şifre değişimi / pasif kullanıcı → tüm token'lar iptal.

## 3. Bootstrap

```
GET /bootstrap
```

```json
{
  "tenant": {"code": "demo", "name": "Demo", "branding": {"logo": "...", "primary": "#..."}},
  "user": {"id": 12, "name": "Ali Veli", "email": "..."},
  "capabilities": ["jobs.view", "jobs.execute", "gps.track"],
  "dictionaries": {
    "service_types": [{"id": 1, "name": "Pest"}],
    "teams": [{"id": 2, "name": "Ekip A"}],
    "pest_types": [{"id": 3, "name": "Hamamböceği"}],
    "products": [{"id": 4, "name": "Ürün X", "uom": "L"}]
  },
  "api_version": "v1",
  "min_app_version": "1.0.0"
}
```

## 4. Uçlar

| Method | Path | Görev | Yetki |
|---|---|---|---|
| POST | `/auth/login` | Giriş, token | Public |
| POST | `/auth/refresh` | Token yenile | Token |
| POST | `/auth/logout` | Token iptal | Token |
| GET | `/me` | Profil | Token |
| GET | `/bootstrap` | Tenant/user/yetenek/sözlük | Token |
| GET | `/jobs` | İşlerim: `today`, `upcoming`, `all`, `updated_since` | `jobs.view` |
| GET | `/jobs/{id}` | İş detayı | `jobs.view` |
| POST | `/jobs/{id}/status` | `start`, `done`, `cancel` | `jobs.execute` |
| POST | `/jobs/{id}/solution` | Çözüm/not | `jobs.execute` |
| POST | `/gps/ping` | Konum gönder | `gps.track` |
| POST | `/devices` | Push token kaydet | Token |
| POST | `/sync` | Toplu push/pull | Token |

## 5. İş uçları

### Liste

```
GET /jobs?filter=today&updated_since=2026-12-01T00:00:00Z&page=1&limit=50
```

Yanıt:

```json
{
  "data": [
    {
      "id": 101,
      "name": "FO-2026-00101",
      "subject": "Haşere kontrolü",
      "status": "planned",
      "priority": "1",
      "start_date": "2026-12-02T09:00:00Z",
      "end_date": "2026-12-02T10:00:00Z",
      "customer": {"id": 5, "name": "Demo"},
      "address": {"id": 6, "name": "Adres", "lat": 40.1, "lng": 29.1},
      "team": {"id": 2, "name": "Ekip A"},
      "write_date": "2026-12-02T08:00:00Z"
    }
  ],
  "meta": {"page": 1, "limit": 50, "total": 1}
}
```

### Durum geçişi

```
POST /jobs/{id}/status
{
  "action": "start",
  "expected_write_date": "2026-12-02T08:00:00Z",
  "client_uuid": "8f14e45f-ea..."
}
```

- `start` → `action_progress`
- `done` → `action_done`
- `cancel` → `action_cancel`
- `start` ve `done` için işin planlanan başlangıç saati gelmiş olmalı.
- Çakışma: `409` + güncel kayıt.
- Aynı `client_uuid` tekrar gelirse önceki yanıt döner.

## 6. GPS

```
POST /gps/ping
{
  "team_id": 2,
  "latitude": 40.1,
  "longitude": 29.1,
  "accuracy": 12.5,
  "timestamp": "2026-12-02T09:15:00Z",
  "status": "working"
}
```

- Mevcut `/field_team/update_gps` mantığıyla aynı doğrulama.
- Vardiya başlat/durdur ayrı uç: `/gps/start`, `/gps/stop`.
- Arka plan konum yalnızca vardiya sırasında; kullanıcı durdurabilir.
- İş bazlı konum `job.location` operasyonu ile `field.operation` kaydına yazılır; `accuracy`, `captured_at` ve `source` (`device` / `last_known`) saklanır. Son bilinen konum en fazla 30 dk eski olabilir.

## 7. Offline senkron

- Her yazma isteğinde `client_uuid` (veya `Idempotency-Key`).
- Sunucu `mobile_idempotency` tablosunda `(user_id, client_uuid)` unique; aynı istekte önceki yanıt.
- `expected_write_date` ile iyimser kilitleme; `409` + güncel kayıt.
- `updated_since` ile delta; silinen kayıtlar için `active=false` veya tombstone.
- Toplu `/sync` opsiyonel; v1'de tek tek uçlar + kuyruk yeterli.

## 8. Hata kodları

| HTTP | Kod | Anlam |
|---|---|---|
| 400 | `validation_error` | Eksik/hatalı alan |
| 401 | `unauthorized` | Token yok/geçersiz |
| 403 | `forbidden` | Yetki yok |
| 404 | `not_found` | Kayıt yok |
| 409 | `conflict` | `write_date` çakışması |
| 422 | `business_rule` | Odoo iş kuralı hatası |
| 429 | `rate_limited` | Çok istek |
| 500 | `server_error` | Beklenmeyen hata |

## 9. Güvenlik kontrol listesi

- [ ] TLS + HSTS
- [ ] Token SecureStore; loglarda yok
- [ ] Token hash; `compare_digest`
- [ ] Login rate limit
- [ ] Cihaz iptali
- [ ] `list_db=False`, `dbfilter`
- [ ] DB portu dışarı kapalı
- [ ] Stokta ham `stock.move` yok