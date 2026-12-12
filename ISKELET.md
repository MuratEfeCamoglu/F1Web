# ISKELET – F1 Veri Bilimi & Web Analiz Platformu

## 1. Amaç
2026 ve geçmiş sezon F1 verisini istatistiğe + ML tahminine dönüştürüp pilot/takım/pist karşılaştırmasını interaktif web sitesinde sunmak.

**Hedef kullanıcı:** F1 meraklıları, veri bilimi öğrencileri, yarış analizi yapan içerik üreticileri.

## 2. Temel Özellikler
| Sayfa | İçerik |
|---|---|
| Ana Sayfa | Animasyonlu giriş, öne çıkan pilot/takım kartları, son yarış özeti |
| Pilotlar | Profil, sezon istatistikleri, pist bazlı performans |
| Pistler | Pist seç → 2 pilot/takım karşılaştır: hız, tur, sektör, lastik, pit |
| Puan Durumu | Pilot + takım tablosu, 4 dönemlik gelişim grafiği |
| Takımlar | Takım rengi/monogram, araç adı, kadro, teknik ekip |
| Yarış Analizi | Yarış seç → tur süreleri, pilot karşılaştırma, pit/lastik, tahmin |

## 3. MVP Kapsamı
- Sezonlar: 2024, 2025, 2026 (tamamlanan yarışlar).
- 6 sayfa, statik JSON ile çalışır.
- ML: sonraki yarış bitiş pozisyonu tahmini.

**Kabul kriterleri**
1. `python -m pipeline.build` hatasız `web/data/*.json` üretir.
2. 6 görünüm açılır, konsol hatası yok, 360px–1920px responsive.
3. Pistler sayfasında 2 pilot seçimi grafikleri günceller.
4. Puan Durumu 4 dönem grafiği gösterir.
5. ML modeli test MAE'si baseline'dan (grid = bitiş) düşük.
6. `pytest` ve Playwright smoke testleri yeşil.
7. Veri yoksa/erişilemezse UI açık hata/boş durumu gösterir; sahte veri gerçek gibi sunulmaz.

## 4. Teknoloji Yığını ve Seçim Nedenleri
| Katman | Seçim | Neden |
|---|---|---|
| Veri | **Jolpica-F1 API** (Ergast halefi) | Ücretsiz, anahtarsız; takvim, sonuç, grid, kadro |
| Veri | **OpenF1 API** | Ücretsiz geçmiş veri, anahtarsız; tur, sektör, hız tuzağı, lastik stint, pit duruş |
| HTTP | requests | Basit; disk cache `.cache/` (JSON dosya) |
| Analiz | Pandas, NumPy | İstek; standart |
| ML | scikit-learn `GradientBoostingRegressor` | Küçük tablo verisinde güçlü, ek bağımlılık yok |
| Frontend | HTML + CSS + Vanilla JS (ES modules) | İstek; build adımı yok |
| Grafik | Tasarımın kendi SVG grafikleri (`lineChart`, `barList`, `gauge`) | Ek bağımlılık yok, tasarıma birebir |
| Animasyon | GSAP 3.15 + ScrollTrigger + SplitText (`web/vendor/gsap/`, ücretsiz standart lisans) | Kaydırma tetikli giriş, harf animasyonu, parallax; CSS ile zor. CDN yok, site ağsız çalışır |
| Test | pytest; Playwright (Node, ortamda kurulu) | Ek kurulum yok |

**Reddedilenler:** FastF1 (2026 itibarıyla F1 livetiming hesap istiyor, hesapsız tur verisi gelmiyor), Chart.js (tasarımda SVG grafikler var), React/Vite, backend sunucu, XGBoost, Tailwind CSS (build adımı + ikinci stil kaynağı gerekir; mevcut tek `style.css` belirteç sistemi yeterli).

## 5. Mimari
```
Jolpica + OpenF1 ──► fetch.py (cache) ──► transform.py ──► model.py
                                              │
                                     build.py ▼
                                  web/data/**.json ──► web/index.html + js/app.js
```
- Offline batch: pipeline elle/zamanlı çalışır, JSON üretir.
- Site saf statik; herhangi statik host'ta yayınlanır.

## 6. Veri Sözleşmesi (web/data) – pipeline ↔ frontend
Şekiller tasarımdaki `getSeason`/`getDetail`/`predict` çıktısıyla aynı (design/pitwall.html satır ~809–930). Puan durumu, istatistik, kümülatif puan frontend'de hesaplanır (tasarım kodu).

`index.json`
```json
{"generated_at":"ISO","years":[2026,2025,2024],"sources":["Jolpica-F1","OpenF1"],"sample":false}
```
`{y}/season.json`
```json
{"year":2026,
 "teams":[{"id":"mclaren","name":"McLaren","color":"#ff8000","car":null,"principal":null,"tech":null}],
 "drivers":[{"num":4,"code":"NOR","name":"Lando Norris","cc":"GBR","team":"mclaren"}],
 "tracks":[{"id":"albert_park","gp":"Avustralya","circuit":"Albert Park","cc":"AUS","laps":58,"km":null}],
 "races":[{"round":1,"track_id":"albert_park","date":"2026-03-08","cancelled":false,
   "results":[{"code":"NOR","team":"mclaren","grid":1,"pos":1,"order":1,"dnf":false,"dnfLap":null,"points":25,"status":"Finished"}]}],
 "periods":[[1,2,3,4,5,6],[7,8,9,10,11,12],[13,14,15,16,17],[18,19,20,21,22]]}
```
- id'ler Jolpica (`constructorId`, `circuitId`); `code` = 3 harf kısaltma. `results[].team` yarış anındaki takım; `drivers[].team` son takım.
- `order` = bitiş sırası (DNF'ler sonda); `pos` DNF ise null. Sprint puanı dahil değil (sadece GP).
- `car/principal/tech` API'de yok → `pipeline/static/teams_meta.json` (elle, null = "—").
- `periods`: tamamlanan turlar 4 gruba (`numpy.array_split`).

`{y}/race_{round}.json` (OpenF1; satırlar sonuç sırasıyla)
```json
{"round":1,"fastest":{"code":"NOR","t":82.167},
 "rows":[{"code":"NOR","laps":[null,{"t":84.1,"c":"M","pit":false}],"stints":[{"c":"M","from":1,"to":17}],
   "best":82.167,"sectors":[27.1,22.3,32.7],"speed":318.0,
   "pitStops":[{"lap":17,"still":2.4,"lane":21.3}],"total":4986.8,"gap":0,"gapTxt":"1:23:06.801"}]}
```
- `laps[i]` = (i+1). tur; süre yoksa veya sürmediyse `null`. `c` ∈ S M H I W (bilinmiyor → null).
- `sectors` = en hızlı turun sektörleri; `speed` = maks hız tuzağı (km/s); `still` = duruş süresi (yoksa null), `lane` = pit şeridi süresi.

`{y}/predictions.json`
```json
{"model":"GradientBoostingRegressor","features":["grid","form3","team_form3","track_hist"],
 "mae":3.1,"baseline_mae":3.6,
 "races":{"5":{"rows":[{"code":"NOR","team":"mclaren","pred":1,"actual":2}],"mae":2.8,"top3hit":2}}}
```
- Walk-forward: tur r için model yalnız r'den önceki yarışlarla eğitilir (sızıntı yok). Yeterli geçmiş yoksa tur anahtarı yok → UI boş durum.
- `baseline_mae` = grid sırası = tahmin.

**ML özellikleri:** grid, son 3 yarış ort. bitiş, pistte geçmiş ort., takım son 3 yarış ort., quali farkı (pole'a sn). Hedef: bitiş pozisyonu. Zaman sıralı split (geleceği sızdırma yok).

## 7. Klasör Yapısı
```
pipeline/  fetch.py transform.py model.py build.py static/teams_meta.json
tests/     test_transform.py test_model.py fixtures/ e2e/smoke.mjs
web/       index.html css/style.css js/app.js data/
design/    pitwall.html   (Claude Design çıktısı, salt referans)
```

## 8. Güvenlik
- API anahtarı yok; yine de config `.env` (`.env.example` commit edilir, `.env` değil).
- Frontend JSON'u `textContent` ile basar; `innerHTML` + dış veri yok (XSS).
- Resmi F1/takım logoları ve araç fotoğrafları gömülmez (telif) → takım rengi + monogram + metin.

## 9. Performans
- API yanıtları `.cache/` altında → tekrar indirme yok, OpenF1 hız sınırına saygı.
- Yarış JSON'ları ayrı dosya, sayfa sadece seçileni yükler.
- Tur dizileri saniye (float, 3 ondalık) → küçük dosya.
- Grafikler saf SVG; animasyonlar `prefers-reduced-motion` saygılı.

## 10. Geliştirme Aşamaları
1. Dokümanlar + TASARIM_PROMPT ✅
2. Claude Design HTML → `design/pitwall.html` ✅
3. Pipeline (fetch → analyze → periods → build) + pytest
4. ML model + değerlendirme
5. Web sayfaları (tasarıma bağlı)
6. Playwright smoke + son kontrol

## 11. Riskler ve Varsayımlar
| Risk | Önlem |
|---|---|
| F1 livetiming hesap istiyor (FastF1 kullanılamaz) | OpenF1'e geçildi; `f1web` bulut ortamı `api.jolpi.ca` + `api.openf1.org` izinli |
| OpenF1 hız sınırı / eksik alan | Cache + yeniden deneme; eksik alan null → UI "—" |
| Az veri → zayıf ML | Baseline ile kıyas raporlanır, abartılmaz |
| Araç adı / teknik ekip API'de yok | `pipeline/static/teams_meta.json` elle doldurulur, boşsa "—" |

**Varsayımlar:** Türkçe arayüz; tek kullanıcı tipi, giriş/hesap yok; veri günlük değil yarış sonrası güncellenir.
