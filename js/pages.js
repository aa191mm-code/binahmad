/* الواجهة الرئيسية وصفحات التنقل والفروع والنسب والقرابة. */
window.FT = window.FT || {};
(() => {
  const { esc, icon, g } = FT, S = FT.store, ME = 'binahmad.me';
  const num = FT.num = n => Number(n).toLocaleString('ar-EG', { useGrouping: false });
  const HUES = { amena: '#A8506B', wahab: '#B8622F', hassan: '#2F7D5B', ali: '#2F6690', khamis: '#A67C1A', root: '#6B7A52' };
  const dot = (c, t) => `<span class="mdot" style="--m:${c}">${t}</span>`;
  const branchTag = p => (p.branch && p.branch !== 'root' && FT.branches[p.branch] ? `<span class="pill" style="--m:${HUES[p.branch]}">${esc(FT.branches[p.branch])}</span>` : '');
  const genTag = p => `<span class="pill gen">${icon('layers', 14)} الجيل ${num(S.fam.generation(p))}</span>`;
  const short = p => { const f = S.fam, par = f.get(p.parent); return p.id === f.root.id ? p.full || p.name : par ? `${p.name} ${p.g === 'f' ? 'بنت' : 'بن'} ${par.name}` : p.name; };
  const motherOf = p => { const m = S.fam.get(p.other); return m ? `<span class="mom" style="--m:${FT.momColor(S.fam, p) || 'var(--mut)'}">${g(m, g(p, 'والده', 'والدها'), g(p, 'والدته', 'والدتها'))}: ${esc(m.name)}</span>` : ''; };
  const mercy = p => (p.dead || p.death ? `<span class="pill gen">${g(p, 'رحمه الله', 'رحمها الله')}</span>` : '');
  const sex = p => FT.sexClass(p);
  const byMother = kids => { const out = []; kids.forEach(c => { const o = S.fam.get(c.other), l = out[out.length - 1]; l && l.o === o ? l.l.push(c) : out.push({ o, l: [c] }); }); return out; };
  const blood = () => S.fam.all().filter(p => !p.spouseOf);

  /* ----- «أنا»: اختيار محفوظ على الجهاز فقط ----- */
  FT.me = () => { try { return S.fam?.get(localStorage.getItem(ME)) || null; } catch { return null; } };
  const setMe = id => { try { id ? localStorage.setItem(ME, id) : localStorage.removeItem(ME); } catch { /* تخزين محجوب */ } FT.refresh(); };
  FT.chooseMe = () => FT.pickPerson('من أنت في الشجرة؟', id => { setMe(id); FT.toast(`مرحباً ${S.fam.get(id).name}`); }, FT.me() && { label: 'إلغاء اختياري', fn: () => setMe(null) });

  // نافذة بحث لاختيار شخص
  FT.pickPerson = (title, done, extra) => {
    const d = FT.open({ title, cls: 'small pick', body: `<input type="search" placeholder="ابحث عن اسم…" aria-label="ابحث عن اسم" autocomplete="off" autofocus><ul class="picks"></ul>${extra ? `<button class="btn" data-x>${esc(extra.label)}</button>` : ''}` });
    const q = d.querySelector('input'), ul = d.querySelector('ul');
    const draw = () => {
      const l = q.value.trim() ? S.fam.search(q.value, 30) : S.fam.all().sort((a, b) => S.fam.generation(a) - S.fam.generation(b));
      ul.innerHTML = l.map(p => `<li><button data-id="${esc(p.id)}">${FT.avatar(p, 36)}<span><b>${esc(p.full || p.name)}</b><small>${esc(S.fam.nasab(p))}</small></span></button></li>`).join('') || '<li class="muted">لا يوجد فرد بهذا الاسم.</li>';
      FT.hydrate(ul);
    };
    q.oninput = draw; draw();
    d.addEventListener('click', e => {
      const b = e.target.closest('[data-id]');
      if (b) { d.close(); done(b.dataset.id); }
      if (e.target.closest('[data-x]')) { d.close(); extra.fn(); }
    });
  };

  const head = FT.phead = (pill, title, lead, ic) => `<div class="phead"><span class="badge">${ic ? icon(ic, 18) : ''}${pill}</span>${title ? `<h2>${title}</h2>` : ''}<p>${lead}</p></div>`;
  const goPage = (tab, id) => { if (tab === 'browse') cur.browse = id; if (tab === 'nasab') cur.nasab = id; if (tab === 'kin') { cur.a = id; cur.b = null; } if (location.hash === `#${tab}`) FT.refresh(); else location.hash = tab; };
  FT.goPage = goPage;
  const cur = { browse: null, nasab: null, a: null, b: null, open: new Set() };
  const valid = id => (id && S.fam.get(id)) || null;

  /* ----- الرئيسية ----- */
  function home(host) {
    if (host.contains(document.activeElement) && document.activeElement.value) return; // لا نقطع الكتابة عند تحديث لحظي
    const f = S.fam, me = FT.me(), all = f.all(), kin = blood();
    const base = me && (me.spouseOf ? f.get(me.spouseOf) : me);
    const tile = (tab, ic, t) => `<a class="tile" href="#${tab}">${icon(ic, 22)}<span>${t}</span></a>`;
    const act = (a, ic, t) => `<button class="tile" data-me="${a}">${icon(ic, 20)}<span>${t}</span></button>`;
    const st = (n, t) => `<div class="tile"><b>${num(n)}</b><span>${t}</span></div>`;
    const top = sx => { const c = new Map(); kin.filter(p => p.g === sx).forEach(p => c.set(p.name, (c.get(p.name) || 0) + 1)); return [...c].sort((a, b) => b[1] - a[1])[0]; };
    const [tm, tw] = [top('m'), top('f')];
    const stat = (ic, n, t) => `<div class="stat">${icon(ic, 22)}<b>${n}</b><span>${t}</span></div>`;
    const kids = me ? (me.spouseOf ? f.children(me.spouseOf).filter(c => c.other === me.id) : f.children(me.id)).length : 0;
    const heads = Object.keys(FT.branches).filter(k => k !== 'root' && f.get(k));
    host.innerHTML = `<div class="hero"><div class="hero-in">
        ${icon('tree-palm', 46)}<h1>شجرة عائلة البن أحمد</h1><i class="rule"></i>
        <div class="mecard">${me ? `<div class="me-top">${FT.avatar(me, 46)}<div><b>${esc(short(me))}</b><p>${branchTag(me)}${genTag(me)}</p></div><button class="btn mini" data-me="change">تغيير</button></div>
          <div class="tiles">${st(kids, 'الأبناء')}${me.spouseOf ? '' : st(f.line(base).length - 1, 'الأجداد') + st(f.children(base.parent).filter(x => x.id !== base.id).length, 'الإخوة')}</div>
          <div class="tiles">${act('nasab', 'scroll-text', 'نسبي')}${act('kin', 'scale', 'قرابة')}${act('file', 'user', 'ملفي')}</div>`
        : `<button class="me-ask" data-me="change">${icon('circle-user-round', 30)}<span><b>من أنت في الشجرة؟</b><small>اختر اسمك ليظهر نسبك وقرابتك مباشرة.</small></span></button>`}</div>
        <nav class="tiles four three" aria-label="أقسام الموقع">${tile('tree', 'map', 'الشجرة')}${tile('nasab', 'scroll-text', 'النسب')}${tile('kin', 'scale', 'القرابة')}${tile('browse', 'compass', 'التنقل')}${tile('branches', 'git-fork', 'الفروع')}${tile('list', 'menu', 'القائمة')}${tile('news', 'newspaper', 'الأخبار')}${tile('trips', 'tent-tree', 'الرحلات')}${tile('photos', 'images', 'الصور')}</nav>
        <div class="find hfind"><span class="find-ic">${icon('search', 18)}</span><input type="search" placeholder="ابحث عن أي فرد في العائلة…" autocomplete="off" role="combobox" aria-expanded="false" aria-controls="hhits" aria-autocomplete="list" aria-label="ابحث عن أي فرد في العائلة"><ul id="hhits" class="hits" role="listbox" hidden></ul></div>
      </div></div>
      <div class="appband" data-appcard hidden></div>
      <section class="band tripband" hidden></section>
      <section class="band">${head('ركائز العائلة', 'فروع العائلة الرئيسية', 'الفروع التي تتكون منها شجرة عائلة البن أحمد')}
        <div class="pillars">${heads.map(k => { const p = f.get(k), n = all.filter(x => x.branch === k).length; return `<article style="--m:${HUES[k]}"><span class="shield">${icon('shield', 26)}</span><h3>${esc(short(p))}</h3><p>${icon('users', 16)} ${FT.count(n, 'فرد واحد', 'فردان', 'أفراد', 'فرداً')}</p><button class="btn" data-branch="${k}">${icon('tree-palm', 17)} تصفح الفرع</button></article>`; }).join('')}</div>
        <a class="btn solid big" href="#tree">${icon('tree-palm', 20)} تصفح كامل الشجرة</a></section>
      <section class="band">${head('العائلة بالأرقام', '', '')}<div class="nums">${stat('users', num(all.length), 'إجمالي الأفراد')}${stat('layers', num(Math.max(0, ...all.map(p => f.generation(p)))), 'عدد الأجيال')}${stat('user', num(kin.filter(p => p.g === 'm').length), 'الأبناء (ذكور)')}${stat('circle-user-round', num(kin.filter(p => p.g === 'f').length), 'البنات (إناث)')}${tm?.[1] > 1 ? stat('crown', `${num(tm[1])} ${tm[1] > 10 ? 'مرة' : 'مرات'}`, `أكثر اسم للذكور: ${esc(tm[0])}`) : ''}${tw?.[1] > 1 ? stat('crown', `${num(tw[1])} ${tw[1] > 10 ? 'مرة' : 'مرات'}`, `أكثر اسم للإناث: ${esc(tw[0])}`) : ''}</div></section>
      ${f.root.bio || S.can('root') ? `<section class="band">${head('عن العائلة', 'جذور ممتدة عبر الأجيال', '')}<div class="about">${f.root.bio ? esc(f.root.bio) : 'لم تُكتب قصة العائلة بعد. اكتبها في «النبذة والسيرة» من ملف الجد المؤسس وستظهر هنا.'}</div>${S.can('root') ? `<button class="btn" data-about>${icon('pencil', 17)} ${f.root.bio ? 'تعديل' : 'كتابة'} قصة العائلة</button>` : ''}</section>` : ''}
      <footer class="foot"><p>شجرة البن أحمد، حفظ الإرث للأجيال القادمة</p><div><button data-ask>${icon('send', 17)} أرسل طلب تعديل</button><button data-guide>${icon('book-open', 17)} دليل الاستخدام</button></div></footer>`;
    FT.hydrate(host); FT.appCard(host.querySelector('[data-appcard]')); FT.tripBand(host, host.querySelector('.tripband'));
    FT.bindSearch(host.querySelector('.hfind'));
    host.onclick = e => {
      const m = e.target.closest('[data-me]')?.dataset.me, b = e.target.closest('[data-branch]');
      if (m === 'change') FT.chooseMe();
      if (m === 'nasab') goPage('nasab', base.id);
      if (m === 'kin') goPage('kin', me.id);
      if (m === 'file') FT.showPerson(me.id);
      if (b) FT.showInTree(b.dataset.branch);
      if (e.target.closest('[data-about]')) FT.personForm({ edit: S.item(f.root.id) });
      if (e.target.closest('[data-ask]')) FT.askEdit();
      if (e.target.closest('[data-guide]')) FT.guide();
    };
  }
  FT.askEdit = p => FT.form({
    title: 'طلب تعديل', submit: 'إرسال عبر واتساب', cls: 'small',
    fields: [{ name: 'text', label: 'ما الذي يحتاج إلى تعديل؟', type: 'area', required: true, cls: 'wide', value: p ? `${S.fam.nasab(p)}: ` : '', hint: 'يفتح واتساب لتختار المشرف وترسل له الطلب.' }],
    onSubmit: v => { if (!v.text) throw new FT.AppError('اكتب الطلب أولاً.'); window.open(`https://wa.me/?text=${encodeURIComponent(`طلب تعديل في شجرة العائلة:\n${v.text}`)}`, '_blank', 'noopener'); },
  });
  FT.guide = () => FT.open({ title: 'دليل الاستخدام', body: `<dl class="guide">${[['map', 'الشجرة', 'الشجرة كاملة. اسحب للتنقل، وقرّب بإصبعين، واضغط أي بطاقة لفتح ملف صاحبها.'], ['compass', 'التنقل', 'شخص واحد في كل مرة: والده فوقه، وإخوته على جانبيه، وأبناؤه تحته.'], ['git-fork', 'الفروع', 'أعداد كل فرع وأجياله وأفراده.'], ['scroll-text', 'النسب', 'السلسلة من أي شخص حتى الجد المؤسس.'], ['scale', 'القرابة', 'اختر شخصين لتعرف ما يربطهما.'], ['menu', 'القائمة', 'العائلة مرتبة تحت بعضها، مناسبة للجوال.'], ['tent-tree', 'الرحلات', 'موعد الرحلة القادمة وإعلانها، وبعدها صورها.'], ['images', 'الصور', 'ألبومات، ولكل رحلة ألبومها. أنشئ ألبوماً ثم ارفع صوره من داخله.'], ['globe', 'الصفحة العامة', 'يراها أي شخص بدون رمز، وفيها فقط الأخبار والرحلات التي يختار المحرر إظهارها.'], ['smartphone', 'التطبيق والإشعارات', 'من قائمة ⋯ ثبّت الموقع كتطبيق، وفعّل الإشعارات ليصلك كل خبر ورحلة.'], ['lock', 'التحرير', 'أدخل رمز فرعك لتظهر أزرار الإضافة والتعديل على البطاقات.']].map(([i, t, x]) => `<div>${icon(i, 22)}<dt>${t}</dt><dd>${x}</dd></div>`).join('')}</dl>` });

  /* ----- تنقل ----- */
  function browse(host) {
    const f = S.fam, m = FT.me(), p = valid(cur.browse) || (m && (m.spouseOf ? f.get(m.spouseOf) : m)) || f.root;
    cur.browse = p.id;
    const line = f.line(p).reverse(), par = f.get(p.parent), sib = par ? f.children(par.id) : [p], i = sib.findIndex(x => x.id === p.id), kids = f.children(p.id), mates = f.spouses(p.id);
    host.innerHTML = `<div class="wrap"><nav class="crumbs" aria-label="سلسلة النسب">${line.map(x => `<button data-b="${esc(x.id)}"${x === p ? ' aria-current="true"' : ''}>${esc(short(x))}</button>`).join(icon('chevron-left', 15))}</nav>
      ${par ? `<button class="bcard up" data-b="${esc(par.id)}">${FT.avatar(par, 42)}<span><b>${esc(short(par))}</b><span class="tagline">${branchTag(par)}${mercy(par)}</span></span><small>${icon('chevron-up', 16)} ${g(par, 'الأب', 'الأم')}</small></button>` : ''}
      <article class="bcard now ${sex(p)}" style="--m:${HUES[p.branch] || HUES.root}">
        ${sib.length > 1 ? `<button class="arrow r" data-b="${esc(sib[(i - 1 + sib.length) % sib.length].id)}" aria-label="الأخ السابق">${icon('chevron-right', 22)}</button><button class="arrow l" data-b="${esc(sib[(i + 1) % sib.length].id)}" aria-label="الأخ التالي">${icon('chevron-left', 22)}</button>` : ''}
        ${FT.avatar(p, 74)}<div><h2>${esc(short(p))}</h2><p class="tagline">${branchTag(p)}${genTag(p)}${mercy(p)}</p>${motherOf(p) ? `<p>${motherOf(p)}</p>` : ''}
        ${mates.length ? `<p class="tagline">${mates.map(x => `<button class="chip" data-p="${esc(x.id)}">${icon('ring', 16)}${esc(x.name)}</button>`).join('')}</p>` : ''}
        <div class="row"><button class="btn" data-p="${esc(p.id)}">${icon('user', 17)} الملف الشخصي</button><button class="btn" data-t="${esc(p.id)}">${icon('map', 17)} في الشجرة</button>${S.can(p.branch) ? `<button class="btn" data-ed="${esc(p.id)}">${icon('pencil', 17)} تعديل</button>` : ''}</div></div>
        ${sib.length > 1 ? `<div class="dots" aria-hidden="true">${sib.map(x => `<i${x === p ? ' class="on"' : ''}></i>`).join('')}</div>` : ''}</article>
      <h3 class="sub">الأبناء ${kids.length ? `<span class="pill gen">${num(kids.length)}</span>` : ''}${S.can(p.branch) ? `<button class="btn mini" data-add="${esc(p.id)}">${icon('plus', 16)} إضافة</button>` : ''}</h3>
      ${kids.length ? byMother(kids).map(x => `${x.o ? `<p class="grp">${dot(FT.momColor(f, x.l[0]), `${g(x.o, 'أبناء', 'أبناء')} ${esc(x.o.name)}`)}</p>` : ''}<div class="kids">${x.l.map(c => { const n = f.children(c.id).length; return `<button class="kid ${sex(c)}" style="--m:${FT.momColor(f, c) || 'transparent'}" data-b="${esc(c.id)}">${FT.avatar(c, 36)}<span><b>${esc(short(c))}</b><small>${n ? `${g(c, 'له', 'لها')} ${FT.count(n, 'ابن واحد', 'اثنان', 'أبناء', 'ابناً')}` : c.kunya ? esc(c.kunya) : 'لا أبناء مسجلون'}</small></span></button>`; }).join('')}</div>`).join('') : '<p class="none">لا يوجد أبناء مسجلون</p>'}</div>`;
    FT.hydrate(host);
    host.onclick = e => {
      const q = k => e.target.closest(`[data-${k}]`)?.dataset[k];
      if (q('p')) FT.showPerson(q('p')); else if (q('t')) FT.showInTree(q('t')); else if (q('ed')) FT.personForm({ edit: S.item(q('ed')) });
      else if (q('add')) FT.personForm({ parent: S.item(q('add')), g: '' });
      else if (q('b')) { cur.browse = q('b'); browse(host); scrollTo(0, 0); }
    };
  }

  /* ----- فروع ----- */
  function branches(host) {
    const f = S.fam, all = f.all();
    host.innerHTML = `<div class="wrap">${head('ركائز العائلة', 'فروع العائلة', 'اضغط على أي فرع لعرض أرقامه وأفراده', 'git-fork')}<div class="blist">${Object.keys(FT.branches).filter(k => k !== 'root' && f.get(k)).map(k => {
      const h = f.get(k), l = all.filter(p => p.branch === k), open = cur.open.has(k), own = l.filter(p => !p.spouseOf);
      const m = own.filter(p => p.g === 'm').length, w = own.filter(p => p.g === 'f').length, pc = n => Math.round((n / (m + w || 1)) * 100);
      const gens = new Map(); own.forEach(p => { const n = f.generation(p) - f.generation(h) + 1; gens.set(n, [...(gens.get(n) || []), p]); });
      const bar = (t, n, c) => `<div class="bar"><span>${t}</span><i><u class="${c}" style="width:${pc(n)}%"></u></i><b>${num(n)}</b></div>`;
      return `<article class="branch" style="--m:${HUES[k]}"><button class="bhead" data-k="${k}" aria-expanded="${open}">${FT.avatar(h, 46)}<span><b>${esc(short(h))}</b><small>${FT.count(l.length, 'فرد واحد', 'فردان', 'أفراد', 'فرداً')}، ${FT.count(gens.size, 'جيل واحد', 'جيلان', 'أجيال', 'جيلاً')}</small></span>${icon('chevron-down', 20)}</button>
        ${open ? `<div class="bbody"><h4>توزيع الجنس</h4>${bar('ذكور', m, 'm')}${bar('إناث', w, 'f')}<h4>الأجيال</h4>${[...gens].sort((a, b) => a[0] - b[0]).map(([n, ps]) => `<div class="genrow"><span class="pill gen">${n === 1 ? 'رأس الفرع' : n === 2 ? 'الأبناء' : n === 3 ? 'الأحفاد' : `الجيل ${num(n)}`}</span><div class="chips">${ps.map(p => `<button class="chip ${sex(p)}" data-p="${esc(p.id)}">${esc(p.name)}</button>`).join('')}</div></div>`).join('')}
          <div class="row"><button class="btn solid" data-t="${k}">${icon('map', 17)} في الشجرة</button><button class="btn" data-b="${k}">${icon('compass', 17)} تنقل في الفرع</button></div></div>` : ''}</article>`;
    }).join('')}</div></div>`;
    FT.hydrate(host);
    host.onclick = e => {
      const q = k => e.target.closest(`[data-${k}]`)?.dataset[k], k = q('k');
      if (k) { cur.open.has(k) ? cur.open.delete(k) : cur.open.add(k); branches(host); host.querySelector(`[data-k="${k}"]`).focus({ preventScroll: true }); }
      if (q('p')) FT.showPerson(q('p')); if (q('t')) FT.showInTree(q('t')); if (q('b')) goPage('browse', q('b'));
    };
  }

  /* ----- نسب ----- */
  function nasab(host) {
    const f = S.fam, m = FT.me(), p = valid(cur.nasab) || (m && (m.spouseOf ? f.get(m.spouseOf) : m));
    if (!p) host.innerHTML = `<div class="wrap narrow panel">${head('سلسلة النسب', 'نسب من؟', 'اختر شخصاً لعرض سلسلته حتى الجد المؤسس', 'scroll-text')}<button class="btn solid big" data-pick>${icon('search', 18)} اختر شخصاً</button></div>`;
    else {
      const base = p.spouseOf ? f.get(p.spouseOf) : p, line = f.line(base);
      host.innerHTML = `<div class="wrap narrow panel">${head('سلسلة النسب', `نسب ${esc(short(base))}`, `من ${esc(base.name)} إلى الجد المؤسس: ${FT.count(line.length, 'جيل واحد', 'جيلان', 'أجيال', 'جيلاً')}`, 'scroll-text')}
        <p class="full-nasab">${esc(f.nasab(base))}</p><div class="row mid"><button class="btn" data-share>${icon('share-2', 17)} شارك النسب</button><button class="btn" data-pick>${icon('user-round-search', 17)} شخص آخر</button></div>
        <ol class="line">${line.map((x, i) => { const kids = f.children(x.id), ms = f.spouses(x.id); return `<li class="${i ? '' : 'first'}"><article class="${sex(x)}"><button class="lwho" data-p="${esc(x.id)}">${FT.avatar(x, 46)}<span><b>${esc(short(x))}</b><span class="tagline">${branchTag(x)}${genTag(x)}${mercy(x)}</span></span></button>
          ${motherOf(x) ? `<p>${motherOf(x)}</p>` : ''}${x.birth ? `<p class="muted">${icon('calendar', 16)} ${esc(x.birth)}</p>` : ''}${ms.length ? `<p>${icon('ring', 17)} ${ms.map(s => esc(s.name)).join('، ')}</p>` : ''}
          ${kids.length ? byMother(kids).map(k => `${k.o && ms.length > 1 ? dot(FT.momColor(f, k.l[0]), `أبناء ${esc(k.o.name)}`) : ''}<div class="chips">${k.l.map(c => `<button class="chip${line.includes(c) ? ' on' : ''}" data-p="${esc(c.id)}">${esc(c.name)}</button>`).join('')}</div>`).join('') : ''}</article></li>`; }).join('')}</ol></div>`;
      FT.hydrate(host);
    }
    host.onclick = e => {
      if (e.target.closest('[data-pick]')) FT.pickPerson('نسب من؟', id => { const x = f.get(id); cur.nasab = x.spouseOf || id; nasab(host); });
      const q = e.target.closest('[data-p]'); if (q) FT.showPerson(q.dataset.p);
      if (e.target.closest('[data-share]')) FT.share(f.nasab(p.spouseOf ? f.get(p.spouseOf) : p));
    };
  }
  FT.share = text => { if (navigator.share) navigator.share({ text }).catch(() => {}); else window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener'); };

  /* ----- قرابة ----- */
  function kin(host) {
    const f = S.fam, a = valid(cur.a) || (!cur.b && FT.me()) || null, b = valid(cur.b);
    if (a) cur.a = a.id;
    const slot = (k, p, t) => `<div class="slot"><p class="muted">${icon('user', 18)} ${t}</p>${p ? `<button class="picked ${sex(p)}" data-s="${k}">${FT.avatar(p, 48)}<span><b>${esc(p.spouseOf ? p.name : short(p))}</b><span class="tagline">${branchTag(p)}${genTag(p)}</span><small>تغيير</small></span></button>` : `<button class="ask" data-s="${k}">${icon('search', 18)} ابحث عن شخص…</button>`}</div>`;
    const col = (l, top) => `<ol>${l.filter(p => p.id !== top?.id).reverse().map(p => `<li class="${sex(p)}">${esc(p.name)}</li>`).join('')}</ol>`;
    let res = '';
    if (a && b) {
      const r = f.relation(a, b);
      res = `<div class="kin" aria-live="polite">${!r ? '<p>لا توجد صلة مسجلة بينهما في الشجرة.</p>' : `<p class="kin-text">${esc(r.text)}</p>${r.top && r.a.length + r.b.length > 2 ? `<div class="kin-top">${esc(r.top.name)}</div><div class="kin-cols">${col(r.a, r.top)}${col(r.b, r.top)}</div>` : ''}<button class="btn" data-share>${icon('share-2', 17)} مشاركة</button>`}</div>`;
      host.dataset.text = r?.text || '';
    }
    host.innerHTML = `<div class="wrap narrow panel">${head('حاسبة القرابة', 'ما صلة القرابة بينهما؟', 'اكتشف صلة القرابة بين أي فردين في العائلة', 'scale')}${slot('a', a, 'الشخص الأول')}<button class="btn swap" data-swap${a || b ? '' : ' disabled'}>${icon('arrow-left-right', 17)} تبديل</button>${slot('b', b, 'الشخص الثاني')}${res}</div>`;
    FT.hydrate(host);
    host.onclick = e => {
      const s = e.target.closest('[data-s]')?.dataset.s;
      if (s) FT.pickPerson(s === 'a' ? 'الشخص الأول' : 'الشخص الثاني', id => { cur[s] = id; kin(host); });
      if (e.target.closest('[data-swap]')) { [cur.a, cur.b] = [cur.b, cur.a]; kin(host); }
      if (e.target.closest('[data-share]')) FT.share(host.dataset.text);
    };
  }

  FT.pages = { home, browse, branches, nasab, kin };
  FT.hues = HUES;
})();
