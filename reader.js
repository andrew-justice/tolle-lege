/* Tolle Lege — reader, verse actions, footnotes, and the daily quiz. */
(function () {
  'use strict';
  const A = window.A, TL = window.TL;
  const { $, $$, esc, clamp } = A;

  const HEADS = { d: 'd', s1: 'head', s2: 'head', ms1: 'head', qa: 'head', cl: 'head', sp: 'sp' };
  const fn = s => s.replace(/<f>(\d+)<\/f>/g, '<f data-n="$1"></f>');

  A.citedSet = function (a, b) {
    const set = new Set();
    if (!A.S.settings.cccMarks) return set;
    A.cccFor(a, b).forEach(c => { for (let s = Math.max(a, c[1]); s <= Math.min(b, c[2]); s++) set.add(s); });
    return set;
  };

  // an insight's tag, set before the paragraph where its passage begins
  const insightTag = idx => { const p = A.study.passages[idx]; return `<button class="insight-tag" data-a="insight" data-i="${idx}"><b>Insight</b> — ${esc(p.t)}<span>${esc(p.i.length > 120 ? p.i.slice(0, p.i.lastIndexOf(' ', 115)) + '…' : p.i)}</span></button>`; };

  A.renderChapter = function (bk, data, c, opt = {}) {
    const ch = data.ch[c - 1];
    const base = A.bible.chStart[bk.index][c - 1];
    const nv = ch.v.length;
    const from = opt.from != null ? opt.from : 0, to = opt.to != null ? opt.to : nv - 1;
    const lab = si => (ch.n ? ch.n[si] : String(si + 1));
    const br = {};
    ch.l.forEach(e => { (br[e[0]] = br[e[0]] || []).push(e); });
    const cited = A.citedSet(base + from, base + to);
    // insights: insert before the paragraph that contains their first verse
    const insAt = {};
    if (opt.insights !== false) {
      A.study.passages.forEach((p, idx) => {
        if (p.r[0] < base + from || p.r[0] > base + to) return;
        let si = p.r[0] - base;
        while (si > from && !(br[si] || []).some(e => e[1] === 0 && !HEADS[e[2]])) si--;
        (insAt[si] = insAt[si] || []).push(idx);
      });
    }
    let h = '';
    let pOpen = false;
    const closeP = () => { if (pOpen) h += '</p>'; pOpen = false; };
    const openP = typ => { closeP(); const t = typ.replace('+', ''); h += `<p class="${t}${typ.endsWith('+') ? ' gap' : ''}">`; pOpen = true; };
    // title
    if (opt.title !== false) {
      const partial = from > 0 || to < nv - 1;
      const rng = partial ? `${lab(from).split('-')[0]}–${lab(to).split('-').pop()}` : '';
      if (bk.chapters === 1) h += `<div class="ch-title"><span class="nm">${esc(bk.name)}</span>${partial ? `<span class="bk">verses ${rng}</span>` : ''}</div>`;
      else h += `<div class="ch-title"><span class="n">${c}</span><span class="bk">${bk.id === 'PSA' ? 'Psalm' : esc(bk.name)}${partial ? `, verses ${rng}` : ''}</span></div>`;
    }
    if (c === 1 && from === 0 && opt.intro !== false) h += A.introCard(bk, data);
    if (c === 1 && from === 0 && data.pro) {
      h += `<p class="head">${data.proTitle || 'Prologue'}</p>` + data.pro.map(p => `<p class="m">${p}</p>`).join('') + '<p class="head">The book</p>';
    }
    for (let si = from; si <= to; si++) {
      const raw = ch.v[si];
      const slot = base + si;
      const entries = br[si] || [];
      if (insAt[si]) { closeP(); insAt[si].forEach(idx => { h += insightTag(idx); }); }
      entries.filter(e => e[1] === 0).forEach(e => {
        if (HEADS[e[2]]) { closeP(); h += `<p class="${HEADS[e[2]]}">${fn(e[3] || '')}</p>`; }
        else openP(e[2]);
      });
      if (!pOpen) openP(si === from ? 'p first' : 'm');
      const cls = ['vs'];
      if (cited.has(slot)) cls.push('c');
      if (A.S.notes[slot]) cls.push('nt');
      if (A.S.hl[slot]) cls.push('h' + A.S.hl[slot]);
      const open = first => `<span class="${cls.join(' ')}" data-s="${slot}">${first ? `<span class="v">${lab(si)}</span>` : ''}`;
      let pos = 0;
      h += open(true);
      entries.filter(e => e[1] > 0).forEach(e => {
        h += fn(raw.slice(pos, e[1])) + '</span>';
        pos = e[1];
        openP(e[2]);
        h += open(false);
      });
      h += fn(raw.slice(pos)) + '</span> ';
    }
    closeP();
    return h;
  };

  A.introCard = function (bk, data) {
    const b = A.study.books[bk.id]; if (!b) return '';
    const key = b.k ? `<p><b>Key verse:</b> <a href="#/read/${bk.id}/${A.bible.slotChap[b.k[0]]}/${A.bible.firstVerseNum(b.k[0])}">${esc(A.ref(b.k[0], b.k[1]))}</a></p>` : '';
    return `<details class="intro-card"><summary>About ${esc(bk.name)} <span class="faint small">${esc(bk.cat)}</span></summary>
      <p>${esc(b.s)}</p><p class="small"><b>Written:</b> ${esc(b.who)}</p>
      <ul>${b.o.map(([l, r]) => `<li>${esc(l)} <span class="faint">(${esc(r)})</span></li>`).join('')}</ul>
      ${key}<p><b>Look for:</b> ${esc(b.look)}</p>${data && data.note ? `<p class="small faint">Translator’s note: ${data.note.join(' ')}</p>` : ''}
      <p><a href="#/explore/books/${bk.id}">More about ${esc(bk.name)}</a></p></details>`;
  };

  /* ---------------- Ignatius (imported) ---------------- */
  A.ignHas = id => !!(A.S.ign && A.S.ign.books && A.S.ign.books[id]);
  A.useIgn = id => A.S.settings.trans === 'ign' && A.ignHas(id);
  // Imported text: "¶" starts a paragraph, "\u0002" marks poetry (lines split on "\n"), and a heading
  // between \u0001 marks (a psalm superscription) comes before the verse.
  // Imported text: "¶" starts a paragraph, "\u0002" marks poetry (lines split on "\n"), and a heading
  // between \u0001 marks (a psalm superscription) comes before the verse. Verses the import didn't find are
  // filled from the World English Bible (opt.web) and marked, so a chapter never has silent gaps.
  A.renderIgnChapter = function (bk, chapterObj, c, opt = {}) {
    const [ca, cb] = A.bible.chapterSlots(bk.index, c);
    const lo = opt.fromV || 1, hi = opt.toV || 999;
    const webCh = opt.web && opt.web.ch[c - 1];
    const cited = A.citedSet(ca, cb);
    // verse numbers to show: the imported ones in range, plus any the built-in text has there, plus (at a
    // chapter's edges) imported verses outside the built-in numbering
    const imp = Object.keys(chapterObj || {}).map(Number);
    const webNums = []; for (let s = ca; s <= cb; s++) webNums.push([A.bible.firstVerseNum(s), s]);
    const webMax = webNums.length ? webNums[webNums.length - 1][0] : 0;
    const want = new Set(imp.filter(v => (v >= lo && v <= hi) || (opt.toV == null && opt.fromV == null) || (hi >= webMax && v > webMax) || (lo <= 1 && v < 1)));
    if (webCh) webNums.forEach(([v]) => { if (v >= lo && v <= hi) want.add(v); });
    // verses printed together with the one before ("7, 8"), or whose number was lost so that their text
    // ran into it (the verse before is as long as both together in the built-in text): one label, "7–8"
    const joined = {}, upto = {};
    const webLen = v => { const wn = webNums.find(x => x[0] === v); return wn && webCh ? TL.plain(webCh.v[wn[1] - ca] || '').length : 0; };
    const all = [...new Set([...imp, ...webNums.map(x => x[0])])].sort((a, b) => a - b);
    all.forEach(v => {
      const t = chapterObj[v];
      if (t !== '\u0003' && t != null) return;
      let b = v - 1; while (b > 0 && (joined[b] || chapterObj[b] === '\u0003')) b = joined[b] || b - 1;
      if (chapterObj[b] == null || chapterObj[b] === '\u0003') return;
      if (t == null) {
        let sum = 0; for (let x = b; x <= v; x++) sum += webLen(x);
        const have = TL.ignPlain(chapterObj[b]).length, own = webLen(b);
        if (!own || !webLen(v) || have < own * 1.3 || have < sum * 0.75) return;
      }
      joined[v] = b; upto[b] = v;
    });
    [...want].forEach(v => { if (joined[v]) want.add(joined[v]); }); // a passage starting inside a joined verse shows all of it
    const vs = [...want].sort((a, b) => a - b);
    const shown = vs.filter(v => !joined[v] && (chapterObj[v] != null || webNums.some(x => x[0] === v)));
    const partial = shown.length > 0 && ((opt.fromV != null && opt.fromV > 1) || (opt.toV != null && opt.toV < webMax));
    const rng = partial ? `verses ${shown[0]}–${upto[shown[shown.length - 1]] || shown[shown.length - 1]}` : '';
    let h = bk.chapters === 1
      ? `<div class="ch-title"><span class="nm">${esc(bk.name)}</span><span class="bk">${rng ? rng + ' — ' : ''}RSV-2CE</span></div>`
      : `<div class="ch-title"><span class="n">${c}</span><span class="bk">${bk.id === 'PSA' ? 'Psalm' : esc(bk.name)}${rng ? ', ' + rng : ''} — RSV-2CE</span></div>`;
    const atStart = c === 1 && (!shown.length || shown[0] <= 1);
    if (atStart && opt.intro !== false) h += A.introCard(bk, null);
    if (atStart && opt.pro && opt.pro.length) h += `<p class="head">The Prologue</p>${opt.pro.map(t => `<p class="m">${esc(t)}</p>`).join('')}<p class="head">The book</p>`;
    // insights: before the paragraph that holds their passage's first verse
    const insAt = {};
    if (opt.insights !== false && shown.length) {
      const starts = v => { const t = chapterObj[v]; return typeof t === 'string' && /^(¶|\u0002?\u0001)/.test(t); };
      A.study.passages.forEach((p, idx) => {
        if (p.r[0] < ca || p.r[0] > cb) return;
        let v = A.bible.firstVerseNum(p.r[0]);
        if (v < shown[0] || v > shown[shown.length - 1]) return;
        if (joined[v]) v = joined[v];
        while (v > shown[0] && !starts(v)) v--;
        while (!shown.includes(v) && v < shown[shown.length - 1]) v++;
        (insAt[v] = insAt[v] || []).push(idx);
      });
    }
    let open = false, firstP = true;
    const close = () => { if (open) h += '</p>'; open = false; };
    const openP = cls => { close(); h += `<p class="${cls}">`; open = true; };
    vs.forEach(v => {
      if (insAt[v]) { close(); insAt[v].forEach(idx => { h += insightTag(idx); }); }
      const slot = A.bible.slotOf(bk.index, c, v);
      const cls = ['vs']; if (slot != null && cited.has(slot)) cls.push('c'); if (slot != null && A.S.hl[slot]) cls.push('h' + A.S.hl[slot]); if (slot != null && A.S.notes[slot]) cls.push('nt');
      if (joined[v]) return;
      if (chapterObj[v] == null) { // not in the import: the World English Bible's verse, marked
        const wn = webNums.find(x => x[0] === v); if (!wn || !webCh) return;
        if (!open) { openP(firstP ? 'p first' : 'p'); firstP = false; }
        h += `<span class="${cls.join(' ')} fill" data-s="${wn[1]}" title="From the World English Bible"><span class="v">${v}</span><span class="fill-tag">WEB</span>${esc(TL.plain(webCh.v[wn[1] - ca]))}</span> `;
        return;
      }
      const m = String(chapterObj[v]).match(/^(¶?)(\u0002?)(?:\u0001([^\u0001]*)\u0001)?([\s\S]*)$/);
      const para = !!m[1], poem = !!m[2], head = m[3], body = m[4];
      const span = (t, num) => `<span class="${cls.join(' ')}" ${slot != null ? `data-s="${slot}"` : ''} data-ign="${v}">${num ? `<span class="v">${upto[v] ? `${v}–${upto[v]}` : v}</span>` : ''}${esc(t)}</span> `;
      if (head) { close(); h += `<p class="d">${esc(head)}</p>`; firstP = true; }
      if (poem) {
        body.split('\n').forEach((line, i) => { openP(i === 0 ? 'q1' : 'q2'); h += span(line, i === 0); });
        close(); firstP = false;
        return;
      }
      if (!open || para) { openP(firstP ? 'p first' : 'p'); firstP = false; }
      h += span(body, true);
    });
    close();
    return h;
  };

  /* =====================================================================
     READ view
     ===================================================================== */
  A.views.read = async function (view, args) {
    document.body.classList.toggle('red', !!A.S.settings.red);
    if (!args.length) {
      const L = A.S.last;
      if (L && L.day != null && A.S.plan) return A.go(`#/read/day/${L.day}`);
      if (L && L.b) return A.go(`#/read/${L.b}/${L.c}`);
      return A.go('#/read/GEN/1');
    }
    if (args[0] === 'day') return readDay(view, +args[1], args[2] != null ? +args[2] : null);
    const bk = A.bible.byId[args[0]] || A.bible.books[0];
    const c = clamp(+args[1] || 1, 1, bk.chapters);
    const v = args[2] != null ? +args[2] : null;
    return readChapter(view, bk, c, v);
  };

  function topReader(title, extra = '') {
    const tr = A.S.ign && A.S.ign.books && Object.keys(A.S.ign.books).length
      ? `<button class="pill-btn ${A.S.settings.trans === 'ign' ? 'on' : ''}" data-a="trans">${A.S.settings.trans === 'ign' ? 'RSV-2CE' : 'WEB'}</button>` : '';
    A.setTop(`<h1>${title}</h1>${extra}${tr}<button class="icon-btn" data-a="textsize" aria-label="Text settings">${A.I.text}</button>`);
  }

  async function readChapter(view, bk, c, v) {
    A.S.last = { b: bk.id, c }; A.save();
    topReader(`<button data-a="picker">${esc(bk.id === 'PSA' ? 'Psalm' : bk.name)} ${bk.chapters > 1 ? c : ''} ${A.I.caret}</button>`);
    const data = await A.bookText(bk.id);
    let body;
    if (A.useIgn(bk.id)) {
      const ig = await A.ignBook(bk.id);
      body = ig && ig[c] ? A.renderIgnChapter(bk, ig[c], c, { web: data, pro: ig[0] && ig[0].p }) : `<p class="faint small">This chapter wasn’t found in your imported Ignatius text; showing the World English Bible.</p>${A.renderChapter(bk, data, c)}`;
    } else body = A.renderChapter(bk, data, c);
    const [a, b] = A.bible.chapterSlots(bk.index, c);
    const longCites = A.S.settings.cccMarks ? [...new Set(A.ccc.cites.filter(x => x[1] <= b && x[2] >= a && (x[4] || x[2] - x[1] > 14)).map(x => x[0]))] : [];
    const read = A.chapterRead(bk.index, c);
    const prev = c > 1 ? `#/read/${bk.id}/${c - 1}` : bk.index > 0 ? `#/read/${A.bible.books[bk.index - 1].id}/${A.bible.books[bk.index - 1].chapters}` : null;
    const next = c < bk.chapters ? `#/read/${bk.id}/${c + 1}` : bk.index < 72 ? `#/read/${A.bible.books[bk.index + 1].id}/1` : null;
    view.innerHTML = `<div class="reader fadein"><div class="chapter scripture">${body}</div>
      ${A.fathersLink(bk, c)}
      ${longCites.length ? `<p class="ch-cites">The Catechism cites this whole passage in ${longCites.slice(0, 8).map(p => `<button class="linkish" data-a="ccc-open" data-p="${p}">¶ ${p}</button>`).join(', ')}.</p>` : ''}
      <div class="ch-foot">
        ${prev ? `<a class="icon-btn" href="${prev}" aria-label="Previous chapter">${A.I.prev}</a>` : '<span></span>'}
        <button class="btn ${read ? 'quiet' : ''} small" data-a="mark-ch" data-b="${bk.index}" data-c="${c}">${read ? `${A.I.check.replace('<svg', '<svg width="16" height="16"')} Read` : 'Mark chapter read'}</button>
        ${next ? `<a class="icon-btn" href="${next}" aria-label="Next chapter">${A.I.next}</a>` : '<span></span>'}
      </div></div>`;
    if (v) { const el = view.querySelector(`.vs[data-s="${A.bible.slotOf(bk.index, c, v)}"]`); if (el) { el.scrollIntoView({ block: 'center' }); flash(el.dataset.s); } }
  }
  function flash(slot) { $$(`.vs[data-s="${slot}"]`).forEach(e => { e.classList.add('sel'); setTimeout(() => e.classList.remove('sel'), 1800); }); }

  A.actions['mark-ch'] = el => {
    const bi = +el.dataset.b, c = +el.dataset.c;
    if (A.chapterRead(bi, c)) { A.unmarkChapter(bi, c); A.save(); A.route(); return; }
    const [a, b] = A.bible.chapterSlots(bi, c);
    A.markRead(a, b);
    A.save();
    A.checkBadges();
    if (A.pendingBook) { const bk = A.pendingBook; A.pendingBook = null; A.stamp(`${bk.name} finished`, bk.short.length <= 4 ? bk.short : bk.id); }
    else A.toast('Chapter marked read.');
    A.route();
  };

  async function readDay(view, d, segIdx) {
    const P = A.S.plan;
    if (!P || !P.readings[d]) return A.go('#/today');
    A.S.last = { day: d }; A.save();
    const segs = A.daySegs(d);
    topReader(`<button data-a="go-today" data-d="${d}">Day ${d + 1} ${A.I.caret}</button>`);
    let h = '';
    for (let k = 0; k < segs.length; k++) {
      const s = segs[k];
      h += `<p class="seg-head" id="seg${k}">${esc(segs.length > 1 ? A.trackName(s.t) + ' — ' : '')}${esc(A.segLabel(s))}</p>`;
      for (const [a, b] of s.runs) {
        let x = a;
        while (x <= b) {
          const bi = A.bible.slotBook[x], c = A.bible.slotChap[x];
          const bk = A.bible.books[bi];
          const [ca, cb] = A.bible.chapterSlots(bi, c);
          const e = Math.min(b, cb);
          const data = await A.bookText(bk.id);
          if (A.useIgn(bk.id)) {
            const ig = await A.ignBook(bk.id);
            if (ig && ig[c]) h += `<div class="chapter scripture">${A.renderIgnChapter(bk, ig[c], c, { fromV: A.bible.firstVerseNum(x), toV: A.bible.lastVerseNum(e), web: data, pro: ig[0] && ig[0].p })}</div>`;
            else h += `<div class="chapter scripture">${A.renderChapter(bk, data, c, { from: x - ca, to: e - ca })}</div>`;
          } else h += `<div class="chapter scripture">${A.renderChapter(bk, data, c, { from: x - ca, to: e - ca })}</div>`;
          h += A.fathersLink(bk, c, A.bible.firstVerseNum(x), A.bible.lastVerseNum(e), x === ca && e === cb);
          x = e + 1;
        }
      }
    }
    const done = !!A.S.done[d];
    h += `<div class="done-zone">${done
      ? `<button class="btn ghost" data-a="quiz" data-d="${d}">Take today’s questions</button><p>Day ${d + 1} completed ${A.S.done[d] === A.todayISO() ? 'today' : 'on ' + A.fmtDate(A.parseISO(A.S.done[d]), { month: 'long', day: 'numeric' })}.</p>`
      : `<button class="btn" data-a="complete" data-d="${d}">Complete day ${d + 1}</button><p>Marks today’s reading as read and opens three questions.</p>`}</div>`;
    view.innerHTML = `<div class="progressbar" id="pbar"></div><div class="reader fadein">${h}</div>`;
    if (segIdx != null && segIdx > 0) { const el = $(`#seg${segIdx}`); if (el) el.scrollIntoView(); }
    const bar = $('#pbar');
    const onScroll = () => { if (!document.body.contains(bar)) { window.removeEventListener('scroll', onScroll); return; } const max = document.documentElement.scrollHeight - innerHeight; bar.style.width = `${max > 0 ? clamp(scrollY / max, 0, 1) * 100 : 100}%`; };
    window.addEventListener('scroll', onScroll, { passive: true });
  }
  A.actions['go-today'] = el => A.go(`#/today/${el.dataset.d}`);
  A.actions.complete = async el => { const d = +el.dataset.d; el.disabled = true; await A.completeDay(d); A.route(); };
  A.actions.quiz = el => A.openQuiz(+el.dataset.d);
  A.actions['quiz-done'] = () => { A.closeSheet(); A.go('#/today'); };
  A.actions.trans = () => { A.S.settings.trans = A.S.settings.trans === 'ign' ? 'web' : 'ign'; A.save(); A.route(); };

  /* ---------------- text settings ---------------- */
  A.actions.textsize = () => {
    const s = A.S.settings;
    A.openSheet(`<h2>Text</h2>
      <label class="field"><span>Size — <b id="fsv">${s.fs}px</b></span><input class="slider" type="range" min="15" max="28" step="1" value="${s.fs}" id="fsr"></label>
      <div style="margin-top:10px">
        ${tgl('vnums', 'Verse numbers', s.vnums)}${tgl('notes', 'Translator’s notes (†)', s.notes)}${tgl('cccMarks', 'Catechism marks (¶)', s.cccMarks)}${tgl('red', 'Words of Jesus in red', s.red)}
      </div>
      <p class="small muted" style="margin:16px 0 8px">Theme</p><div id="theme-pick-r"></div>`);
    A.mountThemePicker($('#theme-pick-r'), { compact: true });
    const r = $('#fsr');
    r.addEventListener('input', () => { s.fs = +r.value; $('#fsv').textContent = s.fs + 'px'; A.applyTheme(); A.save(); });
    $$('#sheet input[type=checkbox][name]').forEach(cb => cb.addEventListener('change', () => { s[cb.name] = cb.checked; A.save(); A.applyTheme(); A.needsRerender = true; }));
    A.sheetOnClose = () => { if (A.needsRerender) { A.needsRerender = false; A.route(); } };
  };
  const tgl = (name, label, on) => `<label class="toggle"><span>${label}</span><input type="checkbox" name="${name}" ${on ? 'checked' : ''}></label>`;
  A.tgl = tgl;

  /* ---------------- book / chapter picker ---------------- */
  A.actions.picker = () => {
    const grp = t => A.bible.books.filter(b => b.t === t).map(b => `<button class="chip ${A.bookRead(b.index) ? 'on' : 'out'}" data-a="pick-book" data-b="${b.id}">${esc(b.short)}</button>`).join('');
    A.openSheet(`<h2>Books</h2><p class="small muted" style="margin:10px 0 4px">Old Testament</p><div class="chips">${grp('OT')}</div><p class="small muted" style="margin:16px 0 4px">New Testament</p><div class="chips">${grp('NT')}</div>`);
  };
  A.actions['pick-book'] = el => {
    const bk = A.bible.byId[el.dataset.b];
    if (bk.chapters === 1) { A.closeSheet(); return A.go(`#/read/${bk.id}/1`); }
    const sh = $('#sheet');
    sh.querySelector('h2').textContent = bk.name;
    sh.querySelectorAll('.chips, p.small').forEach(e => e.remove());
    sh.insertAdjacentHTML('beforeend', `<div class="bookgrid">${Array.from({ length: bk.chapters }, (_, i) => `<a href="#/read/${bk.id}/${i + 1}" class="${A.chapterRead(bk.index, i + 1) ? 'done' : ''}">${i + 1}</a>`).join('')}</div>`);
  };

  /* ---------------- verse taps ---------------- */
  document.addEventListener('click', async e => {
    const f = e.target.closest('.scripture f');
    if (f) { e.stopPropagation(); e.preventDefault(); return showNote(f); }
    const vs = e.target.closest('.scripture .vs');
    if (vs && !e.target.closest('a,button')) { const s = +vs.dataset.s; if (!isNaN(s) && vs.dataset.s != null) openVerse(s, vs); }
  });
  async function showNote(f) {
    const vs = f.closest('.vs');
    const slot = vs ? +vs.dataset.s : null;
    const n = +f.dataset.n;
    let s = slot;
    if (s == null || isNaN(s)) { const next = f.closest('p').nextElementSibling; const v = next && next.querySelector('.vs'); s = v ? +v.dataset.s : null; }
    if (s == null) return;
    const bk = A.bible.books[A.bible.slotBook[s]];
    const data = await A.bookText(bk.id);
    const ch = data.ch[A.bible.slotChap[s] - 1];
    const note = ch.f && ch.f[n];
    if (!note) return;
    const isX = note[2] === 'x';
    const refs = isX ? note[1].split(/;\s*/).map(r => { const pr = A.bible.parseRef(r.replace(/&amp;/g, '&')); return pr ? `<a class="chip out" href="#/read/${pr.book.id}/${pr.c}/${A.bible.firstVerseNum(pr.a)}">${esc(r)}</a>` : `<span class="chip out">${esc(r)}</span>`; }).join('') : '';
    A.openSheet(`<p class="para-num">${esc(A.ref(s))}</p><h2>${isX ? 'Cross-reference' : 'Translator’s note'}</h2>${isX ? `<div class="chips">${refs}</div>` : `<p class="serif" style="font-size:18px;line-height:1.5">${note[1]}</p>`}
      ${/\b(NU|TR|MT)\b/.test(note[1]) ? '<p class="faint small">NU: the critical Greek text used by most modern Bibles. TR: the Textus Receptus. MT: the Majority Text this translation follows.</p>' : ''}`);
  }

  async function openVerse(s, el) {
    $$('.vs.sel').forEach(x => x.classList.remove('sel'));
    $$(`.vs[data-s="${s}"]`).forEach(x => x.classList.add('sel'));
    const ignV = el.dataset.ign;
    let text;
    if (ignV) { const ig = await A.ignBook(A.bible.books[A.bible.slotBook[s]].id); const raw = ig && ig[A.bible.slotChap[s]] && ig[A.bible.slotChap[s]][ignV]; text = raw ? TL.ignPlain(raw) : el.textContent.replace(/^\d+/, '').trim(); }
    else text = await A.slotPlain(s);
    const ref = A.ref(s);
    const cites = A.ccc.cites.filter(c => c[1] <= s && c[2] >= s && !c[4]).sort((x, y) => x[3] - y[3] || x[0] - y[0]);
    const hl = A.S.hl[s] || 0;
    const marked = A.S.marks.includes(s);
    const igCompare = A.ignHas(A.bible.books[A.bible.slotBook[s]].id);
    A.openSheet(`<p class="para-num">${esc(ref)}${ignV ? ' · RSV-2CE' : ''}</p>
      <p class="verse-quote">${esc(text)}</p>
      <div class="swatches">${[0, 1, 2, 3, 4].map(i => `<button class="s${i} ${hl === i ? 'on' : ''}" data-a="hl" data-s="${s}" data-c="${i}" aria-label="${i ? 'Highlight color ' + i : 'No highlight'}"></button>`).join('')}</div>
      <div class="actions">
        <button data-a="v-copy" data-s="${s}">${A.I.copy}Copy</button>
        <button data-a="v-note" data-s="${s}">${A.I.note}${A.S.notes[s] ? 'Edit note' : 'Note'}</button>
        <button data-a="v-mark" data-s="${s}">${A.I.mark}${marked ? 'Saved' : 'Save'}</button>
        ${igCompare ? `<button data-a="v-compare" data-s="${s}">${A.I.compare}Compare</button>` : `<button data-a="v-share" data-s="${s}">${A.I.share}Share</button>`}
      </div>
      ${A.S.notes[s] ? `<div class="block"><p class="meta">Your note</p><p style="color:var(--ink);white-space:pre-wrap">${esc(A.S.notes[s])}</p></div>` : ''}
      ${cites.length ? `<p class="small muted" style="margin:12px 0 0">Cited in the Catechism</p><div class="chips">${[...new Set(cites.map(c => c[0]))].map(p => `<button class="chip out" data-a="ccc-open" data-p="${p}">¶ ${p}</button>`).join('')}</div>` : ''}
      <div id="fv-mini" data-s="${s}"></div>`,
      { onClose: () => $$('.vs.sel').forEach(x => x.classList.remove('sel')) });
    A.verseText = text;
    fathersOnVerse(s, ignV ? +ignV : null);
  }
  A.actions.hl = el => {
    const s = +el.dataset.s, c = +el.dataset.c;
    if (c) A.S.hl[s] = c; else delete A.S.hl[s];
    A.save();
    $$(`.vs[data-s="${s}"]`).forEach(x => { x.classList.remove('h1', 'h2', 'h3', 'h4'); if (c) x.classList.add('h' + c); });
    $$('#sheet .swatches button').forEach(b => b.classList.toggle('on', b === el));
  };
  A.actions['v-copy'] = async el => {
    const s = +el.dataset.s; const t = `“${A.verseText}” — ${A.ref(s)} (${A.S.settings.trans === 'ign' ? 'RSV-2CE' : 'WEB'})`;
    try { await navigator.clipboard.writeText(t); A.toast('Copied.'); } catch (e) { A.toast('Copy isn’t available here.'); }
  };
  A.actions['v-share'] = async el => {
    const s = +el.dataset.s; const t = `“${A.verseText}” — ${A.ref(s)}`;
    if (navigator.share) { try { await navigator.share({ text: t }); } catch (e) { /* cancelled */ } } else A.actions['v-copy'](el);
  };
  A.actions['v-mark'] = el => {
    const s = +el.dataset.s; const i = A.S.marks.indexOf(s);
    if (i >= 0) A.S.marks.splice(i, 1); else A.S.marks.push(s);
    A.save(); el.lastChild.textContent = i >= 0 ? 'Save' : 'Saved'; A.toast(i >= 0 ? 'Removed from saved verses.' : 'Saved — see Journey.');
  };
  A.actions['v-note'] = el => {
    const s = +el.dataset.s;
    A.openSheet(`<p class="para-num">${esc(A.ref(s))}</p><h2>Note</h2><textarea id="note-t" placeholder="What stood out to you?">${esc(A.S.notes[s] || '')}</textarea>
      <div style="display:flex;gap:8px;margin-top:12px"><button class="btn" data-a="note-save" data-s="${s}">Save note</button>${A.S.notes[s] ? `<button class="btn quiet" data-a="note-del" data-s="${s}">Delete</button>` : ''}</div>`);
    setTimeout(() => $('#note-t').focus(), 300);
  };
  A.actions['note-save'] = el => { const s = +el.dataset.s; const t = $('#note-t').value.trim(); if (t) A.S.notes[s] = t; else delete A.S.notes[s]; A.save(); A.closeSheet(); $$(`.vs[data-s="${s}"]`).forEach(x => x.classList.toggle('nt', !!t)); };
  A.actions['note-del'] = el => { const s = +el.dataset.s; delete A.S.notes[s]; A.save(); A.closeSheet(); $$(`.vs[data-s="${s}"]`).forEach(x => x.classList.remove('nt')); };
  A.actions['v-compare'] = async el => {
    const s = +el.dataset.s; const bk = A.bible.books[A.bible.slotBook[s]]; const c = A.bible.slotChap[s];
    const web = await A.slotPlain(s);
    const ig = await A.ignBook(bk.id);
    const v1 = A.bible.firstVerseNum(s), v2 = A.bible.lastVerseNum(s);
    let igt = ''; for (let v = v1; v <= v2; v++) igt += TL.ignPlain(ig && ig[c] && ig[c][v]) + ' ';
    A.openSheet(`<p class="para-num">${esc(A.ref(s))}</p><h2>Compare</h2><p class="meta faint small" style="margin-top:12px">World English Bible, Catholic Edition</p><p class="verse-quote">${esc(web)}</p>
      <p class="meta faint small">Ignatius Bible (RSV-2CE), from your copy</p><p class="verse-quote">${esc(igt.trim() || 'Not found in your imported text.')}</p>`);
  };
  A.actions.insight = el => {
    const p = A.study.passages[+el.dataset.i];
    A.openSheet(`<p class="para-num">${esc(A.ref(p.r[0], p.r[1]))}</p><h2>${esc(p.t)}</h2><p class="serif" style="font-size:18px;line-height:1.55">${esc(p.i)}</p>
      ${(() => { const ps = [...new Set(A.cccFor(p.r[0], p.r[1]).map(c => c[0]))].slice(0, 8); return ps.length ? `<p class="small muted" style="margin:14px 0 0">The Catechism cites this passage in</p><div class="chips">${ps.map(x => `<button class="chip out" data-a="ccc-open" data-p="${x}">¶ ${x}</button>`).join('')}</div>` : ''; })()}`);
  };

  /* =====================================================================
     CHURCH FATHERS — what they wrote on each chapter, loaded a chapter at a time and kept for offline
     ===================================================================== */
  const QUILL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 3.5c-6.6.8-11.5 5.7-13.3 12.8L6 20l3.7-1.3C16.4 16.8 19.9 11 20 3.5Z"/><path d="M6.9 17.1 13.2 11"/></svg>';
  const fathersMem = {};
  A.fathersInfo = (id, c) => { const I = A.fathersIndex; return (I && I.c[id] && I.c[id][c - 1]) || null; }; // [passages, voices, top voices…]
  A.fathersChapter = async function (id, c) {
    const k = `${id}/${c}`;
    if (fathersMem[k]) return fathersMem[k];
    const r = await fetch(`data/fathers/${k}.json`);
    if (!r.ok) throw new Error(String(r.status));
    return (fathersMem[k] = await r.json());
  };
  const voices = info => { const names = info.slice(2).map(i => A.fathersIndex.a[i]); const more = info[1] - names.length; return names.join(', ') + (more > 0 ? ` and ${more} more` : ''); };
  const chapName = (bk, c) => (bk.chapters > 1 ? `${bk.id === 'PSA' ? 'Psalm' : bk.name} ${c}` : bk.name);
  const paras = t => t.split('\n').map(x => `<p>${esc(x)}</p>`).join('');
  const snip = (t, n) => { if (t.length <= n) return t; const cut = t.slice(0, n); const m = cut.match(/^[\s\S]*[.!?;][”"’)]?(?=\s)/); return (m && m[0].length > n * 0.5 ? m[0] : cut.slice(0, cut.lastIndexOf(' ')).replace(/[,;:]$/, '')) + ' …'; };
  // "Verse 3", "Verses 6–7", or "Verses 1:26–2:3" for a passage running into the next chapter
  const verseLabel = (c, r) => (r[7] ? `Verses ${c}:${r[0]}–${r[7][0]}:${r[7][1]}` : r[0] === r[1] ? `Verse ${r[0]}` : `Verses ${r[0]}–${r[1]}`);
  const workLabel = (w, r) => (w[2] === 2 ? `From the Catena Aurea of Thomas Aquinas${r[6] ? ` (${r[6]})` : ''}` : w[0] + (w[2] === 1 ? ' · machine translation' : ''));

  A.fathersLink = function (bk, c, from, to, whole = true) {
    const info = A.fathersInfo(bk.id, c); if (!info) return '';
    return `<button class="fathers-link" data-a="fathers" data-b="${bk.id}" data-c="${c}"${!whole && from ? ` data-from="${from}" data-to="${to}"` : ''}>${QUILL}<span class="grow"><span class="t">The Church Fathers on ${esc(chapName(bk, c))}</span><span class="s">${esc(voices(info))} · ${info[0]} passage${info[0] > 1 ? 's' : ''}</span></span></button>`;
  };

  let fvRows = [];
  A.openFathers = async function (id, c, from, to) {
    const bk = A.bible.byId[id]; if (!bk) return;
    A.openSheet(`<p class="para-num">${esc(chapName(bk, c))}</p><h2>The Church Fathers</h2><div class="spin"></div>`);
    let d;
    try { d = await A.fathersChapter(id, c); } catch (e) {
      const sp = $('#sheet .spin');
      if (sp) sp.outerHTML = `<p class="muted">${navigator.onLine === false ? 'This chapter’s commentary isn’t saved on this phone yet. Open it once while you’re online and it stays available offline, or save all of it in Settings.' : 'The commentary for this chapter didn’t load. Try again in a moment.'}</p>`;
      return;
    }
    const sh = $('#sheet'); if (!sh || sh.hidden) return;
    const all = d.e, rows = all.filter(r => from == null || (r[1] >= from && r[0] <= to));
    fvRows = rows.map(r => ({ r, a: d.a[r[2]], w: d.w[r[3]] }));
    const names = [...new Set(fvRows.map(x => x.a[0]))];
    const scope = from == null ? '' : from === to ? `:${from}` : `:${from}–${to}`;
    let last = '', h = '';
    fvRows.forEach(({ r, a, w }, i) => {
      const lab = verseLabel(c, r);
      if (lab !== last) { h += `<button class="fv-ref" data-a="fv-go" data-b="${id}" data-c="${c}" data-v="${r[0]}">${esc(lab)}</button>`; last = lab; }
      const short = r[4].length > 520 ? snip(r[4], 460) : null;
      h += `<article class="fv"><div class="fv-text" id="fvt${i}">${paras(short || r[4])}</div>
        ${short ? `<button class="linkish fv-more" data-a="fv-more" data-i="${i}">Read more</button>` : ''}
        <p class="fv-who"><b>${esc(a[0])}</b>${a[1] ? ` <span>${esc(a[1])}</span>` : ''}${a[2] ? ' <span class="dr">Doctor of the Church</span>' : ''}</p>
        <p class="fv-src">${esc(workLabel(w, r))}${w[1] ? ` · <a href="${esc(w[1])}" target="_blank" rel="noopener">${r[5] ? 'Continue reading' : 'Source'}</a>` : ''}</p></article>`;
    });
    sh.querySelector('.para-num').textContent = chapName(bk, c) + scope;
    const info = A.fathersInfo(id, c);
    const who = from == null && info ? voices(info) : names.slice(0, 3).join(', ') + (names.length > 3 ? ` and ${names.length - 3} more` : '');
    sh.querySelector('.spin').outerHTML = `<p class="muted small" style="margin-top:0">${rows.length} passage${rows.length === 1 ? '' : 's'} from ${esc(who)}.</p>
      <div class="fv-list">${h || '<p class="muted">Nothing on these verses. The whole chapter has more.</p>'}</div>
      ${from != null && rows.length < all.length ? `<button class="btn small ghost" data-a="fathers" data-b="${id}" data-c="${c}" style="margin-top:14px">All ${all.length} on ${esc(chapName(bk, c))}</button>` : ''}
      <p class="faint small fv-foot">Passages from the Fathers and Doctors of the Church in public-domain translations: the Ante-Nicene and Nicene and Post-Nicene Fathers series, Newman’s translation of the Catena Aurea (1841–45), and newer translations released into the public domain. Gathered verse by verse by the <a href="https://historicalchristian.faith" target="_blank" rel="noopener">Historical Christian Faith</a> project.</p>`;
  };
  A.actions.fathers = el => A.openFathers(el.dataset.b, +el.dataset.c, el.dataset.from ? +el.dataset.from : null, el.dataset.to ? +el.dataset.to : null);
  A.actions['fv-more'] = el => {
    const i = +el.dataset.i, x = fvRows[i], box = $(`#fvt${i}`); if (!x || !box) return;
    const open = el.dataset.open === '1';
    box.innerHTML = paras(open ? snip(x.r[4], 460) : x.r[4]);
    el.dataset.open = open ? '0' : '1'; el.textContent = open ? 'Read more' : 'Show less';
  };
  A.actions['fv-go'] = el => { A.closeSheet(); A.go(`#/read/${el.dataset.b}/${el.dataset.c}/${el.dataset.v}`); };

  // in a verse's sheet: who wrote on this verse
  async function fathersOnVerse(s, vIgn) {
    const bk = A.bible.books[A.bible.slotBook[s]], c = A.bible.slotChap[s];
    if (!A.fathersInfo(bk.id, c)) return;
    const v1 = vIgn || A.bible.firstVerseNum(s), v2 = vIgn || A.bible.lastVerseNum(s);
    let d; try { d = await A.fathersChapter(bk.id, c); } catch (e) { return; }
    const box = $('#fv-mini'); if (!box || +box.dataset.s !== s) return;
    const rows = d.e.filter(r => r[0] <= v2 && r[1] >= v1);
    if (!rows.length) return;
    const names = [...new Set(rows.map(r => d.a[r[2]][0]))];
    box.innerHTML = `<button class="fathers-mini" data-a="fathers" data-b="${bk.id}" data-c="${c}" data-from="${v1}" data-to="${v2}"><span class="small muted">The Church Fathers on this verse</span>
      <span class="q">“${esc(snip(rows[0][4], 150))}”</span><span class="small"><b>${esc(names.slice(0, 2).join(', '))}</b>${names.length > 2 ? ` and ${names.length - 2} more` : ''} · ${rows.length} passage${rows.length > 1 ? 's' : ''}</span></button>`;
  }

  // Today: one passage on the day's reading, preferring a Doctor of the Church and a readable length
  A.fathersToday = async function (d, runs) {
    if (!A.fathersIndex) return '';
    const chs = [];
    runs.forEach(([a, b]) => { for (let s = a; s <= b;) { const bi = A.bible.slotBook[s], c = A.bible.slotChap[s]; const [ca, cb] = A.bible.chapterSlots(bi, c); chs.push({ bk: A.bible.books[bi], c, from: A.bible.firstVerseNum(Math.max(a, ca)), to: A.bible.lastVerseNum(Math.min(b, cb)) }); s = cb + 1; } });
    const rnd = TL.rng((A.S.plan ? A.S.plan.id : 1) * 13 + d * 101 + 7);
    const cand = [];
    for (const x of chs.filter(x => A.fathersInfo(x.bk.id, x.c)).slice(0, 3)) {
      let dd; try { dd = await A.fathersChapter(x.bk.id, x.c); } catch (e) { continue; }
      dd.e.forEach(r => {
        if (r[1] < x.from || r[0] > x.to) return;
        const len = r[4].length;
        cand.push({ sc: (dd.a[r[2]][2] ? 2 : 0) + (len >= 220 && len <= 760 ? 2 : len < 220 ? 0 : 1) - (dd.w[r[3]][2] === 1 ? 3 : 0) + rnd() * 1.5, r, dd, x });
      });
    }
    if (!cand.length) return '';
    cand.sort((p, q) => q.sc - p.sc);
    const { r, dd, x } = cand[0];
    const a = dd.a[r[2]], w = dd.w[r[3]];
    return `<section class="sec"><header><h2>From the Fathers</h2><button data-a="fathers" data-b="${x.bk.id}" data-c="${x.c}" data-from="${x.from}" data-to="${x.to}">More</button></header>
      <div class="block"><p class="meta">${esc(chapName(x.bk, x.c))}${x.bk.chapters > 1 ? ':' : ' '}${r[0]}${r[1] > r[0] ? `–${r[1]}` : ''} · ${esc(a[0])}</p>
      <div class="fv-text">${paras(r[4].length > 760 ? snip(r[4], 700) : r[4])}</div><p class="faint small" style="margin-top:8px">${esc(workLabel(w, r))}</p></div></section>`;
  };

  // keep the coming days' commentary on the phone, so it reads offline
  A.prefetchFathers = async function (d0, days) {
    if (navigator.onLine === false || !A.S.plan || !A.fathersIndex) return;
    const seen = new Set();
    for (let d = Math.max(0, d0); d < Math.min(A.S.plan.readings.length, d0 + days); d++) {
      for (const [a, b] of A.dayRuns(d)) {
        for (let s = a; s <= b;) {
          const bi = A.bible.slotBook[s], c = A.bible.slotChap[s], id = A.bible.books[bi].id;
          if (!seen.has(`${id}/${c}`) && A.fathersInfo(id, c)) { seen.add(`${id}/${c}`); try { await A.fathersChapter(id, c); } catch (e) { return; } }
          s = A.bible.chapterSlots(bi, c)[1] + 1;
        }
      }
    }
  };
  A.fathersFiles = () => Object.entries((A.fathersIndex || { c: {} }).c).flatMap(([id, cs]) => cs.map((x, i) => (x ? `data/fathers/${id}/${i + 1}.json` : null)).filter(Boolean));
  // the service worker keeps the chapters in a cache of their own (tl-fathers-…)
  const fathersCache = async () => { if (!('caches' in window)) return null; const key = (await caches.keys()).find(k => k.startsWith('tl-fathers')); return key ? caches.open(key) : null; };
  A.fathersSaved = async function () {
    const c = await fathersCache(); if (!c) return 0;
    return (await c.keys()).filter(r => /\/data\/fathers\/[^/]+\/\d+\.json$/.test(new URL(r.url).pathname)).length;
  };
  A.fathersSaveAll = async function (onProgress) {
    const files = A.fathersFiles(), cache = await fathersCache();
    let i = 0, done = 0, failed = 0;
    const worker = async () => {
      while (i < files.length) {
        const u = files[i++];
        try {
          if (!cache || !(await cache.match(u))) {
            const r = await fetch(u, { cache: 'no-cache' });
            if (!r.ok) throw new Error(String(r.status));
            if (cache) await cache.put(u, r); else await r.arrayBuffer();
          }
          done++;
        } catch (e) { failed++; }
        if (onProgress) onProgress(done, files.length, failed);
      }
    };
    await Promise.all([worker(), worker(), worker(), worker()]);
    return { done, failed, total: files.length };
  };

  /* =====================================================================
     QUIZ
     ===================================================================== */
  A.buildQuiz = async function (d) {
    const runs = A.dayRuns(d);
    const rnd = TL.rng((A.S.plan.id || 1) * 31 + d * 7919 + 17);
    const overlaps = r => runs.some(([a, b]) => r[0] <= b && r[1] >= a);
    const qs = [];
    const curated = TL.shuffle(A.study.passages.filter(p => p.q && overlaps(p.r)), rnd);
    curated.slice(0, 2).forEach(p => qs.push({ kind: 'curated', q: p.q[0], answer: p.q[1], options: TL.shuffle([p.q[1], ...p.q[2]], rnd), ref: A.ref(p.r[0], p.r[1]), explain: p.i }));
    // Catechism question
    const cites = TL.shuffle(runs.flatMap(([a, b]) => A.cccFor(a, b)).filter(c => c[2] - c[1] <= 3 && !c[3]), rnd);
    for (const c of cites) {
      const path = A.cccPath(c[0]);
      if (!path.art || path.art[0] !== 4) continue;
      const right = A.cleanTitle(path.art[1]);
      const others = TL.shuffle(A.ccc.articles.map(t => A.cleanTitle(t[1])).filter(t => t !== right), rnd).slice(0, 3);
      qs.push({ kind: 'ccc', q: `The Catechism cites ${A.ref(c[1], c[2])} in its teaching on…`, answer: right, options: TL.shuffle([right, ...others], rnd), ref: `Catechism ¶ ${c[0]}`, explain: path.sum || '', p: c[0] });
      break;
    }
    const verses = await A.runsVerses(runs, { reader: true }); // quotes match the text being read
    const refFn = s => A.ref(s);
    if (qs.length < 3) { const sp = TL.speakerQuestion(verses, new Set(A.study.speakers), rnd, refFn); if (sp) qs.push(sp); }
    while (qs.length < 3) { const b = TL.blankQuestion(verses, rnd, refFn); if (!b || qs.some(x => x.quote === b.quote)) break; qs.push(b); }
    return TL.shuffle(qs, rnd).slice(0, 3);
  };
  A.openQuiz = async function (d) {
    const qs = await A.buildQuiz(d);
    if (!qs.length) return;
    let i = 0, right = 0;
    const show = () => {
      const q = qs[i];
      A.openSheet(`<p class="para-num">Day ${d + 1} · question ${i + 1} of ${qs.length}</p><h2>${esc(q.q)}</h2>
        ${q.quote ? `<p class="q-quote">${esc(q.quote)}</p>` : ''}<p class="q-ref">${esc(q.ref || '')}</p>
        <div class="q-opts">${q.options.map((o, k) => `<button data-a="q-ans" data-k="${k}">${esc(o)}</button>`).join('')}</div>
        <div id="q-exp"></div>
        <div class="q-foot"><div class="dots">${qs.map((_, k) => `<i class="${k < i ? 'on' : ''}"></i>`).join('')}</div><button class="btn small" id="q-next" hidden>${i + 1 < qs.length ? 'Next question' : 'Finish'}</button></div>`);
      A.actions['q-ans'] = el => {
        const k = +el.dataset.k; const ok = q.options[k] === q.answer;
        $$('#sheet .q-opts button').forEach((b, j) => { b.disabled = true; if (q.options[j] === q.answer) b.classList.add('right'); else if (j === k) b.classList.add('wrong'); });
        A.S.quiz.a++;
        if (ok) { right++; A.S.quiz.c++; A.S.quiz.run++; A.S.quiz.best = Math.max(A.S.quiz.best, A.S.quiz.run); A.S.xp += 5; } else A.S.quiz.run = 0;
        A.save();
        $('#q-exp').innerHTML = `<p class="${ok ? '' : ''}" style="margin:14px 0 0"><b>${ok ? 'Right.' : 'Not quite.'}</b> ${esc(q.kind === 'blank' ? `The verse reads “${q.answer}.”` : q.explain || '')}${q.p ? ` <button class="linkish" data-a="ccc-open" data-p="${q.p}">Open ¶ ${q.p}</button>` : ''}</p>`;
        const nb = $('#q-next'); nb.hidden = false;
        nb.onclick = () => { i++; if (i < qs.length) show(); else finish(); };
      };
    };
    const finish = () => {
      A.S.quiz.days[d] = [right, qs.length]; A.save(); A.checkBadges();
      A.openSheet(`<div style="text-align:center;padding:10px 0 4px">${A.sealSVG(`${right}/${qs.length}`, { size: 92 })}<h2 style="margin-top:12px">${right === qs.length ? 'Every question right' : right ? `${right} of ${qs.length} right` : 'Keep reading'}</h2>
        <p class="muted">+${right * 5} XP. ${A.S.quiz.run >= 3 ? `${A.S.quiz.run} correct in a row.` : ''}</p>
        <button class="btn block" data-a="quiz-done" style="margin-top:14px">Back to Today</button></div>`);
    };
    show();
  };
})();
