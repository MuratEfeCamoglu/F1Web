# CONTEXT – Güncel Durum

**Amaç:** PITWALL – F1 veri bilimi + statik web analiz platformu (detay: ISKELET.md).
**Aşama:** 7 tamam – MVP çalışıyor, testler yeşil.

**Kararlar:**
- Veri: Jolpica-F1 + OpenF1 (FastF1 elendi: F1 livetiming hesap istiyor). 2024–2026 gerçek veri `web/data/` (3.4 MB, commit'li).
- Frontend = tasarım kodu (`web/index.html`, `css/style.css`, `js/app.js`), veri katmanı JSON yükleyici. Chart.js yok.
- ML: GradientBoosting walk-forward, hedef = bitiren pozisyonu, baseline = grid. MAE 2024 2.44/2.59, 2025 2.83/2.87, 2026 2.69/2.92.
- Bulut ortamı `f1web`: `api.jolpi.ca`, `api.openf1.org` izinli.

**Kullanıcı talimatları:** prompt v7; Caveman + Ponytail; tasarım HTML'i değiştirilmez; sahte veri gerçek gösterilmez.

**Açık:** `pipeline/static/teams_meta.json` (araç adı/teknik ekip) boş → UI "—". Pist km yok. Header'daki tasarım önizleme seçicisi (Canlı/Yükleniyor/Boş/Hata) duruyor.
**Sonraki:** teams_meta doldur; yayın (statik host) kullanıcı onayıyla.
