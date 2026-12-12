# PITWALL – F1 Veri Bilimi & Web Analiz Platformu

2024–2026 Formula 1 sezonlarını gerçek veriyle inceleyen statik web sitesi. Python pipeline (Jolpica-F1 + OpenF1) veriyi çeker, işler, ML ile bitiş pozisyonu tahmini üretir ve `web/data/` altına JSON yazar. Tek sayfalık site (Vanilla JS, kendi SVG grafikleri) bu JSON'u gösterir. Sunucu yok, frontend build yok.

![Ana sayfa](docs/img/ana-sayfa.png)

## Görünümler

| Rota | İçerik |
|---|---|
| `#/ana-sayfa` | Başlangıç ışıkları → takım araçları vitrini (sıralamaya göre, 6 sn'de bir), son yarış kartı, son yarış kayan bandı |
| `#/pilotlar/<KOD>` | Pilot şeridi, büyük portre hero, 6 istatistik, sezon formu |
| `#/pistler` | Pist çizimi (OpenF1 konum verisi), A vs B pilot/takım karşılaştırma: tur, sektör, hız tuzağı, viraj/düzlük blokları, lastik stintleri, pit |
| `#/puan-durumu` | "Şampiyonanın hikâyesi": lider bloğu, kümülatif puan grafiği, liderlik değişimleri (sprint puanları dahil) |
| `#/takimlar` | Takım kartları → tam ekran takım sayfası: araç, pilotlar, yönetim, takım tarihi (eski adlar dahil) |
| `#/yaris-analizi/<tur>` | Sonuçlar, tur grafikleri (SC/VSC/kırmızı/sarı bayrak bantları, DNF, pit), stint şeridi, ML tahmini vs gerçek |

| Pilotlar | Pistler |
|---|---|
| ![Pilotlar](docs/img/pilotlar.png) | ![Pistler](docs/img/pistler.png) |

| Puan durumu | Takımlar |
|---|---|
| ![Puan durumu](docs/img/puan-durumu.png) | ![Takımlar](docs/img/takimlar.png) |

| Yarış analizi | Mobil (390 px) |
|---|---|
| ![Yarış analizi](docs/img/yaris-analizi.png) | <img src="docs/img/mobil.png" alt="Mobil" width="280"> |

## Özellikler

- **Gerçek veri:** 2024–2026 tüm yarışlar (Jolpica sonuç/puan/tur, OpenF1 stint/pit/konum/yarış kontrolü). Eksik OpenF1 turları Jolpica ile doldurulur; erişilemeyen veri UI'da boş/hata durumu olarak gösterilir, sahte veri yok.
- **ML tahmini:** GradientBoosting, walk-forward; hedef = bitiş pozisyonu, baseline = grid. MAE (model/grid): 2024 2.44/2.59 · 2025 2.83/2.87 · 2026 2.69/2.92.
- **Yarış olayları:** OpenF1 `race_control` → SC, VSC, kırmızı bayrak, sarı bayrak, DNF; kırmızı bayrak beklemesi pit stop sayılmaz.
- **Görseller:** F1 logosu, takım logosu, pilot portresi, araç görseli formula1.com'dan hotlink (`pipeline/static/media.json`). Yüklenmezse takım rengi + monogram + SVG siluet.
- **Animasyon:** GSAP (ScrollTrigger, SplitText) – sayfa geçişi, başlık harf harf, panel girişleri; kayan bant saf CSS. `prefers-reduced-motion` ile tümü kapanır.
- **Erişilebilirlik:** axe-core 1280 ve 390 px'te 0 ihlal; klavye odak halkası, ARIA etiketleri, yatay şeritlerde ok düğmeleri.
- **Duyarlı:** 420 / 600 / 768 / 1024 / 1280 / 1360 px kırılımları, mobilde alt menü.

## Kurulum

```bash
python -m venv .venv && source .venv/bin/activate
```

```bash
pip install -r requirements.txt
```

## Çalıştırma

Veriyi yeniden üret (opsiyonel; `web/data/` commit'li, site ağsız çalışır):

```bash
python -m pipeline.build
```

Siteyi aç (http://localhost:8000):

```bash
python -m http.server 8000 -d web
```

Ağ: `api.jolpi.ca`, `api.openf1.org`. OpenF1 ücretsiz katman hız sınırlı → istekler `.cache/` altında cache'lenir.

## Test

```bash
pytest -q
```

Playwright smoke (6 görünüm, konsol hatası, mobil; sunucu 8000'de açık olmalı):

```bash
node tests/e2e/smoke.mjs
```

## Yapı

```
pipeline/  fetch.py (ağ I/O) · transform.py · model.py · build.py (dosya yazma) · static/
tests/     test_*.py · fixtures/ · e2e/smoke.mjs
web/       index.html · css/style.css · js/app.js · vendor/gsap/ · data/
design/    pitwall.html (tasarım referansı, değiştirilmez)
docs/img/  README ekran görüntüleri
```

Ayrıntı: [ISKELET.md](ISKELET.md) (plan, veri sözleşmesi) · [CONTEXT.md](CONTEXT.md) (güncel durum) · [AGENT.md](AGENT.md) · [TASARIM_PROMPT.md](TASARIM_PROMPT.md)

## Veri kaynakları ve telif

- [Jolpica-F1](https://github.com/jolpica/jolpica-f1) (Ergast uyumlu API) · [OpenF1](https://openf1.org)
- Görsellerin telifi Formula One Management ve takımlara aittir; repoya kopyalanmaz, hotlink ile gösterilir. Proje ticari değildir, Formula 1 ile bağlantısı yoktur.
