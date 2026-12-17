/* Tolle Lege — Journey, Explore (timeline, maps, Catechism, books, search), Settings, onboarding, import. */
(function () {
  'use strict';
  const A = window.A, TL = window.TL;
  const { $, $$, esc, clamp, n0, fmtDate, parseISO, iso, todayISO, fmtMin, minutes } = A;
  const chev = () => A.I.chev;
  const verseHref = s => `#/read/${A.bible.books[A.bible.slotBook[s]].id}/${A.bible.slotChap[s]}/${A.bible.firstVerseNum(s)}`;
  A.verseHref = verseHref;

  /* =====================================================================
     JOURNEY
     ===================================================================== */
  A.views.journey = async function (view) {
    A.setTop(A.topTitle('Journey'));
    const B = A.bible;
    const wr = A.wordsRead();
    const pct = wr / B.total;
    let chRead = 0; B.books.forEach(bk => { for (let c = 1; c <= bk.chapters; c++) if (A.chapterRead(bk.index, c)) chRead++; });
    const st = A.planStatus();
    const streak = A.streak();
    const lvl = TL.levelFor(A.S.xp);
    const maxW = Math.max(...B.books.map(b => B.wordsIn(b.firstSlot, b.lastSlot)));
    const spine = bk => {
      const w = B.wordsIn(bk.firstSlot, bk.lastSlot);
      const h = 34 + 62 * Math.sqrt(w / maxW);
      const f = A.readFraction(bk.firstSlot, bk.lastSlot);
      return `<a class="spine ${bk.dc ? 'dc' : ''}" href="#/explore/books/${bk.id}" style="height:${h.toFixed(0)}px" title="${esc(bk.name)}" aria-label="${esc(bk.name)}, ${Math.round(f * 100)}% read"><i style="height:${(f * 100).toFixed(1)}%"></i></a>`;
    };
    const grPage = A.S.settings.grPages ? Math.round(pct * A.S.settings.grPages) : null;
    view.innerHTML = `<div class="wrap fadein">
      <section class="sec" style="margin-top:8px"><header><h2>Your Bible</h2><a href="#/explore/books">All books</a></header>
        <div class="shelf"><div class="row">${B.books.filter(b => b.t === 'OT').map(spine).join('')}</div><div class="lbl"><span>Genesis</span><span>Old Testament</span><span>Malachi</span></div>
        <div class="row">${B.books.filter(b => b.t === 'NT').map(spine).join('')}</div><div class="lbl"><span>Matthew</span><span>New Testament</span><span>Revelation</span></div></div>
        <p class="faint small">Each spine is a book, sized by length and filled as you read. Striped spines are the deuterocanonical books.</p></section>
      <section class="sec"><div class="statgrid">
        <div><b>${(pct * 100).toFixed(1)}%</b><span>of the Bible · ${n0(wr)} words</span></div>
        <div><b>${chRead}</b><span>of ${n0(1328)} chapters</span></div>
        <div><b>${streak.current}</b><span>day streak · best ${streak.best}</span></div>
        <div><b>${st ? st.done : 0}</b><span>plan days complete${st ? ` of ${st.total}` : ''}</span></div>
        <div><b>${A.S.xp.toLocaleString('en-US')}</b><span>XP · ${esc(lvl.name)}${lvl.next ? ` · ${n0(lvl.next - A.S.xp)} to ${esc(lvl.nextName)}` : ''}</span></div>
        <div><b>${A.S.quiz.a ? Math.round((A.S.quiz.c / A.S.quiz.a) * 100) + '%' : '—'}</b><span>quiz accuracy · ${A.S.quiz.c} right</span></div>
      </div></section>
      <section class="sec"><header><h2>Goodreads</h2><a href="#/settings">Set up</a></header>
        <div class="block"><p style="margin:0;color:var(--ink)">You’ve read <b>${(pct * 100).toFixed(1)}%</b> of the Bible${grPage != null ? ` — about <b>page ${n0(grPage)}</b> of ${n0(A.S.settings.grPages)} in your edition` : ''}.</p>
        <p class="small">Goodreads no longer lets apps post updates, so this copies your progress and opens your book on Goodreads, where you paste it into “Update progress.”</p>
        <button class="btn small" data-a="goodreads" style="margin-top:10px">Copy progress and open Goodreads</button></div></section>
      ${st ? `<section class="sec"><header><h2>Pace</h2><span class="faint small">${fmtDate(parseISO(A.S.plan.start), { month: 'short', day: 'numeric' })} – ${fmtDate(A.dayDate(A.S.plan.readings.length - 1), { month: 'short', day: 'numeric', year: 'numeric' })}</span></header>${paceChart()}</section>` : ''}
      ${cccProgress()}
      <section class="sec"><header><h2>Reading days</h2><span class="faint small">Last 26 weeks</span></header>${heatmap()}</section>
      <section class="sec"><header><h2>Seals</h2><span class="faint small">${Object.keys(A.S.badges).length} of ${A.BADGES.length}</span></header>
        <div class="seals">${A.BADGES.map(b => `<button data-a="badge" data-id="${b.id}" class="${A.S.badges[b.id] ? '' : 'locked'}">${A.sealSVG(b.mark, { locked: !A.S.badges[b.id] })}<span>${esc(b.name)}</span></button>`).join('')}</div></section>
      ${savedList()}
    </div>`;
  };
  A.actions.badge = el => {
    const b = A.BADGES.find(x => x.id === el.dataset.id); const got = A.S.badges[b.id];
    A.openSheet(`<div style="text-align:center">${A.sealSVG(b.mark, { size: 96, locked: !got })}<h2 style="margin-top:10px">${esc(b.name)}</h2><p class="muted">${esc(b.d)}</p><p class="faint small">${got ? `Earned ${fmtDate(parseISO(got), { month: 'long', day: 'numeric', year: 'numeric' })}` : 'Not yet earned'}</p></div>`);
  };
  A.actions.goodreads = async () => {
    const pct = A.wordsRead() / A.bible.total;
    const txt = A.S.settings.grPages ? String(Math.round(pct * A.S.settings.grPages)) : `${Math.round(pct * 100)}`;
    try { await navigator.clipboard.writeText(txt); A.toast(A.S.settings.grPages ? `Copied page ${txt}.` : `Copied ${txt}% — choose “%” in Goodreads.`); } catch (e) { A.toast(`Your progress: ${txt}${A.S.settings.grPages ? '' : '%'}`); }
    const url = A.S.settings.grUrl || 'https://www.goodreads.com/search?q=Ignatius+Bible+RSV+Second+Catholic+Edition';
    setTimeout(() => window.open(url, '_blank', 'noopener'), 350);
  };
  function paceChart() {
    const P = A.S.plan; const N = P.readings.length;
    const W = 340, H = 150, pl = 38, pb = 18, pt = 8, pr = 8;
    const x = i => pl + (i / Math.max(1, N - 1)) * (W - pl - pr);
    const y = f => pt + (1 - f) * (H - pt - pb);
    const total = P.readings.filter(r => r.length).length;
    const T = clamp(A.planIndex(), 0, N - 1);
    // actual: count of completed days whose completion date <= day i's date
    const doneDates = Object.values(A.S.done).map(d => parseISO(d)).sort((a, b) => a - b);
    let pts = []; let k = 0;
    for (let i = 0; i <= T; i++) { const dt = A.dayDate(i); while (k < doneDates.length && doneDates[k] <= dt) k++; pts.push(`${x(i).toFixed(1)},${y(k / total).toFixed(1)}`); }
    const grid = [0, .25, .5, .75, 1].map(f => `<line x1="${pl}" x2="${W - pr}" y1="${y(f)}" y2="${y(f)}" stroke="var(--rule)" stroke-width="1"/><text x="${pl - 4}" y="${y(f) + 3.5}" text-anchor="end">${f * 100}%</text>`).join('');
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Plan progress compared with schedule">${grid}
      <line x1="${x(0)}" y1="${y(0)}" x2="${x(N - 1)}" y2="${y(1)}" stroke="var(--ink-3)" stroke-width="1.5" stroke-dasharray="4 4"/>
      <polyline points="${pts.join(' ')}" fill="none" stroke="var(--accent)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
      <circle cx="${x(T)}" cy="${y(k / total)}" r="4" fill="var(--accent)"/>
      <text x="${W - pr}" y="${H - 4}" text-anchor="end">day ${N}</text><text x="${pl}" y="${H - 4}">day 1</text></svg>
      <p class="faint small" style="margin:4px 0 0">Dashed line: the schedule. Colored line: days you’ve completed.</p>`;
  }
  function cccProgress() {
    const C = A.S.ccc;
    if (!C.on && !C.pos) return '';
    const pct = (C.pos / TL.CCC_TOTAL) * 100;
    const part = TL.CCC_PARTS.find(x => C.pos + 1 >= x[0] && C.pos + 1 <= x[1]);
    return `<section class="sec"><header><h2>Catechism</h2>${C.on ? '<a href="#/ccc">Today’s paragraphs</a>' : '<a href="#/settings">Settings</a>'}</header>
      <div class="block" style="padding-top:0"><p style="margin:0;color:var(--ink)">You’ve read <b>${n0(C.pos)}</b> of 2,865 paragraphs (${pct < 1 && C.pos ? '<1' : Math.round(pct)}%).</p>
      <div class="meter"><i style="width:${pct.toFixed(1)}%"></i></div>
      <p class="small">${C.pos >= TL.CCC_TOTAL ? 'The whole Catechism, read.' : `${part ? `Now in ${part[2] === 'Prologue' ? 'the Prologue' : `Part ${TL.CCC_PARTS.indexOf(part)}: ${part[2]}`}. ` : ''}${C.on ? '' : 'Paused; turn it on in Settings.'}`}</p></div></section>`;
  }
  function heatmap() {
    const days = 26 * 7; const end = new Date(); const start = TL.addDays(end, -(days - 1) - end.getDay());
    const target = A.S.plan ? A.bible.total / A.S.plan.days : 2400;
    let cells = '';
    for (let d = start; d <= TL.addDays(end, 6 - end.getDay()); d = TL.addDays(d, 1)) {
      const w = (A.S.readDays[iso(d)] || 0) + A.cccWords(A.S.ccc.days[iso(d)] || 0);
      const fut = d > end;
      const l = fut ? 'fut' : w <= 0 ? '' : w < target * 0.5 ? 'l1' : w < target * 1.2 ? 'l2' : 'l3';
      cells += `<i class="${l}" title="${iso(d)}${w ? `: ${n0(w)} words` : ''}"></i>`;
    }
    return `<div class="heat">${cells}</div>`;
  }
  function savedList() {
    const notes = Object.keys(A.S.notes).map(Number).sort((a, b) => a - b);
    const marks = A.S.marks.slice().sort((a, b) => a - b);
    if (!notes.length && !marks.length) return '';
    return `<section class="sec"><header><h2>Saved verses and notes</h2></header><div class="list">
      ${marks.map(s => `<a href="${verseHref(s)}"><span class="grow"><span class="t">${esc(A.ref(s))}</span><span class="s">Saved verse</span></span>${chev()}</a>`).join('')}
      ${notes.map(s => `<a href="${verseHref(s)}"><span class="grow"><span class="t">${esc(A.ref(s))}</span><span class="s">${esc(A.S.notes[s].slice(0, 90))}</span></span>${chev()}</a>`).join('')}</div></section>`;
  }

  /* =====================================================================
     EXPLORE
     ===================================================================== */
  const SUBS = [['timeline', 'Timeline'], ['maps', 'Maps'], ['catechism', 'Catechism'], ['books', 'Books'], ['search', 'Search']];
  A.views.explore = async function (view, args) {
    const sub = args[0] && SUBS.some(s => s[0] === args[0]) ? args[0] : 'timeline';
    A.setTop(A.topTitle(args[0] === 'books' && args[1] ? esc(A.bible.byId[args[1]] ? A.bible.byId[args[1]].name : 'Books') : 'Explore', { back: args[0] === 'books' && !!args[1] }));
    const seg = `<nav class="segctl">${SUBS.map(([k, l]) => `<a href="#/explore/${k}" aria-current="${k === sub ? 'page' : 'false'}">${l}</a>`).join('')}</nav>`;
    view.innerHTML = `<div class="wrap fadein">${args[1] && sub === 'books' ? '' : seg}<div id="sub"></div></div>`;
    const box = $('#sub');
    if (sub === 'timeline') return timeline(box, args[1]);
    if (sub === 'maps') return maps(box, args[1], args[2]);
    if (sub === 'catechism') return catechism(box, args[1]);
    if (sub === 'books') return args[1] ? bookPage(box, args[1]) : booksList(box);
    if (sub === 'search') return search(box, args.slice(1).join('/'));
  };

  /* ---------------- timeline ---------------- */
  function currentEraIndex() {
    if (!A.S.plan) return -1;
    const st = A.planStatus();
    const d = clamp(st.T, 0, A.S.plan.readings.length - 1);
    const runs = A.dayRuns(d); if (!runs.length) return -1;
    const s = runs[0][0];
    return A.study.chapterEra[A.bible.slotBook[s]][A.bible.slotChap[s] - 1];
  }
  const yr = y => (y < 0 ? `${-y} BC` : `AD ${y}`);
  function timeline(box, filter) {
    const f = filter || 'all';
    const chips = [['all', 'Everything'], ['bible', 'Bible'], ['world', 'World'], ['dig', 'Archaeology']].map(([k, l]) => `<a class="chip ${k === f ? 'on' : ''}" href="#/explore/timeline/${k}">${l}</a>`).join('');
    if (f === 'dig') { box.innerHTML = `<div class="chips" style="margin:0 0 12px">${chips}</div><p class="muted small">Discoveries that touch the biblical story, roughly in historical order.</p>${A.study.arch.map(A.digBlock).join('')}`; return; }
    const here = currentEraIndex();
    const evs = A.study.events.filter(e => f === 'all' || e.k === f);
    box.innerHTML = `<div class="chips" style="margin:0 0 16px">${chips}</div><div class="tl">${A.study.eras.map((e, i) => {
      const list = evs.filter(x => x.y >= e.y1 && x.y < e.y2);
      return `<div class="era ${i === here ? 'here' : ''}" ${i === here ? 'id="here"' : ''}><span class="dates">${esc(e.dates)}</span><h3>${esc(e.name)}${i === here ? '<span class="here-tag">You are here</span>' : ''}</h3><p>${esc(e.s)}</p>
        <div style="margin-top:8px">${list.map(x => `<${x.r ? `a href="${verseHref(x.r[0])}"` : 'div'} class="ev ${x.k}" style="color:inherit;text-decoration:none"><span class="y">${yr(x.y)}</span><span><span class="t">${esc(x.t)}</span>${x.n ? `<span class="s small muted" style="display:block">${esc(x.n)}</span>` : ''}<span class="k">${x.k === 'bible' ? 'Bible' : x.k === 'world' ? 'World' : 'Archaeology'}${x.r ? ` · ${esc(A.ref(x.r[0], x.r[1], true))}` : ''}</span></span></${x.r ? 'a' : 'div'}>`).join('')}</div></div>`;
    }).join('')}</div>`;
    const h = $('#here'); if (h && f === 'all') setTimeout(() => h.scrollIntoView({ block: 'center' }), 80);
  }

  /* ---------------- maps ---------------- */
  const MAJOR = {
    ane: ['Ur', 'Haran', 'Babylon', 'Nineveh', 'Susa', 'Memphis', 'Jerusalem', 'Damascus', 'Mount Sinai', 'Ecbatana', 'Alexandria', 'Tyre', 'Carchemish', 'Thebes'],
    exodus: ['Rameses', 'Mount Sinai', 'Kadesh Barnea', 'Mount Nebo', 'Jerusalem', 'Memphis', 'Ezion-geber', 'Gaza', 'Beersheba', 'Marah', 'Elim', 'Jericho', 'Hebron'],
    israel: ['Jerusalem', 'Bethlehem', 'Hebron', 'Beersheba', 'Jericho', 'Shechem', 'Samaria', 'Dan', 'Megiddo', 'Gaza', 'Joppa', 'Tyre', 'Damascus', 'Mount Carmel', 'Bethel', 'Shiloh', 'Lachish', 'Hazor', 'Mount Nebo', 'Rabbah', 'Ashdod', 'Jezreel', 'Sidon'],
    galilee: ['Jerusalem', 'Bethlehem', 'Nazareth', 'Capernaum', 'Cana', 'Caesarea', 'Jericho', 'Tiberias', 'Caesarea Philippi', 'Joppa', 'Shechem', 'Gadara', 'Tyre', 'Sidon', 'Mount Tabor', 'Emmaus', 'Gaza', 'Gerasa', 'Magdala'],
    med: ['Rome', 'Athens', 'Corinth', 'Ephesus', 'Antioch', 'Jerusalem', 'Alexandria', 'Tarsus', 'Philippi', 'Thessalonica', 'Malta', 'Crete', 'Cyprus', 'Troas', 'Syracuse', 'Patmos', 'Iconium', 'Pisidian Antioch', 'Damascus', 'Caesarea', 'Puteoli', 'Miletus', 'Berea', 'Lystra', 'Derbe'],
  };
  // Greedy label placement. Each label tries right, left, above and below its dot and takes the spot that
  // overlaps no earlier label, stays in view and covers the fewest other dots; a label with no free spot is
  // dropped unless forced. Items: { x, y, text, size, force, fixed, kind }. Returns [{ x, y, an } | null].
  const textW = (s, size, kind) => kind === 'region' ? size * s.length * 0.86 : kind === 'water' || kind === 'river' ? size * s.length * 0.5 : size * (0.3 + s.length * 0.57);
  function placeLabels(items, u, dots = [], view = null, avoid = []) {
    const boxes = avoid.slice();
    const dotB = dots.map(([x, y]) => [x - 3 * u, y - 3 * u, x + 3 * u, y + 3 * u]);
    const ov = (b, q) => b[0] < q[2] && b[2] > q[0] && b[1] < q[3] && b[3] > q[1];
    const out = new Array(items.length).fill(null);
    items.forEach((it, i) => {
      const w = textW(it.text, it.size, it.kind), asc = it.size * 0.74, dsc = it.size * 0.22, g = 6 * u;
      const c = it.fixed ? [[it.x, it.y, 'middle']] : [[it.x + g, it.y + it.size * 0.32, 'start'], [it.x - g, it.y + it.size * 0.32, 'end'], [it.x, it.y - g, 'middle'], [it.x, it.y + g + asc, 'middle']];
      let best = null, bestB = null, bestCost = Infinity;
      c.forEach((p, k) => {
        const x0 = p[2] === 'start' ? p[0] : p[2] === 'end' ? p[0] - w : p[0] - w / 2;
        const b = [x0 - u, p[1] - asc, x0 + w + u, p[1] + dsc];
        let nl = 0; for (const q of boxes) if (ov(b, q)) nl++;
        if (nl && !it.force) return;
        let nd = 0; if (!it.kind) for (const q of dotB) if (ov(b, q)) nd++;
        const outV = view && (b[0] < view[0] || b[2] > view[2] || b[1] < view[1] || b[3] > view[3]) ? 1 : 0;
        const cost = nl * 1000 + outV * 40 + nd * 8 + k;
        if (cost < bestCost) { bestCost = cost; best = p; bestB = b; }
      });
      if (best && (it.force || !it.kind || bestCost < 40)) { boxes.push(bestB); out[i] = { x: best[0], y: best[1], an: best[2] }; }
    });
    return out;
  }
  A.mapPt = (m, lat, lon) => [((lon - m.L0) * Math.PI / 180) * m.c * m.k, ((m.B1 - lat) * Math.PI / 180) * m.k];
  A.mapSVG = function (id, opts = {}) {
    const m = A.study.maps[id];
    const hot = opts.hot || new Set();
    const route = opts.route ? A.study.routes[opts.route] : null;
    const pl = A.study.places.filter(p => p.m.includes(id));
    const byName = Object.fromEntries(A.study.places.map(p => [p.n, p]));
    // viewBox: crop to hot places for small embeds
    let vb = [0, 0, m.W, m.H];
    if (opts.crop && hot.size) {
      const pts = [...hot].map(n => byName[n]).filter(p => p && p.m.includes(id)).map(p => A.mapPt(m, p.lat, p.lon));
      if (pts.length) {
        let x0 = Math.min(...pts.map(p => p[0])), x1 = Math.max(...pts.map(p => p[0])), y0 = Math.min(...pts.map(p => p[1])), y1 = Math.max(...pts.map(p => p[1]));
        let w = Math.max(x1 - x0, m.W * 0.32), h = Math.max(y1 - y0, m.W * 0.2);
        w *= 1.35; h *= 1.35;
        if (w / h < 1.4) w = h * 1.4; else h = Math.max(h, w / 1.9);
        w = Math.min(w, m.W); h = Math.min(h, m.H); // never show past the edge of the map data
        const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
        vb = [clamp(cx - w / 2, 0, m.W - w), clamp(cy - h / 2, 0, m.H - h), w, h];
      }
    }
    const renderW = Math.min(window.innerWidth || 390, 640) * (opts.crop ? 1 : Math.max(1, 760 / Math.min(window.innerWidth || 390, 640)));
    const u = vb[2] / renderW; // SVG units per CSS px
    const fs = px => (px * u).toFixed(1);
    const isHot = p => hot.has(p.n) || (route && route.s.includes(p.n));
    const showLabel = p => isHot(p) || (!opts.labelsOnlyHot && (MAJOR[id] || []).includes(p.n));
    const lakes = m.lakes.map(l => `<polygon class="lake" points="${l.map(p => p.join(',')).join(' ')}"/>`).join('');
    const rivers = m.rivers.map(r => `<polyline class="river" style="stroke-width:${fs(2)}" points="${r.map(p => p.join(',')).join(' ')}"/>`).join('');
    let routeSvg = '';
    if (route) {
      const pts = route.s.map(n => byName[n]).filter(Boolean).map(p => A.mapPt(m, p.lat, p.lon).map(v => v.toFixed(1)).join(','));
      routeSvg = `<polyline class="route on" style="stroke-width:${fs(2.4)};stroke-dasharray:${fs(7)} ${fs(5)};--dp:-${fs(24)}" points="${pts.join(' ')}"/>`;
    }
    const P = pl.map(p => ({ p, xy: A.mapPt(m, p.lat, p.lon) }));
    // labels in priority order (opts.order, e.g. by mentions in the reading); only the first few are forced
    const ord = n => { const i = (opts.order || []).indexOf(n); return i < 0 ? 999 : i; };
    const L = P.filter(o => showLabel(o.p)).sort((a, b) => (isHot(b.p) - isHot(a.p)) || (ord(a.p.n) - ord(b.p.n)));
    const items = L.map((o, i) => ({ x: o.xy[0], y: o.xy[1], text: o.p.n, size: (isHot(o.p) ? 13 : 12) * u, force: isHot(o.p) && i < 6 }));
    if (!opts.crop) m.labels.forEach(([n, x, y, k]) => items.push({ x, y, text: n, size: (k === 'region' ? 11 : k === 'water' ? 14 : 12) * u, fixed: true, kind: k }));
    const pos = placeLabels(items, u, P.map(o => o.xy), [vb[0], vb[1], vb[0] + vb[2], vb[1] + vb[3]]);
    const txt = items.map((it, i) => {
      const q = pos[i]; if (!q) return '';
      if (it.kind) return `<text class="lbl-${it.kind}" x="${q.x.toFixed(1)}" y="${q.y.toFixed(1)}" style="font-size:${it.size.toFixed(2)}px">${esc(it.text)}</text>`;
      return `<text class="pl ${L[i] && isHot(L[i].p) ? 'hot' : ''}" data-n="${esc(it.text)}" x="${q.x.toFixed(1)}" y="${q.y.toFixed(1)}" text-anchor="${q.an}" style="font-size:${it.size.toFixed(2)}px;stroke-width:${fs(3)}px">${esc(it.text)}</text>`;
    }).join('');
    const dots = P.map(({ p, xy: [x, y] }) => {
      const hotC = isHot(p) ? 'hot' : '';
      return `<g class="pt ${p.k === 'mount' ? 'mt' : ''} ${hotC} ${opts.crop && !hotC ? 'dim' : ''}" data-n="${esc(p.n)}"><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${fs(hotC ? 4.5 : opts.crop ? 2.4 : 3)}"/></g>`;
    }).join('');
    const labels = '';
    return `<svg class="map" data-a="maptap" data-map="${id}" viewBox="${vb.map(v => v.toFixed(1)).join(' ')}" ${opts.crop ? '' : `style="width:max(100%,760px)"`} role="img" aria-label="${esc(m.t)}">
      <rect x="-100" y="-100" width="${m.W + 200}" height="${m.H + 200}" fill="var(--water)"/><path class="land" d="${m.land}" style="stroke-width:${fs(0.8)}"/>${lakes}${rivers}${labels}${routeSvg}${dots}<g class="labels">${txt}</g></svg>`;
  };
  function maps(box, id, extra) {
    const ids = Object.keys(A.study.maps);
    const mid = ids.includes(id) ? id : (() => { const e = currentEraIndex(); return e >= 0 ? A.study.eras[e].map : 'israel'; })();
    A.S.stats.maps[mid] = 1; A.save(); A.checkBadges();
    const routes = Object.entries(A.study.routes).filter(([, r]) => r.m === mid);
    const rsel = extra && A.study.routes[extra] ? extra : null;
    const todayHere = (A.todayPlaces || []).filter(p => p.m.includes(mid));
    const showToday = extra === 'today' && todayHere.length > 0;
    const hot = new Set(showToday ? todayHere.map(p => p.n) : []);
    box.innerHTML = `<div class="chips scroll" style="margin-top:0;margin-bottom:8px">${ids.map(k => `<a class="chip ${k === mid ? 'on' : ''}" href="#/explore/maps/${k}">${esc(A.study.maps[k].t)}</a>`).join('')}</div>
      ${routes.length || todayHere.length ? `<div class="chips scroll" style="margin-top:0;margin-bottom:12px">${todayHere.length ? `<a class="chip ${showToday ? 'on' : 'out'}" href="#/explore/maps/${mid}/${showToday ? '' : 'today'}">Today’s places</a>` : ''}${routes.map(([k, r]) => `<a class="chip ${k === rsel ? 'on' : 'out'}" href="#/explore/maps/${mid}/${k === rsel ? '' : k}">${esc(r.t)}</a>`).join('')}</div>` : ''}
      <div class="mapbox" id="mapw"></div>
      <p class="faint small">Drag to move, pinch or use the buttons to zoom, and tap a dot for its name. Coastlines from Natural Earth; ancient sites are placed at their usual identifications, some of which are debated.</p>`;
    A.mapWidget($('#mapw'), mid, { hot, route: rsel });
  }

  // Interactive map: pan with one finger, pinch to zoom; labels stay a constant size on screen.
  A.mapWidget = function (box, id, opts = {}) {
    const m = A.study.maps[id];
    const hot = opts.hot || new Set();
    const route = opts.route ? A.study.routes[opts.route] : null;
    const byName = Object.fromEntries(A.study.places.map(p => [p.n, p]));
    const pl = A.study.places.filter(p => p.m.includes(id)).map(p => ({ ...p, xy: A.mapPt(m, p.lat, p.lon) }));
    box.classList.add('live');
    box.innerHTML = `<div class="mapctl"><button data-z="in" aria-label="Zoom in">+</button><button data-z="out" aria-label="Zoom out">−</button><button data-z="fit" aria-label="Whole map" style="font-size:15px">⤢</button></div>
      <svg class="map" data-a="maptap" data-map="${id}" role="img" aria-label="${esc(m.t)}"><rect x="-2000" y="-2000" width="${m.W + 4000}" height="${m.H + 4000}" fill="var(--water)"/><path class="land" d="${m.land}"/>
      ${m.lakes.map(l => `<polygon class="lake" points="${l.map(p => p.join(',')).join(' ')}"/>`).join('')}<g id="mw-riv"></g><g id="mw-ov"></g></svg>`;
    const svg = box.querySelector('svg'), ov = svg.querySelector('#mw-ov'), riv = svg.querySelector('#mw-riv'), land = svg.querySelector('.land');
    const bw = () => box.clientWidth || 360, bh = () => box.clientHeight || 480;
    box.style.height = `${Math.round(clamp(bw() * m.H / m.W, 300, Math.min(innerHeight * 0.7, 600)))}px`;
    const fitBox = (x0, y0, x1, y1, pad = 1.15) => {
      let w = (x1 - x0) * pad, h = (y1 - y0) * pad; const ar = bw() / bh();
      if (w / h > ar) h = w / ar; else w = h * ar;
      return [(x0 + x1) / 2 - w / 2, (y0 + y1) / 2 - h / 2, w, h];
    };
    const full = () => fitBox(0, 0, m.W, m.H, 1.0);
    let vb = full();
    const focus = [...hot].map(n => byName[n]).concat(route ? route.s.map(n => byName[n]) : []).filter(p => p && p.m.includes(id)).map(p => A.mapPt(m, p.lat, p.lon));
    if (focus.length) {
      const xs = focus.map(p => p[0]), ys = focus.map(p => p[1]);
      const pad = Math.max(60, m.W * 0.06);
      vb = fitBox(Math.min(...xs) - pad, Math.min(...ys) - pad, Math.max(...xs) + pad, Math.max(...ys) + pad, 1.0);
    }
    const clampVB = () => {
      const f = full(); const minW = m.W * 0.06;
      if (vb[2] > f[2] * 1.05) { const k = (f[2] * 1.05) / vb[2]; const cx = vb[0] + vb[2] / 2, cy = vb[1] + vb[3] / 2; vb[2] *= k; vb[3] *= k; vb[0] = cx - vb[2] / 2; vb[1] = cy - vb[3] / 2; }
      if (vb[2] < minW) { const k = minW / vb[2]; const cx = vb[0] + vb[2] / 2, cy = vb[1] + vb[3] / 2; vb[2] *= k; vb[3] *= k; vb[0] = cx - vb[2] / 2; vb[1] = cy - vb[3] / 2; }
      vb[0] = clamp(vb[0], -vb[2] * 0.5, m.W - vb[2] * 0.5); vb[1] = clamp(vb[1], -vb[3] * 0.5, m.H - vb[3] * 0.5);
    };
    let raf = 0;
    const draw = () => {
      raf = 0; clampVB();
      svg.setAttribute('viewBox', vb.map(v => v.toFixed(2)).join(' '));
      const u = vb[2] / bw(); const fs = px => (px * u).toFixed(2);
      land.style.strokeWidth = fs(0.9); box.style.setProperty('--mt', fs(1.6));
      riv.innerHTML = m.rivers.map(r => `<polyline class="river" style="stroke-width:${fs(2)}" points="${r.map(p => p.join(',')).join(' ')}"/>`).join('');
      const zoomed = vb[2] < m.W * 0.55;
      let h = '';
      if (route) {
        const pts = route.s.map(n => byName[n]).filter(Boolean).map(p => A.mapPt(m, p.lat, p.lon).map(v => v.toFixed(1)).join(','));
        h += `<polyline class="route on" style="stroke-width:${fs(2.6)};stroke-dasharray:${fs(8)} ${fs(6)};--dp:-${fs(28)}" points="${pts.join(' ')}"/>`;
      }
      const major = MAJOR[id] || [];
      const inView = ([x, y]) => x > vb[0] - 40 * u && x < vb[0] + vb[2] + 40 * u && y > vb[1] - 40 * u && y < vb[1] + vb[3] + 40 * u;
      const vis = pl.filter(p => inView(p.xy));
      const onRoute = p => route && route.s.includes(p.n);
      const rank = p => hot.has(p.n) ? 0 : onRoute(p) ? (major.includes(p.n) ? 0.2 : 0.4) : major.includes(p.n) ? 1 + major.indexOf(p.n) / 100 : 2;
      const L = vis.filter(p => rank(p) < 2 || zoomed).sort((a, b) => rank(a) - rank(b));
      const items = L.map(p => ({ x: p.xy[0], y: p.xy[1], text: p.n, size: (rank(p) < 1 ? 13 : 12) * u, force: rank(p) === 0 }));
      m.labels.forEach(([n, x, y, k]) => items.push({ x, y, text: n, size: (k === 'region' ? 11 : k === 'water' ? 14 : 12) * u, fixed: true, kind: k }));
      const view = [vb[0], vb[1], vb[0] + vb[2], vb[1] + vb[3]];
      const ctl = [view[2] - 60 * u, view[1], view[2], view[1] + 150 * u];
      const pos = placeLabels(items, u, vis.map(p => p.xy), view, [ctl]);
      vis.forEach(p => {
        const [x, y] = p.xy; const r0 = rank(p) < 1;
        h += `<g class="pt ${p.k === 'mount' ? 'mt' : ''} ${r0 ? 'hot' : ''}" data-n="${esc(p.n)}"><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${fs(r0 ? 4.5 : 3.2)}"/></g>`;
      });
      h += '<g class="labels">' + items.map((it, i) => {
        const q = pos[i]; if (!q) return '';
        if (it.kind) return `<text class="lbl-${it.kind}" x="${q.x.toFixed(1)}" y="${q.y.toFixed(1)}" style="font-size:${it.size.toFixed(2)}px">${esc(it.text)}</text>`;
        return `<text class="pl ${rank(L[i]) < 1 ? 'hot' : ''}" data-n="${esc(it.text)}" x="${q.x.toFixed(1)}" y="${q.y.toFixed(1)}" text-anchor="${q.an}" style="font-size:${it.size.toFixed(2)}px;stroke-width:${fs(3)}px">${esc(it.text)}</text>`;
      }).join('') + '</g>';
      ov.innerHTML = h;
    };
    const redraw = () => { if (!raf) raf = requestAnimationFrame(draw); };
    const zoomAt = (k, cx, cy) => { // cx, cy in client px relative to box
      const u = vb[2] / bw();
      const wx = vb[0] + cx * u, wy = vb[1] + cy * u;
      vb[2] /= k; vb[3] /= k; const u2 = vb[2] / bw();
      vb[0] = wx - cx * u2; vb[1] = wy - cy * u2; redraw();
    };
    const pts = new Map(); let moved = 0, last = null, lastDist = 0;
    // Capture the pointer only once a drag starts, so a plain tap still reaches the dot under the finger.
    svg.addEventListener('pointerdown', e => { pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 1) moved = 0; last = null; lastDist = 0; });
    svg.addEventListener('pointermove', e => {
      if (!pts.has(e.pointerId)) return;
      const prev = pts.get(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]);
      const r = box.getBoundingClientRect();
      if (pts.size === 1) {
        const dx = e.clientX - prev[0], dy = e.clientY - prev[1]; moved += Math.abs(dx) + Math.abs(dy);
        if (moved > 6 && !svg.hasPointerCapture(e.pointerId)) try { svg.setPointerCapture(e.pointerId); } catch (_) { /* pointer already gone */ }
        const u = vb[2] / bw(); vb[0] -= dx * u; vb[1] -= dy * u; redraw();
      } else if (pts.size === 2) {
        const [a, b] = [...pts.values()];
        const dist = Math.hypot(a[0] - b[0], a[1] - b[1]); const mx = (a[0] + b[0]) / 2 - r.left, my = (a[1] + b[1]) / 2 - r.top;
        if (lastDist) { zoomAt(dist / lastDist, mx, my); if (last) { const u = vb[2] / bw(); vb[0] -= (mx - last[0]) * u; vb[1] -= (my - last[1]) * u; } }
        lastDist = dist; last = [mx, my]; moved += 10;
      }
    });
    const up = e => { pts.delete(e.pointerId); if (pts.size < 2) { lastDist = 0; last = null; } };
    svg.addEventListener('pointerup', up); svg.addEventListener('pointercancel', up);
    svg.addEventListener('click', e => { if (moved > 8) { e.stopPropagation(); e.preventDefault(); } }, true);
    svg.addEventListener('wheel', e => { e.preventDefault(); const r = box.getBoundingClientRect(); zoomAt(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.clientX - r.left, e.clientY - r.top); }, { passive: false });
    box.querySelector('.mapctl').addEventListener('click', e => {
      const z = e.target.closest('button'); if (!z) return; e.stopPropagation();
      if (z.dataset.z === 'fit') { vb = full(); redraw(); } else zoomAt(z.dataset.z === 'in' ? 1.5 : 1 / 1.5, bw() / 2, bh() / 2);
    });
    draw();
    window.addEventListener('resize', redraw);
  };
  A.actions.maptap = (el, e) => {
    const lab = e.target.closest('text[data-n]');
    if (lab) return A.openPlace(lab.dataset.n);
    const id = el.dataset.map, m = A.study.maps[id], r = el.getBoundingClientRect(), vb = el.viewBox.baseVal;
    const s = Math.min(r.width / vb.width, r.height / vb.height);
    const ox = r.left + (r.width - vb.width * s) / 2, oy = r.top + (r.height - vb.height * s) / 2;
    const wx = vb.x + (e.clientX - ox) / s, wy = vb.y + (e.clientY - oy) / s;
    let best = null, bd = Infinity;
    A.study.places.forEach(p => { if (!p.m.includes(id)) return; const [x, y] = A.mapPt(m, p.lat, p.lon); const d = Math.hypot(x - wx, y - wy); if (d < bd) { bd = d; best = p; } });
    if (best && bd * s < 26) A.openPlace(best.n);
  };
  A.openPlace = async function (name) {
    const p = A.study.places.find(x => x.n === name); if (!p) return;
    const today = (A.todayPlaces || []).find(x => x.n === name);
    A.openSheet(`<p class="para-num">${p.k === 'mount' ? 'Mountain' : p.k === 'region' ? 'Region' : 'Place'}</p><h2>${esc(p.n)}</h2>
      ${p.a && p.a.length ? `<p class="muted small" style="margin:0">Also called ${esc(p.a.join(', '))}</p>` : ''}
      ${today ? `<p class="small muted" style="margin:14px 0 0">In today’s reading</p><div class="chips">${today.slots.slice(0, 12).map(s => `<a class="chip out" href="${verseHref(s)}">${esc(A.ref(s, s, true))}</a>`).join('')}</div>` : ''}
      ${(() => {
        const names = [p.n, ...(p.a || [])];
        const re = new RegExp(`\\b(${names.map(n => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})\\b`);
        const ev = A.study.events.filter(e => re.test(e.t) || re.test(e.n || '')).slice(0, 5);
        const rt = Object.values(A.study.routes).filter(r => r.s.includes(p.n));
        return (ev.length ? `<p class="small muted" style="margin:16px 0 4px">On the timeline</p><div class="list compact">${ev.map(e => `<${e.r ? `a href="${verseHref(e.r[0])}"` : 'div'} class="row"><span class="grow"><span class="t">${esc(e.t)}</span><span class="s">${esc(yr(e.y))}${e.n ? ` — ${esc(e.n)}` : ''}</span></span>${e.r ? chev() : ''}</${e.r ? 'a' : 'div'}>`).join('')}</div>` : '') +
          (rt.length ? `<p class="small muted" style="margin:14px 0 0">On the map</p><div class="chips">${Object.entries(A.study.routes).filter(([, r]) => r.s.includes(p.n)).map(([k, r]) => `<a class="chip out" href="#/explore/maps/${r.m}/${k}">${esc(r.t)}</a>`).join('')}</div>` : '');
      })()}
      <div style="margin-top:16px"><a class="btn block ghost" href="#/explore/search/${encodeURIComponent(p.n)}">Find “${esc(p.n)}” in the Bible</a></div>`);
  };

  /* ---------------- Catechism ---------------- */
  function catechism(box, p) {
    const nodes = A.ccc.toc.filter(t => t[0] <= 4);
    box.innerHTML = `<form id="cccgo" style="display:flex;gap:8px;margin-bottom:8px"><input type="number" inputmode="numeric" min="1" max="2865" placeholder="Go to paragraph (1–2865)" id="cccn"><button class="btn" type="submit">Go</button></form>
      <p class="faint small">The Catechism’s four parts. Tap a section to see the Scripture it cites and to read it online.</p>
      ${nodes.map((t, i) => `<button class="cat-node l${t[0]}" data-a="ccc-node" data-i="${A.ccc.toc.indexOf(t)}"><div class="t">${esc(t[1])}</div><div class="s">¶ ${t[2]}–${t[3]}${t[5] ? ` — ${esc(t[5])}` : ''}</div></button>`).join('')}`;
    $('#cccgo').addEventListener('submit', e => { e.preventDefault(); const n = +$('#cccn').value; if (n >= 1 && n <= 2865) A.openCCC(n); });
    if (p) A.openCCC(+p);
  }
  A.actions['ccc-node'] = el => {
    const t = A.ccc.toc[+el.dataset.i];
    const cites = A.ccc.cites.filter(c => c[0] >= t[2] && c[0] <= t[3]);
    const byBook = {};
    cites.forEach(c => { const b = A.bible.slotBook[c[1]]; (byBook[b] = byBook[b] || []).push(c); });
    const groups = Object.keys(byBook).map(Number).sort((a, b) => a - b).map(b => {
      const seen = new Set();
      const chips = byBook[b].sort((x, y) => x[1] - y[1]).filter(c => { const k = c[1] + '-' + c[2]; if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 40)
        .map(c => `<a class="chip out" href="${verseHref(c[1])}">${esc(A.ref(c[1], c[2], true).replace(/^[^ ]+( [^0-9][^ ]*)? /, ''))}</a>`).join('');
      return `<p class="small muted" style="margin:12px 0 0">${esc(A.bible.books[b].name)}</p><div class="chips">${chips}</div>`;
    }).join('');
    A.openSheet(`<p class="para-num">¶ ${t[2]}–${t[3]}</p><h2>${esc(t[1])}</h2>${t[5] ? `<p class="muted">${esc(t[5])}</p>` : ''}
      <div style="margin:12px 0"><button class="btn small" data-a="open-link" data-ccc="1" data-href="${esc(A.ccc.base + t[4] + (t[0] >= 5 ? '' : ''))}">Read this section online</button></div>
      ${groups ? `<p class="h3" style="margin-top:8px">Scripture cited (${cites.length})</p>${groups}` : '<p class="muted">No Scripture citations recorded in this section.</p>'}`);
  };

  /* ---------------- books ---------------- */
  function booksList(box) {
    const cats = [...new Set(A.bible.books.map(b => b.cat))];
    box.innerHTML = cats.map(cat => `<section class="sec" style="margin-top:14px"><header><h2>${esc(cat)}</h2></header><div class="list">${A.bible.books.filter(b => b.cat === cat).map(b => {
      const f = A.readFraction(b.firstSlot, b.lastSlot);
      return `<a href="#/explore/books/${b.id}"><span class="grow"><span class="t">${esc(b.name)}${b.dc ? ' <span class="faint small">deuterocanonical</span>' : ''}</span><span class="s">${b.chapters} chapter${b.chapters > 1 ? 's' : ''} · ${fmtMin(minutes(A.bible.wordsIn(b.firstSlot, b.lastSlot)))}${f > 0 ? ` · ${Math.round(f * 100)}% read` : ''}</span></span>${chev()}</a>`;
    }).join('')}</div></section>`).join('');
  }
  async function bookPage(box, id) {
    const bk = A.bible.byId[id]; if (!bk) return booksList(box);
    const b = A.study.books[id];
    const keyText = b.k ? await A.slotText(b.k[0]) : '';
    // most-cited verses
    const counts = {};
    A.ccc.cites.forEach(c => { if (c[4] || c[1] < bk.firstSlot || c[1] > bk.lastSlot || c[2] - c[1] > 6) return; for (let s = c[1]; s <= c[2]; s++) { counts[s] = counts[s] || new Set(); counts[s].add(c[0]); } });
    const top = Object.entries(counts).sort((x, y) => y[1].size - x[1].size).slice(0, 6);
    const ins = A.study.passages.filter(p => p.r[0] >= bk.firstSlot && p.r[0] <= bk.lastSlot);
    const digs = A.study.arch.filter(a => a.r.some(r => r[0] >= bk.firstSlot && r[0] <= bk.lastSlot));
    const f = A.readFraction(bk.firstSlot, bk.lastSlot);
    box.innerHTML = `<p class="eyebrow" style="margin-top:6px">${esc(bk.cat)}${bk.dc ? ' · deuterocanonical' : ''} · ${bk.chapters} chapter${bk.chapters > 1 ? 's' : ''}</p>
      <h2 class="h-day" style="font-size:36px">${esc(bk.name)}</h2>
      <p class="serif" style="font-size:18px;line-height:1.55;margin:14px 0 0">${esc(b.s)}</p>
      <p class="small muted"><b>Written:</b> ${esc(b.who)}</p>
      <div class="chips">${b.th.map(t => `<span class="chip out">${esc(t)}</span>`).join('')}</div>
      ${b.k ? `<div class="notice"><p class="serif" style="font-size:18px;margin:0">“${esc(keyText)}”</p><p class="small" style="margin:6px 0 0"><a href="${verseHref(b.k[0])}">${esc(A.ref(b.k[0], b.k[1]))}</a></p></div>` : ''}
      <section class="sec"><header><h2>Outline</h2><span class="faint small">${Math.round(f * 100)}% read</span></header><div class="list">${b.o.map(([l, r]) => `<a href="#/read/${id}/${parseInt(r, 10) || 1}"><span class="grow"><span class="t">${esc(l)}</span><span class="s">${bk.chapters > 1 ? 'Chapters' : 'Verses'} ${esc(r)}</span></span>${chev()}</a>`).join('')}</div></section>
      <section class="sec"><header><h2>Look for</h2></header><p class="muted" style="margin:0">${esc(b.look)}</p></section>
      ${bk.chapters > 1 ? `<section class="sec"><header><h2>Chapters</h2></header><div class="bookgrid">${Array.from({ length: bk.chapters }, (_, i) => { const [a, z] = A.bible.chapterSlots(bk.index, i + 1); const fr = A.readFraction(a, z); return `<a href="#/read/${id}/${i + 1}" class="${fr >= 1 ? 'done' : fr > 0 ? 'part' : ''}">${i + 1}</a>`; }).join('')}</div></section>` : `<div style="margin-top:20px"><a class="btn block" href="#/read/${id}/1">Read ${esc(bk.name)}</a></div>`}
      ${top.length ? `<section class="sec"><header><h2>Most cited in the Catechism</h2></header><div class="list">${top.map(([s, set]) => `<a href="${verseHref(+s)}"><span class="grow"><span class="t">${esc(A.ref(+s))}</span><span class="s">¶ ${[...set].sort((a, b) => a - b).slice(0, 8).join(', ')}</span></span>${chev()}</a>`).join('')}</div></section>` : ''}
      ${ins.length ? `<section class="sec"><header><h2>Insights</h2></header>${ins.map(p => `<div class="block"><p class="meta">${esc(A.ref(p.r[0], p.r[1]))}</p><h3>${esc(p.t)}</h3><p>${esc(p.i)}</p><a class="go" href="${verseHref(p.r[0])}">Read it</a></div>`).join('')}</section>` : ''}
      ${digs.length ? `<section class="sec"><header><h2>From archaeology</h2></header>${digs.map(A.digBlock).join('')}</section>` : ''}`;
  }

  /* ---------------- search ---------------- */
  // The Bible, in the text you read (the RSV-2CE for the books your copy has, when it's switched on), and the
  // Catechism: its headings, and its text when your copy is on this phone. Results are split by tab.
  let searchTab = 'bible';
  A.actions['search-tab'] = el => {
    searchTab = el.dataset.tab;
    $$('#sr .search-tabs .chip').forEach(c => { const on = c.dataset.tab === searchTab; c.className = `chip ${on ? 'on' : 'out'}`; c.setAttribute('aria-pressed', on); });
    $$('#sr .sr-pane').forEach(p => { p.hidden = p.dataset.pane !== searchTab; });
  };
  function search(box, q0) {
    box.innerHTML = `<form id="sf" style="display:flex;gap:8px"><input type="search" id="sq" placeholder="Words, or a reference: John 3:16, CCC 27" value="${esc(q0 || '')}" autocomplete="off"><button class="btn" type="submit">Search</button></form><div id="sr"></div>`;
    let runs = 0;
    const run = async q => {
      const out = $('#sr'), me = ++runs; q = q.trim(); if (!q) { out.innerHTML = ''; return; }
      let go = '';
      const r = A.bible.parseRef(q);
      if (r && /\d/.test(q)) go += `<a class="result" href="${verseHref(r.a)}"><div class="r">Go to</div><div class="x">${esc(A.ref(r.a, r.b))}</div></a>`;
      const cp = q.match(/^(?:ccc|¶|catechism|para(?:graph)?)\s*(\d{1,4})$/i);
      if (cp && +cp[1] >= 1 && +cp[1] <= TL.CCC_TOTAL) go += `<button class="result" data-a="ccc-open" data-p="${+cp[1]}"><div class="r">Go to</div><div class="x">Catechism ¶ ${+cp[1]}</div></button>`;
      out.innerHTML = go + '<p class="faint small" style="margin:12px 0 0">Searching…</p>';
      const quoted = /^["“].+["”]$/.test(q);
      const norm = s => s.toLowerCase().replace(/[’‘]/g, "'");
      const phrase = norm(q).replace(/[“”"]/g, '').replace(/[^\p{L}\p{N}' -]/gu, ' ').replace(/\s+/g, ' ').trim();
      if (!phrase || cp) { out.innerHTML = go; return; }
      const words = phrase.split(' ').filter(Boolean);
      const escRe = w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/'/g, "['’]").replace(/ /g, '\\s+');
      const startRe = w => new RegExp(`(?:^|[^\\p{L}\\p{N}])${escRe(w)}`, 'iu');
      const reP = startRe(phrase), reW = words.map(startRe);
      const hiOf = list => new RegExp(`(^|[^\\p{L}\\p{N}])((?:${list.map(escRe).join('|')})[\\p{L}’']*)`, 'giu');
      const hiP = hiOf([phrase]), hiW = hiOf(words);
      const hl = (t, hiRe) => { let o = '', i = 0; for (const m of t.matchAll(hiRe)) { const st = m.index + m[1].length; o += esc(t.slice(i, st)) + '<mark>' + esc(m[2]) + '</mark>'; i = st + m[2].length; } return o + esc(t.slice(i)); };
      // 1 = the phrase, 2 = all of its words, 0 = no match
      const match = t => (reP.test(t) ? 1 : !quoted && words.length > 1 && reW.every(x => x.test(t)) ? 2 : 0);

      // the Bible
      const exact = [], loose = []; let nExact = 0, nLoose = 0, ign = 0;
      const visit = (t, href, ref) => { const k = match(t); if (k === 1) { nExact++; if (exact.length < 250) exact.push([href, ref, t]); } else if (k === 2) { nLoose++; if (loose.length < 150) loose.push([href, ref, t]); } };
      for (const bk of A.bible.books) {
        const ig = A.useIgn && A.useIgn(bk.id) ? await A.ignBook(bk.id) : null;
        if (ig) {
          ign++;
          const name = bk.id === 'PSA' ? 'Psalm' : bk.name;
          for (let c = 1; c <= bk.chapters; c++) {
            const ch = ig[c]; if (!ch) continue;
            for (const k of Object.keys(ch)) {
              const v = +k, raw = ch[k]; if (!v || !raw || raw === '\u0003') continue;
              const t = TL.ignPlain(raw); if (!t) continue;
              const s = A.bible.slotOf(bk.index, c, v); // the same verse in the app's numbering, when it has one
              visit(t, `#/read/${bk.id}/${c}/${v}`, s != null && A.bible.firstVerseNum(s) === v && A.bible.lastVerseNum(s) === v ? A.ref(s) : `${name} ${c}:${v}`);
            }
          }
          continue;
        }
        const d = await A.bookText(bk.id);
        d.ch.forEach((ch, ci) => ch.v.forEach((v, si) => { const s = A.bible.chStart[bk.index][ci] + si; visit(TL.plain(v), verseHref(s), A.ref(s)); }));
      }
      const text = ign ? `the RSV-2CE${ign < A.bible.books.length ? ' (the World English Bible for books your copy lacks)' : ''}` : 'the World English Bible';
      const row = re => ([href, ref, t]) => `<a class="result" href="${href}"><div class="r">${esc(ref)}</div><div class="x">${hl(t, re)}</div></a>`;
      const bible = `<p class="faint small" style="margin:12px 0 0">${nExact.toLocaleString('en-US')} verse${nExact === 1 ? '' : 's'} with “${esc(phrase)}” in ${text}${nExact > 250 ? ' — showing the first 250' : ''}</p>` + exact.map(row(hiP)).join('') +
        (nLoose ? `<p class="h3" style="margin:22px 0 0">Verses with all of these words (${nLoose.toLocaleString('en-US')}${nLoose > 150 ? ', showing 150' : ''})</p>` + loose.map(row(hiW)).join('') : '');

      // the Catechism: its headings, and the text of your copy (with what stands before a paragraph: an epigraph, the Creeds)
      const T = A.S.cccText && A.cccParas ? await A.cccParas().catch(() => null) : null;
      if (me !== runs) return; // a newer search has started
      const heads = [];
      A.ccc.toc.forEach((t, i) => { if (t[0] >= 1 && match(t[1])) heads.push(i); });
      const pe = [], pl = []; let nPe = 0, nPl = 0;
      if (T) for (let p = 1; p <= TL.CCC_TOTAL; p++) {
        const L = A.cccLead ? A.cccLead(p) : null;
        const t = `${L ? L[1].replace(/^## /gm, '') + '\n' : ''}${T[p] || ''}`;
        const k = t && match(t);
        if (k === 1) { nPe++; if (pe.length < 200) pe.push([p, t]); } else if (k === 2) { nPl++; if (pl.length < 100) pl.push([p, t]); }
      }
      // a stretch of the paragraph around the first match
      const around = (t, re) => {
        const f = t.replace(/\s*\n\s*/g, ' ');
        re.lastIndex = 0; const m = re.exec(f); re.lastIndex = 0;
        const at = m ? m.index + m[1].length : 0;
        let a = Math.max(0, at - 70), b = Math.min(f.length, at + 190);
        if (a > 0) { const sp = f.indexOf(' ', a); a = sp > 0 && sp < at ? sp + 1 : a; }
        if (b < f.length) { const sp = f.lastIndexOf(' ', b); b = sp > at ? sp : b; }
        return `${a > 0 ? '…' : ''}${hl(f.slice(a, b), re)}${b < f.length ? '…' : ''}`;
      };
      const prow = re => ([p, t]) => `<button class="result" data-a="ccc-open" data-p="${p}"><div class="r">Catechism ¶ ${p}</div><div class="x">${around(t, re)}</div></button>`;
      const nCcc = heads.length + nPe + nPl;
      const ccc = (heads.length ? `<p class="h3" style="margin:14px 0 0">Headings (${heads.length})</p>${heads.slice(0, 60).map(i => { const t = A.ccc.toc[i]; return `<button class="result" data-a="ccc-node" data-i="${i}"><div class="r">¶ ${t[2]}${t[3] > t[2] ? `–${t[3]}` : ''}</div><div class="x">${hl(t[1], match(t[1]) === 1 ? hiP : hiW)}</div></button>`; }).join('')}` : '') +
        (T ? `<p class="${heads.length ? 'h3' : 'faint small'}" style="margin:${heads.length ? 22 : 12}px 0 0">${heads.length ? `Paragraphs with “${esc(phrase)}” (${nPe.toLocaleString('en-US')}${nPe > 200 ? ', showing 200' : ''})` : `${nPe.toLocaleString('en-US')} paragraph${nPe === 1 ? '' : 's'} with “${esc(phrase)}”${nPe > 200 ? ' — showing the first 200' : ''}`}</p>` + pe.map(prow(hiP)).join('') +
          (nPl ? `<p class="h3" style="margin:22px 0 0">Paragraphs with all of these words (${nPl.toLocaleString('en-US')}${nPl > 100 ? ', showing 100' : ''})</p>` + pl.map(prow(hiW)).join('') : '')
          : `<p class="faint small" style="margin:${heads.length ? 18 : 12}px 0 0">${heads.length ? '' : `No headings with “${esc(phrase)}”. `}To search the Catechism’s text as well, <a href="#/settings">import your copy in Settings</a>.</p>`);

      // the tab with results, keeping the one you chose last when it has some
      const nBible = nExact + nLoose;
      const tab = (searchTab === 'ccc' ? nCcc : nBible) || !(searchTab === 'ccc' ? nBible : nCcc) ? searchTab : searchTab === 'ccc' ? 'bible' : 'ccc';
      searchTab = tab;
      const chip = (k, label, n) => `<button class="chip ${tab === k ? 'on' : 'out'}" data-a="search-tab" data-tab="${k}" aria-pressed="${tab === k}">${label} <b>${n.toLocaleString('en-US')}</b></button>`;
      out.innerHTML = go + `<div class="chips search-tabs">${chip('bible', 'Bible', nBible)}${chip('ccc', 'Catechism', nCcc)}</div>` +
        `<div class="sr-pane" data-pane="bible"${tab === 'bible' ? '' : ' hidden'}>${bible}</div><div class="sr-pane" data-pane="ccc"${tab === 'ccc' ? '' : ' hidden'}>${ccc}</div>`;
    };
    $('#sf').addEventListener('submit', e => { e.preventDefault(); const q = $('#sq').value; history.replaceState(null, '', `#/explore/search/${encodeURIComponent(q)}`); run(q); });
    if (q0) run(q0);
  }

  /* =====================================================================
     SETTINGS
     ===================================================================== */
  A.views.settings = async function (view) {
    A.setTop(A.topTitle('Settings', { back: true }));
    const P = A.S.plan, s = A.S.settings, C = A.S.ccc;
    const ign = A.S.ign;
    const end = P ? A.dayDate(P.readings.length - 1) : null;
    view.innerHTML = `<div class="wrap fadein">
      <section class="sec" style="margin-top:6px"><header><h2>Reading plan</h2></header>
        ${P ? (() => { const pc = A.planPace(); return `<div class="block" style="padding-top:0"><h3>${esc(TL.ORDERS[P.order].name)}, ${P.readings.length} days</h3><p>${fmtDate(parseISO(P.start), { month: 'long', day: 'numeric', year: 'numeric' })} to ${fmtDate(end, { month: 'long', day: 'numeric', year: 'numeric' })} · about ${fmtMin(minutes(pc.left ? pc.perDay : A.bible.total / P.days))} a day</p></div>`; })() : ''}
        <div style="display:flex;gap:8px;flex-wrap:wrap">${P ? '<button class="btn small" data-a="plan-length">Change the length</button>' : ''}<button class="btn small${P ? ' ghost' : ''}" data-a="plan-change">${P ? 'Start a new plan' : 'Choose a plan'}</button>${P ? '<button class="btn small ghost" data-a="plan-restart">Restart from today</button>' : ''}</div>
        <p class="faint small">${P ? 'Changing the length keeps your place: what you’ve read stays done, and the rest is spread from today to the new end date. A new plan or a restart begins again at day 1, with the chapters you’ve read still marked.' : 'Plans keep every chapter you’ve already read marked.'}</p></section>
      <section class="sec"><header><h2>Theme</h2></header><div id="theme-pick"></div></section>
      <section class="sec"><header><h2>Reading</h2></header>
        <button class="list" data-a="textsize" style="display:block;width:100%;border-top:0"><span style="display:flex;align-items:center;gap:12px;padding:13px 0;border-bottom:1px solid var(--rule)"><span class="grow" style="flex:1;text-align:left"><span class="t">Text size and verse display</span><span class="s" style="display:block">${s.fs}px · verse numbers ${s.vnums ? 'on' : 'off'} · words of Jesus in red ${s.red ? 'on' : 'off'}</span></span>${chev()}</span></button>
        <label class="field"><span>Reading speed for time estimates — <b id="wpmv">${s.wpm}</b> words a minute</span><input class="slider" type="range" min="140" max="320" step="10" value="${s.wpm}" id="wpm"></label></section>
      <section class="sec"><header><h2>Translation</h2></header>
        <p class="muted" style="margin-top:0">The built-in text is the <b>World English Bible, Catholic Edition</b> — translated from the Hebrew, Aramaic and Greek, and in the public domain.</p>
        ${ign ? `<div class="block" style="padding-top:0"><h3>Ignatius Bible (RSV-2CE) on this device</h3><p>${Object.keys(ign.books).length} books imported ${ign.at ? fmtDate(parseISO(ign.at), { month: 'long', day: 'numeric' }) : ''}. Switch with the WEB / RSV-2CE button in the reader.</p></div>` : ''}
        <label class="btn small ${ign ? 'ghost' : ''}" style="cursor:pointer">${ign ? 'Re-import' : 'Import your Ignatius Bible (EPUB or Word)'}<input type="file" accept=".epub,.docx,application/epub+zip,application/vnd.openxmlformats-officedocument.wordprocessingml.document" id="ignfile" hidden></label>
        ${ign ? '<button class="btn small quiet" data-a="ign-remove" style="margin-left:6px">Remove</button>' : ''}
        <p class="faint small">The file is read on this phone and its text is stored only here. It is never uploaded.</p></section>
      <section class="sec"><header><h2>Catechism</h2></header>
        <label class="toggle"><span>Read the Catechism alongside my plan</span><input type="checkbox" id="ccc-on" ${C.on ? 'checked' : ''} ${P ? '' : 'disabled'}></label>
        <p class="faint small" style="margin-top:2px">${cccSummary()}</p>
        ${A.S.cccText ? `<div class="block" style="padding-top:6px"><h3>Your copy of the Catechism</h3><p>${n0(A.S.cccText.n)} paragraphs imported ${A.S.cccText.at ? fmtDate(parseISO(A.S.cccText.at), { month: 'long', day: 'numeric' }) : ''}. The day’s paragraphs, and any paragraph you open, show here instead of on the website.</p></div>` : '<p class="muted" style="margin:10px 0">Have the Catechism as an EPUB or Word file? Import it to read the day’s paragraphs here, offline.</p>'}
        <label class="btn small ${A.S.cccText ? 'ghost' : ''}" style="cursor:pointer">${A.S.cccText ? 'Re-import' : 'Import your Catechism'}<input type="file" accept=".epub,.docx,.zip,application/epub+zip,application/zip,application/vnd.openxmlformats-officedocument.wordprocessingml.document" id="cccfile" hidden></label>
        ${A.S.cccText ? '<button class="btn small quiet" data-a="ccc-remove" style="margin-left:6px">Remove</button>' : ''}
        <p class="faint small">An EPUB or Word file, or the .zip the Shortcut below saves. It’s read on this phone and its text is stored only here, never uploaded.</p>
        <details class="intro-card vat"><summary>No copy? Download it from the Vatican’s website</summary>
          <p>An iPhone Shortcut can save the Catechism’s 374 pages from vatican.va onto this phone as one .zip file, which you then import here.</p>
          <ol class="steps">
            <li>Tap <b>Copy the list’s link</b> below. The list holds the addresses of the 374 pages.</li>
            <li>In the Shortcuts app, make a new shortcut with these actions, in order: <b>Get Contents of URL</b> with that link pasted in as its URL, <b>Split Text</b> (Contents of URL, by New Lines), <b>Repeat with Each</b>, and inside the repeat another <b>Get Contents of URL</b> with the URL set to <i>Repeat Item</i>. After <b>End Repeat</b>, add <b>Make Archive</b> (Repeat Results, ZIP) and <b>Save File</b>.</li>
            <li>Run it and keep Shortcuts open while it works, a few minutes. Allow it to connect to vatican.va, then save the file in Files.</li>
            <li>Come back here, tap <b>Import your Catechism</b> and choose that file.</li>
          </ol>
          <button class="btn small" data-a="vat-copy" style="margin-top:8px">Copy the list’s link</button></details></section>
      <section class="sec"><header><h2>Church Fathers</h2></header>
        <p class="muted" style="margin-top:0">Their commentary loads a chapter at a time and stays on this phone; the coming week’s chapters are saved automatically whenever you open Today online.</p>
        <p class="faint small" id="fx-status">Checking what’s saved…</p>
        <button class="btn small ghost" data-a="fx-all">Save all for offline (about 17 MB)</button></section>
      <section class="sec"><header><h2>Goodreads</h2></header>
        <label class="field"><span>Your book’s Goodreads page</span><input type="url" id="grurl" placeholder="https://www.goodreads.com/book/show/…" value="${esc(s.grUrl)}"></label>
        <label class="field"><span>Pages in your edition (optional, for page numbers)</span><input type="number" inputmode="numeric" id="grpages" placeholder="e.g. 1960" value="${s.grPages || ''}"></label></section>
      <section class="sec"><header><h2>Your data</h2></header>
        <p class="muted" style="margin-top:0">Progress, notes and highlights live only on this device. Export a backup now and then.</p>
        <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn small" data-a="backup">Export backup</button><label class="btn small ghost" style="cursor:pointer">Restore backup<input type="file" accept=".json,application/json" id="restore" hidden></label></div>
        <p class="faint small" id="offline">Checking offline library…</p></section>
      <section class="sec"><header><h2>About</h2></header>
        <p class="small muted" style="margin-top:0">Scripture: World English Bible, Catholic Edition (eBible.org, public domain). Catechism: paragraph numbers, headings and Scripture references only; links open the text at scborromeo.org (© Libreria Editrice Vaticana). Church Fathers: public-domain translations gathered by the Historical Christian Faith project (historicalchristian.faith). Maps: Natural Earth. Introductions, insights, timeline and questions were written for this app.</p>
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:6px"><button class="btn small ghost" data-a="check-update">Check for updates</button><button class="btn small quiet" data-a="reset">Erase all progress</button></div>
        <p class="faint small" id="ver"></p></section>
    </div>`;
    A.mountThemePicker($('#theme-pick'));
    // the app's own cache is named for its version (tl-2026-…); the Bible text and the Fathers have caches of their own
    if ('caches' in window) caches.keys().then(ks => { const k = ks.filter(x => /^tl-\d/.test(x)).sort().pop(); const el = $('#ver'); if (el && k) el.textContent = `Version ${k.slice(3)}`; }).catch(() => {});
    $('#ccc-on').addEventListener('change', e => { A.cccEnable(e.target.checked); A.toast(e.target.checked ? 'The Catechism is now part of each day.' : 'The Catechism is off. Your place is kept.'); A.route(); });
    $('#cccfile').addEventListener('change', e => { const f = e.target.files[0]; if (f) A.importCatechism(f); e.target.value = ''; });
    fathersStatus();
    const wpm = $('#wpm'); wpm.addEventListener('input', () => { s.wpm = +wpm.value; $('#wpmv').textContent = s.wpm; A.save(); });
    $('#grurl').addEventListener('change', e => { s.grUrl = e.target.value.trim(); A.save(); A.toast('Saved.'); });
    $('#grpages').addEventListener('change', e => { s.grPages = Math.max(0, parseInt(e.target.value, 10) || 0); A.save(); A.toast('Saved.'); });
    $('#ignfile').addEventListener('change', e => { const f = e.target.files[0]; if (f) A.importIgnatius(f); e.target.value = ''; });
    $('#restore').addEventListener('change', e => { const f = e.target.files[0]; if (f) restore(f); e.target.value = ''; });
    offlineStatus();
  };
  function cccSummary() {
    const C = A.S.ccc, P = A.S.plan;
    if (C.pos >= TL.CCC_TOTAL) return 'You’ve read the whole Catechism.';
    if (!P) return 'Choose a reading plan first.';
    const T = clamp(A.planIndex(), 0, P.readings.length - 1), n = P.readings.length - T;
    const per = Math.ceil((TL.CCC_TOTAL - C.pos) / Math.max(1, n));
    const end = fmtDate(A.dayDate(P.readings.length - 1), { month: 'long', day: 'numeric' });
    return C.on ? `About ${per} paragraphs a day, finishing ${end}. You’ve read ${n0(C.pos)} of 2,865.`
      : `About ${per} paragraphs a day${C.pos ? ` from ¶ ${C.pos + 1}` : ''} would finish all 2,865 by ${end}, with your plan.`;
  }
  async function fathersStatus() {
    const el = $('#fx-status'); if (!el) return;
    const total = A.fathersFiles().length;
    if (!total) { el.textContent = 'The Fathers’ commentary hasn’t loaded yet. Connect to the internet and open this page again.'; return; }
    const n = await A.fathersSaved();
    if (!$('#fx-status')) return;
    el.textContent = n >= total ? `All ${n0(total)} chapters with commentary are saved for offline reading.` : `${n0(n)} of ${n0(total)} chapters with commentary saved on this phone.`;
  }
  A.actions['fx-all'] = async el => {
    if (navigator.onLine === false) { A.toast('Connect to the internet to download the commentary.'); return; }
    el.disabled = true;
    const res = await A.fathersSaveAll((done, total) => { const st = $('#fx-status'); if (st) st.textContent = `Saving… ${n0(done)} of ${n0(total)}`; });
    el.disabled = false;
    if (res.failed) A.toast(`${n0(res.failed)} chapters didn’t download. Try again later.`);
    fathersStatus();
  };
  async function offlineStatus() {
    const el = $('#offline'); if (!el) return;
    if (!('caches' in window)) { el.textContent = 'Offline storage isn’t available in this browser.'; return; }
    let n = 0;
    for (const bk of A.bible.books) { if (await caches.match(`data/text/${bk.id}.json`)) n++; }
    el.innerHTML = n === 73 ? 'All 73 books are saved for offline reading.' : `${n} of 73 books saved for offline reading. <button class="linkish" data-a="cache-all">Save all now</button>`;
  }
  A.actions['cache-all'] = async el => {
    el.textContent = 'Saving…';
    for (const bk of A.bible.books) { try { await A.bookText(bk.id); } catch (e) { /* offline */ } }
    offlineStatus();
  };
  A.actions.reset = () => {
    A.openSheet(`<h2>Erase all progress?</h2><p class="muted">This removes your plan, reading history, notes, highlights and seals from this device. Export a backup first if you might want it back.</p>
      <div style="display:flex;gap:8px;margin-top:14px"><button class="btn" data-a="reset-yes" style="background:#b3261e">Erase everything</button><button class="btn quiet" data-a="close-sheet">Cancel</button></div>`);
  };
  A.actions['reset-yes'] = async () => { localStorage.removeItem('tolle-lege.v1'); try { await idbClear('ign'); await idbClear('ccc'); } catch (e) { /* none */ } location.hash = '#/start'; location.reload(); };
  A.actions.backup = async () => {
    const data = JSON.stringify({ app: 'tolle-lege', v: 1, exported: new Date().toISOString(), state: A.S });
    const name = `tolle-lege-backup-${todayISO()}.json`;
    const file = new File([data], name, { type: 'application/json' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title: 'Tolle Lege backup' }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  };
  async function restore(file) {
    try {
      const j = JSON.parse(await file.text());
      if (j.app !== 'tolle-lege' || !j.state) throw new Error('not a Tolle Lege backup');
      A.replaceState(j.state); A.applyTheme(); A.toast('Backup restored.'); A.go('#/today');
    } catch (e) { A.toast(`Couldn’t restore: ${e.message}`); }
  }
  // the plan's length, changed in place: days done stay done, and the rest is spread from today to the new end date
  const LENGTHS = [[365, '1 year'], [274, '9 months'], [182, '6 months'], [91, '3 months'], [30, '1 month']];
  let lenPick = null;
  const FROM_DATE = {};
  A.actions['plan-length'] = el => {
    const P = A.S.plan; if (!P) return;
    const cur = P.readings.length, min = A.planMinDays(), T = Math.max(0, A.planIndex());
    if (el === FROM_DATE) { /* the end-date field set lenPick */ } else if (el && el.dataset && el.dataset.d) lenPick = +el.dataset.d; else lenPick = cur;
    const pick = Math.max(lenPick || cur, min), pc = A.planPace(), long = { month: 'long', day: 'numeric', year: 'numeric' };
    const named = LENGTHS.find(([d]) => d === pick);
    const opt = ([days, name]) => {
      if (days < min) return '';
      const q = A.planPace(days);
      return `<button class="choice${days === pick ? ' on' : ''}" data-a="plan-length" data-d="${days}"><span class="r">${fmtMin(minutes(q.perDay))} a day</span><div class="t">${name}${days === cur ? ' (now)' : ''}</div><div class="s">Ends ${fmtDate(q.end, long)}</div></button>`;
    };
    const custom = !named && pick !== cur ? A.planPace(pick) : null;
    const sh = A.openSheet(`<p class="para-num">Reading plan</p><h2>Change the length</h2>
      <p class="muted" style="margin:0">Day ${Math.min(T + 1, cur)} of ${cur}, ending ${fmtDate(pc.end, long)}, about ${fmtMin(minutes(pc.perDay))} a day. What you’ve read stays done, and your streak, XP and seals stay. The rest of the plan is spread evenly from today to the new end date${A.S.ccc.on ? ', and the Catechism with it' : ''}.</p>
      ${LENGTHS.map(opt).join('')}
      <label class="field" style="margin-top:16px"><span>Or pick an end date</span><input type="date" id="planend" min="${iso(A.dayDate(min - 1))}" max="${iso(A.dayDate(1095))}" value="${iso(A.dayDate(pick - 1))}"></label>
      ${custom ? `<p class="muted small" style="margin:6px 0 0">${pick} days in all, about ${fmtMin(minutes(custom.perDay))} a day.</p>` : ''}
      <button class="btn block" style="margin-top:16px" data-a="plan-length-go"${pick === cur ? ' disabled' : ''}>${pick === cur ? 'Choose a new length' : named ? `Change to ${named[1]}` : `End on ${fmtDate(A.dayDate(pick - 1), long)}`}</button>`);
    lenPick = pick;
    const inp = sh.querySelector('#planend');
    inp.addEventListener('change', () => { if (!inp.value) return; lenPick = TL.dayDiff(parseISO(P.start), parseISO(inp.value)) + 1; A.actions['plan-length'](FROM_DATE); });
  };
  A.actions['plan-length-go'] = () => {
    const P = A.S.plan; if (!P || !lenPick || lenPick === P.readings.length) return;
    A.respread(lenPick); lenPick = null;
    A.checkBadges();
    const pc = A.planPace();
    A.closeSheet();
    A.toast(`Your plan now ends ${fmtDate(pc.end, { month: 'long', day: 'numeric', year: 'numeric' })}, about ${fmtMin(minutes(pc.perDay))} a day.`);
    A.route();
  };
  A.actions['plan-restart'] = () => { const P = A.S.plan; A.createPlan(P.order, P.days, todayISO()); A.toast('Plan restarted from today.'); A.go('#/today'); };
  A.actions['plan-change'] = () => { A.onb = { step: 1, fromSettings: true }; A.go('#/start'); };

  /* =====================================================================
     ONBOARDING
     ===================================================================== */
  A.views.start = async function (view) {
    const o = (A.onb = A.onb || { step: 0 });
    o.days = o.days || 365; o.order = o.order || 'canonical'; o.start = o.start || todayISO();
    const mark = `<svg class="mark" viewBox="0 0 64 64" aria-hidden="true"><path d="M20 4h24v56l-12-8.6L20 60Z" fill="var(--accent)"/><path d="M32 16v22M24 24h16" stroke="var(--accent-ink)" stroke-width="3" stroke-linecap="round"/></svg>`;
    const wpm = A.S.settings.wpm;
    const steps = [
      () => `${mark}<h1>Tolle Lege</h1><p class="lede">“Take up and read.” A Catholic Bible plan you can finish — in a year, six months, three months or one — with the Catechism, history and maps alongside every day’s reading.</p>
        <p class="muted small" style="margin-top:18px">All 73 books of the Catholic canon in the World English Bible, Catholic Edition. Works offline; your progress stays on this phone.</p>
        ${/iPhone|iPad|iPod/.test(navigator.userAgent) && !(window.navigator.standalone || matchMedia('(display-mode: standalone)').matches) ? '<p class="muted small">On iPhone, add it to your Home Screen first (Share → <b>Add to Home Screen</b>) and start your plan there: the Home Screen app keeps its own copy of your progress.</p>' : ''}
        <div class="foot"><button class="btn block" data-a="onb" data-step="1">Choose a plan</button>${A.S.plan ? '' : '<label class="btn block quiet" style="cursor:pointer">Restore a backup<input type="file" accept=".json,application/json" id="restore0" hidden></label>'}</div>`,
      () => `<p class="step">Step 1 of 3</p><h1 style="font-size:36px">How long?</h1><p class="lede">The whole Bible, divided evenly by reading time.</p>
        ${TL.LENGTHS.map(L => `<button class="choice ${o.days === L.days ? 'on' : ''}" data-a="onb-days" data-d="${L.days}"><span class="r">${fmtMin(Math.round(A.bible.total / L.days / wpm))} a day</span><div class="t">${L.name}</div><div class="s">${L.days} days</div></button>`).join('')}
        <div class="foot"><button class="btn block" data-a="onb" data-step="2">Continue</button><button class="btn block quiet" data-a="onb" data-step="${o.fromSettings ? 'exit' : 0}">Back</button></div>`,
      () => `<p class="step">Step 2 of 3</p><h1 style="font-size:36px">In what order?</h1>
        ${Object.entries(TL.ORDERS).map(([k, O]) => `<button class="choice ${o.order === k ? 'on' : ''}" data-a="onb-order" data-k="${k}"><div class="t">${esc(O.name)}</div><div class="s">${esc(O.blurb)}</div></button>`).join('')}
        <div class="foot"><button class="btn block" data-a="onb" data-step="3">Continue</button><button class="btn block quiet" data-a="onb" data-step="1">Back</button></div>`,
      () => {
        const t = new Date(); const tm = TL.addDays(t, 1); const mon = TL.addDays(t, ((8 - t.getDay()) % 7) || 7);
        const opts = [[iso(t), 'Today'], [iso(tm), 'Tomorrow'], [iso(mon), `Monday, ${fmtDate(mon, { month: 'long', day: 'numeric' })}`]];
        const end = TL.addDays(parseISO(o.start), o.days - 1);
        return `<p class="step">Step 3 of 3</p><h1 style="font-size:36px">When do you start?</h1>
        ${opts.map(([d, l]) => `<button class="choice ${o.start === d ? 'on' : ''}" data-a="onb-start" data-d="${d}"><div class="t">${l}</div></button>`).join('')}
        <label class="field"><span>Or pick a date</span><input type="date" id="onbdate" value="${o.start}"></label>
        <p class="muted" style="margin-top:18px">${esc(TL.ORDERS[o.order].name)}, ${o.days} days, about ${fmtMin(Math.round(A.bible.total / o.days / wpm))} a day. You’ll finish on <b>${fmtDate(end, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}</b>.</p>
        <div class="foot"><button class="btn block" data-a="onb-go">Begin</button><button class="btn block quiet" data-a="onb" data-step="2">Back</button></div>`;
      },
    ];
    view.innerHTML = `<div class="onb fadein">${steps[o.step]()}</div>`;
    const dt = $('#onbdate'); if (dt) dt.addEventListener('change', () => { if (dt.value) { o.start = dt.value; A.route(); } });
    const r0 = $('#restore0'); if (r0) r0.addEventListener('change', e => { const f = e.target.files[0]; if (f) restore(f); });
  };
  A.actions.onb = el => { const st = el.dataset.step; if (st === 'exit') { A.onb = null; return A.go('#/settings'); } A.onb.step = +st; A.route(); };
  A.actions['onb-days'] = el => { A.onb.days = +el.dataset.d; A.route(); };
  A.actions['onb-order'] = el => { A.onb.order = el.dataset.k; A.route(); };
  A.actions['onb-start'] = el => { A.onb.start = el.dataset.d; A.route(); };
  A.actions['onb-go'] = () => {
    const o = A.onb; A.createPlan(o.order, o.days, o.start); A.onb = null;
    A.toast('Your plan is ready.');
    A.go('#/today');
  };

  /* =====================================================================
     IGNATIUS IMPORT (on-device only)
     ===================================================================== */
  // two stores: "ign" holds the imported Bible, "ccc" the imported Catechism
  function idb() {
    return new Promise((res, rej) => {
      const r = indexedDB.open('tolle-lege', 2);
      r.onupgradeneeded = () => { const db = r.result; ['ign', 'ccc'].forEach(s => { if (!db.objectStoreNames.contains(s)) db.createObjectStore(s); }); };
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    });
  }
  async function idbPut(k, v, store = 'ign') { const db = await idb(); return new Promise((res, rej) => { const tx = db.transaction(store, 'readwrite'); tx.objectStore(store).put(v, k); tx.oncomplete = res; tx.onerror = () => rej(tx.error); }); }
  async function idbGet(k, store = 'ign') { const db = await idb(); return new Promise((res, rej) => { const tx = db.transaction(store, 'readonly'); const r = tx.objectStore(store).get(k); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); }
  async function idbClear(store = 'ign') { const db = await idb(); return new Promise((res, rej) => { const tx = db.transaction(store, 'readwrite'); tx.objectStore(store).clear(); tx.oncomplete = res; tx.onerror = () => rej(tx.error); }); }
  const ignCache = {};
  A.ignBook = async id => { if (id in ignCache) return ignCache[id]; try { ignCache[id] = await idbGet(id); } catch (e) { ignCache[id] = null; } return ignCache[id]; };

  async function inflate(entry) {
    if (entry.method === 0) return new TextDecoder().decode(entry.data);
    if (entry.method !== 8) throw new Error('This file uses a kind of compression the importer can’t read.');
    if (typeof DecompressionStream !== 'undefined') {
      try { const ds = new DecompressionStream('deflate-raw'); return await new Response(new Blob([entry.data]).stream().pipeThrough(ds)).text(); } catch (e) { /* fall back */ }
    }
    if (!window.fflate) await new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'lib/fflate.min.js'; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
    return window.fflate.strFromU8(window.fflate.inflateSync(entry.data));
  }
  A.parseDocx = async function (entries) {
    const xml = await inflate(entries['word/document.xml']);
    const styles = entries['word/styles.xml'] ? await inflate(entries['word/styles.xml']) : '';
    const paras = TL.docxParagraphs(xml, TL.docxStyleNames(styles));
    return TL.parseImportedBible(A.bible, paras);
  };

  /* EPUB: read the package's reading order and turn each XHTML page into the same paragraph list the
     Word importer produces, so one set of Bible heuristics handles both. */
  const SKIP_TAGS = new Set(['script', 'style', 'head', 'nav', 'aside', 'svg', 'math', 'img', 'video', 'audio', 'iframe', 'object', 'noscript', 'template', 'button', 'form', 'input', 'select', 'textarea', 'rt', 'rp']);
  const BLOCK_TAGS = new Set(['p', 'div', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'li', 'blockquote', 'section', 'article', 'dd', 'dt', 'td', 'th', 'caption', 'header', 'footer', 'figure', 'figcaption', 'pre', 'address', 'center', 'main', 'body', 'table', 'tr', 'tbody', 'thead', 'tfoot', 'ul', 'ol', 'dl', 'hr']);
  const NOTE_BLOCK = /(^|[\s_-])(fn|ftn|foot|footnotes?|endnotes?|notes?|rearnotes?|annotations?|crossrefs?|xrefs?|cross-?references?)([\s_\d-]|$)/i;
  const VERSE_CLS = /(^|[\s_-])(v|vs|vn|vnum|vno|verse|versenum|verse-?num(ber)?|verseno|sup|super)([\s_\d-]|$)/i;
  const CHAP_CLS = /(^|[\s_-])(chapter|chap|chapnum|chapter-?num(ber)?|cn|drop|dropcap|drop-?cap)([\s_\d-]|$)/i;
  const POEM_CLS = /(^|[\s_-])(poe|poem|poetry|psalm|stanza|line\d*|lines|q\d?|ql\d?|li\d|indent\d*|ind\d*|verse-?line|hang|hanging)([\s_\d-]|$)/i;
  const HEAD_CLS = /(^|[\s_-])(title|heading|head|hdg|book-?title|book-?name|chapter-?(title|head(ing)?)|ch-?head)([\s_\d-]|$)/i;
  // "Back to text" links (or ↩) end every note in many ebooks; Scripture never has them
  const BACK_RE = /^\s*(back(\s+to(\s+the)?\s+(text|verse|reading))?|return(\s+to(\s+the)?\s+text)?|↩\uFE0E?|⤴|↑)\s*\.?\s*$/i;
  const hasBacklink = el => Array.prototype.some.call(el.getElementsByTagName('a'), a => a.getAttribute('href') && BACK_RE.test(a.textContent || ''));
  const NOTES_MARK = { style: 'Heading', size: null, indent: 0, margin: 0, poetic: false, dropCap: false, runs: [{ t: 'Notes', sup: false, bold: true, size: null, rstyle: '' }], text: 'Notes' };
  function epubParagraphs(doc, cssMap) {
    const out = [];
    let cur = null;
    const flush = () => { if (cur && cur.runs.length) { cur.text = cur.runs.map(r => r.t).join(''); if (cur.text.trim()) out.push(cur); } cur = null; };
    const attr = (el, n) => (el.getAttribute && el.getAttribute(n)) || '';
    const etype = el => ((el.getAttributeNS && el.getAttributeNS('http://www.idpf.org/2007/ops', 'type')) || attr(el, 'epub:type')) + ' ' + attr(el, 'role');
    const flagsOf = el => {
      const f = {};
      attr(el, 'class').split(/\s+/).forEach(c => { if (c && cssMap[c]) Object.assign(f, cssMap[c]); });
      const st = attr(el, 'style'); if (st) Object.assign(f, TL.cssFlags(st));
      return f;
    };
    const walk = (node, ctx) => {
      for (let ch = node.firstChild; ch; ch = ch.nextSibling) {
        if (ch.nodeType === 3) {
          const t = ch.nodeValue.replace(/\s+/g, ' ');
          if (!t || (!cur && !t.trim())) continue;
          if (!cur) cur = { style: ctx.blk.style, size: ctx.blk.size || null, indent: 0, margin: ctx.blk.margin || 0, hang: ctx.blk.hang, poetic: ctx.blk.poetic, dropCap: false, runs: [] };
          cur.runs.push({ t, sup: ctx.sup, bold: ctx.bold, italic: ctx.italic, size: ctx.big ? 48 : null, rstyle: ctx.rstyle });
          continue;
        }
        if (ch.nodeType !== 1) continue;
        const tag = (ch.localName || ch.nodeName).toLowerCase();
        if (SKIP_TAGS.has(tag) || /footnotes?|endnotes?|rearnotes?|doc-footnote|doc-endnote|\bnote\b|\bsidebar\b/i.test(etype(ch))) continue;
        const f = flagsOf(ch);
        if (f.hidden) continue;
        const cls = attr(ch, 'class'), id = attr(ch, 'id');
        if (id && /\d[._:-]\d/.test(id)) { // a possible verse anchor, kept as an empty run where it stands
          if (!cur) cur = { style: ctx.blk.style, size: ctx.blk.size || null, indent: 0, margin: ctx.blk.margin || 0, hang: ctx.blk.hang, poetic: ctx.blk.poetic, dropCap: false, runs: [] };
          cur.runs.push({ t: '', anchorId: id });
        }
        if (tag === 'br') { if (cur) { flush(); ctx.blk = Object.assign({}, ctx.blk, { poetic: true }); } continue; }
        if (BLOCK_TAGS.has(tag)) {
          flush();
          if (NOTE_BLOCK.test(cls) || /^(fn|ftn|note|endnote|footnote)/i.test(id)) continue; // a note, not Scripture
          if (tag !== 'body' && tag !== 'div' && tag !== 'section' && hasBacklink(ch)) { out.push(NOTES_MARK); continue; }
          const h = /^h([1-6])$/.exec(tag);
          const lineBreaks = !h && Array.prototype.some.call(ch.childNodes, n => n.nodeType === 1 && (n.localName || '').toLowerCase() === 'br');
          const poetic = POEM_CLS.test(cls) || lineBreaks || ctx.blk.poetic;
          const blk = {
            style: h ? `Heading ${h[1]}` : HEAD_CLS.test(cls) ? 'Heading' : /^Heading/.test(ctx.blk.style) ? ctx.blk.style : poetic ? 'Poetry' : '',
            poetic, size: f.big ? 40 : ctx.blk.size,
            margin: (ctx.blk.margin || 0) + (f.ml || 0) + (tag === 'blockquote' ? 2 : 0), hang: !!(f.hang || ctx.blk.hang),
          };
          walk(ch, Object.assign({}, ctx, { blk, bold: ctx.bold || !!f.bold, italic: ctx.italic || !!f.italic }));
          flush();
          continue;
        }
        const isSup = tag === 'sup' || !!f.sup || VERSE_CLS.test(cls);
        const isChap = !isSup && (CHAP_CLS.test(cls) || !!f.big || !!f.dropcap);
        const href = attr(ch, 'href');
        const noteRef = tag === 'a' && !!href && (/noteref/i.test(etype(ch)) || /(^|[^a-z])(fn|ftn|foot|note|endnote)/i.test(href + ' ' + cls + ' ' + id) || (href.includes('#') && /^\s*([*†‡§¶#]+|[a-z]{1,2})\s*$/i.test(ch.textContent || '')));
        walk(ch, Object.assign({}, ctx, {
          sup: ctx.sup || isSup, bold: ctx.bold || tag === 'b' || tag === 'strong' || !!f.bold, italic: ctx.italic || tag === 'i' || tag === 'em' || !!f.italic,
          big: ctx.big || isChap, rstyle: noteRef ? 'footnote' : isChap ? 'chapter' : ctx.rstyle,
        }));
      }
    };
    walk(doc.body || doc.documentElement, { blk: { style: '', poetic: false, size: null, margin: 0, hang: false }, sup: false, bold: false, italic: false, big: false, rstyle: '' });
    flush();
    return out;
  }
  const parseXml = (s, type) => {
    let d = new DOMParser().parseFromString(s, type);
    if (d.getElementsByTagName('parsererror').length && type !== 'text/html') d = new DOMParser().parseFromString(s, 'text/html');
    return d;
  };
  A.epubToParagraphs = async function (entries) {
    const dec = s => { try { return decodeURIComponent(s); } catch (e) { return s; } };
    const get = async p => { const e = entries[p] || entries[dec(p)]; return e ? inflate(e) : null; };
    const enc = await get('META-INF/encryption.xml');
    if (entries['META-INF/rights.xml'] || (enc && /<(?:enc:)?CipherReference[^>]+URI="[^"]+\.x?html?"/i.test(enc)))
      throw new Error('This EPUB is copy-protected (DRM), so only the app it came from can open it. A DRM-free EPUB or a Word document of the same Bible will import.');
    const container = await get('META-INF/container.xml');
    const opfPath = container && (container.match(/full-path="([^"]+)"/) || [])[1];
    if (!opfPath) throw new Error('This EPUB is missing its table of contents file.');
    const opf = parseXml(await get(opfPath), 'application/xml');
    const base = opfPath.includes('/') ? opfPath.slice(0, opfPath.lastIndexOf('/') + 1) : '';
    const resolve = href => { const parts = (base + href.split('#')[0]).split('/'); const out = []; parts.forEach(p => { if (p === '..') out.pop(); else if (p && p !== '.') out.push(p); }); return dec(out.join('/')); };
    const items = {};
    Array.from(opf.getElementsByTagName('*')).filter(e => e.localName === 'item').forEach(e => { items[e.getAttribute('id')] = { href: resolve(e.getAttribute('href') || ''), type: e.getAttribute('media-type') || '', props: e.getAttribute('properties') || '' }; });
    const spine = Array.from(opf.getElementsByTagName('*')).filter(e => e.localName === 'itemref' && e.getAttribute('linear') !== 'no').map(e => items[e.getAttribute('idref')]).filter(it => it && /html/.test(it.type) && !/\bnav\b/.test(it.props));
    if (!spine.length) throw new Error('This EPUB has no pages to read.');
    let css = '';
    for (const it of Object.values(items)) if (/css/.test(it.type)) css += (await get(it.href)) || '';
    const cssMap = TL.cssClassFlags(css);
    let paras = [];
    for (const it of spine) {
      const src = await get(it.href);
      if (!src) continue;
      paras = paras.concat(epubParagraphs(parseXml(src, 'application/xhtml+xml'), cssMap));
    }
    // Poetry lines sit further left-indented than the book's ordinary paragraphs. The ordinary margin is the one
    // that carries the most text; a hanging indent counts only when it isn't the ordinary style too.
    const wt = {}; let hangChars = 0, all = 0;
    paras.forEach(p => { const k = Math.round(p.margin * 4) / 4; wt[k] = (wt[k] || 0) + p.text.length; all += p.text.length; if (p.hang) hangChars += p.text.length; });
    const normal = paras.length ? +Object.entries(wt).sort((a, b) => b[1] - a[1])[0][0] : 0;
    const hangIsPoetry = hangChars < all * 0.5;
    paras.forEach(p => { p.indent = p.poetic || p.margin > normal + 0.3 || (hangIsPoetry && p.hang) ? 1 : 0; });
    return paras;
  };
  A.parseEpub = async entries => TL.parseImportedBible(A.bible, await A.epubToParagraphs(entries));
  A.parseBibleFile = async function (buf) {
    const entries = TL.zipEntries(buf);
    if (entries['word/document.xml']) return A.parseDocx(entries);
    if (entries['META-INF/container.xml'] || entries.mimetype) return A.parseEpub(entries);
    throw new Error('This file isn’t an EPUB or a .docx Word document.');
  };
  A.importIgnatius = async function (file) {
    A.openSheet(`<h2>Reading your Bible…</h2><div class="spin"></div><p class="muted small" style="text-align:center">${esc(file.name)} — this stays on your phone.</p>`);
    try {
      const res = await A.parseBibleFile(new Uint8Array(await file.arrayBuffer()));
      A.pendingImport = res;
      const rows = A.bible.books.map(bk => {
        const r = res.report.books[bk.id];
        const ok = r && r.chapters >= bk.chapters && r.verses >= r.expectedVerses * 0.9;
        return `<tr><td>${esc(bk.name)}</td><td class="num">${r ? r.chapters : 0}/${bk.chapters}</td><td class="num">${r ? r.verses : 0}</td><td>${ok ? '✓' : r ? 'partial' : '—'}</td></tr>`;
      }).join('');
      const found = Object.keys(res.text).length;
      A.openSheet(`<h2>Found ${found} of 73 books</h2>
        <p class="muted">Check the table, then save. Books that weren’t found keep using the World English Bible, and so does any verse your edition leaves out (it’s marked WEB).</p>
        <div style="max-height:44vh;overflow:auto;margin:10px 0"><table class="table"><tr><th>Book</th><th>Chapters</th><th>Verses</th><th></th></tr>${rows}</table></div>
        <div style="display:flex;gap:8px"><button class="btn" data-a="ign-save" ${found ? '' : 'disabled'}>Save to this phone</button><button class="btn quiet" data-a="close-sheet">Cancel</button></div>
        ${found < 60 ? '<p class="faint small">If most books are missing, the file’s headings may be laid out in an unusual way. An EPUB or Word file with book titles as headings and numbered chapters and verses works best.</p>' : ''}`);
    } catch (e) {
      console.error(e);
      A.openSheet(`<h2>Couldn’t read that file</h2><p class="muted">${esc(e.message)}</p>`);
    }
  };
  A.actions['check-update'] = async el => {
    const label = el.textContent; el.disabled = true; el.textContent = 'Checking…';
    try {
      const reg = 'serviceWorker' in navigator && await navigator.serviceWorker.getRegistration();
      if (!reg) { A.toast('Updates arrive automatically when you open the app online.'); return; }
      await reg.update();
      if (reg.installing || reg.waiting) A.toast('Downloading the update. The app will reload when it’s ready.');
      else A.toast('You have the latest version.');
    } catch (e) { A.toast('Couldn’t check for updates. Are you online?'); }
    finally { el.disabled = false; el.textContent = label; }
  };
  A.actions['ign-save'] = async () => {
    const res = A.pendingImport; if (!res) return;
    const books = {};
    for (const [id, chs] of Object.entries(res.text)) { await idbPut(id, chs); ignCache[id] = chs; books[id] = res.report.books[id]; }
    A.S.ign = { books, at: todayISO() };
    A.S.settings.trans = 'ign';
    A.pendingImport = null; A.save(); A.closeSheet(); A.toast('Ignatius text saved on this phone.'); A.route();
  };
  A.actions['ign-remove'] = async () => { try { await idbClear(); } catch (e) { /* ignore */ } Object.keys(ignCache).forEach(k => delete ignCache[k]); A.S.ign = null; A.S.settings.trans = 'web'; A.save(); A.toast('Imported text removed.'); A.route(); };

  /* =====================================================================
     CATECHISM — the day's paragraphs, and an imported copy kept only on this phone
     ===================================================================== */
  let cccMem, cccLeadMem = {}; // undefined until loaded; null when there's no imported copy
  A.cccParas = async function () {
    if (cccMem !== undefined) return cccMem;
    if (!A.S.cccText) return (cccMem = null);
    let t, lead;
    try { t = await idbGet('text', 'ccc'); lead = await idbGet('lead', 'ccc'); } catch (e) { return null; } // try again next time
    cccMem = t || null; cccLeadMem = lead || {};
    if (!cccMem) { A.S.cccText = null; A.save(); } // not on this phone (a backup restored from another device)
    return cccMem;
  };
  // what stands before a paragraph among its headings (an epigraph, the Creeds, the Ten Commandments), once cccParas has
  // loaded: [how many of the paragraph's outline headings come before it, its text]
  A.cccLead = p => (Array.isArray(cccLeadMem[p]) ? cccLeadMem[p] : null);
  A.importCatechism = async function (file) {
    A.openSheet(`<h2>Reading your Catechism…</h2><div class="spin"></div><p class="muted small" style="text-align:center">${esc(file.name)} — this stays on your phone.</p>`);
    try {
      const entries = TL.zipEntries(new Uint8Array(await file.arrayBuffer()));
      let paras, web = false;
      const pages = Object.keys(entries).filter(n => /\.html?$/i.test(n) && !/(^|\/)(__MACOSX|\.)/.test(n));
      if (entries['word/document.xml']) {
        const xml = await inflate(entries['word/document.xml']);
        const styles = entries['word/styles.xml'] ? await inflate(entries['word/styles.xml']) : '';
        paras = TL.docxParagraphs(xml, TL.docxStyleNames(styles));
      } else if (entries['META-INF/container.xml'] || entries.mimetype) paras = await A.epubToParagraphs(entries);
      else if (pages.length) { paras = await webPagesToParagraphs(entries, pages); web = true; } // the Vatican's pages, saved by the Shortcut
      else throw new Error('This file isn’t an EPUB, a .docx Word document, or a .zip of the Catechism’s web pages.');
      const res = TL.parseCatechism(paras, TL.CCC_TOTAL, A.ccc && A.ccc.toc);
      A.pendingCCC = res;
      const f = res.report.found, miss = res.report.missing;
      if (!f && web && pages.length < 300) { // the Shortcut's archive, without the pages in it
        const err = pages.length === 1 ? ' The one page in it is an error from the website.' : '';
        A.openSheet(`<h2>The pages didn’t download</h2><p class="muted">This file holds ${pages.length} page${pages.length > 1 ? 's' : ''} instead of the Catechism’s 374.${err} Check that the Shortcut’s first step is <b>Get Contents of URL</b> with the list’s link from Settings, and that <b>Split Text</b> splits its contents by New Lines. Then run it again.</p>`);
        return;
      }
      const list = miss.slice(0, 10).map(r => (r[0] === r[1] ? r[0] : `${r[0]}–${r[1]}`)).join(', ');
      A.openSheet(`<h2>Found ${n0(f)} of 2,865 paragraphs</h2>
        <p class="muted">${f >= 2800 ? 'Save it to read each day’s paragraphs here, offline, and to see a paragraph’s text whenever you tap ¶.' : f ? 'Part of the Catechism was found. You can save it; paragraphs that weren’t found open on the website instead.' : 'No numbered Catechism paragraphs were found in this file.'}</p>
        ${f && miss.length ? `<p class="faint small">Not found: ${list}${miss.length > 10 ? '…' : ''}.</p>` : ''}
        ${f ? `<p class="small muted">Paragraph ${Object.keys(res.text)[0]} begins “${esc(snipText(Object.values(res.text)[0], 90))}”</p>` : ''}
        <div style="display:flex;gap:8px;margin-top:12px"><button class="btn" data-a="ccc-save" ${f ? '' : 'disabled'}>Save to this phone</button><button class="btn quiet" data-a="close-sheet">Cancel</button></div>
        ${f && f < 2800 ? '<p class="faint small">An EPUB where each paragraph starts with its number reads best. If yours is laid out differently, the numbers may be in the margin of the page images rather than the text.</p>' : ''}`);
    } catch (e) {
      console.error(e);
      A.openSheet(`<h2>Couldn’t read that file</h2><p class="muted">${esc(e.message)}</p>`);
    }
  };
  // web pages saved into a .zip (the Shortcut's archive): read each page in order, in the character set it declares
  async function inflateBytes(entry) {
    if (entry.method === 0) return entry.data;
    if (entry.method !== 8) throw new Error('This file uses a kind of compression the importer can’t read.');
    if (typeof DecompressionStream !== 'undefined') {
      try { const ds = new DecompressionStream('deflate-raw'); return new Uint8Array(await new Response(new Blob([entry.data]).stream().pipeThrough(ds)).arrayBuffer()); } catch (e) { /* fall back */ }
    }
    if (!window.fflate) await new Promise((res, rej) => { const sc = document.createElement('script'); sc.src = 'lib/fflate.min.js'; sc.onload = res; sc.onerror = rej; document.head.appendChild(sc); });
    return window.fflate.inflateSync(entry.data);
  }
  function decodePage(u8) {
    const head = new TextDecoder('windows-1252').decode(u8.subarray(0, 4096));
    const m = head.match(/charset\s*=\s*["']?([\w-]+)/i);
    let t;
    try { t = new TextDecoder(m ? m[1].toLowerCase() : 'utf-8').decode(u8); } catch (e) { t = new TextDecoder('utf-8').decode(u8); }
    if (!m && (t.match(/\uFFFD/g) || []).length > 3) t = new TextDecoder('windows-1252').decode(u8); // an older page without a declared character set
    return t;
  }
  async function webPagesToParagraphs(entries, names) {
    const num = n => { const m = n.match(/__P([0-9A-Z]+)\.html?$/i); return m ? parseInt(m[1], 36) : null; };
    const idx = n => { const m = n.match(/(?:^|\/)(\d+)\.html?$/i); return m ? +m[1] : null; };
    // Shortcuts names each page after its title, numbering the repeats: "… IntraText.html", "… IntraText-2.html" …
    const dup = n => { const m = n.match(/^(.*?)(?:-(\d+))?\.html?$/i); return m ? { base: m[1], k: m[2] ? +m[2] : 1 } : null; };
    const ds = names.map(dup), sameBase = ds.every(d => d && d.base === ds[0].base) && new Set(ds.map(d => d.k)).size === names.length;
    if (names.every(n => num(n) != null)) names = names.slice().sort((a, b) => num(a) - num(b)); // __P1 … __PAE
    else if (names.every(n => idx(n) != null)) names = names.slice().sort((a, b) => idx(a) - idx(b)); // 1.html, 2.html …
    else if (sameBase) names = names.slice().sort((a, b) => dup(a).k - dup(b).k); // otherwise the archive's order
    let paras = [];
    for (const n of names) {
      const doc = parseXml(decodePage(await inflateBytes(entries[n])), 'text/html');
      // the notes sit at the foot of each page, after a short rule: leave them, and the page's links, out
      const hrs = Array.from(doc.getElementsByTagName('hr'));
      const rule = hrs.find(h => /^\s*30%/.test(h.getAttribute('width') || ''));
      if (rule && doc.body && doc.body.lastChild) { const r = doc.createRange(); r.setStartAfter(rule); r.setEndAfter(doc.body.lastChild); r.deleteContents(); }
      // and the page's heading block (the site's links, the book's title, where the page sits in the book), which ends at a thin plain rule
      const top = hrs.find(h => h !== rule && h.hasAttribute('noshade') && (h.getAttribute('size') || '').trim() === '1' && !h.getAttribute('width'));
      if (top && doc.body && doc.body.firstChild && doc.body.contains(top)) { const r = doc.createRange(); r.setStartBefore(doc.body.firstChild); r.setEndAfter(top); r.deleteContents(); }
      Array.from(doc.querySelectorAll('center')).forEach(c => { if (/Previous|Next|Copyright/.test(c.textContent)) c.remove(); });
      Array.from(doc.querySelectorAll('a[href^="#$"]')).forEach(a => (a.closest('sup') || a).remove()); // note markers in the text
      const css = Array.from(doc.getElementsByTagName('style')).map(x => x.textContent).join('\n');
      paras.push({ style: 'Break', text: '§', runs: [{ t: '§' }] }); // a new page: a paragraph doesn't carry over from the one before
      paras = paras.concat(epubParagraphs(doc, TL.cssClassFlags(css)));
    }
    return paras;
  }
  // the Vatican's Catechism: 374 pages, numbered in base 36 (__P1.HTM … __PAE.HTM)
  A.vaticanPages = () => Array.from({ length: 374 }, (_, i) => `https://www.vatican.va/archive/ENG0015/__P${(i + 1).toString(36).toUpperCase()}.HTM`);
  // the Shortcut reads the page list from this app's site: a copied list can reach Shortcuts as one long address
  A.vaticanListURL = () => new URL('data/vatican-pages.txt', location.href).href;
  A.actions['vat-copy'] = async () => {
    try { await navigator.clipboard.writeText(A.vaticanListURL()); A.toast('Link copied. Paste it into the first Get Contents of URL step.', 3200); }
    catch (e) { A.toast(A.vaticanListURL(), 6000); }
  };
  const snipText = (t, n) => { t = String(t).replace(/\s+/g, ' '); return t.length > n ? t.slice(0, t.lastIndexOf(' ', n)) + '…' : t; };
  A.actions['ccc-save'] = async () => {
    const res = A.pendingCCC; if (!res) return;
    try { await idbPut('text', res.text, 'ccc'); await idbPut('lead', res.lead || {}, 'ccc'); } catch (e) { A.toast(`Couldn’t save on this phone (${e.message}).`); return; }
    cccMem = res.text; cccLeadMem = res.lead || {}; A.S.cccText = { n: res.report.found, at: todayISO() }; A.pendingCCC = null;
    A.save(); A.closeSheet(); A.toast('Catechism saved on this phone.'); A.route();
  };
  A.actions['ccc-remove'] = async () => { try { await idbClear('ccc'); } catch (e) { /* ignore */ } cccMem = null; cccLeadMem = {}; A.S.cccText = null; A.save(); A.toast('Imported Catechism removed.'); A.route(); };

  A.views.ccc = async function (view, args) {
    A.setTop(A.topTitle('Catechism', { back: true }));
    const C = A.S.ccc, P = A.S.plan;
    if (!P || !C.on || !C.plan) {
      view.innerHTML = `<div class="wrap empty fadein"><p>The Catechism isn’t part of your plan yet.</p>${P ? '<button class="btn small" data-a="ccc-on">Add it to my plan</button>' : ''}</div>`;
      return;
    }
    const st = A.planStatus();
    const d = args[0] != null && !isNaN(+args[0]) ? clamp(+args[0], 0, P.readings.length - 1) : clamp(st.T, 0, P.readings.length - 1);
    const left = A.cccPortion(d), rng = left || A.cccDayRange(d);
    const pct = Math.round((C.pos / TL.CCC_TOTAL) * 100);
    if (!rng) {
      view.innerHTML = `<div class="wrap fadein"><p class="eyebrow">Catechism of the Catholic Church</p><h2 class="h-day">${C.pos >= TL.CCC_TOTAL ? 'All 2,865 paragraphs read' : 'Nothing scheduled'}</h2>
        <p class="muted">${C.pos >= TL.CCC_TOTAL ? 'You’ve read the whole Catechism.' : `You’ve read through ¶ ${C.pos}.`}</p><div class="meter"><i style="width:${pct}%"></i></div></div>`;
      return;
    }
    const [a, b] = rng, n = b - a + 1;
    const T = A.S.cccText ? await A.cccParas() : null;
    const crumbs = A.cccHeads(a, a).map(t => A.cleanTitle(t[1])).filter(Boolean);
    let body = '';
    if (T) {
      for (let p = a; p <= b; p++) {
        const heads = A.ccc.toc.filter(t => t[2] === p && t[0] >= 1).sort((x, y) => x[0] - y[0]), L = A.cccLead(p);
        heads.forEach((t, i) => { if (L && i === L[0]) body += A.cccLeadHTML(L[1]); body += `<p class="ccc-head l${t[0]}">${esc(t[1])}</p>`; });
        if (L && L[0] >= heads.length) body += A.cccLeadHTML(L[1]);
        body += `<div class="para" id="cp${p}">${T[p] ? A.cccParaHTML(p, T[p]) : `<p><span class="ccc-n">${p}</span> <button class="linkish" data-a="open-link" data-ccc="1" data-href="${esc(A.cccLink(p))}">Not in your copy — read it online</button></p>`}${A.cccRefsHTML(p)}</div>`;
      }
      body = `<div class="ccc-text">${body}</div>`;
    } else {
      // headings in this portion, and the website's pages that hold it
      const rows = A.ccc.toc.filter(t => t[0] <= 6 && t[2] >= a && t[2] <= b).sort((x, y) => x[2] - y[2] || x[0] - y[0]);
      const pages = [];
      for (let p = a; p <= b; p++) { const pg = A.cccPath(p).page || 'prologue.htm'; const l = pages[pages.length - 1]; if (l && l.pg === pg) l.b = p; else pages.push({ pg, a: p, b: p }); }
      body = `${rows.length ? `<div class="ccc-map">${rows.map(t => `<div class="row l${t[0]}"><span class="n">¶ ${t[2]}${t[3] > t[2] ? `–${Math.min(t[3], b)}` : ''}</span><span class="h">${esc(A.cleanTitle(t[1]) || t[1])}</span></div>`).join('')}</div>` : ''}
        <div style="display:grid;gap:8px;margin-top:16px">${pages.map(g => `<button class="btn block ${pages.length > 1 ? 'ghost' : ''}" data-a="open-link" data-ccc="1" data-href="${esc(`${A.ccc.base}${g.pg}#${g.a}`)}">Read ¶ ${g.a}${g.b > g.a ? `–${g.b}` : ''} online ${A.I.ext.replace('<svg', '<svg width="18" height="18"')}</button>`).join('')}</div>
        <p class="faint small" style="margin-top:10px">Opens the text on scborromeo.org (internet needed). If you have the Catechism as an ebook, <a href="#/settings">import it in Settings</a> to read it here, offline.</p>`;
      // the Scripture these paragraphs cite, paragraph by paragraph
      const cited = []; for (let p = a; p <= b; p++) { const r = A.cccRefsHTML(p); if (r) cited.push(`<div class="row"><span class="n">¶ ${p}</span><span class="h">${r}</span></div>`); }
      if (cited.length) body += `<p class="h3" style="margin-top:26px">Scripture cited</p><div class="ccc-map cited">${cited.join('')}</div>`;
    }
    view.innerHTML = `<div class="progressbar" id="pbar"></div><div class="reader fadein">
      <p class="eyebrow">Day ${d + 1} · Catechism of the Catholic Church</p>
      <h2 class="h-day">¶ ${a}${n > 1 ? `–${b}` : ''}</h2>
      <p class="muted small" style="margin:6px 0 0">${crumbs.map(esc).join(' · ')}</p>
      <p class="faint small" style="margin:4px 0 18px">${n} paragraph${n > 1 ? 's' : ''} · about ${fmtMin(minutes(A.cccWords(n)))} · ${pct}% of the Catechism read</p>
      ${body}
      <div class="ccc-done">${left ? `<button class="btn" data-a="ccc-read" data-to="${b}">Mark ¶ ${a}${n > 1 ? `–${b}` : ''} read</button><p>Adds ${n} paragraph${n > 1 ? 's' : ''} to your Catechism progress.</p>`
        : `<p>${A.I.check.replace('<svg', '<svg width="16" height="16" style="vertical-align:-3px"')} Read. You’re through ¶ ${C.pos}.</p>`}</div></div>`;
    A.scrollBar();
  };
  A.actions['ccc-read'] = async el => {
    const to = +el.dataset.to; el.disabled = true;
    const n = A.cccMarkRead(to);
    await A.stamp(`Catechism through ¶ ${to}`, '¶');
    A.checkBadges();
    if (n) A.toast(`+${n} XP`);
    A.go('#/today');
  };
})();
