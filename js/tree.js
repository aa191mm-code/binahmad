/* الشجرة المرئية: توزيع البطاقات، خطوط الربط، السحب والتكبير، والخريطة المصغرة. */
window.FT = window.FT || {};
(() => {
  const W = 128, H = 118, LEAF = 48, GAP = 20, MW = 168, MH = 38, LEVEL = 66, STACK = 10, RAIL = 14;
  const MIN = 0.18, MAX = 2;
  const svgNS = 'http://www.w3.org/2000/svg';
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  /* ----- التوزيع: كل فرع كتلة، والكتل تتلاصق دون تداخل. نحسب من اليسار ثم نعكس ليبدأ الأكبر من اليمين ----- */
  function layout(fam, collapsed) {
    const nodes = [], links = [];
    // صف فيه أزواج يحتاج ارتفاعاً إضافياً لشريطهم
    const extra = [];
    const scan = (p, d) => { if (fam.spouses(p.id).length) extra[d] = MH; if (!collapsed.has(p.id)) fam.children(p.id).forEach(c => scan(c, d + 1)); };
    if (fam.root) scan(fam.root, 0);
    const rowY = d => { let y = 0; for (let i = 0; i < d; i++) y += H + LEVEL + (extra[i] || 0); return y; };
    const build = (p, depth) => {
      const y = rowY(depth);
      const mates = fam.spouses(p.id), kids = collapsed.has(p.id) ? [] : fam.children(p.id);
      // الزوجان وحدة واحدة: الفرد في الأعلى، وشريط الأزواج ملتصق أسفله
      const bw = mates.length ? mates.length * MW : W, bottom = y + H + (mates.length ? MH : 0);
      const own = [{ p, x: 0, y, w: bw, h: H, total: fam.children(p.id).length, mates: mates.length }];
      const matePos = new Map();
      mates.forEach((m, i) => { const x = (i - (mates.length - 1) / 2) * MW; matePos.set(m.id, x); own.push({ p: m, x, y: y + H, w: MW, h: MH, mate: true, edge: `${i === 0 ? ' first' : ''}${i === mates.length - 1 ? ' last' : ''}` }); });
      const lines = [];
      const origin = c => ({ x: matePos.get(c.other) ?? 0, y: bottom });
      if (!kids.length) return { nodes: own, lines };

      const cy = rowY(depth + 1);
      const leaves = kids.length > 1 && mates.length < 2 && kids.every(c => !fam.children(c.id).length && !fam.spouses(c.id).length);
      if (leaves) {
        kids.forEach((c, i) => {
          const ty = cy + i * (LEAF + STACK);
          own.push({ p: c, x: 0, y: ty, w: W, h: LEAF, leaf: true, total: 0 });
          lines.push({ child: c.id, stack: true, o: origin(c), x: -W / 2 - RAIL, top: cy, y: ty + LEAF / 2 });
        });
        return { nodes: own, lines };
      }

      const placed = [], subs = kids.map(c => build(c, depth + 1));
      subs.forEach((s, i) => {
        let dx = i ? -Infinity : 0;
        for (const a of placed) for (const b of s.nodes)
          if (a.y < b.y + b.h + 12 && b.y < a.y + a.h + 12) dx = Math.max(dx, a.x + a.w / 2 + GAP + b.w / 2 - b.x + (b.leaf ? RAIL : 0));
        shift(s, dx);
        s.cx = dx;
        placed.push(...s.nodes);
      });
      const mid = (subs[0].cx + subs[subs.length - 1].cx) / 2;
      subs.forEach((s, i) => {
        shift(s, -mid);
        own.push(...s.nodes);
        lines.push(...s.lines, { child: kids[i].id, o: origin(kids[i]), x: s.cx - mid, y: cy });
      });
      return { nodes: own, lines };
    };
    const shift = (s, d) => {
      s.nodes.forEach(n => { n.x += d; });
      s.lines.forEach(l => { l.x += d; l.o = { ...l.o, x: l.o.x + d }; });
    };
    if (!fam.root) return { nodes, links, box: { x: 0, y: 0, w: 1, h: 1 } };
    const t = build(fam.root, 0);
    t.nodes.forEach(n => { n.x = -n.x; });
    for (const l of t.lines) {
      const ox = -l.o.x, x = -l.x, s = l.o.y;
      const head = `M${ox} ${s}`;
      if (l.stack) {
        const j = l.top - 14;
        links.push({ child: l.child, d: `${head}C${ox} ${s + 40} ${x} ${j - 34} ${x} ${j}V${l.y - 10}Q${x} ${l.y} ${x - RAIL} ${l.y}` });
      } else {
        const m = (s + l.y) / 2;
        links.push({ child: l.child, d: `${head}C${ox} ${m} ${x} ${m} ${x} ${l.y}` });
      }
    }
    const P = 30, bot = Math.max(...t.nodes.map(n => n.y + n.h));
    const x0 = Math.min(...t.nodes.map(n => n.x - n.w / 2)) - P, x1 = Math.max(...t.nodes.map(n => n.x + n.w / 2)) + P;
    return { nodes: t.nodes, links, box: { x: x0, y: -P, w: x1 - x0, h: bot + 2 * P } };
  }

  class Tree {
    constructor(host, { onPick, onAdd, onEdit }) {
      this.host = host; Object.assign(this, { onPick, onAdd, onEdit });
      this.collapsed = new Set(); this.sel = null;
      this.v = { x: 0, y: 0, k: 1 };
      host.innerHTML = `<div class="stage" tabindex="0" role="application" aria-label="لوحة الشجرة: اسحب للتنقل، وقرّب بإصبعين أو بعجلة الفأرة">
          <div class="world"><svg class="wires" aria-hidden="true"></svg><div class="cards"></div></div></div>
        <svg class="minimap" aria-hidden="true"></svg>
        <div class="zoom glass">
          <button data-z="in" aria-label="تكبير">${FT.icon('plus')}</button>
          <button data-z="out" aria-label="تصغير">${FT.icon('minus')}</button>
          <button data-z="fit" aria-label="عرض الشجرة كاملة">${FT.icon('maximize')}</button>
          <button data-z="home" aria-label="العودة إلى الجد المؤسس">${FT.icon('house')}</button>
        </div>`;
      this.stage = host.querySelector('.stage'); this.world = host.querySelector('.world');
      this.wires = host.querySelector('.wires'); this.cards = host.querySelector('.cards'); this.map = host.querySelector('.minimap');
      this.bind();
      new ResizeObserver(() => { if (host.clientWidth) { this.first ? this.apply() : this.home(false); } }).observe(host);
    }

    render(fam) {
      this.fam = fam;
      const L = this.L = layout(fam, this.collapsed), b = L.box;
      this.pos = new Map(L.nodes.map(n => [n.p.id, n]));
      Object.assign(this.wires.style, { left: `${b.x}px`, top: `${b.y}px`, width: `${b.w}px`, height: `${b.h}px` });
      this.wires.setAttribute('viewBox', `${b.x} ${b.y} ${b.w} ${b.h}`);
      this.wires.innerHTML = `<defs><linearGradient id="silver" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="${b.h}">
          <stop stop-color="#7C8F80"/><stop offset="1" stop-color="#A9B5A5"/></linearGradient></defs>`
        + L.links.map(l => { const c = FT.momColor(fam, fam.get(l.child)); return `<path data-c="${l.child}"${c ? ` style="--w:${c}"` : ''} d="${l.d}"/>`; }).join('');
      this.cards.innerHTML = L.nodes.map(n => this.card(n)).join('');
      FT.hydrate(this.cards);
      this.map.setAttribute('viewBox', `${b.x} ${b.y} ${b.w} ${b.h}`);
      this.map.innerHTML = L.nodes.map(n => `<rect class="${FT.sexClass(n.p)}" data-id="${n.p.id}" x="${n.x - n.w / 2}" y="${n.y}" width="${n.w}" height="${n.h}" rx="16"/>`).join('') + '<rect class="view"/>';
      this.mark();
      if (!this.first && this.host.clientWidth) this.home(false); else this.apply();
    }

    card(n) {
      const p = n.p, e = FT.esc, id = e(p.id), can = FT.store.can(p.branch);
      if (n.mate) return `<div class="node is-mate ${FT.sexClass(p)}${n.edge}" data-id="${id}" style="left:${n.x - n.w / 2}px;top:${n.y}px;width:${n.w}px;height:${n.h}px">
        <button class="card" data-pick="${id}" aria-label="${e(this.fam.nasab(p))}">${p.avatar ? FT.avatar(p, 24) : FT.icon('ring', 18)}<span class="nm">${e(p.name)}</span></button>${can ? `<div class="quick"><button data-ed="${id}" aria-label="تعديل ${e(p.name)}">${FT.icon('pencil', 12)}</button></div>` : ''}</div>`;
      const sub = p.kunya || p.job || '';
      const root = p.id === this.fam.root.id;
      const open = !this.collapsed.has(p.id), hue = FT.momColor(this.fam, p);
      return `<div class="node ${FT.sexClass(p)}${n.leaf ? ' leaf' : ''}${n.mates ? ' couple' : ''}${root ? ' root' : ''}${hue ? ' hue' : ''}" data-id="${id}" style="${hue ? `--m:${hue};` : ''}left:${n.x - n.w / 2}px;top:${n.y}px;width:${n.w}px;height:${n.h}px">
        <button class="card" data-pick="${id}" aria-label="${e(this.fam.nasab(p))}">${FT.avatar(p, n.leaf ? 30 : 46)}
          <span class="nm">${e(root ? FT.keep(p.full || p.name) : p.name)}</span>${sub && !root ? `<span class="sb">${e(sub)}</span>` : root ? '<span class="sb">الجد المؤسس</span>' : ''}</button>
        ${n.total ? `<button class="fold" data-fold="${id}" aria-expanded="${open}" aria-label="${open ? 'طي' : 'إظهار'} أبناء ${e(p.name)}">${open ? FT.icon('minus', 13) : n.total}</button>` : ''}${can ? `<div class="quick"><button data-ed="${id}" aria-label="تعديل ${e(p.name)}">${FT.icon('pencil', 14)}</button><button data-add="${id}" aria-label="إضافة ابن أو بنت لـ ${e(p.name)}">${FT.icon('plus', 16)}</button></div>` : ''}</div>`;
    }

    // إضاءة مسار النسب حتى الجد
    mark() {
      const p = this.sel && this.fam.get(this.sel);
      const on = new Set(), wires = new Set();
      if (p) {
        const base = p.spouseOf ? this.fam.get(p.spouseOf) : p;
        on.add(p.id);
        this.fam.line(base).forEach(q => { on.add(q.id); wires.add(q.id); });
      }
      this.host.classList.toggle('tracing', !!p);
      this.cards.querySelectorAll('.node').forEach(n => { n.classList.toggle('on', on.has(n.dataset.id)); n.classList.toggle('sel', n.dataset.id === this.sel); });
      this.map.querySelectorAll('[data-id]').forEach(n => n.classList.toggle('on', on.has(n.dataset.id)));
      this.wires.querySelectorAll('path').forEach(w => { const o = wires.has(w.dataset.c); w.classList.toggle('on', o); if (o) this.wires.append(w); });
    }
    select(id) { this.sel = id; this.mark(); }

    reveal(id) {
      const p = this.fam.get(id); if (!p) return;
      let changed = false;
      this.fam.line(p.spouseOf ? this.fam.get(p.spouseOf) : p).slice(p.spouseOf ? 0 : 1).forEach(q => { if (!p.spouseOf || q.id !== p.spouseOf) changed = this.collapsed.delete(q.id) || changed; });
      if (changed) this.render(this.fam);
    }
    // inset: المساحة التي ستغطيها نافذة الملف الشخصي
    focus(id, { k, inset = {}, animate = true } = {}) {
      this.reveal(id);
      const n = this.pos.get(id); if (!n || !this.host.clientWidth) return;
      const z = clamp(k || Math.max(this.v.k, 0.8), MIN, MAX);
      const w = this.host.clientWidth - (inset.left || 0), h = this.host.clientHeight - (inset.bottom || 0), t = this.pad().t;
      this.go({ k: z, x: (inset.left || 0) + w / 2 - n.x * z, y: Math.max((t + h) / 2, t + n.h * z / 2) - (n.y + n.h / 2) * z }, animate);
    }
    // المساحة التي يشغلها الشريط العلوي والسفلي
    pad() { return { t: 26, b: 30 }; }
    home(animate = true) {
      if (!this.L) return;
      this.first = true;
      const w = this.host.clientWidth, h = this.host.clientHeight, b = this.L.box, p = this.pad();
      const fit = Math.min(w / b.w, (h - p.t - p.b) / b.h);
      if (fit > 0.6) return this.fit(animate);
      // على الجوال نبدأ من الجد وزوجتيه بحجم مقروء بدل شجرة كاملة لا تُقرأ
      const r = this.pos.get(this.fam.root.id), k = clamp(w / (r.w + 90), 0.62, 0.9);
      this.go({ k, x: w / 2 - r.x * k, y: p.t + 10 }, animate);
    }
    fit(animate = true) {
      const w = this.host.clientWidth, h = this.host.clientHeight, b = this.L.box, p = this.pad();
      const k = clamp(Math.min(w / b.w, (h - p.t - p.b) / b.h), MIN, 1.1);
      this.go({ k, x: w / 2 - (b.x + b.w / 2) * k, y: p.t + (h - p.t - p.b - b.h * k) / 2 - b.y * k }, animate);
    }
    zoom(f, cx = this.host.clientWidth / 2, cy = this.host.clientHeight / 2, animate = false) {
      const { x, y } = this.v, k = clamp(this.v.k * f, MIN, MAX), r = k / this.v.k;
      this.go({ k, x: cx - (cx - x) * r, y: cy - (cy - y) * r }, animate);
    }
    go(to, animate) {
      cancelAnimationFrame(this.raf);
      if (!animate || matchMedia('(prefers-reduced-motion: reduce)').matches) { this.v = to; return this.apply(); }
      const a = this.v, t0 = performance.now(), D = 520;
      const step = t => {
        const q = clamp((t - t0) / D, 0, 1), e = 1 - (1 - q) ** 4;
        this.v = { k: a.k + (to.k - a.k) * e, x: a.x + (to.x - a.x) * e, y: a.y + (to.y - a.y) * e };
        this.apply();
        if (q < 1) this.raf = requestAnimationFrame(step);
      };
      this.raf = requestAnimationFrame(step);
    }
    apply() {
      if (!this.L || !this.host.clientWidth) return;
      const v = this.v, w = this.host.clientWidth, h = this.host.clientHeight, b = this.L.box, m = 90;
      // لا نسمح للشجرة بالخروج الكامل من الشاشة
      v.x = clamp(v.x, m - (b.x + b.w) * v.k, w - m - b.x * v.k);
      v.y = clamp(v.y, m - (b.y + b.h) * v.k, h - m - b.y * v.k);
      this.world.style.transform = `translate(${v.x}px,${v.y}px) scale(${v.k})`;
      this.stage.style.backgroundPosition = `${v.x}px ${v.y}px`;
      const r = this.map.querySelector('.view');
      if (r) for (const [k, val] of [['x', -v.x / v.k], ['y', -v.y / v.k], ['width', w / v.k], ['height', h / v.k], ['rx', 20]]) r.setAttribute(k, val);
    }

    bind() {
      const s = this.stage, pts = new Map();
      let moved = false, start = null, pinch = null;
      const at = e => { const r = this.host.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
      const two = () => { const [a, b] = [...pts.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; };
      s.addEventListener('pointerdown', e => {
        if (e.button) return;
        cancelAnimationFrame(this.raf);
        pts.set(e.pointerId, at(e));
        if (pts.size === 1) { moved = false; start = at(e); } else { moved = true; pinch = two(); }
      });
      addEventListener('pointermove', e => {
        const prev = pts.get(e.pointerId); if (!prev) return;
        const p = at(e); pts.set(e.pointerId, p);
        if (pts.size === 1) {
          if (!moved) {
            if (Math.hypot(p.x - start.x, p.y - start.y) < 7) { pts.set(e.pointerId, prev); return; }
            moved = true; s.classList.add('drag');
          }
          this.v = { ...this.v, x: this.v.x + p.x - prev.x, y: this.v.y + p.y - prev.y }; this.apply();
        } else if (pts.size === 2 && pinch) {
          const n = two();
          this.v = { ...this.v, x: this.v.x + n.x - pinch.x, y: this.v.y + n.y - pinch.y };
          this.zoom(n.d / pinch.d, n.x, n.y); pinch = n;
        }
      });
      const up = e => { pts.delete(e.pointerId); pinch = null; if (!pts.size) s.classList.remove('drag'); };
      addEventListener('pointerup', up); addEventListener('pointercancel', up);
      s.addEventListener('click', e => {
        if (moved && e.detail) { moved = false; return; } // نهاية سحب وليست ضغطة
        const f = e.target.closest('[data-fold]'), c = e.target.closest('[data-pick]');
        const add = e.target.closest('[data-add]'), ed = e.target.closest('[data-ed]');
        if (add) this.onAdd(add.dataset.add); else if (ed) this.onEdit(ed.dataset.ed);
        else if (f) this.toggle(f.dataset.fold); else if (c) this.onPick(c.dataset.pick); else if (this.sel) this.onPick(null);
      });
      s.addEventListener('wheel', e => { e.preventDefault(); const p = at(e); this.zoom(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : e.deltaMode ? 0.05 : 0.0016)), p.x, p.y); }, { passive: false });
      s.addEventListener('keydown', e => {
        const d = { ArrowLeft: [70, 0], ArrowRight: [-70, 0], ArrowUp: [0, 70], ArrowDown: [0, -70] }[e.key];
        if (d) { e.preventDefault(); this.go({ ...this.v, x: this.v.x + d[0], y: this.v.y + d[1] }); }
        else if (e.key === '+' || e.key === '=') this.zoom(1.2); else if (e.key === '-') this.zoom(1 / 1.2);
      });
      s.addEventListener('focusin', e => {
        const n = e.target.closest?.('.node');
        if (n && e.target.matches(':focus-visible')) this.focus(n.dataset.id, { k: this.v.k });
      });
      this.host.querySelector('.zoom').addEventListener('click', e => {
        const z = e.target.closest('[data-z]')?.dataset.z;
        if (z === 'in') this.zoom(1.3, undefined, undefined, true); if (z === 'out') this.zoom(1 / 1.3, undefined, undefined, true);
        if (z === 'fit') this.fit(); if (z === 'home') this.home();
      });
      const jump = e => {
        const q = new DOMPoint(e.clientX, e.clientY).matrixTransform(this.map.getScreenCTM().inverse());
        this.go({ ...this.v, x: this.host.clientWidth / 2 - q.x * this.v.k, y: this.host.clientHeight / 2 - q.y * this.v.k });
      };
      this.map.addEventListener('pointerdown', e => { this.map.setPointerCapture(e.pointerId); jump(e); });
      this.map.addEventListener('pointermove', e => { if (this.map.hasPointerCapture(e.pointerId)) jump(e); });
    }

    toggle(id) {
      const a = this.pos.get(id), sx = a.x * this.v.k + this.v.x, sy = a.y * this.v.k + this.v.y;
      this.collapsed.has(id) ? this.collapsed.delete(id) : this.collapsed.add(id);
      this.render(this.fam);
      const n = this.pos.get(id); // البطاقة تبقى تحت الإصبع بعد إعادة التوزيع
      this.go({ ...this.v, x: sx - n.x * this.v.k, y: sy - n.y * this.v.k });
      this.cards.querySelector(`[data-fold="${CSS.escape(id)}"]`)?.focus({ preventScroll: true });
    }
  }
  FT.Tree = Tree;
})();
