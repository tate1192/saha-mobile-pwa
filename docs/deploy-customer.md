# Müşteri domaininden Saha PWA (aynı origin)

Her müşterinin Odoo'su kendi domaininde çalışır:

| Müşteri | Domain | DB örneği |
|---|---|---|
| Zero CNC | `zerocnc.com.tr` | `zero_v19` |
| Uzman Tem / Uzman Çevre | `uzmantem.com` | `uzman_v19` |
| Göktürk Harita | `erp.gokturkharita.com` | `gokturk_v19` |

Saha PWA'yı ek bir merkezi origin (`mobil.truncservis.com`) ve `/api/odoo/` proxy'si
yerine **müşterinin kendi domaininden** servis etmek için:

- Build `EXPO_PUBLIC_SAME_ORIGIN=true` ile alınır ve `/saha/` alt yolundan sunulur.
- Giriş ekranı sunucu adresi ve veritabanı sormaz: **e-posta + şifre** (tek adım).
  Odoo, isteklerin gittiği host'u `dbfilter` ile tek veritabanına eşlediği için
  `/web/login` formu DB adı istemez; PWA da oturumu bu formla açar ve
  `/web/session/get_session_info`'dan `uid`, `db`, `name`, `username` alır.
- Çerezler ve `fetch` çağrıları aynı origin'e gider; CORS/proxy/allowlist yok.

## Gereksinimler

1. Müşteri Odoo 19.0; domainin nginx vhost'unda `dbfilter` tek veritabanına
   eşleniyor olmalı (`odoo.conf`: `dbfilter = ^uzman_v19$` gibi).
2. Müşteri nginx'inde domain kökü Odoo'ya ait; `/saha/` aşağıdaki blokla statik
   dizine gider.

## 1. Build (bizim sunucuda ya da müşteri sunucusunda)

```bash
cd saha-mobile-pwa
npm ci
BASE_PATH=/saha \
EXPO_PUBLIC_SAME_ORIGIN=true \
EXPO_PUBLIC_DEMO_MODE=false \
EXPO_PUBLIC_ODOO_PROXY=false \
TARGET=/var/www/saha \
APP_NAME="Uzman Tem Saha" SHORT_NAME="Uzman Tem" \
THEME_COLOR="#0F766E" BACKGROUND_COLOR="#FFFFFF" \
ICON_FILE=assets/images/icon-uzmantem.png \
PUBLIC_URL=https://uzmantem.com/saha/ \
./scripts/deploy_web.sh
```

- `BASE_PATH` boş bırakılırsa eski merkezi kurulum (kök yol, sunucu+DB girişi,
  `/api/odoo` proxy'si) yapılır; müşteri domaini için yukarıdaki gibi `/saha`.
- Marka değerleri `manifest.json`'a yazılır (`name`, `short_name`, renkler, ikon).
  `ICON_FILE` verilmezse `assets/images/icon.png` kullanılır.
- Müşteri sunucusuna kopyalarken `dist/` dizinini `/var/www/saha/`'ya rsync'le.
- Çıktı: `index.html` içindeki varlık yolları `/saha/_expo/...`, manifest
  `scope`/`start_url` `/saha/`, `sw.js` içindeki `BASE` `/saha`.

## 2. Müşteri nginx bloğu

Domain vhost'una (server block) eklenir:

```nginx
# Saha PWA - ayni origin, /saha/ alt yolu (Odoo kokte kalir)
location = /saha { return 301 /saha/; }

location ^~ /saha/_expo/ {
    alias /var/www/saha/_expo/;
    expires 1y;
    add_header Cache-Control "public, immutable";
}

location = /saha/sw.js {
    alias /var/www/saha/sw.js;
    add_header Cache-Control "no-cache";
}

location = /saha/manifest.json {
    alias /var/www/saha/manifest.json;
    add_header Cache-Control "no-cache";
}

location /saha/ {
    alias /var/www/saha/;
    try_files $uri $uri/ /saha/index.html;
}
```

`nginx -t && systemctl reload nginx` sonrası kontrol:

```bash
curl -I https://uzmantem.com/saha/                 # 200 text/html
curl -I https://uzmantem.com/saha/manifest.json    # 200 application/json
curl -I https://uzmantem.com/saha/sw.js            # 200 javascript
```

## 3. Telefonlara kurulum

Elemanlar tarayıcıda `https://uzmantem.com/saha/` adresini açar:

- iPhone (Safari): Paylaş → **Ana Ekrana Ekle**.
- Android (Chrome): menü → **Uygulamayı yükle** / **Ana ekrana ekle**.

Kurulumdan sonra saha elemanı yalnızca kendi e-postasını ve şifresini girer;
hangi müşteri olduğu domainden gelir, veriler tenant+user kapsamlı (offline
cache/outbox dahil) ayrı tutulur.

## Doğruları / sınırlar

- `/web/database/list` kapalı (`list_db = False`) ve `dbfilter` tek DB'ye
  eşlendiği için girişte DB adı sorulmaz.
- Sunucu birden çok DB'yi aynı host üzerinde yayınlıyorsa giriş formu DB
  alanını kendisi göstermez; bu PWA akışı tek-DB/host kurulumu içindir.
- Yerel test (Odoo 19, `--no-database-list --db-filter='^db$'`, `/saha/`
  nginx alias + proxy) ile doğrulandı: yanlış şifre Odoo'nun hatasıyla
  (`Wrong login/password`) dönüyor; doğru giriş `/saha/jobs` sayfasına gidip
  oturumu derin bağlantı yenilemesinde koruyor.
