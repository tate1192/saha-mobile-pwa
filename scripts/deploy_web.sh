#!/usr/bin/env bash
# Saha web (PWA) build + deploy.
#
# Iki mod:
#  A) Merkezi onizleme (varsayilan): domain kokune kurulur, giris ekrani
#     sunucu adresi + veritabani + kullanici ister, Odoo'ya /api/odoo proxy'si
#     uzerinden gider.
#       ./scripts/deploy_web.sh
#
#  B) Musteri Odoo domaini (ornek: https://uzmantem.com/saha/): ayni origin'de
#     servis edilir; giris ekrani sunucu sormaz, /api/odoo proxy'si ve allowlist
#     gerekmez.
#       BASE_PATH=/saha EXPO_PUBLIC_SAME_ORIGIN=true EXPO_PUBLIC_DEMO_MODE=false \
#       EXPO_PUBLIC_ODOO_PROXY=false TARGET=/var/www/saha \
#       APP_NAME="Uzman Tem Saha" SHORT_NAME="Uzman Tem" \
#       PUBLIC_URL=https://uzmantem.com/saha/ ./scripts/deploy_web.sh
#
# Musteri nginx blogu icin docs/deploy-customer.md.
set -euo pipefail

REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TARGET="${TARGET:-/var/www/mobil}"
BASE_PATH="${BASE_PATH:-}"
BASE_PATH="${BASE_PATH%/}"                       # '/saha/' -> '/saha', '' -> ''
PUBLIC_URL="${PUBLIC_URL:-}"
APP_NAME="${APP_NAME:-Saha - Saha Operasyon}"
SHORT_NAME="${SHORT_NAME:-Saha}"
THEME_COLOR="${THEME_COLOR:-#0F766E}"
BACKGROUND_COLOR="${BACKGROUND_COLOR:-#FFFFFF}"
ICON_FILE="${ICON_FILE:-assets/images/icon.png}"
export BASE_PATH TARGET APP_NAME SHORT_NAME THEME_COLOR BACKGROUND_COLOR ICON_FILE

cd "$REPO"
export EXPO_BASE_URL="$BASE_PATH"
export EXPO_PUBLIC_DEMO_MODE="${EXPO_PUBLIC_DEMO_MODE:-true}"
export EXPO_PUBLIC_ODOO_PROXY="${EXPO_PUBLIC_ODOO_PROXY:-true}"
export EXPO_PUBLIC_SAME_ORIGIN="${EXPO_PUBLIC_SAME_ORIGIN:-false}"

echo "==> export:web (base=${BASE_PATH:-/}, demo=${EXPO_PUBLIC_DEMO_MODE}, same-origin=${EXPO_PUBLIC_SAME_ORIGIN})"
npm run export:web >/dev/null

echo "==> PWA katmani (manifest + sw + ikonlar)"
cp web-overlay/sw.js dist/
sed -i "s#__BASE__#${BASE_PATH}#g" dist/sw.js
mkdir -p dist/icons
python3 - <<'PY'
import json, os, pathlib
from PIL import Image

base = os.environ.get('BASE_PATH', '')
uploaded = os.environ.get('ICON_FILE', 'assets/images/icon.png')
src = Image.open(uploaded).convert('RGB')
src.resize((192, 192), Image.LANCZOS).save('dist/icons/icon-192.png', optimize=True)
src.resize((512, 512), Image.LANCZOS).save('dist/icons/icon-512.png', optimize=True)
src.resize((180, 180), Image.LANCZOS).save('dist/icons/apple-touch-icon-180.png', optimize=True)
# maskable: %80 guvenli alan -> kenar bosluklu
bg = Image.new('RGB', (512, 512), (15, 118, 110))
inner = src.resize((410, 410), Image.LANCZOS)
bg.paste(inner, (51, 51))
bg.save('dist/icons/maskable-512.png', optimize=True)

manifest = {
    'name': os.environ['APP_NAME'],
    'short_name': os.environ['SHORT_NAME'],
    'description': 'Saha operasyon mobil istemcisi',
    'lang': 'tr',
    'dir': 'ltr',
    'start_url': f'{base}/',
    'scope': f'{base}/',
    'display': 'standalone',
    'orientation': 'portrait',
    'background_color': os.environ['BACKGROUND_COLOR'],
    'theme_color': os.environ['THEME_COLOR'],
    'icons': [
        {'src': f'{base}/icons/icon-192.png', 'sizes': '192x192', 'type': 'image/png'},
        {'src': f'{base}/icons/icon-512.png', 'sizes': '512x512', 'type': 'image/png'},
        {
            'src': f'{base}/icons/maskable-512.png',
            'sizes': '512x512',
            'type': 'image/png',
            'purpose': 'maskable',
        },
    ],
}
pathlib.Path('dist/manifest.json').write_text(
    json.dumps(manifest, ensure_ascii=False, indent=2) + '\n', encoding='utf-8'
)
PY

echo "==> index.html enjeksiyonu"
python3 - <<'PY'
import os, pathlib
base = os.environ.get('BASE_PATH', '')
p = pathlib.Path('dist/index.html')
html = p.read_text()
head = (
    f'<link rel="manifest" href="{base}/manifest.json"/>'
    # theme-color'i PR'daki patch-web-html.mjs light/dark media query'siyle ekliyor, burada ekleme
    '<meta name="mobile-web-app-capable" content="yes"/>'
    '<meta name="apple-mobile-web-app-capable" content="yes"/>'
    '<meta name="apple-mobile-web-app-status-bar-style" content="default"/>'
    f'<meta name="apple-mobile-web-app-title" content="{os.environ["SHORT_NAME"]}"/>'
    f'<link rel="apple-touch-icon" href="{base}/icons/apple-touch-icon-180.png"/>'
)
if 'rel="manifest"' not in html:
    html = html.replace('</head>', head + '</head>')
sw = (
    '<script>if("serviceWorker" in navigator){'
    f'window.addEventListener("load",function(){{navigator.serviceWorker.register("{base}/sw.js").catch(function(){{}});}});}}'
    '</script>'
)
if 'serviceWorker' not in html:
    html = html.replace('</body>', sw + '</body>')
p.write_text(html)
print('index.html: manifest + sw enjekte edildi')
PY

echo "==> $TARGET"
mkdir -p "$TARGET"
rsync -a --delete dist/ "$TARGET"/
if id www-data >/dev/null 2>&1; then
  chown -R www-data:www-data "$TARGET"
fi
find "$TARGET" -type d -exec chmod 755 {} +
find "$TARGET" -type f -exec chmod 644 {} +

if [ "${SKIP_NGINX_RELOAD:-}" != "1" ] && command -v nginx >/dev/null 2>&1; then
  echo "==> nginx reload"
  nginx -t >/dev/null && systemctl reload nginx
fi

if [ -n "$PUBLIC_URL" ]; then
  base="${PUBLIC_URL%/}"
  echo "==> dogrulama ($base/)"
  curl -s -o /dev/null -w "  /            %{http_code}\n" "$base/"
  curl -s -o /dev/null -w "  manifest     %{http_code} %{content_type}\n" "$base/manifest.json"
  curl -s -o /dev/null -w "  sw.js        %{http_code} %{content_type}\n" "$base/sw.js"
  curl -s -o /dev/null -w "  icons/512    %{http_code} %{size_download}b\n" "$base/icons/icon-512.png"
  echo "bitti: $base/"
fi
