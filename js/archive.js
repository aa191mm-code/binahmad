/* أرشيف الصور، التسجيلات الصوتية، والقصص والقصائد. */
window.FT = window.FT || {};
(() => {
  const { esc, icon } = FT, S = FT.store;
  const names = m => (m.people || []).map(id => S.fam.get(id)?.name).filter(Boolean).join('، ');
  const time = s => { s = Math.max(0, Math.round(s || 0)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  const newest = (a, b) => (b.at || 0) - (a.at || 0);
  const filter = { photo: '', audio: '', story: '' };

  // محرر الفرع يضيف داخل فرعه، والمشرف يختار الفرع
  const branchField = v => S.role === 'admin' && { name: 'branch', label: 'يُحفظ ضمن', type: 'select', value: v || 'root', options: Object.entries(FT.branches).map(([k, t]) => [k, k === 'root' ? 'عام لكل العائلة' : t]) };
  const pickBranch = (v, m) => v.branch || m?.branch || S.role;

  function page(host, kind, { title, lead, add, addLabel, empty, emptyIcon, body, chips }) {
    const all = S.list(kind).sort(newest), cur = filter[kind];
    const opts = chips(all);
    const items = all.filter(m => !cur || opts.find(o => o[0] === cur)?.[2](m));
    host.innerHTML = `<div class="wrap"><div class="page-head"><div><h2>${title}</h2><p>${lead}</p></div>
      ${S.role ? `<button class="btn solid" data-add>${icon('plus', 18)} ${addLabel}</button>` : ''}</div>
      ${all.length && opts.length > 1 ? `<div class="chips filter"><button class="chip${cur ? '' : ' on'}" data-f="">الكل</button>${opts.map(o => `<button class="chip${cur === o[0] ? ' on' : ''}" data-f="${esc(o[0])}">${esc(o[1])}</button>`).join('')}</div>` : ''}
      ${items.length ? body(items) : `<div class="empty">${icon(emptyIcon, 44)}<h3>${empty}</h3><p>${S.role ? 'ابدأ بأول إضافة من الزر أعلاه.' : 'الإضافة متاحة لمن لديه رمز تحرير فرعه.'}</p>${S.role ? '' : `<button class="btn" data-edit>${icon('key-round', 18)} تفعيل وضع التحرير</button>`}</div>`}</div>`;
    FT.hydrate(host);
    host.onclick = e => {
      const f = e.target.closest('[data-f]');
      if (f) { filter[kind] = f.dataset.f; FT.sections[kind](host); return; }
      if (e.target.closest('[data-add]')) return add();
      if (e.target.closest('[data-edit]')) return FT.editDialog();
      const ph = e.target.closest('[data-photo]'), st = e.target.closest('[data-story]');
      if (ph) FT.lightbox(ph.dataset.photo, items.map(i => i.id));
      if (st) FT.readStory(st.dataset.story);
    };
  }
  const branchChips = all => Object.keys(FT.branches).filter(b => all.some(m => m.branch === b)).map(b => [b, b === 'root' ? 'عام' : FT.branches[b], m => m.branch === b]);

  FT.sections = {
    photo: host => page(host, 'photo', {
      title: 'أرشيف المجلس والصور', lead: 'صور المجالس والمناسبات والوجوه التي نحب.', add: () => FT.photoForm(), addLabel: 'إضافة صورة',
      empty: 'لم تُضف صور بعد', emptyIcon: 'images', chips: branchChips,
      body: l => `<div class="wall">${l.map(m => `<figure style="--r:${Math.min(2, Math.max(0.6, (m.w || 4) / (m.h || 3)))}"><button data-photo="${esc(m.id)}"><img data-file="${esc(m.file)}" alt="${esc(m.caption || names(m) || 'صورة من الأرشيف')}"></button>${m.caption || m.year ? `<figcaption>${esc(m.caption)}${m.year ? ` <span>${esc(m.year)}</span>` : ''}</figcaption>` : ''}</figure>`).join('')}</div>`,
    }),
    audio: host => page(host, 'audio', {
      title: 'التسجيلات الصوتية', lead: 'سوالف كبار السن وقصائدهم بأصواتهم.', add: () => FT.audioForm(), addLabel: 'إضافة تسجيل',
      empty: 'لم تُضف تسجيلات بعد', emptyIcon: 'mic',
      chips: all => TYPES.filter(t => all.some(m => m.type === t)).map(t => [t, t, m => m.type === t]),
      body: l => `<div class="sounds">${l.map(m => FT.audioCard(m)).join('')}</div>`,
    }),
    story: host => page(host, 'story', {
      title: 'قصص الأجداد وديوان القصائد', lead: 'ما رُوي وما قيل، مكتوباً ليبقى.', add: () => storyForm(), addLabel: 'إضافة قصة أو قصيدة',
      empty: 'لم تُكتب قصة بعد', emptyIcon: 'book-open-text',
      chips: all => [['story', 'القصص'], ['poem', 'القصائد']].filter(t => all.some(m => m.type === t[0])).map(t => [...t, m => m.type === t[0]]),
      body: l => `<div class="shelf">${l.map(m => `<button class="tale ${m.type === 'poem' ? 'poem' : ''}" data-story="${esc(m.id)}"><span class="muted">${icon(m.type === 'poem' ? 'feather' : 'scroll-text', 18)} ${m.type === 'poem' ? 'قصيدة' : 'قصة'}</span><h3>${esc(m.title)}</h3><div class="snip">${esc((m.text || '').split('\n').slice(0, 3).map(x => halves(x).join(' … ')).join('\n').slice(0, 220))}</div>${m.author ? `<small>${esc(m.author)}</small>` : ''}</button>`).join('')}</div>`,
    }),
  };

  const editBar = m => (S.can(m.branch) ? `<button class="btn" data-ed>${icon('pencil', 18)} تعديل</button><button class="btn danger" data-del>${icon('trash-2', 18)} حذف</button>` : '');
  async function removeItem(m, what, after) {
    if (!(await FT.confirm(`حذف ${what}؟`, 'الحذف نهائي ولا يمكن التراجع عنه.', 'حذف نهائياً'))) return;
    await FT.busy(null, async () => { await S.remove(m.id); await S.removeFile(m.file); after?.(); FT.refresh(); FT.toast('تم الحذف'); });
  }

  /* ----- الصور ----- */
  FT.photoForm = (m, people = []) => {
    const pick = FT.peoplePicker(m?.people || people);
    const d = FT.form({
      title: m ? 'تعديل الصورة' : 'إضافة صورة',
      fields: [
        !m && { type: 'html', html: `<div class="fld wide"><label for="ph-files">الصور (يمكن اختيار أكثر من صورة)</label><input id="ph-files" type="file" accept="image/*" multiple required></div>` },
        { name: 'caption', label: 'وصف الصورة', value: m?.caption, cls: 'wide', ph: 'المناسبة والمكان', max: 200 },
        { name: 'year', label: 'السنة', value: m?.year, max: 20 },
        branchField(m?.branch || (people[0] && S.fam.get(people[0]).branch)),
        { type: 'html', html: pick.html },
      ],
      onSubmit: async v => {
        const branch = pickBranch(v, m), base = { caption: v.caption, year: v.year, people: pick.ids };
        if (m) await S.save('photo', { ...m, ...base, branch });
        else {
          const files = [...d.querySelector('#ph-files').files];
          if (!files.length) throw new FT.AppError('اختر صورة واحدة على الأقل.');
          for (const f of files) {
            const { blob, w, h } = await FT.shrinkImage(f), file = await S.putFile(branch, blob);
            try { await S.save('photo', { id: FT.uid('ph'), branch, ...base, file, w, h, at: Date.now() }); } catch (e) { await S.removeFile(file); throw e; }
          }
        }
        FT.refresh(); FT.toast(m ? 'حُفظ التعديل' : 'أُضيفت إلى الأرشيف');
      },
    });
    pick.bind(d);
  };
  FT.lightbox = (id, ids) => {
    let i = Math.max(0, ids.indexOf(id));
    const d = FT.open({ title: 'صورة من الأرشيف', cls: 'light', body: '<div class="lb"></div>' }), box = d.querySelector('.lb');
    const draw = () => {
      const m = S.item(ids[i]); if (!m) return d.close();
      const who = names(m);
      box.innerHTML = `<img data-file="${esc(m.file)}" alt="${esc(m.caption || 'صورة')}"><div class="lb-foot"><div><p>${esc(m.caption || '')}</p><small>${esc([m.year, who].filter(Boolean).join('، '))}</small></div><div class="row">${ids.length > 1 ? `<button class="btn icon" data-n="-1" aria-label="السابقة">${icon('chevron-right')}</button><span>${i + 1} / ${ids.length}</span><button class="btn icon" data-n="1" aria-label="التالية">${icon('chevron-left')}</button>` : ''}${editBar(m)}</div></div>`;
      FT.hydrate(box);
    };
    const step = n => { if (ids.length > 1) { i = (i + n + ids.length) % ids.length; draw(); } };
    d.addEventListener('click', e => {
      const n = e.target.closest('[data-n]'), m = S.item(ids[i]);
      if (n) step(+n.dataset.n);
      if (e.target.closest('[data-ed]')) { d.close(); FT.photoForm(m); }
      if (e.target.closest('[data-del]')) removeItem(m, 'الصورة', () => d.close());
    });
    d.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') step(1); if (e.key === 'ArrowRight') step(-1); });
    let x0; box.addEventListener('touchstart', e => { x0 = e.touches.length === 1 ? e.touches[0].clientX : null; }, { passive: true });
    box.addEventListener('touchend', e => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 50) step(dx > 0 ? 1 : -1); });
    draw();
  };

  /* ----- الصوت ----- */
  const TYPES = ['سالفة', 'قصيدة', 'ذكرى', 'وصية', 'أخرى'];
  const N = 56;
  FT.audioCard = m => {
    const pk = m.peaks?.length ? m.peaks : Array.from({ length: N }, (_, i) => 0.3 + 0.2 * Math.sin(i * 0.9)), who = names(m), id = esc(m.id);
    return `<article class="sound" data-audio="${id}"><div class="sd-top"><button class="play" data-play aria-label="تشغيل ${esc(m.title)}">${icon('play', 22)}</button>
      <div><h3>${esc(m.title)}</h3><small>${esc([m.type, who, m.year].filter(Boolean).join('، '))}</small></div>
      <button class="btn mini" data-rate aria-label="سرعة التشغيل">1×</button></div>
      <div class="wave">${pk.map(v => `<i style="--h:${Math.round(8 + 92 * v)}%"></i>`).join('')}<input type="range" min="0" max="1000" value="0" aria-label="موضع التشغيل"></div>
      <div class="sd-foot"><span data-t>0:00</span><span>${m.duration ? time(m.duration) : ''}</span></div>
      ${m.note ? `<p>${esc(m.note)}</p>` : ''}${S.can(m.branch) ? `<div class="row">${editBar(m)}</div>` : ''}</article>`;
  };
  const au = new Audio(); au.preload = 'metadata';
  let playing = null;
  const cards = id => document.querySelectorAll(`[data-audio="${CSS.escape(id)}"]`);
  const length = () => (Number.isFinite(au.duration) && au.duration) || S.item(playing)?.duration || 0;
  const paint = () => {
    if (!playing) return;
    const q = length() ? au.currentTime / length() : 0;
    cards(playing).forEach(c => {
      const bars = c.querySelectorAll('.wave i');
      bars.forEach((b, i) => b.classList.toggle('on', i / bars.length < q));
      c.querySelector('input').value = q * 1000;
      c.querySelector('[data-t]').textContent = time(au.currentTime);
      c.querySelector('[data-play]').innerHTML = icon(au.paused ? 'play' : 'pause', 22);
      c.querySelector('[data-play]').setAttribute('aria-label', au.paused ? 'تشغيل' : 'إيقاف مؤقت');
      c.querySelector('[data-rate]').textContent = `${au.playbackRate}×`;
    });
  };
  for (const e of ['timeupdate', 'play', 'pause', 'ended', 'ratechange']) au.addEventListener(e, paint);
  async function use(id) {
    if (playing === id && au.src) return true;
    const url = await S.fileUrl(S.item(id)?.file);
    if (!url) { FT.toast('ملف التسجيل غير متوفر على هذا الجهاز.', { bad: true }); return false; }
    au.pause(); const r = au.playbackRate; if (playing) { au.currentTime = 0; paint(); }
    playing = id; au.src = url; au.playbackRate = au.defaultPlaybackRate = r; return true;
  }
  FT.stopAudio = () => au.pause();
  document.addEventListener('click', async e => {
    const c = e.target.closest?.('[data-audio]'); if (!c) return;
    const id = c.dataset.audio, m = S.item(id);
    if (e.target.closest('[data-play]')) {
      if (playing === id && !au.paused) return au.pause();
      if (await use(id)) au.play().catch(x => { if (x.name !== 'AbortError') FT.toast('هذا المتصفح لا يدعم صيغة التسجيل.', { bad: true }); });
    }
    if (e.target.closest('[data-rate]')) { const r = [1, 1.25, 1.5, 0.75]; if (await use(id)) { au.playbackRate = au.defaultPlaybackRate = r[(r.indexOf(au.playbackRate) + 1) % r.length]; paint(); } }
    if (e.target.closest('[data-ed]')) FT.audioForm(m);
    if (e.target.closest('[data-del]')) removeItem(m, `«${m.title}»`, () => { if (playing === id) { au.pause(); au.removeAttribute('src'); playing = null; } });
  });
  document.addEventListener('input', async e => {
    const c = e.target.matches?.('.wave input') && e.target.closest('[data-audio]'); if (!c) return;
    const q = e.target.value / 1000;
    if (await use(c.dataset.audio)) { const go = () => { au.currentTime = q * length(); paint(); }; au.readyState ? go() : au.addEventListener('loadedmetadata', go, { once: true }); }
  });

  // شكل الموجة يُحسب مرة عند الإضافة ويُحفظ مع التسجيل
  async function analyse(blob) {
    if (blob.size > 25e6) return {};
    const Ctx = window.AudioContext || window.webkitAudioContext, ctx = new Ctx();
    try {
      const buf = await ctx.decodeAudioData(await blob.arrayBuffer()), ch = buf.getChannelData(0), step = ch.length / N;
      const p = Array.from({ length: N }, (_, i) => { let s = 0, n = 0; for (let j = Math.floor(i * step); j < (i + 1) * step; j += 16) { s += ch[j] ** 2; n++; } return Math.sqrt(s / (n || 1)); });
      const top = Math.max(...p) || 1;
      return { duration: buf.duration, peaks: p.map(v => +(v / top).toFixed(2)) };
    } catch { return {}; } finally { ctx.close(); }
  }
  const probe = blob => new Promise(ok => { const a = new Audio(), u = URL.createObjectURL(blob); const end = v => { URL.revokeObjectURL(u); ok(v); }; a.onloadedmetadata = () => end(Number.isFinite(a.duration) ? a.duration : 0); a.onerror = () => end(0); setTimeout(() => end(0), 5000); a.src = u; });

  FT.audioForm = (m, people = []) => {
    const pick = FT.peoplePicker(m?.people || people);
    let rec = null, stream = null, blob = null, secs = 0, tick, closed = false;
    const canRec = !!(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);
    const stop = () => { clearInterval(tick); if (rec?.state === 'recording') rec.stop(); stream?.getTracks().forEach(t => t.stop()); };
    const d = FT.form({
      title: m ? 'تعديل التسجيل' : 'إضافة تسجيل', onClose: () => { closed = true; stop(); },
      fields: [
        !m && { type: 'html', html: `<div class="fld wide rec">${canRec ? `<button type="button" class="btn" data-rec>${icon('mic', 18)} سجّل الآن</button><span data-clock role="status"></span>` : ''}<label for="au-file">${canRec ? 'أو اختر ملفاً صوتياً' : 'الملف الصوتي'}</label><input id="au-file" type="file" accept="audio/*,.m4a,.mp3,.ogg,.opus,.wav,.aac"><small>التسجيلات القادمة من واتساب تعمل أيضاً.</small></div>` },
        { name: 'title', label: 'العنوان', value: m?.title, required: true, cls: 'wide', ph: 'سالفة السفر الأول' },
        { name: 'type', label: 'النوع', type: 'select', value: m?.type || TYPES[0], options: TYPES.map(t => [t, t]) },
        { name: 'year', label: 'السنة', value: m?.year, max: 20 },
        branchField(m?.branch || (people[0] && S.fam.get(people[0]).branch)),
        { type: 'html', html: pick.html },
        { name: 'note', label: 'ملاحظات', type: 'area', value: m?.note, rows: 3, cls: 'wide' },
      ],
      onSubmit: async v => {
        const branch = pickBranch(v, m), base = { title: v.title, type: v.type, year: v.year, note: v.note, people: pick.ids };
        if (m) await S.save('audio', { ...m, ...base, branch });
        else {
          if (rec?.state === 'recording') throw new FT.AppError('أوقف التسجيل أولاً ثم احفظ.');
          const f = d.querySelector('#au-file').files[0], src = f || blob;
          if (!src) throw new FT.AppError('سجّل مقطعاً أو اختر ملفاً صوتياً.');
          if (src.size > FT.config.maxAudioMB * 1e6) throw new FT.AppError(`حجم الملف يتجاوز ${FT.config.maxAudioMB} ميجابايت.`);
          let type = (src.type || '').split(';')[0];
          if (!/^(audio|video)\//.test(type)) type = { mp3: 'audio/mpeg', m4a: 'audio/mp4', aac: 'audio/aac', ogg: 'audio/ogg', opus: 'audio/ogg', wav: 'audio/wav' }[(f?.name || '').split('.').pop().toLowerCase()];
          if (!type) throw new FT.AppError('الملف المختار ليس ملفاً صوتياً.');
          const clean = new Blob([src], { type }), info = await analyse(clean);
          const duration = info.duration || (f ? await probe(clean) : secs), file = await S.putFile(branch, clean);
          try { await S.save('audio', { id: FT.uid('au'), branch, ...base, file, duration, peaks: info.peaks, at: Date.now() }); } catch (e) { await S.removeFile(file); throw e; }
        }
        FT.refresh(); FT.toast(m ? 'حُفظ التعديل' : 'أُضيف التسجيل');
      },
    });
    pick.bind(d);
    const b = d.querySelector('[data-rec]'), clock = d.querySelector('[data-clock]');
    if (b) b.onclick = async () => {
      if (rec?.state === 'recording') return stop();
      try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
      catch { return FT.toast('لم يُسمح باستخدام الميكروفون. اسمح به من إعدادات المتصفح أو اختر ملفاً.', { bad: true }); }
      if (closed) return stop();
      const parts = []; blob = null; secs = 0;
      const t0 = Date.now(); rec = new MediaRecorder(stream);
      rec.ondataavailable = e => parts.push(e.data);
      rec.onstop = () => { secs = (Date.now() - t0) / 1000; blob = new Blob(parts, { type: rec.mimeType }); b.innerHTML = `${icon('mic', 18)} إعادة التسجيل`; b.classList.remove('live'); clock.textContent = `جاهز للحفظ، المدة ${time(secs)}`; d.querySelector('#au-file').value = ''; d.querySelector('form').dispatchEvent(new Event('input')); };
      rec.start(1000); b.classList.add('live'); b.innerHTML = `${icon('square', 18)} إيقاف التسجيل`;
      clock.textContent = '0:00'; tick = setInterval(() => { clock.textContent = time((Date.now() - t0) / 1000); }, 500);
    };
  };

  /* ----- القصص والقصائد ----- */
  // الشطران يُفصل بينهما بـ / أو … أو ... أو * أو =
  const halves = l => l.split(/\s*(?:\.{3,}|…|\*+|\/|=|\t)\s*/).filter(Boolean).slice(0, 2);
  let size = 1;
  FT.readStory = id => {
    const m = S.item(id); if (!m) return;
    const who = names(m);
    const text = m.type === 'poem'
      ? `<div class="verse">${(m.text || '').split('\n').map(l => { const h = halves(l); return h.length ? `<div class="bayt${h.length < 2 ? ' one' : ''}">${h.map(x => `<span>${esc(x)}</span>`).join('')}</div>` : '<br>'; }).join('')}</div>`
      : `<div class="prose">${(m.text || '').split(/\n{2,}/).map(p => `<p>${esc(p)}</p>`).join('')}</div>`;
    const d = FT.open({
      title: m.type === 'poem' ? 'من الديوان' : 'من قصص الأجداد', cls: 'read',
      body: `<h3>${esc(m.title)}</h3><p class="muted">${esc([m.author, m.year].filter(Boolean).join('، ')) || '&nbsp;'}</p>${text}${who ? `<p class="muted">يرتبط بـ: ${esc(who)}</p>` : ''}
        <div class="row"><button class="btn icon" data-s="0.15" aria-label="تكبير الخط">${icon('a-arrow-up')}</button><button class="btn icon" data-s="-0.15" aria-label="تصغير الخط">${icon('a-arrow-down')}</button><button class="btn" data-cp>${icon('copy', 18)} نسخ</button>${editBar(m)}</div>`,
    });
    const set = () => d.style.setProperty('--z', size); set();
    d.addEventListener('click', e => {
      const s = e.target.closest('[data-s]'); if (s) { size = Math.min(1.75, Math.max(0.8, size + +s.dataset.s)); set(); }
      if (e.target.closest('[data-cp]')) FT.copy([m.title, m.author, '', m.text].filter(x => x != null).join('\n'));
      if (e.target.closest('[data-ed]')) { d.close(); storyForm(m); }
      if (e.target.closest('[data-del]')) removeItem(m, `«${m.title}»`, () => d.close());
    });
  };
  const storyForm = m => {
    const pick = FT.peoplePicker(m?.people);
    const d = FT.form({
      title: m ? 'تعديل النص' : 'إضافة قصة أو قصيدة',
      fields: [
        { name: 'type', label: 'النوع', type: 'select', value: m?.type || 'story', options: [['story', 'قصة'], ['poem', 'قصيدة']] },
        { name: 'title', label: 'العنوان', value: m?.title, required: true },
        { name: 'author', label: 'الراوي أو الشاعر', value: m?.author },
        { name: 'year', label: 'السنة', value: m?.year, max: 20 },
        { name: 'text', label: 'النص', type: 'area', value: m?.text, rows: 10, required: true, cls: 'wide', hint: 'في القصيدة: كل بيت في سطر، وافصل بين الشطرين بعلامة /' },
        branchField(m?.branch), { type: 'html', html: pick.html },
      ],
      onSubmit: async v => {
        const { branch: _b, ...base } = v;
        await S.save('story', { ...(m || { id: FT.uid('st'), at: Date.now() }), ...base, people: pick.ids, branch: pickBranch(v, m) });
        FT.refresh(); FT.toast('حُفظ النص');
      },
    });
    pick.bind(d);
  };
})();
