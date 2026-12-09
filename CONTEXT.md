# CONTEXT – Güncel Durum

**Amaç:** F1 veri bilimi + statik web analiz platformu (detay: ISKELET.md).
**Aşama:** 3 tamam → Claude Design HTML bekleniyor (`design/f1-design.html`).

**Tamamlanan:** ISKELET.md, CLAUDE.md, AGENT.md, TASARIM_PROMPT.md, .env.example, .gitignore, requirements.txt.
**Devam eden:** yok.

**Kararlar:** sunucusuz (pipeline → statik JSON), FastF1 + Jolpica, GradientBoosting, Vanilla JS + Chart.js, Türkçe UI, resmi logo yok.
**Kullanıcı talimatları:** prompt v7; Caveman + Ponytail; tasarım HTML'i değiştirilmez; sahte veri gerçek gösterilmez.

**Açık sorunlar:** Bulut ortamında api.jolpi.ca ve livetiming.formula1.com erişilemiyor → ağ izni veya yerel çalıştırma gerek.
**Sonraki adım:** Kullanıcı `design/f1-design.html` ekler → Aşama 4 (tasarım inceleme) → pipeline + frontend paralel.
