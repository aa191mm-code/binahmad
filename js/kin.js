/* منطق الأنساب: فهرسة، تسلسل النسب، صلة القرابة، والبحث العربي. لا يلمس الواجهة. */
window.FT = window.FT || {};
(() => {
  const byOrder = (a, b) => (a.order || 0) - (b.order || 0);

  class Family {
    constructor(people) {
      this.map = new Map(people.map(p => [p.id, p]));
      this.kids = new Map();
      this.mates = new Map();
      const add = (m, k, p) => (m.get(k) || m.set(k, []).get(k)).push(p);
      for (const p of people) {
        if (p.spouseOf) add(this.mates, p.spouseOf, p);
        else if (p.parent) add(this.kids, p.parent, p);
      }
      for (const m of [this.kids, this.mates]) for (const l of m.values()) l.sort(byOrder);
      // الأبناء يتجمعون بحسب ترتيب الأمهات (أو الآباء) ثم بترتيبهم
      for (const [id, l] of this.kids) {
        const rank = new Map(this.spouses(id).map((s, i) => [s.id, i]));
        const r = p => (rank.has(p.other) ? rank.get(p.other) : -1);
        l.sort((a, b) => r(a) - r(b) || byOrder(a, b));
      }
      this.root = this.map.get(FT.config.founderId) || people.find(p => !p.parent && !p.spouseOf);
    }
    get(id) { return this.map.get(id); }
    all() { return [...this.map.values()]; }
    children(id) { return this.kids.get(id) || []; }
    spouses(id) { return this.mates.get(id) || []; }

    // من الفرد صعوداً إلى الجد المؤسس
    line(p) {
      const out = [], seen = new Set();
      while (p && !seen.has(p.id)) { seen.add(p.id); out.push(p); p = this.map.get(p.parent); }
      return out;
    }
    generation(p) { return p.spouseOf ? this.generation(this.get(p.spouseOf) || { id: '' }) : this.line(p).length; }
    descendants(id) {
      const out = [];
      const walk = i => this.children(i).forEach(c => { out.push(c); walk(c.id); });
      walk(id);
      return out;
    }

    nasab(p) {
      if (!p) return '';
      if (p.spouseOf) {
        const s = this.get(p.spouseOf);
        return s ? `${p.name}، ${g(p, 'زوج', 'زوجة')} ${this.nasab(s)}` : p.name;
      }
      const l = this.line(p);
      if (l.length === 1) return p.full || p.name;
      let s = l[0].name;
      for (let i = 1; i < l.length; i++) {
        const c = l[i - 1], par = l[i];
        s += c.g === 'f' ? ' بنت ' : c.g === 'm' ? (par.g === 'f' ? ' ابن ' : ' بن ') : '، من أبناء ';
        s += par.name;
      }
      return `${s} ${FT.config.familyName}`;
    }

    // ما هي قرابة a بالنسبة إلى b ؟
    relation(a, b) {
      if (a.id === b.id) return { text: 'الشخص نفسه', a: [a], b: [b] };
      if (a.spouseOf === b.id || b.spouseOf === a.id)
        return { text: `${a.name} ${g(a, 'زوج', 'زوجة')} ${b.name}`, a: [a], b: [b] };
      if (b.other === a.id) return { text: `${a.name} ${g(a, 'والد', 'والدة')} ${b.name}`, a: [a], b: [b] };
      if (a.other === b.id) return { text: `${a.name} ${g(a, 'ابن', 'ابنة')} ${b.name}`, a: [a], b: [b] };
      if (a.spouseOf) {
        const s = this.get(a.spouseOf);
        if (!s) return null;
        if (b.spouseOf === a.spouseOf) return { text: `${a.name} و${b.name} زوجتا ${s.name}`, a: [a], b: [b] };
        const r = this.relation(s, b);
        return r && { ...r, text: `${a.name} ${g(a, 'زوج', 'زوجة')} ${s.name}، و${r.text}` };
      }
      if (b.spouseOf) {
        const s = this.get(b.spouseOf);
        const r = s && this.relation(a, s);
        return r && { ...r, text: `${r.text}، و${b.name} ${g(b, 'زوج', 'زوجة')} ${s.name}` };
      }

      const la = this.line(a), lb = this.line(b);
      const ids = new Set(lb.map(p => p.id));
      const da = la.findIndex(p => ids.has(p.id));
      if (da < 0) return null;
      const top = la[da], db = lb.findIndex(p => p.id === top.id);
      const t = this.term(la, lb, da, db);
      const text = t ? `${a.name} ${t} ${b.name}`
        : da === 0 ? `${a.name} من أجداد ${b.name}`
        : db === 0 ? `${a.name} من ذرية ${b.name}`
        : `${a.name} و${b.name} من الأقارب، ويلتقيان عند ${top.name}`;
      return { text, top, a: la.slice(0, da + 1), b: lb.slice(0, db + 1) };
    }

    term(la, lb, da, db) {
      const a = la[0];
      if (da === 0) return [, g(a, 'والد', 'والدة'), g(a, 'جد', 'جدة'), `${g(a, 'جد', 'جدة')} ${g(lb[1], 'والد', 'والدة')}`][db];
      if (db === 0) return [, g(a, 'ابن', 'ابنة'), g(a, 'حفيد', 'حفيدة'), `${g(a, 'ابن', 'ابنة')} ${g(la[1], 'حفيد', 'حفيدة')}`][da];
      if (da === 1 && db === 1) return sibling(a, lb[0], la[1]);
      if (da === 1 && db === 2) return uncle(a, lb[1]);
      if (da === 1 && db === 3) return `${uncle(a, lb[2])} ${g(lb[1], 'والد', 'والدة')}`;
      if (da === 2 && db === 1) return `${g(a, 'ابن', 'بنت')} ${g(la[1], 'أخ', 'أخت')}`;
      if (da === 3 && db === 1) return `${g(a, 'حفيد', 'حفيدة')} ${g(la[2], 'أخ', 'أخت')}`;
      if (da === 2 && db === 2) return cousin(a, la[1], lb[1]);
      if (da === 2 && db === 3) return `${cousin(a, la[1], lb[2])} ${g(lb[1], 'والد', 'والدة')}`;
      if (da === 3 && db === 2) return `${g(a, 'ابن', 'بنت')} ${cousin(la[1], la[2], lb[1])}`;
      return '';
    }

    search(q, limit = 8) {
      const tok = tokens(q);
      if (!tok.length) return [];
      const out = [];
      for (const p of this.map.values()) {
        const name = tokens(p.name), kunya = tokens(p.kunya || '');
        const hay = [...tokens(this.nasab(p)), ...kunya, ...tokens(p.full || '')];
        if (!tok.every(t => hay.some(h => h.startsWith(t)))) continue;
        let s = 0;
        if (name[0] === tok[0]) s += 100;
        else if (name.some(n => n.startsWith(tok[0]))) s += 60;
        else if (kunya.some(n => n.startsWith(tok[0]))) s += 30;
        else if (tok.length === 1) continue; // اسم أب فقط: لا نعرض كل الذرية
        if (kunya.length && tok.every((t, i) => kunya[i] && kunya[i].startsWith(t))) s += 80;
        // «علي حسين» تعني علي بن حسين: نفضّل من يطابق أبوه الاسم الثاني
        const l = this.line(p);
        if (tok[1] && l[1] && tokens(l[1].name)[0]?.startsWith(tok[1])) s += 40;
        out.push([s - this.generation(p), p]);
      }
      return out.sort((x, y) => y[0] - x[0]).slice(0, limit).map(x => x[1]);
    }
  }

  const g = (p, m, f) => (p.g === 'f' ? f : p.g === 'm' ? m : `${m}/${f}`);
  const uncle = (a, par) => (par.g === 'f' ? g(a, 'خال', 'خالة') : g(a, 'عم', 'عمة'));
  const cousin = (a, pa, pb) => `${g(a, 'ابن', 'بنت')} ${uncle(pa, pb)}`;
  function sibling(a, b, par) {
    const half = (a.other && b.other && a.other !== b.other) || (!!a.motherNote !== !!b.motherNote);
    const full = a.other && a.other === b.other;
    const t = full ? g(a, 'شقيق', 'شقيقة') : g(a, 'أخ', 'أخت');
    return half ? `${t} من ${par.g === 'f' ? 'الأم' : 'الأب'} لـ` : t;
  }

  const norm = s => String(s || '')
    .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
    .replace(/[،,.]/g, ' ').replace(/(^|\s)عبد\s+/g, '$1عبد').trim().toLowerCase();
  const SKIP = new Set(['بن', 'بنت', 'ابن', 'من', 'ابناء', 'زوجه', 'زوج']);
  const tokens = s => norm(s).split(/\s+/).filter(t => t && !SKIP.has(t));

  // لون ثابت لأبناء كل أم داخل البيت الواحد
  const MOMS = ['#B8622F', '#2F7D5B', '#B0445F', '#A67C1A', '#5F5A93', '#2B7A9B'];
  FT.momColor = (f, p) => { const i = p.parent ? f.spouses(p.parent).findIndex(m => m.id === p.other) : -1; return i < 0 ? '' : MOMS[i % MOMS.length]; };

  FT.Family = Family;
  FT.g = g;
})();
