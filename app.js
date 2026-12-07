/* Bento: lay out your work as a bento grid.
   Plain JS, no framework. Pictures stay in this browser (IndexedDB). */
(() => {
  "use strict";

  if (!CanvasRenderingContext2D.prototype.roundRect) {
    CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
      r = Math.min(typeof r === "number" ? r : 0, w / 2, h / 2);
      this.moveTo(x + r, y);
      this.arcTo(x + w, y, x + w, y + h, r); this.arcTo(x + w, y + h, x, y + h, r);
      this.arcTo(x, y + h, x, y, r); this.arcTo(x, y, x + w, y, r);
      this.closePath();
    };
  }

  // ---------------------------------------------------------------- constants
  const FONT = '"Outfit", ui-sans-serif, system-ui, sans-serif';
  const SIZES = {
    "1:1":  { w: 1080, h: 1080, name: "Square post", shape: [22, 22] },
    "4:5":  { w: 1080, h: 1350, name: "Portrait post", shape: [20, 25] },
    "9:16": { w: 1080, h: 1920, name: "Story", shape: [14, 25] },
    "16:9": { w: 1920, h: 1080, name: "Slide", shape: [27, 15] },
  };
  const EXPORT_SCALE = 2;
  // Text box colours, from the Bento design system (DESIGN.md)
  const FILLS = [
    { bg: "#141415", fg: "#F2F2EF" },
    { bg: "#F5F4EF", fg: "#141415" },
    { bg: "#DDF247", fg: "#131314" },
    { bg: "#F5E86B", fg: "#131314" },
    { bg: "#E3E3E0", fg: "#141415" },
    { bg: "#2B5446", fg: "#F2F2EF" },
    { bg: "#2D3FBF", fg: "#F5F4EF" },
  ];
  const BG_COLORS = ["#EFEDE7", "#FFFFFF", "#DDF247", "#F5E86B", "#2B5446", "#77777A", "#141415"];
  const GRADIENTS = [
    { a: 135, c: ["#DDF247", "#F5E86B"] },
    { a: 135, c: ["#141415", "#2E2E31"] },
    { a: 160, c: ["#F3E7D3", "#C9D6E8"] },
    { a: 200, c: ["#FDE8B0", "#F2A6A0"] },
    { a: 120, c: ["#C9C2F0", "#F5F4EF"] },
    { a: 180, c: ["#2D3FBF", "#0F1747"] },
    { a: 150, c: ["#E4F0E6", "#9CC3B0"] },
  ];
  const STORE_KEY = "bento:v1";
  const REDUCED = matchMedia("(prefers-reduced-motion: reduce)");

  const DEFAULT_STATE = {
    ratio: "4:5",
    gap: 16,
    radius: 22,
    bg: { mode: "color", color: "#EFEDE7", gradient: 0 },
    title: { on: true, text: "Selected work", note: "", fill: 0 },
    number: { on: true, value: "", label: "pieces", fill: 2 },
    pics: [],          // [{id, w, h}]
    layoutMode: "auto", // one of LAYOUTS
    pin: null,          // {id, w, h, cols, rows}: a box the person sized by hand
    motion: { drift: false },
    layout: null,      // {cols, rows, rects:{id:{x,y,w,h}}, ratio, mode}
  };

  // ---------------------------------------------------------------- state
  let state = loadState();
  const media = new Map();   // id -> {url, img}
  let firstPaint = true;

  function loadState() {
    try {
      const s = JSON.parse(localStorage.getItem(STORE_KEY) || "null");
      if (s && typeof s === "object") {
        return {
          ...structuredClone(DEFAULT_STATE), ...s,
          bg: { ...DEFAULT_STATE.bg, ...(s.bg || {}) },
          title: { ...DEFAULT_STATE.title, ...(s.title || {}) },
          number: { ...DEFAULT_STATE.number, ...(s.number || {}) },
          motion: { ...DEFAULT_STATE.motion, ...(s.motion || {}) },
          ratio: SIZES[s.ratio] ? s.ratio : DEFAULT_STATE.ratio,
        };
      }
    } catch (e) { /* fresh start */ }
    return structuredClone(DEFAULT_STATE);
  }
  let saveTimer = 0;
  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) { /* storage full */ }
    }, 120);
  }

  // ---------------------------------------------------------------- IndexedDB
  const idb = (() => {
    let dbp;
    const open = () => dbp || (dbp = new Promise((res, rej) => {
      const r = indexedDB.open("bento", 1);
      r.onupgradeneeded = () => r.result.createObjectStore("pics");
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    }));
    const tx = async (mode, fn) => {
      const db = await open();
      return new Promise((res, rej) => {
        const t = db.transaction("pics", mode);
        const out = fn(t.objectStore("pics"));
        t.oncomplete = () => res(out && out.result);
        t.onerror = () => rej(t.error);
        t.onabort = () => rej(t.error);
      });
    };
    return {
      put: (id, v) => tx("readwrite", s => s.put(v, id)),
      get: (id) => tx("readonly", s => s.get(id)),
      del: (id) => tx("readwrite", s => s.delete(id)),
      clear: () => tx("readwrite", s => s.clear()),
    };
  })();

  // ---------------------------------------------------------------- dom
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const el = {
    stage: $("#stage"), stageArea: $("#stageArea"), grain: $("#grain"), empty: $("#empty"),
    dims: $("#dims"), shuffle: $("#shuffleBtn"), download: $("#downloadBtn"), video: $("#videoBtn"),
    panel: $("#panel"), thumbs: $("#thumbs"), clear: $("#clearBtn"), file: $("#fileInput"),
    toast: $("#toast"),
  };

  function icon(name) {
    const svg = window.LUCIDE && window.LUCIDE[name];
    if (!svg) return "";
    return `<svg class="ico" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${svg}</svg>`;
  }
  function hydrateIcons(root = document) {
    $$("i[data-icon]", root).forEach(i => { i.outerHTML = icon(i.dataset.icon); });
  }

  let toastTimer = 0;
  function toast(msg) {
    el.toast.textContent = msg;
    el.toast.classList.add("is-on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.toast.classList.remove("is-on"), 2600);
  }
  const buzz = (ms = 8) => { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) {} };

  // ---------------------------------------------------------------- items
  function items() {
    const list = state.pics.filter(p => !p.off).map(p => ({ id: p.id, kind: "pic", aspect: p.w / p.h }));
    if (!list.length) return list;
    if (state.title.on) list.push({ id: "title", kind: "title", aspect: 1.7 });
    if (state.number.on) list.push({ id: "number", kind: "number", aspect: 1.05 });
    return list;
  }
  const usedCount = () => state.pics.filter(p => !p.off).length;
  const numberText = () => (state.number.value.trim() || String(usedCount()));

  // ---------------------------------------------------------------- layout engine
  function mulberry(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function gridFor(W, H, n, mult = 1.75) {
    const target = Math.max(n, Math.round(n * mult));
    let best = null;
    for (let c = 1; c <= 16; c++) {
      const r = Math.max(1, Math.round((c * H) / W));
      const cells = c * r;
      if (cells < n) continue;
      const cellAsp = (W / c) / (H / r);
      const score = Math.abs(cells - target) + Math.abs(Math.log(cellAsp)) * 6;
      if (!best || score < best.score) best = { cols: c, rows: r, score };
    }
    return best;
  }

  // ---- Layouts: each one is a different way of cutting the grid. All fill it with no holes.
  const LAYOUTS = [
    { id: "auto",    name: "Made to fit", sub: "Boxes follow each picture's shape" },
    { id: "hero",    name: "Hero",        sub: "One big picture leads" },
    { id: "even",    name: "Even",        sub: "Boxes close to the same size" },
    { id: "columns", name: "Columns",     sub: "Stacked in upright columns" },
    { id: "rows",    name: "Rows",        sub: "Laid out in wide bands" },
    { id: "mosaic",  name: "Mosaic",      sub: "A lively mix of sizes" },
  ];
  const SPLIT = {
    auto:   { axis: "auto",   spread: 0.7, jitter: 1.1 },
    even:   { axis: "auto",   spread: 0,   jitter: 0, balanced: true },
    mosaic: { axis: "random", spread: 0.95, jitter: 1.8 },
    stackX: { axis: "x",      spread: 0.5, jitter: 1.1 },
    stackY: { axis: "y",      spread: 0.5, jitter: 1.1 },
  };

  // Guillotine split: always fills the rect with no holes.
  function split(rect, n, cw, ch, rnd, o = SPLIT.auto) {
    if (n === 1) return [{ ...rect }];
    for (let attempt = 0; attempt < 6; attempt++) {
      const n1 = o.balanced
        ? (rnd() < 0.5 ? Math.floor(n / 2) : Math.ceil(n / 2))
        : Math.max(1, Math.min(n - 1, Math.round(n / 2 + (rnd() - 0.5) * n * o.spread)));
      const n2 = n - n1;
      const wide = rect.w * cw >= rect.h * ch;
      let axes;
      if (o.axis === "x") axes = ["x"];
      else if (o.axis === "y") axes = ["y"];
      else if (o.axis === "random") axes = rnd() < 0.5 ? ["x", "y"] : ["y", "x"];
      else { axes = wide ? ["x", "y"] : ["y", "x"]; if (!o.balanced && rnd() < 0.18) axes.reverse(); }
      for (const ax of axes) {
        const L = ax === "x" ? rect.w : rect.h;
        const O = ax === "x" ? rect.h : rect.w;
        if (L < 2) continue;
        const ok = l => l * O >= n1 && (L - l) * O >= n2;
        let L1 = Math.max(1, Math.min(L - 1, Math.round((L * n1) / n + (rnd() - 0.5) * o.jitter)));
        if (!ok(L1)) {
          let f = -1;
          for (let l = 1; l < L; l++) if (ok(l) && (f < 0 || Math.abs(l - L1) < Math.abs(f - L1))) f = l;
          if (f < 0) continue;
          L1 = f;
        }
        const a = ax === "x" ? { x: rect.x, y: rect.y, w: L1, h: rect.h } : { x: rect.x, y: rect.y, w: rect.w, h: L1 };
        const b = ax === "x" ? { x: rect.x + L1, y: rect.y, w: L - L1, h: rect.h } : { x: rect.x, y: rect.y + L1, w: rect.w, h: L - L1 };
        const A = split(a, n1, cw, ch, rnd, o);
        const B = A && split(b, n2, cw, ch, rnd, o);
        if (A && B) return A.concat(B);
      }
    }
    return null;
  }

  // Columns (axis "x") or rows (axis "y"): cut into k strips, then stack inside each strip.
  function strips(full, n, cw, ch, rnd, axis) {
    const L = axis === "x" ? full.w : full.h;     // strips run across this length
    const O = axis === "x" ? full.h : full.w;     // and each holds up to O items
    const kMin = Math.ceil(n / O);
    let k = Math.round(Math.sqrt(n * (axis === "x" ? (full.w * cw) / (full.h * ch) : (full.h * ch) / (full.w * cw))));
    k = Math.max(kMin, Math.min(L, Math.max(2, k) + (rnd() < 0.3 ? 1 : 0)));
    if (n < 2) k = 1;
    if (k > L) return null;
    const counts = Array(k).fill(Math.floor(n / k));
    for (let i = 0, extra = n % k; i < extra; i++) counts[Math.floor(rnd() * k)]++;
    if (counts.some(c => c < 1 || c > O)) return null;
    const widths = Array(k).fill(Math.floor(L / k));
    for (let i = 0, extra = L % k; i < extra; i++) widths[(i * 2 + Math.floor(rnd() * k)) % k]++;
    const out = [];
    let at = 0;
    for (let i = 0; i < k; i++) {
      const r = axis === "x" ? { x: full.x + at, y: full.y, w: widths[i], h: full.h } : { x: full.x, y: full.y + at, w: full.w, h: widths[i] };
      const part = split(r, counts[i], cw, ch, rnd, axis === "x" ? SPLIT.stackY : SPLIT.stackX);
      if (!part) return null;
      out.push(...part);
      at += widths[i];
    }
    return out;
  }

  function hero(full, n, cw, ch, rnd) {
    if (n === 1) return [{ ...full, hero: true }];
    const wide = full.w * cw >= full.h * ch;
    const ax = wide ? "x" : "y";
    const L = ax === "x" ? full.w : full.h, O = ax === "x" ? full.h : full.w;
    let L1 = Math.max(1, Math.min(L - 1, Math.round(L * (0.58 + rnd() * 0.1))));
    while (L1 > 1 && (L - L1) * O < n - 1) L1--;
    if ((L - L1) * O < n - 1) return null;
    const first = rnd() < 0.5;
    const big = ax === "x"
      ? { x: first ? full.x : full.x + L - L1, y: full.y, w: L1, h: full.h }
      : { x: full.x, y: first ? full.y : full.y + L - L1, w: full.w, h: L1 };
    const rest = ax === "x"
      ? { x: first ? full.x + L1 : full.x, y: full.y, w: L - L1, h: full.h }
      : { x: full.x, y: first ? full.y + L1 : full.y, w: full.w, h: L - L1 };
    const others = split(rest, n - 1, cw, ch, rnd, SPLIT.auto);
    return others && [{ ...big, hero: true }, ...others];
  }

  function cut(mode, full, n, cw, ch, rnd) {
    if (mode === "hero") return hero(full, n, cw, ch, rnd);
    if (mode === "columns") return strips(full, n, cw, ch, rnd, "x");
    if (mode === "rows") return strips(full, n, cw, ch, rnd, "y");
    return split(full, n, cw, ch, rnd, SPLIT[mode] || SPLIT.auto);
  }

  function gridForMode(mode, W, H, n) {
    // Even wants about one cell per box; the others want room to vary sizes.
    if (mode === "hero") return gridFor(W, H, n, 3.2);
    if (mode === "mosaic") return gridFor(W, H, n, 2.6);
    if (mode === "columns" || mode === "rows") return gridFor(W, H, n, 2.2);
    if (mode !== "even") return gridFor(W, H, n);
    let best = null;
    for (let c = 1; c <= 16; c++) {
      const r = Math.max(1, Math.round((c * H) / W));
      if (c * r < n) continue;
      const score = (c * r - n) * 3 + Math.abs(Math.log((W / c) / (H / r))) * 4;
      if (!best || score < best.score) best = { cols: c, rows: r, score };
    }
    return best;
  }

  function candidate(list, grid, cw, ch, rnd, mode, prev) {
    const leaves = cut(mode, { x: 0, y: 0, w: grid.cols, h: grid.rows }, list.length, cw, ch, rnd);
    if (!leaves) return null;
    return match(list, leaves, grid, cw, ch, rnd, mode, prev);
  }

  // Give each box a leaf: shapes matched by aspect, hero kept for pictures, and
  // (when prev is given) boxes kept near where they were.
  function match(list, leaves, grid, cw, ch, rnd, mode, prev) {
    const la = r => Math.log((r.w * cw) / (r.h * ch));
    const L = leaves.map(r => ({ r, k: la(r) + (rnd() - 0.5) * 0.1 })).sort((a, b) => a.k - b.k);
    const I = list.map(it => ({ it, k: Math.log(it.aspect) + (rnd() - 0.5) * 0.5 })).sort((a, b) => a.k - b.k);
    const rects = {};
    let cost = 0;
    I.forEach((entry, i) => {
      const { hero: isHero, ...r } = L[i].r;
      rects[entry.it.id] = r;
      const d = la(r) - Math.log(entry.it.aspect);
      cost += d * d * (mode === "auto" || mode === "hero" ? 1 : 0.35);
      const ex = Math.abs(la(r)) - Math.log(mode === "columns" || mode === "rows" ? 3.6 : 2.8);
      if (ex > 0) cost += ex * ex * 3;
      if (isHero && entry.it.kind !== "pic") cost += 20;   // the hero is always a picture
      const p = prev && prev[entry.it.id];
      if (p) cost += (1.4 * (Math.abs(r.x - p.x) + Math.abs(r.y - p.y) + Math.abs(r.w - p.w) + Math.abs(r.h - p.h))) / (grid.cols + grid.rows);
    });
    return { rects, cost };
  }

  // One box keeps the size the person gave it; the others fill the four
  // rectangles around it (above, below, left, right), so there are never holes.
  function pinned(list, grid, cw, ch, rnd, mode, pin, prev) {
    const others = list.filter(i => i.id !== pin.id);
    const W = grid.cols, H = grid.rows;
    const pw = Math.min(pin.w, W), ph = Math.min(pin.h, H);
    const anchor = prev && prev[pin.id];
    const out = [];
    for (let y = 0; y <= H - ph; y++) for (let x = 0; x <= W - pw; x++) {
      const regs = [
        { x: 0, y: 0, w: W, h: y }, { x: 0, y: y + ph, w: W, h: H - y - ph },
        { x: 0, y, w: x, h: ph }, { x: x + pw, y, w: W - x - pw, h: ph },
      ].filter(r => r.w > 0 && r.h > 0);
      if (regs.length > others.length || (!others.length && regs.length)) continue;
      for (let t = 0; t < 2; t++) {
        const counts = regs.map(() => 1);
        const areas = regs.map(r => r.w * r.h);
        let left = others.length - regs.length;
        while (left > 0) {
          const caps = regs.map((r, i) => areas[i] - counts[i]);
          const tot = caps.reduce((a, b) => a + b, 0);
          if (!tot) break;
          let v = rnd() * tot, i = 0;
          while (v >= caps[i]) { v -= caps[i]; i++; }
          counts[i]++; left--;
        }
        if (left > 0) continue;
        const leaves = [];
        let ok = true;
        for (let i = 0; i < regs.length && ok; i++) {
          const part = split(regs[i], counts[i], cw, ch, rnd, SPLIT[mode] || SPLIT.auto);
          if (part) leaves.push(...part); else ok = false;
        }
        if (!ok) continue;
        const m = match(others, leaves, grid, cw, ch, rnd, mode, prev);
        m.rects[pin.id] = { x, y, w: pw, h: ph };
        if (anchor) m.cost += (3 * (Math.abs(x - anchor.x) + Math.abs(y - anchor.y))) / (W + H);
        out.push(m);
      }
    }
    return out.sort((a, b) => a.cost - b.cost);
  }

  const signature = rects => Object.keys(rects).sort().map(k => `${k}:${rects[k].x},${rects[k].y},${rects[k].w},${rects[k].h}`).join("|");

  // Ranked candidates for a mode; the caller picks one.
  function rank(list, ratio, mode, rnd, tries = 90) {
    const S = SIZES[ratio];
    const grid = gridForMode(mode, S.w, S.h, list.length);
    const cw = S.w / grid.cols, ch = S.h / grid.rows;
    const cands = [];
    for (let i = 0; i < tries; i++) {
      const c = candidate(list, grid, cw, ch, rnd, mode);
      if (c) cands.push(c);
    }
    if (!cands.length && mode !== "auto") return rank(list, ratio, "auto", rnd, tries);
    cands.sort((a, b) => a.cost - b.cost);
    return { grid, cands };
  }

  function makeLayout(avoidCurrent, opts = {}) {
    const list = items();
    if (!list.length) return null;
    const mode = state.layoutMode;
    const rnd = mulberry((Math.random() * 2 ** 31) | 0);
    const prev = !avoidCurrent && state.layout && state.layout.ratio === state.ratio ? state.layout.rects : null;
    const pin = state.pin && list.some(i => i.id === state.pin.id) ? state.pin : null;
    let grid, cands;
    if (pin) {
      const S = SIZES[state.ratio];
      grid = { cols: pin.cols, rows: pin.rows };
      if (!grid.cols || grid.cols * grid.rows < list.length) {
        grid = gridForMode(mode, S.w, S.h, list.length);
        pin.w = Math.max(1, Math.round(pin.w * grid.cols / (pin.cols || grid.cols)));
        pin.h = Math.max(1, Math.round(pin.h * grid.rows / (pin.rows || grid.rows)));
        pin.cols = grid.cols; pin.rows = grid.rows;
      }
      cands = pinned(list, grid, S.w / grid.cols, S.h / grid.rows, rnd, mode, pin, prev);
      if (!cands.length) return null;
    } else {
      ({ grid, cands } = rank(list, state.ratio, mode, rnd));
      if (!cands.length) return null;
    }
    if (opts.best) return { cols: grid.cols, rows: grid.rows, rects: cands[0].rects, ratio: state.ratio, mode };
    const cur = avoidCurrent && state.layout ? signature(state.layout.rects) : null;
    const pool = [];
    const seen = new Set();
    for (const c of cands) {
      const sig = signature(c.rects);
      if (sig === cur || seen.has(sig)) continue;
      seen.add(sig); pool.push(c);
      if (pool.length >= 6) break;
    }
    const pick = (pool.length ? pool : cands)[Math.floor(Math.random() * Math.min(pool.length || 1, 6))];
    return { cols: grid.cols, rows: grid.rows, rects: pick.rects, ratio: state.ratio, mode };
  }

  function layoutValid() {
    const L = state.layout;
    if (!L || L.ratio !== state.ratio || (L.mode || "auto") !== state.layoutMode) return false;
    if (state.pin && L.rects[state.pin.id] && (L.rects[state.pin.id].w !== state.pin.w || L.rects[state.pin.id].h !== state.pin.h)) return false;
    const ids = items().map(i => i.id);
    if (ids.length !== Object.keys(L.rects).length) return false;
    return ids.every(id => L.rects[id]);
  }

  // Geometry in design pixels (the 1x export size).
  function geometry() {
    const S = SIZES[state.ratio];
    const L = state.layout;
    const g = state.gap;
    const pad = g;
    const cw = (S.w - pad * 2 - g * (L.cols - 1)) / L.cols;
    const ch = (S.h - pad * 2 - g * (L.rows - 1)) / L.rows;
    const out = {};
    for (const [id, r] of Object.entries(L.rects)) {
      out[id] = {
        x: pad + r.x * (cw + g),
        y: pad + r.y * (ch + g),
        w: r.w * cw + (r.w - 1) * g,
        h: r.h * ch + (r.h - 1) * g,
      };
    }
    return out;
  }
  const radiusFor = (b) => Math.min(state.radius, b.w / 2, b.h / 2);

  // ---------------------------------------------------------------- text drawing (shared by screen + export)
  function wrap(ctx, words, maxW) {
    const lines = [];
    let line = "";
    for (const w of words) {
      if (ctx.measureText(w).width > maxW) return null;
      const t = line ? line + " " + w : w;
      if (ctx.measureText(t).width <= maxW) line = t;
      else { lines.push(line); line = w; }
    }
    if (line) lines.push(line);
    return lines;
  }
  function fit(ctx, text, weight, maxW, maxH, lh, maxSize) {
    const words = text.trim().split(/\s+/).filter(Boolean);
    if (!words.length) return { size: 0, lines: [] };
    let lo = 6, hi = Math.max(8, maxSize), best = null;
    for (let i = 0; i < 20; i++) {
      const mid = (lo + hi) / 2;
      ctx.font = `${weight} ${mid}px ${FONT}`;
      const lines = wrap(ctx, words, maxW);
      if (lines && lines.length * mid * lh <= maxH) { best = { size: mid, lines }; lo = mid; }
      else hi = mid;
    }
    if (!best) { ctx.font = `${weight} 6px ${FONT}`; best = { size: 6, lines: wrap(ctx, words, 1e9) || [text] }; }
    return best;
  }

  // Draws the inside of a text box at design scale into (0,0,w,h). ctx is already scaled.
  function drawTextBox(ctx, kind, w, h, withFill) {
    const t = kind === "title" ? state.title : state.number;
    const fill = FILLS[t.fill] || FILLS[0];
    if (withFill) { ctx.fillStyle = fill.bg; ctx.fillRect(0, 0, w, h); }
    ctx.fillStyle = fill.fg;
    ctx.textBaseline = "alphabetic";
    ctx.textAlign = "left";
    const p = Math.max(16, Math.min(52, Math.min(w, h) * 0.085));
    const smallSize = Math.max(13, Math.min(30, Math.min(w, h) * 0.07));

    if (kind === "title") {
      let top = p;
      const note = state.title.note.trim();
      if (note) {
        ctx.font = `500 ${smallSize}px ${FONT}`;
        ctx.globalAlpha = 0.72;
        ctx.fillText(ellipsize(ctx, note, w - p * 2), p, p + smallSize * 0.8);
        ctx.globalAlpha = 1;
        top = p + smallSize * 1.6;
      }
      const text = state.title.text.trim() || "Selected work";
      const lh = 0.98;
      const f = fit(ctx, text, 600, w - p * 2, h - top - p, lh, Math.min(h * 0.42, 240));
      ctx.font = `600 ${f.size}px ${FONT}`;
      const startY = h - p - f.lines.length * f.size * lh;
      f.lines.forEach((ln, i) => ctx.fillText(ln, p - f.size * 0.04, startY + (i + 0.8) * f.size * lh));
    } else {
      const label = state.number.label.trim();
      let bottom = h - p;
      if (label) {
        const ls = Math.max(15, Math.min(44, Math.min(w, h) * 0.1));
        ctx.font = `500 ${ls}px ${FONT}`;
        ctx.globalAlpha = 0.8;
        ctx.fillText(ellipsize(ctx, label, w - p * 2), p, bottom - ls * 0.12);
        ctx.globalAlpha = 1;
        bottom -= ls * 1.45;
      }
      const f = fit(ctx, numberText(), 400, w - p * 2, bottom - p, 0.86, Math.min(h * 0.75, 420));
      ctx.font = `400 ${f.size}px ${FONT}`;
      const startY = bottom - f.lines.length * f.size * 0.86;
      f.lines.forEach((ln, i) => ctx.fillText(ln, p - f.size * 0.05, startY + (i + 0.8) * f.size * 0.86));
    }
  }
  function ellipsize(ctx, s, maxW) {
    if (ctx.measureText(s).width <= maxW) return s;
    while (s.length > 1 && ctx.measureText(s + "…").width > maxW) s = s.slice(0, -1);
    return s + "…";
  }

  // ---------------------------------------------------------------- background
  let grainTile = null;
  function getGrainTile() {
    if (grainTile) return grainTile;
    const c = document.createElement("canvas");
    c.width = c.height = 180;
    const x = c.getContext("2d");
    const d = x.createImageData(180, 180);
    const rnd = mulberry(1337);
    for (let i = 0; i < d.data.length; i += 4) {
      const v = rnd() < 0.5 ? 0 : 255;
      d.data[i] = d.data[i + 1] = d.data[i + 2] = v;
      d.data[i + 3] = Math.floor(rnd() * rnd() * 95);
    }
    x.putImageData(d, 0, 0);
    grainTile = { canvas: c, url: c.toDataURL() };
    return grainTile;
  }
  function cssBackground() {
    const b = state.bg;
    if (b.mode === "gradient") {
      const g = GRADIENTS[b.gradient] || GRADIENTS[0];
      return `linear-gradient(${g.a}deg, ${g.c[0]}, ${g.c[1]})`;
    }
    return b.color;
  }
  function paintBackground(ctx, W, H) {
    const b = state.bg;
    if (b.mode === "gradient") {
      const g = GRADIENTS[b.gradient] || GRADIENTS[0];
      const a = (g.a * Math.PI) / 180;
      const dx = Math.sin(a), dy = -Math.cos(a);
      const len = Math.abs(W * Math.sin(a)) + Math.abs(H * Math.cos(a));
      const cx = W / 2, cy = H / 2;
      const grad = ctx.createLinearGradient(cx - dx * len / 2, cy - dy * len / 2, cx + dx * len / 2, cy + dy * len / 2);
      grad.addColorStop(0, g.c[0]); grad.addColorStop(1, g.c[1]);
      ctx.fillStyle = grad;
    } else ctx.fillStyle = b.color;
    ctx.fillRect(0, 0, W, H);
    if (b.mode === "grain") {
      const tile = getGrainTile();
      const pat = ctx.createPattern(tile.canvas, "repeat");
      ctx.fillStyle = pat;
      ctx.fillRect(0, 0, W, H);
    }
  }

  // ---------------------------------------------------------------- render
  let stageScale = 1;
  const boxes = new Map(); // id -> element

  function fitStage() {
    const S = SIZES[state.ratio];
    const a = el.stageArea.getBoundingClientRect();
    const s = Math.min(a.width / S.w, a.height / S.h);
    stageScale = s > 0 ? s : 0.3;
    el.stage.style.width = `${S.w * stageScale}px`;
    el.stage.style.height = `${S.h * stageScale}px`;
  }

  function render(opts = {}) {
    const S = SIZES[state.ratio];
    fitStage();
    el.dims.innerHTML = `<div><div class="out-label">Download size</div><div class="out-num">${S.w * EXPORT_SCALE}<span> × ${S.h * EXPORT_SCALE}</span></div></div><div class="out-meta">${state.ratio} ${S.name.toLowerCase()}<br>PNG, 2× sharp</div>`;

    // background
    el.stage.style.background = cssBackground();
    if (state.bg.mode === "grain") {
      const t = getGrainTile();
      el.grain.style.backgroundImage = `url(${t.url})`;
      el.grain.style.backgroundSize = `${180 * stageScale}px`;
    }
    el.stage.classList.toggle("has-grain", state.bg.mode === "grain");

    const list = items();
    const empty = list.length === 0;
    el.stage.classList.toggle("is-empty", empty);
    $(".empty-title").textContent = state.pics.length ? "Pick pictures to show" : "Drop your pictures here";
    $(".empty-sub").textContent = state.pics.length ? "Tap pictures in the Pictures tab to put them in the grid." : "Bento lays them out for you. Nothing is uploaded.";
    $("#tray").classList.toggle("is-empty", empty);
    el.shuffle.disabled = empty;
    el.download.disabled = empty;
    el.video.disabled = empty;

    if (!empty && !layoutValid()) state.layout = makeLayout(false);
    if (!empty && !state.layout) return;
    const geo = empty ? {} : geometry();
    const live = new Set(list.map(i => i.id));

    // remove stale boxes
    for (const [id, b] of boxes) {
      if (!live.has(id)) { b.remove(); boxes.delete(id); }
    }

    let enterIndex = 0;
    const order = list.slice().sort((a, b) => {
      const ra = state.layout.rects[a.id], rb = state.layout.rects[b.id];
      return (ra.y - rb.y) || (ra.x - rb.x);
    });
    order.forEach((it, i) => {
      let b = boxes.get(it.id);
      const g = geo[it.id];
      const isNew = !b;
      if (isNew) {
        b = createBox(it);
        boxes.set(it.id, b);
        el.stage.appendChild(b);
        b.style.transition = "none";
      }
      b.style.left = `${g.x * stageScale}px`;
      b.style.top = `${g.y * stageScale}px`;
      b.style.width = `${g.w * stageScale}px`;
      b.style.height = `${g.h * stageScale}px`;
      b.querySelector(".box-inner").style.borderRadius = `${radiusFor(g) * stageScale}px`;
      b.style.transitionDelay = opts.stagger && !REDUCED.matches ? `${i * 22}ms` : "0ms";
      if (isNew) {
        b.offsetWidth; // commit position before re-enabling transitions
        b.style.transition = "";
        if (!REDUCED.matches) {
          b.style.setProperty("--d", `${(firstPaint ? 120 : 0) + enterIndex++ * (firstPaint ? 70 : 45)}ms`);
          b.classList.add("enter");
          b.addEventListener("animationend", () => b.classList.remove("enter"), { once: true });
        }
      }
      b.setAttribute("aria-label", it.kind === "pic" ? `Picture ${state.pics.findIndex(p => p.id === it.id) + 1}` : it.kind === "title" ? "Title box" : "Number box");
      if (it.kind !== "pic") drawBoxText(b, it.kind, g);
    });
    if (!empty) firstPaint = false;
    renderLayouts();
    syncSelection();
    save();
  }

  function createBox(it) {
    const b = document.createElement("div");
    b.className = `box box-${it.kind}`;
    b.dataset.id = it.id;
    b.tabIndex = 0;
    const inner = document.createElement("div");
    inner.className = "box-inner";
    b.appendChild(inner);
    if (it.kind === "pic") {
      const m = media.get(it.id);
      if (m && m.kind === "video") {
        const v = makeVideo(m.url);
        v.autoplay = true;
        inner.appendChild(v);
        v.play().catch(() => {});
      } else {
        const img = new Image();
        img.alt = "";
        img.decoding = "async";
        img.draggable = false;
        if (m) img.src = m.url;
        inner.appendChild(img);
      }
    } else {
      inner.appendChild(document.createElement("canvas"));
    }
    return b;
  }

  function drawBoxText(b, kind, g) {
    const t = kind === "title" ? state.title : state.number;
    const fill = FILLS[t.fill] || FILLS[0];
    const inner = b.querySelector(".box-inner");
    inner.style.background = fill.bg;
    const c = inner.querySelector("canvas");
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    const cssW = g.w * stageScale, cssH = g.h * stageScale;
    const key = [cssW, cssH, dpr, JSON.stringify(t), numberText(), fontsReady].join("/");
    if (c.dataset.key === key) return;
    c.dataset.key = key;
    c.width = Math.max(1, Math.round(cssW * dpr));
    c.height = Math.max(1, Math.round(cssH * dpr));
    c.style.width = `${cssW}px`;
    c.style.height = `${cssH}px`;
    const ctx = c.getContext("2d");
    ctx.setTransform(stageScale * dpr, 0, 0, stageScale * dpr, 0, 0);
    drawTextBox(ctx, kind, g.w, g.h, false);
  }

  // ---------------------------------------------------------------- layout picker
  const layoutLists = $$("[data-layouts]");
  const PLACEHOLDER = [0.75, 1.5, 1, 0.62, 1.33].map((a, i) => ({ id: "s" + i, kind: "pic", aspect: a }))
    .concat([{ id: "title", kind: "title", aspect: 1.7 }, { id: "number", kind: "number", aspect: 1.05 }]);
  const seedOf = str => [...str].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) | 0, 7);
  let layoutKey = "";
  function renderLayouts() {
    const real = items();
    const list = real.length ? real : PLACEHOLDER;
    const S = SIZES[state.ratio];
    const key = [state.ratio, state.layoutMode, list.map(i => i.id + ":" + i.aspect.toFixed(2)).join(","), state.layout ? signature(state.layout.rects) : ""].join("|");
    if (key === layoutKey) return;
    layoutKey = key;
    const cache = {};
    const preview = (mode) => {
      if (cache[mode]) return cache[mode];
      let g, rects;
      if (real.length && mode === state.layoutMode && state.layout) { g = state.layout; rects = state.layout.rects; }
      else { const r = rank(list, state.ratio, mode, mulberry(seedOf(mode + state.ratio)), 40); g = r.grid; rects = (r.cands[0] || {}).rects || {}; }
      return (cache[mode] = list.map(it => {
        const r = rects[it.id];
        if (!r) return "";
        return `<i class="lt lt-${it.kind}" style="left:${(r.x / g.cols) * 100}%;top:${(r.y / g.rows) * 100}%;width:${(r.w / g.cols) * 100}%;height:${(r.h / g.rows) * 100}%"></i>`;
      }).join(""));
    };
    layoutLists.forEach(container => {
      const [mw, mh] = (container.dataset.max || "132x88").split("x").map(Number);
      const k = Math.min(mw / S.w, mh / S.h);
      const pw = Math.round(S.w * k), ph = Math.round(S.h * k);
      if (container.children.length !== LAYOUTS.length) {
        container.innerHTML = LAYOUTS.map(L => `<button type="button" class="layout" role="radio" data-mode="${L.id}"><span class="lpf"><span class="lp"></span></span><span class="lmeta"><span class="ln">${L.name}</span><span class="ls">${L.sub}</span></span></button>`).join("");
      }
      $$(".layout", container).forEach(b => {
        const lp = $(".lp", b);
        lp.style.width = pw + "px"; lp.style.height = ph + "px";
        // keep tiles that exist so they glide to their new places
        const fresh = document.createElement("div");
        fresh.innerHTML = preview(b.dataset.mode);
        const want = [...fresh.children];
        const have = [...lp.children];
        if (have.length === want.length) want.forEach((t, i) => { have[i].className = t.className; have[i].style.cssText = t.style.cssText; });
        else { lp.innerHTML = ""; want.forEach(t => lp.appendChild(t)); }
        b.setAttribute("aria-checked", String(b.dataset.mode === state.layoutMode));
      });
    });
  }
  layoutLists.forEach(container => container.addEventListener("click", e => {
    const b = e.target.closest(".layout");
    if (!b || b.dataset.mode === state.layoutMode) return;
    state.layoutMode = b.dataset.mode;
    state.pin = null;
    if (items().length) state.layout = makeLayout(false);
    buzz(6);
    render({ stagger: true });
  }));

  // ---------------------------------------------------------------- select a box: resize, hide, delete
  let selected = null;
  const selbar = $("#selbar");
  function select(id) {
    selected = id;
    syncSelection();
    if (id) buzz(5);
  }
  function syncSelection() {
    if (selected && !boxes.has(selected)) selected = null;
    for (const [id, b] of boxes) b.classList.toggle("is-selected", id === selected);
    el.stage.classList.toggle("has-selection", !!selected);
    $("#tray").classList.toggle("has-selection", !!selected);
    selbar.hidden = !selected;
    $("#trayHint").textContent = selected
      ? "Width and height count grid steps. The other boxes make room."
      : "Tap a box to resize, hide or delete it. Drag one onto another to swap them.";
    if (!selected) return;
    const r = state.layout.rects[selected];
    $("#selW").textContent = r.w;
    $("#selH").textContent = r.h;
    const isPic = selected !== "title" && selected !== "number";
    $('[data-act="edit"]', selbar).hidden = isPic;
    $('[data-act="delete"]', selbar).hidden = !isPic;
    $('[data-act="fit"]', selbar).hidden = !(state.pin && state.pin.id === selected);
    $('[data-act="w-"]', selbar).disabled = r.w <= 1;
    $('[data-act="h-"]', selbar).disabled = r.h <= 1;
    $('[data-act="w+"]', selbar).disabled = r.w >= state.layout.cols;
    $('[data-act="h+"]', selbar).disabled = r.h >= state.layout.rows;
  }
  // Halve the cells (an exact copy at double resolution) so hand sizing has finer steps.
  function refine(L) {
    if (L.cols * L.rows >= 48 || L.cols >= 8) return L;
    const rects = {};
    for (const [id, r] of Object.entries(L.rects)) rects[id] = { x: r.x * 2, y: r.y * 2, w: r.w * 2, h: r.h * 2 };
    return { ...L, cols: L.cols * 2, rows: L.rows * 2, rects };
  }
  function resizeSelected(dw, dh) {
    state.layout = refine(state.layout);
    if (state.pin && (state.pin.cols !== state.layout.cols)) {
      state.pin = { ...state.pin, w: state.pin.w * 2, h: state.pin.h * 2, cols: state.layout.cols, rows: state.layout.rows };
    }
    const L = state.layout, r = L.rects[selected];
    const w = Math.max(1, Math.min(L.cols, r.w + dw)), h = Math.max(1, Math.min(L.rows, r.h + dh));
    if (w === r.w && h === r.h) return;
    const before = state.pin;
    state.pin = { id: selected, w, h, cols: L.cols, rows: L.rows };
    const next = makeLayout(false, { best: true });
    if (!next) {
      state.pin = before;
      selbar.classList.remove("nudge"); selbar.offsetWidth; selbar.classList.add("nudge");
      toast("There isn't room for that size with this many boxes.");
      return;
    }
    state.layout = next;
    buzz(6);
    render();
  }
  selbar.addEventListener("click", e => {
    const b = e.target.closest("button");
    if (!b || !selected) return;
    const act = b.dataset.act, id = selected;
    if (act === "w+") resizeSelected(1, 0);
    else if (act === "w-") resizeSelected(-1, 0);
    else if (act === "h+") resizeSelected(0, 1);
    else if (act === "h-") resizeSelected(0, -1);
    else if (act === "fit") { state.pin = null; state.layout = makeLayout(false); render(); }
    else if (act === "edit") openTab("text", id === "title" ? "#titleText" : "#numberValue");
    else if (act === "done") select(null);
    else if (act === "hide") {
      if (state.pin && state.pin.id === id) state.pin = null;
      select(null);
      if (id === "title" || id === "number") {
        const sw = $(id === "title" ? "#titleOn" : "#numberOn");
        sw.checked = false; sw.dispatchEvent(new Event("change"));
        toast(`${id === "title" ? "Title" : "Number"} box hidden. Turn it back on in Text.`);
      } else {
        const p = state.pics.find(p => p.id === id);
        if (p) p.off = true;
        state.layout = null;
        render({ stagger: true });
        renderThumbs();
        toast("Left out of the grid. Tap it in Pictures to put it back.");
      }
    } else if (act === "delete") {
      if (!b.classList.contains("is-confirm")) {
        b.classList.add("is-confirm");
        b.innerHTML = "Delete?";
        clearTimeout(b._t);
        b._t = setTimeout(() => { b.classList.remove("is-confirm"); b.innerHTML = icon("trash-2"); }, 2600);
        return;
      }
      clearTimeout(b._t);
      b.classList.remove("is-confirm"); b.innerHTML = icon("trash-2");
      select(null);
      removePic(id);
      renderThumbs();
      toast("Picture deleted");
    }
  });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && selected) select(null); });
  $("#tray").addEventListener("pointerdown", e => {
    if (selected && !e.target.closest(".box") && !e.target.closest(".selbar") && !e.target.closest("button")) select(null);
  });

  // ---------------------------------------------------------------- shuffle
  el.shuffle.addEventListener("click", () => {
    if (!items().length) return;
    const next = makeLayout(true);
    if (!next) return;
    state.layout = next;
    const ic = $(".shuffle-icon", el.shuffle);
    spin += 180;
    ic.style.transform = `rotate(${spin}deg)`;
    buzz(6);
    render({ stagger: true });
  });
  let spin = 0;

  // ---------------------------------------------------------------- drag to swap
  let drag = null;
  el.stage.addEventListener("pointerdown", e => {
    const b = e.target.closest(".box");
    if (!b || (e.pointerType === "mouse" && e.button !== 0)) return;
    drag = { b, id: b.dataset.id, x0: e.clientX, y0: e.clientY, dx: 0, dy: 0, lifted: false, target: null, pid: e.pointerId };
    b.setPointerCapture(e.pointerId);
  });
  el.stage.addEventListener("pointermove", e => {
    if (!drag || e.pointerId !== drag.pid) return;
    drag.dx = e.clientX - drag.x0;
    drag.dy = e.clientY - drag.y0;
    if (!drag.lifted) {
      if (Math.hypot(drag.dx, drag.dy) < 6) return;
      drag.lifted = true;
      drag.b.classList.add("is-lifted");
      buzz(8);
    }
    drag.b.style.transform = `translate(${drag.dx}px, ${drag.dy}px)`;
    let hit = null;
    for (const [id, b] of boxes) {
      if (id === drag.id) continue;
      const r = b.getBoundingClientRect();
      if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) { hit = b; break; }
    }
    if (hit !== drag.target) {
      drag.target && drag.target.classList.remove("is-target");
      drag.target = hit;
      hit && hit.classList.add("is-target");
    }
  });
  const endDrag = (e, cancelled) => {
    if (!drag || e.pointerId !== drag.pid) return;
    const d = drag; drag = null;
    if (!d.lifted) {
      if (!cancelled) select(selected === d.id ? null : d.id);
      return;
    }
    const b = d.b;
    if (d.target && !cancelled) {
      const tid = d.target.dataset.id;
      d.target.classList.remove("is-target");
      // freeze the dragged box where it was dropped, then glide both into place
      b.style.transition = "none";
      b.style.left = `${parseFloat(b.style.left) + d.dx}px`;
      b.style.top = `${parseFloat(b.style.top) + d.dy}px`;
      b.style.transform = "";
      b.classList.remove("is-lifted");
      b.offsetWidth;
      b.style.transition = "";
      const R = state.layout.rects;
      [R[d.id], R[tid]] = [R[tid], R[d.id]];
      if (state.pin && (state.pin.id === d.id || state.pin.id === tid)) state.pin.id = state.pin.id === d.id ? tid : d.id;
      buzz(12);
      render();
    } else {
      d.target && d.target.classList.remove("is-target");
      b.classList.remove("is-lifted");
      b.style.transition = REDUCED.matches ? "none" : `transform 420ms var(--spring)`;
      b.style.transform = "";
      setTimeout(() => { b.style.transition = ""; }, 440);
    }
  };
  el.stage.addEventListener("pointerup", e => endDrag(e, false));
  el.stage.addEventListener("pointercancel", e => endDrag(e, true));
  el.stage.addEventListener("keydown", e => {
    const b = e.target.closest(".box");
    if (!b || (e.key !== "Enter" && e.key !== " ")) return;
    e.preventDefault();
    select(selected === b.dataset.id ? null : b.dataset.id);
  });

  // ---------------------------------------------------------------- adding pictures
  const MAX_SIDE = 2600;
  async function decode(f) {
    try { return await createImageBitmap(f); }
    catch (e) {
      // Safari can show some formats (like HEIC) in an <img> but not in createImageBitmap
      const url = URL.createObjectURL(f);
      const img = new Image();
      await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = url; });
      return { width: img.naturalWidth, height: img.naturalHeight, url, img, drawable: img };
    }
  }
  async function importBlobs(files) {
    let added = 0, failed = 0;
    for (const f of files) {
      if (isVideoFile(f)) {
        try {
          if (f.size > 400 * 1024 * 1024) throw new Error("too big");
          const meta = await readClip(f);
          const id = "v" + Math.random().toString(36).slice(2, 10);
          try { await idb.put(id, { blob: f, ...meta, kind: "video" }); } catch (e) { /* keep for this visit */ }
          await registerMedia(id, f, "video");
          state.pics.push({ id, w: meta.w, h: meta.h, kind: "video", dur: meta.dur });
          added++;
        } catch (err) { failed++; }
        continue;
      }
      try {
        const bmp = await decode(f);
        let w = bmp.width, h = bmp.height, blob = f;
        if (Math.max(w, h) > MAX_SIDE || !/^image\/(jpeg|png|webp|gif|avif)$/.test(f.type)) {
          const k = Math.min(1, MAX_SIDE / Math.max(w, h));
          const c = document.createElement("canvas");
          c.width = Math.round(w * k); c.height = Math.round(h * k);
          c.getContext("2d").drawImage(bmp.drawable || bmp, 0, 0, c.width, c.height);
          blob = await new Promise(r => c.toBlob(r, f.type === "image/png" ? "image/png" : "image/jpeg", 0.92));
          w = c.width; h = c.height;
        }
        bmp.close && bmp.close();
        bmp.url && URL.revokeObjectURL(bmp.url);
        const id = "p" + Math.random().toString(36).slice(2, 10);
        try { await idb.put(id, { blob, w, h }); } catch (e) { /* storage unavailable: keep it for this visit */ }
        await registerMedia(id, blob);
        state.pics.push({ id, w, h });
        added++;
      } catch (err) { failed++; }
    }
    if (added) {
      state.layout = null;
      render({ stagger: true });
      renderThumbs();
      if (isPhone()) closePanel();
    }
    if (failed) toast(`${failed} ${failed === 1 ? "file" : "files"} couldn't be opened. Use JPG, PNG, WebP or HEIC pictures, or MP4, MOV or WebM clips under 400 MB.`);
    else if (added) toast(`Added ${added} ${added === 1 ? "item" : "items"}`);
  }

  function makeVideo(url) {
    const v = document.createElement("video");
    v.muted = true; v.loop = true; v.playsInline = true;
    v.setAttribute("muted", ""); v.setAttribute("playsinline", "");
    v.preload = "auto";
    v.src = url;
    return v;
  }
  function registerMedia(id, blob, kind = "pic") {
    return new Promise(res => {
      const url = URL.createObjectURL(blob);
      if (kind === "video") {
        const v = makeVideo(url);
        v.onloadeddata = v.onerror = () => res();
        setTimeout(res, 4000);
        media.set(id, { url, kind, el: v });
        return;
      }
      const img = new Image();
      img.onload = img.onerror = () => res();
      img.src = url;
      media.set(id, { url, kind: "pic", img, el: img });
    });
  }
  const isVideoFile = f => (f.type || "").startsWith("video/") || /\.(mp4|mov|m4v|webm)$/i.test(f.name || "");
  const isPictureFile = f => (f.type || "").startsWith("image/") || /\.(heic|heif|avif|webp|png|jpe?g|gif)$/i.test(f.name || "");
  async function readClip(f) {
    const url = URL.createObjectURL(f);
    const v = makeVideo(url);
    try {
      await new Promise((res, rej) => { v.onloadedmetadata = res; v.onerror = rej; setTimeout(() => rej(new Error("timeout")), 8000); });
      if (!v.videoWidth) throw new Error("no video track");
      return { w: v.videoWidth, h: v.videoHeight, dur: isFinite(v.duration) ? v.duration : 6 };
    } finally { URL.revokeObjectURL(url); }
  }

  async function removePic(id) {
    if (state.pin && state.pin.id === id) state.pin = null;
    state.pics = state.pics.filter(p => p.id !== id);
    const m = media.get(id);
    if (m) URL.revokeObjectURL(m.url);
    media.delete(id);
    idb.del(id).catch(() => {});
    state.layout = null;
    render({ stagger: true });
  }

  function renderThumbs() {
    const have = new Map($$(".thumb", el.thumbs).map(t => [t.dataset.id, t]));
    const want = new Set(state.pics.map(p => p.id));
    for (const [id, t] of have) {
      if (!want.has(id) && !t.classList.contains("is-leaving")) { t.classList.add("is-leaving"); t.addEventListener("animationend", () => t.remove(), { once: true }); }
    }
    state.pics.forEach(p => {
      let t = have.get(p.id);
      if (!t) {
        t = document.createElement("div");
        t.className = "thumb";
        t.dataset.id = p.id;
        const m = media.get(p.id);
        const clip = m && m.kind === "video";
        t.innerHTML = `<button type="button" class="thumb-pick">${clip ? "<video muted playsinline preload=\"metadata\"></video><span class=\"thumb-film\">" + icon("film") + "</span>" : "<img alt=\"\">"}<span class="thumb-check">${icon("check")}</span></button><button type="button" class="thumb-x" aria-label="Delete">${icon("x")}</button>`;
        if (m && clip) t.querySelector("video").src = m.url + "#t=0.1";
        else if (m) t.querySelector("img").src = m.url;
        t.querySelector(".thumb-pick").addEventListener("click", () => {
          const pic = state.pics.find(q => q.id === p.id);
          if (!pic) return;
          pic.off = !pic.off;
          if (pic.off && state.pin && state.pin.id === pic.id) state.pin = null;
          state.layout = null;
          buzz(5);
          render({ stagger: true });
          renderThumbs();
        });
        t.querySelector(".thumb-x").addEventListener("click", () => { removePic(p.id); renderThumbs(); });
        el.thumbs.appendChild(t);
      }
      t.classList.toggle("is-off", !!p.off);
      const pick = t.querySelector(".thumb-pick");
      pick.setAttribute("aria-pressed", String(!p.off));
      pick.setAttribute("aria-label", p.off ? "Left out. Put it in the grid" : "In the grid. Leave it out");
    });
    el.clear.hidden = state.pics.length < 2;
    const used = usedCount(), total = state.pics.length;
    $("#picHint").textContent = total
      ? `${used} of ${total} ${total === 1 ? "picture" : "pictures"} in the grid. Tap a picture to put it in or leave it out.`
      : "Add as many as you like. They stay on this device.";
  }

  el.clear.addEventListener("click", async () => {
    for (const p of state.pics) { const m = media.get(p.id); m && URL.revokeObjectURL(m.url); }
    media.clear();
    state.pics = [];
    state.layout = null;
    state.pin = null;
    await idb.clear().catch(() => {});
    render();
    renderThumbs();
    toast("Removed all pictures");
  });

  $$('[data-action="pick"]').forEach(b => b.addEventListener("click", () => el.file.click()));
  el.file.addEventListener("change", () => {
    const files = [...el.file.files];
    el.file.value = "";
    if (files.length) importBlobs(files);
  });
  $$('[data-action="sample"]').forEach(b => b.addEventListener("click", async () => {
    b.disabled = true;
    await fontsLoaded;
    const blobs = await makeSamples();
    await importBlobs(blobs);
    b.disabled = false;
  }));

  // whole-window drop
  let dragDepth = 0;
  const hasFiles = e => e.dataTransfer && [...e.dataTransfer.types].includes("Files");
  window.addEventListener("dragenter", e => { if (!hasFiles(e)) return; e.preventDefault(); dragDepth++; document.body.classList.add("is-dragging-files"); });
  window.addEventListener("dragover", e => { if (hasFiles(e)) e.preventDefault(); });
  window.addEventListener("dragleave", e => { if (!hasFiles(e)) return; dragDepth = Math.max(0, dragDepth - 1); if (!dragDepth) document.body.classList.remove("is-dragging-files"); });
  window.addEventListener("drop", e => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    dragDepth = 0;
    document.body.classList.remove("is-dragging-files");
    const files = [...e.dataTransfer.files].filter(f => isPictureFile(f) || isVideoFile(f));
    if (files.length) importBlobs(files);
    else toast("Only pictures and video clips can be added.");
  });
  window.addEventListener("paste", e => {
    const files = [...(e.clipboardData?.files || [])].filter(f => f.type.startsWith("image/"));
    if (files.length) importBlobs(files);
  });

  // ---------------------------------------------------------------- sample set (drawn here, no files shipped)
  async function makeSamples() {
    const make = (w, h, draw) => {
      const c = document.createElement("canvas");
      c.width = w; c.height = h;
      const x = c.getContext("2d");
      draw(x, w, h);
      return new Promise(r => c.toBlob(b => r(new File([b], "sample.jpg", { type: "image/jpeg" })), "image/jpeg", 0.9));
    };
    const rr = (x, X, Y, W, H, R, f) => { x.beginPath(); x.roundRect(X, Y, W, H, R); x.fillStyle = f; x.fill(); };
    const F = (wt, s) => `${wt} ${s}px ${FONT}`;

    return Promise.all([
      // 1. phone app screen (tall)
      make(900, 1800, (x, w, h) => {
        x.fillStyle = "#F6F1E7"; x.fillRect(0, 0, w, h);
        x.fillStyle = "#1F3B2F"; x.font = F(700, 92); x.fillText("Good", 70, 250); x.fillText("morning", 70, 345);
        x.fillStyle = "#8A8579"; x.font = F(500, 38); x.fillText("3 plants need water", 72, 420);
        const cards = [["#CFE3C8", "Monstera", "Today"], ["#F4D6C4", "Fiddle leaf", "Tomorrow"], ["#E2DDF6", "Pothos", "In 3 days"]];
        cards.forEach(([c, n, d], i) => {
          const y = 520 + i * 360;
          rr(x, 60, y, w - 120, 320, 44, c);
          x.beginPath(); x.arc(200, y + 160, 90, 0, 7); x.fillStyle = "rgba(31,59,47,.18)"; x.fill();
          x.fillStyle = "#1F3B2F"; x.font = F(700, 56); x.fillText(n, 330, y + 150);
          x.font = F(500, 36); x.globalAlpha = .65; x.fillText(d, 330, y + 205); x.globalAlpha = 1;
        });
        rr(x, 60, h - 200, w - 120, 130, 65, "#1F3B2F");
        x.fillStyle = "#F6F1E7"; x.font = F(700, 44); x.textAlign = "center"; x.fillText("Add a plant", w / 2, h - 120); x.textAlign = "left";
      }),
      // 2. poster (portrait)
      make(1200, 1600, (x, w, h) => {
        x.fillStyle = "#2D3FBF"; x.fillRect(0, 0, w, h);
        x.fillStyle = "#F3CF4A"; x.beginPath(); x.arc(w * 0.62, h * 0.36, 420, 0, 7); x.fill();
        x.fillStyle = "#F2A6A0"; x.fillRect(80, h * 0.42, 520, 520);
        x.fillStyle = "#F5F4EF"; x.font = F(800, 250); x.fillText("Form", 70, h - 230);
        x.font = F(800, 250); x.fillText("& play", 70, h - 20);
        x.font = F(500, 40); x.fillText("Print fair  /  May 14–16", 80, 110);
      }),
      // 3. website (wide)
      make(1800, 1125, (x, w, h) => {
        x.fillStyle = "#E9E6DF"; x.fillRect(0, 0, w, h);
        rr(x, 0, 0, w, 70, 0, "#D8D4CB");
        ["#E8796B", "#F2C45A", "#7DC28A"].forEach((c, i) => { x.beginPath(); x.arc(44 + i * 34, 35, 11, 0, 7); x.fillStyle = c; x.fill(); });
        rr(x, 220, 20, 600, 32, 16, "#ECE9E2");
        x.fillStyle = "#16201C"; x.font = F(800, 120); x.fillText("Coffee, slower.", 110, 400);
        x.fillStyle = "#5D6560"; x.font = F(500, 42); x.fillText("Small-batch roasts, delivered every other Friday.", 114, 480);
        rr(x, 110, 560, 360, 100, 50, "#16201C");
        x.fillStyle = "#F5F4EF"; x.font = F(700, 38); x.fillText("Start a box", 190, 623);
        rr(x, 1080, 170, 620, 860, 40, "#B3502E");
        x.fillStyle = "#F0C9A0"; x.beginPath(); x.ellipse(1390, 600, 190, 260, 0, 0, 7); x.fill();
        x.strokeStyle = "#B3502E"; x.lineWidth = 16; x.beginPath(); x.moveTo(1390, 360); x.bezierCurveTo(1300, 520, 1480, 680, 1390, 840); x.stroke();
      }),
      // 4. swatch study (square)
      make(1200, 1200, (x, w, h) => {
        const cs = ["#1A1F1D", "#2B5446", "#9CC3B0", "#F3CF4A", "#F2A6A0", "#C9C2F0", "#2D3FBF", "#E9D9CF", "#F5F4EF"];
        cs.forEach((c, i) => { x.fillStyle = c; x.fillRect((i % 3) * 400, Math.floor(i / 3) * 400, 400, 400); });
        x.font = F(600, 30);
        cs.forEach((c, i) => { x.fillStyle = i < 3 || i === 6 ? "#F5F4EF" : "#1A1F1D"; x.fillText(c, (i % 3) * 400 + 34, Math.floor(i / 3) * 400 + 360); });
      }),
      // 5. type specimen (portrait)
      make(1000, 1300, (x, w, h) => {
        x.fillStyle = "#F3CF4A"; x.fillRect(0, 0, w, h);
        x.fillStyle = "#1A1F1D"; x.font = F(800, 640); x.fillText("Aa", 40, 700);
        x.font = F(500, 46); x.fillText("Outfit Variable", 60, 880);
        x.font = F(300, 46); x.globalAlpha = .7; x.fillText("ABCDEFGHIJKLMNOPQR", 60, 980); x.fillText("abcdefghijklmnopqr", 60, 1050); x.fillText("0123456789 &?!", 60, 1120); x.globalAlpha = 1;
      }),
      // 6. product shot (wide)
      make(1600, 1000, (x, w, h) => {
        const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, "#DCE3EE"); g.addColorStop(1, "#B8C4D8");
        x.fillStyle = g; x.fillRect(0, 0, w, h);
        x.fillStyle = "rgba(20,30,50,.18)"; x.beginPath(); x.ellipse(800, 870, 300, 40, 0, 0, 7); x.fill();
        rr(x, 640, 300, 320, 560, 60, "#F5F4EF");
        rr(x, 700, 200, 200, 130, 30, "#1A1F1D");
        rr(x, 640, 520, 320, 160, 0, "#2B5446");
        x.fillStyle = "#F5F4EF"; x.font = F(700, 52); x.textAlign = "center"; x.fillText("OAT", 800, 618); x.textAlign = "left";
      }),
    ]);
  }

  // ---------------------------------------------------------------- motion: gentle drift
  // Each box floats on two slow sine waves. Offsets are 0 at t = 0 (so the PNG is the still grid)
  // and repeat every LOOP seconds (so the MP4 loops cleanly).
  const LOOP = 6, DRIFT = 7;
  const driftCache = new Map();
  function drift(id, t) {
    if (!state.motion.drift) return { x: 0, y: 0 };
    let d = driftCache.get(id);
    if (!d) {
      const r = mulberry(seedOf(id) ^ 0x5bd1e995);
      d = { a: DRIFT * (0.6 + r() * 0.4), p1: r() * 6.283, p2: r() * 6.283, k2: r() < 0.5 ? 1 : 2 };
      driftCache.set(id, d);
    }
    const w = (2 * Math.PI * t) / LOOP;
    return { x: d.a * (Math.sin(w + d.p1) - Math.sin(d.p1)), y: d.a * (Math.sin(w * d.k2 + d.p2) - Math.sin(d.p2)) };
  }
  let driftRaf = 0, driftT0 = 0;
  function driftLoop(now) {
    if (!driftT0) driftT0 = now;
    const t = (now - driftT0) / 1000;
    for (const [id, b] of boxes) {
      const o = drift(id, t);
      b.style.translate = `${(o.x * stageScale).toFixed(2)}px ${(o.y * stageScale).toFixed(2)}px`;
    }
    driftRaf = requestAnimationFrame(driftLoop);
  }
  function syncDrift() {
    cancelAnimationFrame(driftRaf);
    if (state.motion.drift && !REDUCED.matches) { driftT0 = 0; driftRaf = requestAnimationFrame(driftLoop); }
    else for (const [, b] of boxes) b.style.translate = "";
  }

  // When Bento runs inside Claude, downloads go through the host; elsewhere this is null.
  const hostDownloads = (window.claude && typeof window.claude.use === "function")
    ? Promise.race([window.claude.use("downloads").catch(() => null), new Promise(r => setTimeout(() => r(null), 3000))])
    : Promise.resolve(null);

  // ---------------------------------------------------------------- export
  // One drawing routine for the PNG and every MP4 frame. ctx is scaled to design pixels.
  function drawFrame(ctx, t, sources = {}) {
    const S = SIZES[state.ratio];
    paintBackground(ctx, S.w, S.h);
    const geo = geometry();
    for (const it of items()) {
      const g0 = geo[it.id];
      const o = drift(it.id, t);
      const g = { x: g0.x + o.x, y: g0.y + o.y, w: g0.w, h: g0.h };
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(g.x, g.y, g.w, g.h, radiusFor(g));
      ctx.clip();
      if (it.kind === "pic") {
        const m = media.get(it.id);
        let src = sources[it.id];
        if (!src && m) src = m.kind === "video" ? (boxes.get(it.id) && boxes.get(it.id).querySelector("video")) || m.el : m.img;
        const iw = src && (src.videoWidth || src.naturalWidth), ih = src && (src.videoHeight || src.naturalHeight);
        if (iw && ih) {
          const s = Math.max(g.w / iw, g.h / ih);
          const sw = g.w / s, sh = g.h / s;
          ctx.drawImage(src, (iw - sw) / 2, (ih - sh) / 2, sw, sh, g.x, g.y, g.w, g.h);
        } else { ctx.fillStyle = "#D9D7D0"; ctx.fillRect(g.x, g.y, g.w, g.h); }
      } else {
        ctx.translate(g.x, g.y);
        drawTextBox(ctx, it.kind, g.w, g.h, true);
      }
      ctx.restore();
    }
  }

  async function exportPNG() {
    await fontsLoaded;
    const S = SIZES[state.ratio];
    const k = EXPORT_SCALE;
    const c = document.createElement("canvas");
    c.width = S.w * k; c.height = S.h * k;
    const ctx = c.getContext("2d");
    ctx.imageSmoothingQuality = "high";
    ctx.scale(k, k);
    drawFrame(ctx, 0);
    return new Promise(r => c.toBlob(r, "image/png"));
  }

  // MP4 at the post's own size (1080 wide, or 1920 for a slide), 30 fps, H.264, no sound.
  async function exportMP4(onProgress) {
    if (!("VideoEncoder" in window) || !window.Mp4Muxer) { const e = new Error("no encoder"); e.code = "no_encoder"; throw e; }
    await fontsLoaded;
    const S = SIZES[state.ratio];
    const W = S.w, H = S.h, fps = 30;
    const clips = items().filter(it => media.get(it.id) && media.get(it.id).kind === "video");
    const longest = Math.max(0, ...clips.map(it => (state.pics.find(p => p.id === it.id) || {}).dur || 0));
    const dur = clips.length ? Math.min(20, Math.max(3, longest)) : LOOP;
    const frames = Math.round(dur * fps);

    let codec = null;
    for (const c of ["avc1.640028", "avc1.4d0028", "avc1.42002a"]) {
      try { if ((await VideoEncoder.isConfigSupported({ codec: c, width: W, height: H })).supported) { codec = c; break; } } catch (e) {}
    }
    if (!codec) { const e = new Error("no codec"); e.code = "no_encoder"; throw e; }

    const muxer = new Mp4Muxer.Muxer({ target: new Mp4Muxer.ArrayBufferTarget(), video: { codec: "avc", width: W, height: H, frameRate: fps }, fastStart: "in-memory" });
    let failure = null;
    const encoder = new VideoEncoder({ output: (chunk, meta) => muxer.addVideoChunk(chunk, meta), error: e => { failure = e; } });
    encoder.configure({ codec, width: W, height: H, bitrate: 10_000_000, framerate: fps, avc: { format: "avc" } });

    // Private copies of each clip, stepped frame by frame so every frame is exact.
    const sources = {};
    await Promise.all(clips.map(it => new Promise(res => {
      const v = makeVideo(media.get(it.id).url);
      v.loop = false;
      v.onloadeddata = () => res(); v.onerror = () => res();
      setTimeout(res, 5000);
      sources[it.id] = v;
    })));
    const seek = (v, time) => new Promise(res => {
      if (Math.abs(v.currentTime - time) < 0.001) return res();
      const done = () => { v.removeEventListener("seeked", done); res(); };
      v.addEventListener("seeked", done);
      setTimeout(done, 1500);
      v.currentTime = time;
    });

    const c = document.createElement("canvas");
    c.width = W; c.height = H;
    const ctx = c.getContext("2d", { alpha: false });
    ctx.imageSmoothingQuality = "high";
    for (let f = 0; f < frames; f++) {
      if (failure) throw failure;
      const t = f / fps;
      await Promise.all(Object.values(sources).map(v => v.duration ? seek(v, Math.min(t % v.duration, v.duration - 0.001)) : null));
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      drawFrame(ctx, t, sources);
      const vf = new VideoFrame(c, { timestamp: Math.round((f * 1e6) / fps), duration: Math.round(1e6 / fps) });
      encoder.encode(vf, { keyFrame: f % (fps * 2) === 0 });
      vf.close();
      while (encoder.encodeQueueSize > 6) await new Promise(r => setTimeout(r, 4));
      if (f % 3 === 0) { onProgress(f / frames); await new Promise(r => setTimeout(r, 0)); }
    }
    await encoder.flush();
    if (failure) throw failure;
    encoder.close();
    muxer.finalize();
    Object.values(sources).forEach(v => { v.removeAttribute("src"); v.load(); });
    return new Blob([muxer.target.buffer], { type: "video/mp4" });
  }

  // Hand a finished file to the person: Claude's save prompt, the phone's share sheet, or a download.
  async function deliver(blob, name, type) {
    const file = new File([blob], name, { type });
    const host = await hostDownloads;
    if (host) { await host.save({ filename: name, data: blob }); return; }
    if (matchMedia("(pointer: coarse)").matches && navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file] }); return; }
      catch (err) { if (err && err.name === "AbortError") return; }
    }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }

  function exportButton(btn, idleLabel, idleIcon, busyLabel, run) {
    btn.addEventListener("click", async () => {
      if (btn.classList.contains("is-busy")) return;
      const label = $(".btn-label", btn);
      const setIcon = n => { btn.querySelector(".ico").outerHTML = icon(n); };
      const reset = () => { btn.classList.remove("is-done", "is-busy"); setIcon(idleIcon); label.textContent = idleLabel; el.download.disabled = el.video.disabled = !items().length; };
      btn.classList.add("is-busy");
      setIcon("loader-circle");
      label.textContent = busyLabel;
      el.download.disabled = el.video.disabled = true;
      btn.disabled = false;
      try {
        await run(label);
        btn.classList.remove("is-busy");
        btn.classList.add("is-done");
        setIcon("check");
        label.textContent = "Downloaded";
        buzz(10);
        setTimeout(reset, 1800);
      } catch (err) {
        reset();
        if (err && err.code === "declined") return;
        if (err && err.code === "no_encoder") toast("This browser can't make MP4 files. Try the latest Chrome, Edge or Safari.");
        else if (err && err.code) toast("The file couldn't be saved here. Try again in a moment.");
        else toast("That couldn't be drawn. Try removing very large pictures or long clips, then try again.");
      }
    });
  }
  exportButton(el.download, "Download PNG", "download", "Drawing", async () => {
    const blob = await exportPNG();
    await deliver(blob, `bento-${state.ratio.replace(":", "x")}.png`, "image/png");
  });
  exportButton(el.video, "MP4", "film", "0%", async (label) => {
    const blob = await exportMP4(p => { label.textContent = `${Math.round(p * 100)}%`; });
    label.textContent = "Saving";
    await deliver(blob, `bento-${state.ratio.replace(":", "x")}.mp4`, "video/mp4");
  });

  // ---------------------------------------------------------------- panel controls
  const isPhone = () => matchMedia("(max-width: 820px)").matches;
  function openTab(name, focusSel) {
    el.panel.classList.add("is-open");
    $$(".tabs button").forEach(t => t.setAttribute("aria-selected", String(t.dataset.tab === name)));
    $$(".section").forEach(s => s.classList.toggle("is-active", s.dataset.section === name));
    if (focusSel) setTimeout(() => $(focusSel).focus({ preventScroll: true }), 60);
  }
  function closePanel() {
    el.panel.classList.remove("is-open");
    $$(".tabs button").forEach(t => t.setAttribute("aria-selected", "false"));
  }
  $$(".tabs button").forEach(t => t.addEventListener("click", () => {
    if (t.getAttribute("aria-selected") === "true" && isPhone()) closePanel();
    else openTab(t.dataset.tab);
  }));

  // text
  const bindText = (sel, obj, key) => {
    const input = $(sel);
    input.value = obj()[key];
    input.addEventListener("input", () => { obj()[key] = input.value; render(); });
  };
  bindText("#titleText", () => state.title, "text");
  bindText("#titleNote", () => state.title, "note");
  bindText("#numberValue", () => state.number, "value");
  bindText("#numberLabel", () => state.number, "label");
  const updateNumberPlaceholder = () => { $("#numberValue").placeholder = String(usedCount()); };

  const bindSwitch = (sel, fieldsSel, obj) => {
    const sw = $(sel), fields = $(fieldsSel);
    const sync = () => fields.classList.toggle("is-off", !obj().on);
    sw.checked = obj().on; sync();
    sw.addEventListener("change", () => { obj().on = sw.checked; sync(); state.layout = null; render({ stagger: true }); });
  };
  bindSwitch("#titleOn", "#titleFields", () => state.title);
  bindSwitch("#numberOn", "#numberFields", () => state.number);
  const driftSw = $("#driftOn");
  driftSw.checked = !!state.motion.drift;
  driftSw.addEventListener("change", () => { state.motion.drift = driftSw.checked; save(); syncDrift(); });

  function swatchRow(container, n, isOn, paint, onPick, label) {
    container.innerHTML = "";
    container.setAttribute("role", "radiogroup");
    for (let i = 0; i < n; i++) {
      const b = document.createElement("button");
      b.type = "button"; b.className = "swatch"; b.setAttribute("role", "radio");
      b.setAttribute("aria-label", label(i));
      paint(b, i);
      b.setAttribute("aria-checked", String(isOn(i)));
      b.addEventListener("click", () => { onPick(i); $$(".swatch", container).forEach((s, j) => s.getAttribute("aria-checked") !== null && s.setAttribute("aria-checked", String(isOn(j)))); });
      container.appendChild(b);
    }
  }
  const fillPaint = (b, i) => { b.style.background = `linear-gradient(135deg, ${FILLS[i].bg} 62%, ${FILLS[i].fg} 62%)`; };
  swatchRow($("#titleFill"), FILLS.length, i => state.title.fill === i, fillPaint, i => { state.title.fill = i; render(); }, i => `Colour ${i + 1}`);
  swatchRow($("#numberFill"), FILLS.length, i => state.number.fill === i, fillPaint, i => { state.number.fill = i; render(); }, i => `Colour ${i + 1}`);

  // sizes
  const sizesEl = $("#sizes");
  sizesEl.setAttribute("role", "radiogroup");
  for (const [r, S] of Object.entries(SIZES)) {
    const b = document.createElement("button");
    b.type = "button"; b.className = "size"; b.setAttribute("role", "radio"); b.dataset.ratio = r;
    b.title = S.name;
    b.setAttribute("aria-label", `${r} ${S.name}`);
    b.textContent = r;
    b.addEventListener("click", () => {
      if (state.ratio === r) return;
      state.ratio = r; state.layout = null; state.pin = null;
      syncSizes(); render({ stagger: true });
    });
    sizesEl.appendChild(b);
  }
  const syncSizes = () => $$(".size", sizesEl).forEach(b => b.setAttribute("aria-checked", String(b.dataset.ratio === state.ratio)));
  syncSizes();

  // sliders
  const bindRange = (sel, outSel, key) => {
    const r = $(sel), o = $(outSel);
    const sync = () => { o.textContent = `${state[key]} px`; r.style.setProperty("--p", `${(state[key] - r.min) / (r.max - r.min) * 100}%`); };
    r.value = state[key]; sync();
    r.addEventListener("input", () => {
      state[key] = +r.value; sync();
      el.stage.classList.add("is-instant");
      render();
      requestAnimationFrame(() => el.stage.classList.remove("is-instant"));
    });
  };
  bindRange("#gap", "#gapOut", "gap");
  bindRange("#radius", "#radiusOut", "radius");

  // background
  const bgSw = $("#bgSwatches");
  function renderBgSwatches() {
    const b = state.bg;
    bgSw.innerHTML = "";
    $$("#bgMode button").forEach(x => x.setAttribute("aria-checked", String(x.dataset.mode === b.mode)));
    bgSw.setAttribute("role", "radiogroup");
    if (b.mode === "gradient") {
      GRADIENTS.forEach((g, i) => {
        const s = document.createElement("button");
        s.type = "button"; s.className = "swatch"; s.setAttribute("role", "radio");
        s.setAttribute("aria-label", `Gradient ${i + 1}`);
        s.style.background = `linear-gradient(${g.a}deg, ${g.c[0]}, ${g.c[1]})`;
        s.setAttribute("aria-checked", String(b.gradient === i));
        s.addEventListener("click", () => { b.gradient = i; renderBgSwatches(); render(); });
        bgSw.appendChild(s);
      });
    } else {
      const known = BG_COLORS.includes(b.color);
      BG_COLORS.forEach(c => {
        const s = document.createElement("button");
        s.type = "button"; s.className = "swatch"; s.setAttribute("role", "radio");
        s.setAttribute("aria-label", c);
        s.style.background = c;
        s.setAttribute("aria-checked", String(b.color === c));
        s.addEventListener("click", () => { b.color = c; renderBgSwatches(); render(); });
        bgSw.appendChild(s);
      });
      const cu = document.createElement("label");
      cu.className = "swatch swatch-custom";
      cu.setAttribute("aria-checked", String(!known));
      if (!known) cu.style.background = b.color;
      cu.innerHTML = `<input type="color" aria-label="Pick any colour" value="${b.color}">`;
      cu.querySelector("input").addEventListener("input", e => { b.color = e.target.value; cu.style.background = b.color; render(); });
      cu.querySelector("input").addEventListener("change", () => renderBgSwatches());
      bgSw.appendChild(cu);
    }
  }
  $$("#bgMode button").forEach(x => x.addEventListener("click", () => { state.bg.mode = x.dataset.mode; renderBgSwatches(); render(); }));

  // ---------------------------------------------------------------- resize
  let rz = 0;
  const ro = new ResizeObserver(() => {
    cancelAnimationFrame(rz);
    rz = requestAnimationFrame(() => {
      el.stage.classList.add("is-instant");
      render();
      requestAnimationFrame(() => el.stage.classList.remove("is-instant"));
    });
  });

  // ---------------------------------------------------------------- boot
  let fontsReady = 0;
  const fontsLoaded = Promise.all([
    document.fonts.load(`400 40px ${FONT}`),
    document.fonts.load(`500 40px ${FONT}`),
    document.fonts.load(`600 40px ${FONT}`),
    document.fonts.load(`700 40px ${FONT}`),
    document.fonts.load(`800 40px ${FONT}`),
  ]).catch(() => {}).then(() => { fontsReady = 1; });

  const _render = render;
  render = (o) => { updateNumberPlaceholder(); _render(o); };

  async function boot() {
    if (!LAYOUTS.some(l => l.id === state.layoutMode)) state.layoutMode = "auto";
    hydrateIcons();
    renderBgSwatches();
    // restore pictures from this browser
    const kept = [];
    for (const p of state.pics) {
      try {
        const rec = await idb.get(p.id);
        if (rec && rec.blob) { await registerMedia(p.id, rec.blob, p.kind || rec.kind || "pic"); kept.push(p); }
      } catch (e) { /* skip */ }
    }
    if (kept.length !== state.pics.length) { state.pics = kept; state.layout = null; }
    await Promise.race([fontsLoaded, new Promise(r => setTimeout(r, 1500))]);
    renderThumbs();
    if (!isPhone()) openTab(state.pics.length ? "style" : "pictures");
    else if (!state.pics.length) openTab("pictures");
    el.stage.classList.add("is-instant");
    fitStage();
    requestAnimationFrame(() => {
      el.stage.classList.remove("is-instant");
      render();
      ro.observe(el.stageArea);
      syncDrift();
    });
    fontsLoaded.then(() => render());
  }
  boot();
})();
