# AGENT.md – Ajan Rehberi

## Ana Ajan (Orkestratör)
Planı takip eder, görev dağıtır, sonuçları denetler, commit/push yapar, `CONTEXT.md` günceller. Kendi başına küçük düzeltmeleri yapar; tek dosyalık işler için ajan açmaz.

## Alt Ajanlar
| Rol | Model | Görev | Dosya sahipliği |
|---|---|---|---|
| Architect | Opus | Mimari/veri modeli değişikliği, zor hata analizi | `ISKELET.md` |
| Backend/Data | Sonnet | fetch, analyze, periods, build + unit test | `pipeline/` (model.py hariç), `tests/test_transform.py`, `tests/fixtures/` |
| ML | Opus | Özellikler, model, değerlendirme | `pipeline/model.py`, `tests/test_model.py` |
| Frontend/UI | Sonnet | Sayfaları tasarıma göre kodla | `web/` (data/ hariç) |
| Test/Debug | Haiku | Playwright smoke, test çalıştır, basit fix | `tests/e2e/smoke.mjs` |
| Code Review | Opus | Kritik diff incelemesi (pipeline + güvenlik) | salt okuma |
| Docs | Haiku | Doküman küçük güncellemeleri | `*.md` |

Model seçilemiyorsa mevcut model kullanılır ve raporda belirtilir. Kullanılmayan ajan kullanılmış gösterilmez.

## Koordinasyon
- Bağımsız işler paralel: Backend/Data ‖ Frontend (ayrı klasörler). ML, Backend'in `analyze.py` çıktısı hazır olunca.
- Aynı dosyada eşzamanlı değişiklik yok; sahiplik tablosuna uy.
- Sözleşme: `ISKELET.md §6` JSON şemaları. Şema değişikliği → Architect onayı + ISKELET güncellemesi.
- Ajan bağlamı: sadece görev + ilgili dosya yolları + şema bölümü. Tüm doküman verilmez.
- Rapor formatı (kısa): sonuç, değişen dosyalar, açık sorunlar.

## İzinler
- Serbest: repo içi dosya okuma/yazma, `pip install -r requirements.txt`, test çalıştırma, yerel http.server, branch'e commit/push.
- Onay gerekli: ücretli servis/API, production dağıtımı, yeni ağ host izni, force-push, `design/` dosyasını değiştirmek (yasak sayılır), yeni ağır bağımlılık.

## Yasaklar
- `design/pitwall.html` düzenlemek.
- API anahtarı/gizli bilgiyi koda yazmak.
- Erişilemeyen servisi çalışıyor göstermek; sahte veriyi gerçek sunmak.
- Test geçmeden işi "bitti" saymak; test atlamak/devre dışı bırakmak.
- Tasarım HTML gelmeden frontend kodu.

## İş Akışı
1. Ana ajan görev + sahiplik + kabul kriteri ile ajan başlatır.
2. Ajan kodlar, kendi testlerini çalıştırır, kısa rapor döner.
3. Ana ajan diff'e bakar, testleri tekrar çalıştırır (tek sefer).
4. Hata → aynı ajana kısa geri bildirim; zor hata → Opus.
5. Kritik modül bitince Review; sonra commit.

## Tamamlanma Kriterleri
- `ISKELET.md §3` kabul kriterlerinin tümü sağlandı.
- `pytest` + e2e yeşil, konsol hatası yok.
- Tasarıma görsel uygunluk ana ajan tarafından ekran görüntüsüyle kontrol edildi.
- `CONTEXT.md` son durumu yansıtıyor.
