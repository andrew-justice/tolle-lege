/* Tolle Lege — app shell, state, plans, and the Today view. */
(function () {
  'use strict';
  const TL = window.TL;
  const A = (window.A = {});

  /* ---------------- helpers ---------------- */
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const parseISO = s => new Date(s + 'T00:00:00');
  const todayISO = () => iso(new Date());
  const fmtDate = (d, o = { weekday: 'long', month: 'long', day: 'numeric' }) => d.toLocaleDateString('en-US', o);
  const n0 = n => Math.round(n).toLocaleString('en-US');
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const pairs = arr => { const o = []; for (let i = 0; i < arr.length; i += 2) o.push([arr[i], arr[i + 1]]); return o; };
  const minutes = w => Math.max(1, Math.round(w / (A.S ? A.S.settings.wpm : 220)));
  const fmtMin = m => (m >= 90 ? `${Math.floor(m / 60)} h ${m % 60 ? (m % 60) + ' min' : ''}`.trim() : `${m} min`);
  Object.assign(A, { $, $$, esc, iso, parseISO, todayISO, fmtDate, n0, clamp, pairs, minutes, fmtMin });

  /* ---------------- icons ---------------- */
  const svg = (d, extra = '') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${d}</svg>`;
  A.I = {
    today: svg('<path d="M12 3v2.5M12 18.5V21M4.6 6.6l1.8 1.8M17.6 17.6l1.8 1.8M3 12h2.5M18.5 12H21M4.6 17.4l1.8-1.8M17.6 6.4l1.8-1.8"/><circle cx="12" cy="12" r="3.6"/>'),
    read: svg('<path d="M12 6.5C10 5 7.2 4.4 4 4.6v13.2c3.2-.2 6 .4 8 1.9 2-1.5 4.8-2.1 8-1.9V4.6c-3.2-.2-6 .4-8 1.9Z"/><path d="M12 6.5v13.2"/>'),
    journey: svg('<path d="M7 3h10v18l-5-3.6L7 21Z"/>'),
    explore: svg('<circle cx="12" cy="12" r="8.5"/><path d="m15.5 8.5-2.2 4.8-4.8 2.2 2.2-4.8Z"/>'),
    gear: svg('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-2.7 1.1V21a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-2.7-1.1l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.6 1.6 0 0 0 3.6 14H3a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.1-2.7l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.6 1.6 0 0 0 10 3.6V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 2.7 1.1l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0 1.1 2.7H21a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1.3Z"/>'),
    back: svg('<path d="M15 5l-7 7 7 7"/>'),
    chev: svg('<path d="M9 5l7 7-7 7"/>', 'class="chev"'),
    caret: svg('<path d="M6 9l6 6 6-6"/>', 'class="caret"'),
    check: svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>', 'stroke-width="2.4"'),
    close: svg('<path d="M6 6l12 12M18 6 6 18"/>'),
    copy: svg('<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>'),
    share: svg('<path d="M12 15V3M7.5 7.5 12 3l4.5 4.5"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/>'),
    note: svg('<path d="M5 4h14v12l-4 4H5Z"/><path d="M15 20v-4h4M8.5 9h7M8.5 12.5h5"/>'),
    mark: svg('<path d="M7 3h10v18l-5-3.6L7 21Z"/>'),
    compare: svg('<path d="M8 4v16M16 4v16M4 8h4M16 16h4"/>'),
    text: svg('<path d="M4 18 9 6l5 12M5.6 14h6.8"/><path d="M15 18l3-7 3 7M16 16h4"/>'),
    search: svg('<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>'),
    prev: svg('<path d="M15 5l-7 7 7 7"/>'),
    next: svg('<path d="M9 5l7 7-7 7"/>'),
    ext: svg('<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>'),
    candle: svg('<path d="M12 3c1.6 1.8 1.6 3.4 0 4.6-1.6-1.2-1.6-2.8 0-4.6Z"/><rect x="9" y="9.5" width="6" height="11" rx="1"/>'),
    info: svg('<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 8h.01"/>'),
  };

  /* ---------------- state ---------------- */
  const STORE = 'tolle-lege.v1';
  const defaults = () => ({
    v: 1, plan: null, done: {}, read: '', readDays: {}, xp: 0, badges: {}, quiz: { a: 0, c: 0, run: 0, best: 0, days: {} },
    notes: {}, hl: {}, marks: [], last: null, archive: [], stats: { ccc: 0, maps: {} }, tips: {},
    // the Catechism alongside the plan: pos = the last paragraph read, in order; plan = the schedule; days = paragraphs read per date
    ccc: { on: false, pos: 0, plan: null, days: {} },
    settings: { theme: 'auto', dayTheme: 'missal', nightTheme: 'compline', accent: 'season', fs: 19, red: false, vnums: true, notes: true, cccMarks: true, trans: 'web', grUrl: '', grPages: 0, wpm: 220 },
  });
  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(STORE) || 'null');
      if (!s) return defaults();
      const d = defaults();
      const st = Object.assign(d.settings, s.settings || {});
      if (st.theme === 'light') st.theme = 'missal'; else if (st.theme === 'dark') st.theme = 'compline'; // earlier versions
      return Object.assign(d, s, { settings: st, quiz: Object.assign(d.quiz, s.quiz || {}), stats: Object.assign(d.stats, s.stats || {}), ccc: Object.assign(d.ccc, s.ccc || {}) });
    } catch (e) { return defaults(); }
  }
  A.S = load();
  A.save = function () {
    A.saveBits();
    try { localStorage.setItem(STORE, JSON.stringify(A.S)); } catch (e) { A.toast('Storage is full — export a backup in Settings.'); }
  };
  A.replaceState = function (obj) { const d = defaults(); A.S = Object.assign(d, obj, { ccc: Object.assign(d.ccc, obj.ccc || {}) }); A.loadBits(); if (A.S.ccc.on && !A.S.ccc.plan) A.cccResched(); A.save(); };

  // read-verse bitset
  let bits = null;
  A.loadBits = function () {
    bits = new Uint8Array(Math.ceil(A.bible.nSlots / 8));
    if (A.S.read) { try { const b = atob(A.S.read); for (let i = 0; i < b.length && i < bits.length; i++) bits[i] = b.charCodeAt(i); } catch (e) { /* ignore */ } }
  };
  A.saveBits = function () { if (!bits) return; let s = ''; for (let i = 0; i < bits.length; i++) s += String.fromCharCode(bits[i]); A.S.read = btoa(s); };
  A.isRead = s => (bits[s >> 3] >> (s & 7)) & 1;
  A.wordsRead = function () { let w = 0; const W = A.bible.words; for (let s = 0; s < A.bible.nSlots; s++) if ((bits[s >> 3] >> (s & 7)) & 1) w += W[s]; return w; };
  A.readFraction = (a, b) => { let r = 0, t = 0; for (let s = a; s <= b; s++) { const w = A.bible.words[s] || 1; t += w; if (A.isRead(s)) r += w; } return t ? r / t : 0; };
  A.chapterRead = (bi, c) => { const [a, b] = A.bible.chapterSlots(bi, c); for (let s = a; s <= b; s++) if (!A.isRead(s)) return false; return true; };
  A.bookRead = bi => { const bk = A.bible.books[bi]; for (let s = bk.firstSlot; s <= bk.lastSlot; s++) if (!A.isRead(s)) return false; return true; };
  // Mark a slot range read; returns newly read word count
  A.markRead = function (a, b) {
    const before = A.bible.books.map((bk, i) => A.bookRead(i));
    let neww = 0;
    for (let s = a; s <= b; s++) { if (!A.isRead(s)) { bits[s >> 3] |= 1 << (s & 7); neww += A.bible.words[s]; } }
    if (neww) {
      const t = todayISO();
      A.S.readDays[t] = (A.S.readDays[t] || 0) + neww;
      A.S.xp += Math.round(neww / 100);
      A.bible.books.forEach((bk, i) => { if (!before[i] && A.bookRead(i)) A.onBookFinished(bk); });
    }
    return neww;
  };
  A.unmarkChapter = function (bi, c) { const [a, b] = A.bible.chapterSlots(bi, c); for (let s = a; s <= b; s++) bits[s >> 3] &= ~(1 << (s & 7)); };

  /* ---------------- data ---------------- */
  const textCache = {};
  A.bookText = async function (id) {
    if (textCache[id]) return textCache[id];
    const r = await fetch(`data/text/${id}.json`);
    if (!r.ok) throw new Error(`Could not load ${id}`);
    textCache[id] = await r.json();
    return textCache[id];
  };
  A.slotMarkup = async function (s) {
    const bk = A.bible.books[A.bible.slotBook[s]];
    const d = await A.bookText(bk.id);
    return d.ch[A.bible.slotChap[s] - 1].v[A.bible.slotIdx[s]];
  };
  A.slotPlain = async s => TL.plain(await A.slotMarkup(s));
  // the imported RSV-2CE chapter the reader shows for a slot, when that text is switched on and has it
  const ignChapter = async s => { const bk = A.bible.books[A.bible.slotBook[s]]; if (!A.useIgn || !A.useIgn(bk.id)) return null; const ig = await A.ignBook(bk.id); return (ig && ig[A.bible.slotChap[s]]) || null; };
  // a verse as the reader shows it (RSV-2CE when it's on and has the verse)
  A.slotText = async function (s) {
    const ch = await ignChapter(s); const t = ch && ch[A.bible.firstVerseNum(s)];
    return t && t !== '\u0003' ? TL.ignPlain(t) : A.slotPlain(s);
  };
  // Plain text of every slot in a list of runs (loads books as needed). opt.reader: the text as the reader
  // shows it, leaving out verses the imported edition doesn't have
  A.runsVerses = async function (runs, opt = {}) {
    const out = [];
    for (const [a, b] of runs) {
      for (let s = a; s <= b; s++) {
        const ch = opt.reader ? await ignChapter(s) : null;
        if (ch) { const t = ch[A.bible.firstVerseNum(s)]; if (t && t !== '\u0003') out.push({ slot: s, text: TL.ignPlain(t) }); continue; }
        const bk = A.bible.books[A.bible.slotBook[s]];
        const d = await A.bookText(bk.id);
        out.push({ slot: s, text: TL.plain(d.ch[A.bible.slotChap[s] - 1].v[A.bible.slotIdx[s]]) });
      }
    }
    return out;
  };
  A.ref = (a, b = a, short) => A.bible.formatRange(a, b, { short });

  /* ---------------- Catechism index ---------------- */
  function prepCCC() {
    const C = A.ccc;
    C.byPara = {};
    C.cites.forEach(c => { (C.byPara[c[0]] = C.byPara[c[0]] || []).push(c); });
    C.articles = C.toc.filter(t => t[0] === 4);
  }
  A.cccFor = function (a, b, opts = {}) {
    // cites overlapping [a,b]; verse-level only unless opts.all
    return A.ccc.cites.filter(c => c[1] <= b && c[2] >= a && (opts.all || (!c[4] && c[2] - c[1] <= 14)));
  };
  A.cccPath = function (p) {
    const hits = A.ccc.toc.filter(t => t[2] <= p && p <= t[3] && t[2] > 0);
    const by = l => hits.filter(t => t[0] === l).sort((x, y) => (x[3] - x[2]) - (y[3] - y[2]))[0];
    const part = by(1), art = by(4) || by(3) || by(2);
    const sub = hits.filter(t => t[0] >= 5).sort((x, y) => (x[3] - x[2]) - (y[3] - y[2]))[0];
    const page = (sub || art || part || [])[4];
    const sumNode = [by(4), by(3), by(2), by(1)].find(t => t && t[5]);
    return { part, art, sub, page, sum: sumNode ? sumNode[5] : '' };
  };
  A.cccLink = p => { const path = A.cccPath(p); return `${A.ccc.base}${path.page || 'prologue.htm'}#${p}`; };
  A.cleanTitle = t => (t || '').replace(/^(Article|Chapter|Section|Part)\s+[\w]+:?\s*[—-]?\s*/i, '').replace(/^Paragraph \d+\.\s*/, '').replace(/^[IVX]+\.\s+/, '');

  /* ---------------- plans ---------------- */
  A.planIndex = (date = new Date()) => TL.dayDiff(parseISO(A.S.plan.start), date);
  A.dayDate = i => TL.addDays(parseISO(A.S.plan.start), i);
  A.daySegs = i => (A.S.plan.readings[i] || []).map(seg => ({ t: seg[0], runs: pairs(seg.slice(1)) }));
  A.dayRuns = i => A.daySegs(i).flatMap(s => s.runs);
  A.dayWords = i => A.dayRuns(i).reduce((w, [a, b]) => w + A.bible.wordsIn(a, b), 0);
  A.segLabel = seg => seg.runs.map(([a, b]) => A.ref(a, b)).join(' + ');
  // Compact list of short references: "Gen 1:4, 10, 12; 2:3"
  A.refList = function (ranges) {
    const B = A.bible; let out = ''; let pb = -1, pc = -1;
    ranges.slice().sort((x, y) => x[0] - y[0]).forEach(([a, b], i) => {
      const bi = B.slotBook[a], c1 = B.slotChap[a], c2 = B.slotChap[b];
      const v1 = B.firstVerseNum(a), v2 = B.lastVerseNum(b);
      const vpart = c1 === c2 ? (v1 === v2 ? `${v1}` : `${v1}–${v2}`) : `${v1}–${c2}:${v2}`;
      const single = B.books[bi].chapters === 1;
      if (bi === pb && c1 === pc && !single) out += `, ${vpart}`;
      else if (bi === pb) out += single ? `, ${vpart}` : `; ${c1}:${vpart}`;
      else out += `${i ? '; ' : ''}${B.books[bi].short} ${single ? vpart : `${c1}:${vpart}`}`;
      pb = bi; pc = c2;
    });
    return out;
  };
  A.trackName = t => (A.S.plan.trackNames || [])[t] || '';
  A.planStatus = function () {
    const P = A.S.plan; if (!P) return null;
    const T = A.planIndex();
    let behind = 0, done = 0, total = 0, ahead = 0;
    const missed = [];
    P.readings.forEach((r, d) => {
      if (!r.length) return;
      total++;
      if (A.S.done[d]) { done++; if (d > T) ahead++; } else if (d < T) { behind++; missed.push(d); }
    });
    return { T, behind, missed, done, total, ahead, finished: done === total, notStarted: T < 0, past: T >= P.readings.length };
  };
  A.createPlan = function (order, days, startISO) {
    if (A.S.plan) A.S.archive.push({ order: A.S.plan.order, days: A.S.plan.days, start: A.S.plan.start, done: Object.keys(A.S.done).length, ended: todayISO() });
    const p = TL.buildPlan(A.bible, order, days);
    const readings = p.readings.map(day => day.map(([ti, i, j]) => [ti, ...TL.segRuns(p.tracks[ti], i, j).flat()]));
    A.S.plan = { id: Date.now() % 1e9, order, days, start: startISO, readings, trackNames: TL.ORDERS[order].tracks.map(t => t.name), created: todayISO() };
    A.S.done = {};
    A.cccResched();
    A.save();
  };
  // the fewest days a plan can be cut to: through today, and through the last day already done
  A.planMinDays = () => { const P = A.S.plan, T = Math.max(0, A.planIndex()); return Math.max(T + 1, ...Object.keys(A.S.done).map(d => +d + 1)); };
  // Spread all unfinished readings over the remaining (not yet done) days from today to the end date. With `days`,
  // the plan first becomes that many days long, counted from its start: the end date moves, and the days already
  // done stay as they are, so progress, streak, XP and seals are untouched.
  A.respread = function (days) {
    const P = A.S.plan; const T = Math.max(0, A.planIndex());
    const nTracks = P.trackNames.length;
    const remaining = Array.from({ length: nTracks }, () => []);
    P.readings.forEach((r, d) => { if (A.S.done[d]) return; r.forEach(seg => pairs(seg.slice(1)).forEach(([a, b]) => { for (let s = a; s <= b; s++) remaining[seg[0]].push(s); })); });
    if (days != null) {
      days = Math.max(Math.round(days), A.planMinDays());
      while (P.readings.length < days) P.readings.push([]);
      P.readings.length = days; // only days not yet done are cut, and their reading is in `remaining`
      P.days = days;
    }
    const targets = [];
    for (let d = T; d < P.readings.length; d++) if (!A.S.done[d]) targets.push(d);
    if (!targets.length) return false;
    const parts = remaining.map(tr => TL.partition(A.bible, tr, targets.length));
    for (let d = 0; d < P.readings.length; d++) if (!A.S.done[d] && d < T) P.readings[d] = [];
    targets.forEach((d, k) => {
      const segs = [];
      parts.forEach((p, ti) => { if (p[k]) segs.push([ti, ...TL.segRuns(remaining[ti], p[k][0], p[k][1]).flat()]); });
      P.readings[d] = segs;
    });
    A.cccResched();
    A.save();
    return true;
  };
  // what's left to read and the days to read it in, from today, if the plan were `days` long (now: as it is)
  A.planPace = function (days) {
    const P = A.S.plan, T = Math.max(0, A.planIndex());
    const len = days == null ? P.readings.length : Math.max(Math.round(days), A.planMinDays());
    let words = 0, left = 0;
    P.readings.forEach((r, d) => { if (!A.S.done[d] && r.length) words += A.dayWords(d); });
    for (let d = T; d < len; d++) if (!A.S.done[d]) left++;
    return { days: len, words, left, perDay: left ? words / left : 0, end: A.dayDate(len - 1) };
  };
  // Move missed days forward to today and push the end date back
  A.pushBack = function () {
    const P = A.S.plan; const T = Math.max(0, A.planIndex());
    const missed = [];
    for (let d = 0; d < Math.min(T, P.readings.length); d++) if (!A.S.done[d] && P.readings[d].length) { missed.push(P.readings[d]); P.readings[d] = []; }
    if (!missed.length) return false;
    P.readings.splice(T, 0, ...missed);
    P.days = P.readings.length;
    // done flags after T shift by missed.length
    const nd = {};
    Object.entries(A.S.done).forEach(([d, v]) => { d = +d; nd[d >= T ? d + missed.length : d] = v; });
    A.S.done = nd;
    A.cccResched();
    A.save();
    return true;
  };

  /* ---------------- the Catechism alongside the plan ---------------- */
  // (Re)spread the unread paragraphs over the plan's remaining days, from today
  A.cccResched = function () {
    const C = A.S.ccc, P = A.S.plan;
    if (!C || !C.on || !P || !A.ccc) return;
    let T = clamp(A.planIndex(), 0, P.readings.length - 1);
    if (C.days[todayISO()] && T + 1 < P.readings.length) T++; // today's portion is read: the new schedule starts tomorrow
    const n = P.readings.length - T, p0 = C.pos + 1;
    C.plan = { d0: T, p0, n, ends: TL.cccSchedule(A.ccc.toc, p0, n), at: todayISO() };
  };
  // the last paragraph to have read by the end of plan day d
  A.cccTarget = function (d) {
    const C = A.S.ccc, pl = C.plan;
    if (!C.on || !pl) return null;
    const k = d - pl.d0;
    if (k < 0) return pl.p0 - 1;
    if (k >= pl.ends.length) return TL.CCC_TOTAL;
    return pl.ends[k];
  };
  // what's left to read through day d: [from, to], or null when caught up
  A.cccPortion = function (d) {
    const to = A.cccTarget(d); if (to == null) return null;
    const from = A.S.ccc.pos + 1;
    return from <= to ? [from, to] : null;
  };
  // the portion scheduled for day d itself (for days already read, or ahead)
  A.cccDayRange = function (d) {
    const pl = A.S.ccc.plan; if (!pl) return null;
    const to = A.cccTarget(d), from = d - pl.d0 <= 0 ? pl.p0 : A.cccTarget(d - 1) + 1;
    return from <= to ? [from, to] : null;
  };
  A.cccEnable = function (on) {
    const C = A.S.ccc; C.on = !!on;
    if (on) A.cccResched();
    A.save();
  };
  A.cccMarkRead = function (to) {
    const C = A.S.ccc; const n = to - C.pos;
    if (n <= 0) return 0;
    C.pos = Math.min(TL.CCC_TOTAL, to);
    const t = todayISO(); C.days[t] = (C.days[t] || 0) + n;
    A.S.xp += n;
    A.save();
    return n;
  };
  // headings that a paragraph range falls under, largest division first
  A.cccHeads = function (a, b) {
    const pick = l => A.ccc.toc.filter(t => t[0] === l && t[2] <= b && t[3] >= a);
    const out = [];
    [1, 2, 3, 4].forEach(l => pick(l).forEach(t => { if (!out.includes(t)) out.push(t); }));
    return out;
  };
  A.cccWords = n => n * 80; // the Catechism averages about 80 words a paragraph

  /* ---------------- gamification ---------------- */
  TL.LEVELS = [[0, 'Seeker'], [150, 'Listener'], [400, 'Pilgrim'], [800, 'Lector'], [1400, 'Disciple'], [2200, 'Scribe'], [3200, 'Psalmist'], [4500, 'Steward'], [6000, 'Sage'], [8000, 'Witness'], [10500, 'Herald'], [13500, 'Elder'], [17000, 'Pillar']];
  A.streak = () => TL.streak([...Object.keys(A.S.readDays), ...Object.keys(A.S.ccc.days)], new Date()); // Bible or Catechism reading keeps it
  const ids = s => s.split(' ');
  const BOOKSETS = {
    torah: ids('GEN EXO LEV NUM DEU'), history: ids('JOS JDG RUT 1SA 2SA 1KI 2KI 1CH 2CH EZR NEH TOB JDT EST 1MA 2MA'),
    wisdom: ids('JOB PSA PRO ECC SNG WIS SIR'), major: ids('ISA JER LAM BAR EZK DAN'), minor: ids('HOS JOL AMO OBA JON MIC NAM HAB ZEP HAG ZEC MAL'),
    deutero: ids('TOB JDT 1MA 2MA WIS SIR BAR'), gospels: ids('MAT MRK LUK JHN'), acts: ['ACT'], paul: ids('ROM 1CO 2CO GAL EPH PHP COL 1TH 2TH 1TI 2TI TIT PHM'),
    catholic: ids('HEB JAS 1PE 2PE 1JN 2JN 3JN JUD'), apocalypse: ['REV'], psalter: ['PSA'],
  };
  const setDone = key => BOOKSETS[key].every(id => A.bookRead(A.bible.byId[id].index));
  const testDone = t => A.bible.books.filter(b => b.t === t).every(b => A.bookRead(b.index));
  // how much of the plan is read, by words, so that changing its length doesn't move it
  const planFrac = () => {
    const P = A.S.plan; if (!P) return 0;
    let done = 0, all = 0;
    P.readings.forEach((r, d) => { if (!r.length) return; const w = A.dayWords(d); all += w; if (A.S.done[d]) done += w; });
    return all ? done / all : 0;
  };
  A.BADGES = [
    { id: 'first', mark: 'I', name: 'First Fruits', d: 'Complete your first day of reading.', test: () => Object.keys(A.S.done).length >= 1 },
    { id: 'week', mark: '7', name: 'Seven Days', d: 'Read seven days in a row.', test: () => A.streak().best >= 7 },
    { id: 'month', mark: '30', name: 'Steadfast', d: 'Keep a 30-day streak.', test: () => A.streak().best >= 30 },
    { id: 'hundred', mark: 'C', name: 'Centurion', d: 'Keep a 100-day streak.', test: () => A.streak().best >= 100 },
    { id: 'year', mark: '365', name: 'A Year of Days', d: 'Keep a 365-day streak.', test: () => A.streak().best >= 365 },
    { id: 'lauds', mark: '☼', name: 'Lauds', d: 'Finish a day’s reading before 7 in the morning.', test: () => false },
    { id: 'compline', mark: '☾', name: 'Compline', d: 'Finish a day’s reading after 9 at night.', test: () => false },
    { id: 'quarter', mark: '¼', name: 'A Quarter of the Way', d: 'Complete a quarter of your plan.', test: () => planFrac() >= 0.25 },
    { id: 'half', mark: '½', name: 'Halfway', d: 'Complete half of your plan.', test: () => planFrac() >= 0.5 },
    { id: 'threeq', mark: '¾', name: 'Three Quarters', d: 'Complete three quarters of your plan.', test: () => planFrac() >= 0.75 },
    { id: 'course', mark: '✠', name: 'Finished the Course', d: '“I have finished the course” (2 Timothy 4:7). Complete a reading plan.', test: () => planFrac() >= 1 },
    { id: 'torah', mark: 'V', name: 'The Law', d: 'Finish Genesis through Deuteronomy.', test: () => setDone('torah') },
    { id: 'history', mark: '16', name: 'The Histories', d: 'Finish the sixteen historical books, Joshua through 2 Maccabees.', test: () => setDone('history') },
    { id: 'wisdom', mark: 'Σ', name: 'Wisdom', d: 'Finish Job through Sirach.', test: () => setDone('wisdom') },
    { id: 'psalter', mark: 'Ψ', name: 'The Psalter', d: 'Read all 150 psalms.', test: () => setDone('psalter') },
    { id: 'major', mark: 'VI', name: 'Major Prophets', d: 'Isaiah, Jeremiah, Lamentations, Baruch, Ezekiel and Daniel.', test: () => setDone('major') },
    { id: 'minor', mark: '12', name: 'The Twelve', d: 'Finish the twelve minor prophets.', test: () => setDone('minor') },
    { id: 'deutero', mark: 'Δ', name: 'Deuterocanon', d: 'Tobit, Judith, 1–2 Maccabees, Wisdom, Sirach and Baruch.', test: () => setDone('deutero') },
    { id: 'gospels', mark: 'IV', name: 'Four Gospels', d: 'Finish Matthew, Mark, Luke and John.', test: () => setDone('gospels') },
    { id: 'acts', mark: '☩', name: 'Acts of the Apostles', d: 'Finish the book of Acts.', test: () => setDone('acts') },
    { id: 'paul', mark: 'Π', name: 'Letters of Paul', d: 'Finish Romans through Philemon.', test: () => setDone('paul') },
    { id: 'catholic', mark: 'Κ', name: 'Catholic Letters', d: 'Finish Hebrews and the letters of James, Peter, John and Jude.', test: () => setDone('catholic') },
    { id: 'apocalypse', mark: 'Ω', name: 'The Apocalypse', d: 'Finish the book of Revelation.', test: () => setDone('apocalypse') },
    { id: 'ot', mark: '46', name: 'Old Testament', d: 'Finish all 46 books of the Old Testament.', test: () => testDone('OT') },
    { id: 'nt', mark: '27', name: 'New Testament', d: 'Finish all 27 books of the New Testament.', test: () => testDone('NT') },
    { id: 'bible', mark: '73', name: 'Tolle, Lege', d: 'Read the whole Bible.', test: () => testDone('OT') && testDone('NT') },
    { id: 'bereans', mark: '10', name: 'Bereans', d: 'Ten quiz answers right in a row (Acts 17:11).', test: () => A.S.quiz.best >= 10 },
    { id: 'scribe', mark: 'C', name: 'Scribe of the Kingdom', d: 'A hundred correct quiz answers (Matthew 13:52).', test: () => A.S.quiz.c >= 100 },
    { id: 'catechist', mark: '¶', name: 'Faith Seeking Understanding', d: 'Open twenty-five Catechism paragraphs.', test: () => A.S.stats.ccc >= 25 },
    { id: 'ccc1', mark: 'C1', name: 'I Believe', d: 'Read Part One of the Catechism, the Profession of Faith (¶ 26–1065).', test: () => A.S.ccc.pos >= 1065 },
    { id: 'ccc2', mark: 'C2', name: 'The Christian Mystery', d: 'Read Part Two, the Celebration of the Christian Mystery (¶ 1066–1690).', test: () => A.S.ccc.pos >= 1690 },
    { id: 'ccc3', mark: 'C3', name: 'Life in Christ', d: 'Read Part Three, Life in Christ (¶ 1691–2557).', test: () => A.S.ccc.pos >= 2557 },
    { id: 'cccall', mark: 'CCC', name: 'Fidei Depositum', d: 'Read the whole Catechism, all 2,865 paragraphs, ending with Part Four on prayer.', test: () => A.S.ccc.pos >= 2865 },
    { id: 'pilgrim', mark: '✧', name: 'Pilgrim', d: 'Explore all five maps.', test: () => Object.keys(A.S.stats.maps).length >= 5 },
  ];
  A.checkBadges = function (extra = {}) {
    const earned = [];
    A.BADGES.forEach(b => {
      if (A.S.badges[b.id]) return;
      if (b.test() || extra[b.id]) { A.S.badges[b.id] = todayISO(); A.S.xp += 25; earned.push(b); }
    });
    if (earned.length) { A.save(); setTimeout(() => A.toast(`Seal earned: ${earned.map(b => b.name).join(', ')}`), 1800); }
    return earned;
  };
  A.onBookFinished = function (bk) {
    A.S.xp += 15;
    A.pendingBook = bk;
  };
  // wax seal drawing
  A.sealSVG = function (mark, { size = 58, locked = false, color } = {}) {
    const R = 46, n = 22; let d = '';
    for (let i = 0; i <= n * 2; i++) {
      const a = (Math.PI * i) / n; const r = i % 2 ? R : R - 3.2;
      d += `${i ? 'L' : 'M'}${(50 + r * Math.cos(a)).toFixed(1)} ${(50 + r * Math.sin(a)).toFixed(1)}`;
    }
    const fill = color || 'var(--accent)';
    const fs = String(mark).length > 2 ? 22 : 30;
    return `<svg viewBox="0 0 100 100" width="${size}" height="${size}" aria-hidden="true">
      <path d="${d}Z" fill="${locked ? 'none' : fill}" stroke="${locked ? 'var(--ink-3)' : fill}" stroke-width="2" stroke-dasharray="${locked ? '3 3' : '0'}"/>
      ${locked ? '' : `<circle cx="50" cy="50" r="33" fill="none" stroke="rgba(255,255,255,.35)" stroke-width="1.5"/><circle cx="38" cy="34" r="14" fill="rgba(255,255,255,.10)"/>`}
      <text x="50" y="${50 + fs * 0.35}" text-anchor="middle" font-family="Iowan Old Style, Palatino, Georgia, serif" font-size="${fs}" font-weight="600" fill="${locked ? 'var(--ink-3)' : 'var(--accent-ink)'}">${esc(mark)}</text></svg>`;
  };
  A.stamp = function (caption, mark) {
    const w = document.createElement('div');
    w.className = 'seal-wrap';
    w.innerHTML = `<div class="burst"></div><div class="seal">${A.sealSVG(mark, { size: 168 })}</div><div class="seal-caption">${esc(caption)}</div>`;
    document.body.appendChild(w);
    requestAnimationFrame(() => w.classList.add('go'));
    return new Promise(res => setTimeout(() => { w.classList.add('out'); setTimeout(() => { w.remove(); res(); }, 450); }, 1650));
  };

  /* ---------------- complete a day ---------------- */
  A.completeDay = async function (d) {
    if (A.S.done[d]) return;
    A.S.done[d] = todayISO();
    A.dayRuns(d).forEach(([a, b]) => A.markRead(a, b));
    A.S.xp += 20;
    const h = new Date().getHours();
    const extra = { lauds: h < 7, compline: h >= 21 };
    A.save();
    await A.stamp(`Day ${d + 1} complete`, String(d + 1));
    A.checkBadges(extra);
    if (A.pendingBook) {
      const bk = A.pendingBook; A.pendingBook = null;
      A.toast(`You finished ${bk.name}.`, 2600);
    }
    if (A.openQuiz) A.openQuiz(d);
  };

  /* ---------------- UI chrome ---------------- */
  A.toast = function (msg, ms = 2200) {
    const t = $('#toast'); t.textContent = msg; t.classList.add('on');
    clearTimeout(A._tt); A._tt = setTimeout(() => t.classList.remove('on'), ms);
  };
  A.openSheet = function (html, opts = {}) {
    clearTimeout(A._sheetT); // a sheet closed a moment ago mustn't hide this one when its timer fires
    const sh = $('#sheet'), sc = $('#scrim');
    sh.innerHTML = `<div class="grab"></div><button class="icon-btn close" data-a="close-sheet" aria-label="Close">${A.I.close}</button>${html}`;
    sh.hidden = false; sc.hidden = false;
    sh.scrollTop = 0;
    requestAnimationFrame(() => { sh.classList.add('on'); sc.classList.add('on'); });
    A.sheetOnClose = opts.onClose || null;
    return sh;
  };
  A.closeSheet = function () {
    const sh = $('#sheet'), sc = $('#scrim');
    sh.classList.remove('on'); sc.classList.remove('on');
    clearTimeout(A._sheetT);
    A._sheetT = setTimeout(() => { sh.hidden = true; sc.hidden = true; }, 280);
    if (A.sheetOnClose) { const f = A.sheetOnClose; A.sheetOnClose = null; f(); }
  };
  A.setTop = function (html) { $('#top').innerHTML = html; };
  A.topTitle = (title, { back, right = '' } = {}) =>
    `${back ? `<button class="icon-btn" data-a="back" aria-label="Back">${A.I.back}</button>` : ''}<h1>${title}</h1>${right}`;
  /* ---------------- themes ---------------- */
  A.THEMES = [
    { id: 'missal', name: 'Missal', desc: 'Clean white, like a Mass book', dark: false },
    { id: 'vellum', name: 'Vellum', desc: 'Warm, like an old manuscript', dark: false },
    { id: 'cloister', name: 'Cloister', desc: 'Cool stone, calm in bright light', dark: false },
    { id: 'compline', name: 'Compline', desc: 'Blue-black for evening', dark: true },
    { id: 'vigil', name: 'Vigil', desc: 'True black for reading in the dark', dark: true },
  ];
  A.ACCENTS = [['season', 'Liturgical season'], ['violet', 'Violet'], ['rose', 'Rose'], ['gold', 'Gold'], ['green', 'Green'], ['red', 'Red'], ['blue', 'Marian blue']];
  const themeById = id => A.THEMES.find(t => t.id === id);
  const nightNow = () => matchMedia('(prefers-color-scheme: dark)').matches;
  A.themeId = () => {
    const s = A.S.settings;
    const t = s.theme === 'auto' ? (nightNow() ? s.nightTheme : s.dayTheme) : s.theme;
    return themeById(t) ? t : (nightNow() ? 'compline' : 'missal');
  };
  A.accentId = () => { const a = A.S.settings.accent; return !a || a === 'season' ? TL.liturgical(new Date()).color : a; };
  A.themeName = () => { const s = A.S.settings; const t = themeById(A.themeId()); return s.theme === 'auto' ? `${themeById(s.dayTheme).name} by day, ${themeById(s.nightTheme).name} by night` : t.name; };
  A.applyTheme = function () {
    const root = document.documentElement;
    const s = A.S.settings, t = A.themeId(), a = A.accentId();
    root.dataset.theme = t; root.dataset.accent = a;
    root.style.setProperty('--fs', `${s.fs}px`);
    document.body.classList.toggle('red', !!s.red);
    document.body.classList.toggle('no-notes', !s.notes);
    document.body.classList.toggle('no-vnums', !s.vnums);
    const meta = $('meta[name="theme-color"]'); if (meta) meta.content = getComputedStyle(root).getPropertyValue('--paper').trim() || '#fafaf8';
    // remembered for the first paint of the next launch (see index.html)
    try { localStorage.setItem('tolle-lege.look', JSON.stringify({ t: s.theme, d: s.dayTheme, n: s.nightTheme, a })); } catch (e) { /* private mode */ }
    document.dispatchEvent(new Event('tl-theme'));
  };
  // Theme picker used in Settings and in the reader's text sheet. Each card is drawn in its own theme.
  A.mountThemePicker = function (box, { compact = false } = {}) {
    const render = () => {
      const s = A.S.settings, auto = s.theme === 'auto', cur = A.themeId(), acc = A.accentId();
      const lit = TL.liturgical(new Date());
      const badge = th => auto ? (th.id === s.dayTheme ? 'Day' : th.id === s.nightTheme ? 'Night' : '') : (th.id === cur ? 'On' : '');
      const card = th => { const b = badge(th); return `<button class="theme-card ${b ? 'on' : ''}" data-pick="${th.id}" data-theme="${th.id}" data-accent="${acc}" aria-pressed="${!!b}">
          <span class="tc-page"><b>1</b>In the beginning, God created the heavens and the <mark>earth</mark>.</span>
          <span class="tc-name"><span>${th.name}</span>${b ? `<span class="tc-badge">${b}</span>` : ''}</span>${compact ? '' : `<span class="tc-desc">${th.desc}</span>`}</button>`; };
      box.innerHTML = `<div class="themes ${compact ? 'row' : ''}">${A.THEMES.map(card).join('')}</div>
        <label class="toggle"><span>Switch with iPhone light and dark mode</span><input type="checkbox" data-auto ${auto ? 'checked' : ''}></label>
        <p class="faint small" style="margin-top:2px">${auto ? 'Tap a light theme for the day and a dark theme for the night.' : 'This theme stays on day and night.'}</p>
        ${compact ? '' : `<p class="small muted" style="margin:16px 0 0">Accent color</p>
        <div class="chips">${A.ACCENTS.map(([id, name]) => `<button class="chip ${(s.accent || 'season') === id ? 'on' : ''}" data-acc="${id}"><span class="dot" data-theme="${cur}" data-accent="${id === 'season' ? lit.color : id}"></span>${name}</button>`).join('')}</div>
        <p class="faint small">The season accent follows the Church’s calendar: violet in Advent and Lent, gold at Christmas and Easter, green in Ordinary Time, red for the Passion and Pentecost, and rose on Gaudete and Laetare Sundays.</p>`}`;
    };
    box.addEventListener('click', e => {
      const s = A.S.settings;
      const pick = e.target.closest('[data-pick]'), acc = e.target.closest('[data-acc]');
      if (pick) {
        const th = themeById(pick.dataset.pick);
        if (s.theme === 'auto') { if (th.dark) s.nightTheme = th.id; else s.dayTheme = th.id; }
        else s.theme = th.id;
      } else if (acc) s.accent = acc.dataset.acc;
      else return;
      A.save(); A.applyTheme();
    });
    box.addEventListener('change', e => {
      if (!e.target.matches('[data-auto]')) return;
      const s = A.S.settings, cur = A.themeId();
      if (e.target.checked) { s.theme = 'auto'; if (themeById(cur).dark) s.nightTheme = cur; else s.dayTheme = cur; }
      else s.theme = cur;
      A.save(); A.applyTheme();
    });
    const onTheme = () => { if (box.isConnected) render(); else document.removeEventListener('tl-theme', onTheme); };
    document.addEventListener('tl-theme', onTheme);
    render();
  };

  /* ---------------- router ---------------- */
  A.views = {};
  A.route = async function () {
    const h = location.hash.replace(/^#\/?/, '');
    const parts = h.split('/').filter(Boolean).map(decodeURIComponent);
    let name = parts[0] || (A.S.plan ? 'today' : 'start');
    if (!A.views[name]) name = 'today';
    if (name === 'today' && !A.S.plan) name = 'start';
    if (typeof A.views[name] !== 'function') return window.tlFail ? tlFail([name === 'today' ? 'app.js' : 'views.js']) : undefined; // a script didn't run
    const tabFor = { today: 'today', read: 'read', journey: 'journey', explore: 'explore', settings: 'today', ccc: 'today' };
    $$('#tabs a').forEach(a => a.setAttribute('aria-current', a.dataset.tab === tabFor[name] ? 'page' : 'false'));
    const chrome = name !== 'start';
    $('#tabs').hidden = !chrome; $('#top').hidden = !chrome;
    A.closeSheetSilently();
    window.scrollTo(0, 0);
    const view = $('#view');
    view.innerHTML = '<div class="spin"></div>';
    try { await A.views[name](view, parts.slice(1)); } catch (e) { console.error(e); view.innerHTML = `<div class="wrap empty"><p>Something went wrong: ${esc(e.message)}</p><div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap"><a class="btn ghost small" href="#/today">Go to Today</a><button class="btn quiet small" data-a="repair">Repair and reload</button></div></div>`; }
  };
  A.closeSheetSilently = function () { const sh = $('#sheet'); if (sh && !sh.hidden) { sh.classList.remove('on'); $('#scrim').classList.remove('on'); sh.hidden = true; $('#scrim').hidden = true; } };
  A.go = h => { if (location.hash === h) A.route(); else location.hash = h; };

  /* ---------------- actions (event delegation) ---------------- */
  A.actions = {
    'close-sheet': () => A.closeSheet(),
    repair: el => { if (!window.tlRepair) return location.reload(); el.disabled = true; el.textContent = 'Downloading…'; tlRepair(err => { el.disabled = false; el.textContent = 'Repair and reload'; A.toast(navigator.onLine === false ? 'You’re offline. Connect, then try again.' : `Repair didn’t finish (${err.message}).`); }); },
    back: () => (history.length > 1 ? history.back() : A.go('#/today')),
    'ccc-open': el => A.openCCC(+el.dataset.p),
    'open-link': el => { A.S.stats.ccc += el.dataset.ccc ? 1 : 0; A.save(); window.open(el.dataset.href, '_blank', 'noopener'); },
  };
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-a]');
    if (!t) return;
    const f = A.actions[t.dataset.a];
    if (f) { e.preventDefault(); f(t, e); }
  });

  /* ---------------- Catechism sheet ---------------- */
  A.openCCC = function (p) {
    const path = A.cccPath(p);
    const cites = (A.ccc.byPara[p] || []).slice().sort((x, y) => x[1] - y[1]);
    const refs = cites.map(c => `<a class="chip out" href="#/read/${A.bible.books[A.bible.slotBook[c[1]]].id}/${A.bible.slotChap[c[1]]}/${A.bible.firstVerseNum(c[1])}">${c[3] ? 'cf. ' : ''}${esc(A.ref(c[1], c[2], true))}</a>`).join('');
    A.S.stats.ccc++; A.save(); A.checkBadges();
    A.openSheet(`
      <p class="para-num">Catechism ¶ ${p}</p>
      <h2>${esc(A.cleanTitle(path.art ? path.art[1] : 'Catechism of the Catholic Church'))}</h2>
      ${path.sub ? `<p class="muted small" style="margin:0">${esc(A.cleanTitle(path.sub[1]))}</p>` : ''}
      ${path.sum ? `<p class="muted">${esc(path.sum)}</p>` : ''}
      ${path.part ? `<p class="faint small">${esc(A.cleanTitle(path.part[1]))}</p>` : ''}
      <div id="ccc-own"></div>
      ${refs ? `<p class="small muted" style="margin:14px 0 0">Scripture cited in this paragraph</p><div class="chips">${refs}</div>` : ''}
      <div style="margin-top:18px"><button class="btn block ${A.S.cccText ? 'ghost' : ''}" data-a="open-link" data-ccc="1" data-href="${esc(A.cccLink(p))}">Read paragraph ${p} online ${A.I.ext.replace('<svg', '<svg width="18" height="18"')}</button></div>
      <p class="faint small" style="margin-top:10px">${A.S.cccText ? 'The text above is from the copy of the Catechism you imported, stored only on this phone. ' : 'Opens the Catechism text on scborromeo.org (internet needed). '}The Catechism is © Libreria Editrice Vaticana; this app itself stores only paragraph numbers and headings.</p>`);
    if (A.S.cccText && A.cccParas) A.cccParas().then(T => {
      const box = $('#ccc-own'); if (!box || !T || !T[p]) return;
      box.innerHTML = `<div class="ccc-own serif">${A.cccParaHTML(p, T[p])}</div>`;
    }).catch(() => {});
  };
  // the thin bar along the top of a reading (an element #pbar) that fills as you scroll through it
  A.scrollBar = () => {
    const bar = $('#pbar');
    if (!bar) return;
    const onScroll = () => {
      if (!document.body.contains(bar)) { window.removeEventListener('scroll', onScroll); return; }
      const max = document.documentElement.scrollHeight - innerHeight;
      bar.style.width = `${max > 0 ? clamp(scrollY / max, 0, 1) * 100 : 100}%`;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  };
  // one imported Catechism paragraph: its number, then its text (line breaks are block quotations and lists)
  A.cccParaHTML = (p, t) => String(t).split('\n').map((x, i) => `<p class="${i ? 'cont' : ''}">${i ? '' : `<span class="ccc-n">${p}</span> `}${esc(x)}</p>`).join('');
  // the Scripture a paragraph cites, in Bible order; each opens the passage in a sheet over the reading
  const citesOf = p => (A.ccc.byPara[p] || []).slice().sort((x, y) => x[1] - y[1]);
  const citeBtn = (p, c, i, cls = '') => `<button class="${cls}" data-a="ccc-cite" data-p="${p}" data-i="${i}">${c[3] ? '<span class="cf">cf.</span> ' : ''}${esc(A.ref(c[1], c[2], true))}</button>`;
  A.cccRefsHTML = p => { const cs = citesOf(p); return cs.length ? `<p class="ccc-refs">${A.I.read.replace('<svg', '<svg width="15" height="15"')}${cs.map((c, i) => citeBtn(p, c, i)).join('')}</p>` : ''; };
  A.openCite = async function (p, i, whole) {
    const cs = citesOf(p), c = cs[i];
    if (!c) return;
    const [a, b] = [c[1], c[2]], bi = A.bible.slotBook[a], bk = A.bible.books[bi], ch = A.bible.slotChap[a];
    const [ca, cb] = A.bible.chapterSlots(bi, ch), all = a <= ca && b >= cb; // all: it cites the whole chapter
    // the cited verses (the first dozen of a long passage), or the whole chapter with the cited verses marked
    let from = a, to = b;
    if (whole) [from, to] = [ca, cb]; else if (b - a > 11) to = a + 11;
    let vs;
    try { vs = await A.runsVerses([[from, to]], { reader: true }); } catch (e) { A.toast('Couldn’t open that passage. Try again with an internet connection.'); return; }
    let lastCh = ch;
    const text = vs.map(v => {
      const n = A.bible.firstVerseNum(v.slot), m = A.bible.lastVerseNum(v.slot), vc = A.bible.slotChap[v.slot];
      const num = `${vc !== lastCh ? `${vc}:` : ''}${n}${m > n ? `–${m}` : ''}`; lastCh = vc;
      return `<span class="cv${whole && !all && v.slot >= a && v.slot <= b ? ' hit' : ''}"><sup>${num}</sup>${esc(v.text)}</span>`;
    }).join(' ');
    const chName = `${bk.id === 'PSA' ? 'Psalm' : bk.name}${bk.chapters > 1 ? ` ${ch}` : ''}`;
    const sh = A.openSheet(`<p class="para-num">Catechism ¶ ${p}</p>
      <h2>${c[3] ? 'Cf. ' : ''}${esc(A.ref(a, b))}</h2>
      <p class="verse-quote cite-text">${text}</p>
      ${to < b ? `<p class="faint small" style="margin-top:-6px">The passage continues through ${esc(A.ref(b))}.</p>` : ''}
      <p class="meta faint small">${A.useIgn && A.useIgn(bk.id) ? 'Ignatius Bible (RSV-2CE), from your copy' : 'World English Bible, Catholic Edition'}</p>
      ${whole ? (all ? '' : `<button class="btn ghost small" data-a="ccc-cite" data-p="${p}" data-i="${i}">Show only the cited verses</button>`)
        : !all || to < cb ? `<button class="btn ghost small" data-a="ccc-cite" data-p="${p}" data-i="${i}" data-whole="1">Show all of ${esc(chName)}</button>` : ''}
      ${cs.length > 1 ? `<p class="small muted" style="margin:18px 0 0">Scripture cited in this paragraph</p><div class="chips">${cs.map((x, j) => citeBtn(p, x, j, `chip ${j === i ? 'on' : 'out'}`)).join('')}</div>` : ''}`);
    const hit = whole && sh.querySelector('.cv.hit');
    if (hit) sh.scrollTop = Math.max(0, hit.offsetTop - sh.clientHeight / 3);
  };
  A.actions['ccc-cite'] = el => A.openCite(+el.dataset.p, +el.dataset.i, el.dataset.whole === '1');
  // the unnumbered text before a paragraph: an epigraph, the Creeds, the Ten Commandments ("## " marks a heading inside it)
  A.cccLeadHTML = t => `<div class="ccc-lead">${String(t).split('\n').map(x => (/^## /.test(x) ? `<p class="lh">${esc(x.slice(3))}</p>` : `<p>${esc(x)}</p>`)).join('')}</div>`;

  /* =====================================================================
     TODAY
     ===================================================================== */
  const isReadDay = d => !!A.S.done[d];
  A.views.today = async function (view, args) {
    const P = A.S.plan;
    const st = A.planStatus();
    let d = args[0] != null ? +args[0] : clamp(st.T, 0, P.readings.length - 1);
    // skip rest days created by respreading
    if (args[0] == null) { let k = d; while (k < P.readings.length - 1 && !P.readings[k].length) k++; d = k; }
    const lit = TL.liturgical(new Date());
    const date = A.dayDate(d);
    const isToday = d === st.T;
    A.setTop(A.topTitle('Today', { right: `<a class="icon-btn" href="#/settings" aria-label="Settings">${A.I.gear}</a>` }));
    const segs = A.daySegs(d);
    if (!segs.length) {
      view.innerHTML = `<div class="wrap fadein"><p class="eyebrow">${esc(lit.name)}</p><h2 class="h-day">A day of rest</h2><p class="muted">This day’s reading was spread over the rest of your plan.</p>${dayNav(d)}</div>`;
      return;
    }
    const words = A.dayWords(d);
    const runs = A.dayRuns(d);
    const done = isReadDay(d);
    const first = runs[0][0];
    const incipit = (await A.slotText(first)).replace(/^\[/, '');
    const inc = incipit.length > 150 ? incipit.slice(0, incipit.lastIndexOf(' ', 140)) + '…' : incipit;
    const streak = A.streak();
    const lvl = TL.levelFor(A.S.xp);
    const lvlPct = lvl.next ? ((A.S.xp - lvl.floor) / (lvl.next - lvl.floor)) * 100 : 100;
    const planPct = Math.round((st.done / Math.max(1, st.total)) * 100);
    const statusTxt = st.notStarted ? `Starts ${fmtDate(parseISO(P.start), { month: 'long', day: 'numeric' })}` :
      st.finished ? '<span class="ok">Plan complete</span>' :
      st.behind ? `${st.behind} day${st.behind > 1 ? 's' : ''} behind` : st.ahead ? `<span class="ok">${st.ahead} day${st.ahead > 1 ? 's' : ''} ahead</span>` : '<span class="ok">On track</span>';
    const dayLabel = isToday ? fmtDate(date) : `${fmtDate(date)}${d < st.T ? '' : ''}`;
    view.innerHTML = `<div class="wrap fadein">
      <div class="today-hero">
        <div class="ribbon" title="Your place in the plan"></div>
        <p class="eyebrow">${esc(isToday ? lit.name : dayLabel)}</p>
        <h2 class="h-day">Day ${d + 1} <small>of ${P.readings.length}</small>${done ? `<span class="day-seal" title="Completed">${A.sealSVG('✓', { size: 34 })}</span>` : ''}</h2>
        <div class="status-line"><span>${statusTxt}</span><span>${planPct}% of plan</span><span>${fmtMin(minutes(words))} today</span></div>
        <p class="incipit">${esc(inc)}</p>
        <p class="incipit-ref">${esc(A.ref(first))}</p>
      </div>
      <div class="readings"><div class="list">${segs.map((s, k) => `
        <a href="#/read/day/${d}/${k}">
          <span class="check ${done ? 'on' : ''}">${A.I.check}</span>
          <span class="grow"><span class="t">${esc(A.segLabel(s))}</span>
          <span class="s">${segs.length > 1 ? esc(A.trackName(s.t)) + ' — ' : ''}${fmtMin(minutes(s.runs.reduce((w, [a, b]) => w + A.bible.wordsIn(a, b), 0)))}</span></span>${A.I.chev}</a>`).join('')}
        ${cccRow(d)}
      </div></div>
      <div style="margin-top:18px">${done ? `<a class="btn block ghost" href="#/read/day/${d}">Read again</a>` : `<a class="btn block" href="#/read/day/${d}">${A.S.last && A.S.last.day === d ? 'Continue reading' : 'Begin today’s reading'}</a>`}</div>
      ${isToday ? cccOffer() : ''}
      ${dayNav(d)}
      ${catchUp(st)}
      <div class="meters">
        <div><b class="num">${streak.current}</b><span>day streak${streak.freezes ? ` · ${streak.freezes} grace` : ''}</span></div>
        <div><b class="num">${A.S.xp.toLocaleString('en-US')}</b><span>${esc(lvl.name)}</span><div class="lvlbar"><i style="width:${lvlPct.toFixed(0)}%"></i></div></div>
        <div><b class="num">${(A.wordsRead() / A.bible.total * 100).toFixed(1)}%</b><span>of the Bible</span></div>
      </div>
      ${installTip()}
      <div id="ctx"><div class="spin"></div></div>
    </div>`;
    A.todayContext($('#ctx'), d, runs).catch(e => { $('#ctx').innerHTML = ''; console.error(e); });
    if (A.prefetchFathers) setTimeout(() => A.prefetchFathers(d, 7), 2500); // this week's commentary, for reading offline
  };
  // the Catechism row under the day's readings: what's left to read through this day, or the day's portion once read
  function cccRow(d) {
    const C = A.S.ccc;
    if (!C.on || !C.plan) return '';
    const left = A.cccPortion(d), rng = left || A.cccDayRange(d);
    if (!rng) return '';
    const heads = A.cccHeads(rng[0], rng[1]);
    const sub = heads.length ? A.cleanTitle(heads[heads.length - 1][1]) : 'Catechism of the Catholic Church';
    const n = rng[1] - rng[0] + 1;
    return `<a href="#/ccc/${d}" class="ccc-row"><span class="check ${left ? '' : 'on'}">${A.I.check}</span>
      <span class="grow"><span class="t">Catechism ¶ ${rng[0]}${n > 1 ? `–${rng[1]}` : ''}</span><span class="s">${esc(sub)} — ${fmtMin(minutes(A.cccWords(n)))}</span></span>${A.I.chev}</a>`;
  }
  function cccOffer() {
    const C = A.S.ccc, P = A.S.plan;
    if (C.on || A.S.tips.ccc || C.pos >= TL.CCC_TOTAL) return '';
    const T = clamp(A.planIndex(), 0, P.readings.length - 1), n = P.readings.length - T;
    const per = Math.ceil((TL.CCC_TOTAL - C.pos) / Math.max(1, n));
    return `<div class="notice"><p><b>Read the Catechism alongside your plan.</b> About ${per} paragraphs a day (${fmtMin(minutes(A.cccWords(per)))}) takes you through all 2,865 by ${fmtDate(A.dayDate(P.readings.length - 1), { month: 'long', day: 'numeric' })}, when your plan ends.</p>
      <div class="row"><button class="btn small" data-a="ccc-on">Add it to my plan</button><button class="btn small ghost" data-a="tip-off" data-tip="ccc">Not now</button></div></div>`;
  }
  A.actions['ccc-on'] = () => { A.cccEnable(true); A.toast('The Catechism is now part of each day.'); A.route(); };
  function dayNav(d) {
    const n = A.S.plan.readings.length;
    return `<div class="daynav"><button data-a="day" data-d="${d - 1}" ${d <= 0 ? 'disabled' : ''}>${A.I.prev.replace('<svg', '<svg width="16" height="16" style="vertical-align:-3px"')} Day ${d}</button>
      <button data-a="day" data-d="${A.planStatus().T}">Today</button>
      <button data-a="day" data-d="${d + 1}" ${d >= n - 1 ? 'disabled' : ''}>Day ${d + 2} ${A.I.next.replace('<svg', '<svg width="16" height="16" style="vertical-align:-3px"')}</button></div>`;
  }
  A.actions.day = el => A.go(`#/today/${clamp(+el.dataset.d, 0, A.S.plan.readings.length - 1)}`);
  function catchUp(st) {
    if (!st.behind || st.finished) return '';
    const list = st.missed.slice(0, 4).map(d => `<a href="#/today/${d}">Day ${d + 1}</a>`).join(', ');
    return `<div class="notice"><p><b>${st.behind} unread day${st.behind > 1 ? 's' : ''}</b> before today: ${list}${st.missed.length > 4 ? '…' : ''}. Read ${st.behind > 1 ? 'them' : 'it'} when you can, or adjust the plan.</p>
      <div class="row"><button class="btn small" data-a="respread">Spread over remaining days</button><button class="btn small ghost" data-a="pushback">Push back the end date</button></div></div>`;
  }
  A.actions.respread = () => { if (A.respread()) { A.toast('Remaining reading spread across the rest of the plan.'); A.route(); } };
  A.actions.pushback = () => { if (A.pushBack()) { A.toast(`End date moved to ${fmtDate(A.dayDate(A.S.plan.readings.length - 1), { month: 'long', day: 'numeric' })}.`); A.route(); } };
  function installTip() {
    const standalone = window.navigator.standalone || matchMedia('(display-mode: standalone)').matches;
    if (standalone || A.S.tips.install) return '';
    const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
    return `<div class="notice"><p>${ios ? 'To read offline, open this page in Safari, tap Share, then <b>Add to Home Screen</b>. The Home Screen app keeps its own copy of your progress: to carry over what you’ve done here, use <b>Settings → Export backup</b>, then <b>Restore backup</b> in the app.' : 'Install this app from your browser menu to read offline. Your progress stays on this device.'}</p><div class="row"><button class="btn small ghost" data-a="tip-off" data-tip="install">Got it</button></div></div>`;
  }
  A.actions['tip-off'] = el => { A.S.tips[el.dataset.tip] = 1; A.save(); el.closest('.notice').remove(); };

  // Context: era, insights, Catechism, places, original-language notes, archaeology
  A.todayContext = async function (box, d, runs) {
    const study = A.study;
    const bi = A.bible.slotBook[runs[0][0]], c = A.bible.slotChap[runs[0][0]];
    const era = study.eras[study.chapterEra[bi][c - 1]];
    const overlaps = r => runs.some(([a, b]) => r[0] <= b && r[1] >= a);
    const ins = study.passages.filter(p => overlaps(p.r)).slice(0, 3);
    // Catechism
    const cites = runs.flatMap(([a, b]) => A.cccFor(a, b));
    const byP = {};
    cites.forEach(x => { const k = x[0]; byP[k] = byP[k] || { p: k, n: 0, direct: 0, refs: [] }; byP[k].n++; byP[k].direct += x[3] ? 0 : 1; byP[k].refs.push(x); });
    const paras = Object.values(byP).sort((x, y) => (y.direct - x.direct) || (y.n - x.n) || (x.p - y.p));
    A.todayParas = paras;
    // verses for places / notes
    const verses = await A.runsVerses(runs);
    const places = A.placesIn(verses);
    A.todayPlaces = places;
    const notes = await A.originalNotes(runs);
    const digs = study.arch.filter(a => a.r.some(overlaps));
    let html = '';
    html += `<section class="sec"><header><h2>Where you are in the story</h2><a href="#/explore/timeline">Timeline</a></header>
      <div class="block"><p class="meta">${esc(era.dates)}</p><h3>${esc(era.name)}</h3><p>${esc(era.s)}</p><p><b class="faint small">Meanwhile in the world.</b> ${esc(era.world)}</p></div></section>`;
    if (ins.length) html += `<section class="sec"><header><h2>Insights for today</h2></header>${ins.map(p => `
      <div class="block"><p class="meta">${esc(A.ref(p.r[0], p.r[1]))}</p><h3>${esc(p.t)}</h3><p>${esc(p.i)}</p>
      <a class="go" href="#/read/${A.bible.books[A.bible.slotBook[p.r[0]]].id}/${A.bible.slotChap[p.r[0]]}/${A.bible.firstVerseNum(p.r[0])}">Go to the passage</a></div>`).join('')}</section>`;
    html += '<div id="fx"></div>'; // the Fathers, filled in when their chapter has loaded
    if (paras.length) {
      html += `<section class="sec"><header><h2>In the Catechism</h2>${paras.length > 4 ? `<button data-a="all-ccc">All ${paras.length}</button>` : ''}</header>${paras.slice(0, 4).map(cccBlock).join('')}</section>`;
    }
    if (places.length) {
      const mapId = A.bestMap(places, era.map);
      html += `<section class="sec"><header><h2>Places in today’s reading</h2><a href="#/explore/maps/${mapId}/today">Open map</a></header>
        <div class="mapbox" style="margin-top:4px">${A.mapSVG(mapId, { hot: new Set(places.map(p => p.n)), order: places.map(p => p.n), labelsOnlyHot: true, crop: true })}</div>
        <div class="chips" style="margin-top:12px">${places.slice(0, 14).map(p => `<button class="chip out" data-a="place" data-n="${esc(p.n)}">${esc(p.n)}</button>`).join('')}</div></section>`;
    }
    if (notes.length) html += `<section class="sec"><header><h2>From the original languages</h2></header>${notes.map(n => `
      <div class="block"><p class="meta">${esc(A.ref(n.slot))}</p><p style="color:var(--ink)">${n.html}</p></div>`).join('')}
      ${notes.some(n => /\b(NU|TR|MT)\b/.test(n.html)) ? `<p class="faint small">NU: the critical Greek text (Nestle–Aland/UBS) used by most modern Bibles, including the Ignatius. TR: the Textus Receptus behind the King James. MT: the Majority Text this translation follows.</p>` : ''}</section>`;
    if (digs.length) html += `<section class="sec"><header><h2>From archaeology</h2><a href="#/explore/timeline/dig">More</a></header>${digs.slice(0, 2).map(digBlock).join('')}</section>`;
    box.innerHTML = html;
    if (A.fathersToday) A.fathersToday(d, runs).then(h => { const fx = $('#fx'); if (fx && h) fx.outerHTML = h; }).catch(() => {});
  };
  function cccBlock(x) {
    const path = A.cccPath(x.p);
    const seen = new Set(); const rs = x.refs.filter(r => { const k = r[1] + ':' + r[2]; if (seen.has(k)) return false; seen.add(k); return true; }).map(r => [r[1], r[2]]);
    const refs = A.refList(rs.slice(0, 6));
    return `<div class="block"><p class="meta"><span class="para-num">¶ ${x.p}</span> &nbsp;cites ${esc(refs)}</p>
      <h3>${esc(path.sub ? A.cleanTitle(path.sub[1]) : A.cleanTitle(path.art ? path.art[1] : ''))}</h3>
      <p class="small" style="margin-top:2px">${esc(path.art ? A.cleanTitle(path.art[1]) : '')}${!path.sub && path.sum ? ` — ${esc(path.sum)}` : ''}</p>
      <button class="go" data-a="ccc-open" data-p="${x.p}">Open paragraph ${x.p}</button></div>`;
  }
  A.cccBlock = cccBlock;
  A.actions['all-ccc'] = () => A.openSheet(`<h2>In the Catechism</h2><p class="muted small">Paragraphs that cite today’s reading, most direct first.</p>${(A.todayParas || []).map(cccBlock).join('')}`);
  function digBlock(a) {
    return `<div class="block"><p class="meta">${esc(a.d)} · ${esc(a.f)}</p><h3>${esc(a.t)}</h3><p>${esc(a.n)}</p><p class="faint small">${esc(a.w)}</p>
      <div class="chips">${a.r.map(r => `<a class="chip out" href="#/read/${A.bible.books[A.bible.slotBook[r[0]]].id}/${A.bible.slotChap[r[0]]}/${A.bible.firstVerseNum(r[0])}">${esc(A.ref(r[0], r[1], true))}</a>`).join('')}</div></div>`;
  }
  A.digBlock = digBlock;

  // translator footnotes that speak about the original languages or manuscripts
  A.originalNotes = async function (runs) {
    const out = []; const seen = new Set();
    for (const [a, b] of runs) {
      for (let s = a; s <= b;) {
        const bi = A.bible.slotBook[s], c = A.bible.slotChap[s];
        const d = await A.bookText(A.bible.books[bi].id);
        const ch = d.ch[c - 1]; const base = A.bible.chStart[bi][c - 1];
        (ch.f || []).forEach(([si, h]) => {
          const slot = base + si;
          if (slot < a || slot > b) return;
          if (!/Hebrew|Greek|Aramaic|Septuagint|LXX|\bNU\b|\bTR\b|\bMT\b|manuscript|literally|Vulgate|Syriac/i.test(h)) return;
          const key = h.replace(/\s+/g, ' ');
          if (seen.has(key) || /The Hebrew word rendered “God” is/.test(h) || /^“Behold”, from/.test(h)) return;
          seen.add(key); out.push({ slot, html: h });
        });
        s = base + ch.v.length;
      }
    }
    // prefer manuscript notes and varied content
    out.sort((x, y) => (/\b(NU|TR|MT)\b/.test(y.html) - /\b(NU|TR|MT)\b/.test(x.html)) || x.slot - y.slot);
    return out.slice(0, 3);
  };

  // places mentioned in a set of verses
  A.placesIn = function (verses) {
    if (!A._placeRe) {
      const names = [];
      A.study.places.forEach(p => { names.push([p.n, p]); (p.a || []).forEach(al => names.push([al, p])); });
      names.sort((a, b) => b[0].length - a[0].length);
      A._placeMap = Object.fromEntries(names.map(([n, p]) => [n, p]));
      A._placeRe = new RegExp(`\\b(${names.map(([n]) => n.replace(/[-]/g, '\\-')).join('|')})\\b`, 'g');
    }
    const found = new Map();
    verses.forEach(v => { let m; A._placeRe.lastIndex = 0; while ((m = A._placeRe.exec(v.text))) { const p = A._placeMap[m[1]]; const f = found.get(p.n) || { ...p, count: 0, slots: [] }; f.count++; if (f.slots.length < 30) f.slots.push(v.slot); found.set(p.n, f); } });
    return [...found.values()].sort((a, b) => b.count - a.count);
  };
  A.bestMap = function (places, fallback) {
    const score = {};
    places.forEach(p => p.m.forEach(m => { score[m] = (score[m] || 0) + Math.min(p.count, 3); }));
    const best = Object.entries(score).sort((a, b) => b[1] - a[1])[0];
    return best ? best[0] : fallback || 'israel';
  };
  A.actions.place = el => A.openPlace(el.dataset.n);

  /* ---------------- boot ---------------- */
  A.boot = async function () {
    try {
      const [core, study, ccc] = await Promise.all(['data/core.json', 'data/study.json', 'data/ccc.json'].map(u => fetch(u).then(r => { if (!r.ok) throw new Error(u); return r.json(); })));
      A.bible = new TL.Bible(core); A.study = study; A.ccc = ccc;
      prepCCC();
      // the Fathers' index (which chapters have commentary, and whose): optional, so it never holds up the app
      A.fathersIndex = await fetch('data/fathers/index.json').then(r => (r.ok ? r.json() : null)).catch(() => null);
      if (A.S.ccc.on && !A.S.ccc.plan) A.cccResched();
      A.loadBits();
      A.applyTheme();
      matchMedia('(prefers-color-scheme: dark)').addEventListener('change', A.applyTheme);
      window.addEventListener('hashchange', A.route);
      window.addEventListener('scroll', () => { $('#top').classList.toggle('scrolled', window.scrollY > 4); }, { passive: true });
      $('#scrim').addEventListener('click', A.closeSheet);
      await A.route();
      if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    } catch (e) {
      console.error(e);
      $('#view').innerHTML = `<div class="wrap empty"><p>Tolle Lege couldn’t load its library (${esc(e.message)}). Check your connection, then repair.</p><button class="btn small" data-a="repair">Repair and reload</button></div>`;
    }
  };
})();
