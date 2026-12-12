/* Borsa Defteri: ortak parçalar ve Portföy, Tara, Günlük, Ayarlar ekranları. Hisse ekranı hisse.js'de. */
'use strict';

// ------------------------------------------------------------ ortak
let aktif = { ad: '', param: '' };
const halaAktif = (ad, param) => aktif.ad === ad && (param === undefined || aktif.param === param);

function anahtarYokHtml() {
  return `<div class="kutu uyari"><b>Finnhub anahtarı yok.</b> Fiyat ve temel veriler için <a href="#ayarlar">Ayarlar</a>'dan ücretsiz anahtarını gir ya da arayüzü denemek için örnek veriyi aç.</div>`;
}
function aracYokHtml(ne) {
  return `<div class="kutu uyari"><b>${esc(ne)} için aracı gerekli.</b> Kendi Google Apps Script aracını kurup adresini <a href="#ayarlar">Ayarlar</a>'a gir. Adımlar KURULUM.md dosyasında.</div>`;
}
const veriHatasi = (e, ne) => e && e.message === 'ANAHTAR' ? anahtarYokHtml() : e && e.message === 'ARAC' ? aracYokHtml(ne || 'Bu bölüm') : hataKutusu(e, ne ? ne + ' alınamadı' : '');

/** Tek diyalog, her form için. alanlar HTML; kaydet(form) hata metni ya da true döndürür. */
function diyalog({ baslik, govde, tamam = 'Kaydet', sil = null, kaydet }) {
  const d = $('#dlg'), f = $('#dlg-form'), h = $('#dlg-hata');
  $('#dlg-baslik').textContent = baslik;
  $('#dlg-govde').innerHTML = govde;
  $('#dlg-tamam').textContent = tamam;
  h.hidden = true;
  const silD = $('#dlg-sil'); silD.hidden = !sil;
  silD.onclick = () => { sil(); d.close(); };
  $('#dlg-vazgec').onclick = () => d.close();
  f.onsubmit = e => {
    e.preventDefault();
    const s = kaydet(f);
    if (s === true) { d.close(); return; }
    h.textContent = s || 'Bir alan hatalı.'; h.hidden = false;
  };
  d.showModal();
  const ilkAlan = $('#dlg-govde input, #dlg-govde select, #dlg-govde textarea', d); if (ilkAlan) ilkAlan.focus();
}
const sayiAl = (f, ad) => { const v = String(f.elements[ad]?.value ?? '').trim().replace(',', '.'); return v === '' ? null : Number(v); };
const metinAl = (f, ad) => String(f.elements[ad]?.value ?? '').trim();
function onayla(baslik, metin, tamam, f) { diyalog({ baslik, govde: `<p>${esc(metin)}</p>`, tamam, kaydet: () => { f(); return true; } }); }

const SAAT = { bmo: 'açılış öncesi', amc: 'kapanış sonrası', dmh: 'seans içi' };

// ------------------------------------------------------------ PORTFÖY
async function ekranPortfoy(main, _p, yenile) {
  const poz = pozisyonlar(), izle = izleme();
  if (!poz.length && !izle.length && !alarmlar().length) {
    main.innerHTML = `<div class="kart bos"><h2>Defterin boş</h2><p>İlk pozisyonunu ekle ya da bir hisseyi incelemeye başla. Her şey yalnızca bu cihazda saklanır.</p>
      <div class="dugmeler" style="justify-content:center"><button class="dugme birincil" type="button" id="ekle">Pozisyon ekle</button><a class="dugme" href="#hisse">Hisse ara</a><a class="dugme ikincil" href="#ayarlar">Yedekten geri yükle</a></div></div>
      ${veriVar() ? '' : anahtarYokHtml()}`;
    $('#ekle', main).onclick = () => pozDuzenle(-1);
    return;
  }
  main.innerHTML = `<div class="ozet" id="ozet"></div>
    <div class="izgara">
      <div class="kart"><h2>Pozisyonlar <small>${poz.length}</small></h2><ul class="liste" id="poz-liste"></ul>
        <div class="dugmeler"><button class="dugme" type="button" id="ekle">Pozisyon ekle</button></div></div>
      <div class="yigin">
        <div class="kart" id="alarm-kart"></div>
        ${izle.length ? '<div class="kart"><h2>İzleme listesi <small>' + izle.length + '</small></h2><ul class="liste" id="izle-liste"></ul></div>' : ''}
        <div class="kart"><h2>Yaklaşan bilançolar <small>30 gün</small></h2><div id="takvim" class="yukleniyor">Yükleniyor</div></div>
      </div>
    </div>
    <div class="kart"><h2>Haberler <small>son 3 gün, portföy ve izleme</small></h2><div id="haber" class="yukleniyor">Yükleniyor</div></div>
    <div id="hata"></div>`;
  $('#ekle', main).onclick = () => pozDuzenle(-1);
  alarmKarti($('#alarm-kart', main));
  const fiyat = {};
  const ciz = () => {
    const s = poz.map((p, i) => {
      const q = fiyat[kod(p.t)] || {}, f = q.c > 0 ? q.c : null, deger = f !== null ? f * p.adet : null;
      const mal = p.maliyet > 0 ? p.maliyet * p.adet : null, kz = deger !== null && mal !== null ? deger - mal : null;
      const gun = sayiMi(q.dp) ? q.dp / 100 : null;
      return { p, i, f, deger, mal, kz, kzY: kz !== null ? kz / mal : null, gun, gunKz: deger !== null && gun !== null ? deger * gun / (1 + gun) : null };
    });
    const top = s.reduce((a, x) => a + (x.deger || 0), 0), topMal = s.filter(x => x.kz !== null).reduce((a, x) => a + x.mal, 0);
    const topKz = s.filter(x => x.kz !== null).reduce((a, x) => a + x.kz, 0), topGun = s.reduce((a, x) => a + (x.gunKz || 0), 0);
    const enB = s.filter(x => x.deger).sort((a, b) => b.deger - a.deger)[0];
    $('#ozet', main).innerHTML = `
      <div><div class="etiket">Toplam değer</div><div class="toplam">${top ? usd(top, 0) : YOK}</div><div class="alt">${poz.length} pozisyon</div></div>
      <div><div class="etiket">Açık kâr/zarar</div><div class="orta-rakam ${renk(topKz)}">${topMal ? usdI(topKz) : YOK}</div><div class="alt">${topMal ? yuzde(topKz / topMal) : 'maliyet girilmemiş'}</div></div>
      <div><div class="etiket">Bugün</div><div class="orta-rakam ${renk(topGun)}">${top ? usdI(topGun) : YOK}</div><div class="alt">${top && top !== topGun ? yuzde(topGun / (top - topGun), 2) : ''}</div></div>
      <div><div class="etiket">En büyük ağırlık</div><div class="orta-rakam">${enB ? esc(enB.p.t) : YOK}</div><div class="alt">${enB && top ? yuzde(enB.deger / top, 0, false) + ' (yoğunlaşma ' + (enB.deger / top > 0.25 ? 'yüksek' : 'makul') + ')' : ''}</div></div>`;
    $('#poz-liste', main).innerHTML = s.length ? s.map(x => `<li class="satir-arasi" style="flex-wrap:nowrap">
      <a class="satir" href="#hisse/${encodeURIComponent(kod(x.p.dayanak || x.p.t))}">
        <span class="sol"><span class="kod">${esc(x.p.t)}</span> ${x.p.dayanak ? `<small>dayanak ${esc(x.p.dayanak)}</small>` : ''}
          <span class="alt" style="display:block">${sayi(x.p.adet, x.p.adet % 1 ? 2 : 0)} x ${usd(x.f)}${x.gun !== null ? ` · <span class="${renk(x.gun)}">${yuzde(x.gun, 2)}</span>` : ''}${x.p.not ? ' · ' + esc(x.p.not) : ''}</span>
          <span class="agirlik" aria-hidden="true" style="display:block"><i style="width:${top && x.deger ? (x.deger / top * 100).toFixed(1) : 0}%"></i></span></span>
        <span class="sag"><span class="kod" style="display:block">${usd(x.deger, 0)}</span><span class="alt ${renk(x.kz)}">${x.kz !== null ? usdI(x.kz) + ' · ' + yuzde(x.kzY) : 'maliyet yok'}</span></span></a>
      <button class="dugme ikincil kucuk" type="button" data-duz="${x.i}" aria-label="${esc(x.p.t)} pozisyonunu düzenle">Düzenle</button></li>`).join('')
      : '<li class="alt" style="padding:10px 0">Pozisyon yok. İzleme listen aşağıda.</li>';
    $$('[data-duz]', main).forEach(b => { b.onclick = () => pozDuzenle(Number(b.dataset.duz)); });
    const il = $('#izle-liste', main);
    if (il) il.innerHTML = izle.map(t => { const q = fiyat[t] || {}; return `<li><a class="satir" href="#hisse/${encodeURIComponent(t)}"><span class="sol kod">${esc(t)}</span><span class="sag"><span class="kod">${usd(q.c > 0 ? q.c : null)}</span> <span class="alt ${renk(q.dp)}">${sayiMi(q.dp) ? yuzde(q.dp / 100, 2) : ''}</span></span></a></li>`; }).join('');
  };
  ciz();
  if (!veriVar()) { $('#hata', main).innerHTML = anahtarYokHtml(); $('#takvim', main).textContent = ''; $('#haber', main).textContent = ''; return; }
  const kodlar = [...new Set([...poz.map(p => kod(p.t)), ...poz.map(p => kod(p.dayanak)).filter(Boolean), ...izle])];
  const hatalar = [];
  takvimYukle($('#takvim', main), kodlar, yenile);
  for (const t of kodlar) {
    try { fiyat[t] = await api.fiyat(t, yenile); if (!halaAktif('portfoy')) return; ciz(); } catch (e) { hatalar.push(t + ': ' + (e.message === 'ANAHTAR' ? 'anahtar yok' : e.message)); }
  }
  if (hatalar.length) $('#hata', main).innerHTML = hataKutusu(hatalar.join(' · '), 'Bazı fiyatlar alınamadı');
  haberYukle($('#haber', main), kodlar, yenile);
}

async function takvimYukle(el, kodlar, yenile) {
  try {
    const bas = bugunStr(), bit = gunEkle(bas, 30), sonuc = [];
    for (const t of kodlar.slice(0, 25)) { const l = await api.takvim(bas, bit, t, yenile); sonuc.push(...l.filter(x => x.symbol === t || kodlar.includes(x.symbol))); }
    if (!el.isConnected) return;
    const tekil = [...new Map(sonuc.map(x => [x.symbol + x.date, x])).values()].sort((a, b) => a.date.localeCompare(b.date));
    el.className = '';
    el.innerHTML = tekil.length ? `<ul class="liste">${tekil.map(x => { const k = kalanGun(x.date); return `<li><a class="satir" href="#hisse/${encodeURIComponent(x.symbol)}"><span class="sol"><span class="kod">${esc(x.symbol)}</span><span class="alt" style="display:block">${trTarih(x.date)}, ${SAAT[x.hour] || 'saat belirsiz'}</span></span><span class="sag"><span class="cip ${k <= 7 ? 'uyr' : ''}">${k === 0 ? 'bugün' : k + ' gün'}</span></span></a></li>`; }).join('')}</ul>
      <p class="alt" style="margin-top:8px">Bilanço öncesi opsiyon primleri şişer, sonrasında düşer. Pozisyonu bilançoya taşıyacaksan bilerek taşı.</p>`
      : '<p class="alt">Önümüzdeki 30 günde portföy ve izleme listende bilanço yok.</p>';
  } catch (e) { if (el.isConnected) { el.className = ''; el.innerHTML = veriHatasi(e, 'Takvim'); } }
}

async function haberYukle(el, kodlar, yenile) {
  try {
    const sonGorulen = depo.al('haberGoruldu', 0), hepsi = [];
    for (const t of kodlar.slice(0, 15)) { const l = await api.haber(t, 3, yenile); l.slice(0, 6).forEach(h => hepsi.push({ ...h, t })); }
    if (!el.isConnected) return;
    const tekil = [...new Map(hepsi.map(h => [h.headline, h])).values()].sort((a, b) => b.datetime - a.datetime).slice(0, 12);
    el.className = '';
    el.innerHTML = tekil.length ? `<ul class="liste">${tekil.map(h => { const yeni = h.datetime * 1000 > sonGorulen; const ic = `<span class="sol"><span class="alt" style="display:block"><b>${esc(h.t)}</b> · ${esc(h.source || '')} · ${new Date(h.datetime * 1000).toLocaleString('tr-TR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}${yeni ? ' <span class="cip uyr">yeni</span>' : ''}</span>${esc(h.headline)}</span>`;
      return `<li>${h.url && /^https:\/\//.test(h.url) ? `<a class="satir" href="${esc(h.url)}" target="_blank" rel="noopener noreferrer">${ic}<span class="gizli">(yeni sekmede açılır)</span></a>` : `<div class="satir">${ic}</div>`}</li>`; }).join('')}</ul>
      <p class="alt" style="margin-top:8px">"Yeni" etiketi bu ekranı son açtığından beri gelen haberleri gösterir. Fiyatı ne kadar oynattığını Hisse ekranında gör.</p>`
      : '<p class="alt">Son 3 günde haber yok.</p>';
    depo.koy('haberGoruldu', Date.now());
  } catch (e) { if (el.isConnected) { el.className = ''; el.innerHTML = veriHatasi(e, 'Haberler'); } }
}

function pozDuzenle(i, varsayilan = {}) {
  const liste = pozisyonlar(), p = i >= 0 ? liste[i] : { t: '', adet: '', maliyet: '', dayanak: '', not: '', ...varsayilan };
  diyalog({
    baslik: i >= 0 ? p.t + ' pozisyonu' : 'Yeni pozisyon',
    govde: `<label for="f-t">Hisse kodu</label><input id="f-t" name="t" required autocomplete="off" autocapitalize="characters" placeholder="ör. AMD, BRK.B" maxlength="10" value="${esc(p.t)}">
      <div class="iki"><div><label for="f-adet">Adet</label><input id="f-adet" name="adet" inputmode="decimal" required value="${esc(p.adet)}"></div>
      <div><label for="f-mal">Maliyet <small>$ / hisse</small></label><input id="f-mal" name="maliyet" inputmode="decimal" value="${esc(p.maliyet)}"></div></div>
      <label for="f-day">Dayanak hisse <small>isteğe bağlı, kaldıraçlı ETF için (TSLL için TSLA)</small></label><input id="f-day" name="dayanak" autocomplete="off" autocapitalize="characters" maxlength="10" value="${esc(p.dayanak || '')}">
      <label for="f-not">Not</label><input id="f-not" name="not" autocomplete="off" maxlength="80" value="${esc(p.not || '')}">`,
    sil: i >= 0 ? () => { const l = pozisyonlar(); l.splice(i, 1); pozKaydet(l); bildir(p.t + ' silindi'); yonlendir(); } : null,
    kaydet: f => {
      const t = kod(metinAl(f, 't')), adet = sayiAl(f, 'adet'), mal = sayiAl(f, 'maliyet');
      if (!t) return 'Hisse kodu gerekli.';
      if (!(adet > 0)) return 'Adet sıfırdan büyük bir sayı olmalı.';
      if (mal !== null && !(mal >= 0)) return 'Maliyet sayı olmalı.';
      const yeni = { t, adet, maliyet: mal, dayanak: kod(metinAl(f, 'dayanak')) || '', not: metinAl(f, 'not') };
      const l = pozisyonlar(); if (i >= 0) l[i] = yeni; else l.push(yeni);
      pozKaydet(l); bildir(t + ' kaydedildi'); yonlendir(); return true;
    }
  });
}

// ------------------------------------------------------------ ALARMLAR (trader-alerts)
function alarmKarti(el) {
  const l = alarmlar(), aktifler = l.filter(a => !a.tetik), tetik = l.filter(a => a.tetik).slice(-5).reverse();
  const izin = 'Notification' in window ? Notification.permission : 'yok';
  el.innerHTML = `<h2>Fiyat alarmları <small>${aktifler.length} etkin</small></h2>
    ${aktifler.length ? `<ul class="liste">${aktifler.map(a => `<li class="satir-arasi" style="flex-wrap:nowrap"><a class="satir" href="#hisse/${encodeURIComponent(a.t)}"><span class="sol"><span class="kod">${esc(a.t)}</span> <span class="alt">${a.yon === 'ustu' ? 'üstüne çıkınca' : 'altına inince'} ${usd(a.fiyat)}${a.not ? ' · ' + esc(a.not) : ''}</span></span></a><button class="dugme ikincil kucuk" type="button" data-alsil="${esc(a.id)}" aria-label="${esc(a.t)} ${usd(a.fiyat)} alarmını sil">Sil</button></li>`).join('')}</ul>`
      : '<p class="alt">Etkin alarm yok. Trade planından stop ve hedef için tek tıkla kurabilirsin.</p>'}
    ${tetik.length ? `<h3 style="margin-top:10px">Son tetiklenenler</h3><ul class="liste">${tetik.map(a => `<li class="satir"><span class="sol"><span class="kod">${esc(a.t)}</span> <span class="alt">${a.yon === 'ustu' ? 'üstüne çıktı' : 'altına indi'} ${usd(a.fiyat)}</span></span><span class="sag alt">${new Date(a.tetik).toLocaleString('tr-TR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</span></li>`).join('')}</ul>` : ''}
    <div class="dugmeler"><button class="dugme" type="button" id="alarm-ekle">Alarm ekle</button>${tetik.length ? '<button class="dugme ikincil" type="button" id="alarm-temizle">Tetiklenenleri temizle</button>' : ''}</div>
    <p class="alt" style="margin-top:8px">Alarmlar uygulama açıkken iki dakikada bir kontrol edilir. ${izin === 'granted' ? 'Sistem bildirimi açık.' : izin === 'yok' ? 'Bu tarayıcı sistem bildirimi desteklemiyor; uygulama içinde gösterilir.' : 'Sistem bildirimi için <a href="#ayarlar">Ayarlar</a>\'dan izin ver.'} Ücretsiz veriler gecikmeli olabilir, alarm emir değildir.</p>`;
  $('#alarm-ekle', el).onclick = () => alarmDuzenle({}, () => alarmKarti(el));
  const tem = $('#alarm-temizle', el); if (tem) tem.onclick = () => { alarmKaydet(alarmlar().filter(a => !a.tetik)); alarmKarti(el); };
  $$('[data-alsil]', el).forEach(b => { b.onclick = () => { alarmKaydet(alarmlar().filter(a => a.id !== b.dataset.alsil)); bildir('Alarm silindi'); alarmKarti(el); }; });
}
function alarmDuzenle(v, sonra) {
  diyalog({
    baslik: 'Fiyat alarmı',
    govde: `<label for="a-t">Hisse kodu</label><input id="a-t" name="t" required autocapitalize="characters" maxlength="10" value="${esc(v.t || '')}">
      <div class="iki"><div><label for="a-yon">Koşul</label><select id="a-yon" name="yon"><option value="ustu"${v.yon === 'ustu' ? ' selected' : ''}>Üstüne çıkınca</option><option value="alti"${v.yon === 'alti' ? ' selected' : ''}>Altına inince</option></select></div>
      <div><label for="a-f">Fiyat ($)</label><input id="a-f" name="fiyat" inputmode="decimal" required value="${esc(sayiMi(v.fiyat) ? v.fiyat.toFixed(2) : '')}"></div></div>
      <label for="a-not">Not</label><input id="a-not" name="not" maxlength="60" value="${esc(v.not || '')}" placeholder="ör. stop, hedef 1">`,
    tamam: 'Alarmı kur',
    kaydet: f => {
      const t = kod(metinAl(f, 't')), fiyat = sayiAl(f, 'fiyat');
      if (!t) return 'Hisse kodu gerekli.'; if (!(fiyat > 0)) return 'Fiyat sıfırdan büyük olmalı.';
      alarmKaydet([...alarmlar(), { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), t, yon: f.elements.yon.value, fiyat, not: metinAl(f, 'not'), kuruldu: Date.now() }]);
      bildir(t + ' alarmı kuruldu'); if (sonra) sonra(); return true;
    }
  });
}

// ------------------------------------------------------------ TARA
// Hazır kriterler: [ad, FinViz filtresi, ek]. Eşikler kendi kurallarımız.
const HAZIR = [
  ['Aşırı satılmış büyükler', 'cap_largeover,ta_rsi_os30', 'RSI 30 altı, büyük şirket'],
  ['Trend ve momentum', 'cap_midover,ta_sma50_pa,ta_sma200_pa,ta_perf_4wup,sh_avgvol_o1000', 'SMA50 ve SMA200 üstünde, 4 hafta yükselişte'],
  ['Kaliteli, makul F/K', 'cap_largeover,fa_pe_u20,fa_roe_o15,fa_epsqoq_pos', 'F/K 20 altı, ROE %15 üstü'],
  ['52 hafta zirvesine yakın', 'cap_midover,ta_highlow52w_b0to5h,ta_sma50_pa', 'zirveye %5 içinde'],
  ['Geri çekilen büyüme', 'cap_midover,ta_highlow52w_10to30-bhx,fa_epsqoq_o25,fa_salesqoq_o25', 'zirveden %10-30 aşağıda, çeyrek büyümesi %25 üstü'],
  ['Olay: bilanço sonrası güç', 'cap_midover,earningsdate_prevdays5,ta_perf_1w10o', 'son 5 günde bilanço, hafta %10 üstü'],
  ['Olay: zirve kırılımı', 'cap_midover,ta_highlow52w_nh,sh_relvol_o1.5', 'yeni 52 hafta zirvesi, hacim 1,5 kat'],
  ['Olay: sert düşüş, sağlam temel', 'cap_midover,ta_perf_1w10u', 'hafta %10 düşüş, puanı 60 ve üstü olanlar', 60],
  ['Olay: insider küme alımı', '', '14 günde 2+ insider, toplam 100 bin $ üstü', 0, 'insider']
];

function ekranTara(main, param) {
  const bolum = ['hazir', 'orb', 'insider'].includes(param) ? param : 'hazir';
  main.innerHTML = `<div class="bolum-sec" role="tablist" aria-label="Tarama türü">
      <button type="button" role="tab" data-b="hazir" aria-selected="${bolum === 'hazir'}">Hazır taramalar</button>
      <button type="button" role="tab" data-b="orb" aria-selected="${bolum === 'orb'}">Açılış kırılımı (ORB)</button>
      <button type="button" role="tab" data-b="insider" aria-selected="${bolum === 'insider'}">Insider alımları</button></div>
    <div id="tara-ic" role="tabpanel"></div>`;
  $$('[data-b]', main).forEach(b => { b.onclick = () => { location.hash = 'tara/' + b.dataset.b; }; });
  const ic = $('#tara-ic', main);
  if (bolum === 'hazir') taraHazir(ic); else if (bolum === 'orb') taraOrb(ic); else taraInsider(ic);
}

function taraHazir(el) {
  el.innerHTML = `<div class="kart"><h2>Bir tarama seç</h2>
      <ul class="liste">${HAZIR.map((h, i) => `<li><button class="satir" type="button" data-h="${i}"><span class="sol"><span class="kod">${esc(h[0])}</span><span class="alt" style="display:block">${esc(h[2])}</span></span><span class="sag alt">Çalıştır</span></button></li>`).join('')}</ul>
      <details style="margin-top:8px"><summary class="alt">Kendi FinViz filtren</summary>
        <form id="ozel" class="arama" style="margin-top:8px"><label class="gizli" for="ozel-f">FinViz filtresi</label><input id="ozel-f" name="f" placeholder="ör. cap_midover,fa_pe_u15" autocomplete="off"><button class="dugme" type="submit">Çalıştır</button></form>
        <p class="alt">FinViz ekranındaki adresin <code>f=</code> kısmını yapıştır.</p></details></div>
    <div id="sonuc"></div>`;
  const sonuc = $('#sonuc', el);
  $$('[data-h]', el).forEach(b => { b.onclick = () => taramaCalistir(sonuc, HAZIR[Number(b.dataset.h)]); });
  $('#ozel', el).onsubmit = e => { e.preventDefault(); const f = metinAl(e.target, 'f'); if (f) taramaCalistir(sonuc, ['Kendi filtren', f, f]); };
}

async function taramaCalistir(el, [ad, filtre, aciklama, minPuan = 0, olay]) {
  el.innerHTML = `<div class="kart"><h2>${esc(ad)}</h2><div class="yukleniyor" id="ty">Tarama çalışıyor</div><ul class="liste" id="tl"></ul><p class="alt" id="tn"></p></div>`;
  el.scrollIntoView({ block: 'start' });
  const ty = $('#ty', el), tl = $('#tl', el), tn = $('#tn', el);
  if (!aracVar()) { ty.outerHTML = aracYokHtml('Tarama'); return; }
  let kodlar, etiketler = {};
  try {
    if (olay === 'insider') {
      const v = await arac({ islem: 'insider', gun: 14 }, 30 * 6e4);
      const g = insiderGrupla(v.satirlar || [], 14).filter(x => x.kisiler >= 2 && x.tutar >= 1e5);
      kodlar = g.slice(0, 20).map(x => x.t); g.forEach(x => { etiketler[x.t] = x.kisiler + ' insider, ' + usd(x.tutar, 0); });
    } else { const v = await arac({ islem: 'tarama', f: filtre, adet: 20 }, 10 * 6e4); kodlar = v.kodlar || []; if (v.toplam > kodlar.length) tn.textContent = 'FinViz ' + v.toplam + ' sonuç buldu, piyasa değerine göre ilk ' + kodlar.length + ' gösteriliyor.'; }
  } catch (e) { ty.outerHTML = veriHatasi(e, 'Tarama'); return; }
  if (!kodlar.length) { ty.textContent = 'Bu kriterlere uyan hisse yok. Piyasa kapalıyken bazı olay taramaları boş döner.'; return; }
  if (!veriVar()) { ty.innerHTML = 'Sonuçlar puanlanmadı. ' + anahtarYokHtml(); }
  else ty.textContent = kodlar.length + ' hisse kendi puanımızla sıralanıyor (Finnhub dakikalık sınırı nedeniyle biraz sürebilir).';
  const satirlar = kodlar.map(t => ({ t, puan: null, fiyat: null, dp: null }));
  const ciz = () => {
    const sirali = [...satirlar].sort((a, b) => (b.puan ?? -1) - (a.puan ?? -1));
    tl.innerHTML = sirali.map(x => `<li><a class="satir" href="#hisse/${encodeURIComponent(x.t)}"><span class="sol"><span class="kod">${esc(x.t)}</span>${etiketler[x.t] ? ` <span class="cip">${esc(etiketler[x.t])}</span>` : ''}${minPuan && x.puan !== null && x.puan < minPuan ? ' <span class="cip">puan eşiğin altında</span>' : ''}<span class="alt" style="display:block">${x.hata ? esc(x.hata) : x.boyut ? BOYUTLAR.map(b => b + ' ' + (x.boyut[b] ?? YOK)).join(' · ') : 'bekliyor'}</span></span>
      <span class="sag"><span class="kod" style="display:block">${x.puan ?? YOK}<small class="soluk"> /100</small></span><span class="alt ${renk(x.dp)}">${usd(x.fiyat)} ${sayiMi(x.dp) ? yuzde(x.dp / 100, 1) : ''}</span></span></a></li>`).join('');
  };
  ciz();
  if (!veriVar()) return;
  const a = ayarlar();
  for (const x of satirlar) {
    try {
      const [m, q] = await Promise.all([api.metrik(x.t), api.fiyat(x.t)]);
      const h = temelHesap(x.t, m, q, null, [], a);
      x.puan = h.puan.bilesik; x.boyut = h.puan.boyut; x.fiyat = q.c; x.dp = q.dp;
    } catch (e) { x.hata = e.message; }
    if (!tl.isConnected) return;
    ciz();
  }
  ty.textContent = minPuan ? 'Puanı ' + minPuan + ' altında olanlar işaretli. Puan bir eleme aracıdır, alım sinyali değildir.' : 'Puan bir eleme aracıdır, alım sinyali değildir. Hisseye dokunup tam analizi gör.';
}

function insiderGrupla(satirlar, gun) {
  const sinir = gunEkle(bugunStr(), -gun), g = new Map();
  for (const [bildirim, tarih, t, sirket, kisi, unvan, tur, fiyat, adet, sahip, tutar] of satirlar) {
    if (String(tarih).slice(0, 10) < sinir || !/^P/.test(tur || 'P')) continue;
    const x = g.get(t) || { t, sirket, kisiler: 0, adlar: new Set(), tutar: 0, son: '', satir: [] };
    if (!x.adlar.has(kisi)) { x.adlar.add(kisi); x.kisiler++; }
    x.tutar += Math.abs(tutar || 0); if (bildirim > x.son) x.son = bildirim;
    x.satir.push({ bildirim, tarih, kisi, unvan, fiyat, adet, tutar }); g.set(t, x);
  }
  return [...g.values()].sort((a, b) => b.kisiler - a.kisiler || b.tutar - a.tutar);
}

async function taraInsider(el) {
  const sec = depo.al('insGun', 30), yalniz = depo.al('insPortfoy', false);
  el.innerHTML = `<div class="kart"><div class="satir-arasi"><h2>Tüm piyasada insider alımları</h2>
      <div class="iki" style="min-width:min(100%,320px)"><div><label for="i-gun">Dönem</label><select id="i-gun">${[7, 14, 30, 60].map(g => `<option value="${g}"${g === sec ? ' selected' : ''}>Son ${g} gün</option>`).join('')}</select></div>
      <label class="kutucuk" for="i-p" style="align-self:end"><input type="checkbox" id="i-p"${yalniz ? ' checked' : ''}>Yalnız portföy ve izleme</label></div></div>
      <div id="i-ic" class="yukleniyor">Yükleniyor</div>
      <p class="alt" style="margin-top:8px">Kaynak OpenInsider (SEC Form 4, açık piyasa alımları, 25 bin $ üstü). Birden fazla yöneticinin aynı dönemde kendi parasıyla alması, tek alımdan daha anlamlı kabul edilir. Satışların çoğu vergi ve planlı satıştır, burada gösterilmez.</p></div>`;
  $('#i-gun', el).onchange = e => { depo.koy('insGun', Number(e.target.value)); taraInsider(el); };
  $('#i-p', el).onchange = e => { depo.koy('insPortfoy', e.target.checked); taraInsider(el); };
  const ic = $('#i-ic', el);
  if (!aracVar()) { ic.outerHTML = aracYokHtml('Piyasa insider listesi'); return; }
  try {
    const v = await arac({ islem: 'insider', gun: Math.max(30, sec) }, 30 * 6e4);
    const benim = new Set([...pozisyonlar().map(p => kod(p.t)), ...izleme()]);
    let g = insiderGrupla(v.satirlar || [], sec); if (yalniz) g = g.filter(x => benim.has(x.t));
    if (!ic.isConnected) return;
    ic.className = '';
    ic.innerHTML = g.length ? `<ul class="liste">${g.slice(0, 40).map(x => `<li><details><summary class="satir"><span class="sol"><span class="kod">${esc(x.t)}</span> <span class="alt">${esc(x.sirket)}</span>${benim.has(x.t) ? ' <span class="cip">defterinde</span>' : ''}<span class="alt" style="display:block">${x.kisiler} kişi · son bildirim ${trTarih(x.son)}</span></span><span class="sag kod">${usd(x.tutar, 0)}</span></summary>
      <div class="tablo-kap"><table><thead><tr><th>Kişi</th><th>Unvan</th><th>İşlem</th><th class="say">Fiyat</th><th class="say">Tutar</th></tr></thead><tbody>${x.satir.map(s => `<tr><td>${esc(s.kisi)}</td><td>${esc(s.unvan)}</td><td>${trTarih(s.tarih)}</td><td class="say">${usd(s.fiyat)}</td><td class="say">${usd(s.tutar, 0)}</td></tr>`).join('')}</tbody></table></div>
      <p><a class="dugme kucuk ikincil" href="#hisse/${encodeURIComponent(x.t)}">${esc(x.t)} analizine git</a></p></details></li>`).join('')}</ul>`
      : `<p class="alt">${yalniz ? 'Bu dönemde portföy ve izleme listende insider alımı yok.' : 'Bu dönemde kayıt yok.'}</p>`;
  } catch (e) { if (ic.isConnected) { ic.className = ''; ic.innerHTML = veriHatasi(e, 'Insider listesi'); } }
}

async function taraOrb(el, yenile = false) {
  const a = ayarlar(), pd = piyasaDurumu();
  el.innerHTML = `<div class="kart"><h2>Açılış aralığı kırılımı</h2>
      <form id="orb-f"><div class="iki"><div><label for="o-l">Hisseler <small>virgülle, en fazla 40</small></label><input id="o-l" name="liste" value="${esc(a.orbListe)}" autocapitalize="characters" autocomplete="off"></div>
      <div><label for="o-d">Aralık</label><select id="o-d" name="dk"><option value="5"${a.orbDk === 5 ? ' selected' : ''}>İlk 5 dakika</option><option value="15"${a.orbDk === 15 ? ' selected' : ''}>İlk 15 dakika</option></select></div></div>
      <div class="dugmeler"><button class="dugme birincil" type="submit">Taramayı çalıştır</button></div></form>
      ${pd.acik ? (pd.saat > '11:00' ? '<div class="kutu uyari">Açılıştan 1,5 saat geçti (NY ' + pd.saat + '). ORB kurulumu ilk 1,5 saatte anlamlıdır; geç kırılımlar zayıftır.</div>' : '') : '<div class="kutu">Piyasa kapalı (' + esc(pd.neden) + '). Sonuçlar son seansa aittir. ABD açılışı NY 09:30 (TSİ 17:30, ABD yaz saatinde 16:30).</div>'}
      <div id="orb-s"></div></div>
    <div class="kart"><h2>Nasıl okunur</h2><p class="alt">Açılış aralığı (OR): seansın ilk 5 ya da 15 dakikasının en yüksek ve en düşük fiyatı. Kırılım: kapanmış bir 5 dakikalık mumun OR'un üstünde ya da altında kapanması. Göreli hacim: OR hacminin önceki 4 günün aynı dilimine oranı; 1,5 üstü ilgi demektir. Plan için hisseye dokun: stop OR'un ortası, hedef 2R (trader-exit kuralı). Giriş penceresi ${esc(a.risk.girisBas)}-${esc(a.risk.girisSon)} NY.</p>
      <p class="alt">Not: Senin önceden kayıtlı testlerinde 15 dakikalık ORB maliyet sonrası doğrulanmadı, 5 dakikalık yalnız vadeli yön filtresiyle zayıf doğrulandı. Bu tarama bir izleme listesidir, tek başına sinyal değildir.</p></div>`;
  $('#orb-f', el).onsubmit = e => { e.preventDefault(); const liste = metinAl(e.target, 'liste').toUpperCase().replace(/\s+/g, ''); ayarKaydet({ orbListe: liste, orbDk: Number(e.target.elements.dk.value) }); taraOrbSonuc($('#orb-s', el), true); };
  taraOrbSonuc($('#orb-s', el), yenile);
}
async function taraOrbSonuc(el, yenile) {
  const a = ayarlar();
  if (!aracVar()) { el.innerHTML = aracYokHtml('ORB taraması'); return; }
  el.innerHTML = '<p class="yukleniyor">Tarama çalışıyor</p>';
  try {
    const v = await arac({ islem: 'orb', liste: a.orbListe, dk: a.orbDk }, 3 * 6e4, yenile);
    if (!el.isConnected) return;
    const s = v.satirlar || [], gr = { yukari: s.filter(x => x.durum === 'yukari'), asagi: s.filter(x => x.durum === 'asagi'), icinde: s.filter(x => x.durum === 'icinde' || x.durum === 'bekliyor') };
    const liste = (rows, baslik) => `<h3 style="margin-top:14px">${baslik} <small class="soluk">${rows.length}</small></h3>${rows.length ? `<ul class="liste">${rows.sort((x, y) => (y.hacimOrani || 0) - (x.hacimOrani || 0)).map(x => { const fark = x.durum === 'yukari' ? x.son / x.ust - 1 : x.durum === 'asagi' ? x.son / x.alt - 1 : null;
      return `<li><a class="satir" href="#hisse/${encodeURIComponent(x.t)}?orb=${x.alt.toFixed(2)}-${x.ust.toFixed(2)}"><span class="sol"><span class="kod">${esc(x.t)}</span><span class="alt" style="display:block">OR ${usd(x.alt)}-${usd(x.ust)} (%${sayi(x.genislik, 2)})${x.ilk ? ' · ilk kırılım ' + esc(x.ilk.s) + ' NY' : ''}${sayiMi(x.hacimOrani) ? ' · hacim ' + sayi(x.hacimOrani, 1) + 'x' : ''}</span></span><span class="sag"><span class="kod ${renk(fark)}" style="display:block">${fark !== null ? yuzde(fark, 2) : YOK}</span><span class="alt">${usd(x.son)}</span></span></a></li>`; }).join('')}</ul>` : '<p class="alt">Yok.</p>'}`;
    el.innerHTML = `<p style="margin-top:12px"><b>${trTarih(v.gun)}</b> <span class="alt">· ${v.dk} dakikalık aralık · veri ${v.gelen}/${v.toplam} hisse · alındı ${new Date(v.alindi).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}</span></p>
      ${liste(gr.yukari, 'Yukarı kırılım')}${liste(gr.asagi, 'Aşağı kırılım')}${liste(gr.icinde, 'Aralık içinde')}`;
  } catch (e) { if (el.isConnected) el.innerHTML = veriHatasi(e, 'ORB taraması'); }
}

// ------------------------------------------------------------ GÜNLÜK (trader-memory-core, trade-performance-coach, drawdown-circuit-breaker)
const KURULUMLAR = ['Açılış kırılımı (ORB)', 'Seviye kırılımı', 'Geri çekilme', 'Bilanço sonrası', 'Uzun vade (temel)', 'Diğer'];

function ekranGunluk(main) {
  const l = islemler(), r = ayarlar().risk, d = gunDurumu(l, r), ist = gunlukIstatistik(l);
  const acik = l.filter(x => x.durum !== 'kapali').sort((a, b) => b.tarih.localeCompare(a.tarih));
  const kapali = l.filter(x => x.durum === 'kapali').sort((a, b) => String(b.cikisTarih).localeCompare(String(a.cikisTarih)));
  const yuzdeOf = (a, b) => b > 0 ? Math.min(100, a / b * 100) : 0;
  main.innerHTML = `
    <div class="kart"><div class="satir-arasi"><h2>Bugün</h2><button class="dugme birincil" type="button" id="yeni">Yeni işlem kaydet</button></div>
      ${d.devreKesik ? `<div class="kutu hata"><b>Devre kesici devrede.</b> Bugünkü gerçekleşen zarar (${usdI(d.gercek)}) günlük sınırına (${usd(r.gunlukKayip, 0)}) ulaştı. Trade planı bugün yeni giriş için engel gösterir. Yarın sıfırlanır.</div>` : ''}
      <div class="uc" style="margin-top:8px">
        <div><div class="etiket">Açılan işlem</div><div class="orta-rakam">${d.gunIslem} / ${r.gunlukIslem}</div></div>
        <div><div class="etiket">Stoplardaki toplam risk</div><div class="orta-rakam">${usd(d.gunRisk, 0)} / ${usd(r.gunlukKayip, 0)}</div><div class="agirlik"><i style="width:${yuzdeOf(d.gunRisk, r.gunlukKayip)}%"></i></div></div>
        <div><div class="etiket">Bugün gerçekleşen</div><div class="orta-rakam ${renk(d.gercek)}">${usdI(d.gercek)}</div></div></div></div>
    <div class="kart"><h2>Performans <small>kapanmış ${ist.n} işlem, yalnızca senin kayıtların</small></h2>
      ${ist.n ? `<div class="uc">
        <div><div class="etiket">Toplam</div><div class="toplam ${renk(ist.toplam)}">${usdI(ist.toplam)}</div></div>
        <div><div class="etiket">Kazanma oranı</div><div class="orta-rakam">${yuzde(ist.kazanma, 0, false)}</div><div class="alt">ort. kazanç ${usd(ist.ortKazanc, 0)} · ort. kayıp ${usd(ist.ortKayip, 0)}</div></div>
        <div><div class="etiket">Beklenti (işlem başı R)</div><div class="orta-rakam ${renk(ist.beklenti)}">${sayiMi(ist.beklenti) ? (ist.beklenti > 0 ? '+' : '') + sayi(ist.beklenti, 2) + ' R' : YOK}</div><div class="alt">kâr faktörü ${sayi(ist.pf, 2)} · en derin düşüş ${usd(ist.maxDd, 0)}</div></div></div>
        ${ist.n < 30 ? '<div class="kutu">' + ist.n + ' işlem az: 30\'dan az işlemle bu oranlar şans payından ayrılamaz.</div>' : ''}
        ${ist.stopAsimi ? '<div class="kutu uyari">' + ist.stopAsimi + ' işlemde zarar 1,1 R\'yi aştı: stop ya taşındı ya da boşlukla kaydı. Stopu girişten uzaklaştırmak plan dışıdır.</div>' : ''}
        <div class="tablo-kap" style="margin-top:8px"><table><thead><tr><th>Kurulum</th><th class="say">İşlem</th><th class="say">Ort. R</th><th class="say">Toplam</th></tr></thead><tbody>${Object.entries(ist.kurulumlar).map(([k, s]) => `<tr><td>${esc(k)}</td><td class="say">${s.n}</td><td class="say ${renk(ortalama(s.r))}">${s.r.length ? sayi(ortalama(s.r), 2) : YOK}</td><td class="say ${renk(s.kz)}">${usdI(s.kz)}</td></tr>`).join('')}</tbody></table></div>`
        : '<p class="alt">Henüz kapanmış işlem yok. Bir işlemi kapattığında kazanma oranı, R ortalaması ve kurulum bazında sonuçlar burada çıkar.</p>'}</div>
    <div class="izgara">
      <div class="kart"><h2>Açık işlemler <small>${acik.length}</small></h2>${acik.length ? `<ul class="liste">${acik.map(x => islemSatir(x, true)).join('')}</ul>` : '<p class="alt">Açık işlem yok. Hisse ekranındaki trade planından ya da yukarıdaki düğmeden kaydedebilirsin.</p>'}</div>
      <div class="kart"><h2>Kapananlar <small>${kapali.length}</small></h2>${kapali.length ? `<ul class="liste">${kapali.slice(0, 30).map(x => islemSatir(x, false)).join('')}</ul>` : '<p class="alt">Henüz yok.</p>'}</div>
    </div>`;
  $('#yeni', main).onclick = () => islemDuzenle(null);
  $$('[data-kapat]', main).forEach(b => { b.onclick = () => islemKapat(b.dataset.kapat); });
  $$('[data-isduz]', main).forEach(b => { b.onclick = () => islemDuzenle(b.dataset.isduz); });
}
function islemSatir(x, acik) {
  const risk = Math.abs(x.giris - x.stop), r1 = islemR(x), kz = islemKz(x);
  return `<li><div class="satir" style="flex-wrap:wrap"><span class="sol"><a class="kod" href="#hisse/${encodeURIComponent(x.t)}">${esc(x.t)}</a> <span class="cip">${x.uzun === false ? 'açığa' : 'uzun'}</span> <span class="alt">${esc(x.kurulum || '')}</span>
      <span class="alt" style="display:block">${trTarih(x.tarih)} · ${sayi(x.adet, 0)} adet · giriş ${usd(x.giris)} · stop ${usd(x.stop)}${sayiMi(x.hedef) ? ' · hedef ' + usd(x.hedef) : ''} · risk ${usd(risk * x.adet, 0)}</span>
      ${x.tez ? `<span class="alt" style="display:block">Tez: ${esc(x.tez)}</span>` : ''}${!acik && x.ders ? `<span class="alt" style="display:block">Ders: ${esc(x.ders)}</span>` : ''}</span>
    <span class="sag">${acik ? `<button class="dugme kucuk" type="button" data-kapat="${esc(x.id)}">Kapat</button> <button class="dugme ikincil kucuk" type="button" data-isduz="${esc(x.id)}" aria-label="${esc(x.t)} işlemini düzenle">Düzenle</button>`
      : `<span class="kod ${renk(kz)}" style="display:block">${usdI(kz)}</span><span class="alt ${renk(r1)}">${sayiMi(r1) ? (r1 > 0 ? '+' : '') + sayi(r1, 2) + ' R' : ''} · ${trTarih(x.cikisTarih)}</span> <button class="dugme ikincil kucuk" type="button" data-isduz="${esc(x.id)}" aria-label="${esc(x.t)} işlemini düzenle">Düzenle</button>`}</span></div></li>`;
}
function islemDuzenle(id, v = {}) {
  const l = islemler(), i = id ? l.findIndex(x => x.id === id) : -1, x = i >= 0 ? l[i] : { t: '', uzun: true, giris: '', stop: '', hedef: '', adet: '', tarih: bugunStr(), kurulum: '', tez: '', gunici: false, ...v };
  const sayiV = n => sayiMi(n) ? String(n) : (n ?? '');
  diyalog({
    baslik: i >= 0 ? x.t + ' işlemi' : 'Yeni işlem',
    govde: `<div class="iki"><div><label for="g-t">Hisse kodu</label><input id="g-t" name="t" required autocapitalize="characters" maxlength="10" value="${esc(x.t)}"></div>
      <div><label for="g-tar">Giriş tarihi</label><input id="g-tar" name="tarih" type="date" required value="${esc(x.tarih)}"></div></div>
      <div class="iki"><div><label for="g-g">Giriş ($)</label><input id="g-g" name="giris" inputmode="decimal" required value="${esc(sayiV(x.giris))}"></div>
      <div><label for="g-a">Adet</label><input id="g-a" name="adet" inputmode="decimal" required value="${esc(sayiV(x.adet))}"></div></div>
      <div class="iki"><div><label for="g-s">Stop ($)</label><input id="g-s" name="stop" inputmode="decimal" required value="${esc(sayiV(x.stop))}"></div>
      <div><label for="g-h">Hedef ($) <small>isteğe bağlı</small></label><input id="g-h" name="hedef" inputmode="decimal" value="${esc(sayiV(x.hedef))}"></div></div>
      <label for="g-k">Kurulum</label><select id="g-k" name="kurulum">${KURULUMLAR.map(k => `<option${k === x.kurulum ? ' selected' : ''}>${esc(k)}</option>`).join('')}</select>
      <label for="g-tez">Tez <small>neden aldın, ne olursa yanıldığını kabul edersin</small></label><textarea id="g-tez" name="tez" maxlength="400">${esc(x.tez || '')}</textarea>
      <label class="kutucuk" for="g-gi"><input type="checkbox" id="g-gi" name="gunici"${x.gunici ? ' checked' : ''}>Gün içi işlem: kapanıştan önce (${esc(ayarlar().risk.flatBy || '15:55')} NY) kapatma hatırlatması kur</label>
      ${i >= 0 ? '<p class="alt">Stopu girişten uzaklaştırmak kabul edilmez (trader-exit kuralı). Yaklaştırabilirsin.</p>' : ''}`,
    sil: i >= 0 ? () => { islemKaydet(islemler().filter(y => y.id !== id)); bildir('İşlem silindi'); yonlendir(); } : null,
    kaydet: f => {
      const t = kod(metinAl(f, 't')), giris = sayiAl(f, 'giris'), stop = sayiAl(f, 'stop'), hedef = sayiAl(f, 'hedef'), adet = sayiAl(f, 'adet'), tarih = metinAl(f, 'tarih');
      if (!t) return 'Hisse kodu gerekli.'; if (!(giris > 0) || !(stop > 0)) return 'Giriş ve stop sıfırdan büyük olmalı.';
      if (!(adet > 0)) return 'Adet sıfırdan büyük olmalı.'; if (!tarih) return 'Tarih gerekli.';
      const k = planKontrol({ giris, stop, hedef }); if (k.hata.length) return k.hata[0];
      if (i >= 0 && Math.abs(giris - stop) > Math.abs(x.giris - x.stop) + 1e-9 && Math.sign(x.giris - x.stop) === Math.sign(giris - stop) && giris === x.giris) return 'Stop girişten uzaklaştırılamaz. Planın çalışmıyorsa işlemi kapat.';
      const yeni = { ...x, id: x.id || Date.now().toString(36), t, giris, stop, hedef, adet, tarih, uzun: stop < giris, kurulum: f.elements.kurulum.value, tez: metinAl(f, 'tez'), gunici: f.elements.gunici.checked, durum: x.durum || 'acik' };
      const l2 = islemler(); if (i >= 0) l2[i] = yeni; else l2.push(yeni);
      islemKaydet(l2); bildir(t + ' işlemi kaydedildi'); if (aktif.ad === 'gunluk') yonlendir(); return true;
    }
  });
}
function islemKapat(id) {
  const l = islemler(), i = l.findIndex(x => x.id === id); if (i < 0) return; const x = l[i];
  diyalog({
    baslik: x.t + ' işlemini kapat',
    govde: `<p class="alt">Giriş ${usd(x.giris)}, stop ${usd(x.stop)}${sayiMi(x.hedef) ? ', hedef ' + usd(x.hedef) : ''}, ${sayi(x.adet, 0)} adet.</p>
      <div class="iki"><div><label for="k-c">Çıkış fiyatı ($)</label><input id="k-c" name="cikis" inputmode="decimal" required></div>
      <div><label for="k-t">Çıkış tarihi</label><input id="k-t" name="cikisTarih" type="date" required value="${bugunStr()}"></div></div>
      <label for="k-n">Neden çıktın</label><select id="k-n" name="neden"><option>Hedef</option><option>Stop</option><option>Gün sonu kapanışı</option><option>Tez bozuldu</option><option>Plan dışı (duygu)</option></select>
      <label for="k-d">Ders <small>tekrar etsen neyi farklı yaparsın</small></label><textarea id="k-d" name="ders" maxlength="400"></textarea>`,
    tamam: 'Kapat',
    kaydet: f => {
      const cikis = sayiAl(f, 'cikis'); if (!(cikis > 0)) return 'Çıkış fiyatı gerekli.';
      l[i] = { ...x, durum: 'kapali', cikis, cikisTarih: metinAl(f, 'cikisTarih') || bugunStr(), neden: f.elements.neden.value, ders: metinAl(f, 'ders') };
      islemKaydet(l); bildir(x.t + ' kapatıldı: ' + usdI(islemKz(l[i]))); yonlendir(); return true;
    }
  });
}

// ------------------------------------------------------------ AYARLAR
function ekranAyarlar(main) {
  const a = ayarlar(), r = a.risk, izin = 'Notification' in window ? Notification.permission : 'yok';
  const alan = (ad, etiket, deger, ek = '') => `<div><label for="s-${ad}">${etiket}</label><input id="s-${ad}" name="${ad}" inputmode="decimal" value="${esc(deger)}" ${ek}></div>`;
  main.innerHTML = `
    <form class="kart" id="f-veri"><h2>Veri kaynakları</h2>
      <label for="s-anahtar">Finnhub anahtarı <small>finnhub.io, ücretsiz</small></label><input id="s-anahtar" name="anahtar" type="password" autocomplete="off" spellcheck="false" value="${esc(a.anahtar)}">
      <label class="kutucuk" for="s-goster"><input type="checkbox" id="s-goster">Anahtarı göster</label>
      <label for="s-arac">Aracı adresi <small>Apps Script web uygulaması URL'si</small></label><input id="s-arac" name="aracAdres" type="url" autocomplete="off" spellcheck="false" placeholder="https://script.google.com/macros/s/.../exec" value="${esc(a.aracAdres)}">
      <label for="s-parola">Aracı parolası <small>aracıda PAROLA tanımladıysan</small></label><input id="s-parola" name="aracParola" type="password" autocomplete="off" value="${esc(a.aracParola)}">
      <div class="dugmeler"><button class="dugme birincil" type="submit">Kaydet</button><button class="dugme" type="button" id="dene">Bağlantıyı dene</button></div>
      <div id="dene-s" aria-live="polite"></div>
      <p class="alt" style="margin-top:8px">Anahtarlar yalnızca bu tarayıcıda saklanır. Aracı kurulumu: uygulama klasöründeki KURULUM.md.</p></form>
    <div class="izgara">
      <form class="kart" id="f-gorunum"><h2>Görünüm ve deneme</h2>
        <label for="s-tema">Tema</label><select id="s-tema" name="tema"><option value="auto"${a.tema === 'auto' ? ' selected' : ''}>Sistemi izle</option><option value="acik"${a.tema === 'acik' ? ' selected' : ''}>Açık</option><option value="koyu"${a.tema === 'koyu' ? ' selected' : ''}>Koyu</option></select>
        <label class="kutucuk" for="s-ornek"><input type="checkbox" id="s-ornek" name="ornek"${a.ornek ? ' checked' : ''}>Örnek veriyle dene <small>(uydurma veriler, ekranın üstünde etiketli; anahtar gerekmez)</small></label>
        <h3 style="margin-top:14px">Bildirimler</h3>
        <p class="alt">${izin === 'granted' ? 'Sistem bildirimleri açık.' : izin === 'denied' ? 'Bildirim izni reddedilmiş. Tarayıcının site ayarlarından açabilirsin.' : izin === 'yok' ? 'Bu tarayıcı bildirim desteklemiyor.' : 'Alarmlar için sistem bildirimine izin verebilirsin.'}</p>
        ${izin === 'default' ? '<button class="dugme" type="button" id="izin">Bildirime izin ver</button>' : ''}</form>
      <form class="kart" id="f-risk"><h2>Risk kuralları <small>trader-budget ve trader-risk</small></h2>
        <div class="iki">${alan('butce', 'Bütçe ($)', r.butce)}${alan('nakitTampon', 'Nakit tamponu (%)', r.nakitTampon)}${alan('maxKayip', 'İşlem başı en fazla kayıp ($)', r.maxKayip)}${alan('gunlukKayip', 'Günlük en fazla kayıp ($)', r.gunlukKayip)}
        ${alan('maxPozYuzde', 'Pozisyon üst sınırı (%)', r.maxPozYuzde)}${alan('maxEmir', 'En büyük emir ($)', r.maxEmir)}${alan('minEmir', 'En küçük emir ($)', r.minEmir)}${alan('gunlukIslem', 'Günlük en fazla işlem', r.gunlukIslem)}
        ${alan('minRR', 'En düşük ödül/risk', r.minRR)}${alan('hedefR', 'Varsayılan hedef (R)', r.hedefR)}
        <div><label for="s-gb">Giriş penceresi başı (NY)</label><input id="s-gb" name="girisBas" type="time" value="${esc(r.girisBas)}"></div><div><label for="s-gs">Giriş penceresi sonu (NY)</label><input id="s-gs" name="girisSon" type="time" value="${esc(r.girisSon)}"></div>
        <div><label for="s-fb">Gün içi kapanış hatırlatması (NY)</label><input id="s-fb" name="flatBy" type="time" value="${esc(r.flatBy || '15:55')}"></div></div>
        <label for="s-eng">Engelli hisseler <small>virgülle</small></label><input id="s-eng" name="engelli" autocapitalize="characters" value="${esc((r.engelli || []).join(', '))}">
        <label class="kutucuk" for="s-aciga"><input type="checkbox" id="s-aciga" name="aciga"${r.aciga ? ' checked' : ''}>Açığa satış planlarına izin ver</label>
        <div class="dugmeler"><button class="dugme birincil" type="submit">Kaydet</button></div>
        <p class="alt">Yalnızca kaybetmeyi göze alabileceğin parayı bütçe olarak yaz. Kurallar kayıpları küçük tutar, işlemi kazandırmaz.</p></form>
      <form class="kart" id="f-puan"><h2>Puan ve değerleme</h2>
        <div class="iki">${BOYUTLAR.map(b => alan('w-' + b, b + ' ağırlığı', a.agirlik[b])).join('')}</div>
        <div class="iki">${alan('ustSinir', 'Büyüme üst sınırı (%)', a.ustSinir)}<div><label for="s-fk">F/K kaynağı</label><select id="s-fk" name="fkKaynak"><option value="ttm"${a.fkKaynak === 'ttm' ? ' selected' : ''}>Son 12 ay</option><option value="ileri"${a.fkKaynak === 'ileri' ? ' selected' : ''}>İleri F/K</option></select></div>
        ${alan('iskonto', 'İskonto oranı (%)', a.iskonto)}${alan('kalici', 'Kalıcı büyüme (%)', a.kalici)}${alan('yil', 'DCF yılı', a.yil)}</div>
        <div class="uc">${alan('kot', 'Kötümser ağırlığı', a.senAgirlik.kot)}${alan('baz', 'Baz ağırlığı', a.senAgirlik.baz)}${alan('iyi', 'İyimser ağırlığı', a.senAgirlik.iyi)}</div>
        <div class="dugmeler"><button class="dugme birincil" type="submit">Kaydet</button></div></form>
      <div class="kart"><h2>Yedek</h2>
        <p class="alt">Portföy, izleme listesi, işlem günlüğü, alarmlar ve ayarlar. Anahtarlar yedeğe dahildir; dosyayı kimseyle paylaşma.</p>
        <div class="dugmeler"><button class="dugme" type="button" id="disa">Dışa aktar (JSON)</button><label class="dugme" for="ice" style="margin:0">İçe aktar</label><input id="ice" type="file" accept="application/json,.json" class="gizli"></div>
        <div class="dugmeler"><button class="dugme ikincil" type="button" id="onb">Önbelleği temizle</button><button class="dugme tehlike" type="button" id="hepsini-sil">Tüm verileri sil</button></div>
        <p class="alt" style="margin-top:10px">Sürüm ${SURUM.no} · ${SURUM.tarih}</p></div>
    </div>`;
  $('#s-goster', main).onchange = e => { $('#s-anahtar', main).type = e.target.checked ? 'text' : 'password'; };
  $('#f-veri', main).onsubmit = e => { e.preventDefault(); const f = e.target; ayarKaydet({ anahtar: metinAl(f, 'anahtar'), aracAdres: metinAl(f, 'aracAdres'), aracParola: metinAl(f, 'aracParola') }); bildir('Veri kaynakları kaydedildi'); ornekRozet(); };
  // Dene önce formdaki değerleri kaydeder: kullanıcı Kaydet'i atlasa da yazdığı anahtar denenir.
  $('#dene', main).onclick = () => { $('#f-veri', main).requestSubmit(); baglantiDene($('#dene-s', main)); };
  $('#f-gorunum', main).onchange = e => {
    const f = e.currentTarget; ayarKaydet({ tema: f.elements.tema.value, ornek: f.elements.ornek.checked });
    temaUygula(); ornekRozet(); if (e.target.name === 'ornek') bildir(f.elements.ornek.checked ? 'Örnek veri açık: gösterilen sayılar gerçek değil' : 'Örnek veri kapalı');
  };
  $('#f-gorunum', main).onsubmit = e => e.preventDefault();
  const iz = $('#izin', main); if (iz) iz.onclick = async () => { await Notification.requestPermission(); ekranAyarlar(main); };
  $('#f-risk', main).onsubmit = e => {
    e.preventDefault(); const f = e.target, n = ad => sayiAl(f, ad);
    const yeni = { butce: n('butce'), nakitTampon: n('nakitTampon'), maxKayip: n('maxKayip'), gunlukKayip: n('gunlukKayip'), maxPozYuzde: n('maxPozYuzde'), maxEmir: n('maxEmir'), minEmir: n('minEmir'), gunlukIslem: n('gunlukIslem'), minRR: n('minRR'), hedefR: n('hedefR') };
    const bozuk = Object.entries(yeni).find(([, v]) => !(v >= 0)); if (bozuk) { bildir('Risk alanları sıfır ya da pozitif sayı olmalı'); f.elements[bozuk[0]].focus(); return; }
    ayarKaydet({ risk: { ...ayarlar().risk, ...yeni, girisBas: metinAl(f, 'girisBas') || '09:45', girisSon: metinAl(f, 'girisSon') || '15:30', flatBy: metinAl(f, 'flatBy') || '15:55', aciga: f.elements.aciga.checked,
      engelli: metinAl(f, 'engelli').split(',').map(kod).filter(Boolean) } });
    bildir('Risk kuralları kaydedildi');
  };
  $('#f-puan', main).onsubmit = e => {
    e.preventDefault(); const f = e.target, n = ad => sayiAl(f, ad);
    const ag = Object.fromEntries(BOYUTLAR.map(b => [b, Math.max(0, n('w-' + b) || 0)]));
    const ak = ayarlar(), iskonto = n('iskonto') ?? ak.iskonto, kalici = n('kalici') ?? ak.kalici;
    if (!(iskonto > kalici)) { bildir('İskonto oranı kalıcı büyümeden büyük olmalı'); return; }
    ayarKaydet({ agirlik: ag, ustSinir: n('ustSinir') ?? ak.ustSinir, fkKaynak: f.elements.fkKaynak.value, iskonto, kalici, yil: Math.round(n('yil') || ak.yil), senAgirlik: { kot: n('kot') ?? 20, baz: n('baz') ?? 60, iyi: n('iyi') ?? 20 } });
    bildir('Puan ve değerleme ayarları kaydedildi');
  };
  $('#disa', main).onclick = () => {
    const veri = { uygulama: 'borsa-defteri', surum: SURUM.no, tarih: new Date().toISOString(), ayar: depo.al('ayar', {}), poz: pozisyonlar(), izle: izleme(), gunluk: islemler(), alarm: alarmlar(), bayrak: depo.al('bayrak', {}) };
    const b = new Blob([JSON.stringify(veri, null, 2)], { type: 'application/json' }), u = URL.createObjectURL(b), a2 = document.createElement('a');
    a2.href = u; a2.download = 'borsa-defteri-yedek-' + bugunStr() + '.json'; document.body.appendChild(a2); a2.click(); a2.remove(); setTimeout(() => URL.revokeObjectURL(u), 1000);
  };
  $('#ice', main).onchange = async e => {
    const dosya = e.target.files[0]; if (!dosya) return;
    try {
      const v = JSON.parse(await dosya.text());
      if (!v || typeof v !== 'object' || (!Array.isArray(v.poz) && !v.ayar)) throw new Error('Bu bir Borsa Defteri yedeği değil.');
      onayla('Yedeği geri yükle', 'Bu cihazdaki portföy, günlük, alarmlar ve ayarlar yedektekilerle değiştirilecek. Devam edilsin mi?', 'Geri yükle', () => {
        if (v.ayar) depo.koy('ayar', v.ayar); if (Array.isArray(v.poz)) pozKaydet(v.poz); if (Array.isArray(v.izle)) izlemeKaydet(v.izle);
        if (Array.isArray(v.gunluk)) islemKaydet(v.gunluk); if (Array.isArray(v.alarm)) alarmKaydet(v.alarm); if (v.bayrak) depo.koy('bayrak', v.bayrak);
        temaUygula(); ornekRozet(); bildir('Yedek geri yüklendi'); ekranAyarlar(main);
      });
    } catch (err) { bildir('İçe aktarılamadı: ' + err.message); }
    e.target.value = '';
  };
  $('#onb', main).onclick = () => { onbellekBudama(true); aracBellek.clear(); bildir('Önbellek temizlendi'); };
  $('#hepsini-sil', main).onclick = () => onayla('Tüm verileri sil', 'Portföy, izleme listesi, işlem günlüğü, alarmlar, ayarlar ve anahtarlar bu cihazdan kalıcı olarak silinecek. Önce yedek almak isteyebilirsin. Geri alınamaz.', 'Kalıcı olarak sil', () => {
    try { Object.keys(localStorage).filter(k => k.startsWith(ON)).forEach(k => localStorage.removeItem(k)); } catch { /* depolama kapalı */ }
    temaUygula(); ornekRozet(); bildir('Tüm veriler silindi'); location.hash = 'portfoy';
  });
}

async function baglantiDene(el) {
  const a = ayarlar(), sat = [];
  el.innerHTML = '<p class="yukleniyor">Deneniyor</p>';
  if (a.ornek) { el.innerHTML = '<div class="kutu uyari">Örnek veri açık. Gerçek bağlantıyı denemek için önce örnek veriyi kapat.</div>'; return; }
  if (!a.anahtar) sat.push(['Finnhub', false, 'anahtar girilmemiş']);
  else { try { const q = await api.fiyat('AAPL', true); sat.push(['Finnhub', q && q.c > 0, q && q.c > 0 ? 'AAPL ' + usd(q.c) : 'yanıt boş']); } catch (e) { sat.push(['Finnhub', false, e.message]); } }
  if (!a.aracAdres) sat.push(['Aracı', false, 'adres girilmemiş (isteğe bağlı)']);
  else { try { const v = await arac({ islem: 'ping' }, 0, true); sat.push(['Aracı', true, 'çalışıyor, sürüm ' + v.surum]); } catch (e) { sat.push(['Aracı', false, e.message]); } }
  el.innerHTML = `<ul class="liste" style="margin-top:8px">${sat.map(([ad, ok, n]) => `<li class="satir"><span class="sol"><b>${ad}</b> <span class="alt">${esc(n)}</span></span><span class="cip ${ok ? 'art' : 'eks'}">${ok ? 'bağlı' : 'bağlı değil'}</span></li>`).join('')}</ul>`;
}
