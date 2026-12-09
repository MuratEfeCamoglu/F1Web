# CLAUDE.md – Proje Rehberi

## Özet
F1 Veri Bilimi & Web Analiz Platformu. Python pipeline (FastF1 + Jolpica-F1) veriyi işler, ML tahmini üretir, `web/data/*.json` yazar. Statik HTML/CSS/Vanilla JS site + Chart.js bu JSON'u gösterir. Sunucu yok.

Detay: `ISKELET.md` (plan, veri modeli, riskler) · `AGENT.md` (ajanlar) · `TASARIM_PROMPT.md` (tasarım promptu) · `CONTEXT.md` (güncel durum).

## Kurulum
```bash
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
```

## Çalıştırma
```bash
python -m pipeline.build            # veri çek + analiz + model → web/data/
python -m http.server 8000 -d web   # siteyi aç: http://localhost:8000
```

## Test
```bash
pytest tests -q --ignore=tests/e2e  # pipeline + ML unit testleri
pytest tests/e2e -q                 # Playwright sayfa smoke (sunucu açık olmalı)
# Bulut ortamı: tarayıcı kurulu, `playwright install` çalıştırma; launch executable_path=/opt/pw-browsers/chromium
```

## Build
Frontend build adımı yok. "Build" = `python -m pipeline.build` başarıyla JSON üretmesi.

## Kodlama Kuralları
- Python 3.11+, type hint, fonksiyonlar küçük ve saf (I/O sadece `fetch.py` ve `build.py`).
- Pandas vektörel işlem; satır döngüsü yok.
- JS: ES modules, framework yok. Dış veri DOM'a `textContent` ile; `innerHTML` + veri yasak.
- Ortak JS: `web/js/api.js` (JSON yükleme + hata durumu), `web/js/charts.js` (Chart.js sarmalayıcı). Sayfa dosyaları bunları kullanır, kopyalamaz.
- CSS değişkenleri (renk, boşluk) tasarımdan alınır, tek `web/css/style.css`.
- Yeni bağımlılık eklemeden önce gerekçe; ISKELET.md'ye bir satır.
- Gizli bilgi `.env`; kaynak koda yazılmaz.
- Erişilemeyen veri → UI hata/boş durumu. Sahte veriyi gerçek gibi gösterme. Örnek veri "ÖRNEK VERİ" etiketli.
- Resmi logo/fotoğraf gömme; takım rengi + monogram kullan.

## Tasarım Dosyası
- Konum: `design/f1-design.html` (Claude Design çıktısı, kullanıcı ekler).
- **Değiştirilmez.** Salt referans: renk paleti, tipografi, bileşenler, sayfa düzeni, responsive kırılımlar, animasyonlar buradan alınır.
- Dosya yokken frontend kodu yazılmaz.
- Tasarım geldikten sonra bu bölüme token özeti (renk/font/kırılım) eklenir.

## Klasörler
```
pipeline/  veri çekme, analiz, dönemler, ML, JSON build
tests/     pytest + e2e (Playwright)
web/       statik site, data/ pipeline çıktısı
design/    Claude Design HTML (salt referans)
```

## Git
- Branch: `claude/epic-newton-927t19`.
- `web/data/` ve FastF1 cache commit edilmez (`.gitignore`).
