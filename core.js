/* Tolle Lege — core logic (no DOM). Loaded by the app and by the Node tests. */
(function (root) {
  'use strict';
  const TL = {};

  /* ---------------- Bible model ---------------- */
  // core.json gives books (with verse counts per chapter) and per-slot word counts.
  // A "slot" is one \v unit of the World English Bible Catholic Edition, numbered 0..N-1 in canonical order.
  TL.Bible = class Bible {
    constructor(core) {
      this.books = core.books;
      this.words = core.w;
      this.strength = core.k;
      this.labelsIrregular = core.lab || {};
      this.total = core.total;
      this.byId = {};
      this.chStart = [];   // chStart[b][c-1] = first slot of chapter
      this.slotBook = new Uint8Array(core.w.length);
      this.slotChap = new Uint16Array(core.w.length);
      this.slotIdx = new Uint16Array(core.w.length);   // index within chapter
      let g = 0;
      this.books.forEach((bk, bi) => {
        bk.index = bi;
        this.byId[bk.id] = bk;
        this.chStart[bi] = [];
        bk.firstSlot = g;
        bk.vc.forEach((n, ci) => {
          this.chStart[bi][ci] = g;
          for (let s = 0; s < n; s++) { this.slotBook[g] = bi; this.slotChap[g] = ci + 1; this.slotIdx[g] = s; g++; }
        });
        bk.lastSlot = g - 1;
        bk.chapters = bk.vc.length;
      });
      this.nSlots = g;
      // cumulative words for O(1) range sums
      this.cum = new Float64Array(g + 1);
      for (let i = 0; i < g; i++) this.cum[i + 1] = this.cum[i] + this.words[i];
      // alias index
      this.alias = {};
      this.books.forEach(bk => {
        const keys = new Set([bk.id.toLowerCase(), bk.name.toLowerCase().replace(/\s+/g, ''), bk.short.toLowerCase().replace(/[\s.]+/g, ''), ...(bk.al || [])]);
        keys.forEach(k => { this.alias[k.replace(/\s+/g, '')] = bk; });
      });
    }
    wordsIn(a, b) { return this.cum[b + 1] - this.cum[a]; }
    chapterSlots(bi, c) { const s = this.chStart[bi][c - 1]; return [s, s + this.books[bi].vc[c - 1] - 1]; }
    label(slot) { return this.labelsIrregular[slot] || String(this.slotIdx[slot] + 1); }
    firstVerseNum(slot) { return parseInt(this.label(slot), 10); }
    lastVerseNum(slot) { const l = this.label(slot); const m = l.match(/-(\d+)$/); return m ? parseInt(m[1], 10) : parseInt(l, 10); }
    // (book, chapter, verse number) -> slot
    slotOf(bi, c, v) {
      const [a, b] = this.chapterSlots(bi, c);
      for (let s = a; s <= b; s++) {
        if (this.firstVerseNum(s) <= v && v <= this.lastVerseNum(s)) return s;
      }
      return null;
    }
    isChapterStart(s) { return this.slotIdx[s] === 0; }
    isChapterEnd(s) { return s === this.nSlots - 1 || this.slotIdx[s + 1] === 0; }
    refOf(slot) { const bi = this.slotBook[slot]; return { book: this.books[bi], bi, c: this.slotChap[slot], v: this.label(slot) }; }
    // Human-readable reference for a contiguous slot range (may cross chapters/books)
    formatRange(a, b, opts = {}) {
      const parts = [];
      let s = a;
      while (s <= b) {
        const bi = this.slotBook[s];
        const e = Math.min(b, this.books[bi].lastSlot);
        parts.push(this._fmtBookRange(bi, s, e, opts));
        s = e + 1;
      }
      return parts.join('; ');
    }
    _fmtBookRange(bi, a, b, opts) {
      const bk = this.books[bi];
      const name = opts.short ? bk.short : bk.name;
      const c1 = this.slotChap[a], c2 = this.slotChap[b];
      const wholeStart = this.isChapterStart(a), wholeEnd = this.isChapterEnd(b);
      const single = bk.chapters === 1;
      if (a === bk.firstSlot && b === bk.lastSlot && !single) return name + (bk.chapters > 1 ? ` 1–${bk.chapters}` : '');
      if (single) {
        if (a === bk.firstSlot && b === bk.lastSlot) return name;
        return `${name} ${this.firstVerseNum(a)}–${this.lastVerseNum(b)}`.replace(/(\d+)–\1$/, '$1');
      }
      const nm = bk.id === 'PSA' && c1 === c2 && !opts.short ? 'Psalm' : name;
      if (wholeStart && wholeEnd) return c1 === c2 ? `${nm} ${c1}` : `${name} ${c1}–${c2}`;
      const v1 = this.firstVerseNum(a), v2 = this.lastVerseNum(b);
      if (c1 === c2) return v1 === v2 ? `${nm} ${c1}:${v1}` : `${nm} ${c1}:${v1}–${v2}`;
      return `${name} ${c1}:${v1}–${c2}:${v2}`;
    }
    // Parse "Jn 3:16", "1 cor 13", "Ps 23:1-4", "genesis 1:1–2:3"
    parseRef(q) {
      if (!q) return null;
      let s = q.trim().toLowerCase().replace(/[–—]/g, '-').replace(/\./g, ' ');
      s = s.replace(/^(i{1,3})\s+(?=[a-z])/, m => ({ 'i ': '1', 'ii ': '2', 'iii ': '3' }[m] || m));
      const m = s.match(/^([1-3]?\s*[a-z][a-z\s]*?)\s*(\d+)?(?:\s*[:\s]\s*(\d+))?(?:\s*-\s*(\d+)(?:\s*:\s*(\d+))?)?\s*$/);
      if (!m) return null;
      const key = m[1].replace(/\s+/g, '');
      let bk = this.alias[key];
      if (!bk) {
        const cands = Object.keys(this.alias).filter(k => k.startsWith(key) && key.length >= 3);
        if (cands.length) bk = this.alias[cands.sort((x, y) => x.length - y.length)[0]];
      }
      if (!bk) return null;
      const bi = bk.index;
      let c = m[2] ? parseInt(m[2], 10) : 1;
      let v1 = m[3] ? parseInt(m[3], 10) : null;
      if (bk.chapters === 1 && m[2] && !m[3]) { v1 = c; c = 1; }
      if (c < 1 || c > bk.chapters) return null;
      let a, b;
      if (v1 == null) {
        [a, b] = this.chapterSlots(bi, c);
        if (m[4] && !m[5]) { const c2 = Math.min(parseInt(m[4], 10), bk.chapters); b = this.chapterSlots(bi, c2)[1]; }
      } else {
        a = this.slotOf(bi, c, v1);
        if (a == null) return null;
        b = a;
        if (m[4]) {
          if (m[5]) { const c2 = parseInt(m[4], 10); const v2 = parseInt(m[5], 10); const e = c2 <= bk.chapters ? this.slotOf(bi, c2, v2) : null; if (e != null) b = e; }
          else { const e = this.slotOf(bi, c, parseInt(m[4], 10)); if (e != null) b = e; else b = this.chapterSlots(bi, c)[1]; }
        }
      }
      return { bi, book: bk, c, a, b };
    }
  };

  /* ---------------- Reading orders ---------------- */
  const R = (id, a, b) => [id, a, b];
  TL.ORDERS = {
    canonical: {
      name: 'Cover to cover',
      blurb: 'All 73 books in Catholic canonical order, Genesis to Revelation.',
      tracks: [{ name: 'Reading', ranges: 'ALL' }],
    },
    story: {
      name: 'Story of salvation',
      blurb: 'The books in roughly historical order, with the prophets placed in the reigns they addressed, plus a daily psalm or proverb.',
      tracks: [
        { name: 'Story', ranges: [
          R('GEN', 1, 11), R('GEN', 12, 50), R('JOB', 1, 42), R('EXO', 1, 40), R('LEV', 1, 27), R('NUM', 1, 36), R('DEU', 1, 34),
          R('JOS', 1, 24), R('JDG', 1, 21), R('RUT', 1, 4),
          R('1SA', 1, 31), R('2SA', 1, 24), R('1CH', 1, 29), R('1KI', 1, 11), R('ECC', 1, 12), R('SNG', 1, 8), R('2CH', 1, 9),
          R('1KI', 12, 22), R('2KI', 1, 14), R('JON', 1, 4), R('AMO', 1, 9), R('HOS', 1, 14), R('2KI', 15, 17), R('MIC', 1, 7), R('ISA', 1, 39),
          R('2KI', 18, 23), R('NAM', 1, 3), R('ZEP', 1, 3), R('HAB', 1, 3), R('2KI', 24, 25), R('2CH', 10, 36), R('JER', 1, 52), R('LAM', 1, 5), R('OBA', 1, 1),
          R('EZK', 1, 48), R('DAN', 1, 14), R('TOB', 1, 14), R('JDT', 1, 16), R('BAR', 1, 6), R('ISA', 40, 66),
          R('EZR', 1, 6), R('HAG', 1, 2), R('ZEC', 1, 14), R('EST', 1, 10), R('EZR', 7, 10), R('NEH', 1, 13), R('MAL', 1, 4), R('JOL', 1, 3),
          R('1MA', 1, 16), R('2MA', 1, 15), R('SIR', 1, 51), R('WIS', 1, 19),
          R('MRK', 1, 16), R('MAT', 1, 28), R('LUK', 1, 24), R('JHN', 1, 21),
          R('ACT', 1, 14), R('JAS', 1, 5), R('GAL', 1, 6), R('ACT', 15, 18), R('1TH', 1, 5), R('2TH', 1, 3), R('ACT', 19, 20), R('1CO', 1, 16), R('2CO', 1, 13), R('ROM', 1, 16),
          R('ACT', 21, 28), R('PHP', 1, 4), R('COL', 1, 4), R('PHM', 1, 1), R('EPH', 1, 6), R('1TI', 1, 6), R('TIT', 1, 3), R('2TI', 1, 4),
          R('1PE', 1, 5), R('2PE', 1, 3), R('HEB', 1, 13), R('JUD', 1, 1), R('1JN', 1, 5), R('2JN', 1, 1), R('3JN', 1, 1), R('REV', 1, 22),
        ] },
        { name: 'Psalms & Proverbs', ranges: [R('PSA', 1, 150), R('PRO', 1, 31)] },
      ],
    },
    parallel: {
      name: 'Old and New side by side',
      blurb: 'Each day pairs an Old Testament reading with a New Testament reading and a psalm or proverb.',
      tracks: [
        { name: 'Old Testament', ranges: 'OT_NO_PSPR' },
        { name: 'Psalms & Proverbs', ranges: [R('PSA', 1, 150), R('PRO', 1, 31)] },
        { name: 'New Testament', ranges: 'NT' },
      ],
    },
  };
  TL.LENGTHS = [
    { days: 365, name: '1 year' }, { days: 182, name: '6 months' }, { days: 91, name: '3 months' }, { days: 30, name: '1 month' },
  ];

  // Expand a track definition into the ordered list of global slots
  TL.trackSlots = function (bible, ranges) {
    const out = [];
    const pushBook = (bk, c1, c2) => {
      for (let c = c1; c <= c2; c++) { const [a, b] = bible.chapterSlots(bk.index, c); for (let s = a; s <= b; s++) out.push(s); }
    };
    if (ranges === 'ALL') bible.books.forEach(bk => pushBook(bk, 1, bk.chapters));
    else if (ranges === 'NT') bible.books.filter(b => b.t === 'NT').forEach(bk => pushBook(bk, 1, bk.chapters));
    else if (ranges === 'OT_NO_PSPR') bible.books.filter(b => b.t === 'OT' && b.id !== 'PSA' && b.id !== 'PRO').forEach(bk => pushBook(bk, 1, bk.chapters));
    else ranges.forEach(([id, c1, c2]) => pushBook(bible.byId[id], c1, c2));
    return out;
  };

  /* Partition a track (array of global slots) into `days` contiguous portions of similar length.
     Portions end on chapter boundaries where possible; long chapters (and short tracks) are split
     at paragraph or stanza breaks. Returns [[startIdx, endIdx], ...] indices into `track`. */
  TL.partition = function (bible, track, days) {
    const n = track.length;
    if (!n) return Array.from({ length: days }, () => null);
    const w = i => bible.words[track[i]];
    const cum = new Float64Array(n + 1);
    for (let i = 0; i < n; i++) cum[i + 1] = cum[i] + w(i);
    const total = cum[n];
    const T = total / days;
    const strengthAt = i => (i === 0 ? 3 : (track[i] !== track[i - 1] + 1 ? 3 : +bible.strength[track[i]]));
    // 1. chapter units
    let units = []; // [start, end] inclusive indices in track
    let i = 0;
    while (i < n) {
      let j = i;
      while (j + 1 < n && strengthAt(j + 1) < 3) j++;
      units.push([i, j]);
      i = j + 1;
    }
    const uw = u => cum[u[1] + 1] - cum[u[0]];
    // split one unit into k parts at the best available breaks
    const splitUnit = (u, k) => {
      const [a, b] = u;
      if (b <= a) return [u];
      const parts = [];
      let start = a;
      const W = uw(u);
      for (let p = 1; p < k; p++) {
        const goal = cum[a] + (W * p) / k;
        let best = -1, bestScore = Infinity;
        for (let x = start + 1; x <= b; x++) {
          const before = cum[x] - goal;
          const dist = Math.abs(before) / (W / k);
          if (dist > 0.6) { if (before > 0) break; else continue; }
          const st = strengthAt(x);
          const score = dist - (st >= 2 ? 0.35 : st === 1 ? 0.12 : 0);
          if (score < bestScore) { bestScore = score; best = x; }
        }
        if (best < 0 || best <= start) continue;
        parts.push([start, best - 1]);
        start = best;
      }
      parts.push([start, b]);
      return parts;
    };
    // 2. split chapters that are much longer than a day's reading
    units = units.flatMap(u => { const W = uw(u); return W > 1.35 * T ? splitUnit(u, Math.max(2, Math.round(W / T))) : [u]; });
    // 3. ensure enough units for the number of days
    let guard = 0;
    while (units.length < days * 1.15 && guard++ < 5000) {
      let bi = -1, bw = -1;
      units.forEach((u, k) => { const W = uw(u); if (u[1] > u[0] && W > bw) { bw = W; bi = k; } });
      if (bi < 0) break;
      const sp = splitUnit(units[bi], 2);
      if (sp.length < 2) break;
      units.splice(bi, 1, ...sp);
    }
    const U = units.length;
    if (U < days) {
      // degenerate: fewer units than days — give each unit its own day and leave the rest empty
      const res = units.map(u => [u[0], u[1]]);
      while (res.length < days) res.push(null);
      return res;
    }
    // 4. DP: minimise squared relative deviation from the daily target
    const unitEndsBook = units.map(u => { const s = track[u[1]]; const bk = bible.books[bible.slotBook[s]]; return s === bk.lastSlot; });
    const unitEndsChapter = units.map((u, k) => k === U - 1 || strengthAt(units[k + 1][0]) >= 3);
    const maxSpan = Math.max(4, Math.ceil((3 * U) / days) + 4);
    const INF = 1e18;
    const dp = new Float64Array((days + 1) * (U + 1)).fill(INF);
    const arg = new Int32Array((days + 1) * (U + 1)).fill(-1);
    const at = (d, u) => d * (U + 1) + u;
    dp[at(0, 0)] = 0;
    const ucum = new Float64Array(U + 1);
    for (let k = 0; k < U; k++) ucum[k + 1] = ucum[k] + uw(units[k]);
    for (let d = 1; d <= days; d++) {
      const uMin = d, uMax = U - (days - d);
      for (let u = uMin; u <= uMax; u++) {
        let best = INF, bArg = -1;
        const endPenalty = (unitEndsChapter[u - 1] ? 0 : 0.06) - (unitEndsBook[u - 1] ? 0.03 : 0);
        for (let p = u - 1; p >= d - 1 && u - p <= maxSpan; p--) {
          const prev = dp[at(d - 1, p)];
          if (prev >= INF) continue;
          const W = ucum[u] - ucum[p];
          const dev = (W - T) / T;
          const c = prev + dev * dev + endPenalty;
          if (c < best) { best = c; bArg = p; }
          if (W > 3.5 * T && u - p > 1) break;
        }
        dp[at(d, u)] = best; arg[at(d, u)] = bArg;
      }
    }
    if (dp[at(days, U)] >= INF) {
      // fallback greedy (should not happen)
      const res = []; let k = 0;
      for (let d = 0; d < days; d++) { const goal = ((d + 1) * total) / days; let e = k; while (e < U - 1 && ucum[e + 1] < goal) e++; res.push([units[k][0], units[e][1]]); k = e + 1; if (k >= U) break; }
      while (res.length < days) res.push(null);
      return res;
    }
    const groups = [];
    let u = U;
    for (let d = days; d >= 1; d--) { const p = arg[at(d, u)]; groups.push([units[p][0], units[u - 1][1]]); u = p; }
    return groups.reverse();
  };

  // Build a full plan: days[d] = [[trackIndex, startSlotIdxInTrack, endIdx], ...]
  TL.buildPlan = function (bible, orderKey, days) {
    const order = TL.ORDERS[orderKey];
    const tracks = order.tracks.map(t => TL.trackSlots(bible, t.ranges));
    const parts = tracks.map(tr => TL.partition(bible, tr, days));
    const plan = [];
    for (let d = 0; d < days; d++) {
      const segs = [];
      parts.forEach((p, ti) => { if (p[d]) segs.push([ti, p[d][0], p[d][1]]); });
      plan.push(segs);
    }
    return { order: orderKey, days, tracks, readings: plan };
  };

  // Convert a track index range into contiguous runs of global slots: [[a,b],...]
  TL.segRuns = function (track, i, j) {
    const runs = [];
    let a = track[i], prev = track[i];
    for (let k = i + 1; k <= j; k++) {
      const s = track[k];
      if (s !== prev + 1) { runs.push([a, prev]); a = s; }
      prev = s;
    }
    runs.push([a, prev]);
    return runs;
  };

  // Re-spread the unread portions of a plan from day `fromDay` across `newDays` days.
  TL.respread = function (bible, plan, doneSet, fromDay, newDays) {
    const remaining = plan.tracks.map(() => []);
    for (let d = fromDay; d < plan.readings.length; d++) {
      if (doneSet.has(d)) continue;
      plan.readings[d].forEach(([ti, i, j]) => { for (let k = i; k <= j; k++) remaining[ti].push(plan.tracks[ti][k]); });
    }
    // new virtual tracks made of the remaining slots
    const parts = remaining.map(tr => TL.partition(bible, tr, newDays));
    const out = [];
    for (let d = 0; d < newDays; d++) {
      const segs = [];
      parts.forEach((p, ti) => { if (p[d]) segs.push([ti, p[d][0], p[d][1]]); });
      out.push(segs);
    }
    return { tracks: remaining, readings: out };
  };

  /* ---------------- Liturgical calendar ---------------- */
  // Gregorian computus (Anonymous / Meeus–Jones–Butcher)
  TL.easter = function (Y) {
    const a = Y % 19, b = Math.floor(Y / 100), c = Y % 100, d = Math.floor(b / 4), e = b % 4;
    const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
    const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
    const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
    return new Date(Y, month - 1, day);
  };
  const DAY = 86400000;
  const ymd = d => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const dayDiff = (a, b) => Math.round((ymd(b) - ymd(a)) / DAY);
  TL.dayDiff = dayDiff; TL.addDays = addDays; TL.ymd = ymd;
  const ORD = ['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth', 'Ninth', 'Tenth', 'Eleventh', 'Twelfth', 'Thirteenth', 'Fourteenth', 'Fifteenth', 'Sixteenth', 'Seventeenth', 'Eighteenth', 'Nineteenth', 'Twentieth', 'Twenty-first', 'Twenty-second', 'Twenty-third', 'Twenty-fourth', 'Twenty-fifth', 'Twenty-sixth', 'Twenty-seventh', 'Twenty-eighth', 'Twenty-ninth', 'Thirtieth', 'Thirty-first', 'Thirty-second', 'Thirty-third', 'Thirty-fourth'];
  const adventStart = Y => { const xmas = new Date(Y, 11, 25); const dow = xmas.getDay(); return addDays(xmas, -(dow === 0 ? 7 : dow) - 21); };
  // US practice: Epiphany on the Sunday between Jan 2 and Jan 8; Baptism of the Lord the following Sunday,
  // or the Monday after when Epiphany falls on Jan 7 or 8.
  const baptism = Y => {
    let ep = new Date(Y, 0, 2); while (ep.getDay() !== 0) ep = addDays(ep, 1);
    return ep.getDate() >= 7 ? addDays(ep, 1) : addDays(ep, 7);
  };
  TL.liturgical = function (date) {
    const d = ymd(date), Y = d.getFullYear();
    const E = TL.easter(Y), ash = addDays(E, -46), pent = addDays(E, 49);
    const adv = adventStart(Y), bapt = baptism(Y), xmas = new Date(Y, 11, 25);
    const sunday = d.getDay() === 0;
    const r = (season, color, name) => ({ season, color, name });
    if (d >= adv && d < xmas) {
      const wk = Math.floor(dayDiff(adv, d) / 7) + 1;
      if (sunday && wk === 3) return r('advent', 'rose', 'Third Sunday of Advent (Gaudete)');
      return r('advent', 'violet', sunday ? `${ORD[wk - 1]} Sunday of Advent` : `Advent, week ${wk}`);
    }
    if (d >= xmas) return r('christmas', 'gold', dayDiff(xmas, d) === 0 ? 'The Nativity of the Lord' : 'Christmas season');
    if (d <= bapt) {
      if (dayDiff(d, bapt) === 0) return r('christmas', 'gold', 'The Baptism of the Lord');
      if (d.getMonth() === 0 && d.getDate() === 1) return r('christmas', 'gold', 'Mary, the Holy Mother of God');
      return r('christmas', 'gold', 'Christmas season');
    }
    if (d < ash) {
      const wk = Math.floor(dayDiff(bapt, d) / 7) + 1;
      return r('ordinary', 'green', sunday ? `${ORD[wk]} Sunday in Ordinary Time` : 'Ordinary Time');
    }
    if (d < E) {
      const toEaster = dayDiff(d, E);
      if (toEaster === 46) return r('lent', 'violet', 'Ash Wednesday');
      if (toEaster === 7) return r('lent', 'red', 'Palm Sunday of the Passion of the Lord');
      if (toEaster === 3) return r('triduum', 'gold', 'Holy Thursday');
      if (toEaster === 2) return r('triduum', 'red', 'Good Friday');
      if (toEaster === 1) return r('triduum', 'violet', 'Holy Saturday');
      const firstSun = addDays(ash, 4);
      const wk = Math.floor(dayDiff(firstSun, d) / 7) + 1;
      if (sunday && wk === 4) return r('lent', 'rose', 'Fourth Sunday of Lent (Laetare)');
      if (toEaster < 7) return r('lent', 'violet', 'Holy Week');
      return r('lent', 'violet', sunday ? `${ORD[wk - 1]} Sunday of Lent` : `Lent, week ${Math.max(1, wk)}`);
    }
    if (d <= pent) {
      if (dayDiff(E, d) === 0) return r('easter', 'gold', 'Easter Sunday of the Resurrection');
      if (dayDiff(d, pent) === 0) return r('easter', 'red', 'Pentecost Sunday');
      if (dayDiff(E, d) < 8) return r('easter', 'gold', 'Octave of Easter');
      const wk = Math.floor(dayDiff(E, d) / 7) + 1;
      return r('easter', 'gold', sunday ? `${ORD[wk - 1]} Sunday of Easter` : 'Easter season');
    }
    // Ordinary Time after Pentecost: count back from Christ the King (34th Sunday = Sunday before Advent)
    const ck = addDays(adv, -7);
    if (dayDiff(d, ck) === 0) return r('ordinary', 'gold', 'Our Lord Jesus Christ, King of the Universe');
    if (d.getMonth() === 10 && d.getDate() === 1) return r('ordinary', 'gold', 'All Saints');
    const wkBack = Math.floor(dayDiff(d, ck) / 7);
    const wk = 34 - wkBack - (sunday ? 0 : 1);
    if (dayDiff(pent, d) === 7 && sunday) return r('ordinary', 'gold', 'The Most Holy Trinity');
    return r('ordinary', 'green', sunday ? `${ORD[Math.max(1, wk) - 1]} Sunday in Ordinary Time` : 'Ordinary Time');
  };

  /* ---------------- Text helpers ---------------- */
  TL.plain = function (markup) {
    return markup.replace(/<f>\d+<\/f>/g, '').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
  };

  /* ---------------- Gamification ---------------- */
  TL.LEVELS = [
    [0, 'Seeker'], [120, 'Listener'], [300, 'Pilgrim'], [600, 'Lector'], [1000, 'Disciple'], [1500, 'Scribe'],
    [2200, 'Psalmist'], [3000, 'Steward'], [4000, 'Sage'], [5200, 'Witness'], [6600, 'Herald'], [8200, 'Elder'],
  ];
  TL.levelFor = function (xp) {
    let i = 0; while (i + 1 < TL.LEVELS.length && xp >= TL.LEVELS[i + 1][0]) i++;
    const next = TL.LEVELS[i + 1];
    return { n: i + 1, name: TL.LEVELS[i][1], floor: TL.LEVELS[i][0], next: next ? next[0] : null, nextName: next ? next[1] : null };
  };
  // Streak over a set of ISO dates with reading; one missed day is forgiven per 7-day run (max 2 banked).
  TL.streak = function (dates, today) {
    const set = new Set(dates);
    const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const sorted = [...set].sort();
    if (!sorted.length) return { current: 0, best: 0, freezes: 0, readToday: false };
    // walk forward computing runs with freezes
    let best = 0, cur = 0, freezes = 0, run7 = 0;
    const start = new Date(sorted[0] + 'T00:00:00');
    const end = ymd(today);
    for (let d = start; d <= end; d = addDays(d, 1)) {
      const k = iso(d);
      if (set.has(k)) { cur++; run7++; if (run7 % 7 === 0 && freezes < 2) freezes++; }
      else if (dayDiff(d, end) === 0) { /* today not read yet: streak still alive */ }
      else if (freezes > 0) { freezes--; }
      else { cur = 0; run7 = 0; }
      best = Math.max(best, cur);
    }
    return { current: cur, best, freezes, readToday: set.has(iso(end)) };
  };

  /* ---------------- Quiz generation ---------------- */
  const STOP = new Set('a about above after again against all also am an and any are as at be because been before being below between both but by can could did do does doing down during each even few for from further had has have having he her here hers herself him himself his how i if in into is it its itself just let like made make many may me more most my myself no nor not now of off on once only or other our ours out over own said same say says shall she should so some such than that the their theirs them themselves then there these they this those through to too under until up upon very was we were what when where which while who whom why will with would yes yet you your yours yourself yourselves one two three also unto thee thou thy thine ye hath doth came come went go going gave give take took us every whose whom among'.split(' '));
  // seeded random for reproducible quizzes per day
  TL.rng = function (seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 1e9) / 1e9; }; };
  TL.shuffle = function (arr, rnd) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  // verses: [{slot, text}] plain text. Returns fill-in-the-blank question or null.
  TL.blankQuestion = function (verses, rnd, ref) {
    const words = [];
    verses.forEach(v => (v.text.match(/[A-Za-z][a-z’']{4,}/g) || []).forEach(t => words.push(t)));
    const pool = [...new Set(words.filter(t => !STOP.has(t.toLowerCase())))];
    const cands = verses.filter(v => v.text.length > 60 && v.text.length < 230);
    for (let tries = 0; tries < 30 && cands.length; tries++) {
      const v = cands[Math.floor(rnd() * cands.length)];
      const ws = (v.text.match(/[A-Za-z][a-z’']{4,}/g) || []).filter(t => !STOP.has(t.toLowerCase()) && !/’s$/.test(t));
      if (!ws.length) continue;
      const target = ws.sort((x, y) => y.length - x.length)[Math.floor(rnd() * Math.min(3, ws.length))];
      const isCap = /^[A-Z]/.test(target);
      const distract = TL.shuffle(pool.filter(t => t !== target && /^[A-Z]/.test(t) === isCap && Math.abs(t.length - target.length) <= 4 && t.toLowerCase() !== target.toLowerCase()), rnd).slice(0, 3);
      if (distract.length < 3) continue;
      const re = new RegExp(`\\b${target}\\b`);
      const prompt = v.text.replace(re, '_____');
      if (prompt === v.text) continue;
      return { kind: 'blank', q: 'Fill in the missing word.', quote: prompt, ref: ref(v.slot), answer: target, options: TL.shuffle([target, ...distract], rnd) };
    }
    return null;
  };
  // "Who said this?" from "X said, “...”" patterns
  TL.speakerQuestion = function (verses, speakerNames, rnd, ref) {
    const found = [];
    const re = /\b((?:[A-Z][a-z]+)(?: [A-Z][a-z]+)?) (?:said|answered|replied|cried)(?: to [^,“]{1,40})?, “([^”]{25,140})/g;
    verses.forEach(v => { let m; re.lastIndex = 0; while ((m = re.exec(v.text))) { const who = m[1].replace(/^(Then|And|But|So|Now) /, ''); if (speakerNames.has(who)) found.push({ who, quote: m[2].replace(/[,;:]$/, ''), slot: v.slot }); } });
    if (!found.length) return null;
    const pick = found[Math.floor(rnd() * found.length)];
    const local = [...new Set(found.map(f => f.who))].filter(n => n !== pick.who);
    const global = TL.shuffle([...speakerNames].filter(n => n !== pick.who && !local.includes(n)), rnd);
    const opts = [...local, ...global].slice(0, 3);
    if (opts.length < 3) return null;
    return { kind: 'speaker', q: 'Who said this?', quote: `“${pick.quote}…”`, ref: ref(pick.slot), answer: pick.who, options: TL.shuffle([pick.who, ...opts], rnd) };
  };

  /* ---------------- .docx import (Ignatius Bible) ---------------- */
  // Minimal ZIP reader (central directory) — inflation supplied by caller (DecompressionStream or fflate).
  TL.zipEntries = function (u8) {
    const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
    let eocd = -1;
    for (let i = u8.length - 22; i >= Math.max(0, u8.length - 70000); i--) { if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; } }
    if (eocd < 0) throw new Error('This file isn’t an EPUB or a .docx Word document. If it’s an older .doc file, open it in Word or Pages and export it as .docx, then import that.');
    const count = dv.getUint16(eocd + 10, true);
    let p = dv.getUint32(eocd + 16, true);
    const entries = {};
    const dec = new TextDecoder();
    for (let k = 0; k < count; k++) {
      if (dv.getUint32(p, true) !== 0x02014b50) break;
      const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true);
      const nlen = dv.getUint16(p + 28, true), xlen = dv.getUint16(p + 30, true), clen = dv.getUint16(p + 32, true);
      const loff = dv.getUint32(p + 42, true);
      const name = dec.decode(u8.subarray(p + 46, p + 46 + nlen));
      const lnlen = dv.getUint16(loff + 26, true), lxlen = dv.getUint16(loff + 28, true);
      const start = loff + 30 + lnlen + lxlen;
      entries[name] = { method, data: u8.subarray(start, start + csize) };
      p += 46 + nlen + xlen + clen;
    }
    return entries;
  };

  // Extract paragraphs from word/document.xml: [{style, runs:[{t, sup, bold, size}], text}]
  TL.docxParagraphs = function (xml, styleNames) {
    const paras = [];
    const pRe = /<w:p[ >][\s\S]*?<\/w:p>|<w:p\/>/g;
    let m;
    while ((m = pRe.exec(xml))) {
      const p = m[0];
      const st = (p.match(/<w:pStyle w:val="([^"]+)"/) || [])[1] || '';
      const pPr = (p.match(/<w:pPr>[\s\S]*?<\/w:pPr>/) || [''])[0];
      const pSize = (pPr.match(/<w:sz w:val="(\d+)"/) || [])[1];
      const indent = +((pPr.match(/<w:ind [^>]*w:(?:left|start)="(-?\d+)"/) || [])[1] || 0);
      const dropCap = /w:dropCap="(drop|margin)"/.test(pPr);
      const runs = [];
      const rRe = /<w:r[ >][\s\S]*?<\/w:r>/g;
      let r;
      while ((r = rRe.exec(p))) {
        const run = r[0];
        const sup = /<w:vertAlign w:val="superscript"\/>/.test(run) || /<w:position w:val="\d+"/.test(run);
        const bold = /<w:b\/>|<w:b w:val="(1|true|on)"\/>/.test(run);
        const italic = /<w:i\/>|<w:i w:val="(1|true|on)"\/>/.test(run);
        const size = (run.match(/<w:sz w:val="(\d+)"/) || [])[1];
        const rStyle = (run.match(/<w:rStyle w:val="([^"]+)"/) || [])[1] || '';
        let t = '';
        const tRe = /<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>|<w:tab\/>|<w:br\/>|<w:noBreakHyphen\/>/g;
        let x;
        while ((x = tRe.exec(run))) {
          if (x[1] != null) t += x[1]; else if (x[0] === '<w:noBreakHyphen/>') t += '-'; else t += ' ';
        }
        if (!t) continue;
        t = t.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&amp;/g, '&');
        const rs = (styleNames && styleNames[rStyle]) || rStyle;
        runs.push({ t, sup: sup || /super|verse/i.test(rs), bold, italic: italic || /emphasis|italic/i.test(rs), size: size ? +size : null, rstyle: rs });
      }
      const styleName = (styleNames && styleNames[st]) || st;
      paras.push({ style: styleName, size: pSize ? +pSize : null, indent, dropCap, runs, text: runs.map(x => x.t).join('') });
    }
    return paras;
  };
  TL.docxStyleNames = function (stylesXml) {
    const map = {};
    if (!stylesXml) return map;
    const re = /<w:style [^>]*w:styleId="([^"]+)"[^>]*>[\s\S]*?<w:name w:val="([^"]+)"/g;
    let m; while ((m = re.exec(stylesXml))) map[m[1]] = m[2];
    return map;
  };

  // EPUB stylesheets: what a class does to its text (superscript, bold, italic, indented, large, hidden)
  TL.cssFlags = function (decl) {
    const d = String(decl).toLowerCase(), f = {};
    const fs = d.match(/font-size\s*:\s*([\d.]+)\s*(em|rem|%|px|pt)/);
    if (fs) { const v = parseFloat(fs[1]); const em = fs[2] === '%' ? v / 100 : fs[2] === 'px' ? v / 16 : fs[2] === 'pt' ? v / 12 : v; if (em >= 1.8) f.big = true; else if (em <= 0.85) f.small = true; }
    else if (/font-size\s*:\s*(xx?-large|larger)/.test(d)) f.big = true; else if (/font-size\s*:\s*(x?x-small|small|smaller)/.test(d)) f.small = true;
    if (/vertical-align\s*:\s*super/.test(d) || (/vertical-align\s*:\s*(top|text-top)/.test(d) && f.small) || (/position\s*:\s*relative/.test(d) && /(^|[;\s])top\s*:\s*-/.test(d) && f.small)) f.sup = true;
    if (/font-weight\s*:\s*(bold|bolder|[6-9]00)/.test(d)) f.bold = true;
    if (/font-style\s*:\s*(italic|oblique)/.test(d)) f.italic = true;
    if (/display\s*:\s*none/.test(d) || /visibility\s*:\s*hidden/.test(d)) f.hidden = true;
    // left margin in em (margin and padding together); a negative text-indent is a hanging indent, as in poetry
    const toEm = (v, u) => u === 'px' ? v / 16 : u === 'pt' ? v / 12 : u === '%' ? v / 25 : v;
    let ml = null;
    d.replace(/(?:margin|padding)-left\s*:\s*(-?[\d.]+)\s*(em|rem|px|pt|%)/g, (_, v, u) => { ml = (ml || 0) + toEm(parseFloat(v), u); return ''; });
    const sh = d.match(/(?:^|[;\s])margin\s*:\s*([^;]+)/);
    if (sh) { const parts = sh[1].trim().split(/\s+/); const left = parts.length === 4 ? parts[3] : parts.length >= 2 ? parts[1] : parts[0]; const m = /^(-?[\d.]+)(em|rem|px|pt|%)?$/.exec(left || ''); if (m) ml = (ml || 0) + toEm(parseFloat(m[1]), m[2] || 'px'); }
    if (ml != null) f.ml = ml;
    if (/text-indent\s*:\s*-\s*[\d.]+/.test(d)) f.hang = true;
    if (/float\s*:\s*left/.test(d) && f.big) f.dropcap = true;
    return f;
  };
  TL.cssClassFlags = function (css) {
    const map = {};
    String(css).replace(/\/\*[\s\S]*?\*\//g, '').replace(/@media[^{]*\{([\s\S]*?\})\s*\}/g, '$1').replace(/([^{}]+)\{([^}]*)\}/g, (_, sel, decl) => {
      const f = TL.cssFlags(decl);
      if (!Object.keys(f).length) return '';
      sel.split(',').forEach(s => {
        const last = s.trim().split(/[\s>+~]+/).pop() || '';
        if (/:/.test(last)) return; // ::first-letter and the like
        (last.match(/\.[\w-]+/g) || []).forEach(k => { k = k.slice(1); map[k] = Object.assign(map[k] || {}, f); });
      });
      return '';
    });
    return map;
  };

  // Book-name recognition for headings in an imported Bible ("GENESIS", "The First Letter of Paul to the
  // Corinthians", "The Holy Gospel according to Saint John", "The Book of the Prophet Isaiah", …)
  const ORDN = { first: '1', second: '2', third: '3', fourth: '4', '1st': '1', '2nd': '2', '3rd': '3', '4th': '4', 1: '1', 2: '2', 3: '3', 4: '4', i: '1', ii: '2', iii: '3', iv: '4' };
  TL.bookFromHeading = function (bible, text) {
    let s = text.toLowerCase().replace(/[’']/g, "'").replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ').trim();
    if (!s || s.length > 90) return null;
    const direct = bible.alias[s.replace(/[\s']+/g, '')];
    if (direct) return direct;
    const called = s.match(/\bcalled (?:the )?(.+)$/); if (called) s = called[1];
    let ord = '';
    const om = s.match(/^(?:the )?(first|second|third|fourth|1st|2nd|3rd|4th|[1-4]|iv|iii|ii|i) /);
    if (om) { ord = ORDN[om[1]]; s = s.slice(om[0].length); }
    s = s.replace(/^(?:the )?lamentations(?: of jeremiah)?$/, 'lamentations').replace(/^(?:the )?wisdom of solomon$/, 'wisdom')
      .replace(/^(?:the )?(?:wisdom of )?(?:jesus )?(?:the )?son of sirach$|^(?:the )?wisdom of (?:jesus )?ben sira$/, 'sirach');
    s = s.replace(/^(?:the )?(?:holy )?gospel (?:of (?:our lord )?jesus christ )?(?:according to|of) (?:saint |st )?/, '')
      .replace(/^(?:the )?(?:book|letter|epistle|prophecy) of (?:the )?(?:prophet )?(?:saint |st )?(?:paul (?:the apostle )?)?(?:to (?:the )?)?/, '')
      .replace(/^(?:the )?(?:letter|epistle) (?:of (?:saint |st )?paul (?:the apostle )?)?to (?:the )?/, '')
      .replace(/^(?:the )?(?:book|letter|epistle) (?:of )?/, '').replace(/^(?:the )?(?:saint |st )/, '').replace(/^the /, '');
    s = s.replace(/^acts of the apostles$/, 'acts').replace(/^revelation (?:to|of) (?:saint |st )?john(?: the apostle)?$/, 'revelation')
      .replace(/^song of solomon$/, 'song').replace(/^(?:song|canticle) of (?:songs|canticles)$/, 'song').replace(/^(?:psalter|psalms?)$/, 'psalms')
      .replace(/^(?:wisdom of )?(?:jesus )?(?:the )?son of sirach$|^wisdom of ben sira$/, 'sirach').replace(/^wisdom of solomon$/, 'wisdom')
      .replace(/^lamentations of jeremiah$/, 'lamentations').replace(/^qoheleth$/, 'ecclesiastes').replace(/^kings$/, 'kings');
    if (ord === '3' && s === 'kings') { ord = '1'; } else if (ord === '4' && s === 'kings') { ord = '2'; }
    else if (/^kingdoms$/.test(s) && (ord === '1' || ord === '2')) s = 'samuel';
    if (s === 'paralipomenon') s = 'chronicles';
    return bible.alias[(ord + s).replace(/[\s']+/g, '')] || null;
  };

  /* Parse an imported Bible (array of paragraphs) into {BOOK: {chapter: {verse: text}}}.
     Walks the paragraphs in order: book headings switch books (a table of contents at the front is
     tolerated), chapter markers come from headings, "Chapter N", drop caps or standalone numbers that fit
     the expected sequence, and verse numbers (superscript preferred) split the running text. Page
     numbers, running heads, footnote markers and notes sections are skipped. Verse text may start with
     "¶" (new paragraph), then "\u0002" (set as poetry), then a heading between \u0001 marks (a psalm
     superscription); "\n" marks a line break inside a verse of poetry. */
  const ROMAN = s => { const v = { i: 1, v: 5, x: 10, l: 50, c: 100 }; let n = 0; for (let i = 0; i < s.length; i++) { const a = v[s[i]], b = v[s[i + 1]] || 0; n += a < b ? -a : a; } return n; };
  TL.ignPlain = t => String(t || '').replace(/^¶/, '').replace(/\u0002/g, '').replace(/\u0001[^\u0001]*\u0001/g, '').replace(/\s*\n\s*/g, ' ').trim();
  TL.parseImportedBible = function (bible, paras) {
    const data = {}, report = { books: {}, warnings: [] };
    let bk = null, ch = 0, nextV = 1, C = null, curV = 0;
    let lastBookIdx = -1, skipping = false, pending = '', newPara = false, poetry = false; // lastBookIdx: last book that received verses
    let carry = '', headPending = ''; // a title seen after a chapter's last verse, for the next chapter
    const isHeadingStyle = st => /heading|title|subtitle|toc/i.test(st || '');
    const isPoetryStyle = st => /poe|line|quote|psalm|stanza/i.test(st || '');
    const versesInBook = () => (bk && data[bk.id] ? Object.values(data[bk.id]).reduce((n, x) => n + Object.keys(x.t).length, 0) : 0);
    const chapterFull = () => !C || Object.keys(C.t).length >= Math.max(1, Math.floor(bk.vc[ch - 1] * 0.6));
    const setChapter = c => {
      ch = c; nextV = 1; curV = 0; pending = ''; headPending = carry; carry = '';
      data[bk.id] = data[bk.id] || {};
      C = data[bk.id][ch] = data[bk.id][ch] || { t: {}, p: {}, h: {}, q: {} };
    };
    const setBook = b => { bk = b; ch = 0; C = null; curV = 0; nextV = 1; pending = ''; skipping = false; if (b.chapters === 1) setChapter(1); };
    // mode: 'raw' joins text exactly as it ran in the paragraph; 'sp' and 'br' join a new paragraph's text
    const add = (v, text, mode = 'raw') => {
      if (!text) return;
      const prev = C.t[v] || '';
      if (!prev) { C.t[v] = text.replace(/^\s+/, ''); return; }
      if (prev.length > 4000) { if (!C.long) { C.long = 1; report.warnings.push(`${bk.name} ${ch}:${v} ran long; the layout may not have been recognized`); } return; } // no verse is this long
      C.t[v] = mode === 'raw' ? prev + text : (/\s$/.test(prev.slice(-1)) ? prev.trimEnd() : prev) + (mode === 'br' ? '\n' : ' ') + text.replace(/^\s+/, '');
    };
    const startVerse = n => {
      if (bk.index > lastBookIdx) lastBookIdx = bk.index;
      if (!C.t[n]) { C.t[n] = ''; if (newPara) C.p[n] = 1; if (poetry) C.q[n] = 1; }
      if (pending) { if (n === 1 && bk.id === 'PSA') C.h[1] = pending.trim(); pending = ''; }
      if (headPending) { if (n <= 2 && bk.id === 'PSA' && !C.h[1]) C.h[1] = headPending.trim(); headPending = ''; }
      curV = n; nextV = n + 1; newPara = false;
    };
    // first words of the next paragraph that holds text (skipping page numbers and running heads), for a
    // verse number printed at the very end of a line
    const peekText = pi => {
      for (let j = pi + 1; j < Math.min(paras.length, pi + 6); j++) {
        const t = paras[j].text.trim();
        if (!t || /^\d{1,4}$/.test(t) || refRe.test(t) && !(t.match(refRe) || [])[4]) continue;
        return t;
      }
      return '';
    };
    const plausibleChapter = (c, strong) => c >= 1 && c <= bk.chapters && c !== ch && ((c === ch + 1 && (ch === 0 || chapterFull())) || (strong && Math.abs(c - ch) <= 2));
    const refRe = /^(?:((?:[1-4]|i{1,3}|iv)?\s?[A-Za-z][A-Za-z .]{1,30}?)\s+)?(\d{1,3})[:.](\d{1,3})(?:\s*[-–]\s*\d{1,3}(?:[:.]\d{1,3})?)?(?:\s+(\S[\s\S]*))?$/;
    for (let pi = 0; pi < paras.length; pi++) {
      const p = paras[pi];
      let refRest = null;
      const text = p.text.replace(/[   ]/g, ' ').replace(/\s+/g, ' ').trim();
      if (!text) continue;
      const allBold = p.runs.length > 0 && p.runs.every(r => r.bold || !r.t.trim());
      const allItalic = p.runs.length > 0 && p.runs.every(r => r.italic || !r.t.trim());
      const capsOnly = /[A-Z]/.test(text) && !/[a-z]/.test(text);
      const headingish = isHeadingStyle(p.style) || allBold || capsOnly || (p.size && p.size >= 30);
      // 1) book heading ("Genesis", "THE GOSPEL ACCORDING TO MATTHEW"), or one that also names the chapter ("Genesis 1")
      const bcm = (isHeadingStyle(p.style) || headingish) && text.length < 60 ? text.match(/^(.+?)\s+(\d{1,3})$/) : null;
      if (bcm) {
        const b2 = TL.bookFromHeading(bible, bcm[1]);
        if (b2 && b2 !== bk && +bcm[2] === 1 && (b2.index > lastBookIdx || !bk || versesInBook() === 0)) { setBook(b2); if (b2.chapters > 1) setChapter(1); continue; }
      }
      const maybeBook = text.length < 90 ? TL.bookFromHeading(bible, text.replace(/^\d+\.\s*/, '')) : null;
      if (maybeBook && maybeBook !== bk) {
        const forward = maybeBook.index > lastBookIdx;
        const empty = !bk || versesInBook() === 0;
        if ((forward && (headingish || text.length <= 40)) || (empty && headingish) || (isHeadingStyle(p.style) && headingish)) { setBook(maybeBook); continue; }
      }
      // 2) notes sections are skipped until the next book
      if (/^(?:foot|end)?notes?$|^notes? (?:on|to) |^textual notes|^cross[- ]references$/i.test(text)) { skipping = true; continue; }
      poetry = p.indent > 0 || isPoetryStyle(p.style);
      // 3) "Genesis 1:1 In the beginning…" or "1:1 In the beginning…" lines; bare references are running heads
      const rm = text.match(refRe);
      if (rm) {
        const named = rm[1] ? TL.bookFromHeading(bible, rm[1]) || bible.alias[rm[1].toLowerCase().replace(/[\s.]+/g, '')] : null;
        const rb = named || (rm[1] ? null : (!skipping && bk));
        if (rb && rm[4]) {
          if (rb !== bk) setBook(rb);
          const c = +rm[2], v = +rm[3];
          if (c >= 1 && c <= bk.chapters) {
            if (c !== ch) setChapter(c);
            newPara = true; startVerse(v); refRest = rm[4];
          }
        }
        if (rb && !rm[4]) continue;
      }
      if (skipping || !bk) continue;
      if (refRest == null) {
      // 4) chapter markers
      const cm = text.match(/^(?:chapter|chap\.?|psalm|ps\.?)\s+(\d{1,3}|[ivxlc]{1,7})\.?$/i) || text.match(/^(\d{1,4})\.?$/);
      const nameRe = new RegExp(`^${bk.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s+(\\d{1,3})$`, 'i');
      const cm2 = text.match(nameRe);
      if (cm || cm2) {
        const raw = (cm || cm2)[1];
        const c = /^\d+$/.test(raw) ? +raw : ROMAN(raw.toLowerCase());
        const strong = isHeadingStyle(p.style) || p.dropCap || (cm && /[a-z]/i.test(cm[0])) || p.runs.some(r => r.size && r.size >= 36);
        // a bare number in body text may be a page number: take it as a chapter only once the chapter is complete
        if (plausibleChapter(c, strong) && (strong || !C || Object.keys(C.t).length >= bk.vc[ch - 1] - 2)) setChapter(c);
        continue; // otherwise a page number or running head
      }
      if ((headingish || allItalic) && !/\d/.test(text) && text.length < 90 && !/[.;,:!?]["”’')]?$/.test(text)) continue; // section heading
      }
      // 5) verse text: split into number and text tokens. Word breaks runs at arbitrary points, so plain
      // runs are joined before splitting; only superscripts, drop caps and footnote markers break the text.
      const tokens = []; let buf = '';
      const flush = () => {
        if (!buf) return;
        const norm = buf.replace(/[[(](\d{1,3})[\])]\s*/g, ' $1 ').replace(/(^|\s)(\d{1,3})\.\s+(?=[A-Za-z“"‘'(])/g, '$1$2 ');
        norm.split(/(\b\d{1,3}\b)/).forEach(s => { if (/^\d{1,3}$/.test(s)) tokens.push({ num: parseInt(s, 10), sup: false, raw: s }); else if (s) tokens.push({ text: s }); });
        buf = '';
      };
      (refRest != null ? [{ t: refRest, sup: false }] : p.runs).forEach(run => {
        if (/foot|endnote|annotation|comment/i.test(run.rstyle || '')) return;
        const t = run.t.replace(/[\u00a0\u2007\u202f]/g, ' ');
        if (/^\s*\d{1,3}\s*$/.test(t) && (/chapter|drop/i.test(run.rstyle || '') || (run.size && run.size >= 36))) { flush(); tokens.push({ chap: parseInt(t, 10) }); return; }
        if (run.sup && /^\s*\d{1,3}\s*$/.test(t)) { flush(); tokens.push({ num: parseInt(t, 10), sup: true }); return; }
        if (run.sup && /^\s*[a-z*†‡§]{1,2}\s*$/i.test(t)) return; // footnote letter
        buf += t;
      });
      flush();
      if (!tokens.length) continue;
      if (!C) {
        // before any chapter marker: start chapter 1 only when the paragraph opens with verse 1 or a drop cap
        const f = tokens.find(x => x.num != null || x.chap != null || (x.text && x.text.trim()));
        if (f && (f.chap === 1 || f.num === 1)) setChapter(1); else continue;
      }
      // prose after the last verse of a book (an introduction to the next book) is not scripture
      if (refRest == null && C && ch === bk.chapters && curV >= bk.vc[ch - 1] && text.length > 200 && !tokens.some(x => x.chap != null || (x.num != null && (x.sup || x.num === curV + 1 || x.num === curV + 2))) && /[.!?]["”’']*\s*$/.test((C.t[curV] || '').slice(-16))) continue;
      // a short italic line after a chapter's last verse is the title of the next chapter (a psalm's superscription)
      if (refRest == null && C && curV > 0 && curV >= bk.vc[ch - 1] && allItalic && text.length < 240 && !tokens.some(x => x.num != null || x.chap != null)) { carry = text; continue; }
      if (refRest == null) newPara = true;
      poetry = p.indent > 0 || isPoetryStyle(p.style);
      let ti = 0;
      const t0 = tokens[0];
      if (t0 && t0.num != null && !t0.sup && ch > 0 && t0.num === ch + 1 && t0.num !== nextV && nextV > 3 && plausibleChapter(t0.num, false)) { setChapter(t0.num); ti = 1; }
      let first = true;
      const put = text => {
        if (curV) add(curV, text, first ? (poetry ? 'br' : 'sp') : 'raw');
        else pending += (first && pending ? (poetry ? '\n' : ' ') : '') + text;
        if (text.trim()) first = false;
      };
      for (; ti < tokens.length; ti++) {
        const tk = tokens[ti];
        if (tk.chap != null) { if (plausibleChapter(tk.chap, true)) setChapter(tk.chap); continue; }
        if (tk.num == null) { put(tk.text); continue; }
        const n = tk.num, nt = tokens[ti + 1];
        const nextText = nt && nt.text ? nt.text : ti === tokens.length - 1 ? peekText(pi) : '';
        const looksVerse = tk.sup || /^\s*[“"‘'(\[—–-]*[A-Za-z]/.test(nextText);
        if (!looksVerse && !nextText.trim() && tokens[ti + 2] && tokens[ti + 2].num === n + 1) { if (n === nextV) nextV = n + 1; continue; } // verse number with no text (an omitted verse)
        if (looksVerse && curV === 0 && n === 2 && pending.trim()) {
          const pv = pending; pending = ''; startVerse(1); add(1, pv); startVerse(2); first = false; continue; // verse 1 printed without its number
        }
        if (looksVerse && n === nextV) { startVerse(n); first = false; continue; }
        if (looksVerse && n === 1 && nextV > 5 && (tk.sup || ti === 0) && ch < bk.chapters) { setChapter(ch + 1); startVerse(1); first = false; continue; }
        const seqNext = () => { for (let j = ti + 1; j < tokens.length; j++) if (tokens[j].num != null) return tokens[j].num === n + 1; return false; };
        if (looksVerse && curV > 0 && n > nextV && ((n <= nextV + 2 && (!tk.sup || /^\s*[“"‘'(\[—–-]*[A-Z]/.test(nextText))) || (n <= nextV + 5 && seqNext()))) { report.warnings.push(`${bk.name} ${ch}:${n} follows ${ch}:${nextV - 1}`); startVerse(n); first = false; continue; }
        if (tk.sup) continue; // stray marker
        put(tk.raw);
      }
    }
    // compose
    const out = {};
    Object.entries(data).forEach(([id, chs]) => {
      out[id] = {};
      Object.entries(chs).forEach(([c, X]) => {
        const vs = Object.keys(X.t).map(Number).sort((a, b) => a - b);
        if (!vs.length) return;
        out[id][c] = {};
        vs.forEach(v => {
          const t = (X.t[v] || '').replace(/[ \t]+/g, ' ').replace(/ *\n */g, '\n').trim();
          if (!t) return;
          out[id][c][v] = (X.p[v] ? '¶' : '') + (X.q[v] || t.includes('\n') ? '\u0002' : '') + (X.h[v] ? `\u0001${X.h[v].replace(/\s+/g, ' ').trim()}\u0001` : '') + t;
        });
        if (!Object.keys(out[id][c]).length) delete out[id][c];
      });
      if (!Object.keys(out[id]).length) delete out[id];
    });
    Object.keys(out).forEach(id => {
      const b = bible.byId[id];
      let vs = 0; Object.values(out[id]).forEach(x => { vs += Object.keys(x).length; });
      report.books[id] = { chapters: Object.keys(out[id]).length, expectedChapters: b.chapters, verses: vs, expectedVerses: b.vc.reduce((x, y) => x + y, 0) };
    });
    return { text: out, report };
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = TL;
  else root.TL = TL;
})(typeof window !== 'undefined' ? window : globalThis);
