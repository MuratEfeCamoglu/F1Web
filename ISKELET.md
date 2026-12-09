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
2. 6 sayfa açılır, konsol hatası yok, 360px–1920px responsive.
3. Pistler sayfasında 2 pilot seçimi grafikleri günceller.
4. Puan Durumu 4 dönem grafiği gösterir.
5. ML modeli test MAE'si baseline'dan (grid = bitiş) düşük.
6. `pytest` ve Playwright smoke testleri yeşil.
7. Veri yoksa/erişilemezse UI açık hata/boş durumu gösterir; sahte veri gerçek gibi sunulmaz.

## 4. Teknoloji Yığını ve Seçim Nedenleri
| Katman | Seçim | Neden |
|---|---|---|
| Veri | **FastF1** (MIT) | Ücretsiz, tur/sektör/lastik/pit/telemetri, 2018+, yerel cache |
| Veri | **Jolpica-F1 API** (Ergast halefi) | Ücretsiz, anahtarsız; puan, takvim, kadro |
| Analiz | Pandas, NumPy | İstek; standart |
| ML | scikit-learn `GradientBoostingRegressor` | Küçük tablo verisinde güçlü, ek bağımlılık yok |
| Frontend | HTML + CSS + Vanilla JS (ES modules) | İstek; build adımı yok |
| Grafik | Chart.js (MIT, `web/vendor/` içinde tek dosya) | Hafif, responsive, animasyonlu |
| Test | pytest, Playwright (Python) | Ortamda hazır, az kurulum |

**Reddedilenler:** React/Vite (build yükü), backend sunucu (statik JSON yeterli), D3 (fazla kod), XGBoost (gereksiz bağımlılık).

## 5. Mimari
```
FastF1 + Jolpica ──► pipeline/fetch.py ──► analyze.py / periods.py ──► model.py
                                                   │
                                          build.py ▼
                                       web/data/*.json ──► web/*.html + js (fetch)
```
- Offline batch: pipeline elle/zamanlı çalışır, JSON üretir.
- Site saf statik; herhangi statik host'ta yayınlanır.

## 6. Veri Modeli (web/data)
| Dosya | Alanlar |
|---|---|
| `meta.json` | `generated_at`, `seasons[]`, `source` |
| `drivers.json` | `[{id, code, name, number, team_id, country, stats:{starts,wins,podiums,points,avg_finish,avg_quali}, by_circuit:{circuit_id:{avg_finish,best_lap}}}]` |
| `teams.json` | `[{id, name, color, car, drivers[], tech_staff:{principal,technical_director}}]` |
| `circuits.json` | `[{id, name, country, laps, length_km}]` |
| `standings_{season}.json` | `{drivers:[{id,points,pos}], teams:[...], periods:[{p:1..4, rounds[], driver_points:{id:pts}, team_points:{id:pts}}], progression:{id:[cum_pts per round]}}` |
| `races/{season}_{round}.json` | `{info, results[], laps:{driver_id:[sec]}, sectors:{driver_id:[s1,s2,s3 best]}, speed_trap:{id:kmh}, stints:{id:[{compound,start,end}]}, pits:{id:[{lap,duration}]}}` |
| `predictions.json` | `{race, model:{mae,baseline_mae}, items:[{driver_id, pred_pos}]}` |

**Dönem tanımı:** Sezonun tamamlanan turları 4 eşit gruba bölünür (`numpy.array_split`).

**ML özellikleri:** grid, son 3 yarış ort. bitiş, pistte geçmiş ort., takım son 3 yarış ort., quali farkı (pole'a sn). Hedef: bitiş pozisyonu. Zaman sıralı split (geleceği sızdırma yok).

## 7. Klasör Yapısı
```
pipeline/  fetch.py analyze.py periods.py model.py build.py
tests/     test_analyze.py test_periods.py test_model.py e2e/test_pages.py
web/       index.html pilotlar.html pistler.html puan.html takimlar.html yaris.html
           css/style.css js/{api,charts,<sayfa>}.js vendor/chart.umd.js data/
design/    f1-design.html   (Claude Design çıktısı, salt referans)
```

## 8. Güvenlik
- API anahtarı yok; yine de config `.env` (`.env.example` commit edilir, `.env` değil).
- Frontend JSON'u `textContent` ile basar; `innerHTML` + dış veri yok (XSS).
- Resmi F1/takım logoları ve araç fotoğrafları gömülmez (telif) → takım rengi + monogram + metin.

## 9. Performans
- FastF1 cache (`FASTF1_CACHE`) → tekrar indirme yok.
- Yarış JSON'ları ayrı dosya, sayfa sadece seçileni yükler.
- Tur dizileri saniye (float, 3 ondalık) → küçük dosya.
- Chart.js tek dosya, `defer`; animasyonlar `prefers-reduced-motion` saygılı.

## 10. Geliştirme Aşamaları
1. Dokümanlar + TASARIM_PROMPT ✅
2. Claude Design HTML bekle → `design/f1-design.html`
3. Pipeline (fetch → analyze → periods → build) + pytest
4. ML model + değerlendirme
5. Web sayfaları (tasarıma bağlı)
6. Playwright smoke + son kontrol

## 11. Riskler ve Varsayımlar
| Risk | Önlem |
|---|---|
| Bu çalışma ortamında `api.jolpi.ca` ve `livetiming.formula1.com` erişilemiyor (2026-12-09 kontrol: bağlantı yok) | Ağ izni iste veya pipeline'ı kullanıcı makinesinde çalıştır; yoksa UI yalnızca `tests/fixtures` ile, "ÖRNEK VERİ" etiketiyle test edilir |
| FastF1 2026 verisi eksik/gecikmeli | Sadece tamamlanan oturumlar işlenir |
| Az veri → zayıf ML | Baseline ile kıyas raporlanır, abartılmaz |
| Teknik ekip bilgisi API'de yok | `pipeline/static/teams_meta.json` elle tutulur |

**Varsayımlar:** Türkçe arayüz; tek kullanıcı tipi, giriş/hesap yok; veri günlük değil yarış sonrası güncellenir.
