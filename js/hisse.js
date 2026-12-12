/* Borsa Defteri: Hisse ekranı. Tek sayfada temel, değerleme, eleme, teknik, trade planı, opsiyon, insider ve haber. */
'use strict';

function ekranHisse(main, param, yenile) {
  const [ham, sorgu = ''] = String(param || '').split('?');
  const t = kod(decodeURIComponent(ham));
  if (!t) return hisseArama(main);
  const orb = (new URLSearchParams(sorgu).get('orb') || '').split('-').map(Number);
  const son = [t, ...depo.al('son', []).filter(x => x !== t)].slice(0, 8); depo.koy('son', son);
  hisseSayfa(main, t, yenile, orb.length === 2 && orb.every(v => v > 0) ? { alt: orb[0], ust: orb[1] } : null);
}

function hisseArama(main) {
  const son = depo.al('son', []), izle = izleme();
  main.innerHTML = `<div class="kart"><h2>Hisse incele</h2>
      <form id="ara" class="arama" role="search"><label class="gizli" for="ara-k">Hisse kodu</label><input id="ara-k" name="k" placeholder="ör. MSFT, BRK.B" autocapitalize="characters" autocomplete="off" maxlength="10" required><button class="dugme birincil" type="submit">İncele</button></form>
      <p class="alt" style="margin-top:8px">ABD hisse kodunu yaz. Temel puan, değerleme, eleme akışı, teknik görünüm, trade planı, opsiyon, insider ve haberler tek sayfada.</p></div>
    ${son.length ? `<div class="kart"><h2>Son baktıkların</h2><div class="dugmeler" style="margin-top:0">${son.map(x => `<a class="dugme kucuk" href="#hisse/${encodeURIComponent(x)}">${esc(x)}</a>`).join('')}</div></div>` : ''}
    ${izle.length ? `<div class="kart"><h2>İzleme listen</h2><div class="dugmeler" style="margin-top:0">${izle.map(x => `<a class="dugme kucuk" href="#hisse/${encodeURIComponent(x)}">${esc(x)}</a>`).join('')}</div></div>` : ''}
    ${ayarlar().ornek ? '<div class="kutu uyari">Örnek veri açık. Örnek kodlar: ' + ORNEK_KODLAR.join(', ') + '. Her kod uydurma veri üretir.</div>' : ''}`;
  $('#ara', main).onsubmit = e => { e.preventDefault(); const k = kod(metinAl(e.target, 'k')); if (k) location.hash = 'hisse/' + encodeURIComponent(k); };
  $('#ara-k', main).focus();
}

async function hisseSayfa(main, t, yenile, orb) {
  const izlemede = izleme().includes(t);
  main.innerHTML = `
    <div class="kart" id="h-bas"><div class="satir-arasi"><div><h2 style="font-size:1.6rem">${esc(t)}</h2><div class="alt" id="h-ad">Yükleniyor</div></div>
      <div style="text-align:right"><div class="toplam" id="h-fiyat">${YOK}</div><div class="alt" id="h-deg"></div></div></div>
      <div class="dugmeler"><button class="dugme" type="button" id="h-izle" aria-pressed="${izlemede}">${izlemede ? 'İzlemeden çıkar' : 'İzlemeye al'}</button>
        <button class="dugme" type="button" id="h-poz">Portföye ekle</button><button class="dugme" type="button" id="h-alarm">Alarm kur</button><a class="dugme ikincil" href="#hisse">Başka hisse</a></div></div>
    <div id="h-karar"></div>
    <div id="h-temel"></div>
    <div id="h-teknik"></div>
    <div id="h-plan"></div>
    <div id="h-ops"></div>
    <div id="h-ins"></div>
    <div id="h-haber"></div>`;
  $('#h-izle', main).onclick = e => {
    const l = izleme(), var1 = l.includes(t); izlemeKaydet(var1 ? l.filter(x => x !== t) : [...l, t]);
    e.target.textContent = var1 ? 'İzlemeye al' : 'İzlemeden çıkar'; e.target.setAttribute('aria-pressed', String(!var1)); bildir(t + (var1 ? ' izlemeden çıkarıldı' : ' izlemeye alındı'));
  };
  $('#h-poz', main).onclick = () => pozDuzenle(-1, { t, maliyet: durum.q && durum.q.c ? durum.q.c.toFixed(2) : '' });
  $('#h-alarm', main).onclick = () => alarmDuzenle({ t, fiyat: durum.q && durum.q.c, yon: 'ustu' });
  const durum = { t, q: null, h: null, g: null, gs: null, bolge: null, yon: null, gex: null, bilanco: null, orb };
  const hazir = () => halaAktif('hisse') && $('#h-bas') && main.contains($('#h-bas'));

  if (!veriVar()) { $('#h-karar', main).innerHTML = anahtarYokHtml(); $('#h-ad', main).textContent = ''; }
  else {
    let m, q, pr, kz, tk;
    try {
      [m, q, pr, kz, tk] = await Promise.all([api.metrik(t, yenile), api.fiyat(t, yenile), api.profil(t, yenile).catch(() => ({})), api.kazanc(t, yenile).catch(() => []),
        api.takvim(bugunStr(), gunEkle(bugunStr(), 90), t, yenile).catch(() => [])]);
    } catch (e) { if (hazir()) { $('#h-karar', main).innerHTML = veriHatasi(e, t + ' verisi'); $('#h-ad', main).textContent = ''; } return; }
    if (!hazir()) return;
    if (!(q && q.c > 0) && !Object.keys(m).filter(k => k !== '_seri').length) { $('#h-karar', main).innerHTML = `<div class="kutu hata"><b>${esc(t)} bulunamadı.</b> Kodu kontrol et; Finnhub yalnızca ABD hisse ve ETF kodlarını tanır.</div>`; $('#h-ad', main).textContent = ''; return; }
    durum.q = q; durum.bilanco = (tk || []).map(x => x.date).filter(d => d >= bugunStr()).sort()[0] || null;
    $('#h-ad', main).textContent = [pr.name, pr.finnhubIndustry, pr.marketCapitalization ? 'piyasa değeri ' + buyuk(pr.marketCapitalization) : ''].filter(Boolean).join(' · ') || 'Profil bilgisi yok';
    $('#h-fiyat', main).textContent = usd(q.c);
    $('#h-deg', main).innerHTML = sayiMi(q.dp) ? `<span class="${renk(q.dp)}">${usdI(q.d, 2)} (${yuzde(q.dp / 100, 2)})</span> bugün` : '';
    const a = ayarlar(), h = temelHesap(t, m, q, pr, kz, a); durum.h = h;
    kararCiz($('#h-karar', main), durum);
    temelCiz($('#h-temel', main), h, m, kz);
    api.insider(t, yenile).then(l => { if (hazir()) { durum.ins = insiderOzet(l); insiderCiz($('#h-ins', main), durum.ins); kararCiz($('#h-karar', main), durum); } })
      .catch(e => { if (hazir()) $('#h-ins', main).innerHTML = `<div class="kart"><h2>Insider</h2>${veriHatasi(e, 'Insider')}</div>`; });
    api.haber(t, 7, yenile).then(l => { if (hazir()) hisseHaberCiz($('#h-haber', main), l); })
      .catch(e => { if (hazir()) $('#h-haber', main).innerHTML = `<div class="kart"><h2>Haberler</h2>${veriHatasi(e, 'Haberler')}</div>`; });
  }

  // Aracıya bağlı bölümler
  if (!aracVar()) {
    $('#h-teknik', main).innerHTML = `<div class="kart"><h2>Teknik görünüm ve trade planı</h2>${aracYokHtml('Grafik, teknik analiz, trade planı ve opsiyon')}</div>`;
    return;
  }
  $('#h-teknik', main).innerHTML = '<div class="kart"><h2>Teknik görünüm</h2><p class="yukleniyor">Fiyat geçmişi yükleniyor</p></div>';
  try {
    const v = await arac({ islem: 'gecmis', t: t.replace('.', '-') }, 15 * 6e4, yenile);
    if (!hazir()) return;
    if (!v.gun || v.gun.c.length < 60) throw new Error('Yeterli fiyat geçmişi yok (en az 60 gün gerekir).');
    durum.gs = v; durum.g = gostergeler(v.gun); durum.bolge = bolgeler(v.gun, v.hafta, durum.g.atr); durum.yon = yonSkoru(durum.g);
    if (!durum.q) { durum.q = { c: durum.g.fiyat }; $('#h-fiyat', main).textContent = usd(durum.g.fiyat); }
    teknikCiz($('#h-teknik', main), durum);
    kararCiz($('#h-karar', main), durum);
    planCiz($('#h-plan', main), durum);
    opsiyonKabuk($('#h-ops', main), durum);
  } catch (e) { if (hazir()) $('#h-teknik', main).innerHTML = `<div class="kart"><h2>Teknik görünüm</h2>${veriHatasi(e, 'Fiyat geçmişi')}</div>`; }
}

// ------------------------------------------------------------ karar özeti (ekranın odak noktası)
function kararCiz(el, d) {
  const h = d.h; if (!h && !d.yon) { el.innerHTML = ''; return; }
  const sayac = h ? ['gecti', 'dikkat', 'elendi'].map(k => h.akis.filter(x => x.durum === k).length) : null;
  const bk = d.bilanco ? kalanGun(d.bilanco) : null;
  el.innerHTML = `<div class="kart"><h2>Özet</h2><div class="izgara" style="gap:20px">
    ${h ? `<div><div class="etiket">Bileşik puan <small>(kendi yöntemimiz)</small></div><div><span class="toplam">${h.puan.bilesik ?? YOK}</span> <span class="soluk">/ 100, ${puanYorum(h.puan.bilesik)}</span></div>
      <div style="margin-top:8px">${BOYUTLAR.map(b => `<div class="cubuk"><span>${b}</span><span class="yol" role="img" aria-label="${b} ${h.puan.boyut[b] ?? 'veri yok'}"><i style="width:${h.puan.boyut[b] ?? 0}%"></i></span><b>${h.puan.boyut[b] ?? YOK}</b></div>`).join('')}</div></div>` : ''}
    <div><ul class="liste">
      ${h ? `<li class="satir"><span class="sol">Beklenen değer <span class="alt" style="display:block">senaryoların ağırlıklı ortalaması</span></span><span class="sag"><b>${usd(h.sen.beklenen)}</b> <span class="${renk(h.sen.beklenenPot)}">${yuzde(h.sen.beklenenPot, 0)}</span></span></li>
      <li class="satir"><span class="sol">Eleme akışı</span><span class="sag"><span class="cip art">${sayac[0]} geçti</span> <span class="cip uyr">${sayac[1]} dikkat</span> <span class="cip eks">${sayac[2]} elendi</span></span></li>
      <li class="satir"><span class="sol">Yöntemlerin tutarlılığı</span><span class="sag ${h.uyum.sinif}"><b>${h.uyum.seviye}</b></span></li>` : ''}
      ${d.yon ? `<li class="satir"><span class="sol">Teknik yön skoru <span class="alt" style="display:block">−100 ile +100</span></span><span class="sag"><b class="${renk(d.yon.skor)}">${d.yon.skor > 0 ? '+' : ''}${d.yon.skor}</b> <span class="alt">${{ yukari: 'yukarı', asagi: 'aşağı', yatay: 'yatay' }[d.yon.yon]}</span></span></li>` : ''}
      ${bk !== null ? `<li class="satir"><span class="sol">Bilanço</span><span class="sag"><span class="cip ${bk <= 7 ? 'uyr' : ''}">${trTarih(d.bilanco)}, ${bk === 0 ? 'bugün' : bk + ' gün'}</span></span></li>` : ''}
      ${d.ins ? `<li class="satir"><span class="sol">Insider, 90 gün</span><span class="sag"><span class="alt">${d.ins.al} alım ${usd(d.ins.alTutar, 0)} · ${d.ins.sat} satış ${usd(d.ins.satTutar, 0)}</span></span></li>` : ''}
    </ul>${h && h.kontrol.length ? `<div class="kutu uyari"><b>Veri tutarsız olabilir:</b> ${esc(h.kontrol.join('; '))}. Rakamları şirketin kendi raporuyla doğrula.</div>` : ''}</div>
  </div></div>`;
}

// ------------------------------------------------------------ temel: puan, değerleme, eleme, bayraklar
function temelCiz(el, h, m, kz) {
  const a = ayarlar(), bayrakDepo = depo.al('bayrak', {}), elle = bayrakDepo[h.t] || {};
  el.innerHTML = `
    <details class="kart"><summary><h2>Temel puan</h2><span class="alt">${METRIKLER.length} ölçüt, dört boyut. Kötü değer 0, iyi değer 100 puan.</span></summary><div class="ic"><div class="tablo-kap"><table>
      <thead><tr><th>Ölçüt</th><th class="say">Değer</th><th class="say">Kötü / iyi</th><th class="say">Puan</th></tr></thead>
      <tbody>${BOYUTLAR.map(b => `<tr><th colspan="4" style="padding-top:14px">${b} <span class="soluk">${h.puan.boyut[b] ?? YOK}</span></th></tr>` + h.puan.satirlar.filter(s => s.boyut === b).map(s => `<tr><td>${esc(s.ad)}${s.ad === 'F/K' && h.tr.fkDuzeltildi ? ' <small>(düzeltilmiş)</small>' : ''}</td><td class="say">${metrikBicim(s.v, s.birim)}</td><td class="say soluk">${metrikBicim(s.kotu, s.birim)} / ${metrikBicim(s.iyi, s.birim)}</td><td class="say"><b>${s.p ?? YOK}</b></td></tr>`).join('')).join('')}</tbody></table></div>
      ${h.tr.fkDuzeltildi ? '<p class="alt">Net kâr faaliyet kârının belirgin üstünde (faaliyet dışı kazanç). F/K, faaliyet kârına dayalı düzeltilmiş F/K ile puanlandı.</p>' : ''}
      ${kz.length ? `<h3 style="margin-top:12px">Son bilançolar</h3><div class="tablo-kap"><table><thead><tr><th>Dönem</th><th class="say">Gerçek EPS</th><th class="say">Beklenti</th><th class="say">Sürpriz</th></tr></thead><tbody>${kz.slice(0, 4).map(r => `<tr><td>${trTarih(r.period)}</td><td class="say">${sayi(r.actual, 2)}</td><td class="say">${sayi(r.estimate, 2)}</td><td class="say ${renk(r.surprisePercent)}">${sayiMi(r.surprisePercent) ? yuzde(r.surprisePercent / 100, 1) : YOK}</td></tr>`).join('')}</tbody></table></div>` : ''}</div></details>

    <details class="kart"><summary><h2>Değerleme</h2><span class="alt">Senaryolu hedef ${usd(h.sen.satirlar[1].hedef)} · nakit akışı değeri ${usd(h.dcf && h.dcf.hisseBasi)} · fiyatlanan büyüme ${sayiMi(h.rd.g) ? yuzde(h.rd.g) : YOK}</span></summary><div class="ic">
      <div class="tablo-kap"><table><thead><tr><th>Senaryo</th><th class="say">Büyüme</th><th class="say">EPS</th><th class="say">F/K</th><th class="say">Hedef</th><th class="say">Potansiyel</th></tr></thead>
        <tbody>${h.sen.satirlar.map(s => `<tr><td>${s.ad}</td><td class="say">${yuzde(s.b)}</td><td class="say">${sayi(s.eps, 2)}</td><td class="say">${sayi(s.fk)}</td><td class="say">${usd(s.hedef)}</td><td class="say ${renk(s.pot)}">${yuzde(s.pot, 0)}</td></tr>`).join('')}
        <tr class="toplam-satir"><td colspan="4">Beklenen değer (ağırlıklar ${a.senAgirlik.kot}/${a.senAgirlik.baz}/${a.senAgirlik.iyi})</td><td class="say">${usd(h.sen.beklenen)}</td><td class="say ${renk(h.sen.beklenenPot)}">${yuzde(h.sen.beklenenPot, 0)}</td></tr></tbody></table></div>
      <p class="alt">Hedef = EPS x (1 + büyüme) x F/K. Baz büyüme: ${esc(h.sen.gKaynak)}, ham ${sayiMi(h.sen.gHam) ? yuzde(h.sen.gHam) : YOK}, üst sınır %${a.ustSinir}. F/K kaynağı: ${a.fkKaynak === 'ileri' ? 'ileri F/K' : 'son 12 ay'}.</p>
      <ul class="liste" style="margin-top:8px">
        <li class="satir"><span class="sol">Nakit akışına dayalı değer <span class="alt" style="display:block">FCF ${yuzde(h.dcf && h.dcf.g)} büyür, ${a.yil} yıl, iskonto %${a.iskonto}, kalıcı %${a.kalici}</span></span><span class="sag"><b>${usd(h.dcf && h.dcf.hisseBasi)}</b></span></li>
        <li class="satir"><span class="sol">Reverse DCF <span class="alt" style="display:block">bugünkü değeri haklı çıkarmak için FCF yılda ne kadar büyümeli</span></span><span class="sag"><b>${sayiMi(h.rd.g) ? yuzde(h.rd.g) : esc(h.rd.hata)}</b></span></li>
        <li class="satir"><span class="sol">Tutarlılık <span class="alt" style="display:block">${esc(h.uyum.aciklama)}</span></span><span class="sag ${h.uyum.sinif}"><b>${h.uyum.seviye}</b></span></li></ul></div></details>

    <details class="kart"><summary><h2>Eleme akışı</h2><span class="alt">8 adım ve 14 kırmızı bayrak. Eşikler başlangıç noktasıdır, kural değil.</span></summary><div class="ic">
      <ol class="liste">${h.akis.map((x, i) => { const [ad, sinif] = DURUM[x.durum]; return `<li class="satir" style="align-items:flex-start"><span class="sol"><b>${i + 1}. ${esc(x.ad)}</b> <span class="alt">${esc(x.deger)}</span>${x.not ? `<span class="alt" style="display:block">${esc(x.not)}</span>` : ''}</span><span class="sag"><span class="cip ${sinif}">${ad}</span></span></li>`; }).join('')}</ol>
      <h3 style="margin-top:14px">Kırmızı bayraklar</h3>
      <p class="alt">Otomatik hesaplananlar işaretli gelir; diğerlerini 10-K okuyarak sen işaretle. Seçimin bu cihazda saklanır.</p>
      <div id="bayraklar">${BAYRAKLAR.map((b, i) => { const oto = h.bayrak[i]; const isaret = oto === true || (oto == null && elle[i]); return `<label class="kutucuk" for="b-${i}"><input type="checkbox" id="b-${i}" data-b="${i}"${isaret ? ' checked' : ''}${oto != null ? ' disabled' : ''}>${esc(b)} ${oto != null ? '<small>(otomatik)</small>' : ''}</label>`; }).join('')}</div>
      <p id="bayrak-say" class="alt" style="margin-top:6px"></p></div></details>`;
  const say = () => { const n = $$('#bayraklar input:checked', el).length; $('#bayrak-say', el).textContent = n + ' bayrak işaretli. ' + (n >= 3 ? 'Üç ve üstü, raporu dikkatle okumak için yeterli neden.' : ''); };
  $$('#bayraklar input:not([disabled])', el).forEach(c => { c.onchange = () => { const bd = depo.al('bayrak', {}); bd[h.t] = { ...(bd[h.t] || {}), [c.dataset.b]: c.checked }; depo.koy('bayrak', bd); say(); }; });
  say();
}

// ------------------------------------------------------------ teknik ve grafik
function grafikSvg(gun, plan, bolge) {
  const n = Math.min(180, gun.c.length), c = gun.c.slice(-n), s50 = sma(gun.c, 50).slice(-n), s200 = sma(gun.c, 200).slice(-n);
  const seviyeler = (bolge || []).map(b => b.fiyat);
  const deg = [...c, ...s50.filter(sayiMi), ...s200.filter(sayiMi)]; if (plan) deg.push(plan.stop, plan.hedef);
  let lo = Math.min(...deg.filter(sayiMi)), hi = Math.max(...deg.filter(sayiMi)); const pay = (hi - lo) * 0.06; lo -= pay; hi += pay;
  const W = 640, H = 240, sol = 6, sag = 52, x = i => sol + i * (W - sol - sag) / (n - 1), y = v => 8 + (hi - v) * (H - 24) / (hi - lo);
  const yol = a => a.map((v, i) => sayiMi(v) ? (i && sayiMi(a[i - 1]) ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(1) : '').join('');
  // Etiketler üst üste binmesin: plan çizgileri önce yerleşir, 12px'ten yakın seviye etiketi yazılmaz (çizgisi kalır).
  const dolu = [];
  const cizgi = (v, sinif, etiket) => {
    if (!(v >= lo && v <= hi)) return '';
    const yy = y(v), yer = !dolu.some(d => Math.abs(d - yy) < 12); if (yer) dolu.push(yy);
    return `<line class="${sinif}" x1="${sol}" x2="${W - sag}" y1="${yy.toFixed(1)}" y2="${yy.toFixed(1)}"/>${yer ? `<text x="${W - sag + 4}" y="${(yy + 4).toFixed(1)}">${etiket}</text>` : ''}`;
  };
  const yakin = seviyeler.filter(v => v > lo && v < hi).sort((a, b) => Math.abs(a - c.at(-1)) - Math.abs(b - c.at(-1))).slice(0, 4);
  const ozet = `Son ${n} günlük kapanış ${sayi(c[0], 2)} dolardan ${sayi(c.at(-1), 2)} dolara. ` + (plan ? `Stop ${sayi(plan.stop, 2)}, hedef ${sayi(plan.hedef, 2)}.` : '');
  return `<svg class="grafik" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(ozet)}">
    ${plan ? cizgi(plan.stop, 'stop', 'stop') + cizgi(plan.hedef, 'hedef', 'hedef') : ''}
    ${yakin.map(v => cizgi(v, 'seviye', sayi(v, 2))).join('')}
    <path class="sma200" d="${yol(s200)}"/><path class="sma50" d="${yol(s50)}"/><path class="fiyat" d="${yol(c)}"/>
    <text x="${sol}" y="${H - 4}">${n} gün önce</text><text x="${W - sag - 30}" y="${H - 4}">bugün</text></svg>
    <div class="lejant"><span><i style="border-color:var(--murekkep)"></i>Kapanış</span><span><i style="border-color:var(--vurgu)"></i>SMA50</span><span><i style="border-color:var(--uyr);border-top-style:dashed"></i>SMA200</span><span><i style="border-color:var(--cizgi-koyu);border-top-style:dotted"></i>Yakın seviyeler</span>${plan ? '<span><i style="border-color:var(--eks)"></i>Stop</span><span><i style="border-color:var(--art)"></i>Hedef</span>' : ''}</div>`;
}

function teknikCiz(el, d) {
  const g = d.g, y = d.yon, f = g.fiyat;
  const destek = d.bolge.filter(b => b.fiyat < f).sort((a, b) => b.fiyat - a.fiyat).slice(0, 3), direnc = d.bolge.filter(b => b.fiyat > f).sort((a, b) => a.fiyat - b.fiyat).slice(0, 3);
  const sv = b => `<li class="satir"><span class="sol">${esc(b.ad)}</span><span class="sag"><b>${usd(b.fiyat)}</b> <span class="alt">${yuzde(b.fiyat / f - 1)} · güç ${b.guc}</span></span></li>`;
  el.innerHTML = `<div class="kart"><h2>Teknik görünüm <small>günlük mumlar</small></h2>
    <div id="grafik-kap">${grafikSvg(d.gs.gun, null, d.bolge)}</div>
    <div class="izgara" style="margin-top:12px">
      <div><h3>Yön skoru: <span class="${renk(y.skor)}">${y.skor > 0 ? '+' : ''}${y.skor}</span></h3><ul class="liste" style="margin-top:6px">${y.nedenler.map(n => `<li class="satir alt" style="min-height:40px">${esc(n)}</li>`).join('')}</ul></div>
      <div><h3>Göstergeler</h3><div class="tablo-kap"><table><tbody>
        <tr><td>SMA20 / 50 / 200</td><td class="say">${sayi(g.sma20, 2)} / ${sayi(g.sma50, 2)} / ${sayi(g.sma200, 2)}</td></tr>
        <tr><td>RSI 14</td><td class="say">${sayi(g.rsi, 0)}</td></tr><tr><td>ATR 14</td><td class="say">${usd(g.atr)} (%${sayi(g.atr / f * 100, 1)})</td></tr>
        <tr><td>Oynaklık (HV20, yıllık)</td><td class="say">%${sayi(g.hv20 * 100, 0)}</td></tr><tr><td>52 hafta aralığı</td><td class="say">${usd(g.lo52)} - ${usd(g.hi52)}</td></tr>
        <tr><td>20 günlük getiri</td><td class="say ${renk(g.getiri20)}">${yuzde(g.getiri20)}</td></tr></tbody></table></div></div>
      <div><h3>Direnç</h3><ul class="liste">${direnc.length ? direnc.map(sv).join('') : '<li class="satir alt">Yakında direnç yok (zirve bölgesi).</li>'}</ul>
        <h3 style="margin-top:10px">Destek</h3><ul class="liste">${destek.length ? destek.map(sv).join('') : '<li class="satir alt">Yakında destek yok.</li>'}</ul></div>
    </div></div>`;
}

// ------------------------------------------------------------ trade planı
function planCiz(el, d) {
  const r = ayarlar().risk, uzunVars = d.yon.yon !== 'asagi' || !r.aciga, orb = d.orb;
  const tp = teknikPlan(d.g, d.bolge, uzunVars);
  const f = d.q && d.q.c > 0 ? d.q.c : d.g.fiyat;
  const baslangic = orb ? orbPlan(orb, uzunVars) : { giris: Math.round(f * 100) / 100, stop: tp.stop };
  const risk0 = Math.abs(baslangic.giris - baslangic.stop);
  const hedef0 = uzunVars ? baslangic.giris + r.hedefR * risk0 : baslangic.giris - r.hedefR * risk0;
  el.innerHTML = `<div class="kart"><h2>Trade planı <small>trader-exit, trader-budget, trader-risk kuralları</small></h2>
    <p class="alt">Stop ve hedef girişten önce yazılır. Stop, kurulumun bozulduğu yerdir. Varsayılan hedef ${sayi(r.hedefR, 1)}R. Değerleri değiştir, hesap hemen güncellenir.</p>
    <form id="plan-f" novalidate>
      <div class="uc">
        <div><label for="p-kur">Kurulum</label><select id="p-kur" name="kur"><option value="gunluk"${orb ? '' : ' selected'}>Günlük teknik (salınım)</option><option value="orb"${orb ? ' selected' : ''}>Açılış kırılımı (gün içi)</option></select></div>
        <div><label for="p-yon">Yön</label><select id="p-yon" name="yon"><option value="uzun"${uzunVars ? ' selected' : ''}>Uzun (alış)</option><option value="aciga"${uzunVars ? '' : ' selected'}${r.aciga ? '' : ' disabled'}>Açığa satış${r.aciga ? '' : ' (ayarlarda kapalı)'}</option></select></div>
        <div><label for="p-g">Giriş ($)</label><input id="p-g" name="giris" inputmode="decimal" value="${baslangic.giris.toFixed(2)}"></div>
        <div><label for="p-s">Stop ($)</label><input id="p-s" name="stop" inputmode="decimal" value="${baslangic.stop.toFixed(2)}"></div>
        <div><label for="p-h">Hedef ($)</label><input id="p-h" name="hedef" inputmode="decimal" value="${hedef0.toFixed(2)}"></div>
        <div><label for="p-gun">Süre (işlem günü)</label><input id="p-gun" name="gun" inputmode="numeric" value="${orb ? 1 : 20}"></div>
      </div>
      <div id="orb-alan" ${orb ? '' : 'hidden'}><div class="iki"><div><label for="p-ou">OR üstü ($)</label><input id="p-ou" name="orUst" inputmode="decimal" value="${orb ? orb.ust.toFixed(2) : ''}"></div><div><label for="p-oa">OR altı ($)</label><input id="p-oa" name="orAlt" inputmode="decimal" value="${orb ? orb.alt.toFixed(2) : ''}"></div></div>
        <div class="dugmeler"><button class="dugme kucuk" type="button" id="orb-uygula">OR'a göre giriş, stop (orta nokta) ve ${sayi(r.hedefR, 1)}R hedef yaz</button></div></div>
      <p class="alt" id="stop-neden" style="margin-top:8px">Teknik stop önerisi: ${usd(tp.stop)} (${esc(tp.stopNeden)}). ${tp.notlar.map(esc).join(' ')}</p>
      <div class="dugmeler" style="margin-top:4px"><span class="alt">Teknik hedefler:</span>${tp.hedefler.map((h, i) => `<button class="dugme kucuk ikincil" type="button" data-hedef="${h.fiyat.toFixed(2)}" aria-label="Hedefi ${esc(h.ad)} yap">${usd(h.fiyat)}${i === tp.hedefler.length - 1 ? ' (1σ)' : ''}</button>`).join('')}<button class="dugme kucuk ikincil" type="button" id="tek-stop">Teknik stopu kullan</button></div>
    </form>
    <div id="plan-sonuc" aria-live="polite"></div></div>`;
  const form = $('#plan-f', el), sonuc = $('#plan-sonuc', el);
  const oku = () => ({ t: d.t, giris: sayiAl(form, 'giris'), stop: sayiAl(form, 'stop'), hedef: sayiAl(form, 'hedef'), gun: Math.max(1, Math.min(120, Math.round(sayiAl(form, 'gun') || 20))), gunici: form.elements.kur.value === 'orb' });
  const hesapla = () => planSonuc(sonuc, d, oku());
  form.oninput = hesapla;
  form.elements.kur.onchange = () => { $('#orb-alan', el).hidden = form.elements.kur.value !== 'orb'; form.elements.gun.value = form.elements.kur.value === 'orb' ? 1 : 20; hesapla(); };
  form.elements.yon.onchange = () => {
    const uzun = form.elements.yon.value === 'uzun', tp2 = teknikPlan(d.g, d.bolge, uzun), g0 = sayiAl(form, 'giris') || f;
    form.elements.stop.value = tp2.stop.toFixed(2); const rk = Math.abs(g0 - tp2.stop); form.elements.hedef.value = (uzun ? g0 + r.hedefR * rk : g0 - r.hedefR * rk).toFixed(2);
    $('#stop-neden', el).textContent = 'Teknik stop önerisi: ' + usd(tp2.stop) + ' (' + tp2.stopNeden + ').'; hesapla();
  };
  $('#orb-uygula', el).onclick = () => {
    const ust = sayiAl(form, 'orUst'), alt = sayiAl(form, 'orAlt'); if (!(ust > alt && alt > 0)) { bildir('OR üstü OR altından büyük olmalı'); return; }
    const p = orbPlan({ ust, alt }, form.elements.yon.value === 'uzun', r); const rk = Math.abs(p.giris - p.stop);
    form.elements.giris.value = p.giris.toFixed(2); form.elements.stop.value = p.stop.toFixed(2); form.elements.hedef.value = (p.stop < p.giris ? p.giris + r.hedefR * rk : p.giris - r.hedefR * rk).toFixed(2); hesapla();
  };
  $$('[data-hedef]', el).forEach(b => { b.onclick = () => { form.elements.hedef.value = b.dataset.hedef; hesapla(); }; });
  $('#tek-stop', el).onclick = () => { form.elements.stop.value = teknikPlan(d.g, d.bolge, form.elements.yon.value === 'uzun').stop.toFixed(2); hesapla(); };
  hesapla();
}
/** trader-exit: ORB stopu açılış aralığının orta noktası, girişten uzağa yuvarlanır; giriş OR ucu. */
function orbPlan(orb, uzun) {
  const orta = (orb.ust + orb.alt) / 2;
  return uzun ? { giris: orb.ust, stop: Math.floor(orta * 100 + 1e-6) / 100 } : { giris: orb.alt, stop: Math.ceil(orta * 100 - 1e-6) / 100 };
}

function planSonuc(el, d, p) {
  const r = ayarlar().risk, k = planKontrol(p);
  if (k.hata.length || !(p.giris > 0)) { el.innerHTML = `<div class="kutu hata"><b>Plan geçersiz.</b><ul>${k.hata.map(h => `<li>${esc(h)}</li>`).join('')}</ul></div>`; grafikGuncelle(d, null); return; }
  const acikIslemler = islemler().filter(x => x.durum !== 'kapali');
  const nakit = r.butce * (1 - r.nakitTampon / 100) - acikIslemler.reduce((t, x) => t + x.giris * x.adet, 0);
  const b = boyutla(p, r, nakit), gd = gunDurumu(islemler(), r), rk = riskKontrol(p, b.adet, r, gd);
  const mc = monteCarlo(d.gs.gun, p, p.gun), gx = d.gex ? gexUyarilar(d.gex, k.uzun, p.giris, p.hedef, p.stop) : [];
  const bilancoIcinde = d.bilanco && kalanGun(d.bilanco) <= Math.ceil(p.gun * 1.45);
  grafikGuncelle(d, p);
  const yuzdeH = v => '%' + sayi(v * 100, 1);
  el.innerHTML = `
    <div class="izgara" style="margin-top:14px">
      <div><h3>Plan</h3><ul class="liste">
        <li class="satir"><span class="sol">Risk / hisse</span><span class="sag"><b>${usd(k.risk)}</b> <span class="alt">girişin %${sayi(k.risk / p.giris * 100, 2)}'i</span></span></li>
        <li class="satir"><span class="sol">Ödül / risk</span><span class="sag"><b class="${k.rr >= r.minRR ? '' : 'eks'}">${sayiMi(k.rr) ? sayi(k.rr, 2) + 'R' : YOK}</b></span></li>
        <li class="satir"><span class="sol">Adet <span class="alt" style="display:block">belirleyen: ${esc(b.belirleyen || YOK)}</span></span><span class="sag"><span class="toplam" style="font-size:1.6rem">${b.adet}</span></span></li>
        <li class="satir"><span class="sol">Tutar</span><span class="sag"><b>${usd(b.tutar, 0)}</b></span></li>
        <li class="satir"><span class="sol">Stopta en fazla kayıp</span><span class="sag"><b>${usd(b.maxKayip)}</b> <span class="alt">sınır ${usd(r.maxKayip, 0)}</span></span></li></ul>
        <details style="margin-top:6px"><summary class="alt">Adet nasıl hesaplandı</summary><div class="tablo-kap"><table><tbody>${b.sinirlar.map(s => `<tr${s.ad === b.belirleyen ? ' style="font-weight:700"' : ''}><td>${esc(s.ad)}</td><td class="alt">${esc(s.hesap)}</td><td class="say">${s.adet}</td></tr>`).join('')}</tbody></table></div><p class="alt">Adet dört sınırın en küçüğüdür, tam hisse. Stop uzaklaştıkça adet azalır.</p></details></div>
      <div><h3>Risk kontrolü</h3>
        ${rk.gecti ? `<div class="kutu basari"><b>Kurallardan geçti.</b> Bu bir kural kontrolüdür, öneri değildir.</div>` : `<div class="kutu hata"><b>Engellendi.</b><ul>${rk.engel.map(x => `<li>${esc(x)}</li>`).join('')}</ul><p style="margin:6px 0 0">Çözüm: daha az hisse, daha yakın bir stop, giriş penceresini beklemek ya da bu işlemi geçmek. Kuralı gevşetmek çözüm değildir.</p></div>`}
        ${rk.uyari.length ? `<div class="kutu uyari"><ul>${rk.uyari.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}
        <p class="alt">Bugün: ${gd.gunIslem}/${r.gunlukIslem} işlem, stoplarda ${usd(gd.gunRisk, 0)}/${usd(r.gunlukKayip, 0)} risk, gerçekleşen ${usdI(gd.gercek)}.</p>
        ${bilancoIcinde ? `<div class="kutu uyari">Bilanço (${trTarih(d.bilanco)}) bu planın süresi içinde. Bilançoda fiyat stopun ötesine boşluk yapabilir.</div>` : ''}
        ${gx.length ? `<div class="kutu uyari"><b>Opsiyon pozisyonlanması (GEX):</b><ul>${gx.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}</div>
      <div><h3>Olasılık <small class="soluk">trader-timemachine</small></h3>
        ${mc ? `<p class="alt">${p.gun} işlem günü içinde, ${nf(0).format(mc.n)} simülasyon (son 2 yılın günlük hareketlerinden yeniden örnekleme):</p>
          <div class="olasilik" role="img" aria-label="Önce hedef ${yuzdeH(mc.hedef)}, önce stop ${yuzdeH(mc.stop)}, hiçbiri ${yuzdeH(mc.hic)}"><span class="h" style="width:${mc.hedef * 100}%">${mc.hedef > 0.08 ? yuzdeH(mc.hedef) : ''}</span><span class="s" style="width:${mc.stop * 100}%">${mc.stop > 0.08 ? yuzdeH(mc.stop) : ''}</span><span class="n" style="width:${mc.hic * 100}%">${mc.hic > 0.08 ? yuzdeH(mc.hic) : ''}</span></div>
          <div class="lejant"><span><i style="border-color:#1B6E40"></i>Önce hedef ${yuzdeH(mc.hedef)}</span><span><i style="border-color:#B02A21"></i>Önce stop ${yuzdeH(mc.stop)}</span><span><i style="border-color:#6B737A"></i>Hiçbiri ${yuzdeH(mc.hic)}</span></div>
          <p class="alt" style="margin-top:8px">Hissenin kendi geçmişinde aynı yüzde stop ve hedefle ${mc.gecmis.n} başlangıç: hedef önce ${mc.gecmis.hedef}, stop önce ${mc.gecmis.stop}, aynı gün ikisi ${mc.gecmis.belirsiz}, hiçbiri ${mc.gecmis.hic}.</p>
          <p class="alt">Bir simülasyondur, tahmin değil. ${p.gunici ? 'Gün içi kurulumda günlük mumlar kaba bir yaklaşımdır.' : ''}</p>` : '<p class="alt">Hedef girilmeden hesaplanmaz.</p>'}</div>
    </div>
    <div class="dugmeler"><button class="dugme birincil" type="button" id="p-kaydet"${rk.gecti ? '' : ' aria-describedby="p-kaydet-n"'}>Günlüğe kaydet</button><button class="dugme" type="button" id="p-alarm">Stop ve hedef alarmı kur</button></div>
    ${rk.gecti ? '' : '<p class="alt" id="p-kaydet-n">Plan kurallardan geçmedi. Yine de gerçekleşmiş bir işlemi kaydetmek istersen kaydedebilirsin.</p>'}
    <p class="alt" style="margin-top:8px">Stop bir emir planıdır, garanti değildir: hızlı piyasada ya da açılış boşluğunda fiyat stopun ötesinde gerçekleşebilir. Stopu girişten asla uzaklaştırma. Uygulama emir göndermez.</p>`;
  $('#p-kaydet', el).onclick = () => islemDuzenle(null, { t: p.t, giris: p.giris, stop: p.stop, hedef: p.hedef, adet: b.adet || '', kurulum: p.gunici ? KURULUMLAR[0] : KURULUMLAR[1], gunici: p.gunici });
  $('#p-alarm', el).onclick = () => {
    const uzun = p.stop < p.giris, id = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    const yeni = [{ id: id(), t: p.t, yon: uzun ? 'alti' : 'ustu', fiyat: p.stop, not: 'stop', kuruldu: Date.now() }];
    if (sayiMi(p.hedef)) yeni.push({ id: id(), t: p.t, yon: uzun ? 'ustu' : 'alti', fiyat: p.hedef, not: 'hedef', kuruldu: Date.now() });
    alarmKaydet([...alarmlar(), ...yeni]); bildir(p.t + ' için stop' + (yeni.length > 1 ? ' ve hedef' : '') + ' alarmı kuruldu');
  };
}
function grafikGuncelle(d, p) { const k = $('#grafik-kap'); if (k && d.gs) k.innerHTML = grafikSvg(d.gs.gun, p && sayiMi(p.stop) && sayiMi(p.hedef) ? p : null, d.bolge); }

// ------------------------------------------------------------ opsiyon ve GEX
function opsiyonKabuk(el, d) {
  el.innerHTML = `<details class="kart" id="ops-d"><summary><h2>Opsiyon ve GEX</h2><span class="alt">Vade seçimi, yapılar, likidite, piyasa yapıcı pozisyonlanması. Açınca yüklenir.</span></summary><div class="ic" id="ops-ic"><p class="yukleniyor">Yükleniyor</p></div></details>`;
  const det = $('#ops-d', el);
  det.addEventListener('toggle', () => { if (det.open && !det.dataset.yuklendi) { det.dataset.yuklendi = '1'; opsiyonYukle($('#ops-ic', el), d); } });
}
async function opsiyonYukle(el, d, vade) {
  const t = d.t.replace('.', '-');
  try {
    let oz = await arac(vade ? { islem: 'opsiyon', t, vade } : { islem: 'opsiyon', t }, 5 * 6e4);
    let notlar = [];
    if (!vade && oz.vadeler && oz.vadeler.length) { const [sec, u] = vadeSec(oz.vadeler, d.bilanco); notlar = u; if (sec !== oz.vade) oz = await arac({ islem: 'opsiyon', t, vade: sec }, 5 * 6e4); }
    if (!el.isConnected) return;
    const plan = $('#plan-f'), uzun = plan ? plan.elements.yon.value === 'uzun' : d.yon.yon !== 'asagi';
    const hedef = plan ? sayiAl(plan, 'hedef') : null, stop = plan ? sayiAl(plan, 'stop') : null;
    const dest = d.bolge.filter(b => b.fiyat < d.g.fiyat).sort((a, b) => b.fiyat - a.fiyat)[0], dir = d.bolge.filter(b => b.fiyat > d.g.fiyat).sort((a, b) => a.fiyat - b.fiyat)[0];
    const yon = d.yon.yon === 'yatay' ? 'yatay' : uzun ? 'yukari' : 'asagi';
    const o = opsiyonHesapla(oz, { S: d.g.fiyat, hv20: d.g.hv20, yon, hedef: hedef || d.g.fiyat * (uzun ? 1.05 : 0.95), stop: stop || d.g.fiyat * (uzun ? 0.95 : 1.05), alt: dest ? dest.fiyat : d.g.fiyat * 0.93, ust: dir ? dir.fiyat : d.g.fiyat * 1.07 });
    const gunKalan = Math.round(o.T * 365);
    el.innerHTML = `<div class="satir-arasi"><div><label for="o-vade">Vade</label><select id="o-vade">${(oz.vadeler || []).map(v => `<option value="${v}"${v === oz.vade ? ' selected' : ''}>${new Date(v * 1000).toLocaleDateString('tr-TR', { timeZone: 'UTC' })} (${Math.round((v - Date.now() / 1000) / 86400)} gün)</option>`).join('')}</select></div>
      <div class="alt" style="text-align:right">${gunKalan} gün · ATM IV %${sayi(o.sigma * 100, 0)} · HV20 %${sayi(d.g.hv20 * 100, 0)}<br>Opsiyonlar <b>${o.ivd}</b>${sayiMi(o.ivHv) ? ' (IV/HV ' + sayi(o.ivHv, 2) + ')' : ''}${o.straddle ? ' · beklenen hareket ±' + usd(o.straddle) + ' (%' + sayi(o.straddle / o.S * 100, 1) + ')' : ''}</div></div>
      ${notlar.map(n => `<div class="kutu uyari">${esc(n)}</div>`).join('')}
      ${o.canliYok ? '<div class="kutu uyari">Canlı alış/satış fiyatı yok (piyasa kapalı olabilir). Hesaplar son işlem fiyatıyla yapıldı.</div>' : ''}
      <p class="alt" style="margin-top:8px">Yön: ${yon === 'yatay' ? 'yatay (teknik skor zayıf)' : yon === 'yukari' ? 'yukarı' : 'aşağı'}, trade planındaki hedef ve stopa göre. Kurallar: vade 21-45 gün ve bilançoyu kapsamaz; açık pozisyon 500 üstü, makas %10 altı; kredi yapılarında kısa bacak deltası 0,20-0,30; spread genişliği fiyatın en fazla %4'ü; kâr alma %50.</p>
      ${o.yapilar.length ? o.yapilar.map(y => `<div class="kutu" style="background:var(--yuzey)"><div class="satir-arasi"><b>${esc(y.ad)}</b><span class="cip ${y.uyarilar.length ? 'uyr' : 'art'}">${y.uyarilar.length ? y.uyarilar.length + ' uyarı' : 'kurallara uygun'}</span></div>
        <p class="alt" style="margin:4px 0">${y.bacaklar.map(b => (b.islem === 'al' ? 'Al ' : 'Sat ') + b.k + ' ' + b.tip + ' @ ' + usd(b.orta) + (sayiMi(b.delta) ? ' (Δ ' + sayi(b.delta, 2) + ')' : '')).join(' · ')}</p>
        <div class="tablo-kap"><table><tbody><tr><td>${y.kredi ? 'Alınan kredi' : 'Ödenen'}</td><td class="say">${usd(Math.abs(y.net), 0)}</td><td>Kâr olasılığı (vadede)</td><td class="say">%${sayi(y.pop * 100, 0)}</td></tr>
          <tr><td>En fazla kâr</td><td class="say">${y.maksKar === null ? 'sınırsız' : usd(y.maksKar, 0)}</td><td>En fazla zarar</td><td class="say eks">${usd(y.maksZarar, 0)}</td></tr>
          <tr><td>Başabaş</td><td class="say">${y.bb.map(v => usd(v)).join(', ') || YOK}</td><td>Hedefte vadede</td><td class="say ${renk(y.hedefKz)}">${usdI(y.hedefKz)}</td></tr>
          <tr><td>Kâr al</td><td class="say" colspan="3" style="text-align:left">${y.kredi ? 'kalan prim ' + usd(y.karAl, 0) + ' olunca kapat (kredinin %50\'si)' : 'pozisyon değeri ' + usd(y.karAl, 0) + ' olunca kapat (%50 kâr)'}</td></tr></tbody></table></div>
        ${y.uyarilar.length ? `<ul class="alt">${y.uyarilar.map(u => `<li>${esc(u)}</li>`).join('')}</ul>` : ''}</div>`).join('') : '<p class="alt">Bu vade ve yön için uygun yapı bulunamadı.</p>'}
      <p class="alt">Yapılar opsiyonların ucuz/pahalı durumuna göre sıralandı: pahalıysa kredi yapıları, ucuzsa borçlu yapılar öne çıkar. Bacak sayısı arttıkça komisyon ve makas maliyeti artar.</p>
      <h3 style="margin-top:14px">GEX: piyasa yapıcı pozisyonlanması</h3><div id="gex"><p class="yukleniyor">Yükleniyor</p></div>`;
    $('#o-vade', el).onchange = e => { el.innerHTML = '<p class="yukleniyor">Yükleniyor</p>'; opsiyonYukle(el, d, Number(e.target.value)); };
    gexYukle($('#gex', el), d);
  } catch (e) { if (el.isConnected) el.innerHTML = veriHatasi(e, 'Opsiyon zinciri'); }
}
async function gexYukle(el, d) {
  try {
    const v = await arac({ islem: 'gex', t: d.t.replace('.', '-') }, 15 * 6e4);
    const x = gexHesapla(v); d.gex = x;
    if (!el.isConnected) return;
    if (x.veriYok) { el.innerHTML = '<p class="alt">0-45 gün vadelerde yeterli açık pozisyon yok.</p>'; return; }
    el.innerHTML = `<ul class="liste">
      <li class="satir"><span class="sol">Toplam GEX <span class="alt" style="display:block">%1 harekette piyasa yapıcının hedge tutarı</span></span><span class="sag"><b class="${renk(x.gex)}">${milyonUsd(x.gex)}</b> <span class="cip">${x.rejim} gamma</span></span></li>
      <li class="satir"><span class="sol">Sıfır gamma seviyesi</span><span class="sag"><b>${usd(x.flip)}</b></span></li>
      <li class="satir"><span class="sol">Call duvarı / put duvarı</span><span class="sag"><b>${usd(x.callDuvar)}</b> / <b>${usd(x.putDuvar)}</b></span></li>
      <li class="satir"><span class="sol">VEX <span class="alt" style="display:block">IV %1 değişince hedge tutarı</span></span><span class="sag"><b>${milyonUsd(x.vex)}</b></span></li></ul>
      <p class="alt" style="margin-top:8px">${x.rejim === 'artı' ? 'Artı gamma: piyasa yapıcı düşüşte alır, yükselişte satar. Fiyat duvarlar arasında sakin kalmaya eğilimli; kredi yapıları bu ortama daha uygun.' : 'Eksi gamma: piyasa yapıcı düşüşte satar, yükselişte alır. Hareketler hızlanabilir; uzun opsiyon ve borçlu spreadler bu ortama daha uygun, kredi yapılarında dikkat.'}
      ${x.vex > 0 ? 'VEX artı: IV düşerse (bilanço sonrası gibi) destekleyici alım beklenir.' : 'VEX eksi: IV düşerse satış baskısı beklenir.'}</p>
      ${x.veriZayif ? '<div class="kutu uyari">Açık pozisyon az, GEX güvenilir değil.</div>' : ''}
      <p class="alt">Varsayım: piyasa yapıcı call'larda alıcı, put'larda satıcı. ${x.vadeSay} vade, strike fiyatın ±%25'i. Trade planındaki uyarılar bu veriyle güncellenir.</p>`;
    const plan = $('#plan-f'); if (plan) plan.dispatchEvent(new Event('input'));
  } catch (e) { if (el.isConnected) el.innerHTML = veriHatasi(e, 'GEX'); }
}

// ------------------------------------------------------------ insider ve haber
function insiderCiz(el, o) {
  el.innerHTML = `<details class="kart"><summary><h2>Insider</h2><span class="alt">Son 90 gün: ${o.al} alım (${usd(o.alTutar, 0)}, ${o.alicilar} kişi), ${o.sat} satış (${usd(o.satTutar, 0)})</span></summary><div class="ic">
    ${o.liste.length ? `<div class="tablo-kap"><table><thead><tr><th>Kişi</th><th>Tarih</th><th>İşlem</th><th class="say">Adet</th><th class="say">Fiyat</th></tr></thead><tbody>${o.liste.map(x => `<tr><td>${esc(x.name)}</td><td>${trTarih(x.transactionDate)}</td><td><span class="cip ${x.transactionCode === 'P' ? 'art' : 'eks'}">${x.transactionCode === 'P' ? 'alım' : 'satış'}</span></td><td class="say">${sayi(Math.abs(x.change || 0), 0)}</td><td class="say">${usd(x.transactionPrice)}</td></tr>`).join('')}</tbody></table></div>`
      : '<p class="alt">Son 90 günde açık piyasa alım ya da satışı yok.</p>'}
    <p class="alt" style="margin-top:8px">Açık piyasa alımı (P) yöneticinin kendi parasıyla aldığını gösterir. Satışlar (S) çoğu zaman vergi ya da önceden planlı satıştır; tek başına olumsuz sayılmaz.</p></div></details>`;
}
function hisseHaberCiz(el, l) {
  const s = l.sort((a, b) => b.datetime - a.datetime).slice(0, 10);
  el.innerHTML = `<details class="kart"><summary><h2>Haberler</h2><span class="alt">Son 7 gün: ${l.length} haber</span></summary><div class="ic">${s.length ? `<ul class="liste">${s.map(h => { const ic = `<span class="sol"><span class="alt" style="display:block">${esc(h.source || '')} · ${new Date(h.datetime * 1000).toLocaleString('tr-TR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</span>${esc(h.headline)}</span>`;
    return `<li>${h.url && /^https:\/\//.test(h.url) ? `<a class="satir" href="${esc(h.url)}" target="_blank" rel="noopener noreferrer">${ic}<span class="gizli">(yeni sekmede açılır)</span></a>` : `<div class="satir">${ic}</div>`}</li>`; }).join('')}</ul>` : '<p class="alt">Son 7 günde haber yok.</p>'}
    <p class="alt" style="margin-top:8px">İyi haberde fiyat yükselmiyorsa ya da kötü haberde düşmüyorsa, bu tepkisizlik haberin kendisinden daha çok şey söyleyebilir.</p></div></details>`;
}
