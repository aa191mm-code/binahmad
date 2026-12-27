/* رحلات العائلة: التاريخ الهجري، إعلان مرسوم تلقائياً، عد تنازلي، وصور الرحلة. وصفحة العامة. */
window.FT = window.FT || {};
(() => {
  const { esc, icon } = FT, S = FT.store;
  const MONTHS = ['محرم', 'صفر', 'ربيع الأول', 'ربيع الآخر', 'جمادى الأولى', 'جمادى الآخرة', 'رجب', 'شعبان', 'رمضان', 'شوال', 'ذو القعدة', 'ذو الحجة'];
  const THEMES = { ramadan: 'ليلة رمضانية', sea: 'بحر وشاطئ', desert: 'غروب ونخيل' };

  /* ----- التاريخ ----- */
  const HF = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { day: 'numeric', month: 'numeric', year: 'numeric', timeZone: 'UTC' });
  const hijri = d => { const o = {}; HF.formatToParts(d).forEach(p => { o[p.type] = parseInt(p.value, 10); }); return [o.year, o.month, o.day]; };
  const iso = d => d.toISOString().slice(0, 10);
  // من هجري (أم القرى) إلى ميلادي
  FT.fromHijri = (y, m, d) => {
    const t = Date.UTC(622, 6, 18) + Math.round((y - 1) * 354.36707 + (m - 1) * 29.53 + d - 1) * 864e5;
    for (let i = -6; i <= 6; i++) { const x = new Date(t + i * 864e5), h = hijri(x); if (h[0] === y && h[1] === m && h[2] === d) return iso(x); }
    return '';
  };
  const hText = t => { const [y, m, d] = String(t.hijri || '').split('-').map(Number); return y && MONTHS[m - 1] ? `${FT.num(d)} ${MONTHS[m - 1]} ${FT.num(y)} هـ` : ''; };
  const at = s => new Date(`${s}T00:00:00Z`);
  const gText = (t, o = { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) => (t.date ? at(t.date).toLocaleDateString('ar-u-ca-gregory-nu-arab', { ...o, timeZone: 'UTC' }) : '');
  const last = t => { const d = at(t.date); d.setUTCDate(d.getUTCDate() + Math.max(1, Number(t.days) || 1) - 1); return iso(d); };
  const left = t => Math.round((at(t.date) - at(FT.fileDate())) / 864e5);
  const over = t => last(t) < FT.fileDate();
  const photosOf = t => S.list('photo').filter(p => p.trip === t.id).sort((a, b) => (a.at || 0) - (b.at || 0));
  const trips = () => S.list('trip').filter(t => t.date).sort((a, b) => a.date.localeCompare(b.date));
  const mapUrl = t => (/^https:\/\//.test(t.map || '') ? t.map : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(t.place || '')}`);
  const themeOf = t => (THEMES[t.theme] ? t.theme : String(t.hijri || '').split('-')[1] === '09' ? 'ramadan' : 'desert');
  FT.nextTrip = () => trips().find(t => !over(t));

  /* ----- الإعلان: لوحة ١٠٨٠×١٣٥٠ جاهزة للواتساب ----- */
  const bg = {};
  const image = n => (bg[n] ||= new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = `img/trip-${n}.webp`; }));
  FT.poster = async (t, c) => {
    c.width = 1080; c.height = 1350;
    const x = c.getContext('2d'), th = themeOf(t), F = 'TajawalW, Tajawal, sans-serif', gold = '#F6D488';
    const pic = await image(th).catch(() => null);
    await Promise.all([500, 700, 800].map(w => document.fonts.load(`${w} 40px TajawalW`, 'رحلة'))).catch(() => {});
    if (pic) x.drawImage(pic, 0, 0, 1080, 1350); else { x.fillStyle = '#143B42'; x.fillRect(0, 0, 1080, 1350); }
    const top0 = th === 'ramadan' ? 690 : 540, g = x.createRadialGradient(540, top0, 60, 540, top0, 430); g.addColorStop(0, th === 'ramadan' ? 'rgba(6,26,38,.62)' : 'rgba(12,38,46,.66)'); g.addColorStop(1, 'rgba(10,30,40,0)');
    x.fillStyle = g; x.fillRect(0, 60, 1080, 1160);
    x.textAlign = 'center'; x.direction = 'rtl'; x.textBaseline = 'alphabetic';
    const say = (s, y, size, w, col, max = 900) => { while (size > 26) { x.font = `${w} ${size}px ${F}`; if (x.measureText(s).width <= max) break; size -= 2; } x.shadowColor = 'rgba(0,0,0,.55)'; x.shadowBlur = 16; x.shadowOffsetY = 3; x.fillStyle = col; x.fillText(s, 540, y); x.shadowColor = 'transparent'; x.shadowBlur = 0; x.shadowOffsetY = 0; };
    const top = th === 'ramadan' ? 440 : 300;
    say('رحلة عائلة البن أحمد', top + 24, 40, 500, '#FFF6E0');
    x.strokeStyle = gold; x.lineWidth = 3; x.beginPath(); x.moveTo(400, top + 56); x.lineTo(522, top + 56); x.moveTo(558, top + 56); x.lineTo(680, top + 56); x.stroke(); x.fillStyle = gold; x.save(); x.translate(540, top + 56); x.rotate(Math.PI / 4); x.fillRect(-7, -7, 14, 14); x.restore();
    say(t.title || t.place, top + 172, 112, 800, gold);
    if (t.place && t.place !== t.title) say(t.place, top + 240, 48, 700, '#FFFFFF');
    // بطاقة التاريخ
    const y = top + 282, h = t.time ? 196 : 150; x.fillStyle = 'rgba(8,30,40,.66)'; x.strokeStyle = gold; x.lineWidth = 3; x.beginPath(); x.roundRect(240, y, 600, h, 30); x.fill(); x.stroke();
    say(hText(t) || gText(t), y + 68, 56, 800, '#FFFFFF', 550); say(hText(t) ? gText(t) : '', y + 118, 32, 500, '#F4E6C6', 550); if (t.time) say(t.time, y + 166, 32, 700, gold, 550);
    say('حياكم الله جميعاً', 1286, 46, 700, '#FFF6E0');
    c.dataset.ready = '1';
  };
  const blobOf = t => new Promise(async ok => { const c = document.createElement('canvas'); await FT.poster(t, c); c.toBlob(ok, 'image/jpeg', 0.92); });
  const paint = (host, get) => host.querySelectorAll('canvas[data-poster]').forEach(c => { const t = get(c.dataset.poster); if (t) FT.poster(t, c).catch(console.warn); });

  async function sharePoster(t) {
    const file = new File([await blobOf(t)], 'trip.jpg', { type: 'image/jpeg' });
    if (navigator.canShare?.({ files: [file] })) return navigator.share({ files: [file], text: `${t.title}\n${hText(t)}، ${gText(t)}\n${mapUrl(t)}` }).catch(() => {});
    FT.download(file, `${t.title || 'trip'}.jpg`); FT.toast('نُزّل الإعلان، ويمكنك إرساله الآن');
  }
  function calendar(t) {
    const d = s => s.replace(/-/g, ''), end = at(last(t)); end.setUTCDate(end.getUTCDate() + 1);
    const tx = s => String(s || '').replace(/([\\;,])/g, '\\$1').replace(/\r?\n/g, '\\n');
    FT.download(new Blob([['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//family//trips//AR', 'BEGIN:VEVENT', `UID:${t.id}@family`, `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d+/g, '')}`, `DTSTART;VALUE=DATE:${d(t.date)}`, `DTEND;VALUE=DATE:${d(iso(end))}`, `SUMMARY:${tx(t.title)}`, `LOCATION:${tx(t.place)}`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n')], { type: 'text/calendar' }), 'trip.ics');
  }

  /* ----- البطاقات ----- */
  const countdown = t => { const n = left(t); return over(t) ? '' : n > 0 ? `<div class="count"><b>${FT.num(n)}</b><span>${n === 1 ? 'يوم واحد باقٍ' : n === 2 ? 'يومان باقيان' : n <= 10 ? 'أيام باقية' : 'يوماً باقياً'}</span></div>` : '<div class="count now-on"><b>اليوم</b><span>رحلة سعيدة للجميع</span></div>'; };
  const card = (t, { pub, brief } = {}) => `<article class="trip" data-trip="${esc(t.id)}"><button class="poster" data-t="big" aria-label="تكبير إعلان ${esc(t.title)}"><canvas data-poster="${esc(t.id)}" width="1080" height="1350"></canvas></button>
    <div class="trip-in"><p class="tagline"><span class="badge">${icon('tent-tree', 18)} ${over(t) ? 'رحلة سابقة' : 'الرحلة القادمة'}</span>${!pub && S.role ? `<span class="pill gen">${t.public ? 'ظاهرة للعامة' : 'للعائلة فقط'}</span>` : ''}</p>
      <h3>${esc(t.title)}</h3>
      <ul class="when"><li>${icon('map-pin', 20)}<span>${esc(t.place)}</span></li><li>${icon('calendar', 20)}<span><b>${hText(t) || gText(t)}</b>${hText(t) ? `<small>${gText(t)}، حسب تقويم أم القرى</small>` : ''}</span></li>${t.time ? `<li>${icon('clock', 20)}<span>${esc(t.time)}</span></li>` : ''}${Number(t.days) > 1 ? `<li>${icon('sun', 20)}<span>${FT.count(Number(t.days), 'يوم واحد', 'يومان', 'أيام', 'يوماً')}</span></li>` : ''}</ul>
      ${countdown(t)}${t.text ? `<div class="news-text">${esc(t.text)}</div>` : ''}
      <div class="row">${brief ? `<a class="btn solid" href="#trips">${icon('tent-tree', 18)} تفاصيل الرحلة</a>` : ''}<a class="btn" href="${esc(mapUrl(t))}" target="_blank" rel="noopener">${icon('map-pin', 18)} الموقع</a>${over(t) || brief ? '' : `<button class="btn" data-t="cal">${icon('calendar-plus', 18)} أضف للتقويم</button>`}${brief ? '' : `<button class="btn" data-t="share">${icon('share-2', 18)} مشاركة الإعلان</button>`}</div>
      ${!pub && !brief && S.can(t.branch) ? `<div class="row"><button class="btn" data-t="edit">${icon('pencil', 18)} تعديل</button><button class="btn danger" data-t="del">${icon('trash-2', 18)} حذف</button></div>` : ''}</div>
    ${pub || brief ? '' : album(t)}</article>`;
  const album = t => { const l = photosOf(t); return `<section class="album"><h4>${icon('images', 20)} صور الرحلة ${l.length ? `<span class="pill gen">${FT.num(l.length)}</span><a class="btn mini" href="#album-${esc(t.id)}">فتح الألبوم</a>` : ''}${S.role && (over(t) || left(t) <= 0) ? `<button class="btn mini" data-t="photo">${icon('image-plus', 16)} إضافة صور</button>` : ''}</h4>
    ${l.length ? `<div class="strip">${l.map(m => `<button data-photo="${esc(m.id)}" aria-label="${esc(m.caption || 'صورة من الرحلة')}"><img data-file="${esc(m.file)}" alt=""></button>`).join('')}</div>` : `<p class="none">${icon('camera', 26)} ${over(t) ? 'لم تُضف صور لهذه الرحلة بعد' : 'بعد الرحلة نجمع هنا أجمل صورها'}</p>`}</section>`; };

  const wire = (host, get) => {
    host.addEventListener('click', e => {
      const box = e.target.closest('[data-trip]'), t = box && get(box.dataset.trip); if (!t) return;
      const ph = e.target.closest('[data-photo]'), b = e.target.closest('[data-t]'), a = b?.dataset.t;
      if (ph) FT.lightbox(ph.dataset.photo, photosOf(t).map(m => m.id));
      if (a === 'big') { const d = FT.open({ title: t.title, cls: 'small posterbox', body: `<canvas data-poster="${esc(t.id)}"></canvas><div class="lb-foot"><span></span><button class="btn solid" data-s>${icon('share-2', 18)} مشاركة الإعلان</button></div>` }); paint(d, () => t); d.querySelector('[data-s]').onclick = ev => FT.busy(ev.currentTarget, () => sharePoster(t)); }
      if (a === 'share') FT.busy(b, () => sharePoster(t));
      if (a === 'cal') calendar(t);
      if (a === 'edit') FT.tripForm(t);
      if (a === 'photo') FT.photoForm(null, [], t);
      if (a === 'del') FT.confirm(`حذف «${t.title}»؟`, 'تُحذف الرحلة وإعلانها. صورها تبقى في ألبوم العائلة.', 'حذف الرحلة').then(y => y && FT.busy(null, async () => { await S.remove(t.id); FT.refresh(); FT.toast('حُذفت الرحلة'); }));
    });
  };
  FT.tripBand = (host, el) => { const t = FT.nextTrip(); el.innerHTML = t ? card(t, { brief: true }) : ''; el.hidden = !t; if (t) { paint(el, S.item.bind(S)); wire(el, S.item.bind(S)); } };

  let wired = false;
  FT.pages.trips = host => {
    const all = trips(), soon = all.filter(t => !over(t)), old = all.filter(over).reverse();
    host.innerHTML = `<div class="wrap">${FT.phead('الرحلات', 'رحلات العائلة', 'موعدنا القادم، وذكريات ما مضى', 'tent-tree')}${S.role ? `<p class="add"><button class="btn solid" data-new>${icon('plus', 18)} إضافة رحلة</button></p>` : ''}
      ${all.length ? '' : `<div class="empty">${icon('tent-tree', 44)}<h3>لا رحلات بعد</h3><p>عند إضافة رحلة يظهر إعلانها هنا تلقائياً.</p></div>`}
      ${soon.map(t => card(t)).join('')}${old.length ? `<h3 class="sub">الرحلات السابقة</h3>${old.map(t => card(t)).join('')}` : ''}</div>`;
    FT.hydrate(host); paint(host, S.item.bind(S));
    if (!wired) { wired = true; wire(host, S.item.bind(S)); host.addEventListener('click', e => { if (e.target.closest('[data-new]')) FT.tripForm(); }); }
  };

  /* ----- إضافة وتعديل ----- */
  FT.tripForm = t => {
    const now = hijri(new Date()), [y, m, d] = t?.hijri ? t.hijri.split('-').map(Number) : t?.date ? hijri(at(t.date)) : now;
    const opt = (a, b, f = n => FT.num(n)) => Array.from({ length: b - a + 1 }, (_, i) => [String(a + i), f(a + i)]), y0 = Math.min(y, now[0] - 5);
    FT.form({
      title: t ? 'تعديل الرحلة' : 'إضافة رحلة', submit: t ? 'حفظ' : 'إضافة وتصميم الإعلان',
      fields: [
        { name: 'title', label: 'اسم الرحلة', value: t?.title, required: true, max: 60, ph: 'رحلة رمضان' },
        { name: 'place', label: 'المكان', value: t?.place, required: true, max: 80, ph: 'منتجع وطن' },
        { type: 'html', html: `<div class="fld wide"><label>التاريخ الهجري</label><div class="hdate">${[['hd', 'اليوم', opt(1, 30), d], ['hm', 'الشهر', opt(1, 12, n => MONTHS[n - 1]), m], ['hy', 'السنة', opt(y0, now[0] + 5), y]].map(([n, l, o, v]) => `<select name="${n}" aria-label="${l}">${o.map(([k, x]) => `<option value="${k}"${+k === v ? ' selected' : ''}>${x}</option>`).join('')}</select>`).join('')}</div><small data-greg aria-live="polite"></small></div>` },
        { name: 'time', label: 'الوقت (اختياري)', value: t?.time, max: 50, ph: 'من بعد التراويح' },
        { name: 'days', label: 'عدد الأيام', type: 'number', value: t?.days || 1, attrs: ' min="1" max="60" inputmode="numeric"' },
        { name: 'map', label: 'رابط الموقع من خرائط Google (اختياري)', value: t?.map, max: 500, cls: 'wide', ph: 'https://maps.app.goo.gl/…', attrs: ' dir="ltr"' },
        { name: 'theme', label: 'تصميم الإعلان', type: 'select', value: t?.theme || '', cls: 'wide', options: [['', 'تلقائي حسب التاريخ'], ...Object.entries(THEMES)] },
        { name: 'text', label: 'تفاصيل (اختياري)', type: 'area', value: t?.text, cls: 'wide', rows: 4 },
        { name: 'public', label: 'إظهارها في الصفحة العامة (يراها أي شخص بدون رمز)', type: 'check', value: t?.public, cls: 'wide' },
        FT.notifyField(t),
      ],
      onReady: (dlg, form) => { const el = form.elements, show = () => { const g = FT.fromHijri(+el.hy.value, +el.hm.value, +el.hd.value); form.querySelector('[data-greg]').textContent = g ? `يوافق ${gText({ date: g })} حسب تقويم أم القرى` : 'هذا الشهر ٢٩ يوماً فقط.'; }; ['hd', 'hm', 'hy'].forEach(n => { el[n].onchange = show; }); show(); },
      onSubmit: async v => {
        const { hd, hm, hy, notify, ...rest } = v, date = FT.fromHijri(+hy, +hm, +hd);
        if (!date) throw new FT.AppError('هذا الشهر ٢٩ يوماً فقط. اختر يوماً آخر.');
        if (v.map && !/^https:\/\//.test(v.map)) throw new FT.AppError('رابط الموقع يجب أن يبدأ بـ https://');
        const rec = { ...(t || { id: FT.uid('tr'), at: Date.now(), branch: S.role === 'admin' ? 'root' : S.role }), ...rest, days: Number(v.days) || 1, date, hijri: `${hy}-${String(hm).padStart(2, '0')}-${String(hd).padStart(2, '0')}` }, said = t ? 'حُفظ التعديل' : 'أُضيفت الرحلة وصُمم إعلانها';
        await S.save('trip', rec); FT.refresh(); FT.toast(said); if (notify) FT.announce(rec.id, said);
      },
    });
  };

  /* ----- صفحة العامة: ما اختير نشره فقط، دون رمز ----- */
  FT.publicPage = async host => {
    host.innerHTML = `<div class="hero pubhero"><div class="hero-in">${icon('tree-palm', 46)}<h1>أخبار عائلة البن أحمد</h1><i class="rule"></i><a class="btn" href="#home">${icon('lock', 18)} دخول العائلة بالرمز</a></div></div><div class="wrap pubwrap"><p class="none">جارٍ التحميل…</p></div>`;
    const box = host.querySelector('.pubwrap'); let l;
    try { l = await S.publicFeed(); } catch (e) { box.innerHTML = `<p class="none">${esc(FT.error(e))}</p>`; return; }
    const tr = l.filter(m => m.kind === 'trip' && !over(m)).sort((a, b) => a.date.localeCompare(b.date)), nw = l.filter(m => m.kind === 'news').sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    box.innerHTML = tr.map(t => card(t, { pub: true })).join('') + (nw.length ? `<div class="feed">${nw.map(m => FT.newsCard(m, true)).join('')}</div>` : tr.length ? '' : `<div class="empty">${icon('newspaper', 44)}<h3>لا أخبار عامة حالياً</h3><p>تابعوا هذه الصفحة، وستظهر الأخبار هنا عند نشرها.</p></div>`);
    const get = id => l.find(m => m.id === id);
    FT.hydrate(box); paint(box, get); wire(box, get);
  };
})();
