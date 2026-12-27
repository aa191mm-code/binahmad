/* التطبيق على الجوال: التثبيت والإشعارات. */
window.FT = window.FT || {};
(() => {
  const { icon } = FT, S = FT.store, HIDE = 'binahmad.app-card';
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const inside = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const canPush = () => S.mode === 'cloud' && !!FT.config.pushKey && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  let ask = null, reg = null, sub = null, done = false;

  addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e; redraw(); });
  addEventListener('appinstalled', () => { ask = null; done = true; redraw(); FT.toast('ثُبّت التطبيق على جهازك'); });
  if ('serviceWorker' in navigator && document.querySelector('link[rel=manifest]')) {
    navigator.serviceWorker.addEventListener('message', e => { if (/^#[a-z]+$/.test(e.data?.go || '')) location.hash = e.data.go; });
    reg = navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).catch(e => { console.warn(e); return null; });
  }
  const redraw = () => document.querySelectorAll('[data-appcard]').forEach(FT.appCard);

  /* ----- التثبيت ----- */
  const step = (n, ic, t) => `<li><i>${FT.num(n)}</i><span>${t}</span><b class="key">${icon(ic, 24)}</b></li>`;
  const guide = why => FT.open({ title: 'ثبّت التطبيق', cls: 'small', body: `${why ? `<p class="where">${icon('bell', 20)}<span>${why}</span></p>` : ''}<ol class="steps">${ios
    ? step(1, 'share', 'افتح الموقع في <b>Safari</b> واضغط زر المشاركة') + step(2, 'square-plus', 'انزل واختر <b>إضافة إلى الشاشة الرئيسية</b>') + step(3, 'check', 'اضغط <b>إضافة</b>، ثم افتح التطبيق من أيقونة النخلة')
    : step(1, 'ellipsis-vertical', 'افتح الموقع في <b>Chrome</b> واضغط النقاط الثلاث') + step(2, 'smartphone', 'اختر <b>تثبيت التطبيق</b> أو <b>إضافة إلى الشاشة الرئيسية</b>') + step(3, 'check', 'وافق، ثم افتح التطبيق من أيقونة النخلة')}</ol>
    <p class="muted">أول مرة يطلب التطبيق رمز العائلة، ثم يتذكره.</p>` });
  FT.install = async () => {
    if (!ask) return guide();
    const e = ask; ask = null; await e.prompt(); await e.userChoice; redraw();
  };

  /* ----- الإشعارات ----- */
  const bytes = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(s.length / 4) * 4, '=')), c => c.charCodeAt(0));
  const push = async () => { const r = await reg; if (!r) throw new FT.AppError('هذا المتصفح لا يدعم الإشعارات.'); return r.pushManager; };
  async function turnOn() {
    if (ios && !inside()) return guide('على الآيفون تعمل الإشعارات من التطبيق المثبّت فقط. ثبّته أولاً، ثم فعّلها من داخله.');
    if (!canPush()) throw new FT.AppError(ios ? 'الإشعارات تحتاج iOS 16.4 أو أحدث. حدّث الجهاز ثم حاول مجدداً.' : 'هذا المتصفح لا يدعم الإشعارات. جرّب Chrome.');
    const p = await Notification.requestPermission();
    if (p === 'denied') throw new FT.AppError('الإشعارات ممنوعة لهذا الموقع. اسمح بها من إعدادات الجهاز ثم حاول مجدداً.');
    if (p !== 'granted') return;
    const s = await (await push()).subscribe({ userVisibleOnly: true, applicationServerKey: bytes(FT.config.pushKey) }).catch(e => { console.warn(e); throw new FT.AppError('تعذّر تفعيل الإشعارات على هذا الجهاز. حاول مرة أخرى.'); });
    await S.pushSave(s.toJSON()); sub = s; redraw(); FT.toast('فُعّلت الإشعارات: يصلك كل خبر ورحلة جديدة');
  }
  async function turnOff() { const s = sub; if (s) { await S.pushDrop(s.endpoint); await s.unsubscribe(); } sub = null; redraw(); FT.toast('أُوقفت الإشعارات على هذا الجهاز'); }
  FT.pushOn = () => !!sub;
  FT.pushToggle = () => (sub ? turnOff() : turnOn());
  FT.pushOff = async () => { if (sub) { await S.pushDrop(sub.endpoint).catch(console.warn); await sub.unsubscribe().catch(console.warn); sub = null; } };
  // بعد الدخول: نتأكد أن اشتراك هذا الجهاز مسجّل للجلسة الحالية
  FT.deviceReady = async () => {
    if (!canPush() || Notification.permission !== 'granted') return;
    try { const s = await (await push()).getSubscription(); if (s) { await S.pushSave(s.toJSON()); sub = s; redraw(); } } catch (e) { console.warn(e); }
  };
  FT.notifyField = m => S.mode === 'cloud' && { name: 'notify', label: m ? 'أرسل إشعاراً للعائلة بهذا التعديل' : 'أرسل إشعاراً لجوالات العائلة', type: 'check', value: !m, cls: 'wide' };
  // الحفظ تم قبل هذه الخطوة، فتعذّر الإشعار لا يفسده
  FT.announce = async (id, said) => {
    try { const n = (await S.notify(id)).sent; FT.toast(`${said}، ${n ? `ووصل الإشعار إلى ${FT.count(n, 'جهاز واحد', 'جهازين', 'أجهزة', 'جهازاً')}` : 'ولا يوجد جهاز فعّل الإشعارات بعد'}`); }
    catch (e) { console.warn(e); FT.toast(`${said}، لكن تعذّر إرسال الإشعار. ${FT.error(e)}`, { bad: true }); }
  };

  /* ----- البطاقة في الرئيسية ----- */
  const needInstall = () => !inside() && !done && !!document.querySelector('link[rel=manifest]') && (!!ask || ios || /Android/.test(navigator.userAgent));
  const needPush = () => !sub && S.mode === 'cloud' && ((ios && !inside()) || (canPush() && Notification.permission !== 'denied'));
  FT.appButtons = () => `${needInstall() ? `<button class="btn" data-app="install">${icon('smartphone', 18)} ثبّت التطبيق</button>` : ''}${S.mode === 'cloud' && (canPush() || ios) ? `<button class="btn" data-app="push">${icon(sub ? 'bell-off' : 'bell', 18)} ${sub ? 'إيقاف الإشعارات' : 'تفعيل الإشعارات'}</button>` : ''}`;
  FT.appAct = b => (b.dataset.app === 'install' ? FT.install() : FT.busy(b, FT.pushToggle));
  FT.appCard = el => {
    let hid = false; try { hid = !!localStorage.getItem(HIDE); } catch { /* تخزين محجوب */ }
    const i = needInstall(), p = needPush(); el.hidden = hid || !(i || p); if (el.hidden) { el.innerHTML = ''; return; }
    el.innerHTML = `<div class="appcard"><img src="img/icon-192.png" alt="" width="60" height="60"><div><h3>${i ? 'الموقع تطبيق على جوالك' : 'لا يفوتك جديد العائلة'}</h3><p>${i ? 'ثبّته ليفتح من أيقونته مباشرة، وفعّل الإشعارات ليصلك كل خبر ورحلة.' : 'فعّل الإشعارات ليصلك كل خبر ورحلة جديدة.'}</p></div><div class="row">${i ? `<button class="btn solid" data-app="install">${icon('smartphone', 18)} ثبّت التطبيق</button>` : ''}${p ? `<button class="btn${i ? '' : ' solid'}" data-app="push">${icon('bell', 18)} فعّل الإشعارات</button>` : ''}<button class="btn" data-app="hide">لاحقاً</button></div></div>`;
    el.onclick = e => { const b = e.target.closest('[data-app]'); if (!b) return; if (b.dataset.app === 'hide') { try { localStorage.setItem(HIDE, '1'); } catch { /* تخزين محجوب */ } el.hidden = true; FT.toast('تجدهما متى شئت في قائمة ⋯'); } else FT.appAct(b); };
  };
})();
