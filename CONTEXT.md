# CONTEXT – Güncel Durum

**Amaç:** PITWALL – F1 veri bilimi + statik web analiz platformu (detay: ISKELET.md).
**Aşama:** 5 – Geliştirme (tasarım `design/pitwall.html` alındı, incelendi).

**Kararlar:**
- Veri: Jolpica-F1 + OpenF1 (FastF1 elendi: F1 livetiming 2026'da hesap istiyor).
- Sunucusuz: pipeline → `web/data/**.json` (commit edilir) → tek sayfa site.
- Frontend = tasarım kodu bölünmüş (`web/index.html`, `css/style.css`, `js/app.js`); kurgusal veri üreticisi JSON yükleyiciyle değişir. Chart.js yok (tasarım SVG grafikleri).
- Sözleşme: ISKELET.md §6. ML: GradientBoosting walk-forward, baseline = grid.
- Bulut ortamı `f1web`: `api.jolpi.ca`, `api.openf1.org` izinli.

**Kullanıcı talimatları:** prompt v7; Caveman + Ponytail; tasarım HTML'i değiştirilmez; sahte veri gerçek gösterilmez.

**Açık:** teams_meta.json (araç adı/teknik ekip) elle doldurulacak.
**Sonraki:** pipeline + frontend (paralel) → ML → e2e → son kontrol.
