# Borsa Defteri: kurulum

Uygulama iki anahtarla tam çalışır. İkisi de ücretsizdir ve yalnızca senin cihazında saklanır.

| Ne | Ne için | Zorunlu mu |
|---|---|---|
| Finnhub anahtarı | fiyat, temel veriler, bilanço takvimi, insider, haberler | Evet |
| Aracı adresi (Apps Script) | grafik ve teknik analiz, trade planı, opsiyon, GEX, FinViz taraması, piyasa insider, ORB | Hayır, ama bu bölümler onsuz kapalı kalır |

## 1. Finnhub anahtarı

1. https://finnhub.io adresinde ücretsiz hesap aç.
2. Panodaki **API Key** değerini kopyala.
3. Uygulamada **Ayarlar > Veri kaynakları > Finnhub anahtarı** alanına yapıştır ve **Kaydet**.

Ücretsiz planın sınırı dakikada 60 istektir. Uygulama yanıtları önbelleğe alır, yine de büyük taramalarda biraz bekleyebilir.

## 2. Kendi aracını kur (Google Apps Script)

Aracı senin Google hesabında çalışan küçük bir betiktir. Yahoo, FinViz ve OpenInsider tarayıcıdan doğrudan okunamadığı için veriyi o alır ve uygulamaya iletir.

1. https://script.google.com adresine git, **Yeni proje**.
2. Açılan `Kod.gs` dosyasının içini sil, bu klasördeki `arac/Code.gs` dosyasının tamamını yapıştır, kaydet.
3. İsteğe bağlı ama önerilir: sol menüden **Proje Ayarları > Komut dosyası özellikleri > Komut dosyası özelliği ekle**. Ad `PAROLA`, değer kendi seçeceğin bir parola.
4. Sağ üstten **Dağıt > Yeni dağıtım**. Tür: **Web uygulaması**.
   - Şu kullanıcı olarak yürüt: **Ben**
   - Erişimi olanlar: **Herkes**
5. **Dağıt**'a bas. Google izin isteyecek: hesabını seç, "Google bu uygulamayı doğrulamadı" ekranında **Gelişmiş > (proje adı) projesine git** ve izin ver. Betik yalnızca dış sitelerden veri okur, Google hesabındaki dosyalara dokunmaz.
6. Verilen **Web uygulaması URL**'sini kopyala (`https://script.google.com/macros/s/.../exec`).
7. Uygulamada **Ayarlar > Veri kaynakları**: URL'yi **Aracı adresi** alanına, parola koyduysan **Aracı parolası** alanına yaz, **Kaydet**, sonra **Bağlantıyı dene**.

Betiği sonra değiştirirsen **Dağıt > Dağıtımları yönet > Düzenle > Sürüm: Yeni sürüm** ile yeniden dağıt. Adres aynı kalır.

## 3. Uygulamayı çalıştırma

- Bilgisayarda: bu klasörde `node serve.js`, sonra tarayıcıda http://localhost:5173
- Telefonda: klasörü GitHub Pages gibi bir HTTPS adresinde yayınla, adresi telefonda aç, tarayıcı menüsünden **Ana ekrana ekle**.

## Veri ve sınırlar

- Yahoo, FinViz ve OpenInsider verileri resmi olmayan, ücretsiz kaynaklardır. Gecikebilir, biçimleri değişirse aracı bozulabilir. Aracı hata verirse uygulama nedenini yazar.
- Portföy, işlem günlüğü, alarmlar ve anahtarlar yalnızca tarayıcının depolamasındadır. **Ayarlar > Yedek** ile dışa aktarıp başka cihaza alabilirsin.
- Puanlar, hedefler ve trade planı kendi kurallarımızdır. Eğitim ve kişisel takip içindir, yatırım tavsiyesi değildir. Bir stop emir gibi davranmaz: hızlı piyasada ya da açılış boşluğunda fiyat stopun ötesinde gerçekleşebilir.
