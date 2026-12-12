/* Borsa Defteri: hesaplar. Ekrandan bağımsızdır, yalnızca sayı alır ve sayı döndürür.
   Eşikler kendi yöntemimizdir (başlangıç noktası, kural değil); yatırım tavsiyesi değildir. */
'use strict';

const ilk = (m, anahtarlar) => { for (const k of anahtarlar) if (sayiMi(m[k])) return m[k]; return null; };
const FK_ANAHTAR = ['peTTM', 'peExclExtraTTM', 'peBasicExclExtraTTM', 'peInclExtraTTM'];
const EPS_ANAHTAR = ['epsTTM', 'epsExclExtraItemsTTM', 'epsBasicExclExtraItemsTTM', 'epsInclExtraItemsTTM'];

// ============================================================ 1. temel puan
// [boyut, ad, değer(m, ek), kötü, iyi, negatif değer kuralı]
const METRIKLER = [
  ['Kalite', 'ROE', m => ilk(m, ['roeTTM', 'roeRfy']), 5, 30, 'yuzde'],
  ['Kalite', 'ROA', m => ilk(m, ['roaTTM', 'roaRfy']), 2, 15, 'yuzde'],
  ['Kalite', 'Brüt marj', m => ilk(m, ['grossMarginTTM', 'grossMarginAnnual']), 20, 65, 'yuzde'],
  ['Kalite', 'Net marj', m => ilk(m, ['netProfitMarginTTM', 'netProfitMarginAnnual']), 0, 25, 'yuzde'],
  ['Kalite', 'ROIC', (m, x) => x.t && sayiMi(x.t.roic) ? x.t.roic * 100 : null, 9, 25, 'yuzde'],
  ['Kalite', 'Nakit dönüşümü (FCF / net kâr)', (m, x) => x.t ? x.t.nakitDon : null, 0.5, 0.9, 'oran'],
  ['Kalite', 'Borç / özkaynak', m => ilk(m, ['totalDebt/totalEquityQuarterly', 'totalDebt/totalEquityAnnual']), 2, 0, 'kat'],
  ['Kalite', 'Cari oran', m => ilk(m, ['currentRatioQuarterly', 'currentRatioAnnual']), 0.8, 2.5, 'kat'],
  ['Değer', 'F/K', (m, x) => x.t && x.t.fkDuzeltildi ? x.t.duzFk : ilk(m, FK_ANAHTAR), 45, 12, 'kat', 'sifir'],
  ['Değer', 'Fiyat / satış', m => ilk(m, ['psTTM', 'psAnnual']), 12, 1.5, 'kat', 'sifir'],
  ['Değer', 'PD/DD', m => ilk(m, ['pbQuarterly', 'pbAnnual']), 12, 1.5, 'kat', 'sifir'],
  ['Değer', 'Fiyat / FCF', m => ilk(m, ['pfcfShareTTM', 'pfcfShareAnnual']), 50, 12, 'kat', 'sifir'],
  ['Değer', 'Temettü verimi', m => ilk(m, ['currentDividendYieldTTM', 'dividendYieldIndicatedAnnual']), 0, 4, 'yuzde', 'haric'],
  ['Büyüme', 'Gelir büyümesi 3Y', m => ilk(m, ['revenueGrowth3Y']), 0, 25, 'yuzde'],
  ['Büyüme', 'Gelir büyümesi yıllık', m => ilk(m, ['revenueGrowthTTMYoy', 'revenueGrowthQuarterlyYoy']), 0, 30, 'yuzde'],
  ['Büyüme', 'EPS büyümesi 3Y', m => ilk(m, ['epsGrowth3Y']), 0, 25, 'yuzde'],
  ['Büyüme', 'EPS büyümesi yıllık', m => ilk(m, ['epsGrowthTTMYoy', 'epsGrowthQuarterlyYoy']), 0, 30, 'yuzde'],
  ['Risk', 'Beta', m => ilk(m, ['beta']), 2, 0.8, 'kat'],
  ['Risk', '52 hafta zirvesine yakınlık', (m, x) => sayiMi(x.fiyat) && m['52WeekHigh'] > 0 ? x.fiyat / m['52WeekHigh'] : null, 0.6, 1, 'oran'],
  ['Risk', 'Net borç / FAVÖK', (m, x) => x.t ? x.t.ndFavok : null, 4, 1, 'kat'],
  ['Risk', 'Faiz karşılama', m => ilk(m, ['netInterestCoverageTTM', 'netInterestCoverageAnnual']), 2, 5, 'kat'],
  ['Risk', 'Pozitif kâr sürprizi oranı', (m, x) => { const s = (x.kazanc || []).slice(0, 4).map(r => r.surprisePercent).filter(sayiMi); return s.length ? s.filter(v => v > 0).length / s.length : null; }, 0.25, 1, 'oran']
];
const BOYUTLAR = ['Kalite', 'Değer', 'Büyüme', 'Risk'];

function puanla(m, ek, agirlik) {
  const satirlar = METRIKLER.map(([boyut, ad, f, kotu, iyi, birim, negatif]) => {
    const v = f(m, ek); let p = null;
    if (sayiMi(v)) {
      if (negatif === 'haric' && v <= 0) p = null;
      else if (negatif === 'sifir' && v <= 0) p = 0;
      else p = Math.round(sinirla((v - kotu) / (iyi - kotu) * 100, 0, 100));
    }
    return { boyut, ad, v, kotu, iyi, birim, p };
  });
  const boyut = {};
  for (const b of BOYUTLAR) { const ps = satirlar.filter(s => s.boyut === b && s.p !== null).map(s => s.p); boyut[b] = ps.length ? Math.round(ortalama(ps)) : null; }
  let pay = 0, payda = 0;
  for (const b of BOYUTLAR) if (boyut[b] !== null) { pay += boyut[b] * (agirlik[b] || 0); payda += agirlik[b] || 0; }
  return { satirlar, boyut, bilesik: payda ? Math.round(pay / payda) : null };
}
const puanYorum = p => p === null ? 'veri yok' : p >= 70 ? 'güçlü' : p >= 40 ? 'orta' : 'zayıf';
const metrikBicim = (v, birim) => !sayiMi(v) ? YOK : birim === 'yuzde' ? '%' + sayi(v, 1) : birim === 'oran' ? '%' + sayi(v * 100, 0) : sayi(v, 2);

// ============================================================ 2. değerleme
/** Senaryolu hedef: EPS x (1 + büyüme) x F/K. Baz büyüme = en düşük(EPS 3Y, gelir 3Y), üst sınır ayarlardan. */
function senaryolar(m, fiyat, a) {
  const eps = ilk(m, EPS_ANAHTAR), fkTtm = ilk(m, FK_ANAHTAR), fkIleri = ilk(m, ['forwardPE']);
  const g3 = [m.epsGrowth3Y, m.revenueGrowth3Y].filter(sayiMi);
  const gHam = g3.length ? Math.min(...g3) / 100 : null;
  const gKaynak = g3.length === 2 ? (m.epsGrowth3Y <= m.revenueGrowth3Y ? 'EPS 3Y (gelirden düşük)' : 'gelir 3Y (EPS\'ten düşük)')
    : sayiMi(m.revenueGrowth3Y) ? 'yalnız gelir 3Y' : sayiMi(m.epsGrowth3Y) ? 'yalnız EPS 3Y' : 'büyüme verisi yok, %0 varsayıldı';
  const g = sayiMi(gHam) ? sinirla(gHam, -0.3, a.ustSinir / 100) : 0;
  const fk = a.fkKaynak === 'ileri' && fkIleri > 0 ? fkIleri : fkTtm;
  const satir = (ad, b, carpan) => {
    const hEps = eps > 0 ? eps * (1 + b) : null, hFk = fk > 0 ? fk * carpan : null;
    const hedef = hEps !== null && hFk !== null ? hEps * hFk : null;
    return { ad, b, fk: hFk, eps: hEps, hedef, pot: hedef !== null && sayiMi(fiyat) ? hedef / fiyat - 1 : null };
  };
  const satirlar = [satir('Kötümser', g - 0.1, 0.75), satir('Baz', g, 1), satir('İyimser', g + 0.1, 1.2)];
  const w = [a.senAgirlik.kot, a.senAgirlik.baz, a.senAgirlik.iyi].map(x => Math.max(0, Number(x) || 0));
  const wt = w.reduce((x, y) => x + y, 0);
  const beklenen = satirlar.every(s => s.hedef !== null) && wt > 0 ? satirlar.reduce((x, s, i) => x + s.hedef * w[i], 0) / wt : null;
  return { eps, fkTtm, fkIleri, gHam, g, gKaynak, fk, satirlar, beklenen, beklenenPot: beklenen !== null && sayiMi(fiyat) ? beklenen / fiyat - 1 : null };
}
function dcfDeger(fcf, g, r, tg, n) { let pv = 0, cf = fcf; for (let t = 1; t <= n; t++) { cf *= 1 + g; pv += cf / Math.pow(1 + r, t); } return pv + cf * (1 + tg) / (r - tg) / Math.pow(1 + r, n); }
function basitDcf(m, fiyat, ev, pd, fcf, a) {
  if (!(fcf > 0) || !(pd > 0) || !sayiMi(fiyat) || !(a.iskonto > a.kalici)) return null;
  const g = sinirla(sayiMi(m.revenueGrowth3Y) ? m.revenueGrowth3Y / 100 : 0, -0.1, a.ustSinir / 100);
  const firma = dcfDeger(fcf, g, a.iskonto / 100, a.kalici / 100, a.yil);
  return { g, hisseBasi: (firma - ((ev ?? pd) - pd)) / pd * fiyat };
}
/** Reverse DCF: bugünkü değeri haklı çıkarmak için FCF yılda kaç büyümeli (ikiye bölme). */
function reverseDcf(deger, fcf, r, tg, n) {
  if (!(deger > 0)) return { hata: 'değer yok' };
  if (!(fcf > 0)) return { hata: 'FCF negatif ya da yok' };
  if (!(r > tg)) return { hata: 'iskonto kalıcı büyümeden büyük olmalı' };
  let lo = -0.5, hi = 1.5;
  if (dcfDeger(fcf, hi, r, tg, n) < deger) return { hata: '%150\'den fazla' };
  if (dcfDeger(fcf, lo, r, tg, n) > deger) return { hata: '−%50\'den az' };
  for (let i = 0; i < 100; i++) { const o = (lo + hi) / 2; if (dcfDeger(fcf, o, r, tg, n) < deger) lo = o; else hi = o; }
  return { g: (lo + hi) / 2 };
}
function veriKontrol(fkTtm, pd, fcf, dcf, fiyat) {
  const n = [];
  if (fkTtm > 0 && fkTtm < 3) n.push('F/K 3\'ün altında (' + sayi(fkTtm) + ')');
  if (sayiMi(fcf) && pd > 0 && fcf > pd) n.push('serbest nakit akışı piyasa değerinden büyük');
  if (dcf && fiyat > 0 && dcf.hisseBasi > 10 * fiyat) n.push('nakit akışına dayalı değer fiyatın 10 katından fazla');
  return n;
}
function tutarlilik(baz, dcf) {
  if (!sayiMi(baz) || !dcf || !sayiMi(dcf.hisseBasi)) return { seviye: 'belirsiz', sinif: '', aciklama: 'İki yöntemi karşılaştırmak için veri yok (FCF negatif ya da F/K yok).' };
  if (dcf.hisseBasi <= 0) return { seviye: 'düşük', sinif: 'eks', aciklama: 'Nakit akışına dayalı değer sıfırın altında. F/K hedefi tek başına yanıltıcı olabilir.' };
  const oran = baz / dcf.hisseBasi, kat = oran >= 1 ? oran : 1 / oran;
  const yon = 'F/K hedefi (' + usd(baz) + '), nakit akışı değerinin (' + usd(dcf.hisseBasi) + ') ' + sayi(kat) + ' katı ' + (oran >= 1 ? 'üstünde' : 'altında');
  if (kat <= 1.5) return { seviye: 'yüksek', sinif: 'art', aciklama: 'İki yöntem birbirine yakın: ' + yon + '.' };
  if (kat <= 2.5) return { seviye: 'orta', sinif: 'uyr', aciklama: 'Yöntemler kısmen ayrışıyor: ' + yon + '.' };
  return { seviye: 'düşük', sinif: 'eks', aciklama: 'Yöntemler çok ayrışıyor: ' + yon + '. Hedefleri temkinli oku.' };
}

// ============================================================ 3. eleme akışı ve kırmızı bayraklar
const SERMAYE_MALIYETI = 0.09;
const FINANS = /bank|insurance|sigorta/i;
/** Finnhub yıllık seri, yeniden eskiye. Oranlar kesir döner; birim son 5 yılın çoğunluğuna göre tespit edilir. */
function seri(m, ad, oran = true, esik = 1.5) {
  const s = (((m && m._seri) || {}).annual || {})[ad];
  if (!Array.isArray(s)) return [];
  const v = s.filter(x => x && sayiMi(x.v)).sort((a, b) => String(b.period).localeCompare(String(a.period))).map(x => x.v);
  const son = v.slice(0, 5);
  return oran && son.length && son.filter(x => Math.abs(x) > esik).length * 2 > son.length ? v.map(x => x / 100) : v;
}
/** Ham veriden türetilen büyüklükler (milyon $). */
function turet(m, fiyat, ev, pd, fcf, sektor) {
  const t = { finans: FINANS.test(sektor || '') };
  const ps = ilk(m, ['psTTM', 'psAnnual']), opm = ilk(m, ['operatingMarginTTM', 'operatingMarginAnnual']), npm = ilk(m, ['netProfitMarginTTM', 'netProfitMarginAnnual']), pe = ilk(m, FK_ANAHTAR);
  t.gelir = pd > 0 && ps > 0 ? pd / ps : null;
  t.faaliyet = t.gelir !== null && sayiMi(opm) ? t.gelir * opm / 100 : null;
  t.netKar = t.gelir !== null && sayiMi(npm) ? t.gelir * npm / 100 : pd > 0 && pe > 0 ? pd / pe : null;
  // Düzeltilmiş F/K: piyasa değeri / (faaliyet kârı x 0,79). Faaliyet dışı kazançları ayıklar.
  t.duzFk = t.faaliyet > 0 && pd > 0 ? pd / (t.faaliyet * 0.79) : null;
  t.nkOrani = t.faaliyet > 0 && sayiMi(t.netKar) ? t.netKar / t.faaliyet : null;
  t.fkDuzeltildi = t.nkOrani > 1.2 && sayiMi(t.duzFk);
  t.nakitDon = sayiMi(fcf) && t.netKar > 0 ? fcf / t.netKar : null;
  const evE = ilk(m, ['evEbitdaTTM']);
  t.favok = sayiMi(ev) && evE > 0 ? ev / evE : null;
  t.netBorc = sayiMi(ev) && sayiMi(pd) ? ev - pd : null;
  t.ndFavok = t.favok > 0 && sayiMi(t.netBorc) ? t.netBorc / t.favok : null;
  t.kapsama = ilk(m, ['netInterestCoverageTTM', 'netInterestCoverageAnnual']);
  // Kriz: FAVÖK yarıya iner, amortisman ve faiz aynı kalır.
  const faiz = t.kapsama > 0 && t.faaliyet > 0 ? t.faaliyet / t.kapsama : null;
  t.krizKapsama = faiz && t.favok > 0 ? (t.faaliyet - t.favok / 2) / faiz : null;
  t.krizNd = t.favok > 0 && sayiMi(t.netBorc) ? t.netBorc / (t.favok / 2) : null;
  const rg = m.revenueGrowth5Y, rs = m.revenueShareGrowth5Y;
  t.sulanma = sayiMi(rg) && sayiMi(rs) && rs > -100 ? (1 + rg / 100) / (1 + rs / 100) - 1 : null;
  const dy = ilk(m, ['currentDividendYieldTTM', 'dividendYieldIndicatedAnnual']);
  t.temettuFcf = dy > 0 && pd > 0 ? (fcf > 0 ? dy / 100 * pd / fcf : Infinity) : null;
  const rs1 = seri(m, 'roic', true, 3);
  t.roicSeri = rs1.length ? rs1 : seri(m, 'roicTTM', true, 3);
  t.roic = t.roicSeri.length ? t.roicSeri[0] : sayiMi(m.roiTTM) ? m.roiTTM / 100 : null;
  t.omSeri = seri(m, 'operatingMargin');
  return t;
}
const DURUM = { gecti: ['geçti', 'art'], dikkat: ['dikkat', 'uyr'], elendi: ['elendi', 'eks'], yok: ['veri yok', ''], elle: ['senin yargın', ''] };

function elemeAkisi(m, t, sen, rd) {
  const a = [], ek = (ad, durum, deger, not) => a.push({ ad, durum, deger, not });
  const finansNotu = 'Banka ve sigortada FCF, ROIC ve FAVÖK anlamlı değil. Sektör ölçütlerine bak (net faiz marjı, takipteki kredi, birleşik rasyo).';
  const g5 = sayiMi(m.revenueGrowth5Y) ? m.revenueGrowth5Y / 100 : null, g3 = sayiMi(m.revenueGrowth3Y) ? m.revenueGrowth3Y / 100 : null, g = g5 ?? g3;
  // 1 gelir
  if (g === null) ek('Gelir büyümesi', 'yok', YOK, '');
  else ek('Gelir büyümesi', g < 0 ? 'elendi' : 'gecti', (g5 !== null ? '5 yıl' : '3 yıl') + ', yıllık ' + yuzde(g),
    g < 0 ? 'Gelir yıllardır küçülüyor. Bilinçli portföy temizliği değilse elenir.' : 'Organik büyümeyi satın alma ve kur etkisinden 10-K\'da ayır.');
  // 2 marj trendi
  const om = t.omSeri;
  if (om.length >= 2) {
    let dusus = 0; for (let i = 0; i + 1 < om.length && om[i] < om[i + 1]; i++) dusus++;
    const k = Math.min(3, om.length - 1), fark = om[0] - om[k];
    const d = dusus >= 3 && (g3 ?? g ?? 0) > 0 ? 'elendi' : fark < -0.02 ? 'dikkat' : 'gecti';
    ek('Faaliyet marjı trendi', d, yuzde(om[0], 1, false) + ' (' + k + ' yıl önce ' + yuzde(om[k], 1, false) + ')',
      d === 'elendi' ? 'Gelir artarken marj ' + dusus + ' yıldır düşüyor: büyüme satın alınmış olabilir.' : d === 'dikkat' ? 'Marj ' + k + ' yılda ' + sayi(-fark * 100) + ' puan geriledi.' : 'Marj korunuyor ya da artıyor.');
  } else if (sayiMi(m.operatingMarginTTM) && sayiMi(m.operatingMargin5Y)) {
    ek('Faaliyet marjı trendi', m.operatingMarginTTM < m.operatingMargin5Y - 2 ? 'dikkat' : 'gecti', '%' + sayi(m.operatingMarginTTM) + ' (5 yıl ort. %' + sayi(m.operatingMargin5Y) + ')', 'Yıllık seri yok, son 12 ay 5 yıllık ortalamayla karşılaştırıldı.');
  } else ek('Faaliyet marjı trendi', 'yok', YOK, '');
  // 3 nakit
  if (t.finans) ek('Nakit dönüşümü', 'yok', YOK, finansNotu);
  else if (!(t.netKar > 0)) ek('Nakit dönüşümü', 'dikkat', 'net kâr negatif', 'Kâr yokken dönüşüm hesaplanmaz. Erken aşama bir büyüme şirketi mi, bak.');
  else if (!sayiMi(t.nakitDon)) ek('Nakit dönüşümü', 'yok', YOK, '');
  else {
    const fm = seri(m, 'fcfMargin'), nm = seri(m, 'netMargin');
    const yillik = fm.slice(0, 3).map((f, i) => nm[i] > 0 ? f / nm[i] : null).filter(sayiMi);
    const ucYil = yillik.length === 3 && yillik.every(v => v < 0.5);
    const d = ucYil && t.nakitDon < 0.5 && !((g3 ?? 0) > 0.25) ? 'elendi' : t.nakitDon < 0.6 || ucYil ? 'dikkat' : 'gecti';
    ek('Nakit dönüşümü', d, yuzde(t.nakitDon, 0, false) + (yillik.length ? ', yıllık ' + yillik.map(v => yuzde(v, 0, false)).join(', ') : ''),
      d === 'elendi' ? '3 yıldır %50\'nin altında: kâr nakde dönmüyor.' : d === 'dikkat' ? 'Sağlıklı aralık %80 ile %110 arası. Düşüklük genelde alacak ve stoktan gelir.'
        : t.nakitDon > 1.5 ? 'Nakit kârın çok üstünde. Kâr geçici düşük olabilir ya da borç ertelenmiş olabilir.' : 'Kâr nakde dönüyor.');
  }
  // 4 ROIC
  if (t.finans) ek('ROIC', 'yok', YOK, finansNotu);
  else if (!sayiMi(t.roic)) ek('ROIC', 'yok', YOK, '');
  else {
    const s = t.roicSeri.slice(0, 3), yillarca = s.length === 3 && s.every(v => v < SERMAYE_MALIYETI);
    const d = yillarca ? 'elendi' : t.roic < SERMAYE_MALIYETI ? 'dikkat' : 'gecti';
    ek('ROIC', d, yuzde(t.roic, 1, false) + (s.length > 1 ? ', önceki ' + s.slice(1).map(v => yuzde(v, 0, false)).join(', ') : ''),
      d === 'elendi' ? 'Yıllardır sermaye maliyetinin (%9) altında: büyüdükçe değer yok ediyor.' : d === 'dikkat' ? 'Sermaye maliyetinin (%9 varsayım) altında.' : 'Sermaye maliyetinin (%9 varsayım) üstünde.');
  }
  // 5 borç
  if (t.finans) ek('Net borç ve faiz yükü', 'yok', YOK, finansNotu);
  else if (!sayiMi(t.ndFavok) && !sayiMi(t.kapsama)) ek('Net borç ve faiz yükü', 'yok', YOK, '');
  else {
    const netNakit = sayiMi(t.netBorc) && t.netBorc <= 0;
    const d = !netNakit && sayiMi(t.krizKapsama) && t.krizKapsama < 2 ? 'elendi' : !netNakit && (t.ndFavok > 3 || (t.kapsama > 0 && t.kapsama < 5)) ? 'dikkat' : 'gecti';
    const p = [netNakit ? 'net nakit' : 'net borç/FAVÖK ' + sayi(t.ndFavok) + 'x'];
    if (t.kapsama > 0) p.push('faiz karşılama ' + sayi(t.kapsama) + 'x');
    if (!netNakit && sayiMi(t.krizKapsama)) p.push('krizde ' + (t.krizKapsama < 0 ? 'faaliyet zararı' : sayi(t.krizKapsama) + 'x karşılama'));
    ek('Net borç ve faiz yükü', d, p.join(', '), d === 'elendi' ? 'FAVÖK yarıya inerse faiz karşılama 2x\'in altına düşüyor.'
      : d === 'dikkat' ? 'Net borç/FAVÖK 3x\'e kadar rahat, 4x üstü kırılgan. Faiz karşılama 5x\'in altı zayıf. Döngüsel şirkette zirve FAVÖK\'e güvenme.' : 'Bilanço rahat (kriz senaryosu: FAVÖK yarıya iner).');
  }
  // 6 seyrelme
  if (!sayiMi(t.sulanma)) ek('Hisse sayısı (seyrelme)', 'yok', YOK, 'Hisse bazlı ödemeyi (SBC) 10-K\'dan kontrol et.');
  else ek('Hisse sayısı (seyrelme)', t.sulanma > 0.03 ? 'elendi' : t.sulanma > 0.01 ? 'dikkat' : 'gecti', 'yılda ' + yuzde(t.sulanma) + ' (5 yıl, tahmini)',
    (t.sulanma > 0.03 ? 'Hisse sayısı yılda %3\'ten hızlı artıyor. ' : t.sulanma > 0 ? 'Geri alım yalnız seyrelmeyi karşılıyorsa değer katmaz. ' : 'Hisse sayısı azalıyor. ') + 'SBC / FCF oranını 10-K\'dan kontrol et.');
  // 7 sermaye dağıtımı
  ek('Sermaye dağıtımı', 'elle', sayiMi(t.temettuFcf) ? 'temettü / FCF ' + (Number.isFinite(t.temettuFcf) ? yuzde(t.temettuFcf, 0, false) : '(FCF negatif)') : YOK,
    'Satın almalar değer yarattı mı, geri alımlar hangi fiyattan yapıldı, yönetim sözünü tuttu mu? Hedefleri sürekli kaçırıp dış etkenleri suçluyorsa elenir.');
  // 8 fiyat
  const iyimser = sen.satirlar[2].b, pes = seri(m, 'pe', false).filter(v => v > 0).slice(0, 5);
  const fkOrt = pes.length >= 3 ? ortalama(pes) : null, fkSimdi = t.fkDuzeltildi ? t.duzFk : sen.fkTtm;
  const tarihsel = sayiMi(fkOrt) && fkSimdi > 0 ? fkSimdi / fkOrt : null;
  if (!sayiMi(rd.g)) ek('Fiyat', tarihsel > 1.3 ? 'dikkat' : 'yok', tarihsel !== null ? 'F/K ' + sayi(fkSimdi) + ', ' + pes.length + ' yıl ort. ' + sayi(fkOrt) : YOK, 'Reverse DCF hesaplanamadı (' + (rd.hata || 'veri yok') + ').');
  else {
    const d = rd.g > iyimser ? 'elendi' : rd.g > sen.g || tarihsel > 1.3 ? 'dikkat' : 'gecti';
    ek('Fiyat', d, 'fiyatlanan büyüme ' + yuzde(rd.g) + ', iyimser senaryo ' + yuzde(iyimser) + (tarihsel !== null ? ', F/K kendi ortalamasının ' + sayi(tarihsel) + ' katı' : ''),
      d === 'elendi' ? 'Fiyat, iyimser senaryodaki büyümeden bile fazlasını istiyor.' : d === 'dikkat' ? [rd.g > sen.g ? 'Fiyat baz senaryodan hızlı büyüme varsayıyor.' : '', tarihsel > 1.3 ? 'F/K kendi geçmişinin belirgin üstünde.' : ''].filter(Boolean).join(' ') : 'Fiyatın istediği büyüme baz senaryonun içinde.');
  }
  return a;
}
const BAYRAKLAR = [
  'Net kâr artıyor, serbest nakit akışı artmıyor', 'Alacaklar gelirden çok daha hızlı büyüyor', 'Stoklar gelirden hızlı büyüyor',
  'Şirket hep düzeltilmiş rakamlarla konuşuyor, resmi rakamla fark açılıyor', 'Hisse bazlı ödeme (SBC) net kârdan büyük ya da FCF\'nin büyük kısmı',
  'Geri alım açıklanıyor ama hisse sayısı düşmüyor', 'Gelir artarken marj düşüyor', 'ROIC yıllardır sermaye maliyetinin altında',
  'Borcun büyük kısmı 12-24 ay içinde vadeli', 'Döngüsel şirket, borçluluk zirve FAVÖK ile hesaplanmış', 'Sık denetçi, CFO ya da muhasebe politikası değişikliği',
  'Hedefler tekrar tekrar kaçırılıyor, hep dış etkenler suçlanıyor', 'Seri satın almalar sürerken ROIC düşüyor', 'Temettü FCF\'nin %80\'inden fazla'
];
/** true = bayrak var, false = yok, null = veri yok (elle işaretlenir). */
function otomatikBayraklar(m, t, akis) {
  const devir = ad => { const s = seri(m, ad, false); return s.length >= 3 && s[2] > 0 ? s[0] / s[2] < 0.8 : null; };
  const om = t.omSeri, k = Math.min(3, om.length - 1), roic = akis.find(x => x.ad === 'ROIC');
  return { 0: sayiMi(t.nakitDon) ? t.nakitDon < 0.6 : null, 1: devir('receivablesTurnover'), 2: devir('inventoryTurnover'), 5: sayiMi(t.sulanma) ? t.sulanma > 0.005 : null,
    6: om.length >= 2 && sayiMi(m.revenueGrowth3Y) ? m.revenueGrowth3Y > 0 && om[0] < om[k] - 0.01 : null,
    7: t.finans || !roic || roic.durum === 'yok' ? null : roic.durum === 'elendi', 13: sayiMi(t.temettuFcf) ? t.temettuFcf > 0.8 : false };
}
/** Tek hisse için tüm temel hesap, bir kerede. */
function temelHesap(t, m, q, pr, kz, a) {
  const fiyat = q && q.c > 0 ? q.c : null;
  const pd = ilk(m, ['marketCapitalization']) ?? (pr && pr.marketCapitalization) ?? null;
  const ev = ilk(m, ['enterpriseValue']);
  const pfcf = ilk(m, ['pfcfShareTTM', 'pfcfShareAnnual']);
  const fcf = pd > 0 && pfcf ? pd / pfcf : null;
  const tr = turet(m, fiyat, ev, pd, fcf, pr && pr.finnhubIndustry);
  const puan = puanla(m, { t: tr, fiyat, kazanc: kz }, a.agirlik);
  const sen = senaryolar(m, fiyat, a), dcf = basitDcf(m, fiyat, ev, pd, fcf, a);
  const rd = reverseDcf(ev ?? pd, fcf, a.iskonto / 100, a.kalici / 100, a.yil);
  const akis = elemeAkisi(m, tr, sen, rd);
  return { t, fiyat, pd, ev, fcf, tr, puan, sen, dcf, rd, akis, bayrak: otomatikBayraklar(m, tr, akis),
    kontrol: veriKontrol(sen.fkTtm, pd, fcf, dcf, fiyat), uyum: tutarlilik(sen.satirlar[1].hedef, dcf) };
}

// ============================================================ 4. teknik
const ortSon = (a, n) => a.length >= n ? ortalama(a.slice(-n)) : null;
function ema(a, n) { const k = 2 / (n + 1), o = [a[0]]; for (let i = 1; i < a.length; i++) o.push(a[i] * k + o[i - 1] * (1 - k)); return o; }
function wilder(a, n = 14) { const k = 1 / n, o = []; let p = null; for (const v of a) { if (sayiMi(v)) p = p === null ? v : v * k + p * (1 - k); o.push(p); } return o; }
function sma(a, n) { const o = []; let t = 0; for (let i = 0; i < a.length; i++) { t += a[i]; if (i >= n) t -= a[i - n]; o.push(i >= n - 1 ? t / n : null); } return o; }

function gostergeler(g) {
  const { h, l, c } = g, n = c.length, s = n - 1;
  const e26 = ema(c, 26), e12 = ema(c, 12), m2 = e12.map((v, i) => v - e26[i]), sig = ema(m2, 9), hist = m2.map((v, i) => v - sig[i]);
  const d = c.map((v, i) => i ? v - c[i - 1] : null);
  const up = wilder(d.map(x => x === null ? null : Math.max(x, 0))), dn = wilder(d.map(x => x === null ? null : Math.max(-x, 0)));
  const rsi = dn[s] > 0 ? 100 - 100 / (1 + up[s] / dn[s]) : 100;
  const tr = c.map((_, i) => i ? Math.max(h[i] - l[i], Math.abs(h[i] - c[i - 1]), Math.abs(l[i] - c[i - 1])) : h[i] - l[i]);
  const atr = wilder(tr);
  const dm = yon => c.map((_, i) => { if (!i) return 0; const u = h[i] - h[i - 1], w = l[i - 1] - l[i]; return yon > 0 ? (u > w && u > 0 ? u : 0) : (w > u && w > 0 ? w : 0); });
  const ps = wilder(dm(1)), ns = wilder(dm(-1));
  const pdi = ps.map((v, i) => 100 * v / atr[i]), ndi = ns.map((v, i) => 100 * v / atr[i]);
  const adx = wilder(pdi.map((v, i) => v + ndi[i] > 0 ? 100 * Math.abs(v - ndi[i]) / (v + ndi[i]) : null));
  const ret = c.slice(-21).map((v, i, a) => i ? Math.log(v / a[i - 1]) : null).slice(1), mu = ortalama(ret);
  const hv20 = Math.sqrt(ret.reduce((x, y) => x + (y - mu) ** 2, 0) / (ret.length - 1)) * Math.sqrt(252);
  let kesisim = null;
  for (let i = 1; i < Math.min(30, n - 1); i++) { const a1 = hist[n - i], b1 = hist[n - i - 1]; if ((a1 > 0) !== (b1 > 0)) { kesisim = { yon: a1 > 0 ? 'yukarı' : 'aşağı', gun: i - 1 }; break; } }
  const s200 = ortSon(c, 200), s200once = n > 220 ? ortSon(c.slice(0, n - 20), 200) : null;
  return { fiyat: c[s], sma20: ortSon(c, 20), sma50: ortSon(c, 50), sma200: s200, s200egim: s200once ? (s200 / s200once - 1) * 100 : null,
    rsi, macd: m2[s], sinyal: sig[s], hist: hist[s], kesisim, adx: adx[s], diArti: pdi[s], diEksi: ndi[s], atr: atr[s], hv20,
    hi52: Math.max(...h.slice(-252)), lo52: Math.min(...l.slice(-252)), getiri20: n > 21 ? c[s] / c[s - 20] - 1 : null };
}
function salinim(h, l, k = 2) {
  const t = [], d = [];
  for (let i = k; i < h.length - k; i++) {
    if (h[i] === Math.max(...h.slice(i - k, i + k + 1))) t.push([i, h[i]]);
    if (l[i] === Math.min(...l.slice(i - k, i + k + 1))) d.push([i, l[i]]);
  }
  return [t, d];
}
/** Destek/direnç bölgeleri: son 1 yılın günlük ve 3 yılın haftalık salınımları, ATR'ye göre kümelenir. Güç = dokunuş ağırlığı. */
function bolgeler(gun, hafta, atr) {
  const h = gun.h.slice(-252), l = gun.l.slice(-252), c = gun.c.slice(-252), n = c.length, nk = [];
  salinim(h, l).forEach(ls => ls.forEach(([i, p]) => nk.push([p, 1 + (i >= n - 63 ? 1 : 0)])));
  if (hafta && hafta.h && hafta.h.length > 10) salinim(hafta.h.slice(-156), hafta.l.slice(-156)).forEach(ls => ls.forEach(([, p]) => nk.push([p, 2])));
  nk.sort((a, b) => a[0] - b[0]);
  const tol = Math.min(0.5 * atr, 0.015 * c[n - 1]), gr = []; let b = [];
  for (const x of nk) { if (b.length && x[0] - b[0][0] > tol) { gr.push(b); b = []; } b.push(x); }
  if (b.length) gr.push(b);
  return gr.map(b => { const w = b.reduce((s, x) => s + x[1], 0), alt = b[0][0], ust = b[b.length - 1][0];
    return { fiyat: b.reduce((s, x) => s + x[0] * x[1], 0) / w, guc: w, ad: alt === ust ? 'salınım ' + sayi(alt, 2) : 'bölge ' + sayi(alt, 2) + '–' + sayi(ust, 2) }; });
}
/** Yön skoru, −100 ile +100 arası. */
function yonSkoru(g) {
  let s = 0; const n = [], f = g.fiyat;
  if (sayiMi(g.sma50)) { s += f > g.sma50 ? 20 : -20; n.push('Fiyat SMA50\'nin ' + (f > g.sma50 ? 'üstünde' : 'altında')); }
  if (sayiMi(g.sma50) && sayiMi(g.sma200)) { s += g.sma50 > g.sma200 ? 20 : -20; n.push('SMA50 ' + (g.sma50 > g.sma200 ? 'SMA200\'ün üstünde' : 'SMA200\'ün altında')); }
  if (sayiMi(g.s200egim)) { const e = g.s200egim; s += e > 0.5 ? 10 : e < -0.5 ? -10 : 0; n.push('SMA200 eğimi ' + (e > 0.5 ? 'yukarı' : e < -0.5 ? 'aşağı' : 'yatay')); }
  if (sayiMi(g.hist)) { s += g.hist > 0 ? 15 : -15; n.push('MACD ' + (g.hist > 0 ? 'pozitif' : 'negatif') + (g.kesisim ? ' (' + (g.kesisim.gun ? g.kesisim.gun + ' gün önce ' : 'bugün ') + g.kesisim.yon + ' kesti)' : '')); }
  if (sayiMi(g.rsi)) { s += g.rsi >= 55 ? 15 : g.rsi <= 45 ? -15 : 0; n.push('RSI ' + sayi(g.rsi, 0)); }
  if (sayiMi(g.adx)) { const guclu = g.adx >= 25, y = g.diArti > g.diEksi ? 1 : -1; s += (guclu ? 20 : 5) * y; n.push('ADX ' + sayi(g.adx, 0) + ' (' + (guclu ? 'güçlü' : 'zayıf') + ' trend, ' + (y > 0 ? '+DI' : '−DI') + ' önde)'); }
  const skor = sinirla(s, -100, 100);
  return { skor, yon: skor >= 25 ? 'yukari' : skor <= -25 ? 'asagi' : 'yatay', nedenler: n };
}
/** Teknik trade planı (günlük mumlar): yapısal stop + hedef seviyeleri. trader-exit: stop girişten uzağa yuvarlanır. */
function teknikPlan(g, bolge, uzun) {
  const f = g.fiyat, atr = g.atr;
  const destek = bolge.filter(x => x.fiyat < f).sort((a, b) => b.fiyat - a.fiyat), direnc = bolge.filter(x => x.fiyat > f).sort((a, b) => a.fiyat - b.fiyat);
  const koruma = uzun ? destek : direnc, karsi = uzun ? direnc : destek;
  const dayanak = koruma.find(x => x.guc >= 2) || koruma[0] || null;
  let stop, stopNeden;
  if (dayanak) { stop = uzun ? dayanak.fiyat - 0.5 * atr : dayanak.fiyat + 0.5 * atr; stopNeden = dayanak.ad + (uzun ? ' altı, 0,5 ATR pay' : ' üstü, 0,5 ATR pay'); }
  else { stop = uzun ? f - 2 * atr : f + 2 * atr; stopNeden = 'yakın seviye yok, 2 ATR'; }
  const notlar = [];
  if (Math.abs(f - stop) > 3 * atr) { stop = uzun ? f - 2 * atr : f + 2 * atr; notlar.push('Yapısal stop 3 ATR\'den uzaktaydı; 2 ATR\'ye çekildi (' + stopNeden + ' yerine).'); stopNeden = '2 ATR (yapısal stop çok uzaktı)'; }
  stop = uzun ? Math.floor(stop * 100 + 1e-6) / 100 : Math.ceil(stop * 100 - 1e-6) / 100;
  const hedefler = karsi.slice(0, 3).map(x => ({ ad: x.ad, fiyat: x.fiyat }));
  hedefler.push({ ad: '30 günlük 1σ hareket (HV20)', fiyat: uzun ? f * (1 + g.hv20 * Math.sqrt(30 / 365)) : f * (1 - g.hv20 * Math.sqrt(30 / 365)), olasilik: true });
  if (!karsi.length) notlar.push('Bu yönde yakın teknik seviye yok; hedefler oynaklıktan ve R katından.');
  return { uzun, giris: f, stop, stopNeden, destek: destek.slice(0, 3), direnc: direnc.slice(0, 3), hedefler, notlar };
}

// ============================================================ 5. trade planı kuralları (trader-exit, trader-budget, trader-risk)
/** Plan doğrulama ve R/R. trader-exit: hedef = giriş + R x risk; risk fiyatın %0,05'inden küçükse ret. */
function planKontrol(p) {
  const uzun = p.stop < p.giris, risk = Math.abs(p.giris - p.stop), hata = [];
  if (!(p.giris > 0) || !(p.stop > 0)) hata.push('Giriş ve stop gerekli.');
  if (p.giris === p.stop) hata.push('Stop girişle aynı olamaz.');
  if (risk > 0 && risk < p.giris * 0.0005) hata.push('Risk fiyatın %0,05\'inden küçük: makas ve normal dalgalanma seni durdurur.');
  if (sayiMi(p.hedef) && (uzun ? p.hedef <= p.giris : p.hedef >= p.giris)) hata.push('Hedef girişin ' + (uzun ? 'üstünde' : 'altında') + ' olmalı.');
  return { uzun, risk, rr: sayiMi(p.hedef) && risk > 0 ? Math.abs(p.hedef - p.giris) / risk : null, hata };
}
/** trader-budget: adet = dört sınırın en küçüğü. Tam hisse. */
function boyutla(p, r, nakit) {
  const risk = Math.abs(p.giris - p.stop);
  const sinirlar = [
    { ad: 'İşlem başı en fazla kayıp', hesap: usd(r.maxKayip, 0) + ' / ' + usd(risk), adet: risk > 0 ? Math.floor(r.maxKayip / risk) : 0 },
    { ad: 'Pozisyon üst sınırı', hesap: '%' + r.maxPozYuzde + ' x ' + usd(r.butce, 0) + ' / ' + usd(p.giris), adet: Math.floor(r.butce * r.maxPozYuzde / 100 / p.giris) },
    { ad: 'En büyük emir', hesap: usd(r.maxEmir, 0) + ' / ' + usd(p.giris), adet: Math.floor(r.maxEmir / p.giris) },
    { ad: 'Nakit (tampon sonrası)', hesap: usd(nakit, 0) + ' / ' + usd(p.giris), adet: Math.floor(Math.max(0, nakit) / p.giris) }
  ];
  const adet = Math.max(0, Math.min(...sinirlar.map(s => s.adet)));
  const belirleyen = sinirlar.find(s => s.adet === adet);
  return { sinirlar, adet, belirleyen: belirleyen && belirleyen.ad, tutar: adet * p.giris, maxKayip: adet * risk };
}
/** trader-risk: girişler için kurallar. Sonuç: geçti/engel listesi + uyarılar. */
function riskKontrol(p, adet, r, durum) {
  const engel = [], uyari = [], k = planKontrol(p);
  engel.push(...k.hata);
  if (!k.uzun && !r.aciga) engel.push('Açığa satış ayarlarda kapalı.');
  if ((r.engelli || []).includes(p.t)) engel.push(p.t + ' engelli listende.');
  const tutar = adet * p.giris, kayip = adet * k.risk;
  if (adet < 1) engel.push('Adet sıfır: stop çok uzak ya da sınırlar çok dar.');
  if (adet >= 1 && tutar < r.minEmir) engel.push('Emir ' + usd(r.minEmir, 0) + ' altında.');
  if (tutar > r.maxEmir) engel.push('Emir ' + usd(r.maxEmir, 0) + ' üstünde.');
  if (kayip > r.maxKayip + 1e-9) engel.push('Stopta kayıp ' + usd(kayip) + ', işlem başı sınırın (' + usd(r.maxKayip, 0) + ') üstünde.');
  if (sayiMi(k.rr) && k.rr < r.minRR) engel.push('R/R ' + sayi(k.rr, 2) + ', en az ' + sayi(r.minRR, 2) + ' olmalı.');
  if (!sayiMi(k.rr)) uyari.push('Hedef yok, R/R hesaplanamadı.');
  if (durum.gunRisk + kayip > r.gunlukKayip) engel.push('Bugünkü işlemlerin stop riski ile birlikte ' + usd(durum.gunRisk + kayip) + ', günlük sınırın (' + usd(r.gunlukKayip, 0) + ') üstünde.');
  if (durum.gunIslem >= r.gunlukIslem) engel.push('Bugün ' + durum.gunIslem + ' işlem açtın, sınır ' + r.gunlukIslem + '.');
  if (durum.devreKesik) engel.push('Devre kesici: bugünkü gerçekleşen zarar günlük sınıra ulaştı. Yarın yeniden dene.');
  const pd = piyasaDurumu();
  if (p.gunici) {
    if (!pd.acik) engel.push('Piyasa kapalı (' + pd.neden + ').');
    else if (pd.saat < r.girisBas) engel.push('Giriş penceresi ' + r.girisBas + ' NY saatinde açılır.');
    else if (pd.saat > r.girisSon) engel.push('Giriş penceresi ' + r.girisSon + ' NY saatinde kapandı.');
  } else if (!pd.acik) uyari.push('Piyasa şu an kapalı (' + pd.neden + '). Açılışta fiyat boşluk yapabilir; risk yeniden hesaplanmalı.');
  if (pd.erken) uyari.push('Bugün erken kapanış: ' + pd.kapanis + ' NY.');
  return { gecti: !engel.length, engel, uyari, tutar, kayip, rr: k.rr, risk: k.risk };
}
/** Günlükten bugünün durumu: açılan işlem sayısı, stop riskleri, gerçekleşen kâr/zarar, devre kesici. */
function gunDurumu(liste, r) {
  const b = bugunStr();
  const bugunAcilan = liste.filter(x => x.tarih === b);
  const gunRisk = bugunAcilan.reduce((t, x) => t + Math.abs(x.giris - x.stop) * x.adet, 0);
  const kapananBugun = liste.filter(x => x.durum === 'kapali' && x.cikisTarih === b);
  const gercek = kapananBugun.reduce((t, x) => t + islemKz(x), 0);
  return { gunIslem: bugunAcilan.length, gunRisk, gercek, devreKesik: gercek <= -r.gunlukKayip };
}
const islemKz = x => x.durum === 'kapali' && sayiMi(x.cikis) ? (x.uzun === false ? x.giris - x.cikis : x.cikis - x.giris) * x.adet : 0;
const islemR = x => { const risk = Math.abs(x.giris - x.stop); return x.durum === 'kapali' && risk > 0 && sayiMi(x.cikis) ? (x.uzun === false ? x.giris - x.cikis : x.cikis - x.giris) / risk : null; };
/** İşlem günlüğü istatistiği (trade-performance-coach, weekly-performance-digest). Yalnızca kullanıcının kendi kayıtları. */
function gunlukIstatistik(liste) {
  const k = liste.filter(x => x.durum === 'kapali' && sayiMi(x.cikis));
  const rler = k.map(islemR).filter(sayiMi), kz = k.map(islemKz);
  const kazanan = kz.filter(v => v > 0), kaybeden = kz.filter(v => v < 0);
  const brutK = kazanan.reduce((a, b) => a + b, 0), brutZ = -kaybeden.reduce((a, b) => a + b, 0);
  let tepe = 0, birikim = 0, dd = 0;
  for (const v of [...k].sort((a, b) => String(a.cikisTarih).localeCompare(String(b.cikisTarih))).map(islemKz)) { birikim += v; tepe = Math.max(tepe, birikim); dd = Math.min(dd, birikim - tepe); }
  const kurulumlar = {};
  for (const x of k) { const ad = x.kurulum || 'belirtilmemiş'; const s = kurulumlar[ad] || (kurulumlar[ad] = { n: 0, r: [], kz: 0 }); s.n++; s.kz += islemKz(x); const r1 = islemR(x); if (sayiMi(r1)) s.r.push(r1); }
  const disiplin = k.filter(x => sayiMi(islemR(x)) && islemR(x) < -1.1).length;
  return { n: k.length, acik: liste.filter(x => x.durum !== 'kapali').length, kazanma: k.length ? kazanan.length / k.length : null,
    ortR: rler.length ? ortalama(rler) : null, beklenti: rler.length ? ortalama(rler) : null, pf: brutZ > 0 ? brutK / brutZ : null,
    toplam: kz.reduce((a, b) => a + b, 0), maxDd: dd, kurulumlar, stopAsimi: disiplin, ortKazanc: kazanan.length ? ortalama(kazanan) : null, ortKayip: kaybeden.length ? ortalama(kaybeden) : null };
}

// ============================================================ 6. olasılık (trader-timemachine)
/** Monte Carlo: geçmiş günlük getirilerden yeniden örnekleme ile N yol; her yolda önce hedefe mi stopa mı değdiğine bakılır.
    Gün içi yüksek/düşük, günlük aralığın kapanışa oranından yaklaşık hesaplanır. Bir simülasyondur, tahmin değil. */
function monteCarlo(g, p, gun = 20, n = 10000) {
  const c = g.c, h = g.h, l = g.l, N = c.length;
  if (N < 60 || !sayiMi(p.hedef)) return null;
  const bas = Math.max(1, N - 504), ret = [], yuk = [], dus = [];
  for (let i = bas; i < N; i++) { ret.push(Math.log(c[i] / c[i - 1])); yuk.push(Math.log(h[i] / c[i - 1])); dus.push(Math.log(l[i] / c[i - 1])); }
  const r = tohum(p.t + p.giris + p.stop + p.hedef), uzun = p.stop < p.giris;
  let hedef = 0, stop = 0, hic = 0;
  for (let k = 0; k < n; k++) {
    let x = p.giris, sonuc = 0;
    for (let d = 0; d < gun && !sonuc; d++) {
      const j = Math.floor(r() * ret.length), ust = x * Math.exp(yuk[j]), alt = x * Math.exp(dus[j]);
      const s = uzun ? alt <= p.stop : ust >= p.stop, t = uzun ? ust >= p.hedef : alt <= p.hedef;
      if (s && t) sonuc = r() < 0.5 ? 1 : -1; // aynı gün ikisi: sıra bilinmez, yarı yarıya
      else if (t) sonuc = 1; else if (s) sonuc = -1;
      x *= Math.exp(ret[j]);
    }
    if (sonuc > 0) hedef++; else if (sonuc < 0) stop++; else hic++;
  }
  // Geçmiş tekrar: son 2 yılın her gününden aynı yüzde stop/hedefle başlayıp gerçek mumlarda ne olduğuna bakar.
  const sY = (p.stop - p.giris) / p.giris, hY = (p.hedef - p.giris) / p.giris, gecmis = { hedef: 0, stop: 0, hic: 0, belirsiz: 0 };
  for (let i = bas; i < N - 1; i++) {
    const e = c[i], st = e * (1 + sY), hd = e * (1 + hY); let s = 0;
    for (let d = i + 1; d <= Math.min(N - 1, i + gun) && !s; d++) {
      const a1 = uzun ? l[d] <= st : h[d] >= st, b1 = uzun ? h[d] >= hd : l[d] <= hd;
      s = a1 && b1 ? 2 : b1 ? 1 : a1 ? -1 : 0;
    }
    if (s === 1) gecmis.hedef++; else if (s === -1) gecmis.stop++; else if (s === 2) gecmis.belirsiz++; else gecmis.hic++;
  }
  const gn = gecmis.hedef + gecmis.stop + gecmis.hic + gecmis.belirsiz;
  return { gun, n, hedef: hedef / n, stop: stop / n, hic: hic / n, gecmis: { ...gecmis, n: gn } };
}

// ============================================================ 7. opsiyon
function ncdf(x) { const t = 1 / (1 + 0.2316419 * Math.abs(x)), d = 0.3989422804014327 * Math.exp(-x * x / 2); const p = d * t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429)))); return x > 0 ? 1 - p : p; }
function bsFiyat(S, K, T, r, s, tip) {
  if (T <= 0 || s <= 0) return Math.max(0, tip === 'call' ? S - K : K - S);
  const d1 = (Math.log(S / K) + (r + s * s / 2) * T) / (s * Math.sqrt(T)), d2 = d1 - s * Math.sqrt(T);
  return tip === 'call' ? S * ncdf(d1) - K * Math.exp(-r * T) * ncdf(d2) : K * Math.exp(-r * T) * ncdf(-d2) - S * ncdf(-d1);
}
function bsDelta(S, K, T, r, s, tip) { const d1 = (Math.log(S / K) + (r + s * s / 2) * T) / (s * Math.sqrt(T)); return tip === 'call' ? ncdf(d1) : ncdf(d1) - 1; }
function ivBul(p, S, K, T, r, tip) { if (!(p > 0) || bsFiyat(S, K, T, r, 5, tip) < p) return null; let lo = 0.01, hi = 5; for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (bsFiyat(S, K, T, r, m, tip) > p) hi = m; else lo = m; } return (lo + hi) / 2; }
const FAIZ = 0.04;
/** Zincir satırı [K, alış, satış, son, iv, oi, hacim] -> nesne. */
function zincir(liste, tip, S, T) {
  return (liste || []).map(([k, b, a, s, iv0, oi, hac]) => {
    const canli = b > 0 && a > 0, orta = canli ? (b + a) / 2 : s;
    const iv = iv0 > 0.01 ? iv0 : (orta > 0 ? ivBul(orta, S, k, T, FAIZ, tip) : null);
    return { k, b, a, orta, canli, makas: canli && orta > 0 ? (a - b) / orta : null, iv, oi: oi || 0, hac: hac || 0, delta: iv ? bsDelta(S, k, T, FAIZ, iv, tip) : null };
  }).sort((x, y) => x.k - y.k);
}
/** Likidite kuralı: açık pozisyon >= 500 (ya da komşu 5 strike'ın her biri >= 100) ve makas <= %10. */
function likidite(z, k) {
  const i = z.findIndex(x => x.k === k); if (i < 0) return [false, 'strike yok'];
  const x = z[i]; let oiOk = x.oi >= 500;
  if (!oiOk) { const kom = z.slice(Math.max(0, i - 2), i + 3); oiOk = kom.length === 5 && kom.every(y => y.oi >= 100); }
  const n = [];
  if (!oiOk) n.push('açık pozisyon ' + x.oi + ' (500 altı)');
  if (x.makas === null) n.push('canlı alış/satış yok'); else if (x.makas > 0.10) n.push('makas %' + Math.round(x.makas * 100) + ' (%10 üstü)');
  return [oiOk && x.makas !== null && x.makas <= 0.10, n.join(', ') || 'uygun'];
}
const enYakin = (z, hedef, kosul) => { const d = z.filter(x => x.orta > 0 && (!kosul || kosul(x))); return d.length ? d.reduce((a, b) => Math.abs(b.k - hedef) < Math.abs(a.k - hedef) ? b : a) : null; };
const deltaIle = (z, hd) => { const d = z.filter(x => x.orta > 0 && sayiMi(x.delta)); return d.length ? d.reduce((a, b) => Math.abs(Math.abs(b.delta) - hd) < Math.abs(Math.abs(a.delta) - hd) ? b : a) : null; };
const bacakYap = (x, islem, tip) => ({ islem, tip, k: x.k, orta: x.orta, delta: x.delta });
function vadeKz(bacaklar, f) { let t = 0; for (const b of bacaklar) { const ic = b.tip === 'call' ? Math.max(0, f - b.k) : Math.max(0, b.k - f); t += b.islem === 'al' ? ic - b.orta : b.orta - ic; } return t * 100; }
function ustteOlasilik(S, K, T, s) { if (T <= 0 || s <= 0) return S > K ? 1 : 0; return ncdf((Math.log(S / K) - s * s / 2 * T) / (s * Math.sqrt(T))); }
function yapi(ad, bacaklar, c) {
  const { S, hedef, T, sigma, z } = c;
  const net = bacaklar.reduce((s, b) => s + (b.islem === 'al' ? b.orta : -b.orta), 0), kredi = net < 0;
  const N = 1201, izgara = Array.from({ length: N }, (_, i) => S * 0.3 + S * 1.7 * i / (N - 1)), pl = izgara.map(x => vadeKz(bacaklar, x));
  const maksKar = Math.max(...pl), maksZarar = Math.min(...pl), sinirsiz = pl[N - 1] > pl[N - 50] + 1;
  const bb = []; for (let i = 0; i < N - 1; i++) if (pl[i] * pl[i + 1] < 0) bb.push(izgara[i] + (izgara[i + 1] - izgara[i]) * (-pl[i]) / (pl[i + 1] - pl[i]));
  let pop;
  if (bb.length) { const nk = [S * 0.3, ...bb, S * 2]; pop = 0; for (let i = 0; i < nk.length - 1; i++) if (vadeKz(bacaklar, (nk[i] + nk[i + 1]) / 2) > 0) pop += ustteOlasilik(S, nk[i], T, sigma) - ustteOlasilik(S, nk[i + 1], T, sigma); }
  else pop = maksZarar > 0 ? 1 : 0;
  const u = [];
  for (const b of bacaklar) {
    const [ok, n] = likidite(z[b.tip], b.k); if (!ok) u.push('Likidite (' + b.islem + ' ' + b.k + ' ' + b.tip + '): ' + n);
    if (kredi && b.islem === 'sat' && sayiMi(b.delta) && (Math.abs(b.delta) < 0.2 || Math.abs(b.delta) > 0.3)) u.push('Kısa bacak deltası ' + sayi(Math.abs(b.delta), 2) + ' (kural 0,20 ile 0,30 arası)');
  }
  const st = [...new Set(bacaklar.map(b => b.k))].sort((a, b) => a - b);
  if (st.length > 1) { const gen = Math.max(...st.slice(1).map((v, i) => v - st[i])); if (gen > 0.04 * S) u.push('Spread genişliği fiyatın %' + sayi(gen / S * 100) + '\'i (kural en fazla %4)'); }
  const hk = vadeKz(bacaklar, hedef);
  return { ad, bacaklar, net: net * 100, kredi, maksKar: sinirsiz ? null : maksKar, maksZarar, bb, hedefKz: hk, pop, rr: maksZarar < 0 ? hk / -maksZarar : null, uyarilar: u, karAl: kredi ? -net * 100 / 2 : (net * 100) * 1.5 };
}
/** Vade: 21-45 gün, bilançoyu kapsamayan, 30 güne en yakın. */
function vadeSec(vadeler, bilanco) {
  const u = [], simdi = Date.now() / 1000;
  const aday = vadeler.map(v => [v, Math.round((v - simdi) / 86400)]);
  const uygun = aday.filter(x => x[1] >= 21 && x[1] <= 45);
  const bil = bilanco ? Date.parse(bilanco + 'T12:00:00Z') / 1000 : null;
  const temiz = uygun.filter(x => !(bil && bil >= simdi && bil <= x[0]));
  const havuz = temiz.length ? temiz : uygun.length ? uygun : aday;
  if (!temiz.length && uygun.length) u.push('21-45 gün aralığındaki tüm vadeler bilançoyu kapsıyor: IV bilanço sonrası düşer.');
  if (!uygun.length) u.push('21-45 gün aralığında vade yok, 30 güne en yakın seçildi.');
  return [havuz.reduce((a, b) => Math.abs(b[1] - 30) < Math.abs(a[1] - 30) ? b : a)[0], u];
}
function opsiyonHesapla(oz, c) {
  const S = oz.spot || c.S, T = Math.max(1, (oz.vade - Date.now() / 1000) / 86400) / 365;
  const z = { call: zincir(oz.calls, 'call', S, T), put: zincir(oz.puts, 'put', S, T) };
  const atm = ['call', 'put'].map(tp => enYakin(z[tp], S)).filter(x => x && sayiMi(x.iv));
  const sigma = atm.length ? ortalama(atm.map(x => x.iv)) : c.hv20;
  const ac = enYakin(z.call, S), ap = enYakin(z.put, S), straddle = ac && ap ? ac.orta + ap.orta : null;
  const o = c.hv20 ? sigma / c.hv20 : null, ivd = o >= 1.25 ? 'pahalı' : o !== null && o <= 0.9 ? 'ucuz' : 'normal';
  const ctx = { S, hedef: c.hedef, T, sigma, z }, yapilar = [];
  if (c.yon === 'yukari' || c.yon === 'asagi') {
    const yuk = c.yon === 'yukari', tip = yuk ? 'call' : 'put', karsi = yuk ? 'put' : 'call', df = z[tip], dk = z[karsi], etk = yuk ? 'Boğa call' : 'Ayı put';
    const uzun = deltaIle(df, 0.6); if (uzun) yapilar.push(yapi('Uzun ' + tip + ' (yaklaşık 0,60 delta)', [bacakYap(uzun, 'al', tip)], ctx));
    const al = enYakin(df, S), sat = al ? enYakin(df, c.hedef, x => yuk ? x.k > al.k : x.k < al.k) : null;
    if (al && sat) yapilar.push(yapi(etk + ' spread (borç): ATM al, hedefte sat', [bacakYap(al, 'al', tip), bacakYap(sat, 'sat', tip)], ctx));
    const otesi = dk.filter(x => (yuk ? x.k <= c.stop : x.k >= c.stop) && sayiMi(x.delta) && x.orta > 0);
    const kisa = otesi.length ? otesi.reduce((a, b) => Math.abs(Math.abs(b.delta) - 0.25) < Math.abs(Math.abs(a.delta) - 0.25) ? b : a) : deltaIle(dk, 0.25);
    if (kisa) { const uk = enYakin(dk, yuk ? kisa.k - 0.04 * S : kisa.k + 0.04 * S, x => yuk ? x.k < kisa.k : x.k > kisa.k);
      if (uk) yapilar.push(yapi((yuk ? 'Boğa put' : 'Ayı call') + ' spread (kredi): kısa bacak stopun ötesinde', [bacakYap(kisa, 'sat', karsi), bacakYap(uk, 'al', karsi)], ctx)); }
  } else {
    const kp = deltaIle(z.put.filter(x => x.k <= c.alt), 0.25) || deltaIle(z.put, 0.25), kc = deltaIle(z.call.filter(x => x.k >= c.ust), 0.25) || deltaIle(z.call, 0.25);
    if (kp && kc) { const up = enYakin(z.put, kp.k - 0.04 * S, x => x.k < kp.k), uc = enYakin(z.call, kc.k + 0.04 * S, x => x.k > kc.k);
      if (up && uc) yapilar.push(yapi('Demir kondor (kredi): kısa bacaklar destek ve direnç dışında', [bacakYap(up, 'al', 'put'), bacakYap(kp, 'sat', 'put'), bacakYap(kc, 'sat', 'call'), bacakYap(uc, 'al', 'call')], { ...ctx, hedef: S })); }
  }
  const sira = y => ivd === 'pahalı' ? (y.kredi ? 0 : y.bacaklar.length === 1 ? 2 : 1) : ivd === 'ucuz' ? (y.kredi ? 2 : 0) : 0;
  yapilar.sort((a, b) => sira(a) - sira(b) || a.uyarilar.length - b.uyarilar.length);
  return { S, T, sigma, straddle, ivd, ivHv: o, yapilar, canliYok: !z.call.some(x => x.canli) };
}

// GEX / VEX. Varsayım: piyasa yapıcı call'da alıcı (+), put'ta satıcı (−). Vadeler 0-45 gün, strike spot ±%25.
function gexHesapla(gx) {
  const S = gx.spot, simdi = Date.now() / 1000, bac = [];
  for (const v of gx.vadeler || []) {
    const gun = (v.vade - simdi) / 86400; if (gun < -1 || gun > 46) continue;
    const T = Math.max(gun, 1) / 365;
    for (const tip of ['call', 'put']) for (const [k, oi, iv] of v[tip + 's'] || []) if (oi > 0 && iv > 0.01 && iv < 4.99) bac.push({ k, tip, oi, iv, T, isaret: tip === 'call' ? 1 : -1 });
  }
  if (!bac.length) return { veriYok: true };
  const maruz = (b, P) => { const sq = b.iv * Math.sqrt(b.T), d1 = (Math.log(P / b.k) + (FAIZ + b.iv * b.iv / 2) * b.T) / sq, d2 = d1 - sq, phi = Math.exp(-d1 * d1 / 2) / Math.sqrt(2 * Math.PI), n = b.isaret * b.oi * 100; return [n * phi / (P * sq) * P * P * 0.01, n * (-phi * d2 / b.iv) * P * 0.01]; };
  const st = new Map(); let tg = 0, tv = 0;
  for (const b of bac) { const [g, v] = maruz(b, S); tg += g; tv += v; const s = st.get(b.k) || { k: b.k, call: 0, put: 0, net: 0 }; s[b.tip] += g; s.net += g; st.set(b.k, s); }
  const izgara = Array.from({ length: 81 }, (_, i) => S * (0.8 + 0.005 * i)), egri = izgara.map(P => bac.reduce((t, b) => t + maruz(b, P)[0], 0));
  let flip = null, enIyi = null;
  for (let i = 0; i < izgara.length - 1; i++) if (egri[i] === 0 || egri[i] * egri[i + 1] < 0) {
    const x = egri[i + 1] !== egri[i] ? izgara[i] + (izgara[i + 1] - izgara[i]) * (-egri[i]) / (egri[i + 1] - egri[i]) : izgara[i];
    if (enIyi === null || Math.abs(x - S) < enIyi) { flip = x; enIyi = Math.abs(x - S); }
  }
  const sl = [...st.values()], ust = sl.filter(s => s.k >= S), alt = sl.filter(s => s.k <= S);
  const callD = (ust.length ? ust : sl).reduce((a, b) => b.call > a.call ? b : a), putD = (alt.length ? alt : sl).reduce((a, b) => b.put < a.put ? b : a);
  const toplamOi = bac.reduce((t, b) => t + b.oi, 0);
  return { spot: S, gex: tg, vex: tv, rejim: tg > 0 ? 'artı' : 'eksi', flip, callDuvar: callD.k, putDuvar: putD.k, toplamOi, veriZayif: toplamOi < 10000 || bac.length < 20,
    enGuclu: [...sl].sort((a, b) => Math.abs(b.net) - Math.abs(a.net)).slice(0, 5), vadeSay: (gx.vadeler || []).length };
}
function gexUyarilar(x, uzun, f, hedef, stop) {
  if (!x || x.veriYok) return [];
  const u = [];
  if (uzun && hedef > x.callDuvar) u.push('Hedef (' + sayi(hedef, 2) + ') call duvarının (' + sayi(x.callDuvar, 2) + ') ötesinde: duvar direnç gibi çalışabilir.');
  if (!uzun && hedef < x.putDuvar) u.push('Hedef (' + sayi(hedef, 2) + ') put duvarının (' + sayi(x.putDuvar, 2) + ') ötesinde: duvar destek gibi çalışabilir.');
  if (sayiMi(x.flip)) {
    if (uzun && stop < x.flip && x.flip < f) u.push('Fiyat stopa giderken sıfır gamma seviyesinin (' + sayi(x.flip, 2) + ') altına iner: düşüş hızlanabilir, stop kayabilir.');
    if (!uzun && f < x.flip && x.flip < stop) u.push('Fiyat stopa giderken sıfır gamma seviyesinin (' + sayi(x.flip, 2) + ') üstüne çıkar: yükseliş hızlanabilir.');
  }
  if (x.veriZayif) u.push('Opsiyon verisi zayıf (açık pozisyon az): GEX güvenilir değil.');
  return u;
}
const milyonUsd = v => (v < 0 ? '−' : '+') + '$' + (Math.abs(v) >= 1e9 ? nf(2).format(Math.abs(v) / 1e9) + ' mr' : nf(0).format(Math.abs(v) / 1e6) + ' mn');

// ============================================================ 8. insider özeti
function insiderOzet(liste, gun = 90) {
  const sinir = gunEkle(bugunStr(), -gun);
  const son = (liste || []).filter(x => (x.transactionDate || '') >= sinir && (x.transactionCode === 'P' || x.transactionCode === 'S'));
  const al = son.filter(x => x.transactionCode === 'P'), sat = son.filter(x => x.transactionCode === 'S');
  const tutar = l => l.reduce((t, x) => t + Math.abs(x.change || 0) * (x.transactionPrice || 0), 0);
  return { al: al.length, sat: sat.length, alTutar: tutar(al), satTutar: tutar(sat), alicilar: new Set(al.map(x => x.name)).size, liste: son.slice(0, 12) };
}
