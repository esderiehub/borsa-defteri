/**
 * Borsa Defteri aracısı (Google Apps Script web uygulaması).
 *
 * Tarayıcı Yahoo, FinViz ve OpenInsider'a doğrudan bağlanamaz (CORS). Bu betik
 * senin Google hesabında çalışır, veriyi o kaynaklardan alır ve uygulamaya JSON
 * olarak verir. Kurulum: ../KURULUM.md
 *
 * İşlemler (?islem=...):
 *   ping                          bağlantı testi
 *   gecmis   &t=AAPL              günlük (2 yıl) ve haftalık (3 yıl) mumlar
 *   gunici   &t=AAPL              bugünün 5 dakikalık mumları
 *   opsiyon  &t=AAPL[&vade=unix]  opsiyon zinciri (vade verilmezse en yakın)
 *   gex      &t=AAPL              0-45 gün vadelerin açık pozisyon ve IV'si
 *   tarama   &f=finviz_filtresi&adet=20
 *   insider  &gun=30              OpenInsider: tüm piyasada insider alımları
 *   orb      &liste=SPY,QQQ&dk=5  açılış aralığı kırılımı taraması
 *
 * Güvenlik: Proje Ayarları > Komut dosyası özellikleri'ne PAROLA eklersen her
 * istekte &p=PAROLA gerekir. Böylece adresini bilen başkası aracını kullanamaz.
 */

var UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
var SURUM = 1;

function doGet(e) {
  var p = (e && e.parameter) || {};
  try {
    var parola = PropertiesService.getScriptProperties().getProperty('PAROLA');
    if (parola && p.p !== parola) return cevap({ ok: false, hata: 'Parola yanlış ya da eksik.' });
    var islem = p.islem || 'ping';
    var v;
    if (islem === 'ping') v = { surum: SURUM, zaman: new Date().toISOString() };
    else if (islem === 'gecmis') v = gecmis(kod(p.t));
    else if (islem === 'gunici') v = gunici(kod(p.t));
    else if (islem === 'opsiyon') v = opsiyon(kod(p.t), p.vade);
    else if (islem === 'gex') v = gex(kod(p.t));
    else if (islem === 'tarama') v = tarama(String(p.f || ''), Math.min(60, Number(p.adet) || 20));
    else if (islem === 'insider') v = insider(Math.min(90, Number(p.gun) || 30));
    else if (islem === 'orb') v = orb(String(p.liste || 'SPY,QQQ,IWM'), Number(p.dk) === 15 ? 15 : 5);
    else throw new Error('Bilinmeyen işlem: ' + islem);
    v.ok = true;
    return cevap(v);
  } catch (err) {
    return cevap({ ok: false, hata: String(err && err.message || err) });
  }
}

function cevap(v) {
  return ContentService.createTextOutput(JSON.stringify(v)).setMimeType(ContentService.MimeType.JSON);
}

function kod(t) {
  var k = String(t || '').trim().toUpperCase();
  if (!/^[A-Z][A-Z0-9.\-]{0,9}$/.test(k)) throw new Error('Geçersiz hisse kodu.');
  return k.replace('.', '-'); // Yahoo: BRK.B -> BRK-B
}

function getir(url, basliklar) {
  var r = UrlFetchApp.fetch(url, { muteHttpExceptions: true, followRedirects: true, headers: Object.assign({ 'User-Agent': UA }, basliklar || {}) });
  if (r.getResponseCode() >= 400) throw new Error('Kaynak yanıtı HTTP ' + r.getResponseCode() + ' (' + url.split('?')[0] + ')');
  return r.getContentText();
}

function onbellekli(anahtar, saniye, f) {
  var c = CacheService.getScriptCache(), v = c.get(anahtar);
  if (v) return JSON.parse(v);
  var sonuc = f();
  var s = JSON.stringify(sonuc);
  if (s.length < 95000) c.put(anahtar, s, saniye);
  return sonuc;
}

// ------------------------------------------------------------ Yahoo mumları
function mumlar(t, aralik, sure) {
  var j = JSON.parse(getir('https://query1.finance.yahoo.com/v8/finance/chart/' + encodeURIComponent(t) + '?range=' + sure + '&interval=' + aralik + '&includePrePost=false'));
  var r = j.chart && j.chart.result && j.chart.result[0];
  if (!r) throw new Error((j.chart && j.chart.error && j.chart.error.description) || 'Mum verisi yok');
  var q = r.indicators.quote[0], ts = r.timestamp || [];
  var o = { zaman: [], o: [], h: [], l: [], c: [], v: [] };
  for (var i = 0; i < ts.length; i++) {
    if (q.close[i] == null || q.high[i] == null || q.low[i] == null) continue;
    o.zaman.push(ts[i]); o.o.push(q.open[i]); o.h.push(q.high[i]); o.l.push(q.low[i]); o.c.push(q.close[i]); o.v.push(q.volume[i] || 0);
  }
  o.dilim = r.meta && r.meta.exchangeTimezoneName;
  o.fiyat = r.meta && r.meta.regularMarketPrice;
  return o;
}

function gecmis(t) {
  return onbellekli('g:' + t, 900, function () {
    var gun = mumlar(t, '1d', '2y'), hafta = mumlar(t, '1wk', '3y');
    return { t: t, gun: gun, hafta: { h: hafta.h, l: hafta.l, c: hafta.c } };
  });
}

function gunici(t) {
  return onbellekli('i:' + t, 120, function () { return { t: t, mum: mumlar(t, '5m', '1d') }; });
}

// ------------------------------------------------------------ Yahoo opsiyon (çerez + crumb gerekir)
function yahooOturum(yenile) {
  var c = CacheService.getScriptCache();
  if (!yenile) { var s = c.get('yh-oturum'); if (s) return JSON.parse(s); }
  var r = UrlFetchApp.fetch('https://fc.yahoo.com', { muteHttpExceptions: true, followRedirects: false, headers: { 'User-Agent': UA } });
  var h = r.getAllHeaders()['Set-Cookie'];
  var cerez = (Array.isArray(h) ? h : [h]).filter(Boolean).map(function (x) { return String(x).split(';')[0]; }).join('; ');
  var crumb = UrlFetchApp.fetch('https://query2.finance.yahoo.com/v1/test/getcrumb', { muteHttpExceptions: true, headers: { 'User-Agent': UA, Cookie: cerez } }).getContentText();
  if (!crumb || crumb.length > 40 || /</.test(crumb)) throw new Error('Yahoo oturumu alınamadı.');
  var o = { cerez: cerez, crumb: crumb };
  c.put('yh-oturum', JSON.stringify(o), 6 * 3600);
  return o;
}

function opsiyonHam(t, vade) {
  var dene = function (yenile) {
    var o = yahooOturum(yenile);
    var url = 'https://query2.finance.yahoo.com/v7/finance/options/' + encodeURIComponent(t) + '?crumb=' + encodeURIComponent(o.crumb) + (vade ? '&date=' + Number(vade) : '');
    var r = UrlFetchApp.fetch(url, { muteHttpExceptions: true, headers: { 'User-Agent': UA, Cookie: o.cerez } });
    return r;
  };
  var r = dene(false);
  if (r.getResponseCode() === 401 || r.getResponseCode() === 403) r = dene(true);
  if (r.getResponseCode() >= 400) throw new Error('Opsiyon verisi alınamadı (HTTP ' + r.getResponseCode() + ').');
  var j = JSON.parse(r.getContentText());
  var s = j.optionChain && j.optionChain.result && j.optionChain.result[0];
  if (!s) throw new Error('Bu hissede opsiyon yok.');
  return s;
}

// Satır: [strike, alış, satış, son, iv, açık pozisyon, hacim]
function bacak(x) { return [x.strike, x.bid || 0, x.ask || 0, x.lastPrice || 0, x.impliedVolatility || 0, x.openInterest || 0, x.volume || 0]; }

function opsiyon(t, vade) {
  return onbellekli('o:' + t + ':' + (vade || ''), 300, function () {
    var s = opsiyonHam(t, vade), z = (s.options && s.options[0]) || {};
    return { t: t, spot: s.quote && s.quote.regularMarketPrice, vadeler: s.expirationDates || [], vade: z.expirationDate,
      calls: (z.calls || []).map(bacak), puts: (z.puts || []).map(bacak) };
  });
}

function gex(t) {
  return onbellekli('x:' + t, 900, function () {
    var ilk = opsiyonHam(t, null), spot = ilk.quote && ilk.quote.regularMarketPrice;
    var simdi = Date.now() / 1000, sinir = simdi + 45 * 86400;
    var vadeler = (ilk.expirationDates || []).filter(function (v) { return v <= sinir; }).slice(0, 8);
    var liste = vadeler.map(function (v, i) {
      var z = i === 0 && ilk.options[0] && ilk.options[0].expirationDate === v ? ilk.options[0] : (opsiyonHam(t, v).options[0] || {});
      var yakin = function (x) { return x.strike >= spot * 0.75 && x.strike <= spot * 1.25; };
      return { vade: v, calls: (z.calls || []).filter(yakin).map(function (x) { return [x.strike, x.openInterest || 0, x.impliedVolatility || 0]; }),
        puts: (z.puts || []).filter(yakin).map(function (x) { return [x.strike, x.openInterest || 0, x.impliedVolatility || 0]; }) };
    });
    return { t: t, spot: spot, vadeler: liste };
  });
}

// ------------------------------------------------------------ FinViz taraması
function tarama(f, adet) {
  if (!/^[a-z0-9_.,\-]*$/i.test(f)) throw new Error('Geçersiz filtre.');
  return onbellekli('f:' + f + ':' + adet, 600, function () {
    var html = getir('https://finviz.com/screener?v=111&o=-marketcap&f=' + encodeURIComponent(f));
    // FinViz bağlantı biçimi değişebiliyor: /quote.ashx?t=, /quote?t= ve data-ticker hepsi denenir.
    var kodlar = [], re = /(?:quote(?:\.ashx)?\?t=|data-ticker=")([A-Z0-9.\-]+)/g, m;
    while ((m = re.exec(html)) && kodlar.length < adet) if (kodlar.indexOf(m[1]) < 0) kodlar.push(m[1]);
    var toplam = (html.match(/#1 \/ (\d+)/) || [])[1];
    return { f: f, kodlar: kodlar, toplam: toplam ? Number(toplam) : kodlar.length };
  });
}

// ------------------------------------------------------------ OpenInsider
function hucreler(tr) {
  var o = [], re = /<td[^>]*>([\s\S]*?)<\/td>/g, m;
  // Etiket silme tırnak içindeki ">" karakterlerini atlar (OpenInsider'ın onmouseover özniteliklerinde var).
  while ((m = re.exec(tr))) o.push(m[1].replace(/<(?:[^>"']|"[^"]*"|'[^']*')*>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').trim());
  return o;
}
function sayi(s) { var n = Number(String(s).replace(/[$,+%]/g, '')); return isFinite(n) ? n : null; }

function insider(gun) {
  return onbellekli('n:' + gun, 1800, function () {
    var url = 'http://openinsider.com/screener?s=&o=&pl=&ph=&ll=&lh=&fd=' + gun + '&fdr=&td=0&tdr=&fdlyl=&fdlyh=&daysago=&xp=1&vl=25&vh=&ocl=&och=&sic1=-1&sicl=100&sich=9999&grp=0&nfl=&nfh=&nil=&nih=&nol=&noh=&v2l=&v2h=&oc2l=&oc2h=&sortcol=0&cnt=500&page=1';
    var html = getir(url), tablo = (html.match(/<table[^>]*class="tinytable"[\s\S]*?<\/table>/) || [])[0];
    if (!tablo) return { satirlar: [] };
    var satirlar = [], re = /<tr[^>]*>([\s\S]*?)<\/tr>/g, m;
    while ((m = re.exec(tablo))) {
      var h = hucreler(m[1]);
      if (h.length < 13) continue;
      // [bildirim, işlem tarihi, kod, şirket, kişi, unvan, tür, fiyat, adet, sahip olunan, tutar]
      satirlar.push([h[1], h[2], h[3], h[4], h[5], h[6], h[7], sayi(h[8]), sayi(h[9]), sayi(h[10]), sayi(h[12])]);
    }
    return { satirlar: satirlar };
  });
}

// ------------------------------------------------------------ ORB taraması
function nyTarih(unix) { return Utilities.formatDate(new Date(unix * 1000), 'America/New_York', 'yyyy-MM-dd'); }
function nySaat(unix) { return Utilities.formatDate(new Date(unix * 1000), 'America/New_York', 'HH:mm'); }

function orb(liste, dk) {
  var kodlar = liste.split(',').map(function (x) { return x.trim(); }).filter(Boolean).slice(0, 40).map(kod);
  return onbellekli('b:' + dk + ':' + kodlar.join(','), 240, function () {
    var istekler = kodlar.map(function (t) {
      return { url: 'https://query1.finance.yahoo.com/v8/finance/chart/' + encodeURIComponent(t) + '?range=5d&interval=5m&includePrePost=false', muteHttpExceptions: true, headers: { 'User-Agent': UA } };
    });
    var yanitlar = UrlFetchApp.fetchAll(istekler), satirlar = [], gelen = 0, gun = null;
    yanitlar.forEach(function (r, i) {
      if (r.getResponseCode() >= 400) return;
      var j = JSON.parse(r.getContentText()), s = j.chart && j.chart.result && j.chart.result[0];
      if (!s || !s.timestamp) return;
      var q = s.indicators.quote[0], ts = s.timestamp, gunler = {};
      for (var k = 0; k < ts.length; k++) {
        if (q.close[k] == null) continue;
        var d = nyTarih(ts[k]);
        (gunler[d] = gunler[d] || []).push({ s: nySaat(ts[k]), o: q.open[k], h: q.high[k], l: q.low[k], c: q.close[k], v: q.volume[k] || 0 });
      }
      var tarihler = Object.keys(gunler).sort(), son = tarihler[tarihler.length - 1], bugun = gunler[son];
      var nOr = dk / 5;
      if (!bugun || bugun.length < nOr) return;
      gelen++; gun = son;
      var or = bugun.slice(0, nOr), ust = Math.max.apply(null, or.map(function (b) { return b.h; })), alt = Math.min.apply(null, or.map(function (b) { return b.l; }));
      // Kapanmış son mum: Yahoo son mumu henüz bitmemiş olabilir, bir önceki alınır.
      var kapali = bugun.length > nOr + 1 ? bugun.slice(nOr, bugun.length - 1) : [];
      var ilk = null;
      for (var b = 0; b < kapali.length; b++) { if (kapali[b].c > ust) { ilk = { yon: 'yukari', s: kapali[b].s }; break; } if (kapali[b].c < alt) { ilk = { yon: 'asagi', s: kapali[b].s }; break; } }
      var sonMum = kapali.length ? kapali[kapali.length - 1] : null;
      var durum = sonMum ? (sonMum.c > ust ? 'yukari' : sonMum.c < alt ? 'asagi' : 'icinde') : 'bekliyor';
      // Göreli hacim: bugünkü OR hacmi / önceki günlerin aynı dilim ortalaması.
      var orHacim = or.reduce(function (a, x) { return a + x.v; }, 0), onceki = tarihler.slice(0, -1).map(function (d) { return gunler[d].slice(0, nOr).reduce(function (a, x) { return a + x.v; }, 0); }).filter(function (x) { return x > 0; });
      var ort = onceki.length ? onceki.reduce(function (a, x) { return a + x; }, 0) / onceki.length : null;
      satirlar.push({ t: kodlar[i], ust: ust, alt: alt, genislik: (ust - alt) / alt * 100, son: bugun[bugun.length - 1].c,
        durum: durum, ilk: ilk, hacimOrani: ort ? orHacim / ort : null, mumSayisi: bugun.length });
    });
    return { gun: gun, dk: dk, toplam: kodlar.length, gelen: gelen, alindi: new Date().toISOString(), satirlar: satirlar };
  });
}
