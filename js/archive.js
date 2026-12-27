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

  FT.sections = {
    photo: host => page(host, 'photo', {
      pill: 'الصور', title: 'ألبوم العائلة', lead: 'صور المجالس والمناسبات والوجوه التي نحب', add: () => FT.photoForm(), addLabel: 'إضافة صورة',
      empty: 'لم تُضف صور بعد', emptyIcon: 'images', chips: branchChips,
      body: l => `<div class="wall">${l.map(m => `<figure style="--r:${Math.min(2, Math.max(0.6, (m.w || 4) / (m.h || 3)))}"><button data-photo="${esc(m.id)}"><img data-file="${esc(m.file)}" alt="${esc(m.caption || names(m) || 'صورة من الأرشيف')}"></button>${m.caption || m.year ? `<figcaption>${esc(m.caption)}${m.year ? ` <span>${esc(m.year)}</span>` : ''}</figcaption>` : ''}</figure>`).join('')}</div>`,
    }),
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
  FT.photoForm = (m, people = [], trip) => {
    const pick = FT.peoplePicker(m?.people || people);
    const d = FT.form({
      title: m ? 'تعديل الصورة' : trip ? `صور ${trip.title}` : 'إضافة صورة',
      fields: [
        !m && { type: 'html', html: `<div class="fld wide"><label for="ph-files">الصور (يمكن اختيار أكثر من صورة)</label><input id="ph-files" type="file" accept="image/*" multiple required></div>` },
        { name: 'caption', label: 'وصف الصورة', value: m ? m.caption : trip?.title, cls: 'wide', ph: 'المناسبة والمكان', max: 200 },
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
            try { await S.save('photo', { id: FT.uid('ph'), branch, ...base, trip: trip?.id, file, w, h, at: Date.now() }); } catch (e) { await S.removeFile(file); throw e; }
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
      const who = names(m), text = m.caption || m.title || '';
      box.innerHTML = `<img data-file="${esc(m.file)}" alt="${esc(m.caption || 'صورة')}"><div class="lb-foot"><div><p>${esc(text)}</p><small>${esc([m.year, who].filter(Boolean).join('، '))}</small></div><div class="row">${ids.length > 1 ? `<button class="btn icon" data-n="-1" aria-label="السابقة">${icon('chevron-right')}</button><span>${FT.num(i + 1)} من ${FT.num(ids.length)}</span><button class="btn icon" data-n="1" aria-label="التالية">${icon('chevron-left')}</button>` : ''}${m.kind === 'photo' ? editBar(m) : ''}</div></div>`;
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
