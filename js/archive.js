/* أرشيف الصور وأخبار العائلة. */
window.FT = window.FT || {};
(() => {
  const { esc, icon } = FT, S = FT.store;
  const names = m => (m.people || []).map(id => S.fam.get(id)?.name).filter(Boolean).join('، ');
  const newest = (a, b) => (b.at || 0) - (a.at || 0);
  const filter = { photo: '', news: '' };

  // محرر الفرع يضيف داخل فرعه، والمشرف يختار الفرع
  const branchField = v => S.role === 'admin' && { name: 'branch', label: 'يُحفظ ضمن', type: 'select', value: v || 'root', options: Object.entries(FT.branches).map(([k, t]) => [k, k === 'root' ? 'عام لكل العائلة' : t]) };
  const pickBranch = (v, m) => v.branch || m?.branch || S.role;

  function page(host, kind, { pill, title, lead, add, addLabel, empty, emptyIcon, body, chips }) {
    const all = S.list(kind).sort(newest), cur = filter[kind];
    const opts = chips(all);
    const items = all.filter(m => !cur || opts.find(o => o[0] === cur)?.[2](m));
    host.innerHTML = `<div class="wrap">${FT.phead(pill, title, lead, emptyIcon)}
      ${S.role ? `<p class="add"><button class="btn solid" data-add>${icon('plus', 18)} ${addLabel}</button></p>` : ''}
      ${all.length && opts.length > 1 ? `<div class="chips filter"><button class="chip${cur ? '' : ' on'}" data-f="">الكل</button>${opts.map(o => `<button class="chip${cur === o[0] ? ' on' : ''}" data-f="${esc(o[0])}">${esc(o[1])}</button>`).join('')}</div>` : ''}
      ${items.length ? body(items) : `<div class="empty">${icon(emptyIcon, 44)}<h3>${empty}</h3><p>${S.role ? 'ابدأ بأول إضافة من الزر أعلاه.' : 'الإضافة متاحة لمن لديه رمز تحرير فرعه.'}</p>${S.role ? '' : `<button class="btn" data-edit>${icon('key-round', 18)} تفعيل وضع التحرير</button>`}</div>`}</div>`;
    FT.hydrate(host);
    host.onclick = e => {
      const f = e.target.closest('[data-f]');
      if (f) { filter[kind] = f.dataset.f; FT.sections[kind](host); return; }
      if (e.target.closest('[data-add]')) return add();
      if (e.target.closest('[data-edit]')) return FT.editDialog();
      const ph = e.target.closest('[data-photo]');
      if (ph) FT.lightbox(ph.dataset.photo, kind === 'photo' ? items.map(i => i.id) : [ph.dataset.photo]);
    };
  }
  const branchChips = all => Object.keys(FT.branches).filter(b => all.some(m => m.branch === b)).map(b => [b, b === 'root' ? 'عام' : FT.branches[b], m => m.branch === b]);

  /* ----- الألبومات: كل صورة داخل ألبوم، ولكل رحلة ألبومها، وما لا ألبوم له في «صور متفرقة» ----- */
  const oldest = (a, b) => (a.at || 0) - (b.at || 0);
  const owner = m => (m.album && S.item(m.album)?.kind === 'album' ? m.album : m.trip && S.item(m.trip) ? m.trip : 'misc');
  function albums() {
    const by = new Map(); S.list('photo').sort(oldest).forEach(m => { const k = owner(m); by.set(k, [...(by.get(k) || []), m]); });
    const l = S.list('album').map(a => ({ a, id: a.id, title: a.title, date: a.date, text: a.text, kind: 'album', branch: a.branch }));
    S.list('trip').filter(t => by.has(t.id) || t.date <= FT.fileDate()).forEach(t => l.push({ id: t.id, trip: t, title: t.title, date: t.date, text: t.place, kind: 'trip', branch: t.branch }));
    if (by.has('misc')) l.push({ id: 'misc', title: 'صور متفرقة', kind: 'misc' });
    l.forEach(x => { x.photos = by.get(x.id) || []; x.cover = x.photos.find(m => m.id === x.a?.cover) || x.photos[0]; });
    return l.sort((x, y) => (x.kind === 'misc') - (y.kind === 'misc') || (y.date || '').localeCompare(x.date || '') || newest(x.a || {}, y.a || {}));
  }
  const many = n => (n ? FT.count(n, 'صورة واحدة', 'صورتان', 'صور', 'صورة') : 'لا صور بعد');
  const locked = `<button class="btn" data-edit>${icon('key-round', 18)} تفعيل وضع التحرير</button>`;
  function albumsPage(host) {
    const l = albums();
    host.innerHTML = `<div class="wrap">${FT.phead('الصور', 'ألبومات العائلة', 'اختر ألبوماً لتصفح صوره', 'images')}
      ${S.role ? `<p class="add"><button class="btn solid" data-newalbum>${icon('folder-plus', 18)} إنشاء ألبوم</button></p>` : ''}
      ${l.length ? `<div class="albs">${l.map(x => `<a class="alb" href="#album-${esc(x.id)}"><span class="cov">${x.cover ? `<img data-file="${esc(x.cover.file)}" alt="">` : icon('image', 40)}</span><b>${esc(x.title)}</b><small>${many(x.photos.length)}${x.kind === 'trip' ? '، من رحلة' : ''}</small></a>`).join('')}</div>`
    : `<div class="empty">${icon('images', 44)}<h3>لا ألبومات بعد</h3><p>${S.role ? 'أنشئ أول ألبوم من الزر أعلاه، ثم ارفع صوره داخله.' : 'الإضافة متاحة لمن لديه رمز تحرير فرعه.'}</p>${S.role ? '' : locked}</div>`}</div>`;
    FT.hydrate(host);
    host.onclick = e => { if (e.target.closest('[data-newalbum]')) FT.albumForm(); if (e.target.closest('[data-edit]')) FT.editDialog(); };
  }
  function albumPage(host, id) {
    const x = albums().find(y => y.id === id);
    if (!x) { FT.album = null; history.replaceState(null, '', '#photos'); return albumsPage(host); }
    const up = S.role && x.kind !== 'misc', mine = x.a && S.can(x.a.branch), ids = x.photos.map(m => m.id);
    const bar = `${up ? `<button class="btn solid" data-up>${icon('image-plus', 18)} رفع صور</button>` : ''}${mine ? `<button class="btn" data-ealbum>${icon('pencil', 18)} تعديل الألبوم</button><button class="btn danger" data-dalbum>${icon('trash-2', 18)} حذف</button>` : ''}`;
    const loose = x.kind === 'misc' && x.photos.filter(m => S.can(m.branch));
    host.innerHTML = `<div class="wrap"><a class="btn back" href="#photos">${icon('arrow-right', 18)} كل الألبومات</a>
      ${FT.phead(many(x.photos.length), esc(x.title), esc([showDate(x.date), x.text].filter(Boolean).join('، ')), x.kind === 'trip' ? 'tent-tree' : 'images')}
      ${loose?.length ? `<div class="row add"><button class="btn solid" data-move>${icon('folder-plus', 18)} نقلها إلى ألبوم</button></div>` : bar ? `<div class="row add">${bar}</div>` : ''}
      ${ids.length ? `<div class="wall">${x.photos.map(m => `<figure style="--r:${Math.min(2, Math.max(0.6, (m.w || 4) / (m.h || 3)))}"><button data-photo="${esc(m.id)}"><img data-file="${esc(m.file)}" alt="${esc(m.caption || names(m) || `صورة من ${x.title}`)}"></button>${m.caption || m.year ? `<figcaption>${esc(m.caption)}${m.year ? ` <span>${esc(m.year)}</span>` : ''}</figcaption>` : ''}</figure>`).join('')}</div>`
    : `<div class="empty">${icon('image', 44)}<h3>الألبوم فارغ</h3><p>${S.role ? 'ارفع صوره من الزر أعلاه، ويمكنك اختيار عدة صور معاً.' : 'الإضافة متاحة لمن لديه رمز تحرير فرعه.'}</p>${S.role ? '' : locked}</div>`}</div>`;
    FT.hydrate(host);
    host.onclick = e => {
      const q = k => e.target.closest(`[data-${k}]`);
      if (q('photo')) FT.lightbox(q('photo').dataset.photo, ids);
      if (q('up')) FT.photoForm(null, [], x.trip || x.a); if (q('edit')) FT.editDialog();
      if (q('ealbum')) FT.albumForm(x.a); if (q('dalbum')) dropAlbum(x); if (q('move')) moveForm(loose);
    };
  }
  FT.albumForm = a => FT.form({
    title: a ? 'تعديل الألبوم' : 'إنشاء ألبوم', submit: a ? 'حفظ' : 'إنشاء الألبوم',
    fields: [
      { name: 'title', label: 'اسم الألبوم', value: a?.title, required: true, max: 60, cls: 'wide', ph: 'عيد الفطر ١٤٤٧' },
      { name: 'date', label: 'التاريخ (اختياري)', type: 'date', value: a?.date },
      branchField(a?.branch),
      { name: 'text', label: 'وصف (اختياري)', value: a?.text, max: 160, cls: 'wide', ph: 'المكان أو المناسبة' },
    ],
    onSubmit: async v => {
      const rec = { ...(a || { id: FT.uid('al'), at: Date.now() }), title: v.title, date: v.date, text: v.text, branch: pickBranch(v, a) };
      await S.save('album', rec); if (!a) { FT.album = rec.id; location.hash = `album-${rec.id}`; }
      FT.refresh(); FT.toast(a ? 'حُفظ التعديل' : 'أُنشئ الألبوم، ارفع صوره الآن');
    },
  });
  // نقل الصور المتفرقة دفعة واحدة، إلى ألبوم موجود أو جديد
  function moveForm(photos) {
    const l = S.list('album').sort(newest);
    FT.form({
      title: 'نقل الصور إلى ألبوم', submit: 'نقل', cls: 'small',
      fields: [
        { type: 'html', html: `<p class="wide">${many(photos.length)}. لاختيار صورة وحدها افتحها واضغط «تعديل».</p>` },
        l.length && { name: 'to', label: 'الألبوم', type: 'select', cls: 'wide', options: [...l.map(a => [a.id, a.title]), ['', 'ألبوم جديد']] },
        { name: 'title', label: l.length ? 'اسم الألبوم الجديد (إن اخترت جديداً)' : 'اسم الألبوم الجديد', max: 60, cls: 'wide' },
      ],
      onSubmit: async v => {
        let to = v.to;
        if (!to) {
          if (!v.title) throw new FT.AppError('اكتب اسم الألبوم الجديد.');
          to = FT.uid('al'); await S.save('album', { id: to, title: v.title, at: Date.now(), branch: S.role === 'admin' ? 'root' : S.role });
        }
        await S.save('photo', photos.map(m => ({ ...m, album: to })));
        FT.album = to; location.hash = `album-${to}`; FT.refresh(); FT.toast('نُقلت الصور');
      },
    });
  }
  function dropAlbum(x) {
    const own = x.photos.filter(m => S.can(m.branch)), rest = x.photos.length - own.length;
    FT.form({
      title: `حذف «${x.title}»؟`, submit: 'حذف الألبوم', cls: 'small',
      fields: [{ type: 'html', html: `<p class="wide">${x.photos.length ? `فيه ${many(x.photos.length)}. إذا لم تحذف صوره تنتقل إلى «صور متفرقة».` : 'الألبوم فارغ.'}${rest ? ` ${many(rest)} خارج فرعك، فتبقى في كل الأحوال.` : ''}</p>` },
        own.length && { name: 'all', label: `احذف صوره أيضاً نهائياً (${many(own.length)})`, type: 'check', cls: 'wide' }],
      onSubmit: async v => {
        await S.remove([x.id, ...(v.all ? own.map(m => m.id) : [])]);
        if (v.all) for (const m of own) await S.removeFile(m.file);
        location.hash = 'photos'; FT.refresh(); FT.toast('حُذف الألبوم');
      },
    });
  }

  FT.sections = {
    photo: host => (FT.album ? albumPage(host, FT.album) : albumsPage(host)),
    news: host => page(host, 'news', {
      pill: 'الأخبار', title: 'أخبار العائلة', lead: 'المواليد والأفراح والمناسبات أولاً بأول', add: () => FT.newsForm(), addLabel: 'إضافة خبر',
      empty: 'لا أخبار بعد', emptyIcon: 'newspaper',
      chips: all => TYPES.filter(t => all.some(m => m.type === t)).map(t => [t, t, m => m.type === t]),
      body: l => `<div class="feed">${l.sort((a, b) => (b.date || '').localeCompare(a.date || '') || newest(a, b)).map(m => newsCard(m)).join('')}</div>`,
    }),
  };

  const editBar = m => (S.can(m.branch) ? `<button class="btn" data-ed>${icon('pencil', 18)} تعديل</button><button class="btn danger" data-del>${icon('trash-2', 18)} حذف</button>` : '');
  async function removeItem(m, what, after) {
    if (!(await FT.confirm(`حذف ${what}؟`, 'الحذف نهائي ولا يمكن التراجع عنه.', 'حذف نهائياً'))) return;
    await FT.busy(null, async () => { await S.remove(m.id); await S.removeFile(m.file); after?.(); FT.refresh(); FT.toast('تم الحذف'); });
  }

  /* ----- الصور ----- */
  FT.photoForm = (m, people = [], into) => {
    const list = S.list('album').sort(newest), sent = new Set();
    const pick = FT.peoplePicker(m?.people || people);
    const d = FT.form({
      title: m ? 'تعديل الصورة' : into ? `رفع صور إلى «${into.title}»` : 'إضافة صورة', submit: m ? 'حفظ' : 'رفع',
      fields: [
        !m && { type: 'html', html: `<div class="fld wide"><label for="ph-files">الصور (يمكن اختيار أكثر من صورة)</label><input id="ph-files" type="file" accept="image/*" multiple required></div>` },
        !into && !m?.trip && list.length > 0 && { name: 'album', label: 'الألبوم', type: 'select', value: m?.album || '', cls: 'wide', options: [['', 'صور متفرقة'], ...list.map(a => [a.id, a.title])] },
        { name: 'caption', label: 'وصف (اختياري)', value: m?.caption, cls: 'wide', ph: 'المناسبة والمكان', max: 200 },
        !into && { name: 'year', label: 'السنة', value: m?.year, max: 20 },
        branchField(m?.branch || into?.branch || (people[0] && S.fam.get(people[0]).branch)),
        { type: 'html', html: pick.html },
      ],
      onSubmit: async v => {
        const branch = pickBranch(v, m), base = { caption: v.caption, year: v.year || undefined, people: pick.ids, ...('album' in v && { album: v.album || undefined }) };
        if (m) await S.save('photo', { ...m, ...base, branch });
        else {
          const files = [...d.querySelector('#ph-files').files];
          if (!files.length) throw new FT.AppError('اختر صورة واحدة على الأقل.');
          const go = d.querySelector('form .btn.solid'), t0 = Date.now();
          // ما رُفع لا يُرفع مرة ثانية إذا انقطع الاتصال وأعيدت المحاولة
          try {
            for (const [i, f] of files.entries()) {
              const key = `${f.name}|${f.size}|${f.lastModified}`; if (sent.has(key)) continue;
              go.textContent = `جارٍ الرفع ${FT.num(i + 1)} من ${FT.num(files.length)}`;
              const { blob, w, h } = await FT.shrinkImage(f), file = await S.putFile(branch, blob);
              try { await S.save('photo', { id: FT.uid('ph'), branch, ...base, ...(into && { [into.kind]: into.id }), file, w, h, at: t0 + i }); } catch (e) { await S.removeFile(file); throw e; }
              sent.add(key);
            }
          } catch (e) { FT.refresh(); throw sent.size ? new FT.AppError(`رُفع ${FT.num(sent.size)} من ${FT.num(files.length)}. ${FT.error(e)} اضغط «رفع» لإكمال الباقي.`) : e; } finally { go.textContent = 'رفع'; }
        }
        FT.refresh(); FT.toast(m ? 'حُفظ التعديل' : 'رُفعت الصور');
      },
    });
    pick.bind(d);
  };
  FT.lightbox = (id, ids) => {
    let i = Math.max(0, ids.indexOf(id));
    const d = FT.open({ title: 'صور العائلة', cls: 'light', body: '<div class="lb"></div>' }), box = d.querySelector('.lb');
    const draw = () => {
      const m = S.item(ids[i]); if (!m) return d.close();
      const who = names(m), text = m.caption || m.title || '';
      box.innerHTML = `<img data-file="${esc(m.file)}" alt="${esc(m.caption || 'صورة')}"><div class="lb-foot"><div><p>${esc(text)}</p><small>${esc([m.year, who].filter(Boolean).join('، '))}</small></div><div class="row">${ids.length > 1 ? `<button class="btn icon" data-n="-1" aria-label="السابقة">${icon('chevron-right')}</button><span>${FT.num(i + 1)} من ${FT.num(ids.length)}</span><button class="btn icon" data-n="1" aria-label="التالية">${icon('chevron-left')}</button>` : ''}${m.kind === 'photo' && m.album && S.item(m.album) && S.can(S.item(m.album).branch) && ids.length > 1 ? `<button class="btn" data-cover>${icon('image', 18)} اجعلها الغلاف</button>` : ''}${m.kind === 'photo' ? editBar(m) : ''}</div></div>`;
      FT.hydrate(box);
    };
    const step = n => { if (ids.length > 1) { i = (i + n + ids.length) % ids.length; draw(); } };
    d.addEventListener('click', e => {
      const n = e.target.closest('[data-n]'), m = S.item(ids[i]);
      if (n) step(+n.dataset.n);
      const cv = e.target.closest('[data-cover]'); if (cv) FT.busy(cv, async () => { await S.save('album', { ...S.item(m.album), cover: m.id }); FT.refresh(); FT.toast('صارت غلاف الألبوم'); });
      if (e.target.closest('[data-ed]')) { d.close(); FT.photoForm(m); }
      if (e.target.closest('[data-del]')) removeItem(m, 'الصورة', () => d.close());
    });
    d.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') step(1); if (e.key === 'ArrowRight') step(-1); });
    let x0; box.addEventListener('touchstart', e => { x0 = e.touches.length === 1 ? e.touches[0].clientX : null; }, { passive: true });
    box.addEventListener('touchend', e => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 50) step(dx > 0 ? 1 : -1); });
    draw();
  };

  /* ----- الأخبار ----- */
  const TYPES = ['مولود', 'زواج', 'تخرج', 'مناسبة', 'وفاة', 'خبر عام'];
  const day = s => { const [y, m, d] = String(s || '').split('-').map(Number); return y && m && d ? new Date(y, m - 1, d) : null; };
  const showDate = s => day(s)?.toLocaleDateString('ar-u-ca-gregory-nu-arab', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) || '';
  const today = () => FT.fileDate();
  const newsCard = FT.newsCard = (m, pub) => {
    const who = pub ? [] : (m.people || []).map(id => S.fam.get(id)).filter(Boolean);
    return `<article class="news">${m.file && pub ? `<div class="news-pic"><img data-file="${esc(m.file)}" alt=""></div>` : m.file ? `<button class="news-pic" data-photo="${esc(m.id)}" aria-label="تكبير صورة الخبر"><img data-file="${esc(m.file)}" alt=""></button>` : ''}
      <div class="news-in"><p class="muted"><b class="tag">${esc(m.type)}</b>${m.date > today() ? '<b class="tag soon">قريباً</b>' : ''}${m.public && !pub && S.role ? '<b class="tag">ظاهر للعامة</b>' : ''} ${esc(showDate(m.date))}</p>
      <h3>${esc(m.title)}</h3>${m.text ? `<div class="news-text">${esc(m.text)}</div>` : ''}
      ${who.length ? `<div class="chips">${who.map(p => `<button class="chip" data-person="${esc(p.id)}">${esc(p.name)}</button>`).join('')}</div>` : ''}
      ${!pub && S.can(m.branch) ? `<div class="row" data-news="${esc(m.id)}">${editBar(m)}</div>` : ''}</div></article>`;
  };
  document.addEventListener('click', e => {
    const p = e.target.closest?.('.news [data-person]'), n = e.target.closest?.('[data-news]');
    if (p) FT.showPerson(p.dataset.person);
    if (!n) return;
    const m = S.item(n.dataset.news);
    if (e.target.closest('[data-ed]')) FT.newsForm(m);
    if (e.target.closest('[data-del]')) removeItem(m, `«${m.title}»`);
  });
  // نقطة على زر الأخبار عند وجود خبر لم يُفتح
  const SEEN = 'binahmad.news-seen';
  FT.unreadNews = () => { try { const t = +localStorage.getItem(SEEN) || 0; return S.list('news').some(m => m.at > t); } catch { return false; } };
  FT.markNews = () => { try { localStorage.setItem(SEEN, Math.max(0, ...S.list('news').map(m => m.at || 0))); } catch { /* تخزين محجوب */ } };

  FT.newsForm = (m, people = []) => {
    const pick = FT.peoplePicker(m?.people || people);
    const d = FT.form({
      title: m ? 'تعديل الخبر' : 'إضافة خبر', submit: m ? 'حفظ' : 'نشر',
      fields: [
        { name: 'title', label: 'العنوان', value: m?.title, required: true, cls: 'wide' },
        { name: 'type', label: 'النوع', type: 'select', value: m?.type || 'خبر عام', options: TYPES.map(t => [t, t]) },
        { name: 'date', label: 'التاريخ', type: 'date', value: m?.date || today(), required: true },
        { name: 'text', label: 'التفاصيل', type: 'area', value: m?.text, cls: 'wide' },
        { name: 'photo', label: m?.file ? 'تغيير الصورة' : 'صورة (اختيارية)', type: 'file', accept: 'image/*', cls: 'wide' },
        m?.file && { name: 'noPhoto', label: 'إزالة الصورة الحالية', type: 'check', cls: 'wide' },
        { name: 'public', label: 'إظهاره في الصفحة العامة (يراه أي شخص بدون رمز)', type: 'check', value: m?.public, cls: 'wide' },
        FT.notifyField(m),
        branchField(m?.branch || (people[0] && S.fam.get(people[0]).branch)),
        { type: 'html', html: pick.html },
      ],
      onSubmit: async v => {
        const { photo, noPhoto, notify, branch: _b, ...base } = v, branch = pickBranch(v, m), old = m?.file;
        const rec = { ...(m || { id: FT.uid('nw'), at: Date.now() }), ...base, people: pick.ids, branch };
        if (photo) rec.file = await S.putFile(branch, (await FT.shrinkImage(photo)).blob); else if (noPhoto) delete rec.file;
        await S.save('news', rec);
        if (old && old !== rec.file) await S.removeFile(old);
        const said = m ? 'حُفظ التعديل' : 'نُشر الخبر';
        FT.refresh(); FT.toast(said); if (notify) FT.announce(rec.id, said);
      },
    });
    pick.bind(d);
  };
})();
