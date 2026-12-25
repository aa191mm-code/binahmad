/* أدوات الواجهة المشتركة: الهروب الآمن، النوافذ، النماذج، التنبيهات، معالجة الملفات. */
window.FT = window.FT || {};
(() => {
  const icon = FT.icon;
  const esc = FT.esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  // يُبقي آخر كلمتين معاً («البن أحمد») عند انكسار السطر
  FT.keep = s => s.replace(/ (\S+)$/, '\u00A0$1');
  FT.val = v => (v ? esc(v) : '—');

  FT.sexClass = p => (p.g === 'f' ? 'fem' : p.g === 'm' ? 'mal' : '');
  FT.avatar = (p, size) => `<span class="av ${FT.sexClass(p)}" style="--s:${size}px"${p.avatar ? ` data-file="${esc(p.avatar)}"` : ''} aria-hidden="true">${esc([...String(p.name || '؟').replace(/^(أم|أبو)\s+/, '')][0])}</span>`;

  // تحميل الصور المحفوظة بعد رسم الصفحة
  FT.hydrate = root => {
    root.querySelectorAll('[data-file]').forEach(async el => {
      const url = await FT.store.fileUrl(el.dataset.file);
      if (!url || !el.isConnected) { if (!url) el.classList.add('lost'); return; }
      if (el.tagName === 'IMG') el.src = url;
      else { const i = new Image(); i.alt = ''; i.src = url; i.onload = () => el.replaceChildren(i); }
    });
  };

  /* ----- التنبيهات ----- */
  let tt;
  FT.toast = (msg, { bad, action, onAction } = {}) => {
    const t = document.getElementById('toast');
    clearTimeout(tt);
    t.className = `toast${bad ? ' bad' : ''}`;
    t.innerHTML = `${icon(bad ? 'circle-alert' : 'check', 18)}<span>${esc(msg)}</span>${action ? `<button>${esc(action)}</button>` : ''}`;
    // popover ليظهر التنبيه فوق النوافذ المفتوحة
    try { t.hidePopover(); } catch { /* غير مفتوح */ }
    try { t.showPopover(); } catch { t.style.display = 'flex'; }
    const hide = () => { try { t.hidePopover(); } catch { t.style.display = 'none'; } };
    if (action) t.querySelector('button').onclick = () => { hide(); onAction(); };
    tt = setTimeout(hide, action ? 7000 : bad ? 6000 : 3000);
  };
  FT.error = e => {
    if (e instanceof FT.AppError) return e.message;
    console.error(e);
    return 'حدث خطأ غير متوقع، ولم يكتمل الإجراء.';
  };
  // يمنع الضغط المزدوج ويعرض أي خطأ
  FT.busy = async (btn, fn) => {
    if (btn?.disabled) return;
    if (btn) { btn.disabled = true; btn.classList.add('wait'); }
    try { return await fn(); } catch (e) { FT.toast(FT.error(e), { bad: true }); }
    finally { if (btn) { btn.disabled = false; btn.classList.remove('wait'); } }
  };

  /* ----- النوافذ ----- */
  FT.open = ({ title, body, cls = '', onClose, guard }) => {
    const d = document.createElement('dialog');
    d.className = `dlg ${cls}`;
    d.setAttribute('aria-label', title);
    d.innerHTML = `<div class="dlg-in"><div class="dlg-head"><h2>${esc(title)}</h2><button type="button" class="btn icon" data-close aria-label="إغلاق">${icon('x')}</button></div><div class="dlg-body">${body}</div></div>`;
    document.body.append(d);
    const shut = async () => {
      if (guard?.() && !(await FT.confirm('إغلاق دون حفظ؟', 'ستفقد ما كتبته في هذا النموذج.', 'إغلاق دون حفظ'))) return;
      d.close();
    };
    let down = null;
    d.addEventListener('pointerdown', e => { down = e.target; });
    d.addEventListener('click', e => { if ((e.target === d && down === d) || e.target.closest('[data-close]')) shut(); });
    d.addEventListener('cancel', e => { if (e.target !== d) return; if (guard?.()) { e.preventDefault(); shut(); } });
    d.addEventListener('close', e => { if (e.target !== d) return; d.remove(); onClose?.(); });
    d.showModal();
    FT.hydrate(d);
    return d;
  };
  FT.confirm = (title, text, yes) => new Promise(ok => {
    let r = false;
    const d = FT.open({ title, cls: 'small', body: `<p>${esc(text)}</p><div class="row end"><button class="btn" data-close>إلغاء</button><button class="btn solid danger" data-yes>${esc(yes)}</button></div>`, onClose: () => ok(r) });
    d.querySelector('[data-yes]').onclick = () => { r = true; d.close(); };
  });

  /* ----- النماذج ----- */
  let fid = 0;
  FT.field = f => {
    const id = `f${++fid}`, v = f.value ?? '', a = `id="${id}" name="${f.name}"${f.required ? ' required' : ''}`;
    if (f.type === 'html') return f.html;
    if (f.type === 'check') return `<label class="check ${f.cls || ''}"><input type="checkbox" ${a}${v ? ' checked' : ''}> ${esc(f.label)}</label>`;
    let c;
    if (f.type === 'select') c = `<select ${a}>${f.options.map(([k, t]) => `<option value="${esc(k)}"${k === v ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select>`;
    else if (f.type === 'area') c = `<textarea ${a} rows="${f.rows || 5}" placeholder="${esc(f.ph)}">${esc(v)}</textarea>`;
    else if (f.type === 'file') c = `<input type="file" ${a} accept="${f.accept}">`;
    else c = `<input type="${f.type || 'text'}" ${a} value="${esc(v)}" maxlength="${f.max || 120}" placeholder="${esc(f.ph)}"${f.attrs || ''}>`;
    return `<div class="fld ${f.cls || ''}"><label for="${id}">${esc(f.label)}</label>${c}${f.hint ? `<small>${esc(f.hint)}</small>` : ''}</div>`;
  };
  // onSubmit يستقبل القيم ومرجع النافذة، وتُغلق النافذة عند النجاح
  FT.form = ({ title, fields, submit = 'حفظ', onSubmit, onReady, cls = '', onClose }) => {
    let dirty = false;
    const d = FT.open({
      title, cls, onClose, guard: () => dirty,
      body: `<form class="form">${fields.filter(Boolean).map(FT.field).join('')}<p class="err wide" role="alert"></p><div class="row end wide"><button type="button" class="btn" data-close>إلغاء</button><button class="btn solid">${esc(submit)}</button></div></form>`,
    });
    const form = d.querySelector('form'), err = form.querySelector('.err');
    form.addEventListener('input', () => { dirty = true; });
    form.addEventListener('submit', async e => {
      e.preventDefault();
      const btn = form.querySelector('.btn.solid'), v = {};
      for (const el of form.elements) if (el.name) v[el.name] = el.type === 'checkbox' ? el.checked : el.type === 'file' ? el.files[0] : el.value.trim();
      err.textContent = ''; btn.disabled = true; btn.classList.add('wait');
      try { if ((await onSubmit(v, d)) !== false) { dirty = false; d.close(); } }
      catch (x) { err.textContent = FT.error(x); }
      finally { btn.disabled = false; btn.classList.remove('wait'); }
    });
    onReady?.(d, form);
    return d;
  };

  // اختيار عدة أفراد كوسوم
  FT.peoplePicker = (selected = []) => {
    const opts = FT.peopleOptions();
    return {
      html: `<div class="fld wide"><label for="tag-add">الأشخاص المرتبطون</label><div class="tags" data-tags></div>
        <select id="tag-add"><option value="">أضف شخصاً…</option>${opts.map(([k, t]) => `<option value="${esc(k)}">${esc(t)}</option>`).join('')}</select></div>`,
      ids: [...new Set(selected)].filter(id => FT.store.fam.get(id)),
      bind(d) {
        const box = d.querySelector('[data-tags]'), sel = d.querySelector('#tag-add');
        const draw = () => { box.innerHTML = this.ids.map(id => `<button type="button" class="chip on" data-rm="${esc(id)}" aria-label="إزالة ${esc(FT.store.fam.get(id).name)}">${esc(FT.store.fam.get(id).name)}${icon('x', 14)}</button>`).join(''); };
        sel.onchange = () => { if (sel.value && !this.ids.includes(sel.value)) this.ids.push(sel.value); sel.value = ''; draw(); };
        box.onclick = e => { const b = e.target.closest('[data-rm]'); if (b) { this.ids = this.ids.filter(i => i !== b.dataset.rm); draw(); } };
        draw();
      },
    };
  };
  FT.peopleOptions = () => FT.store.fam.all().map(p => [p.id, FT.store.fam.nasab(p)]).sort((a, b) => a[1].localeCompare(b[1], 'ar'));

  /* ----- الملفات ----- */
  FT.shrinkImage = async (file, { max = 1600, square = 0 } = {}) => {
    const url = URL.createObjectURL(file);
    try {
      const img = new Image(); img.src = url;
      try { await img.decode(); } catch { throw new FT.AppError('تعذّر فتح الصورة. جرّب صورة JPG أو PNG.'); }
      let { naturalWidth: w, naturalHeight: h } = img, sx = 0, sy = 0;
      const c = document.createElement('canvas');
      if (square) { const s = Math.min(w, h); sx = (w - s) / 2; sy = (h - s) / 3; w = h = s; c.width = c.height = Math.min(square, s); }
      else { const k = Math.min(1, max / Math.max(w, h)); c.width = Math.round(w * k); c.height = Math.round(h * k); }
      const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
      x.drawImage(img, sx, sy, w, h, 0, 0, c.width, c.height);
      const blob = await new Promise(ok => c.toBlob(ok, 'image/jpeg', 0.84));
      if (!blob) throw new FT.AppError('الصورة أكبر من قدرة هذا الجهاز. جرّب نسخة أصغر.');
      return { blob, w: c.width, h: c.height };
    } finally { URL.revokeObjectURL(url); }
  };
  FT.copy = async text => {
    try { await navigator.clipboard.writeText(text); FT.toast('نُسخ النص'); }
    catch { FT.toast('تعذّر النسخ من هذا المتصفح. حدّد النص وانسخه يدوياً.', { bad: true }); }
  };
  FT.download = (blob, name) => {
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  };
  FT.fileDate = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
  FT.count = (n, one, two, few, many) => (n === 0 ? `لا ${many}` : n === 1 ? one : n === 2 ? two : n % 100 >= 3 && n % 100 <= 10 ? `${FT.num(n)} ${few}` : `${FT.num(n)} ${many}`);
})();
