/* نقطة البداية: البوابة، التنقل، البحث، وضع التحرير، وقائمة الإدارة. */
(() => {
  const { esc, icon } = FT, S = FT.store, $ = id => document.getElementById(id);
  const NAV = [['tree', 'map', 'الشجرة'], ['browse', 'compass', 'التنقل'], ['branches', 'git-fork', 'الفروع'], ['nasab', 'scroll-text', 'النسب'], ['kin', 'scale', 'القرابة'], ['list', 'menu', 'القائمة']];
  const VIEWS = ['home', ...NAV.map(n => n[0]), 'news', 'trips', 'photos'];
  const KIND = { photos: 'photo', news: 'news' };
  let tab = 'home', started = false;
  FT.sel = null;

  /* ----- البوابة ----- */
  // الصفحة العامة تُفتح دون دخول، من شاشة الرمز أو من رابطها المباشر
  const isPublic = () => location.hash === '#public';
  function face() {
    const p = isPublic(), box = $('public');
    if (p && box.hidden) { FT.publicPage(box); scrollTo(0, 0); }
    box.hidden = !p; $('gate').hidden = p || started; $('app').hidden = p || !started;
    if (!p) box.replaceChildren();
  }
  async function boot() {
    addEventListener('hashchange', face);
    if (FT.config.gateNumeric) $('gate-code').inputMode = 'numeric';
    $('gate-form').addEventListener('submit', async e => {
      e.preventDefault();
      const btn = $('gate-go'), msg = $('gate-msg');
      msg.textContent = ''; btn.disabled = true; btn.classList.add('wait');
      try {
        if (await S.gate($('gate-code').value, $('gate-remember').checked)) { $('gate-code').value = ''; start(); }
        else { msg.textContent = 'الرمز غير صحيح. اسأل أحد كبار العائلة عنه.'; $('gate-code').select(); }
      } catch (x) { msg.textContent = FT.error(x); }
      finally { btn.disabled = false; btn.classList.remove('wait'); }
    });
    try { if (await S.init()) return start(); } catch (x) { $('gate-msg').textContent = FT.error(x); }
    face();
    $('gate').classList.add('ready');
    if (matchMedia('(hover: hover)').matches) $('gate-code').focus();
  }

  function start() {
        if (!started) { started = true; chrome(); S.watch(FT.refresh); FT.deviceReady(); }
    face();
    FT.refresh();
    route(true);
  }

  /* ----- الهيكل الثابت ----- */
  function chrome() {
    $('btn-find').innerHTML = icon('search'); document.querySelector('.top .find-ic').innerHTML = icon('search', 18);
    $('btn-menu').innerHTML = icon('ellipsis');
    document.querySelector('.brand').innerHTML = `<i>${icon('tree-palm', 22)}</i><span>شجرة البن أحمد</span>`;
    for (const [k, ic, t] of [['news', 'newspaper', 'الأخبار'], ['trips', 'tent-tree', 'الرحلات'], ['photos', 'images', 'الصور']]) { const x = document.querySelector(`.top [data-tab=${k}]`); x.innerHTML = icon(ic, 21); x.setAttribute('aria-label', t); x.title = t; }
    document.querySelector('.dock').innerHTML = NAV.map(([k, i, t]) => `<a href="#${k}" data-tab="${k}">${icon(i, 20)}<span>${t}</span></a>`).join('');
    theme();
    FT.tree = new FT.Tree($('graph'), { onPick: id => (id ? FT.showPerson(id, { still: true }) : select(null)), onAdd: id => FT.personForm({ parent: S.item(id), g: '' }), onEdit: id => FT.personForm({ edit: S.item(id) }) });
    $('btn-edit').onclick = () => (S.role ? leaveEdit() : FT.editDialog());
    $('btn-menu').onclick = menu;
    $('btn-theme').onclick = flip;
    $('btn-find').onclick = () => { document.querySelector('.top').classList.add('finding'); $('q').focus(); };
    $('q').addEventListener('blur', () => document.querySelector('.top').classList.remove('finding'));
    $('ribbon').onclick = e => { if (e.target.closest('[data-x]')) select(null); else if (e.target.closest('[data-o]')) FT.showPerson(FT.sel); };
    addEventListener('hashchange', () => route());
    FT.bindSearch(document.querySelector('.top .find'));
    addEventListener('keydown', e => { if (e.key === '/' && !document.querySelector('dialog[open]') && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { e.preventDefault(); tab === 'home' ? document.querySelector('.hfind input').focus() : $('btn-find').onclick(); } });
  }

  const dark = () => document.documentElement.dataset.theme === 'dark';
  function theme() {
    const b = $('btn-theme'), t = dark() ? 'الوضع الفاتح' : 'الوضع الداكن';
    b.innerHTML = icon(dark() ? 'sun' : 'moon'); b.setAttribute('aria-label', t); b.title = t;
    document.querySelector('meta[name=theme-color]').content = dark() ? '#0F1613' : '#F8F6F2';
  }
  function flip() { document.documentElement.dataset.theme = dark() ? 'light' : 'dark'; try { localStorage.setItem('binahmad.theme', dark() ? 'dark' : 'light'); } catch { /* تخزين محجوب */ } theme(); }

  function route(first) {
    const h = location.hash.slice(1);
    if (h === 'public') return;
    if (h.startsWith('p-')) {
      const id = decodeURIComponent(h.slice(2));
      history.replaceState(null, '', '#tree'); show('tree');
      if (S.fam.get(id)) requestAnimationFrame(() => FT.showPerson(id)); else if (first) FT.toast('هذا الشخص غير موجود في الشجرة.', { bad: true });
      return;
    }
    FT.album = h.startsWith('album-') ? h.slice(6) : null;
    if (FT.album) return show('photos');
    show(!S.fam.root ? 'tree' : VIEWS.includes(h) ? h : 'home');
  }
  function draw() {
    if (!S.fam.root) return;
    if (FT.pages[tab]) FT.pages[tab]($(`v-${tab}`));
    else if (tab === 'list') FT.list.render($('list'));
    else if (KIND[tab]) FT.sections[KIND[tab]]($(`v-${tab}`));
  }
  function show(t) {
    tab = t;
    VIEWS.forEach(k => { $(`v-${k}`).hidden = k !== t; });
    $('app').dataset.tab = t;
    document.querySelectorAll('[data-tab]').forEach(a => (a.dataset.tab === t && a.tagName === 'A' ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
    draw(); dot();
    if (t === 'list' && FT.sel) FT.list.reveal($('list'), FT.sel); else scrollTo(0, 0);
    if (t === 'tree' && FT.sel) requestAnimationFrame(() => FT.tree.focus(FT.sel, { animate: false }));
  }

  // السحابة قبل رفع أي بيانات
  function bare() {
    const el = $('bare'); el.hidden = !!S.fam.root;
    if (el.hidden) return;
    el.innerHTML = `<div class="empty">${icon('cloud', 44)}<h3>الشجرة لم تُرفع بعد</h3>${S.role === 'admin' ? `<p>ارفع بيانات التأسيس لتظهر لجميع أفراد العائلة، أو استورد نسخة احتياطية من القائمة.</p><button class="btn solid">${icon('upload', 18)} رفع بيانات التأسيس</button>` : '<p>يفعّل المشرف العام وضع التحرير ويرفع بيانات التأسيس مرة واحدة.</p>'}</div>`;
    const b = el.querySelector('button');
    if (b) b.onclick = () => FT.form({
      title: 'رفع بيانات التأسيس', submit: 'رفع', cls: 'small',
      fields: [{ name: 'code', label: 'رمز العائلة الأصلي', type: 'password', required: true, cls: 'wide', attrs: ' autocomplete="off"', hint: 'الرمز الذي شُفّر به ملف vault.js.' }],
      onSubmit: async v => { await S.plantSeed(v.code); FT.refresh(); FT.tree.home(); FT.toast('اكتمل رفع الشجرة'); },
    });
  }

  const dot = () => { if (tab === 'news') FT.markNews(); document.querySelector('.top [data-tab=news]').classList.toggle('new', FT.unreadNews()); };

  FT.refresh = () => {
    bare(); dot();
    FT.tree.render(S.fam);
    draw();
    if (FT.sel && !S.fam.get(FT.sel)) select(null); else ribbon();
    FT.refreshProfile();
    const b = $('btn-edit');
    b.classList.toggle('solid', !!S.role);
    b.innerHTML = S.role ? `${icon('lock-open', 18)}<span>${esc(FT.roleName(S.role))}</span>` : `${icon('lock', 18)}<span><i>تفعيل وضع </i>التحرير</span>`;
    b.setAttribute('aria-label', S.role ? `وضع التحرير مفعّل: ${FT.roleName(S.role)}. اضغط للخروج منه` : 'تفعيل وضع التحرير');
  };

  /* ----- اختيار فرد: إضاءة النسب ثم فتح ملفه ----- */
  function select(id) { FT.sel = id; FT.tree.select(id); $('list').querySelectorAll('.lrow').forEach(r => r.classList.toggle('sel', r.parentElement.dataset.row === id)); ribbon(); }
  function ribbon() {
    const p = FT.sel && S.fam.get(FT.sel), r = $('ribbon');
    r.hidden = !p;
    if (p) r.innerHTML = `<button data-o>${esc(S.fam.nasab(p))}</button><button class="btn icon" data-x aria-label="إلغاء التحديد">${icon('x', 18)}</button>`;
  }
  FT.showPerson = (id, { still } = {}) => {
    if (!S.fam.get(id)) return;
    if (tab === 'tree') {
      const wide = innerWidth > 820;
      FT.tree.focus(id, { k: still ? FT.tree.v.k : undefined, inset: wide ? { left: 440 } : { bottom: $('graph').clientHeight * 0.62 } });
    } else if (tab === 'list') FT.list.reveal($('list'), id);
    select(id);
    FT.profile(id);
  };
  const toTree = () => { if (tab !== 'tree') { history.pushState(null, '', '#tree'); show('tree'); } };
  FT.showInTree = id => { FT.sel = null; toTree(); select(id); FT.tree.focus(id, { k: 0.95 }); };

  /* ----- البحث ----- */
  FT.bindSearch = root => {
    const q = root.querySelector('input'), box = root.querySelector('.hits'), key = box.id; let hits = [], at = 0;
    const close = () => { box.hidden = true; q.setAttribute('aria-expanded', 'false'); q.removeAttribute('aria-activedescendant'); };
    const draw = () => {
      box.innerHTML = hits.length ? hits.map((p, i) => `<li id="${key}${i}" role="option" aria-selected="${i === at}" data-i="${i}">${FT.avatar(p, 34)}<div><b>${esc(p.full || p.name)}</b><small>${esc(S.fam.nasab(p))}</small></div></li>`).join('') : '<li class="none">لا يوجد فرد بهذا الاسم. جرّب الاسم الأول فقط.</li>';
      box.hidden = false; q.setAttribute('aria-expanded', 'true'); FT.hydrate(box);
      if (hits.length) q.setAttribute('aria-activedescendant', `${key}${at}`);
    };
    const run = () => { if (!q.value.trim()) return close(); hits = S.fam.search(q.value); at = 0; draw(); };
    const pick = i => { const p = hits[i]; if (!p) return; close(); q.value = ''; q.blur(); if (tab !== 'list') { FT.sel = null; toTree(); } FT.showPerson(p.id); };
    q.addEventListener('input', run); q.addEventListener('focus', run);
    q.addEventListener('keydown', e => {
      if (e.key === 'Escape') return close();
      if (box.hidden) return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (hits.length) { at = (at + (e.key === 'ArrowDown' ? 1 : -1) + hits.length) % hits.length; draw(); } }
      if (e.key === 'Enter') { e.preventDefault(); pick(at); }
    });
    box.addEventListener('pointerdown', e => e.preventDefault());
    box.addEventListener('click', e => { const l = e.target.closest('[data-i]'); if (l) pick(+l.dataset.i); });
    q.addEventListener('blur', close);
  };

  /* ----- وضع التحرير ----- */
  FT.editDialog = () => FT.form({
    title: 'تفعيل وضع التحرير', submit: 'تفعيل', cls: 'small',
    fields: [{ name: 'code', label: 'رمز الفرع أو المشرف', type: 'password', required: true, cls: 'wide', attrs: ' autocomplete="off" autofocus', hint: 'كل رمز يفتح تحرير فرعه فقط.' }],
    onSubmit: async v => {
      const r = await S.unlock(v.code);
      if (!r) throw new FT.AppError('الرمز غير صحيح.');
      FT.refresh(); FT.toast(`يمكنك الآن تحرير: ${r === 'admin' ? 'جميع الفروع' : FT.roleName(r)}`);
    },
  });
  const leaveEdit = () => FT.busy($('btn-edit'), async () => { await S.lock(); FT.refresh(); FT.toast('عدت إلى وضع التصفح'); });

  /* ----- القائمة والإدارة ----- */
  function menu() {
    const f = S.fam, people = f.all(), gens = Math.max(0, ...people.map(p => f.generation(p))), admin = S.role === 'admin', cloud = S.mode === 'cloud';
    const stat = (n, t) => `<div><b>${FT.num(n)}</b><span>${t}</span></div>`;
    let last = ''; try { last = localStorage.getItem('binahmad.last-export') || ''; } catch { /* تخزين محجوب */ }
    const d = FT.open({
      title: 'عن الأرشيف',
      body: `<div class="stats">${stat(people.length, 'فرداً')}${stat(gens, 'أجيال')}${stat(S.list('photo').length, 'صورة')}${stat(S.list('news').length, 'خبراً')}${stat(S.list('trip').length, 'رحلات')}</div>
      <p class="where">${icon(cloud ? 'cloud' : 'hard-drive', 20)}<span>${cloud ? 'الحفظ سحابي: ما يضيفه أي فرع يظهر لبقية العائلة.' : 'الحفظ على هذا الجهاز فقط: ما تضيفه هنا لا يظهر على أجهزة الآخرين حتى يُربط الموقع بالسحابة.'}</span></p>
      ${admin ? `<h4>أدوات المشرف العام</h4><div class="row"><button class="btn" data-m="export">${icon('download', 18)} تصدير نسخة احتياطية</button><button class="btn" data-m="import">${icon('upload', 18)} استيراد نسخة</button>${cloud ? `<button class="btn" data-m="codes">${icon('key-round', 18)} تغيير الرموز</button>` : ''}</div>
      <p class="muted">${last ? `آخر نسخة صُدّرت من هذا الجهاز: ${esc(last)}` : 'لم تُصدّر نسخة احتياطية من هذا الجهاز بعد.'}</p><input type="file" accept=".json,application/json" hidden>` : ''}
      <div class="row">${FT.appButtons()}<button class="btn" data-m="me">${icon('circle-user-round', 18)} ${FT.me() ? `أنا: ${esc(FT.me().name)}` : 'من أنا في الشجرة؟'}</button><button class="btn" data-m="theme">${icon(dark() ? 'sun' : 'moon', 18)} ${dark() ? 'الوضع الفاتح' : 'الوضع الداكن'}</button><button class="btn" data-m="ask">${icon('send', 18)} طلب تعديل</button><button class="btn" data-m="pub">${icon('globe', 18)} الصفحة العامة</button><button class="btn" data-m="guide">${icon('book-open', 18)} دليل الاستخدام</button></div>
      <div class="row end"><button class="btn" data-m="leave">${icon('log-out', 18)} قفل الموقع على هذا الجهاز</button></div>`,
    });
    const file = d.querySelector('input[type=file]');
    d.addEventListener('click', e => {
      const ap = e.target.closest('[data-app]'); if (ap) { d.close(); return FT.appAct(ap); }
      const b = e.target.closest('[data-m]'); if (!b) return;
      const m = b.dataset.m;
      if (m === 'export') FT.busy(b, async () => {
        const { blob, missing } = await S.exportJSON((i, n) => { b.lastChild.textContent = ` جارٍ التجهيز ${i}/${n}`; });
        b.lastChild.textContent = ' تصدير نسخة احتياطية';
        FT.download(blob, `binahmad-${FT.fileDate()}.json`);
        try { localStorage.setItem('binahmad.last-export', FT.fileDate()); } catch { /* تخزين محجوب */ }
        missing ? FT.toast(`صُدّرت النسخة، لكن تعذّر تضمين ${missing} من الملفات.`, { bad: true }) : FT.toast('جُهّزت النسخة الاحتياطية');
      });
      const then = { me: FT.chooseMe, theme: flip, ask: () => FT.askEdit(), guide: FT.guide, pub: () => { location.hash = 'public'; } }[m];
      if (then) { d.close(); then(); }
      if (m === 'import') file.click();
      if (m === 'codes') codes();
      if (m === 'leave') FT.busy(b, async () => { await FT.pushOff(); await S.leave(); location.replace(location.pathname + location.search); location.reload(); });
    });
    if (file) file.onchange = () => FT.busy(d.querySelector('[data-m=import]'), async () => {
      const x = S.parseBackup(await file.files[0].text()); file.value = '';
      const when = x.exportedAt ? ` بتاريخ ${x.exportedAt.slice(0, 10)}` : '';
      if (!(await FT.confirm('استبدال البيانات الحالية؟', `النسخة${when} فيها ${x.people} فرداً. ستحل محل كل البيانات الحالية${cloud ? ' لجميع أفراد العائلة' : ' على هذا الجهاز'}.`, 'استبدال'))) return;
      await S.importBackup(x); d.close(); select(null); FT.refresh(); FT.toast('اكتمل الاستيراد');
    });
  }
  const codes = () => FT.form({
    title: 'تغيير الرموز', cls: 'small',
    fields: [
      { name: 'role', label: 'الرمز', type: 'select', cls: 'wide', options: [['gate', 'رمز العائلة العام'], ['admin', 'المشرف العام'], ...Object.entries(FT.branches).filter(b => b[0] !== 'root')] },
      { name: 'code', label: 'الرمز الجديد', required: true, cls: 'wide', attrs: ' autocomplete="off" minlength="4"', hint: 'كل من دخل بالرمز القديم سيحتاج إلى الرمز الجديد.' },
    ],
    onSubmit: async v => { await S.setCode(v.role, v.code); FT.toast('تغيّر الرمز'); },
  });

  boot();
})();
