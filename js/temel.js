/* Borsa Defteri: temel katman. Depolama, ayarlar, biçimlendirme, Finnhub ve aracı istemcisi, örnek veri. */
'use strict';

const SURUM = { no: 1, tarih: '12.12.2026' };

// ------------------------------------------------------------ depolama
const ON = 'bd2.';
const depo = {
  al(k, d) { try { const v = localStorage.getItem(ON + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  koy(k, v) {
    try { localStorage.setItem(ON + k, JSON.stringify(v)); return true; }
    catch { onbellekBudama(true); try { localStorage.setItem(ON + k, JSON.stringify(v)); return true; } catch { return false; } }
  },
  sil(k) { try { localStorage.removeItem(ON + k); } catch { /* depolama kapalı */ } }
};

const VARSAYILAN = {
  anahtar: '', aracAdres: '', aracParola: '', tema: 'auto', ornek: false,
  agirlik: { Kalite: 25, 'Değer': 25, 'Büyüme': 25, Risk: 25 },
  ustSinir: 30, fkKaynak: 'ttm', iskonto: 10, kalici: 3, yil: 10, senAgirlik: { kot: 20, baz: 60, iyi: 20 },
  // trader-budget / trader-risk kuralları (varsayılanlar o skillerin örnek ayarı)
  risk: { butce: 5000, nakitTampon: 10, maxKayip: 50, maxPozYuzde: 75, maxEmir: 4000, minEmir: 5, gunlukKayip: 150,
    gunlukIslem: 3, minRR: 1, girisBas: '09:45', girisSon: '15:30', aciga: false, engelli: [], hedefR: 2, flatBy: '15:55' },
  orbListe: 'SPY,QQQ,IWM,AAPL,MSFT,NVDA,AMZN,GOOGL,META,TSLA', orbDk: 5
};
function ayarlar() {
  const a = depo.al('ayar', {});
  return { ...VARSAYILAN, ...a, agirlik: { ...VARSAYILAN.agirlik, ...(a.agirlik || {}) },
    senAgirlik: { ...VARSAYILAN.senAgirlik, ...(a.senAgirlik || {}) }, risk: { ...VARSAYILAN.risk, ...(a.risk || {}) } };
}
function ayarKaydet(degisen) { const a = { ...ayarlar(), ...degisen }; depo.koy('ayar', a); return a; }

const pozisyonlar = () => depo.al('poz', []);
const pozKaydet = p => depo.koy('poz', p);
const islemler = () => depo.al('gunluk', []);
const islemKaydet = l => depo.koy('gunluk', l);
const alarmlar = () => depo.al('alarm', []);
const alarmKaydet = l => depo.koy('alarm', l);
const izleme = () => depo.al('izle', []);
const izlemeKaydet = l => depo.koy('izle', l);

// ------------------------------------------------------------ biçim
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const sayiMi = v => typeof v === 'number' && Number.isFinite(v);
const nfOn = new Map();
const nf = (k = 2) => { if (!nfOn.has(k)) nfOn.set(k, new Intl.NumberFormat('tr-TR', { minimumFractionDigits: k, maximumFractionDigits: k })); return nfOn.get(k); };
const YOK = '–';
const sayi = (v, k = 1) => sayiMi(v) ? nf(k).format(v) : YOK;
const usd = (v, k = 2) => sayiMi(v) ? (v < 0 ? '−$' : '$') + nf(k).format(Math.abs(v)) : YOK;
const usdI = (v, k = 0) => sayiMi(v) ? (v > 0 ? '+' : v < 0 ? '−' : '') + '$' + nf(k).format(Math.abs(v)) : YOK;
const yuzde = (v, k = 1, isaret = true) => sayiMi(v) ? (isaret && v > 0 ? '+' : v < 0 ? '−' : '') + '%' + nf(k).format(Math.abs(v * 100)) : YOK;
const buyuk = v => !sayiMi(v) ? YOK : Math.abs(v) >= 1e3 ? nf(1).format(v / 1e3) + ' mr $' : nf(0).format(v) + ' mn $'; // Finnhub milyon $
const renk = v => sayiMi(v) ? (v > 0 ? 'art' : v < 0 ? 'eks' : '') : '';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const kod = t => String(t || '').trim().toUpperCase().replace(/[^A-Z0-9.\-]/g, '').slice(0, 10);
const bugunStr = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const gunEkle = (s, n) => { const [y, m, g] = s.split('-').map(Number); const d = new Date(y, m - 1, g + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const kalanGun = s => { const [y, m, g] = s.split('-').map(Number); const [a, b, c] = bugunStr().split('-').map(Number); return Math.round((Date.UTC(y, m - 1, g) - Date.UTC(a, b - 1, c)) / 864e5); };
const trTarih = s => { if (!s) return YOK; const [y, m, g] = String(s).slice(0, 10).split('-'); return g + '.' + m + '.' + y; };
const ortalama = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
const sinirla = (v, a, b) => Math.max(a, Math.min(b, v));

/** New York saati (yaz saati dahil), bilgisayarın saat diliminden bağımsız. */
function nySimdi(d = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', weekday: 'short' })
    .formatToParts(d).map(x => [x.type, x.value]));
  return { tarih: p.year + '-' + p.month + '-' + p.day, saat: p.hour + ':' + p.minute, haftaGunu: p.weekday };
}
// NYSE tatilleri 2026-2027 (tam gün) ve erken kapanışlar (13:00). Kaynak: NYSE takvimi.
const NYSE_TATIL = ['2026-01-01', '2026-01-19', '2026-02-16', '2026-04-03', '2026-05-25', '2026-06-19', '2026-07-03', '2026-09-07', '2026-11-26', '2026-12-25',
  '2027-01-01', '2027-01-18', '2027-02-15', '2027-03-26', '2027-05-31', '2027-06-18', '2027-07-05', '2027-09-06', '2027-11-25', '2027-12-24'];
const NYSE_ERKEN = ['2026-11-27', '2026-12-24', '2027-11-26'];
function piyasaDurumu(d = new Date()) {
  const n = nySimdi(d);
  if (n.haftaGunu === 'Sat' || n.haftaGunu === 'Sun') return { acik: false, neden: 'hafta sonu', ...n };
  if (NYSE_TATIL.includes(n.tarih)) return { acik: false, neden: 'NYSE tatili', ...n };
  const kapanis = NYSE_ERKEN.includes(n.tarih) ? '13:00' : '16:00';
  const acik = n.saat >= '09:30' && n.saat < kapanis;
  return { acik, kapanis, erken: kapanis !== '16:00', neden: acik ? '' : n.saat < '09:30' ? 'açılış öncesi' : 'kapanış sonrası', ...n };
}

function bildir(m) {
  const b = $('#bildirim'); if (!b) return;
  b.textContent = m; b.hidden = false;
  clearTimeout(bildir.z); bildir.z = setTimeout(() => { b.hidden = true; }, 3500);
}
const hataKutusu = (e, ne = '') => `<div class="kutu hata" role="alert"><b>${esc(ne || 'Veri alınamadı')}.</b> ${esc(e && e.message ? e.message : e)}</div>`;

// ------------------------------------------------------------ önbellek
function onbellekAl(k) {
  const v = depo.al('c:' + k, null);
  return v && v.son > Date.now() ? v.v : undefined;
}
function onbellekKoy(k, v, ms) { depo.koy('c:' + k, { son: Date.now() + ms, v }); }
function onbellekBudama(hepsi = false) {
  try {
    const sil = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k || !k.startsWith(ON + 'c:')) continue;
      if (hepsi) { sil.push(k); continue; }
      try { if (!(JSON.parse(localStorage.getItem(k)).son > Date.now())) sil.push(k); } catch { sil.push(k); }
    }
    sil.forEach(k => localStorage.removeItem(k));
  } catch { /* depolama kapalı */ }
}

// ------------------------------------------------------------ Finnhub
const SURE = { quote: 60e3, metric: 6 * 36e5, profile: 24 * 36e5, earnings: 6 * 36e5, calendar: 3 * 36e5, insider: 6 * 36e5, news: 20 * 6e4 };
const fhCagri = [];
async function fhSira() {
  // Ücretsiz plan: dakikada 60. 55'te durup bekler.
  for (;;) {
    const simdi = Date.now();
    while (fhCagri.length && simdi - fhCagri[0] > 60e3) fhCagri.shift();
    if (fhCagri.length < 55) { fhCagri.push(simdi); return; }
    await new Promise(r => setTimeout(r, 60e3 - (simdi - fhCagri[0]) + 50));
  }
}
const sureYanit = new Map();
async function fh(yol, param, sure, yenile = false) {
  const a = ayarlar();
  if (a.ornek) return ornekFh(yol, param);
  if (!a.anahtar) throw new Error('ANAHTAR');
  const qs = new URLSearchParams(param).toString();
  const ck = 'fh' + yol + '?' + qs;
  if (!yenile) { const c = onbellekAl(ck); if (c !== undefined) return c; }
  if (sureYanit.has(ck)) return sureYanit.get(ck);
  const is = (async () => {
    await fhSira();
    let r;
    try { r = await fetch(`https://finnhub.io/api/v1${yol}?${qs}&token=${encodeURIComponent(a.anahtar)}`); }
    catch { throw new Error('Finnhub\'a ulaşılamadı. İnternet bağlantını kontrol et.'); }
    if (r.status === 401 || r.status === 403) throw new Error('Finnhub anahtarı geçersiz ya da bu veri ücretsiz planda yok (HTTP ' + r.status + ').');
    if (r.status === 429) throw new Error('Finnhub dakikalık istek sınırı doldu. Bir dakika sonra yenile.');
    if (!r.ok) throw new Error('Finnhub yanıtı HTTP ' + r.status);
    const v = await r.json();
    onbellekKoy(ck, v, sure);
    return v;
  })();
  sureYanit.set(ck, is);
  try { return await is; } finally { sureYanit.delete(ck); }
}
const api = {
  fiyat: (t, y) => fh('/quote', { symbol: t }, SURE.quote, y),
  metrik: async (t, y) => { const r = await fh('/stock/metric', { symbol: t, metric: 'all' }, SURE.metric, y); const m = { ...(r && r.metric || {}) }; m._seri = r && r.series || {}; return m; },
  profil: (t, y) => fh('/stock/profile2', { symbol: t }, SURE.profile, y),
  kazanc: (t, y) => fh('/stock/earnings', { symbol: t }, SURE.earnings, y).then(r => Array.isArray(r) ? r : []),
  takvim: (bas, bit, t, y) => fh('/calendar/earnings', t ? { from: bas, to: bit, symbol: t } : { from: bas, to: bit }, SURE.calendar, y).then(r => (r && r.earningsCalendar) || []),
  insider: (t, y) => fh('/stock/insider-transactions', { symbol: t, from: gunEkle(bugunStr(), -180) }, SURE.insider, y).then(r => (r && r.data) || []),
  haber: (t, gun = 7, y) => fh('/company-news', { symbol: t, from: gunEkle(bugunStr(), -gun), to: bugunStr() }, SURE.news, y).then(r => Array.isArray(r) ? r : [])
};
const veriVar = () => { const a = ayarlar(); return a.ornek || !!a.anahtar; };

// ------------------------------------------------------------ aracı (Apps Script)
const aracBellek = new Map();
async function arac(param, sure = 5 * 6e4, yenile = false) {
  const a = ayarlar();
  if (a.ornek) return ornekArac(param);
  if (!a.aracAdres) throw new Error('ARAC');
  const p = { ...param }; if (a.aracParola) p.p = a.aracParola;
  const qs = new URLSearchParams(p).toString();
  const ck = 'ar?' + new URLSearchParams(param).toString();
  if (!yenile) {
    const m = aracBellek.get(ck); if (m && m.son > Date.now()) return m.v;
    const c = onbellekAl(ck); if (c !== undefined) return c;
  }
  let r;
  try { r = await fetch(a.aracAdres + (a.aracAdres.includes('?') ? '&' : '?') + qs, { cache: 'no-store', redirect: 'follow' }); }
  catch { throw new Error('Aracıya ulaşılamadı. Adresi ve internet bağlantını kontrol et.'); }
  if (!r.ok) throw new Error('Aracı yanıtı HTTP ' + r.status);
  let v;
  try { v = await r.json(); } catch { throw new Error('Aracı JSON döndürmedi. Dağıtımda erişimi "Herkes" seçtin mi?'); }
  if (!v || !v.ok) throw new Error((v && v.hata) || 'Aracı hatası');
  aracBellek.set(ck, { v, son: Date.now() + sure });
  if (JSON.stringify(v).length < 200000) onbellekKoy(ck, v, sure);
  return v;
}
const aracVar = () => { const a = ayarlar(); return a.ornek || !!a.aracAdres; };

// ------------------------------------------------------------ örnek veri (uydurma; yalnızca arayüzü denemek için, ekranda etiketlidir)
function tohum(s) { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; }; }
const ORNEK_KODLAR = ['ORNA', 'ORNB', 'ORNC', 'ORND', 'ORNE', 'ORNF', 'ORNG', 'ORNH'];
function ornekTaban(t) { const r = tohum(t); return { r, fiyat: 20 + r() * 380 }; }
function ornekMumlar(t, n = 504) {
  const { r, fiyat } = ornekTaban(t); const egilim = (r() - 0.45) * 0.0012, oyn = 0.012 + r() * 0.02;
  let c = fiyat * (0.7 + r() * 0.3); const o = { zaman: [], o: [], h: [], l: [], c: [], v: [] };
  const bas = Math.floor(Date.now() / 1000) - n * 86400 * 1.45;
  for (let i = 0; i < n; i++) {
    const u = (r() + r() + r() - 1.5) * oyn * 1.4; const ac = c; c = Math.max(1, c * (1 + egilim + u));
    const h = Math.max(ac, c) * (1 + r() * oyn * 0.6), l = Math.min(ac, c) * (1 - r() * oyn * 0.6);
    o.zaman.push(Math.round(bas + i * 86400 * 1.45)); o.o.push(ac); o.h.push(h); o.l.push(l); o.c.push(c); o.v.push(Math.round(1e6 + r() * 4e6));
  }
  return o;
}
function ornekFh(yol, p) {
  const t = p.symbol || 'ORNA'; const { r, fiyat } = ornekTaban(t);
  const son = ornekMumlar(t).c.at(-1);
  if (yol === '/quote') { const dp = (r() - 0.5) * 5; return { c: son, dp, d: son * dp / 100, pc: son / (1 + dp / 100), h: son * 1.01, l: son * 0.99, t: Date.now() / 1000 }; }
  if (yol === '/stock/profile2') return { name: t + ' Örnek Şirketi', finnhubIndustry: ['Technology', 'Retail', 'Banking', 'Health Care'][Math.floor(r() * 4)], marketCapitalization: 5000 + r() * 400000, currency: 'USD', exchange: 'ÖRNEK' };
  if (yol === '/stock/metric') {
    const yil = k => Array.from({ length: 6 }, (_, i) => ({ period: (2025 - i) + '-12-31', v: k() }));
    return { metric: { peTTM: 8 + r() * 50, forwardPE: 8 + r() * 40, epsTTM: son / (10 + r() * 30), psTTM: 1 + r() * 12, pbQuarterly: 1 + r() * 12, pfcfShareTTM: 8 + r() * 50,
      roeTTM: r() * 40, roaTTM: r() * 18, grossMarginTTM: 20 + r() * 55, netProfitMarginTTM: r() * 28, operatingMarginTTM: 5 + r() * 30, operatingMargin5Y: 5 + r() * 30,
      'totalDebt/totalEquityQuarterly': r() * 2.5, currentRatioQuarterly: 0.7 + r() * 2.5, currentDividendYieldTTM: r() < 0.5 ? r() * 4 : 0,
      revenueGrowth3Y: -5 + r() * 35, revenueGrowth5Y: -5 + r() * 30, revenueGrowthTTMYoy: -10 + r() * 40, epsGrowth3Y: -10 + r() * 40, epsGrowthTTMYoy: -20 + r() * 60,
      revenueShareGrowth5Y: -6 + r() * 30, beta: 0.6 + r() * 1.6, '52WeekHigh': son * (1 + r() * 0.3), '52WeekLow': son * (0.6 + r() * 0.2), evEbitdaTTM: 6 + r() * 25,
      netInterestCoverageTTM: 1 + r() * 30, marketCapitalization: 5000 + r() * 400000, enterpriseValue: 5500 + r() * 420000, roiTTM: r() * 30 },
    series: { annual: { operatingMargin: yil(() => 0.08 + r() * 0.2), roic: yil(() => 0.04 + r() * 0.2), fcfMargin: yil(() => 0.05 + r() * 0.2), netMargin: yil(() => 0.05 + r() * 0.2), pe: yil(() => 10 + r() * 30) } } };
  }
  if (yol === '/stock/earnings') return Array.from({ length: 4 }, (_, i) => ({ period: gunEkle(bugunStr(), -90 * (i + 1)), actual: 1 + r(), estimate: 1 + r(), surprisePercent: (r() - 0.35) * 20 }));
  if (yol === '/calendar/earnings') {
    const kodlar = p.symbol ? [p.symbol] : ORNEK_KODLAR;
    return { earningsCalendar: kodlar.map(k => { const q = tohum(k + 'tk'); return { symbol: k, date: gunEkle(bugunStr(), Math.floor(q() * 28) + 1), hour: ['bmo', 'amc'][Math.floor(q() * 2)], epsEstimate: 1 + q() }; }) };
  }
  if (yol === '/stock/insider-transactions') return { data: Array.from({ length: 5 }, (_, i) => ({ name: 'Örnek Kişi ' + (i + 1), transactionDate: gunEkle(bugunStr(), -i * 17 - 3), filingDate: gunEkle(bugunStr(), -i * 17 - 1), change: Math.round((r() - 0.6) * 20000), transactionPrice: fiyat * (0.9 + r() * 0.2), transactionCode: r() < 0.4 ? 'P' : 'S' })) };
  if (yol === '/company-news') return Array.from({ length: 4 }, (_, i) => ({ id: t + i, headline: t + ' için örnek haber başlığı ' + (i + 1), source: 'Örnek kaynak', datetime: Math.floor(Date.now() / 1000) - i * 30000, url: '', summary: 'Bu, arayüzü denemek için uydurulmuş örnek bir haberdir.' }));
  return {};
}
function ornekArac(p) {
  const t = p.t || 'ORNA';
  if (p.islem === 'ping') return { ok: true, surum: 1, ornek: true };
  if (p.islem === 'gecmis') { const g = ornekMumlar(t); const h = { h: [], l: [], c: [] }; for (let i = 0; i < g.c.length; i += 5) { h.h.push(Math.max(...g.h.slice(i, i + 5))); h.l.push(Math.min(...g.l.slice(i, i + 5))); h.c.push(g.c[Math.min(i + 4, g.c.length - 1)]); } return { ok: true, t, gun: g, hafta: h }; }
  if (p.islem === 'opsiyon' || p.islem === 'gex') {
    const S = ornekMumlar(t).c.at(-1), r = tohum(t + 'op'), simdi = Math.floor(Date.now() / 1000);
    const vadeler = [7, 14, 21, 35, 49, 63].map(g => simdi + g * 86400);
    const vade = Number(p.vade) || vadeler[2], T = Math.max(1, (vade - simdi) / 86400) / 365, iv0 = 0.25 + r() * 0.35;
    const adim = S > 200 ? 5 : S > 50 ? 2.5 : 1, kler = []; for (let k = Math.round(S * 0.8 / adim) * adim; k <= S * 1.2; k += adim) kler.push(k);
    const zincir = tip => kler.map(K => { const iv = iv0 * (1 + 0.4 * Math.abs(Math.log(K / S))); const f = bsFiyat(S, K, T, 0.04, iv, tip); return [K, Math.max(0, f * 0.97), f * 1.03 + 0.02, f, iv, Math.round(200 + r() * 5000), Math.round(r() * 2000)]; });
    if (p.islem === 'opsiyon') return { ok: true, t, spot: S, vadeler, vade, calls: zincir('call'), puts: zincir('put') };
    return { ok: true, t, spot: S, vadeler: vadeler.slice(0, 4).map(v => ({ vade: v, calls: zincir('call').map(x => [x[0], x[5], x[4]]), puts: zincir('put').map(x => [x[0], x[5], x[4]]) })) };
  }
  if (p.islem === 'tarama') return { ok: true, kodlar: ORNEK_KODLAR.slice(0, 6), toplam: 6 };
  if (p.islem === 'insider') return { ok: true, satirlar: ORNEK_KODLAR.flatMap((k, i) => Array.from({ length: 1 + (i % 3) }, (_, j) => { const r = tohum(k + j); return [gunEkle(bugunStr(), -i), gunEkle(bugunStr(), -i - 1), k, k + ' Örnek Şirketi', 'Örnek Kişi ' + (j + 1), ['CEO', 'Dir', 'CFO'][j % 3], 'P - Purchase', 20 + r() * 100, Math.round(1000 + r() * 20000), Math.round(1e4 + r() * 1e5), Math.round(5e4 + r() * 9e5)]; })) };
  if (p.islem === 'orb') return { ok: true, gun: nySimdi().tarih, dk: Number(p.dk) || 5, toplam: 6, gelen: 6, alindi: new Date().toISOString(), satirlar: ORNEK_KODLAR.slice(0, 6).map(k => { const r = tohum(k + 'orb'), alt = 50 + r() * 200, ust = alt * (1 + 0.003 + r() * 0.01), d = r(); return { t: k, ust, alt, genislik: (ust - alt) / alt * 100, son: d < 0.4 ? ust * 1.004 : d < 0.7 ? alt * 0.996 : (ust + alt) / 2, durum: d < 0.4 ? 'yukari' : d < 0.7 ? 'asagi' : 'icinde', ilk: d < 0.7 ? { yon: d < 0.4 ? 'yukari' : 'asagi', s: '09:5' + Math.floor(r() * 10) } : null, hacimOrani: 0.6 + r() * 2, mumSayisi: 12 }; }) };
  return { ok: true };
}
