# Borsa Defteri 2

ABD borsası için kişisel defter (PWA). Orijinal Borsa Defteri'nin özelliklerini daha sade bir arayüzde toplar ve trade planı, risk kuralları, alarmlar ve işlem günlüğü ekler.

**Demo (örnek veriyle, gerçek değil):** https://esderiehub.github.io/borsa-defteri/?demo

Kendi verinle kullanmak için aynı adresi `?demo` olmadan aç, Ayarlar'dan örnek veriyi kapat ve Finnhub anahtarını gir. Anahtarlar yalnızca kendi cihazında saklanır.

Kurulum ve anahtarlar: [KURULUM.md](KURULUM.md). Yerelde: `node serve.js`, sonra http://localhost:5173

## Ekranlar

| Ekran | İçerik |
|---|---|
| Portföy | toplam değer, açık ve günlük kâr/zarar, pozisyonlar, izleme listesi, fiyat alarmları, yaklaşan bilançolar, portföy haberleri |
| Hisse | özet, temel puan (22 ölçüt), senaryolu hedef, DCF ve reverse DCF, 8 adımlı eleme ve 14 kırmızı bayrak, teknik görünüm ve grafik, trade planı, opsiyon yapıları ve GEX, insider, haberler |
| Tara | FinViz hazır taramaları kendi puanımızla sıralı, açılış aralığı kırılımı (ORB), tüm piyasada insider alımları |
| Günlük | bugünkü risk ve devre kesici, performans (kazanma oranı, R beklentisi, kâr faktörü, kurulum bazında), açık ve kapanmış işlemler |
| Ayarlar | veri kaynakları, tema, örnek veri, risk kuralları, puan ağırlıkları, yedek |

## Skillerden gelen kurallar

- **trader-exit:** stop girişten uzağa yuvarlanır; ORB stopu açılış aralığının orta noktası; varsayılan hedef 2R; fiyatın %0,05'inden dar risk reddedilir; stop girişten uzaklaştırılamaz; gün içi işlem için kapanış hatırlatması.
- **trader-budget:** adet = en küçük(en fazla kayıp / risk, pozisyon üst sınırı, en büyük emir, tampon sonrası nakit), tam hisse.
- **trader-risk:** işlem başı kayıp, R/R, günlük kayıp (bugünkü stop riskleri dahil), günlük işlem sayısı, engelli liste, emir büyüklüğü, açığa satış, NY saatine göre giriş penceresi ve NYSE tatilleri.
- **trader-timemachine:** 10.000 yollu Monte Carlo ve hissenin kendi geçmişinde aynı stop/hedefle tekrar.
- **trader-alerts, trader-news, trader-memory-core, trade-performance-coach, drawdown-circuit-breaker:** alarmlar, yeni haber işareti, tezli işlem günlüğü, performans özeti, günlük zarar sınırında devre kesici.

Yatırım tavsiyesi değildir. Uygulama hiçbir emir göndermez.
