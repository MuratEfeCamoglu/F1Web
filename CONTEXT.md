# CONTEXT – Güncel Durum

**Amaç:** PITWALL – F1 veri bilimi + statik web analiz platformu (detay: ISKELET.md).
**Aşama:** 7 tamam – MVP çalışıyor, testler yeşil.

**Kararlar:**
- Veri: Jolpica-F1 + OpenF1 (FastF1 elendi: F1 livetiming hesap istiyor). 2024–2026 gerçek veri `web/data/` (3.4 MB, commit'li).
- Frontend = tasarım kodu (`web/index.html`, `css/style.css`, `js/app.js`), veri katmanı JSON yükleyici. Chart.js yok.
- ML: GradientBoosting walk-forward, hedef = bitiren pozisyonu, baseline = grid. MAE 2024 2.44/2.59, 2025 2.83/2.87, 2026 2.69/2.92.
- Bulut ortamı `f1web`: `api.jolpi.ca`, `api.openf1.org` izinli.

**Kullanıcı talimatları:** prompt v7; Caveman + Ponytail; tasarım HTML'i değiştirilmez; sahte veri gerçek gösterilmez.

**teams_meta:** 2026 tam (formula1.com takım sayfaları, Ara 2026 anlık). 2024/2025 bilinçli null (kapsam: yalnız son sezon) → UI "—". Önizleme seçicisi kaldırıldı.
**Pist km:** `pipeline/static/circuits_km.json` (2026, 23 pist, formula1.com race sayfaları "Circuit Length"); 2024/2025 null. Not: 2026 R16 "Bahrain GP in Malaysia" = Sepang.
**Açık:** API araştırması: anahtarsız kaynak yok; api-sports.io `/teams` (ücretsiz anahtar) reddedildi → statik formula1.com verisi.
**Sonraki:** yayın (statik host) kullanıcı onayıyla.

## Güncelleme (sprint puanı, görseller, pist karşılaştırma, animasyon)
- **Puan hatası düzeltildi:** sprint puanları çekilmiyordu. `build.py` artık `{J}/{y}/sprint.json` çekiyor; her sonuç satırında `spts` var. JS toplamları `points+spts`. 2026, Jolpica `driverstandings`/`constructorstandings` ile birebir aynı (Mercedes 736, Ferrari 545, Red Bull 485, McLaren 484; HAM 5.).
- **Görseller:** `pipeline/static/media.json` (2026 takım slug + pilot kimliği) → season.json `teams[].logo/carImg`, `drivers[].img`, `f1logo`. formula1.com hotlink; `imgOr()` hata olursa monogram/siluete düşer. 2024/2025'te görsel yok (yedek gösterilir).
- **Pist çizgisi:** `race_{rd}.json.outline` = yarışın en hızlı turundaki OpenF1 `location` x/y (≈300 nokta, 0..1000), `s` = sektör sınır indeksleri. 2026 R6 Monaco: OpenF1'de konum verisi yok → null, UI not gösterir.
- **Pistler:** "Pistte kim nerede hızlı?" paneli: sektör rengi = daha hızlı pilot/takım (`bestSec`: yarıştaki en iyi S1/S2/S3, pit çıkışı hariç), hız noktaları I1/I2/ST (`traps`), teorik en iyi Δ.
- **Ana sayfa:** start ışıkları sönünce takım araçları (sıralamaya göre) soldan girer; reduced-motion'da statik.
- **Takımlar:** karta tıkla → sağdan kayan panel: araç, pilot portreleri + istatistik, takım patronu ve teknik direktör. Esc/arka plan ile kapanır.
- Smoke testi formula1.com isteklerini yerel yer tutucuya yönlendirir (konteyner erişemez).

## Güncelleme · v2 görsel yenileme
- Ana sayfa = açılış vitrini: başlangıç ışıkları → her takımın aracı büyük, 5.2 sn'de bir sıradaki takıma geçer (soldan/sağdan giriş, hız çizgileri, dev takım adı). Duraklat/ileri/geri, nokta şeridi ilerleme çubuğu, ← → tuşları, üzerine gelince durur.
- Pilotlar: yan liste kalktı → yatay seçim şeridi; seçili pilot büyük portre "spotlight" (dev numara, takım rengi).
- Pistler: yan liste → yatay pist şeridi; büyük pist çizimi + üzerinde dönen araç noktası; A/B özet kartlarında karşı karşıya bakan portreler.
- `prefers-reduced-motion`: tüm yeni animasyonlar kapalı.

## Güncelleme · v3 (takım sayfası, pilot hero, viraj/düzlük)
- **Takımlar:** kart → tam ekran takım sayfası: dev takım adı + araç, pilotlar büyük portre kartı, yönetim, **Takım tarihi** (`web/data/history.json`: ilk sezon, sezon/galibiyet/podyum, şampiyonluk yılları, pilot şampiyonları, en çok kazananlar, tüm pilotlar). Kaynak Jolpica; eski adlar dahil (`pipeline/static/lineage.json`: aynı fabrika/giriş, gerekirse yıl aralığı; örn. Mercedes ← Brawn ← Honda 2006–08 ← BAR; Alpine ← Lotus F1/Renault ← Benetton ← Toleman; Audi ← Sauber/BMW Sauber/Alfa Romeo 2019–23). `names` = ad dönemleri; şampiyonluklarda `as` = o yılki ad.
- **Pilotlar:** seçili pilot = tam genişlik hero (dev portre, numara, 6 istatistik); altında sezon formu.
- **Pistler:** sektör renklendirme kalktı. Referans turun hız profilinden viraj (V, hız çukuru ≥%8 vmax) ve düzlük (D) blokları (`outline.seg`). Her pilotun en hızlı turu OpenF1 `location` ile bloklara bölünür (`race.mini.t[KOD]`, blok süreleri toplamı = tur). UI: harita blok blok renkli, Virajlar/Düzlükler listesi (km/h A/B, Δ, skor), üzerine gelince haritada vurgu. ±0.1 sn gürültü → "yaklaşık" notu.
- Mini veri yalnız son sezon (2026: 21/23). R6 Monaco: konum yok; R11 Budapeşte: konum akışı donuk (>%20 hareketsiz) → reddedildi, UI sektör listesine düşer.

## v5 (2026-12-10) – açık "poster" tema + yarış olayları
- Tema: krem zemin #f2f1ea, koyu zeytin metin #23251d, vurgu #d2ff00 (kullanıcı isteğiyle tasarımın koyu :root belirteçleri değişti). Fontlar: Inter Tight (başlık), DM Serif Display (ad/eyebrow), Permanent Marker (fırça yazı). Zeminde topografik kontur deseni.
- Pilot: büyük kesik portre (`c_fit,h_1400`), serif ad + ağır soyad, fırça `#numara`.
- Yarış olayları: `pipeline/transform.race_events` (OpenF1 `race_control`) → yarış JSON'unda `ev {sc,vsc,red,yellow,inc,dnf}`. Tur grafiklerinde bant (SC/VSC/kırmızı/sarı), ✕ DNF, ! olay, P pit işareti + açıklama.
- Puan durumu: "Şampiyonanın hikâyesi" – lider bloğu, özet kartları, büyük kümülatif grafik + liderlik değişimi çizgileri.
- v5.1: pilot portresi Cloudinary'de kafa-omuz kırpılır (`c_scale,w_1800/c_crop,g_north,w_1200,h_1300`), sütunun tamamını doldurur. Okunabilirlik: ikincil metin koyulaştı, etiketler büyüdü, en hızlı tur lime rozet, dar ekranda sonuç tablosunda takım sütunu gizli. Ortam ağına `media.formula1.com` eklendi (görsel kontrolü için).

## Veri denetimi (2026-12-11)
- Denetim: 2024–2026 tüm yarışlar; sonuç/dosya eksiği yok. Eksik: OpenF1 tur boşlukları (2025 R6 Miami tur 2–~25 tüm pilotlar; tekil turlar 2024 R4, 2026 R12/R22) ve 2026 R6/R11 pist çizgisi.
- Tur yedeği: `T.lap_gaps` boşluk görürse `{J}/{y}/{rd}/laps` çekilir, `T.jolpica_laps` → `race(jlaps=)` yalnız boş turları doldurur (lastik/pit OpenF1 stint/pit'ten).
- Pist çizgisi yedeği (`build.best_outline`): yarışın en hızlı turu → diğer pilotların en hızlı turları → sıralama en hızlı turu; yedekte `outline.ref` (UI etiketi). R6 Monaco = sıralama turu, R11 Budapeşte = BOT T4 (sonrası konum akışı donuk; mini yalnız BOT → UI sektör listesi).
- Kalan bilinen: 2025 R22 Vegas hız tuzağı (I1/I2) OpenF1'de yok; 2026 R19 2 tur lastik bilinmiyor, 9 pit'te pit-lane süresi yok.
- (2026-12-11 b) Viraj/düzlük: yarış konumu pilotların yarısından azını kapsıyorsa `mini` sıralama seansından (`mini.src="q"`, UI notu). R6 Monaco + R11 Budapeşte = 22 pilot (sıralama). Pistler: seçili pilotun o yarışta turu/konumu yoksa (ör. R12 VER erken DNF) yarış sırasına göre verisi olana geçilir (`ensurePair`, yarış başına bir kez).

## v6 (2026-12-12) – GSAP animasyon katmanı
- `web/vendor/gsap/` (gsap, ScrollTrigger, SplitText 3.15.1, npm'den). `app.js` `FX`: sayfa geçişinde eğik şerit süpürmesi, başlık harf harf (SplitText mask), paneller ekrana girince sırayla (ScrollTrigger.batch, yalnız dikey: yatay kayma mobil taşma yapar), pilot portresi parallax + imleç eğme, kart eğme (takım/pilot/pist), başlık altında son yarış bandı (`#ticker`, gerçek sonuç, hover'da durur). GSAP yoksa / reduced-motion → no-op.
- Tailwind reddedildi (ISKELET §4).

## v6.1 – Kırmızı bayrak / pit düzeltmesi
- `race_events`: kırmızı bayrak `flag=="RED"` yanında `"RED FLAG"` mesajıyla da algılanır (2026'da flag boş). Bitiş: GREEN / "WILL RESUME" / "RESUMED".
- `_red_wait`: kırmızı bayrak penceresinde (a-1..b tur) pitte bekleme pit stop sayılmaz; pit yolu <60 sn normal pit korunur. Hollanda 2026 ~1570 sn kayıtları gitti.
- A vs B pit: bir tarafta duruş süresi yoksa iki taraf da pit yolu süresiyle karşılaştırılır (`pitAvg`).
- Mobil: ML kartı MAE bloğu `flex:none`, sayaç animasyonunda taşma yok.

## v6.2 – Performans + imleç
- Kasma: slayt keyframe'lerindeki `filter:blur` ve hero/başlık üzerindeki `backdrop-filter` kaldırıldı (her karede yeniden boyama). Ölçüm (headless): ana sayfa en kötü kare 167 ms → 17 ms.
- Ana sayfa araçları: fare/odak üstündeyken durma kaldırıldı (hero tam ekran → hiç değişmiyordu). 6 sn'de bir otomatik geçiş; duraklat düğmesi duruyor.
- Animasyonlu imleç: dönen lastik (`.fx-cursor`), tıklanabilirde büyür/hızlanır; yalnız `pointer:fine` + hareket açıkken. Yazı alanlarında sistem imleci.
- Kayan bant: GSAP tween → saf CSS `transform` animasyonu (`tk-run`, -50%, süre = genişlik/70). Karede JS yok; üzerine gelince ve ekran dışında duraklar.
- Çizgi animasyonu (`.sc-lines`): ayrı katman (`will-change`, `contain:strict`); ekran dışında/başka görünümde `is-off` → duraklar. Ortak `pauseOffscreen()` (IntersectionObserver).

## v7 – Erişilebilirlik / UX + 2024–2025 görselleri
- `media.json`: 2024 ve 2025 takım/pilot slug'ları (her URL HEAD ile doğrulandı). 2024: 10/10 araç, 23/24 pilot (DOO 2024 portresi yok → monogram). 2025: 10/10, 21/21.
- axe-core (WCAG 2 A/AA + best-practice) 1280 ve 390 px'te 0 ihlal: sezon select adı, sürücü şeridi rolleri (`role=group`, buton `aria-pressed`), panel başlıkları h3→h2 (alt başlıklar h3), kontrast (delta renkleri, tahmin rozeti, alt menü açık zemin), benzersiz landmark adları, kaydırılabilir tablolar odaklanabilir.
- Odak halkası: koyu 3px çerçeve + limon hale (eski limon çerçeve açık zeminde 1.2:1 idi). Programatik odak (`tabindex=-1`) halkasız.
- İkonlar: metin glifleri (‹ › ❚❚ ▶ ✕ ← →) yerine tek tip SVG seti (`icon()`).
- Yatay şeritler (`railNav`): kenar soluklaştırma, fare için ok düğmeleri, dikey tekerlekle yatay kaydırma, scroll-snap.
- Yabancı adlar `lang="en"` (Türkçe büyük harf i→İ olmasın: KIMI ANTONELLI).
- Yabancı yazılan GP adları (`GP_EN`, şimdilik yalnız Abu Dhabi) da `lang="en"`: ABU DHABI. Türkçe adlar (İtalya, Singapur) tr kalır. Uzun soyad `fitText()` ile sütuna sığar.
- Ana sayfa kontrolleri ilk ekrana sığar (bant yüksekliği hesaba katıldı).
