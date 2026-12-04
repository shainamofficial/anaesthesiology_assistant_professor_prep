(function () {
  'use strict';
  var view = document.getElementById('view');
  var IDX = null, DATA = {}, TOPIC = {}, QS = null, timer = null;
  var KEY = 'apprep.v1';
  var store = { conf: {}, q: {}, mocks: [] };
  try { var s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s) store = Object.assign(store, s); } catch (e) {}
  function save() { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) {} }

  var TYPE = { viva: 'Viva', 'case': 'Case', opinion: 'Opinion', recent: 'What’s new', teaching: 'Teaching', admin: 'Admin', personal: 'Personal' };
  var PRI = { must: 'Must know', should: 'Should know', nice: 'Good to know' };
  var CONF = ['Not rated', 'Weak', 'Okay', 'Strong'];

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fmt(s) { return esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>'); }
  function ul(a, tag) { return a && a.length ? '<' + (tag || 'ul') + '>' + a.map(function (x) { return '<li>' + fmt(x) + '</li>'; }).join('') + '</' + (tag || 'ul') + '>' : ''; }
  function getJSON(u) { return fetch(u).then(function (r) { if (!r.ok) throw new Error(u); return r.json(); }); }
  function dom(id) { return IDX.domains.filter(function (d) { return d.id === id; })[0]; }
  function domOfTopic(tid) { for (var i = 0; i < IDX.domains.length; i++) { var d = IDX.domains[i]; for (var j = 0; j < d.topics.length; j++) if (d.topics[j].id === tid) return d; } return null; }
  function loadDomain(id) {
    if (DATA[id]) return Promise.resolve(DATA[id]);
    return getJSON('data/' + id + '.json').then(function (d) { DATA[id] = d; d.topics.forEach(function (t) { TOPIC[t.id] = t; }); return d; });
  }
  function loadAll() {
    return Promise.all(IDX.domains.map(function (d) { return loadDomain(d.id); })).then(function () {
      if (!QS) { QS = []; IDX.domains.forEach(function (d) { DATA[d.id].topics.forEach(function (t) { t.questions.forEach(function (q) { q.topic = t.id; q.topicTitle = t.title; q.domain = d.id; QS.push(q); }); }); }); }
      return QS;
    });
  }

  /* ---------- shared pieces ---------- */
  function confCtl(tid) {
    var c = store.conf[tid] || 0;
    return '<span class="conf" role="group" aria-label="Your confidence">' + [1, 2, 3].map(function (k) {
      return '<button type="button" class="k' + k + '" data-conf="' + k + '" data-topic="' + esc(tid) + '" aria-pressed="' + (c === k) + '">' + CONF[k] + '</button>';
    }).join('') + '</span>';
  }
  function dots(n) { return '<span class="dots" title="Difficulty ' + n + ' of 3">' + '●'.repeat(n) + '○'.repeat(3 - n) + '</span>'; }
  function qBody(q, withRate) {
    var r = (store.q[q.id] || {}).r || 0;
    return '<div class="body">' +
      (q.framework ? '<div><h4>How to structure it</h4><div class="fw">' + fmt(q.framework) + '</div></div>' : '') +
      '<div><h4>Model answer</h4>' + ul(q.answer, 'ol') + '</div>' +
      (q.pitfalls.length ? '<div><h4>What loses marks</h4>' + ul(q.pitfalls) + '</div>' : '') +
      (q.followups.length ? '<div><h4>Expect these next</h4>' + ul(q.followups) + '</div>' : '') +
      (withRate === false ? '' : '<div class="rate"><span class="muted">How did you do?</span>' + [[1, 'Missed'], [2, 'Partly'], [3, 'Nailed it']].map(function (x) {
        return '<button type="button" class="btn sm k' + x[0] + '" data-rate="' + x[0] + '" data-q="' + esc(q.id) + '" aria-pressed="' + (r === x[0]) + '">' + x[1] + '</button>';
      }).join('') + '</div>') + '</div>';
  }
  function qCard(q, showTopic) {
    var r = (store.q[q.id] || {}).r || 0;
    return '<details class="q r' + r + '" id="' + esc(q.id) + '"><summary><span class="meta"><span class="type">' + TYPE[q.type] + '</span>' + dots(q.difficulty) +
      (showTopic ? '<span>' + esc(q.topicTitle) + '</span>' : '') + '</span><span class="qt">' + fmt(q.q) + '</span></summary>' +
      qBody(q) + (showTopic ? '<div class="body" style="padding-top:0"><a href="#t-' + esc(q.topic) + '">Open the topic: ' + esc(q.topicTitle) + '</a></div>' : '') + '</details>';
  }
  function barFor(topics) {
    var n = [0, 0, 0, 0]; topics.forEach(function (t) { n[store.conf[t.id] || 0]++; });
    var tot = topics.length || 1;
    return '<span class="bar" title="' + n[3] + ' strong, ' + n[2] + ' okay, ' + n[1] + ' weak, ' + n[0] + ' not rated">' +
      '<i class="b3" style="width:' + (100 * n[3] / tot) + '%"></i><i class="b2" style="width:' + (100 * n[2] / tot) + '%"></i><i class="b1" style="width:' + (100 * n[1] / tot) + '%"></i></span>';
  }

  /* ---------- map ---------- */
  var mapFilter = 'all';
  function renderMap() {
    var all = []; IDX.domains.forEach(function (d) { all = all.concat(d.topics); });
    var strong = all.filter(function (t) { return store.conf[t.id] === 3; }).length;
    var rated = all.filter(function (t) { return store.conf[t.id]; }).length;
    var qd = Object.keys(store.q).length;
    var h = '<div class="stack"><h1>Syllabus map</h1><p class="lead">Every topic a selection committee can reach, grouped by domain. Open a tile to study it, then rate your confidence: the map colours itself so weak areas stand out.</p></div>' +
      '<div class="stats">' +
      '<div class="stat"><b>' + all.length + '</b><span>topics</span></div>' +
      '<div class="stat"><b>' + IDX.counts.questions + '</b><span>interview questions</span></div>' +
      '<div class="stat"><b>' + strong + '<small class="muted"> / ' + all.length + '</small></b><span>topics rated strong (' + rated + ' rated)</span></div>' +
      '<div class="stat"><b>' + qd + '</b><span>questions attempted</span></div>' +
      '<div class="stat"><b>' + store.mocks.length + '</b><span>mock interviews done</span></div></div>' +
      '<div class="row spread"><div class="chips" role="group" aria-label="Filter topics">' +
      [['all', 'All topics'], ['must', 'Must know only'], ['todo', 'Not yet strong']].map(function (f) { return '<button type="button" class="chip" data-mapf="' + f[0] + '" aria-pressed="' + (mapFilter === f[0]) + '">' + f[1] + '</button>'; }).join('') +
      '</div><div class="legend"><span><i class="sw"></i>Not rated</span><span><i class="sw c1"></i>Weak</span><span><i class="sw c2"></i>Okay</span><span><i class="sw c3"></i>Strong</span><span><i class="pri must"></i> Must know</span><span><i class="pri should"></i> Should know</span><span><i class="pri"></i> Good to know</span></div></div>';
    IDX.domains.forEach(function (d) {
      var ts = d.topics.filter(function (t) { return mapFilter === 'all' || (mapFilter === 'must' && t.priority === 'must') || (mapFilter === 'todo' && store.conf[t.id] !== 3); });
      h += '<section class="domain' + (d.focus ? ' focus' : '') + '"><div class="domain-head"><h2><a href="#scan-' + d.id + '" style="color:inherit;text-decoration:none">' + esc(d.title) + '</a> ' + (d.focus ? '<span class="tag">Focus area</span>' : '') + '</h2><p>' + esc(d.blurb) + ' <span class="mono">' + d.topics.length + '</span> topics.</p>' + barFor(d.topics) + '</div>' +
        (ts.length ? '<div class="tiles">' + ts.map(function (t) {
          return '<a class="tile c' + (store.conf[t.id] || 0) + '" href="#t-' + esc(t.id) + '" title="' + esc(t.summary) + '"><span>' + esc(t.title) + '</span><small><i class="pri ' + t.priority + '"></i>' + PRI[t.priority] + ' · ' + t.nq + ' Q</small></a>';
        }).join('') + '</div>' : '<p class="muted">Nothing here matches the filter.</p>') + '</section>';
    });
    view.innerHTML = h;
  }

  /* ---------- scan ---------- */
  var scanMust = false;
  function renderScan(did) {
    var d = dom(did) || IDX.domains[0];
    var side = '<nav class="side" aria-label="Domains">' + IDX.domains.map(function (x) { return '<a href="#scan-' + x.id + '" class="' + (x.id === d.id ? 'on' : '') + '"><span>' + esc(x.title) + '</span><span class="mono">' + x.topics.length + '</span></a>'; }).join('') + '</nav>';
    view.innerHTML = '<div class="stack"><h1>Scan</h1><p class="lead">The 60-second version of each topic. Read down the cards for fast revision; open a title for the full deep dive.</p></div><div class="split">' + side + '<div class="stack" id="scan-body"><p class="loading">Loading…</p></div></div>';
    loadDomain(d.id).then(function (data) {
      var body = document.getElementById('scan-body'); if (!body) return;
      var ts = data.topics.filter(function (t) { return !scanMust || t.priority === 'must'; });
      body.innerHTML = '<div class="row spread"><h2>' + esc(d.title) + '</h2><button type="button" class="chip" data-scanmust aria-pressed="' + scanMust + '">Must know only</button></div>' +
        (ts.length ? ts.map(function (t) {
          return '<article class="card"><div class="card-head"><h3><a href="#t-' + esc(t.id) + '">' + esc(t.title) + '</a></h3>' + confCtl(t.id) + '</div><p class="sum"><i class="pri ' + t.priority + '"></i> ' + PRI[t.priority] + ' · ' + fmt(t.summary) + '</p>' + ul(t.highYield) + '</article>';
        }).join('') : '<p class="empty">No topics in this domain yet.</p>');
    });
  }

  /* ---------- topic ---------- */
  function linkList(items, isVideo) {
    return '<ul class="links">' + items.map(function (g) {
      var label = esc(g.name || g.title || g.url);
      var extra = isVideo ? (g.source ? '<span class="muted">' + esc(g.source) + '</span>' : '') + (g.kind === 'search' ? '<span class="kind">YouTube search</span>' : '<span class="kind">Video</span>') : (g.year ? '<span class="muted mono">' + esc(g.year) + '</span>' : '');
      return '<li>' + (g.url ? '<a href="' + esc(g.url) + '" target="_blank" rel="noopener">' + label + '</a>' : '<span>' + label + '</span>') + extra + '</li>';
    }).join('') + '</ul>';
  }
  function renderTopic(tid) {
    var d = domOfTopic(tid);
    if (!d) { view.innerHTML = '<p class="empty">That topic was not found. <a href="#map">Back to the map</a></p>'; return; }
    view.innerHTML = '<p class="loading">Loading…</p>';
    loadDomain(d.id).then(function () {
      var t = TOPIC[tid], list = d.topics, i = list.map(function (x) { return x.id; }).indexOf(tid);
      var toc = ['<b>On this page</b>', '<a href="#" data-jump="s-hy">High-yield</a>'], secs = '';
      t.deep.forEach(function (s, k) {
        toc.push('<a href="#" data-jump="s-d' + k + '">' + esc(s.h) + '</a>');
        secs += '<section id="s-d' + k + '"><h2>' + esc(s.h) + '</h2>' + (s.p || []).map(function (p) { return '<p>' + fmt(p) + '</p>'; }).join('') + ul(s.list) +
          (s.table ? '<div class="tw"><table>' + (s.table.head.length ? '<thead><tr>' + s.table.head.map(function (c) { return '<th>' + fmt(c) + '</th>'; }).join('') + '</tr></thead>' : '') + '<tbody>' + s.table.rows.map(function (r) { return '<tr>' + r.map(function (c) { return '<td>' + fmt(c) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>' : '') + '</section>';
      });
      if (t.pearls.length) toc.push('<a href="#" data-jump="s-pe">Viva pearls</a>');
      if (t.guidelines.length || t.videos.length || t.reading.length) toc.push('<a href="#" data-jump="s-res">Guidelines, videos, reading</a>');
      toc.push('<a href="#" data-jump="s-q">Questions (' + t.questions.length + ')</a>');
      view.innerHTML = '<p class="crumb"><a href="#map">Map</a> / <a href="#scan-' + d.id + '">' + esc(d.title) + '</a></p>' +
        '<div class="stack"><div class="row spread"><h1>' + esc(t.title) + '</h1>' + confCtl(t.id) + '</div><p class="lead"><i class="pri ' + t.priority + '"></i> ' + PRI[t.priority] + ' · ' + fmt(t.summary) + '</p></div>' +
        '<div class="topic"><div class="prose">' +
        '<section class="box" id="s-hy"><h2>High-yield in 60 seconds</h2>' + ul(t.highYield) + '</section>' + secs +
        (t.pearls.length ? '<section class="box pearls" id="s-pe"><h2>Viva pearls and traps</h2>' + ul(t.pearls) + '</section>' : '') +
        '<section id="s-res">' + (t.guidelines.length ? '<h2>Guidelines and key sources</h2>' + linkList(t.guidelines) : '') +
        (t.videos.length ? '<h2>Videos</h2>' + linkList(t.videos, true) : '') +
        (t.reading.length ? '<h2>Read further</h2>' + ul(t.reading) : '') + '</section>' +
        '<section id="s-q"><h2>Interview questions on this topic</h2><p class="muted">Answer aloud first, then open the model answer.</p>' + t.questions.map(function (q) { return qCard(q, false); }).join('') + '</section>' +
        '<div class="row spread">' + (i > 0 ? '<a class="btn" href="#t-' + list[i - 1].id + '">← ' + esc(list[i - 1].title) + '</a>' : '<span></span>') + (i < list.length - 1 ? '<a class="btn" href="#t-' + list[i + 1].id + '">' + esc(list[i + 1].title) + ' →</a>' : '') + '</div>' +
        '</div><aside class="toc">' + toc.join('') + '</aside></div>';
      window.scrollTo(0, 0);
    });
  }

  /* ---------- bank ---------- */
  var bf = { domain: '', type: '', diff: '', status: '', text: '', n: 30 };
  function bankMatches() {
    var tx = bf.text.trim().toLowerCase();
    return QS.filter(function (q) {
      var r = (store.q[q.id] || {}).r || 0;
      return (!bf.domain || q.domain === bf.domain) && (!bf.type || q.type === bf.type) && (!bf.diff || q.difficulty === +bf.diff) &&
        (!bf.status || (bf.status === 'new' ? r === 0 : r === +bf.status)) &&
        (!tx || (q.q + ' ' + q.topicTitle).toLowerCase().indexOf(tx) >= 0);
    });
  }
  function bankList() {
    var m = bankMatches(), el = document.getElementById('bank-list'); if (!el) return;
    el.innerHTML = '<p class="muted"><span class="mono">' + m.length + '</span> questions match.</p>' + (m.length ? m.slice(0, bf.n).map(function (q) { return qCard(q, true); }).join('') + (m.length > bf.n ? '<button type="button" class="btn" data-more>Show 30 more</button>' : '') : '<p class="empty">No questions match these filters.</p>');
  }
  function sel(id, label, opts, val) {
    return '<label class="field" for="' + id + '">' + label + '<select id="' + id + '">' + opts.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (String(val) === String(o[0]) ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select></label>';
  }
  function renderBank() {
    view.innerHTML = '<div class="stack"><h1>Question bank</h1><p class="lead">Questions phrased the way a panel asks them, each with a structure, a model answer, the traps and the likely follow-ups. Rate yourself so missed questions can be found again.</p></div><p class="loading">Loading questions…</p>';
    loadAll().then(function () {
      if (route().name !== 'bank') return;
      view.innerHTML = view.firstChild.outerHTML + '<div class="filters">' +
        sel('f-domain', 'Domain', [['', 'All domains']].concat(IDX.domains.map(function (d) { return [d.id, d.title]; })), bf.domain) +
        sel('f-type', 'Type', [['', 'All types']].concat(Object.keys(TYPE).map(function (k) { return [k, TYPE[k]]; })), bf.type) +
        sel('f-diff', 'Difficulty', [['', 'Any'], [1, 'Core'], [2, 'Intermediate'], [3, 'Hard']], bf.diff) +
        sel('f-status', 'Your record', [['', 'All'], ['new', 'Not attempted'], [1, 'Missed'], [2, 'Partly'], [3, 'Nailed']], bf.status) +
        '<label class="field" for="f-text" style="flex:1 1 180px">Contains<input id="f-text" type="search" value="' + esc(bf.text) + '" placeholder="e.g. morphine"></label></div><div class="stack" id="bank-list"></div>';
      bankList();
    });
  }

  /* ---------- mock ---------- */
  var mk = null;
  var mset = { n: 12, secs: 180, mix: 'committee', domain: 'airway' };
  var RUB = [['Structure', 'Opened with a clear frame and kept to it'], ['Content', 'Accurate, complete, safe'], ['Currency', 'Named current guidelines or evidence'], ['Delivery', 'Concise, confident, inside the time']];
  function pick(pool, n) {
    var W = { committee: function (q) { var d = dom(q.domain); return d.focus ? 3 : (q.domain === 'mywork' || q.domain === 'academic') ? 2.2 : 1.3; } };
    var items = pool.map(function (q) { var r = (store.q[q.id] || {}).r || 0; var w = (mset.mix === 'committee' ? W.committee(q) : 1) * (r === 3 ? 0.4 : r === 1 ? 2 : 1); return { q: q, k: Math.pow(Math.random(), 1 / w) }; });
    items.sort(function (a, b) { return b.k - a.k; });
    var out = [], perTopic = {};
    for (var i = 0; i < items.length && out.length < n; i++) { var t = items[i].q.topic; if ((perTopic[t] || 0) >= 1) continue; perTopic[t] = 1; out.push(items[i].q); }
    return out;
  }
  function mockPool() {
    if (mset.mix === 'focus') return QS.filter(function (q) { return dom(q.domain).focus; });
    if (mset.mix === 'domain') return QS.filter(function (q) { return q.domain === mset.domain; });
    if (mset.mix === 'weak') { var w = QS.filter(function (q) { var r = (store.q[q.id] || {}).r || 0; return (store.conf[q.topic] || 0) <= 1 && r !== 3; }); return w.length >= 5 ? w : QS; }
    return QS;
  }
  function startMock() {
    var qs = pick(mockPool(), mset.n);
    if (mset.mix === 'committee') {
      var open = QS.filter(function (q) { return q.type === 'personal'; });
      if (open.length && !qs.some(function (q) { return q.type === 'personal'; })) qs[0] = open[Math.floor(Math.random() * open.length)];
      qs.sort(function (a, b) { return (b.type === 'personal') - (a.type === 'personal'); });
    }
    mk = { qs: qs, i: 0, scores: [], phase: 'ask', t0: Date.now(), used: 0 };
    renderMock();
  }
  function fmtT(s) { var neg = s < 0; s = Math.abs(s); return (neg ? '+' : '') + Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); }
  function tick() { var el = document.getElementById('timer'); if (!el || !mk) return; var left = mset.secs - Math.floor((Date.now() - mk.t0) / 1000); el.textContent = fmtT(left); el.className = 'timer' + (left < 0 ? ' over' : ''); }
  function renderMock() {
    clearInterval(timer);
    var head = '<div class="stack"><h1>Mock interview</h1><p class="lead">A timed run of questions drawn across the syllabus, the way a committee moves between members. Answer aloud, then mark yourself against the model answer.</p></div>';
    if (!mk) {
      view.innerHTML = head + '<p class="loading">Loading questions…</p>';
      loadAll().then(function () {
        if (route().name !== 'mock' || mk) return;
        var hist = store.mocks.slice().reverse().slice(0, 8);
        view.innerHTML = head + '<div class="filters">' +
          sel('m-mix', 'Question mix', [['committee', 'Committee mix: all domains, weighted to focus areas'], ['focus', 'Focus areas only: airway, pain, palliative'], ['weak', 'My weak and unrated topics'], ['domain', 'One domain']], mset.mix) +
          (mset.mix === 'domain' ? sel('m-domain', 'Domain', IDX.domains.map(function (d) { return [d.id, d.title]; }), mset.domain) : '') +
          sel('m-n', 'Questions', [[6, '6 (about 20 min)'], [12, '12 (about 40 min)'], [20, '20 (about an hour)']], mset.n) +
          sel('m-secs', 'Time per answer', [[120, '2 minutes'], [180, '3 minutes'], [240, '4 minutes']], mset.secs) +
          '<button type="button" class="btn primary" data-mock="start">Start the mock</button></div>' +
          '<div class="card"><h3>How to use it</h3><ul><li>Stand or sit as you will on the day and speak the answer aloud; recording yourself on a phone helps.</li><li>Open with a one-line frame, give the committed answer, then the evidence. Stop when the time runs out.</li><li>Score four things from 0 to 2 after each answer. The scores feed your question record and the map.</li></ul></div>' +
          '<div class="stack"><h2>Past mocks</h2>' + (hist.length ? '<div class="tw"><table><thead><tr><th>Date</th><th>Mix</th><th>Questions</th><th>Score</th></tr></thead><tbody>' + hist.map(function (m) { return '<tr><td>' + esc(new Date(m.t).toLocaleDateString()) + '</td><td>' + esc(m.mix) + '</td><td class="mono">' + m.n + '</td><td class="mono">' + m.pct + '%</td></tr>'; }).join('') + '</tbody></table></div>' : '<p class="empty">No mocks yet. Your results will be listed here.</p>') + '</div>';
      });
      return;
    }
    if (mk.phase === 'done') {
      var tot = 0, by = {};
      mk.scores.forEach(function (s, i) { var q = mk.qs[i], v = s.reduce(function (a, b) { return a + b; }, 0); tot += v; var d = dom(q.domain).title; by[d] = by[d] || [0, 0]; by[d][0] += v; by[d][1] += 8; });
      var pct = Math.round(100 * tot / (8 * mk.qs.length));
      var weak = mk.qs.filter(function (q, i) { return mk.scores[i].reduce(function (a, b) { return a + b; }, 0) < 5; });
      view.innerHTML = head + '<div class="mock-stage"><div class="row spread"><div><p class="muted">Overall</p><p class="score">' + pct + '%</p></div><div class="row"><button type="button" class="btn primary" data-mock="again">Run another</button><a class="btn" href="#map">Back to the map</a></div></div>' +
        '<div class="tw"><table><thead><tr><th>Domain</th><th>Score</th></tr></thead><tbody>' + Object.keys(by).map(function (k) { return '<tr><td>' + esc(k) + '</td><td class="mono">' + Math.round(100 * by[k][0] / by[k][1]) + '%</td></tr>'; }).join('') + '</tbody></table></div>' +
        (weak.length ? '<div><h3>Revisit these</h3><ul>' + weak.map(function (q) { return '<li><a href="#t-' + esc(q.topic) + '">' + esc(q.topicTitle) + '</a>: ' + fmt(q.q) + '</li>'; }).join('') + '</ul></div>' : '<p>No answer scored below 5 of 8.</p>') + '</div>';
      return;
    }
    var q = mk.qs[mk.i];
    var top = '<div class="row spread"><span class="muted">Question <span class="mono">' + (mk.i + 1) + ' / ' + mk.qs.length + '</span> · ' + esc(dom(q.domain).title) + ' · <span class="type">' + TYPE[q.type] + '</span></span><button type="button" class="btn sm" data-mock="quit">End mock</button></div><div class="track"><i style="width:' + (100 * mk.i / mk.qs.length) + '%"></i></div>';
    if (mk.phase === 'ask') {
      view.innerHTML = head + '<div class="mock-stage">' + top + '<p class="mock-q">' + fmt(q.q) + '</p><div class="row"><span class="timer" id="timer">' + fmtT(mset.secs) + '</span><button type="button" class="btn primary" data-mock="reveal">I have answered: show the model answer</button></div></div>';
      timer = setInterval(tick, 500); tick();
    } else {
      var sc = mk.scores[mk.i];
      view.innerHTML = head + '<div class="mock-stage">' + top + '<p class="mock-q">' + fmt(q.q) + '</p><p class="muted">You took <span class="mono">' + fmtT(mk.used) + '</span> of ' + fmtT(mset.secs) + '.</p>' +
        '<div class="q" style="border:0">' + qBody(q, false).replace('class="body"', 'class="body" style="padding:0"') + '</div>' +
        '<div><h3>Score your answer</h3><div class="rubric">' + RUB.map(function (r, k) {
          return '<span>' + r[0] + '<small>' + r[1] + '</small></span><span class="seg" role="group" aria-label="' + r[0] + '">' + [0, 1, 2].map(function (v) { return '<button type="button" data-rub="' + k + '" data-v="' + v + '" aria-pressed="' + (sc[k] === v) + '">' + v + '</button>'; }).join('') + '</span>';
        }).join('') + '</div></div><div class="row"><button type="button" class="btn primary" data-mock="next">' + (mk.i === mk.qs.length - 1 ? 'Finish' : 'Next question') + '</button><a href="#t-' + esc(q.topic) + '" target="_blank" rel="noopener">Topic: ' + esc(q.topicTitle) + '</a></div></div>';
    }
    window.scrollTo(0, 0);
  }
  function mockAct(a) {
    if (a === 'start' || a === 'again') { if (a === 'again') mk = null; return startMock(); }
    if (a === 'quit') { mk = null; return renderMock(); }
    if (a === 'reveal') { mk.used = Math.floor((Date.now() - mk.t0) / 1000); mk.phase = 'show'; mk.scores[mk.i] = [1, 1, 1, mk.used <= mset.secs ? 1 : 0]; return renderMock(); }
    if (a === 'next') {
      var q = mk.qs[mk.i], v = mk.scores[mk.i].reduce(function (x, y) { return x + y; }, 0);
      store.q[q.id] = { r: v >= 6 ? 3 : v >= 4 ? 2 : 1, t: Date.now() };
      if (mk.i < mk.qs.length - 1) { mk.i++; mk.phase = 'ask'; mk.t0 = Date.now(); }
      else {
        mk.phase = 'done'; var tot = 0; mk.scores.forEach(function (s) { s.forEach(function (x) { tot += x; }); });
        store.mocks.push({ t: Date.now(), n: mk.qs.length, pct: Math.round(100 * tot / (8 * mk.qs.length)), mix: { committee: 'Committee mix', focus: 'Focus areas', weak: 'Weak topics', domain: dom(mset.domain).title }[mset.mix] });
      }
      save(); return renderMock();
    }
  }

  /* ---------- about ---------- */
  var resetArmed = false;
  function renderAbout() {
    view.innerHTML = '<div class="stack"><h1>Sources and limits</h1><p class="lead">What this material is built from, and how far to trust it.</p></div>' +
      '<div class="card prose"><section><h2>How the content was built</h2><ul>' +
      '<li>Each topic was drafted at consultant level and checked against open sources: published guidelines (DAS, AIDAA, ASA, ASRA, ESAIC, Surviving Sepsis, WHO, ICMR, NMC and others), open-access reviews and tutorials (StatPearls, WFSA Anaesthesia Tutorial of the Week, BJA Education), and Indian statutes and policy documents.</li>' +
      '<li>Copyrighted textbooks were not opened. The “Read further” lists point you to the relevant chapters of the standard texts (Miller, Barash, Stoelting, Morgan and Mikhail, Bonica, Oxford Textbook of Palliative Medicine and others) so you can read them in your library copy.</li>' +
      '<li>Guideline links were taken from search results at the time of writing (December 2026). Entries marked “YouTube search” open a search for the topic, because a specific video could not be verified.</li></ul></section>' +
      '<section><h2>Before you rely on it</h2><ul><li>Guidelines, NMC regulations and court rulings change. Confirm the current edition before quoting a year or a section number to a committee.</li><li>Doses are standard published doses for revision, not prescriptions. Check your formulary.</li><li>Model answers show one sound way to answer. Adapt them to your own experience and your institute’s practice.</li><li>The “Your own work” domain includes a worked example built from one candidate’s public papers. Replace it with your own thesis and publications using the template in the first topic.</li></ul></section>' +
      '<section><h2>Your progress</h2><p>Confidence ratings, question records and mock scores are saved in this browser only. They do not sync to other devices.</p><div class="row"><button type="button" class="btn" data-reset>' + (resetArmed ? 'Click again to erase all progress' : 'Reset my progress') + '</button></div></section></div>';
  }

  /* ---------- router and events ---------- */
  function route() {
    var h = (location.hash || '#map').slice(1);
    if (h.indexOf('t-') === 0) return { name: 'topic', arg: h.slice(2) };
    if (h.indexOf('scan-') === 0) return { name: 'scan', arg: h.slice(5) };
    if (['map', 'scan', 'bank', 'mock', 'about'].indexOf(h) >= 0) return { name: h };
    return { name: 'map' };
  }
  function render() {
    clearInterval(timer);
    var r = route();
    document.querySelectorAll('[data-nav]').forEach(function (a) { a.classList.toggle('on', a.getAttribute('data-nav') === (r.name === 'topic' ? 'scan' : r.name)); });
    if (r.name !== 'about') resetArmed = false;
    if (r.name === 'map') renderMap(); else if (r.name === 'scan') renderScan(r.arg); else if (r.name === 'topic') renderTopic(r.arg);
    else if (r.name === 'bank') renderBank(); else if (r.name === 'mock') renderMock(); else renderAbout();
    if (r.name !== 'topic') window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', render);

  view.addEventListener('click', function (e) {
    var b = e.target.closest('button,a[data-jump]'); if (!b) return;
    var d = b.dataset;
    if (d.jump) { e.preventDefault(); var el = document.getElementById(d.jump); if (el) el.scrollIntoView(); return; }
    if (d.conf) { var k = +d.conf; store.conf[d.topic] = store.conf[d.topic] === k ? 0 : k; save(); b.parentNode.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', store.conf[d.topic] === +x.dataset.conf); }); return; }
    if (d.rate) { var r = +d.rate, cur = (store.q[d.q] || {}).r; if (cur === r) delete store.q[d.q]; else store.q[d.q] = { r: r, t: Date.now() }; save(); var nr = (store.q[d.q] || {}).r || 0; b.parentNode.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', nr === +x.dataset.rate); }); var card = b.closest('details.q'); if (card) card.className = 'q r' + nr; return; }
    if (d.mapf) { mapFilter = d.mapf; renderMap(); return; }
    if ('scanmust' in d) { scanMust = !scanMust; renderScan(route().arg); return; }
    if ('more' in d) { bf.n += 30; bankList(); return; }
    if (d.mock) { mockAct(d.mock); return; }
    if (d.rub) { mk.scores[mk.i][+d.rub] = +d.v; b.parentNode.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', x === b); }); return; }
    if ('reset' in d) { if (resetArmed) { store = { conf: {}, q: {}, mocks: [] }; save(); resetArmed = false; renderAbout(); b = view.querySelector('[data-reset]'); if (b) b.textContent = 'Progress erased'; } else { resetArmed = true; renderAbout(); } return; }
  });
  view.addEventListener('change', function (e) {
    var id = e.target.id, v = e.target.value;
    if (id === 'f-domain') bf.domain = v; else if (id === 'f-type') bf.type = v; else if (id === 'f-diff') bf.diff = v; else if (id === 'f-status') bf.status = v;
    else if (id === 'm-mix') { mset.mix = v; renderMock(); return; } else if (id === 'm-domain') { mset.domain = v; return; } else if (id === 'm-n') { mset.n = +v; return; } else if (id === 'm-secs') { mset.secs = +v; return; } else return;
    bf.n = 30; bankList();
  });
  view.addEventListener('input', function (e) { if (e.target.id === 'f-text') { bf.text = e.target.value; bf.n = 30; bankList(); } });

  /* ---------- search ---------- */
  var sb = document.getElementById('search-box'), sr = document.getElementById('search-results');
  function doSearch() {
    var tx = sb.value.trim().toLowerCase(); if (tx.length < 2) { sr.hidden = true; return; }
    var words = tx.split(/\s+/), out = [];
    function hit(s) { s = s.toLowerCase(); return words.every(function (w) { return s.indexOf(w) >= 0; }); }
    IDX.domains.forEach(function (d) { d.topics.forEach(function (t) { if (out.length < 8 && hit(t.title + ' ' + t.summary)) out.push('<a href="#t-' + esc(t.id) + '">' + esc(t.title) + '<small>Topic · ' + esc(d.title) + '</small></a>'); }); });
    var nq = 0; (QS || []).forEach(function (q) { if (nq < 8 && hit(q.q)) { nq++; out.push('<a href="#t-' + esc(q.topic) + '">' + esc(q.q) + '<small>Question · ' + esc(q.topicTitle) + '</small></a>'); } });
    sr.innerHTML = out.length ? out.join('') : '<a>No matches</a>'; sr.hidden = false;
  }
  sb.addEventListener('focus', function () { if (IDX) loadAll().then(doSearch); });
  sb.addEventListener('input', doSearch);
  sr.addEventListener('click', function () { sr.hidden = true; sb.value = ''; });
  document.addEventListener('click', function (e) { if (!e.target.closest('.search')) sr.hidden = true; });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') sr.hidden = true; });

  getJSON('data/index.json').then(function (d) { IDX = d; render(); }).catch(function () { view.innerHTML = '<p class="empty">The syllabus could not be loaded. Reload the page to try again.</p>'; });
})();
