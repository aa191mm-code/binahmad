/* طبقة البيانات.
   الواجهة لا تعرف أين تُحفظ البيانات: تتعامل مع FT.store فقط، وهو يختار أحد المحوّلين:
     LocalAdapter     → localStorage للنصوص + IndexedDB للصور والأصوات (لأن سعة localStorage نحو 5MB فقط)
     SupabaseAdapter  → قاعدة بيانات مشتركة، والصلاحيات تُفرض في الخادم عبر RLS
   كل شيء يُخزَّن كسجل موحّد: { id, kind: person|photo|news|trip, branch, data } */
window.FT = window.FT || {};
(() => {
  const LS = 'binahmad.v1', LS_GATE = 'binahmad.gate', LS_ROLE = 'binahmad.role', LS_BACKUP = 'binahmad.before-import';
  const KINDS = ['person', 'photo', 'news', 'trip', 'album', 'audio', 'story']; // الأخيران لقبول النسخ الاحتياطية القديمة

  // الأرقام العربية والإنجليزية سواء، والحرف الكبير الذي يضيفه الجوال تلقائياً لا يهم
  const normCode = s => String(s || '')
    .replace(/[٠-٩]/g, d => d.charCodeAt(0) - 0x660).replace(/[۰-۹]/g, d => d.charCodeAt(0) - 0x6F0)
    .trim().toLowerCase();

  class AppError extends Error {}
  const fail = m => { throw new AppError(m); };

  /* ---------- الحفظ المحلي ---------- */
  class LocalAdapter {
    mode = 'local';
    async resume() {
      const ok = sessionStorage.getItem(LS_GATE) || localStorage.getItem(LS_GATE);
      if (!ok || !localStorage.getItem(LS)) return null;
      return { role: sessionStorage.getItem(LS_ROLE) || null };
    }
    async derive(code) {
      if (!window.crypto?.subtle) fail('افتح الموقع عبر رابط https ليعمل الدخول الآمن.');
      const v = FT.vault || fail('ملف vault.js غير موجود.');
      const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(normCode(code)), 'PBKDF2', false, ['deriveBits']);
      return crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: un64(v.salt), iterations: v.iter }, k, 256);
    }
    async openVault(code) {
      const key = await crypto.subtle.importKey('raw', await this.derive(code), 'AES-GCM', false, ['decrypt']);
      try { return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: un64(FT.vault.iv) }, key, un64(FT.vault.box)))); }
      catch { return null; }
    }
    async gate(code, remember) {
      const seed = await this.openVault(code);
      if (!seed) return false;
      // بيانات التأسيس تُكتب مرة واحدة فقط، ولا تُستبدل بيانات موجودة أبداً
      if (!localStorage.getItem(LS)) this.write(seed);
      (remember ? localStorage : sessionStorage).setItem(LS_GATE, '1');
      return true;
    }
    async unlock(code) {
      const h = b64(await crypto.subtle.digest('SHA-256', await this.derive(code)));
      const role = Object.keys(FT.vault.roles).find(r => FT.vault.roles[r] === h) || null;
      if (role) sessionStorage.setItem(LS_ROLE, role);
      return role;
    }
    async lock() { sessionStorage.removeItem(LS_ROLE); }
    async leave() { await this.lock(); sessionStorage.removeItem(LS_GATE); localStorage.removeItem(LS_GATE); }

    read() {
      const raw = localStorage.getItem(LS);
      if (!raw) return [];
      try { return JSON.parse(raw).records; }
      catch { fail('البيانات المحفوظة على هذا الجهاز تالفة. لم نحذف شيئاً؛ استورد آخر نسخة احتياطية.'); }
    }
    write(records) {
      try { localStorage.setItem(LS, JSON.stringify({ version: 1, savedAt: new Date().toISOString(), records })); }
      catch { fail('مساحة التخزين في هذا المتصفح ممتلئة، ولم يُحفظ التغيير.'); }
    }
    async publicFeed() { return this.read().filter(r => ['news', 'trip'].includes(r.kind) && r.data.public === true).map(r => { const { people, ...d } = r.data; return { ...d, id: r.id, kind: r.kind }; }); }
    async load() { return this.read(); }
    async upsert(list) {
      const m = new Map(this.read().map(r => [r.id, r]));
      list.forEach(r => m.set(r.id, r));
      this.write([...m.values()]);
    }
    async remove(ids) { const s = new Set(ids); this.write(this.read().filter(r => !s.has(r.id))); }

    db() {
      return this._db ||= new Promise((ok, no) => {
        const q = indexedDB.open('binahmad-media', 1);
        q.onupgradeneeded = () => q.result.createObjectStore('files');
        q.onsuccess = () => ok(q.result);
        q.onerror = () => { this._db = null; no(new AppError('هذا المتصفح يمنع حفظ الملفات (ربما وضع التصفح الخفي).')); };
      });
    }
    async tx(mode, fn) {
      const db = await this.db();
      return new Promise((ok, no) => {
        const t = db.transaction('files', mode), q = fn(t.objectStore('files'));
        t.oncomplete = () => ok(q.result);
        t.onerror = t.onabort = () => no(new AppError('تعذّر حفظ الملف. قد تكون مساحة الجهاز ممتلئة.'));
      });
    }
    async putFile(path, blob) {
      // المحتوى يُحفظ كـ ArrayBuffer لأن بعض إصدارات Safari لا تحفظ Blob بشكل موثوق
      const buf = await blob.arrayBuffer();
      await this.tx('readwrite', s => s.put({ type: blob.type, buf }, path));
      navigator.storage?.persist?.().catch(() => {});
    }
    async getFile(path) { const f = await this.tx('readonly', s => s.get(path)); return f ? new Blob([f.buf], { type: f.type }) : null; }
    async removeFile(path) { await this.tx('readwrite', s => s.delete(path)); }
    async fileUrl(path) { const b = await this.getFile(path); return b ? URL.createObjectURL(b) : ''; }
    watch(cb) { addEventListener('storage', e => e.key === LS && e.newValue && cb()); }
  }

  /* ---------- الحفظ السحابي ---------- */
  class SupabaseAdapter {
    mode = 'cloud';
    async client() {
      if (this.sb) return this.sb;
      if (!window.supabase) await new Promise((ok, no) => {
        const s = document.createElement('script');
        s.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.min.js';
        s.onload = ok;
        s.onerror = () => { s.remove(); no(new AppError('تعذّر الاتصال بالإنترنت. حاول مرة أخرى.')); };
        document.head.append(s);
      });
      // «تذكّرني» يحدد هل تبقى الجلسة بعد إغلاق المتصفح
      const storage = {
        getItem: k => sessionStorage.getItem(k) ?? localStorage.getItem(k),
        setItem: (k, v) => (localStorage.getItem(LS_GATE) ? localStorage : sessionStorage).setItem(k, v),
        removeItem: k => { sessionStorage.removeItem(k); localStorage.removeItem(k); },
      };
      return this.sb = window.supabase.createClient(FT.config.supabaseUrl, FT.config.supabaseAnonKey, { auth: { storage, persistSession: true } });
    }
    async ask(promise) {
      const { data, error } = await promise;
      if (!error) return data;
      console.error(error);
      if (/row-level security|permission|42501|unauthorized/i.test(`${error.message} ${error.code}`)) fail('لا تملك صلاحية حفظ هذا التغيير.');
      fail('تعذّر الاتصال بقاعدة البيانات، ولم يُحفظ التغيير. حاول مرة أخرى.');
    }
    async resume() {
      const sb = await this.client();
      const { data } = await sb.auth.getSession();
      if (!data.session) return null;
      const a = await this.ask(sb.rpc('my_access'));
      return a?.gate ? { role: a.role || null } : null;
    }
    async enter(code) {
      const r = await this.ask((await this.client()).rpc('enter_code', { code: normCode(code) }));
      if (r.wait) fail('محاولات كثيرة. انتظر ربع ساعة ثم حاول مجدداً.');
      return r;
    }
    async gate(code, remember) {
      const sb = await this.client();
      remember ? localStorage.setItem(LS_GATE, '1') : localStorage.removeItem(LS_GATE);
      const { data } = await sb.auth.getSession();
      if (!data.session) await this.ask(sb.auth.signInAnonymously());
      return !!(await this.enter(code)).gate;
    }
    async unlock(code) { return (await this.enter(code)).role || null; }
    async lock() { await this.ask((await this.client()).rpc('lock_edit')); }
    async leave() { const sb = await this.client(); await this.lock(); await sb.auth.signOut(); localStorage.removeItem(LS_GATE); }
    async setCode(role, code) { await this.ask((await this.client()).rpc('set_code', { target: role, new_code: normCode(code) })); }

    // دالة في الخادم تعيد ما اختير للعامة فقط، دون أسماء الأشخاص المرتبطين
    async publicFeed() { return (await this.ask((await this.client()).rpc('public_feed'))) || []; }
    async pushSave(s) { if (!(await this.ask((await this.client()).rpc('push_save', { endpoint: s.endpoint, p256dh: s.keys.p256dh, auth: s.keys.auth })))) fail('تعذّر تسجيل هذا الجهاز للإشعارات.'); }
    async pushDrop(endpoint) { await this.ask((await this.client()).rpc('push_drop', { endpoint })); }
    async notify(id) {
      const { data, error } = await (await this.client()).functions.invoke('notify', { body: { id } });
      if (!error) return data;
      const why = (await error.context?.json?.().catch(() => null))?.error;
      fail(why === 'recent' ? 'أُرسل إشعار بهذا العنصر قبل قليل، حاول بعد ١٠ دقائق.' : why === 'forbidden' ? 'لا تملك صلاحية الإرسال لهذا الفرع.' : 'حاول مرة أخرى من «تعديل».');
    }
    async load() {
      const sb = await this.client(), out = [];
      for (let i = 0; ; i += 1000) {
        const page = await this.ask(sb.from('records').select('id,kind,branch,data').order('id').range(i, i + 999));
        out.push(...page);
        if (page.length < 1000) return out;
      }
    }
    async upsert(list) { await this.ask((await this.client()).from('records').upsert(list.map(({ id, kind, branch, data }) => ({ id, kind, branch, data })))); }
    async remove(ids) {
      const gone = await this.ask((await this.client()).from('records').delete().in('id', ids).select('id'));
      if (gone.length < ids.length) fail('لا تملك صلاحية حذف هذا العنصر.');
    }
    async bucket() { return (await this.client()).storage.from('family'); }
    async putFile(path, blob) { await this.ask((await this.bucket()).upload(path, blob, { contentType: blob.type, upsert: true })); }
    async getFile(path) { return this.ask((await this.bucket()).download(path)); }
    async removeFile(path) { await this.ask((await this.bucket()).remove([path])); }
    async fileUrl(path) { return (await this.ask((await this.bucket()).createSignedUrl(path, 6 * 3600))).signedUrl; }
    async watch(cb) {
      let t;
      (await this.client()).channel('records')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'records' }, () => { clearTimeout(t); t = setTimeout(cb, 400); })
        .subscribe();
    }
  }

  /* ---------- الواجهة الموحّدة ---------- */
  const urls = new Map();
  const store = {
    a: null, records: new Map(), role: null, fam: null,
    async init() {
      const c = FT.config;
      this.a = c.supabaseUrl && c.supabaseAnonKey ? new SupabaseAdapter() : new LocalAdapter();
      const s = await this.a.resume();
      if (s) { this.role = s.role; await this.reload(); }
      return !!s;
    },
    pushSave(s) { return this.a.pushSave(s); },
    pushDrop(e) { return this.a.pushDrop(e); },
    notify(id) { return this.a.notify(id); },
    publicFeed() { return this.a.publicFeed(); },
    get mode() { return this.a.mode; },
    async gate(code, remember) { const ok = await this.a.gate(code, remember); if (ok) await this.reload(); return ok; },
    async unlock(code) { const r = await this.a.unlock(code); if (r) this.role = r; return r; },
    async lock() { await this.a.lock(); this.role = null; },
    async leave() { await this.a.leave(); },
    async reload() { this.records = new Map((await this.a.load()).map(r => [r.id, r])); this.index(); },
    index() { this.fam = new FT.Family(this.list('person')); },

    list(kind) { return [...this.records.values()].filter(r => r.kind === kind).map(r => ({ ...r.data, id: r.id, kind: r.kind, branch: r.branch })); },
    item(id) { const r = this.records.get(id); return r && { ...r.data, id: r.id, kind: r.kind, branch: r.branch }; },
    can(branch) { return this.role === 'admin' || (!!this.role && this.role === branch); },

    async save(kind, items) {
      const recs = [].concat(items).map(({ id, branch, kind: _k, ...data }) => {
        for (const k of Object.keys(data)) if (data[k] === '' || data[k] == null) delete data[k];
        return { id, kind, branch, data };
      });
      for (const r of recs) {
        const old = this.records.get(r.id);
        if (!this.can(r.branch) || (old && !this.can(old.branch))) fail('هذا العنصر خارج الفرع المصرّح لك بتحريره.');
      }
      await this.a.upsert(recs);
      recs.forEach(r => this.records.set(r.id, r));
      this.index();
    },
    async remove(id) {
      const ids = [].concat(id).filter(i => this.records.has(i));
      if (!ids.length) return;
      if (!ids.every(i => this.can(this.records.get(i).branch))) fail('هذا العنصر خارج الفرع المصرّح لك بتحريره.');
      await this.a.remove(ids);
      ids.forEach(i => this.records.delete(i));
      this.index();
    },
    async putFile(branch, blob) { const path = `${branch}/${FT.uid('f')}`; await this.a.putFile(path, blob); return path; },
    async removeFile(path) { if (path) { await this.a.removeFile(path).catch(console.warn); urls.delete(path); } },
    fileUrl(path) {
      if (!path) return Promise.resolve('');
      const hit = urls.get(path);
      if (hit && Date.now() - hit.t < 5 * 3600e3) return hit.p;
      const p = this.a.fileUrl(path).catch(e => { console.warn(e); urls.delete(path); return ''; });
      urls.set(path, { p, t: Date.now() });
      return p;
    },
    watch(cb) { this.a.watch(async () => { try { await this.reload(); cb(); } catch (e) { console.warn(e); } }); },
    // أول تشغيل للسحابة: رفع بيانات التأسيس المشفّرة مرة واحدة
    async plantSeed(code) {
      if (this.role !== 'admin') fail('هذه الخطوة للمشرف العام فقط.');
      if (this.records.size) fail('توجد بيانات في السحابة، فلن تُستبدل.');
      const seed = await new LocalAdapter().openVault(code);
      if (!seed) fail('الرمز غير صحيح.');
      await this.a.upsert(seed);
      await this.reload();
    },
    async setCode(role, code) { return this.a.setCode(role, code); },

    /* ---------- النسخ الاحتياطي ---------- */
    async exportJSON(onStep) {
      const records = [...this.records.values()], files = {};
      const paths = records.flatMap(r => [r.data.file, r.data.avatar]).filter(Boolean);
      let n = 0, missing = 0;
      for (const p of paths) {
        onStep?.(++n, paths.length);
        const b = await this.a.getFile(p).catch(() => null);
        if (b) files[p] = await toDataUrl(b); else missing++;
      }
      return { blob: new Blob([JSON.stringify({ app: 'binahmad-family', version: 1, exportedAt: new Date().toISOString(), records, files })], { type: 'application/json' }), missing };
    },
    parseBackup(text) {
      let d;
      try { d = JSON.parse(text); } catch { fail('الملف ليس نسخة احتياطية صالحة.'); }
      if (d?.app !== 'binahmad-family' || !Array.isArray(d.records)) fail('الملف ليس نسخة احتياطية من هذا الموقع.');
      const okId = s => typeof s === 'string' && /^[\w-]{1,64}$/.test(s);
      const okPath = s => typeof s === 'string' && /^[\w-]{1,20}\/[\w-]{1,64}$/.test(s);
      const records = d.records.map(r => {
        if (!r || !okId(r.id) || !KINDS.includes(r.kind) || !FT.branches[r.branch] || typeof r.data !== 'object' || !r.data) fail('في الملف سجل غير صالح، فأُلغي الاستيراد.');
        const data = {};
        for (const [k, v] of Object.entries(r.data)) {
          if (['string', 'number', 'boolean'].includes(typeof v)) data[k] = v;
          else if (k === 'people' && Array.isArray(v)) data[k] = v.filter(okId);
          else if (k === 'peaks' && Array.isArray(v)) data[k] = v.slice(0, 80).map(x => Number(x) || 0);
        }
        for (const k of ['file', 'avatar']) if (data[k] && !okPath(data[k])) delete data[k];
        return { id: r.id, kind: r.kind, branch: r.branch, data };
      });
      const people = new Map(records.filter(r => r.kind === 'person').map(r => [r.id, r.data]));
      if (!people.has(FT.config.founderId)) fail('الملف لا يحتوي على الجد المؤسس.');
      for (const [id, p] of people) {
        const seen = new Set([id]);
        for (let q = p.spouseOf || p.parent; q; q = people.get(q).parent) {
          if (seen.has(q) || !people.has(q)) fail('في الملف روابط نسب غير سليمة، فأُلغي الاستيراد.');
          seen.add(q);
        }
      }
      const files = Object.entries(d.files || {}).filter(([k, v]) => okPath(k) && /^data:(image\/(jpeg|png|webp|gif)|audio\/[\w.+-]+|video\/(mp4|webm))[;,]/.test(v));
      return { records, files, people: people.size, exportedAt: String(d.exportedAt || '') };
    },
    async importBackup(b) {
      if (this.role !== 'admin') fail('الاستيراد للمشرف العام فقط.');
      if (this.mode === 'local') { try { localStorage.setItem(LS_BACKUP, localStorage.getItem(LS)); } catch { /* المساحة لا تكفي */ } }
      for (const [path, url] of b.files) await this.a.putFile(path, await (await fetch(url)).blob());
      await this.a.upsert(b.records);
      const keep = new Set(b.records.map(r => r.id));
      const gone = [...this.records.keys()].filter(id => !keep.has(id));
      if (gone.length) await this.a.remove(gone);
      urls.clear();
      await this.reload();
    },
  };

  const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf)));
  const un64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const toDataUrl = b => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(b); });

  FT.uid = p => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  FT.AppError = AppError;
  FT.store = store;
})();
