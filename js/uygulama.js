/* Borsa Defteri: yönlendirme, tema, piyasa saati, alarm döngüsü, başlatma. */
'use strict';

const EKRANLAR = { portfoy: ekranPortfoy, hisse: ekranHisse, tara: ekranTara, gunluk: ekranGunluk, ayarlar: ekranAyarlar };
const BASLIK = { portfoy: 'Portföy', hisse: 'Hisse', tara: 'Tara', gunluk: 'Günlük', ayarlar: 'Ayarlar' };

function yonlendir(yenile = false) {
  const h = decodeURIComponent(location.hash.slice(1));
  const i = h.indexOf('/'), ad = (i < 0 ? h : h.slice(0, i)) || 'portfoy', param = i < 0 ? '' : h.slice(i + 1);
  const ekran = EKRANLAR[ad] ? ad : 'portfoy';
  const degisti = aktif.ad !== ekran || aktif.param !== param;
  aktif = { ad: ekran, param };
  $$('.sekmeler a').forEach(a => { if (a.dataset.sekme === ekran) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  document.title = (ekran === 'hisse' && param ? kod(param.split('?')[0]) + ' · ' : BASLIK[ekran] + ' · ') + 'Borsa Defteri';
  const main = $('#icerik');
  $('#sayfa-baslik').textContent = 'Borsa Defteri: ' + BASLIK[ekran];
  try { EKRANLAR[ekran](main, param, yenile); }
  catch (e) { main.innerHTML = hataKutusu(e, 'Ekran açılamadı'); console.error(e); }
  if (degisti) { window.scrollTo(0, 0); if (document.activeElement && document.activeElement.closest('.sekmeler')) main.focus({ preventScroll: true }); }
}

function temaUygula() { const t = ayarlar().tema; if (t === 'auto') document.documentElement.removeAttribute('data-tema'); else document.documentElement.setAttribute('data-tema', t); }
function ornekRozet() { $('#ornek-rozet').hidden = !ayarlar().ornek; }
function piyasaEtiketi() {
  const p = piyasaDurumu();
  $('#piyasa').textContent = 'NY ' + p.saat + ' · ' + (p.acik ? 'piyasa açık' + (p.erken ? ', erken kapanış ' + p.kapanis : '') : 'piyasa kapalı (' + p.neden + ')');
}

// ------------------------------------------------------------ alarmlar (trader-alerts): uygulama açıkken
function uyar(baslik, metin) {
  bildir(baslik + ': ' + metin);
  try { if ('Notification' in window && Notification.permission === 'granted') new Notification(baslik, { body: metin, icon: 'icon.svg', tag: baslik + metin }); } catch { /* bazı tarayıcılar yalnızca SW bildirimine izin verir */ }
}
let alarmMesgul = false;
async function alarmKontrol() {
  if (alarmMesgul || document.hidden || !veriVar()) return;
  alarmMesgul = true;
  try {
    const l = alarmlar(), bekleyen = l.filter(a => !a.tetik);
    const kodlar = [...new Set(bekleyen.map(a => a.t))];
    let degisti = false;
    for (const t of kodlar) {
      let q; try { q = await api.fiyat(t, true); } catch { continue; }
      if (!(q && q.c > 0)) continue;
      for (const a of bekleyen.filter(x => x.t === t)) {
        if ((a.yon === 'ustu' && q.c >= a.fiyat) || (a.yon === 'alti' && q.c <= a.fiyat)) {
          a.tetik = Date.now(); a.gercek = q.c; degisti = true;
          uyar(t + ' alarmı', (a.yon === 'ustu' ? 'üstüne çıktı ' : 'altına indi ') + usd(a.fiyat) + ', son fiyat ' + usd(q.c) + (a.not ? ' (' + a.not + ')' : ''));
        }
      }
    }
    if (degisti) { alarmKaydet(l); if (aktif.ad === 'portfoy') { const k = $('#alarm-kart'); if (k) alarmKarti(k); } }
    // Gün içi işlemler için kapanış hatırlatması (trader-exit "flat by")
    const p = piyasaDurumu(), r = ayarlar().risk;
    const flat = p.erken ? '12:55' : (r.flatBy || '15:55');
    if (p.acik && p.saat >= flat) {
      const acikGunici = islemler().filter(x => x.durum !== 'kapali' && x.gunici);
      const anahtar = 'flat:' + p.tarih;
      if (acikGunici.length && !depo.al(anahtar, false)) { depo.koy(anahtar, true); uyar('Kapanış zamanı', acikGunici.map(x => x.t).join(', ') + ' gün içi işlemleri kapat (NY ' + flat + ').'); }
    }
  } finally { alarmMesgul = false; }
}

// ------------------------------------------------------------ başlat
function baslat() {
  // Demo bağlantısı: adres ?demo ile açılırsa örnek veri modu açılır (Ayarlar'dan kapatılabilir).
  if (new URLSearchParams(location.search).has('demo')) { ayarKaydet({ ornek: true }); history.replaceState(null, '', location.pathname + location.hash); }
  temaUygula(); ornekRozet(); piyasaEtiketi(); onbellekBudama();
  window.addEventListener('hashchange', () => yonlendir());
  $('#yenile').onclick = () => { aracBellek.clear(); yonlendir(true); bildir('Veriler yenileniyor'); };
  yonlendir();
  setInterval(piyasaEtiketi, 30e3);
  setInterval(alarmKontrol, 120e3); setTimeout(alarmKontrol, 5e3);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) alarmKontrol(); });
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => { /* çevrimdışı önbellek isteğe bağlı */ });
}
baslat();
