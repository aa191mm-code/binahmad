/* الملف الشخصي، إضافة الأفراد وتعديلهم، صلة القرابة، وعرض القائمة. */
window.FT = window.FT || {};
(() => {
  const { esc, icon, val, g } = FT, S = FT.store;
  const died = p => p.dead || p.death;
  const mercy = p => (died(p) ? `<span class="mercy">${g(p, 'رحمه الله', 'رحمها الله')}</span>` : '');
  const link = p => `${location.origin}${location.pathname}#p-${p.id}`;

  /* ----- الملف الشخصي ----- */
  let current = null;
  FT.profile = (id, { onClose } = {}) => {
    const p = S.item(id);
    if (!p) return;
    const d = FT.open({ title: 'الملف الشخصي', cls: 'side', body: profileBody(p), onClose: () => { current = null; onClose?.(); } });
    current = { id, d };
    d.addEventListener('click', e => act(e, id, d));
  };
  FT.refreshProfile = () => {
    if (!current) return;
    const p = S.item(current.id);
    if (!p) return current.d.close();
    const b = current.d.querySelector('.dlg-body'); b.innerHTML = profileBody(p); FT.hydrate(b);
  };

  function profileBody(p) {
    const f = S.fam, me = f.get(p.id), can = S.can(p.branch);
    const line = p.spouseOf ? [] : f.line(me);
    const mates = p.spouseOf ? [f.get(p.spouseOf)].filter(Boolean) : f.spouses(p.id);
    const kids = p.spouseOf ? f.children(p.spouseOf).filter(c => c.other === p.id) : f.children(p.id);
    const other = f.get(p.other), par = f.get(p.parent);
    const chip = x => `<button class="chip" data-go="${esc(x.id)}">${esc(x.name)}</button>`;
    const fact = (ic, k, v) => `<div>${icon(ic, 18)}<dt>${k}</dt><dd>${val(v)}</dd></div>`;
    const tied = k => S.list(k).filter(m => (m.people || []).includes(p.id));
    const photos = tied('photo'), sounds = tied('audio'), stories = tied('story');
    return `
    <div class="pf-top">${FT.avatar(p, 92)}
      <div><h3>${esc(p.full || p.name)} ${mercy(p)}</h3>
      <p class="muted">${esc([p.kunya, p.id === f.root.id ? 'الجد المؤسس' : FT.branches[p.branch]].filter(Boolean).join('، '))}</p></div></div>
    ${line.length > 1 ? `<div class="nasab"><p>${esc(f.nasab(me))}</p></div>` : p.spouseOf ? `<div class="nasab"><p>${esc(f.nasab(me))}</p></div>` : ''}
    <div class="row">
      <button class="btn" data-a="kin">${icon('git-compare-arrows', 18)} صلة القرابة</button>
      <button class="btn" data-a="copy">${icon('copy', 18)} نسخ النسب</button>
      <button class="btn" data-a="share">${icon('share-2', 18)} مشاركة</button>
    </div>
    ${can ? `<div class="tools"><strong>التحرير</strong><div class="row">
      ${p.spouseOf ? '' : `<button class="btn" data-a="add-m">${icon('user-plus', 18)} إضافة ابن</button><button class="btn" data-a="add-f">${icon('user-plus', 18)} إضافة بنت</button>
      <button class="btn" data-a="mate">${icon('heart', 18)} ${g(p, 'إضافة زوجة', 'إضافة زوج')}</button>`}
      <button class="btn solid" data-a="edit">${icon('pencil', 18)} تعديل</button>
      ${p.id === f.root.id || line.length === 2 && p.id === p.branch ? '' : `<button class="btn danger" data-a="del">${icon('trash-2', 18)} حذف</button>`}</div></div>` : ''}
    <dl class="facts">
      ${fact('calendar', 'سنة الميلاد', p.birth)}
      ${died(p) ? fact('calendar', 'سنة الوفاة', p.death) : ''}
      ${fact('briefcase', 'المهنة', p.job)}
      ${fact('map-pin', 'مكان السكن', p.place)}
      ${other || p.motherNote ? `<div>${icon('heart', 18)}<dt>${other ? g(other, 'الأب', 'الأم') : 'الأم'}</dt><dd>${other ? chip(other) : esc(p.motherNote)}</dd></div>` : ''}
    </dl>
    <h4>النبذة</h4><div class="bio">${p.bio ? esc(p.bio) : '<span class="muted">— لم تُكتب بعد</span>'}</div>
    ${par ? `<h4>${g(par, 'الوالد', 'الوالدة')}</h4><div class="chips">${chip(par)}</div>` : ''}
    ${mates.length ? `<h4>${p.spouseOf ? g(mates[0], 'الزوج', 'الزوجة') : g(p, 'الزوجات', 'الزوج')}</h4><div class="chips">${mates.map(chip).join('')}</div>` : ''}
    ${kids.length ? `<h4>الأبناء والبنات (${kids.length})</h4><div class="chips">${kids.map(chip).join('')}</div>` : ''}
    <h4>ألبوم الصور ${S.role ? `<button class="btn mini" data-a="photo">${icon('image-plus', 16)} إضافة</button>` : ''}</h4>
    ${photos.length ? `<div class="strip">${photos.map(m => `<button data-photo="${esc(m.id)}" aria-label="${esc(m.caption || 'صورة')}"><img data-file="${esc(m.file)}" alt=""></button>`).join('')}</div>` : '<p class="muted">لا صور مرتبطة به بعد.</p>'.replace('به', g(p, 'به', 'بها'))}
    <h4>التسجيلات ${S.role ? `<button class="btn mini" data-a="audio">${icon('mic', 16)} إضافة</button>` : ''}</h4>
    ${sounds.length ? sounds.map(m => FT.audioCard(m)).join('') : '<p class="muted">لا تسجيلات بعد.</p>'}
    ${stories.length ? `<h4>القصص والقصائد</h4><div class="chips">${stories.map(s => `<button class="chip" data-story="${esc(s.id)}">${icon(s.type === 'poem' ? 'feather' : 'scroll-text', 15)}${esc(s.title)}</button>`).join('')}</div>` : ''}`;
  }

  function act(e, id, d) {
    const go = e.target.closest('[data-go]');
    if (go) { d.close(); return FT.showPerson(go.dataset.go); }
    const ph = e.target.closest('[data-photo]'), st = e.target.closest('[data-story]');
    if (ph) return FT.lightbox(ph.dataset.photo, S.list('photo').filter(m => (m.people || []).includes(id)).map(m => m.id));
    if (st) return FT.readStory(st.dataset.story);
    const a = e.target.closest('[data-a]')?.dataset.a, p = S.item(id);
    if (!a || !p) return;
    const nasab = S.fam.nasab(S.fam.get(id));
    if (a === 'kin') FT.kinDialog(id);
    if (a === 'copy') FT.copy(nasab);
    if (a === 'share') {
      const text = `${nasab}\n${link(p)}`;
      if (navigator.share) navigator.share({ text }).catch(() => {});
      else window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
    }
    if (a === 'add-m' || a === 'add-f') personForm({ parent: p, g: a.slice(-1) });
    if (a === 'mate') personForm({ mateOf: p });
    if (a === 'edit') personForm({ edit: p });
    if (a === 'photo') FT.photoForm(null, [id]);
    if (a === 'audio') FT.audioForm(null, [id]);
    if (a === 'del') removePerson(p, d);
  }

  /* ----- إضافة وتعديل ----- */
  function personForm({ edit, parent, mateOf, g: sex }) {
    const f = S.fam, p = edit || { g: mateOf ? (mateOf.g === 'f' ? 'm' : 'f') : sex };
    const holder = edit ? f.get(edit.parent) : parent;
    const mates = holder ? f.spouses(holder.id) : [];
    const isFounder = edit && edit.id === f.root.id;
    const title = edit ? `تعديل بيانات ${p.name}` : mateOf ? `إضافة ${g(p, 'زوج', 'زوجة')} لـ ${mateOf.name}` : `إضافة ${g(p, 'ابن', 'بنت')} لـ ${parent.name}`;
    FT.form({
      title,
      fields: [
        { name: 'name', label: mateOf || p.spouseOf ? 'الاسم واسم العائلة' : 'الاسم الأول', value: p.name, required: true, max: 60 },
        isFounder && { name: 'full', label: 'الاسم الكامل', value: p.full },
        { name: 'kunya', label: 'الكنية', value: p.kunya, ph: 'أبو فلان' },
        !mateOf && !p.spouseOf && { name: 'g', label: 'الجنس', type: 'select', value: p.g || '', options: [...(p.g ? [] : [['', 'غير محدد']]), ['m', 'ذكر'], ['f', 'أنثى']] },
        mates.length && { name: 'other', label: g(holder, 'الأم', 'الأب'), type: 'select', value: edit ? p.other || '' : mates.length === 1 ? mates[0].id : '', options: [['', 'غير محدد'], ...mates.map(m => [m.id, m.name])] },
        { name: 'birth', label: 'سنة الميلاد', value: p.birth, max: 20, ph: '1375هـ أو 1955' },
        { name: 'job', label: 'المهنة', value: p.job },
        { name: 'place', label: 'مكان السكن', value: p.place },
        { name: 'order', label: p.spouseOf || mateOf ? 'الترتيب' : 'الترتيب بين الإخوة', type: 'number', value: p.order ?? (mateOf ? f.spouses(mateOf.id) : f.children(holder?.id)).reduce((m, x) => Math.max(m, x.order || 0), 0) + 1, attrs: ' min="0" max="99" inputmode="numeric"' },
        { name: 'dead', label: 'متوفى / متوفاة', type: 'check', value: died(p) },
        { name: 'death', label: 'سنة الوفاة', value: p.death, max: 20 },
        { name: 'photo', label: p.avatar ? 'تغيير الصورة الشخصية' : 'الصورة الشخصية', type: 'file', accept: 'image/*', cls: 'wide' },
        p.avatar && { name: 'noPhoto', label: 'إزالة الصورة الحالية', type: 'check', cls: 'wide' },
        { name: 'bio', label: 'النبذة والسيرة', type: 'area', value: p.bio, cls: 'wide', rows: 6 },
      ],
      onReady: (d, form) => {
        const sync = () => { form.elements.death.closest('.fld').hidden = !form.elements.dead.checked; };
        form.elements.dead.onchange = sync; sync();
      },
      onSubmit: async v => {
        if (!v.name) throw new FT.AppError('اكتب الاسم أولاً.');
        const { photo, noPhoto, ...rest } = v;
        const branch = edit ? p.branch : (parent || mateOf).branch;
        const rec = { ...(edit ? S.item(p.id) : { id: FT.uid('p'), g: p.g }), ...rest, branch, order: Number(v.order) || 0 };
        if (!v.dead) { delete rec.death; delete rec.dead; }
        if (parent) rec.parent = parent.id;
        if (mateOf) rec.spouseOf = mateOf.id;
        const old = p.avatar;
        if (photo) rec.avatar = await S.putFile(branch, (await FT.shrinkImage(photo, { square: 420 })).blob);
        else if (noPhoto) delete rec.avatar;
        await S.save('person', rec);
        if (old && old !== rec.avatar) await S.removeFile(old);
        FT.refresh();
        FT.toast(edit ? 'حُفظ التعديل' : `أُضيف ${rec.name} إلى الشجرة`);
        if (!edit) FT.tree?.focus(rec.id, { k: FT.tree.v.k });
      },
    });
  }

  async function removePerson(p, d) {
    const f = S.fam;
    if (f.children(p.id).length || f.spouses(p.id).length)
      return FT.toast(`لا يمكن حذف ${p.name} قبل حذف أبنائه وأزواجه من الشجرة.`, { bad: true });
    if (!(await FT.confirm(`حذف ${p.name}؟`, 'سيُحذف من الشجرة. يمكنك التراجع خلال ثوانٍ بعد الحذف.', 'حذف'))) return;
    await FT.busy(null, async () => {
      const kids = f.all().filter(c => c.other === p.id).map(c => S.item(c.id));
      if (kids.length) await S.save('person', kids.map(c => ({ ...c, other: '' })));
      await S.remove(p.id);
      d.close(); FT.refresh();
      FT.toast(`حُذف ${p.name}`, { action: 'تراجع', onAction: () => FT.busy(null, async () => { await S.save('person', [p, ...kids]); FT.refresh(); FT.toast('أُعيد إلى الشجرة'); }) });
    });
  }

  /* ----- صلة القرابة ----- */
  FT.kinDialog = first => {
    const opts = [['', 'اختر شخصاً…'], ...FT.peopleOptions()];
    const d = FT.open({
      title: 'صلة القرابة',
      body: `<p class="muted">اختر شخصين لمعرفة ما يربطهما.</p><div class="form">${FT.field({ name: 'a', label: 'الأول', type: 'select', options: opts, value: first, cls: 'wide' })}${FT.field({ name: 'b', label: 'الثاني', type: 'select', options: opts, cls: 'wide' })}</div><div class="kin" aria-live="polite"></div>`,
    });
    const [a, b] = d.querySelectorAll('select'), out = d.querySelector('.kin');
    const col = (l, top) => `<ol>${l.filter(p => p.id !== top?.id).reverse().map(p => `<li>${esc(p.name)}</li>`).join('')}</ol>`;
    const draw = () => {
      if (!a.value || !b.value) { out.innerHTML = ''; return; }
      const r = S.fam.relation(S.fam.get(a.value), S.fam.get(b.value));
      out.innerHTML = !r ? '<p>لا توجد صلة مسجلة بينهما في الشجرة.</p>'
        : `<p class="kin-text">${esc(r.text)}</p>${r.top && r.a.length + r.b.length > 2 ? `<div class="kin-top">${esc(r.top.name)}</div><div class="kin-cols">${col(r.a, r.top)}${col(r.b, r.top)}</div>` : ''}`;
    };
    a.onchange = b.onchange = draw;
  };

  /* ----- عرض القائمة للجوال ----- */
  const openRows = new Set();
  let seeded = false;
  FT.list = {
    render(host) {
      const f = S.fam;
      if (!seeded) { seeded = true; f.all().forEach(p => f.children(p.id).length && f.generation(p) <= 1 && openRows.add(p.id)); }
      const row = p => {
        const kids = f.children(p.id), open = openRows.has(p.id), id = esc(p.id);
        const sub = [p.kunya, p.job, kids.length ? FT.count(kids.length, 'ابن واحد', 'اثنان من الأبناء', 'أبناء', 'ابناً') : ''].filter(Boolean).join('، ');
        const groups = []; // الأبناء مجمّعون حسب الأم أو الأب
        kids.forEach(c => { const o = f.get(c.other); const last = groups[groups.length - 1]; last && last.o === o ? last.l.push(c) : groups.push({ o, l: [c] }); });
        return `<li data-row="${id}"><div class="lrow${FT.sel === p.id ? ' sel' : ''}">
          ${kids.length ? `<button class="tw" data-tw="${id}" aria-expanded="${open}" aria-label="${open ? 'طي' : 'توسيع'} أبناء ${esc(p.name)}">${icon('chevron-down', 18)}</button>` : '<i class="tw"></i>'}
          <button class="who" data-pick="${id}">${FT.avatar(p, 38)}<span><b>${esc(p.id === f.root.id ? p.full || p.name : p.name)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span></button></div>
          ${open && kids.length ? groups.map(x => `${x.o ? `<button class="mother" data-pick="${esc(x.o.id)}">${g(x.o, 'الأب', 'الأم')}: ${esc(x.o.name)}</button>` : ''}<ul>${x.l.map(row).join('')}</ul>`).join('') : ''}</li>`;
      };
      host.innerHTML = `<div class="row list-tools"><button class="btn" data-all="1">${icon('chevrons-up-down', 18)} توسيع الكل</button><button class="btn" data-all="0">${icon('chevrons-down-up', 18)} طي الكل</button></div><ul class="rows">${f.root ? row(f.root) : ''}</ul>`;
      FT.hydrate(host);
      host.onclick = e => {
        const t = e.target.closest('[data-tw]'), pick = e.target.closest('[data-pick]'), all = e.target.closest('[data-all]');
        if (t) { const id = t.dataset.tw; openRows.has(id) ? openRows.delete(id) : openRows.add(id); this.render(host); host.querySelector(`[data-tw="${CSS.escape(id)}"]`)?.focus({ preventScroll: true }); }
        else if (pick) FT.showPerson(pick.dataset.pick);
        else if (all) { openRows.clear(); if (all.dataset.all === '1') f.all().forEach(p => openRows.add(p.id)); this.render(host); }
      };
    },
    reveal(host, id) {
      const f = S.fam, p = f.get(id); if (!p) return;
      f.line(p.spouseOf ? f.get(p.spouseOf) : p).slice(p.spouseOf ? 0 : 1).forEach(q => openRows.add(q.id));
      this.render(host);
      host.querySelector(`[data-row="${CSS.escape(p.spouseOf || id)}"]`)?.firstElementChild.scrollIntoView({ block: 'center' });
    },
  };
})();
