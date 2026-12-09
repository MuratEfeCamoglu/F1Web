# CLAUDE.md – Proje Rehberi

## Özet
PITWALL – F1 Veri Bilimi & Web Analiz Platformu. Python pipeline (Jolpica-F1 + OpenF1) veriyi çeker, işler, ML tahmini üretir, `web/data/` altına JSON yazar. Tek sayfalık statik site (Vanilla JS, kendi SVG grafikleri) bu JSON'u gösterir. Sunucu yok.

Detay: `ISKELET.md` (plan, **veri sözleşmesi §6**, riskler) · `AGENT.md` (ajanlar) · `TASARIM_PROMPT.md` · `CONTEXT.md` (güncel durum).

## Kurulum
```bash
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
```

## Çalıştırma
```bash
python -m pipeline.build            # API'den çek (cache: .cache/) + analiz + model → web/data/
python -m http.server 8000 -d web   # http://localhost:8000
```
Ağ: `api.jolpi.ca`, `api.openf1.org` erişimi gerekir. OpenF1 ücretsiz katman hız sınırı var → istekler cache'lenir, tekrar çekilmez.

## Test
```bash
pytest -q                           # pipeline + ML unit testleri (ağsız, tests/fixtures)
node tests/e2e/smoke.mjs            # Playwright smoke: 6 görünüm, konsol hatası, mobil (sunucu 8000'de açık)
```
Bulut ortamı: Playwright ve Chromium kurulu; `playwright install` çalıştırma.

## Build
Frontend build yok. "Build" = `python -m pipeline.build` hatasız JSON üretmesi. `web/data/` commit edilir (site ağsız çalışsın).

## Kodlama Kuralları
- Python 3.11+, type hint, küçük saf fonksiyonlar. Ağ I/O yalnız `pipeline/fetch.py`, dosya yazma yalnız `pipeline/build.py`.
- Pandas vektörel; satır döngüsünden kaçın.
- JS: framework yok, tek `web/js/app.js` (tasarım kodundan). Dış veri DOM'a `textContent` / `h()` ile; dış veriyle `innerHTML` yasak.
- CSS: tek `web/css/style.css`, tasarımın `:root` belirteçleri aynen.
- Yeni bağımlılık → gerekçe + ISKELET.md §4'e bir satır.
- Gizli bilgi `.env`; koda yazılmaz (şu an anahtar gerekmiyor).
- Erişilemeyen/eksik veri → UI boş/hata durumu. Sahte veri gerçek gibi gösterilmez; `index.json.sample=true` ise "ÖRNEK VERİ" rozeti.
- Görseller (kullanıcı isteği): F1 logosu, takım logosu, pilot portresi, araç görseli formula1.com'dan **hotlink** (`pipeline/static/media.json`); repoya kopyalanmaz. Telif FOM/takımlara ait, ticari kullanım değil. Yüklenmezse yedek: takım rengi + monogram + SVG siluet.

## Tasarım Dosyası
- Konum: `design/pitwall.html` (Claude Design çıktısı). **Değiştirilmez**, salt referans.
- Tek sayfa, hash yönlendirme: `#/ana-sayfa`, `#/pilotlar/<KOD>`, `#/pistler`, `#/puan-durumu`, `#/takimlar`, `#/yaris-analizi/<tur>`.
- Belirteçler: zemin `--c-bg #0a0b0d`, yüzey `--c-surface #121418`, vurgu `--c-accent #c8f04a`; lastik `--tyre-s/m/h/i/w`.
- Font: Barlow Condensed (başlık), Inter (metin), JetBrains Mono (sayı) – Google Fonts.
- Kırılımlar: 420, 600, 768, 1024, 1280, 1360px; `prefers-reduced-motion` destekli.
- Bileşenler: `panel()` (yükleniyor/boş/hata durumları), `segmented()`, `combo()`, `lineChart()`, `barList()`, `stintStrip()`, `gauge()`.
- Tasarımdaki kurgusal veri üreticisi (`mulberry32`, `getSeason`, `getDetail`, `predict`) web'de JSON yükleyiciyle değişir; çıktı şekli aynı kalır.

## Klasörler
```
pipeline/  fetch.py transform.py model.py build.py static/teams_meta.json
tests/     test_*.py fixtures/ e2e/smoke.mjs
web/       index.html css/style.css js/app.js data/
design/    pitwall.html (salt referans)
```

## Git
- Branch: `claude/epic-newton-927t19`. `.cache/` commit edilmez.
