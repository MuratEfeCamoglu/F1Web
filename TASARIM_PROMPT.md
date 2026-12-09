# TASARIM_PROMPT – Claude Design'a verilecek prompt

Aşağıdaki bloğu olduğu gibi Claude Design'a yapıştır. Çıktıyı `design/f1-design.html` olarak projeye ekle.

---

**Proje:** "PITWALL" – Formula 1 veri bilimi ve yarış analiz platformu. 2026 ve geçmiş sezonların yarış verisini (tur/sektör süreleri, hız, lastik, pit stop, puan) istatistik ve makine öğrenmesi tahminleriyle görselleştirir. Arayüz dili Türkçe.

**Kullanıcılar:** F1 meraklıları, veri bilimi öğrencileri, yarış analizi yapan içerik üreticileri. Hem hızlı göz atma hem derin karşılaştırma isterler.

**Görsel dil:** Özgün, profesyonel, "pit duvarı telemetri ekranı" hissi. Koyu tema (karbon siyahı zemin), tek vurgu rengi + takım renkleri veri kodlaması için. Kondanse/geniş sans-serif başlıklar, tabular rakamlar (monospace sayı). İnce ızgara çizgileri, hız/yarış çizgisi motifleri. Resmi F1 logosu, takım logoları veya araç fotoğrafları KULLANMA; takımları renk şeridi + 3 harfli monogram, araçları sade SVG siluet ile göster. Pilotlar: numara + kısa kod (VER, HAM) + bayrak emojisi yerine ülke kodu.

**Sayfalar (tek HTML içinde, üst navigasyonla geçişli bölümler/sekmeler):**
1. **Ana Sayfa** – Animasyonlu giriş (start ışıkları sönerek açılış veya pistte akan hız çizgisi), sezon seçici, öne çıkan 3 pilot kartı, takım renk şeridi galerisi, son yarış özeti kartı, sonraki yarış tahmini teaser.
2. **Pilotlar** – Filtrelenebilir pilot kart ızgarası → seçilince profil paneli: numara, takım, ülke, sezon istatistikleri (start, galibiyet, podyum, puan, ort. bitiş, ort. sıralama), pist bazlı performans ısı haritası/tablosu.
3. **Pistler** – Pist seçici (liste + sade pist şeması) → "A vs B" karşılaştırma: iki pilot VEYA iki takım seç (toggle). Grafikler: tur süresi çizgi grafiği, sektör çubukları (S1/S2/S3), hız tuzağı, lastik stint şeridi (yatay zaman çizelgesi, compound renkleri), pit stop süreleri. Fark değerleri (+0.123s) vurgulu.
4. **Puan Durumu** – Pilot/Takım sekmeli tablo (pozisyon, değişim oku, puan, galibiyet). Altında sezonun 4 dönemine göre gelişim: kümülatif puan çizgi grafiği + dönem bazlı puan çubukları. Dönem seçici (D1–D4).
5. **Takımlar** – Takım kartları: renk şeridi, monogram, araç adı + SVG siluet, 2 pilot, teknik ekip (takım patronu, teknik direktör), sezon puan özeti.
6. **Yarış Analizi** – Sezon + yarış seçici → sonuç tablosu, tüm pilotların tur süresi grafiği (seçilebilir çizgiler), 2 pilot karşılaştırma, lastik strateji şeridi (tüm grid), pit stop analizi, ML tahmin kartı (tahmini sıralama + model hatası MAE ve "tahmin" uyarı etiketi).

**Kullanıcı akışları:**
- Ana Sayfa → pilot kartı → Pilotlar profil.
- Pistler → pist seç → A ve B seç → grafikler animasyonla güncellenir.
- Yarış Analizi → yarış seç → yükleniyor → veriler → tahmin kartı.

**Etkileşimler:** Hover tooltip'leri grafiklerde, seçicilerde arama, sekme geçiş animasyonu, sayıların sayarak artması, kart hover yükselmesi. `prefers-reduced-motion` desteklensin. Tüm kontroller klavyeyle kullanılabilir, görünür focus halkası, kontrast WCAG AA.

**Ekran durumları (her veri bölümü için örnek göster):** yükleniyor (iskelet/shimmer), boş ("Bu yarış için veri yok"), hata ("Veri kaynağına ulaşılamadı – tekrar dene" butonu), örnek veri etiketi ("ÖRNEK VERİ" rozeti).

**Responsive:** Mobil 360px (tek sütun, alt/hamburger navigasyon, tablolar yatay kaydırma, grafikler tam genişlik), tablet 768px (2 sütun), masaüstü 1280px+ (çok panelli dashboard). Karşılaştırma ekranı mobilde A/B üst üste.

**Teknik çıktı şartı:**
- Çıktı **yalnızca tek bir HTML dosyası** olsun; CSS `<style>`, JS `<script>` içinde. Harici framework yok (grafik yerine yer tutucu SVG/CSS çizimler yeterli).
- Renk, tipografi, boşluk değerlerini CSS değişkenleri (`:root`) olarak tanımla.
- Bileşenleri anlamlı class isimleriyle yaz (`.driver-card`, `.compare-panel`, `.stint-bar`, `.state-error` vb.).
- Örnek veri gerçekçi ama kurgusal olsun ve "ÖRNEK VERİ" ile işaretlensin.
