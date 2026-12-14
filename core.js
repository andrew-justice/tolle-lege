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
      const rRe = /<w:r[ >][\s\S]*?<\/w:r>|<w:bookmarkStart [^>]*w:name="([^"]+)"[^>]*\/>/g;
      let r;
      while ((r = rRe.exec(p))) {
        if (r[1] != null) { runs.push({ t: '', anchorId: r[1] }); continue; }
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
    let s = text.toLowerCase().replace(/\([^)]*\)|\[[^\]]*\]/g, ' ').replace(/[’']/g, "'").replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ').trim();
    if (!s || s.length > 90) return null;
    const direct = bible.alias[s.replace(/[\s']+/g, '')];
    if (direct) return direct;
    const called = /\b(book|books|letter|epistle|gospel|moses)\b.*\bcalled\b/.test(s) && s.match(/\bcalled (?:the )?(.+)$/); if (called) s = called[1];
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

  // Many ebooks mark verses with ids like "bttGen_1_2", "GEN.1.2" or "Sam_1_3_4" (book number, chapter, verse).
  // Returns { book (or null), c, v } or null.
  TL.anchorRef = function (bible, id) {
    const m = /^([A-Za-z]{1,12})[._:-]?(\d{1,3})[._:-](\d{1,3})(?:[._:-](\d{1,3}))?$/.exec(String(id || ''));
    if (!m) return [];
    const L = m[1].toLowerCase();
    const find = pre => { for (let k = 0; k <= L.length - 2; k++) { const b = bible.alias[pre + L.slice(k)]; if (b) return b; } return null; };
    if (m[4] != null) { // book number, chapter, verse
      const b = +m[2] >= 1 && +m[2] <= 4 ? find(m[2]) : null;
      return b && +m[3] && +m[4] ? [{ book: b, c: +m[3], v: +m[4] }] : [];
    }
    // two numbers: chapter and verse, or (for a numbered book) book number and chapter, as in "Kings_1_4"
    const out = [];
    if (+m[2] && +m[3]) out.push({ book: find(''), c: +m[2], v: +m[3] });
    const nb = +m[2] >= 1 && +m[2] <= 4 ? find(m[2]) : null;
    if (nb && +m[3]) out.push({ book: nb, c: +m[3], v: 1, chapterOnly: true });
    return out;
  };

  /* Parse an imported Bible (array of paragraphs) into {BOOK: {chapter: {verse: text}}}.
     Walks the paragraphs in order: book headings switch books (a table of contents at the front is
     tolerated), chapter markers come from headings, "Chapter N", drop caps or standalone numbers that fit
     the expected sequence, and verse numbers (superscript preferred) split the running text. Page
     numbers, running heads, footnote markers and notes sections are skipped. Verse text may start with
     "¶" (new paragraph), then "\u0002" (set as poetry), then a heading between \u0001 marks (a psalm
     superscription); "\n" marks a line break inside a verse of poetry. A verse that is only "\u0003" was
     printed together with the one before it ("7, 8"). */
  const ROMAN = s => { const v = { i: 1, v: 5, x: 10, l: 50, c: 100 }; let n = 0; for (let i = 0; i < s.length; i++) { const a = v[s[i]], b = v[s[i + 1]] || 0; n += a < b ? -a : a; } return n; };
  TL.ignPlain = t => String(t || '').replace(/^¶/, '').replace(/\u0003/g, '').replace(/\u0002/g, '').replace(/\u0001[^\u0001]*\u0001/g, '').replace(/\s*\n\s*/g, ' ').trim();
  TL.parseImportedBible = function (bible, paras) {
    const data = {}, report = { books: {}, warnings: [] };
    let bk = null, ch = 0, nextV = 1, C = null, curV = 0;
    let lastBookIdx = -1, skipping = false, pending = '', newPara = false, poetry = false; // lastBookIdx: last book that received verses
    let carry = '', headPending = ''; // a title seen after a chapter's last verse, for the next chapter
    let bookVerses = 0, supVerses = 0, plainVerses = 0; // verses started in this book; how verse numbers are printed
    const seenBooks = new Set(); // books that have received a few verses
    let danAdd = 0, addN = 0; // Daniel 3 additions: 1 inside the Prayer and Song, 2 after them
    let estV = 0, estN = 0; // Esther: the Vulgate chapter (11–16) of an addition being read, and its last verse
    let skipV = 0; // the verse a jump in the count passed over ("14, 16"): a misprinted number may stand for it
    const pro = {}; let proOn = false; // Sirach's prologue (the translator's foreword), kept as paragraphs
    const estMap = (vc, n) => {
      if (vc === 11 && n === 1) return [10, 14];       // the closing note
      if (vc === 11 || vc === 12) return [1, 1];       // A: Mordecai's dream, before 1:1
      if (vc === 13 && n <= 7) return [3, 13];         // B: the king's first letter
      if (vc === 13) return [4, 10 + n];               // C: Mordecai's prayer, 13:8–18 → 4:18–28
      if (vc === 14) return [4, 28 + n];               // C: Esther's prayer, 14:1–19 → 4:29–47
      if (vc === 15) return [5, n <= 10 ? 1 : 2];      // D: Esther before the king
      if (vc === 16) return [8, 13];                   // E: the king's second letter
      return null;
    };
    const isHeadingStyle = st => /heading|title|subtitle|toc/i.test(st || '');
    const isPoetryStyle = st => /poe|line|quote|psalm|stanza/i.test(st || '');
    const versesInBook = () => (bk && data[bk.id] ? Object.values(data[bk.id]).reduce((n, x) => n + Object.keys(x.t).length, 0) : 0);
    const chapterFull = () => !C || Object.keys(C.t).length >= Math.max(1, Math.floor(bk.vc[ch - 1] * 0.6));
    const setChapter = c => {
      ch = c; nextV = 1; curV = 0; pending = ''; headPending = carry; carry = ''; danAdd = 0; skipV = 0; proOn = false;
      data[bk.id] = data[bk.id] || {};
      C = data[bk.id][ch] = data[bk.id][ch] || { t: {}, p: {}, h: {}, q: {} };
    };
    const setBook = b => { bk = b; ch = 0; C = null; curV = 0; nextV = 1; pending = ''; skipping = false; bookVerses = 0; proOn = false; if (b.chapters === 1) setChapter(1); };
    // mode: 'raw' joins text exactly as it ran in the paragraph; 'sp' and 'br' join a new paragraph's text
    const add = (v, text, mode = 'raw') => {
      if (!text) return;
      const prev = C.t[v] === '\u0003' ? '' : C.t[v] || '';
      if (!prev) { C.t[v] = text.replace(/^\s+/, ''); return; }
      if (prev.length > 4000) { if (!C.long) { C.long = 1; report.warnings.push(`${bk.name} ${ch}:${v} ran long; the layout may not have been recognized`); } return; } // no verse is this long
      C.t[v] = mode === 'raw' ? prev + text : (/\s$/.test(prev.slice(-1)) ? prev.trimEnd() : prev) + (mode === 'br' ? '\n' : ' ') + text.replace(/^\s+/, '');
    };
    const startVerse = (n, sup) => {
      if (!C.t[n]) { C.t[n] = ''; if (newPara) C.p[n] = 1; if (poetry) C.q[n] = 1; if (++bookVerses >= 5) { seenBooks.add(bk.id); if (bk.index > lastBookIdx) lastBookIdx = bk.index; } }
      if (sup === true) supVerses++; else if (sup === false) plainVerses++;
      if (pending) { if (n === 1 && bk.id === 'PSA') C.h[1] = pending.trim(); pending = ''; }
      if (headPending) { if (n <= 2 && bk.id === 'PSA' && !C.h[1]) C.h[1] = headPending.trim(); headPending = ''; }
      curV = n; nextV = n + 1; newPara = false; skipV = 0;
    };
    // "7, 8": verse 7's text is both verses; 8 is kept as a mark so it isn't taken for missing
    const joinTo = to => { for (let v = curV + 1; v <= to; v++) if (!C.t[v]) C.t[v] = '\u0003'; nextV = to + 1; };
    // "14, 16, 16": the first 16 stood for the 15 the count passed over, so its text moves there
    const misprint = n => {
      if (!(skipV && n === curV && skipV === n - 1 && !C.t[skipV] && (C.t[n] || '').trim())) return false;
      C.t[skipV] = C.t[n]; C.t[n] = '';
      if (C.p[n]) { C.p[skipV] = 1; delete C.p[n]; }
      if (C.q[n]) C.q[skipV] = 1;
      report.warnings.push(`${bk.name} ${ch}:${skipV} is printed as ${n}`); skipV = 0; newPara = false;
      return true;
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
        if (b2 && b2 !== bk && +bcm[2] === 1 && (b2.index > lastBookIdx || !seenBooks.has(b2.id) || !bk || bookVerses < 5)) { setBook(b2); if (b2.chapters > 1) setChapter(1); continue; }
      }
      const maybeBook = text.length < 90 ? TL.bookFromHeading(bible, text.replace(/^\d+\.\s*/, '')) : null;
      if (maybeBook && maybeBook !== bk) {
        const forward = maybeBook.index > lastBookIdx || !seenBooks.has(maybeBook.id);
        const empty = !bk || bookVerses < 5;
        if ((forward && (headingish || text.length <= 40)) || (empty && headingish) || (isHeadingStyle(p.style) && headingish)) { setBook(maybeBook); continue; }
      }
      if (maybeBook && !/[.;,!?"”’]$/.test(text)) continue; // a book's name on its own line (a contents list, a running head)
      // 2) notes sections are skipped until the next book
      if (/^(?:foot|end)?notes?$|^notes? (?:on|to) |^textual notes|^cross[- ]references$/i.test(text)) { skipping = true; continue; }
      poetry = p.indent > 0 || isPoetryStyle(p.style);
      // 3) "Genesis 1:1 In the beginning…" or "1:1 In the beginning…" lines; bare references are running heads
      const rm = text.match(refRe);
      if (rm) {
        const named = rm[1] && !skipping ? TL.bookFromHeading(bible, rm[1]) || bible.alias[rm[1].toLowerCase().replace(/[\s.]+/g, '')] : null;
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
      if (!C && bk.id === 'SIR' && /^(?:the\s+)?prologue\b/i.test(text) && text.length < 40) { proOn = true; continue; }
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
        const norm = buf.replace(/(^|\s)(\d{1,3})\.\s+(?=[A-Za-z“"‘'(])/g, '$1$2 ');
        norm.split(/(\[\d{1,3}\]|\(\d{1,3}\)|\b\d{1,3}\b)/).forEach(s => {
          if (/^\d{1,3}$/.test(s)) tokens.push({ num: parseInt(s, 10), sup: false, raw: s });
          else if (/^[[(]\d{1,3}[\])]$/.test(s)) tokens.push({ num: parseInt(s.slice(1), 10), sup: false, raw: s, br: true });
          else if (s) tokens.push({ text: s });
        });
        buf = '';
      };
      (refRest != null ? [{ t: refRest, sup: false }] : p.runs).forEach(run => {
        if (run.anchorId) {
          const cands = TL.anchorRef(bible, run.anchorId);
          const a = cands.find(x => x.book === bk) || cands.find(x => !x.book);
          if (a) { flush(); tokens.push({ anch: a }); }
          return;
        }
        if (/foot|endnote|annotation|comment/i.test(run.rstyle || '')) return;
        const t = run.t.replace(/[\u00a0\u2007\u202f]/g, ' ');
        if (/^\s*\d{1,3}\s*$/.test(t) && (/chapter|drop/i.test(run.rstyle || '') || (run.size && run.size >= 36))) { flush(); tokens.push({ chap: parseInt(t, 10) }); return; }
        if (run.sup && /^\s*\d{1,3}\s*$/.test(t)) { flush(); tokens.push({ num: parseInt(t, 10), sup: true }); return; }
        const rg = run.sup && t.match(/^\s*(\d{1,3})\s*(?:[,–—-]|\band\b)\s*(\d{1,3})\s*$/);
        if (rg && +rg[2] > +rg[1] && +rg[2] - +rg[1] <= 3) { flush(); tokens.push({ num: +rg[1], sup: true, to: +rg[2] }); buf = ' '; return; } // "7, 8": verses printed as one
        if (run.sup && /^\s*[a-z*†‡§]{1,2}\s*$/i.test(t)) return; // footnote letter
        buf += t;
      });
      flush();
      if (!tokens.length) continue;
      if (!C) {
        // before any chapter marker: start chapter 1 only when the paragraph opens with verse 1, a drop cap or a verse anchor
        const a = tokens.find(x => x.anch && x.anch.book === bk && x.anch.c <= bk.chapters);
        const f = tokens.find(x => x.num != null || x.chap != null || (x.text && x.text.trim()));
        if (a) setChapter(a.anch.c); else if (f && (f.chap === 1 || f.num === 1)) setChapter(1);
        else if (bk.id === 'EST' && f && f.num >= 11 && f.num <= 16) setChapter(1); // Esther opening with Mordecai's dream (11:2)
        else {
          if (proOn) { const t = p.runs.filter(r => !r.anchorId && !r.sup && !/foot|endnote|annotation|comment/i.test(r.rstyle || '')).map(r => r.t).join('').replace(/\s+/g, ' ').trim(); if (t) (pro[bk.id] = pro[bk.id] || []).push(t); }
          continue;
        }
      }
      // prose after the last verse of a book (an introduction to the next book) is not scripture
      if (refRest == null && C && ch === bk.chapters && curV >= bk.vc[ch - 1] && text.length > 200 && !tokens.some(x => x.anch || x.chap != null || (x.num != null && (x.sup || x.num === curV + 1 || x.num === curV + 2))) && /[.!?]["”’']*\s*$/.test((C.t[curV] || '').slice(-16))) continue;
      // a short italic line after a chapter's last verse is the title of the next chapter (a psalm's superscription)
      if (refRest == null && C && curV > 0 && curV >= bk.vc[ch - 1] && allItalic && text.length < 240 && !tokens.some(x => x.anch || x.num != null || x.chap != null)) { carry = text; continue; }
      if (refRest == null) newPara = true;
      poetry = p.indent > 0 || isPoetryStyle(p.style);
      let ti = 0;
      // a chapter number opening the paragraph (anchors in front of it take no room)
      let k0 = 0; while (tokens[k0] && tokens[k0].anch) k0++;
      if (bk.id === 'EST' && tokens[k0] && tokens[k0].num != null && !tokens[k0].sup) {
        const X = tokens[k0].num, br = tokens[k0].br;
        if (X >= 11 && X <= 16) {
          estV = X; estN = 0; tokens.splice(k0, 1);
          const nx = tokens.slice(k0).find(x => x.num != null || (x.text && x.text.trim()));
          if (nx && nx.text) { const m = estMap(X, 1); if (m) { if (m[0] !== ch) setChapter(m[0]); if (m[1] !== curV) startVerse(m[1]); estN = 1; } } // its first verse printed without a number
        }
        else if (br && X >= 1 && X <= 10) { estV = 0; if (X > ch) setChapter(X); tokens.splice(k0, 1); }
        else if (X === ch) { estV = 0; tokens.splice(k0, 1); }
        else if (X === ch + 1) estV = 0;
      }
      const t0 = tokens[k0];
      const supStyle = supVerses > 20 && supVerses > 4 * plainVerses;
      const chapterDone = C && Object.keys(C.t).length >= bk.vc[ch - 1];
      // the number after it settles a chapter number that is also the next verse's: "13 … 14" is verse 13, "13 … 2" is chapter 13
      const n1 = t0 && t0.num != null ? (tokens.slice(k0 + 1).find(x => x.num != null) || {}).num : null;
      if (t0 && t0.num != null && !t0.sup && ch > 0 && t0.num === ch + 1 && (nextV > 3 || chapterDone || pending.length > 400) && (plausibleChapter(t0.num, false) || pending.length > 400) && (t0.num !== nextV || chapterDone || (supStyle && chapterFull() && n1 !== t0.num + 1) || pending.length > 400)) {
        if (pending.length > 400) report.warnings.push(`${bk.name} ${ch} had no verse numbers`);
        setChapter(t0.num); tokens.splice(k0, tokens[k0 + 1] && tokens[k0 + 1].br ? 2 : 1);
      }
      let first = true;
      const put = text => {
        if (curV) add(curV, text, first ? (poetry ? 'br' : 'sp') : 'raw');
        else pending += (first && pending ? (poetry ? '\n' : ' ') : '') + text;
        if (text.trim()) first = false;
      };
      let echo = null; // the printed number that repeats an anchor's verse (or chapter)
      for (; ti < tokens.length; ti++) {
        const tk = tokens[ti];
        if (tk.anch) {
          let { book: ab, c: ac, v: av } = tk.anch;
          if (bk.id === 'DAN' && ch === 3 && ac === 3 && danAdd) av = danAdd === 1 ? Math.min(90, 23 + av) : av >= 24 && av <= 30 ? av + 67 : av;
          if (bk.id === 'EST' && (ac >= 11 || estV)) continue; // the additions are placed by their printed numbers
          const same = ab === bk; // an anchor naming another book is only trusted where it agrees with the text
          let nn = null; for (let j = ti + 1; j < tokens.length; j++) { if (tokens[j].num != null || tokens[j].chap != null || tokens[j].anch) { nn = tokens[j]; break; } if (tokens[j].text && tokens[j].text.trim()) break; }
          const nv = nn && (nn.num != null ? nn.num : nn.chap);
          const confirmed = nv != null && (nv === av || (av === 1 && nv === ac));
          const near = ac === ch || (ac === ch + 1 && av <= 2);
          const inSeq = (ac === ch && av === nextV) || (ac === ch + 1 && av === 1);
          let label = confirmed;
          if (nv == null && ac === ch && curV === 0 && av > 2) continue; // a bookmark misplaced at the chapter's start
          if (ac < ch && !(ac === ch - 1 && curV <= 3 && confirmed)) continue; // back only to undo a chapter just started too early; otherwise a stray cross-reference bookmark
          if (ac > ch && av > 2 && C && !chapterFull()) continue; // ahead into the middle of a later chapter while this one is unfinished: a mislabeled bookmark
          if (nv != null && !confirmed) {
            // the printed number disagrees with the anchor: whichever continues the count is right
            if (!same || !inSeq || (ac === ch && nv === nextV)) continue;
            label = true; report.warnings.push(`${bk.name} ${ac}:${av} is printed as ${nv}`);
          }
          if (ac < 1 || ac > bk.chapters || !(same ? confirmed || near || label : near && (confirmed || ac === ch))) continue;
          if (ac !== ch) setChapter(ac);
          if (curV === 0 && av > 1 && pending.trim()) { const pv = pending; pending = ''; startVerse(1); add(1, pv); }
          if (av === curV) misprint(av);
          if (av !== curV) startVerse(av, true);
          echo = label ? nn : null; first = false;
          continue;
        }
        if (echo && tk === echo) { echo = null; if (tk.to && curV === tk.num) joinTo(tk.to); continue; }
        if (tk.chap != null) { if (plausibleChapter(tk.chap, true)) setChapter(tk.chap); continue; }
        if (tk.num == null) { put(tk.text); continue; }
        if (tk.br && ti > 0 && (tokens[ti - 1].num != null || tokens[ti - 1].chap != null)) continue; // "117 [116]": the other numbering
        const n = tk.num, nt = tokens[ti + 1];
        const nextText = nt && nt.text ? nt.text : ti === tokens.length - 1 ? peekText(pi) : '';
        const looksVerse = tk.sup || /^\s*(?:[“"‘'(\[—–-]\s*)*[A-Za-z]/.test(nextText);
        if (!looksVerse && !nextText.trim() && tokens[ti + 2] && tokens[ti + 2].num === n + 1) { if (n === nextV) nextV = n + 1; continue; } // verse number with no text (an omitted verse)
        if (bk.id === 'EST' && (looksVerse || tk.sup)) {
          if (estV && (estN === 0 || n === estN + 1 || n === estN + 2)) {
            const m = estMap(estV, n);
            if (m) { if (m[0] !== ch) setChapter(m[0]); if (m[1] !== curV) startVerse(m[1], !!tk.sup); estN = n; first = false; continue; }
          } else if (estV) estV = 0; // the count broke off: back in the Hebrew text
          if (!estV && n === curV) continue; // "13" again after an addition placed in 8:13
        }
        if (bk.id === 'DAN' && ch === 3 && looksVerse) {
          if (danAdd === 0 && curV >= 23 && n === 1) { danAdd = 1; addN = 1; startVerse(24, !!tk.sup); first = false; continue; }
          if (danAdd === 1) {
            if (n === 24 && addN >= 50) { danAdd = 2; startVerse(91, !!tk.sup); first = false; continue; }
            if (n === addN + 1 || n === addN + 2) { addN = n; const v = Math.min(90, 23 + n); if (v !== curV) startVerse(v, !!tk.sup); first = false; continue; }
          }
          if (danAdd === 2 && n >= 25 && n <= 30) { startVerse(n + 67, !!tk.sup); first = false; continue; }
        }
        if (looksVerse && curV === 0 && n >= 2 && n <= 5 && pending.trim()) {
          // verse 1 printed without its number (a drop cap in its place), sometimes with the next number or two missing as well
          const pv = pending; pending = ''; startVerse(1); add(1, pv); if (n > 2) report.warnings.push(`${bk.name} ${ch}:${n} follows ${ch}:1`); startVerse(n, !!tk.sup); first = false; continue;
        }
        if (looksVerse && n === nextV) { startVerse(n, !!tk.sup); if (tk.to) joinTo(tk.to); first = false; continue; }
        if (looksVerse && n === 1 && nextV > 5 && (tk.sup || ti === 0) && ch < bk.chapters && chapterFull() && !(ti > 0 && tokens[ti - 1].num != null)) { setChapter(ch + 1); startVerse(1); first = false; continue; }
        const seqNext = () => { for (let j = ti + 1; j < tokens.length; j++) if (tokens[j].num != null) return tokens[j].num === n + 1; return false; };
        if (looksVerse && curV > 0 && n > nextV && ((n <= nextV + 2 && (!tk.sup || /^\s*(?:[“"‘'(\[—–-]\s*)*[A-Z]/.test(nextText))) || (n <= nextV + 5 && seqNext()))) { report.warnings.push(`${bk.name} ${ch}:${n} follows ${ch}:${nextV - 1}`); const sk = n === nextV + 1 ? nextV : 0; startVerse(n); skipV = sk; first = false; continue; }
        if (looksVerse && misprint(n)) { first = false; continue; }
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
      const chs = Object.keys(out[id]).filter(k => +k > 0);
      let vs = 0; chs.forEach(k => { vs += Object.keys(out[id][k]).length; });
      report.books[id] = { chapters: chs.length, expectedChapters: b.chapters, verses: vs, expectedVerses: b.vc.reduce((x, y) => x + y, 0) };
    });
    Object.entries(pro).forEach(([id, ps]) => { if (out[id]) out[id][0] = { p: ps }; }); // chapter "0": text before chapter 1
    return { text: out, report };
  };

  /* ---------------- Catechism alongside the plan ---------------- */
  TL.CCC_TOTAL = 2865;
  TL.CCC_PARTS = [[1, 25, 'Prologue'], [26, 1065, 'The Profession of Faith'], [1066, 1690, 'The Celebration of the Christian Mystery'], [1691, 2557, 'Life in Christ'], [2558, 2865, 'Christian Prayer']];
  /* Spread paragraphs p0..2865 over n days. Returns ends[k]: the last paragraph to have read by the end of
     day k. A day starts at a heading where one is near the even split, preferring larger divisions. */
  TL.cccSchedule = function (toc, p0, n, total = TL.CCC_TOTAL) {
    const ends = [];
    if (n <= 0) return ends;
    const left = total - p0 + 1;
    if (left <= 0) { for (let k = 0; k < n; k++) ends.push(total); return ends; }
    if (left < n) { for (let k = 0; k < n; k++) ends.push(Math.min(total, p0 - 1 + Math.ceil(((k + 1) * left) / n))); return ends; }
    const level = {};
    toc.forEach(t => { const s = t[2]; if (s > p0 && s <= total && (level[s] == null || t[0] < level[s])) level[s] = t[0]; });
    const per = left / n;
    const win = Math.max(2, Math.round(per * 0.45));
    const pen = lv => (lv == null ? 0.6 : lv <= 4 ? 0 : lv === 5 ? 0.05 : lv === 6 ? 0.1 : 0.2);
    let prev = p0;
    for (let k = 1; k < n; k++) {
      const target = p0 + Math.round(k * per);
      const lo = Math.max(prev + 1, target - win), hi = Math.min(total - (n - 1 - k), target + win);
      let best = null;
      for (let s = lo; s <= hi; s++) { const cost = Math.abs(s - target) / per + pen(level[s]); if (!best || cost < best.cost) best = { s, cost }; }
      const s = best ? best.s : Math.min(Math.max(target, prev + 1), total - (n - 1 - k));
      ends.push(s - 1); prev = s;
    }
    ends.push(total);
    return ends;
  };

  /* A Catechism ebook's paragraphs (from the EPUB or Word reader, or the Vatican's web pages) →
     { text: {n: "…"}, lead: {n: [at, "…"]}, report }.
     Paragraph numbers run 1..2865 in order, so the reader only accepts the number it expects next (or one a
     few ahead when the very next number never appears). Unnumbered text continues the paragraph before it
     (block quotations, lists); headings and the notes sections end it. Text between a heading and the next
     paragraph (an epigraph, the Creeds, the Ten Commandments) is kept as that paragraph's lead-in, with
     "## " before any heading inside it; `at` is how many of the paragraph's outline headings (in the order the
     app shows them) stand before it. With the app's outline (toc), a plain line that matches the heading where
     the next paragraph starts is taken as that heading. */
  TL.parseCatechism = function (paras, total = TL.CCC_TOTAL, toc = null) {
    const out = {}, lead = {};
    const lines = paras.map(p => {
      const runs = p.runs || [{ t: p.text }];
      // drop footnote markers (superscript numbers and note links), keep a leading number even when superscript
      let num = '', i = 0;
      while (i < runs.length && !runs[i].t.trim()) i++;
      if (i < runs.length && /^\s*\d{1,4}\.?\s*$/.test(runs[i].t)) { num = runs[i].t.trim().replace(/\.$/, '') + ' '; i++; }
      const body = runs.slice(i).filter(r => !(r.rstyle === 'footnote' || (r.sup && /^\s*[\d*†‡]+\s*$/.test(r.t)))).map(r => r.t).join('');
      const raw = (p.text || '').replace(/\s+/g, ' ').trim();
      const text = (num + body).replace(/\s*\[\d{1,4}\]/g, '').replace(/\s+/g, ' ').trim(); // "[12]": note links in web copies
      const bold = runs.some(r => r.t.trim()) && runs.every(r => !r.t.trim() || r.bold);
      return { text, style: p.style || '', raw, bold, margin: p.margin || 0 };
    }).filter(l => l.text || /^\[\d{1,4}\]/.test(l.raw));
    const isHead = l => /^Heading/.test(l.style) || (l.text.length < 140 && /^(PART|SECTION|CHAPTER|ARTICLE|PARAGRAPH|IN BRIEF|PROLOGUE|APOSTOLIC CONSTITUTION)\b/.test(l.text)) ||
      (l.text.length < 90 && /[A-Z]{3}/.test(l.text) && l.text === l.text.toUpperCase() && !/^\d/.test(l.text)) || l.style === 'Notes' ||
      (l.bold && l.text.length < 160 && !/^\d/.test(l.text)); // a line set entirely in bold: a heading, or the web pages' Previous/Next links
    const NUM = /^(\d{1,4})(?:\.(?!\d)|\s)\s*(\S[\s\S]*)?$/;
    const looksNote = body => /^(cf\.|ibid|see |st\.? [a-z]+,|[A-Z][a-z]{0,5}\.? ?\d+[,:]\d)/i.test(body) && body.length < 400;
    const numOf = l => { const m = l.text.match(NUM); return m ? { n: +m[1], body: m[2] || '' } : null; };

    // the outline's headings, by the paragraph each starts
    const key = s => s.toLowerCase().replace(/[‘’“”"'`]/g, '').replace(/[^a-z0-9]+/g, '');
    const heads = {};
    (toc || []).forEach(t => { if (t && t[2] > 0 && t[1]) (heads[t[2]] = heads[t[2]] || []).push(key(String(t[1]))); });
    const lev = (a, b) => { // edit distance
      let row = Array.from({ length: b.length + 1 }, (_, j) => j);
      for (let i = 1; i <= a.length; i++) {
        const nr = [i];
        for (let j = 1; j <= b.length; j++) nr[j] = Math.min(row[j] + 1, nr[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        row = nr;
      }
      return row[b.length];
    };
    const same = (a, b) => { // the same heading, allowing a typo, or part of one that a copy sets on two lines
      if (a === b) return true;
      const s = Math.min(a.length, b.length), L = Math.max(a.length, b.length), max = Math.max(2, Math.floor(L / 12));
      if (s < 8) return false;
      if (s >= 10 && (b.startsWith(a) || b.endsWith(a))) return true;
      if (a.startsWith(b) && s / L >= 0.6) return true;
      return L - s <= max && L <= 120 && lev(a, b) <= max;
    };
    const tocHead = (l, n) => {
      if (!heads[n] || l.text.length > 160) return false;
      const k = key(l.text);
      return !!k && heads[n].some(h => h === k || (!l.margin && l.text.length < 100 && !/[.:;,]$/.test(l.text) && same(k, h)));
    };
    // a short plain line without closing punctuation, just before the next paragraph or a heading (with any
    // indented quotation between): a subheading the outline doesn't list ("I Am who I Am")
    const subhead = i => {
      const l = lines[i];
      if (l.margin || l.text.length > 70 || !/^["“‘A-Z]/.test(l.text) || !/([A-Za-z0-9]|[A-Za-z]["”’])$/.test(l.text)) return false;
      let j = i + 1;
      while (j < lines.length && j < i + 14 && lines[j].margin) j++;
      const x = lines[j]; if (!x) return false;
      const y = numOf(x);
      return (y && y.n === next) || isHead(x) || (!y && tocHead(x, next));
    };

    let next = 1, cur = null, pending = false;
    let pre = [], open = false; // lines after a heading, before the next paragraph
    const missing = [];
    const HEAD = '\u0001';
    const isH = x => x[0] === HEAD;
    // the outline's headings for a paragraph, in the order the app shows them
    const outline = n => (toc || []).filter(t => t && t[2] === n && t[0] >= 1).sort((x, y) => x[0] - y[0]).map(t => key(String(t[1])));
    const names = (x, h) => { const k = key(x); return k === h || (Math.min(k.length, h.length) >= 6 && (h.startsWith(k) || h.endsWith(k) || k.startsWith(h) || k.endsWith(h))); };
    const keepPre = n => {
      let b = pre; pre = []; open = false;
      const tail = [];
      while (b.length && isH(b[b.length - 1])) tail.unshift(b.pop()); // the headings just above the paragraph
      const big = x => x.length > 60 || x.reduce((s, y) => s + y.length, 0) > 4000;
      if (big(b)) { const j = b.map(isH).lastIndexOf(true); b = j >= 0 ? b.slice(j) : []; } // front matter: only what follows its last heading
      if (big(b) || !b.some(x => !isH(x))) return;
      // it stands after the outline's headings that come before it in the copy, and before those that follow it
      const hs = outline(n);
      const above = hs.map((h, i) => (b.some(x => isH(x) && names(x, h)) ? i : -1)).filter(i => i >= 0);
      const below = hs.findIndex(h => tail.some(x => names(x, h)));
      const at = above.length ? Math.max(...above) + 1 : below >= 0 ? below : hs.length;
      b = b.filter(x => !isH(x) || !hs.slice(0, at).some(h => names(x, h))); // a heading the app shows just above
      lead[n] = [at, b.map(x => (isH(x) ? '## ' + x.slice(1) : x)).join('\n')];
    };
    const start = (n, body) => { for (let k = next; k < n; k++) missing.push(k); keepPre(n); out[n] = body; cur = n; next = n + 1; pending = false; split(); };
    // a copy can run the next paragraph's number into the end of this one ("… the Decalogue. 2077 The"): start it there
    const split = () => {
      if (cur == null || next > total) return;
      const m = out[cur].match(new RegExp(`([.!?”"’)])\\s+${next}\\s+(?=[A-Z“"‘(])`));
      if (m && m.index > 20) { const rest = out[cur].slice(m.index + m[0].length); out[cur] = out[cur].slice(0, m.index + 1).trim(); start(next, rest); }
    };
    // a line that carries on mid-sentence joins the line before it; otherwise it's a new line (a quotation, a list)
    const runOn = (a, t) => /[A-Za-z,;’']$/.test(a) && /^[a-z]/.test(t);
    const append = t => { out[cur] += (runOn(out[cur], t) ? ' ' : '\n') + t; split(); };
    const addPre = t => { const k = pre.length - 1; if (k >= 0 && !isH(pre[k]) && runOn(pre[k], t)) pre[k] += ' ' + t; else pre.push(t); };
    const heading = l => {
      cur = null; pending = false;
      if (/^(end ?)?notes$/i.test(l.text)) { pre = []; open = false; } else { pre.push(HEAD + l.text); open = true; }
    };
    const endNote = () => { cur = null; pending = false; pre = []; open = false; };
    for (let i = 0; i < lines.length && next <= total; i++) {
      const l = lines[i];
      if (l.style === 'Break') { cur = null; pending = false; continue; } // a new web page
      if (/^\[\d{1,4}\]/.test(l.raw)) { endNote(); continue; } // a note at the foot of a web page: "[12] Cf. …"
      if (isHead(l)) { heading(l); continue; }
      if (/^[\d\s,;–—-]+$/.test(l.text)) { // a number alone (the paragraph's, before its text) or a margin list of references
        const solo = l.text.match(/^(\d{1,4})\.?$/);
        if (solo && +solo[1] === next) { pending = true; cur = null; }
        continue;
      }
      const m = numOf(l);
      if (m && m.n === next && /[A-Za-z]/.test(m.body) && !looksNote(m.body)) { start(next, m.body); continue; }
      if (pending) { start(next, l.text); continue; }
      if (m && m.n > next && m.n <= next + 4 && /[A-Za-z]/.test(m.body) && !looksNote(m.body)) {
        // the expected number is missing in this copy: accept a close one if its successor follows soon
        const ahead = lines.slice(i + 1, i + 40).some(x => { const y = numOf(x); return y && y.n === m.n + 1; });
        if (ahead) { start(m.n, m.body); continue; }
      }
      if (m && m.n !== next) {
        // a numbered list in the text ("1. The allegorical sense …", the Commandments): "2." after "1.", or a "1." followed by "2."
        const prev = cur != null ? out[cur] : pre.filter(x => !isH(x)).join('\n');
        const list = (cur != null || open) && m.n <= 20 && /^\d{1,2}\.\s/.test(l.text) && !looksNote(m.body) &&
          (m.n === 1 ? (() => { const y = lines[i + 1] && numOf(lines[i + 1]); return !!y && y.n === 2; })() : new RegExp(`(^|\\n)${m.n - 1}\\.\\s`).test(prev));
        if (list) { if (cur != null) append(l.text); else addPre(l.text); continue; }
        if (looksNote(m.body) || m.body.length < 200) { endNote(); continue; } // a footnote
      }
      if (!m && (tocHead(l, next) || subhead(i))) { heading(l); continue; }
      if (cur != null) append(l.text);
      else if (open && /[A-Za-z]/.test(l.text) && !looksNote(l.text)) addPre(l.text);
    }
    for (let k = next; k <= total; k++) missing.push(k);
    const ranges = [];
    missing.forEach(k => { const r = ranges[ranges.length - 1]; if (r && r[1] === k - 1) r[1] = k; else ranges.push([k, k]); });
    return { text: out, lead, report: { found: Object.keys(out).length, total, missing: ranges } };
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = TL;
  else root.TL = TL;
})(typeof window !== 'undefined' ? window : globalThis);
