/* نقطة البداية: البوابة، التنقل، البحث، وضع التحرير، وقائمة الإدارة. */
(() => {
  const { esc, icon } = FT, S = FT.store, $ = id => document.getElementById(id);
  const TABS = [['tree', 'network', 'الشجرة'], ['news', 'newspaper', 'الأخبار'], ['photos', 'images', 'الصور']];
  const KIND = { photos: 'photo', news: 'news' };
  let tab = 'tree', mode = 'graph', started = false;
  FT.sel = null;

  /* ----- رسم شاشة الدخول: جذر واحد يتفرع ----- */
  function gateArt() {
    const svg = $('gate-art'), W = 1200, H = 900, out = [], dots = [];
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('preserveAspectRatio', 'xMidYMax slice');
    let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const grow = (x, y, a, len, w, n) => {
      const x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len, b = (rnd() - 0.5) * len * 0.35;
      out.push(`<path d="M${x.toFixed(1)} ${y.toFixed(1)}Q${(x + (x2 - x) / 2 + b).toFixed(1)} ${(y + (y2 - y) / 2).toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}" stroke-width="${w.toFixed(1)}" style="--d:${(7 - n) * 0.16}s"/>`);
      if (n <= 2) dots.push(`<circle cx="${x2.toFixed(1)}" cy="${y2.toFixed(1)}" r="${n === 0 ? 5 + rnd() * 7 : 4}" style="--d:${1 + rnd()}s"/>`);
      if (!n) return;
      const k = n === 6 ? 5 : n > 3 ? 2 : rnd() > 0.35 ? 2 : 3, spread = n === 6 ? 2.3 : 0.95;
      for (let i = 0; i < k; i++) grow(x2, y2, Math.min(-0.12, Math.max(-Math.PI + 0.12, a + spread * (i / (k - 1) - 0.5) + (rnd() - 0.5) * 0.2)), len * (n === 6 ? 0.8 : 0.72 + rnd() * 0.14), w * 0.62, n - 1);
    };
    grow(W / 2, H + 10, -Math.PI / 2, 230, 26, 6);
    svg.innerHTML = `<defs><linearGradient id="gs" gradientUnits="userSpaceOnUse" x1="0" y1="${H}" x2="0" y2="0"><stop stop-color="#94A3B8"/><stop offset=".55" stop-color="#CBD5E1"/><stop offset="1" stop-color="#E2E8F0"/></linearGradient></defs><g class="limbs">${out.join('')}</g><g class="buds">${dots.join('')}</g>`;
  }

  /* ----- البوابة ----- */
  async function boot() {
    gateArt();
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
    $('gate').classList.add('ready');
    if (matchMedia('(hover: hover)').matches) $('gate-code').focus();
  }

  function start() {
    $('gate').hidden = true; $('app').hidden = false;
    if (!started) { started = true; chrome(); S.watch(FT.refresh); }
    FT.refresh();
    route(true);
  }

  /* ----- الهيكل الثابت ----- */
  function chrome() {
    document.querySelector('.find-ic').innerHTML = icon('search', 18);
    $('btn-menu').innerHTML = icon('ellipsis');
    $('btn-kin').innerHTML = `${icon('git-compare-arrows', 18)} صلة القرابة`;
    const [gB, lB] = document.querySelectorAll('.seg button');
    gB.innerHTML = `${icon('network', 18)} رسم`; lB.innerHTML = `${icon('list-tree', 18)} قائمة`;
    document.querySelector('.dock').innerHTML = TABS.map(([k, i, t]) => `<a href="#${k}" data-tab="${k}">${icon(i, 22)}<span>${t}</span></a>`).join('');
    try { mode = localStorage.getItem('binahmad.view') || 'graph'; } catch { /* تخزين محجوب */ }

    FT.tree = new FT.Tree($('graph'), { onPick: id => (id ? FT.showPerson(id, { still: true }) : select(null)), onAdd: id => FT.personForm({ parent: S.item(id), g: '' }), onEdit: id => FT.personForm({ edit: S.item(id) }) });
    document.querySelector('.seg').onclick = e => { const b = e.target.closest('[data-mode]'); if (b) setMode(b.dataset.mode); };
    $('btn-kin').onclick = () => FT.kinDialog(FT.sel);
    $('btn-edit').onclick = () => (S.role ? leaveEdit() : FT.editDialog());
    $('btn-menu').onclick = menu;
    $('ribbon').onclick = e => { if (e.target.closest('[data-x]')) select(null); else if (e.target.closest('[data-o]')) FT.showPerson(FT.sel); };
    addEventListener('hashchange', () => route());
    bindSearch();
    setMode(mode);
  }

  function setMode(m) {
    mode = m;
    try { localStorage.setItem('binahmad.view', m); } catch { /* تخزين محجوب */ }
    document.querySelectorAll('.seg button').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === m));
    $('graph').hidden = m !== 'graph'; $('list').hidden = m !== 'list';
    if (FT.sel && S.fam) { if (m === 'list') FT.list.reveal($('list'), FT.sel); else requestAnimationFrame(() => FT.tree.focus(FT.sel, { animate: false })); }
  }

  function route(first) {
    const h = location.hash.slice(1);
    if (h.startsWith('p-')) {
      const id = decodeURIComponent(h.slice(2));
      history.replaceState(null, '', '#tree'); show('tree');
      if (S.fam.get(id)) requestAnimationFrame(() => FT.showPerson(id)); else if (first) FT.toast('هذا الشخص غير موجود في الشجرة.', { bad: true });
      return;
    }
    show(TABS.some(t => t[0] === h) ? h : 'tree');
  }
  function show(t) {
    tab = t;
    TABS.forEach(([k]) => { $(`v-${k}`).hidden = k !== t; });
    document.querySelectorAll('.dock a').forEach(a => (a.dataset.tab === t ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
    if (KIND[t]) FT.sections[KIND[t]]($(`v-${t}`));
    dot();
    if (t !== 'tree') scrollTo(0, 0);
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

  const dot = () => { if (tab === 'news') FT.markNews(); document.querySelector('[data-tab=news]').classList.toggle('new', FT.unreadNews()); };

  FT.refresh = () => {
    bare(); dot();
    FT.tree.render(S.fam);
    FT.list.render($('list'));
    if (KIND[tab]) FT.sections[KIND[tab]]($(`v-${tab}`));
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
    if (tab !== 'tree') { history.replaceState(null, '', '#tree'); show('tree'); }
    if (mode === 'graph') {
      const wide = innerWidth > 820;
      FT.tree.focus(id, { k: still ? FT.tree.v.k : undefined, inset: wide ? { left: 440 } : { bottom: $('graph').clientHeight * 0.62 } });
    } else FT.list.reveal($('list'), id);
    select(id);
    FT.profile(id);
  };

  /* ----- البحث ----- */
  function bindSearch() {
    const q = $('q'), box = $('hits'); let hits = [], at = 0;
    const close = () => { box.hidden = true; q.setAttribute('aria-expanded', 'false'); q.removeAttribute('aria-activedescendant'); };
    const draw = () => {
      box.innerHTML = hits.length ? hits.map((p, i) => `<li id="hit${i}" role="option" aria-selected="${i === at}" data-i="${i}">${FT.avatar(p, 34)}<div><b>${esc(p.full || p.name)}</b><small>${esc(S.fam.nasab(p))}</small></div></li>`).join('') : '<li class="none">لا يوجد فرد بهذا الاسم. جرّب الاسم الأول فقط.</li>';
      box.hidden = false; q.setAttribute('aria-expanded', 'true'); FT.hydrate(box);
      if (hits.length) q.setAttribute('aria-activedescendant', `hit${at}`);
    };
    const run = () => { if (!q.value.trim()) return close(); hits = S.fam.search(q.value); at = 0; draw(); };
    const pick = i => { const p = hits[i]; if (!p) return; close(); q.value = ''; q.blur(); FT.showPerson(p.id); };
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
    addEventListener('keydown', e => { if (e.key === '/' && !document.querySelector('dialog[open]') && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { e.preventDefault(); q.focus(); } });
  }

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
    const stat = (n, t) => `<div><b>${n}</b><span>${t}</span></div>`;
    let last = ''; try { last = localStorage.getItem('binahmad.last-export') || ''; } catch { /* تخزين محجوب */ }
    const d = FT.open({
      title: 'عن الأرشيف',
      body: `<div class="stats">${stat(people.length, 'فرداً')}${stat(gens, 'أجيال')}${stat(S.list('photo').length, 'صورة')}${stat(S.list('news').length, 'خبراً')}</div>
      <p class="where">${icon(cloud ? 'cloud' : 'hard-drive', 20)}<span>${cloud ? 'الحفظ سحابي: ما يضيفه أي فرع يظهر لبقية العائلة.' : 'الحفظ على هذا الجهاز فقط: ما تضيفه هنا لا يظهر على أجهزة الآخرين حتى يُربط الموقع بالسحابة.'}</span></p>
      ${admin ? `<h4>أدوات المشرف العام</h4><div class="row"><button class="btn" data-m="export">${icon('download', 18)} تصدير نسخة احتياطية</button><button class="btn" data-m="import">${icon('upload', 18)} استيراد نسخة</button>${cloud ? `<button class="btn" data-m="codes">${icon('key-round', 18)} تغيير الرموز</button>` : ''}</div>
      <p class="muted">${last ? `آخر نسخة صُدّرت من هذا الجهاز: ${esc(last)}` : 'لم تُصدّر نسخة احتياطية من هذا الجهاز بعد.'}</p><input type="file" accept=".json,application/json" hidden>` : ''}
      <div class="row end"><button class="btn" data-m="leave">${icon('log-out', 18)} قفل الموقع على هذا الجهاز</button></div>`,
    });
    const file = d.querySelector('input[type=file]');
    d.addEventListener('click', e => {
      const b = e.target.closest('[data-m]'); if (!b) return;
      const m = b.dataset.m;
      if (m === 'export') FT.busy(b, async () => {
        const { blob, missing } = await S.exportJSON((i, n) => { b.lastChild.textContent = ` جارٍ التجهيز ${i}/${n}`; });
        b.lastChild.textContent = ' تصدير نسخة احتياطية';
        FT.download(blob, `binahmad-${FT.fileDate()}.json`);
        try { localStorage.setItem('binahmad.last-export', FT.fileDate()); } catch { /* تخزين محجوب */ }
        missing ? FT.toast(`صُدّرت النسخة، لكن تعذّر تضمين ${missing} من الملفات.`, { bad: true }) : FT.toast('جُهّزت النسخة الاحتياطية');
      });
      if (m === 'import') file.click();
      if (m === 'codes') codes();
      if (m === 'leave') FT.busy(b, async () => { await S.leave(); location.replace(location.pathname + location.search); location.reload(); });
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
