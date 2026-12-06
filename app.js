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
  var SMALL = window.matchMedia ? window.matchMedia('(max-width: 700px)') : { matches: false };
  var mapFilter = 'all', mapMode = SMALL.matches ? 'grid' : 'graph';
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
    h += '<div class="row spread"><div class="chips" role="group" aria-label="Map layout"><button type="button" class="chip" data-mapmode="graph" aria-pressed="' + (mapMode === 'graph') + '">Graph</button><button type="button" class="chip" data-mapmode="grid" aria-pressed="' + (mapMode === 'grid') + '">Grid</button></div>' +
      '<div class="row"><button type="button" class="btn sm" data-fold="open">Expand all</button><button type="button" class="btn sm" data-fold="shut">Collapse all</button>' + (mapMode === 'graph' ? '<button type="button" class="btn sm" data-fit>Fit to screen</button>' : '') + '</div></div>';
    if (mapMode === 'graph') {
      view.innerHTML = h + '<div class="graph" id="graph"><canvas aria-label="Graph of domains and topics. Use the Grid layout for a keyboard-friendly list."></canvas><div class="tip" hidden></div><p class="graph-hint">Drag to pan · scroll or pinch to zoom · click a domain to fold or unfold it · click a topic to open it</p></div>';
      initGraph(document.getElementById('graph'));
      return;
    }
    IDX.domains.forEach(function (d) {
      var ts = d.topics.filter(topicShown);
      h += '<details class="domain' + (d.focus ? ' focus' : '') + '" data-dom="' + d.id + '"' + (isShut(d) ? '' : ' open') + '><summary class="domain-head"><h2>' + esc(d.title) + ' ' + (d.focus ? '<span class="tag">Focus area</span>' : '') + '</h2><p>' + esc(d.blurb) + ' <span class="mono">' + d.topics.length + '</span> topics.</p>' + barFor(d.topics) + '</summary>' +
        (ts.length ? '<div class="tiles">' + ts.map(function (t) {
          return '<a class="tile c' + (store.conf[t.id] || 0) + '" href="#t-' + esc(t.id) + '" title="' + esc(t.summary) + '"><span>' + esc(t.title) + '</span><small><i class="pri ' + t.priority + '"></i>' + PRI[t.priority] + ' · ' + t.nq + ' Q</small></a>';
        }).join('') + '</div>' : '<p class="muted">Nothing here matches the filter.</p>') + '</details>';
    });
    view.innerHTML = h;
  }
  function topicShown(t) { return mapFilter === 'all' || (mapFilter === 'must' && t.priority === 'must') || (mapFilter === 'todo' && store.conf[t.id] !== 3); }
  function isShut(d) { var c = store.shut || {}; return d.id in c ? c[d.id] : !d.focus; }
  function setShut(id, v) { store.shut = store.shut || {}; store.shut[id] = v; save(); }

  /* ---------- graph (force-directed, pan/zoom, foldable) ---------- */
  var stopGraph = null, fitGraph = null;
  function initGraph(box) {
    var cv = box.querySelector('canvas'), tip = box.querySelector('.tip'), ctx = cv.getContext('2d');
    var css = getComputedStyle(document.documentElement), C = {};
    ['ink', 'muted', 'line', 'accent', 'accent-ink', 'good', 'warn', 'bad', 'surface', 'bg'].forEach(function (k) { C[k] = css.getPropertyValue('--' + k).trim(); });
    var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    var W = 0, H = 0, dpr = 1, sc = 1, tx = 0, ty = 0, alpha = 1, raf = 0, hover = null, dead = false;
    var root = { id: '_root', kind: 'root', x: 0, y: 0, vx: 0, vy: 0, r: 16, label: 'Interview syllabus' };
    var doms = IDX.domains.map(function (d, i) {
      var a = 2 * Math.PI * i / IDX.domains.length - Math.PI / 2;
      return { id: d.id, kind: 'dom', d: d, x: Math.cos(a) * 230, y: Math.sin(a) * 230, vx: 0, vy: 0, r: 11, label: d.title, parent: root, a: a };
    });
    var kids = {};
    doms.forEach(function (n) {
      kids[n.id] = n.d.topics.filter(topicShown).map(function (t, j, arr) {
        var a = n.a + (j / Math.max(1, arr.length) - 0.5) * 2.4, rr = 70 + (j % 3) * 28;
        return { id: t.id, kind: 'topic', t: t, x: n.x + Math.cos(a) * rr, y: n.y + Math.sin(a) * rr, vx: 0, vy: 0, r: t.priority === 'must' ? 6 : t.priority === 'should' ? 5 : 4, label: t.title, parent: n };
      });
    });
    var nodes = [];
    function rebuild() {
      nodes = [root].concat(doms);
      doms.forEach(function (n) { if (!isShut(n.d)) { kids[n.id].forEach(function (k) { if (k.x === undefined || isNaN(k.x)) { k.x = n.x; k.y = n.y; } }); nodes = nodes.concat(kids[n.id]); } });
    }
    function step() {
      var i, j, a, b, dx, dy, d2, f, n = nodes.length;
      for (i = 0; i < n; i++) {
        a = nodes[i];
        for (j = i + 1; j < n; j++) {
          b = nodes[j]; dx = b.x - a.x; dy = b.y - a.y; d2 = dx * dx + dy * dy;
          if (d2 < 1) { dx = Math.random() - 0.5; dy = Math.random() - 0.5; d2 = 1; }
          if (d2 > 160000) continue;
          f = ((a.kind === 'topic' ? 1 : 3.2) * (b.kind === 'topic' ? 1 : 3.2)) * 520 / d2 * alpha;
          var d = Math.sqrt(d2); dx /= d; dy /= d;
          a.vx -= dx * f; a.vy -= dy * f; b.vx += dx * f; b.vy += dy * f;
        }
      }
      for (i = 1; i < n; i++) {
        a = nodes[i]; b = a.parent; dx = b.x - a.x; dy = b.y - a.y; var dist = Math.sqrt(dx * dx + dy * dy) || 1;
        var L = a.kind === 'dom' ? (isShut(a.d) ? 150 : 250) : 62, k = (dist - L) / dist * 0.06 * alpha;
        a.vx += dx * k; a.vy += dy * k; if (b !== root) { b.vx -= dx * k * 0.25; b.vy -= dy * k * 0.25; }
      }
      for (i = 0; i < n; i++) {
        a = nodes[i]; if (a === root || a.fixed) { a.vx = a.vy = 0; continue; }
        a.vx *= 0.82; a.vy *= 0.82; a.x += Math.max(-30, Math.min(30, a.vx)); a.y += Math.max(-30, Math.min(30, a.vy));
      }
      alpha *= 0.985;
    }
    function size() {
      var r = box.getBoundingClientRect(); dpr = window.devicePixelRatio || 1; W = r.width; H = r.height;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    }
    function fit() {
      var x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      nodes.forEach(function (n) { x0 = Math.min(x0, n.x); x1 = Math.max(x1, n.x); y0 = Math.min(y0, n.y); y1 = Math.max(y1, n.y); });
      sc = Math.min(1.6, Math.min(W / (x1 - x0 + 220), H / (y1 - y0 + 120)));
      tx = W / 2 - (x0 + x1) / 2 * sc; ty = H / 2 - (y0 + y1) / 2 * sc;
    }
    function fill(n) {
      if (n.kind === 'root') return C.ink; if (n.kind === 'dom') return C.accent;
      var c = store.conf[n.id] || 0; return c === 3 ? C.good : c === 2 ? C.warn : c === 1 ? C.bad : C.muted;
    }
    function near(n) { return hover && (n === hover || n.parent === hover || hover.parent === n); }
    function draw() {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
      ctx.translate(tx, ty); ctx.scale(sc, sc);
      var i, n;
      ctx.lineWidth = 1 / sc;
      for (i = 1; i < nodes.length; i++) {
        n = nodes[i]; var hot = hover && (n === hover || n.parent === hover);
        ctx.globalAlpha = hover ? (hot ? 1 : 0.15) : 0.8; ctx.strokeStyle = hot ? C.accent : C.line;
        ctx.beginPath(); ctx.moveTo(n.x, n.y); ctx.lineTo(n.parent.x, n.parent.y); ctx.stroke();
      }
      for (i = 0; i < nodes.length; i++) {
        n = nodes[i]; ctx.globalAlpha = hover && !near(n) ? 0.2 : 1;
        var r = n.r * (n === hover ? 1.35 : 1);
        ctx.beginPath(); ctx.arc(n.x, n.y, r, 0, 6.2832); ctx.fillStyle = fill(n); ctx.fill();
        if (n.kind === 'topic' && n.t.priority === 'must') { ctx.lineWidth = 1.6 / sc; ctx.strokeStyle = C.ink; ctx.stroke(); }
        if (n.kind === 'dom' && n.d.focus) { ctx.beginPath(); ctx.arc(n.x, n.y, r + 4, 0, 6.2832); ctx.lineWidth = 1.5 / sc; ctx.strokeStyle = C.accent; ctx.stroke(); }
      }
      ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      for (i = 0; i < nodes.length; i++) {
        n = nodes[i]; var big = n.kind !== 'topic';
        var show = big || n === hover || (hover && n.parent === hover) || sc > 1.15;
        if (!show) continue;
        ctx.globalAlpha = hover && !near(n) ? 0.15 : big ? 1 : (n === hover || (hover && n.parent === hover)) ? 1 : Math.min(1, (sc - 1.15) * 4);
        var px = (big ? 13 : 10.5) / Math.max(0.75, Math.min(sc, 1.5));
        ctx.font = (big ? '600 ' : '400 ') + px + 'px "IBM Plex Sans", system-ui, sans-serif';
        var txt = n.label.length > 38 && n !== hover ? n.label.slice(0, 36) + '…' : n.label;
        if (n.kind === 'dom') txt += isShut(n.d) ? '  +' + kids[n.id].length : '';
        ctx.lineWidth = 3 / sc; ctx.strokeStyle = C.bg; ctx.strokeText(txt, n.x, n.y + n.r + 4); ctx.fillStyle = big ? C.ink : C.muted; if (n === hover) ctx.fillStyle = C.ink; ctx.fillText(txt, n.x, n.y + n.r + 4);
      }
      ctx.globalAlpha = 1;
    }
    function loop() { if (dead) return; if (alpha > 0.02) { step(); draw(); raf = requestAnimationFrame(loop); } else { raf = 0; draw(); } }
    function kick(a) { alpha = Math.max(alpha, a); if (reduce) { for (var i = 0; i < 200; i++) step(); alpha = 0; draw(); } else if (!raf) raf = requestAnimationFrame(loop); }
    function at(e) {
      var r = cv.getBoundingClientRect(), x = (e.clientX - r.left - tx) / sc, y = (e.clientY - r.top - ty) / sc, best = null, bd = 1e9;
      nodes.forEach(function (n) { var d = Math.hypot(n.x - x, n.y - y), lim = n.r + 7 / sc; if (d < lim && d < bd) { bd = d; best = n; } });
      return best;
    }
    function showTip(n, e) {
      if (!n || n.kind === 'root') { tip.hidden = true; return; }
      var r = box.getBoundingClientRect();
      tip.innerHTML = n.kind === 'dom' ? '<b>' + esc(n.d.title) + '</b><span>' + esc(n.d.blurb) + '</span><small>' + n.d.topics.length + ' topics · click to ' + (isShut(n.d) ? 'unfold' : 'fold') + '</small>'
        : '<b>' + esc(n.t.title) + '</b><span>' + esc(n.t.summary) + '</span><small>' + PRI[n.t.priority] + ' · ' + n.t.nq + ' questions · ' + CONF[store.conf[n.id] || 0] + ' · click to open</small>';
      tip.hidden = false;
      var x = e.clientX - r.left + 14, y = e.clientY - r.top + 14;
      tip.style.left = Math.max(8, Math.min(x, W - tip.offsetWidth - 8)) + 'px'; tip.style.top = Math.max(8, Math.min(y, H - tip.offsetHeight - 8)) + 'px';
    }
    var ptrs = {}, drag = null, moved = 0, pinch = 0;
    cv.addEventListener('pointerdown', function (e) {
      cv.setPointerCapture(e.pointerId); ptrs[e.pointerId] = { x: e.clientX, y: e.clientY };
      var ids = Object.keys(ptrs);
      if (ids.length === 2) { pinch = Math.hypot(ptrs[ids[0]].x - ptrs[ids[1]].x, ptrs[ids[0]].y - ptrs[ids[1]].y); drag = null; return; }
      var n = at(e); moved = 0; drag = { node: n && n !== root ? n : null, hit: n, x: e.clientX, y: e.clientY }; if (drag.node) drag.node.fixed = true;
    });
    cv.addEventListener('pointermove', function (e) {
      var p = ptrs[e.pointerId], ids = Object.keys(ptrs);
      if (p && ids.length === 2) {
        p.x = e.clientX; p.y = e.clientY;
        var a = ptrs[ids[0]], b = ptrs[ids[1]], d = Math.hypot(a.x - b.x, a.y - b.y), r = cv.getBoundingClientRect();
        if (pinch) zoom(d / pinch, (a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top); pinch = d; return;
      }
      if (drag && p) {
        var dx = e.clientX - drag.x, dy = e.clientY - drag.y; moved += Math.abs(dx) + Math.abs(dy); drag.x = e.clientX; drag.y = e.clientY;
        if (drag.node) { drag.node.x += dx / sc; drag.node.y += dy / sc; kick(0.3); } else { tx += dx; ty += dy; if (!raf) draw(); }
        tip.hidden = true; return;
      }
      var n = at(e); if (n !== hover) { hover = n; cv.style.cursor = n && n !== root ? 'pointer' : 'grab'; if (!raf) draw(); }
      showTip(n, e);
    });
    function up(e) {
      delete ptrs[e.pointerId]; pinch = 0;
      if (!drag) return; var d = drag; drag = null; if (d.node) d.node.fixed = false;
      if (moved > 6 || !d.hit) return;
      if (d.hit.kind === 'topic') { location.hash = '#t-' + d.hit.id; }
      else if (d.hit.kind === 'dom') { setShut(d.hit.id, !isShut(d.hit.d)); tip.hidden = true; rebuild(); kick(0.9); }
    }
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    cv.addEventListener('pointerleave', function () { if (!drag) { hover = null; tip.hidden = true; if (!raf) draw(); } });
    function zoom(k, x, y) { var ns = Math.max(0.25, Math.min(4, sc * k)); k = ns / sc; tx = x - (x - tx) * k; ty = y - (y - ty) * k; sc = ns; if (!raf) draw(); }
    cv.addEventListener('wheel', function (e) { e.preventDefault(); var r = cv.getBoundingClientRect(); zoom(Math.exp(-e.deltaY * 0.0015), e.clientX - r.left, e.clientY - r.top); }, { passive: false });
    function onResize() { size(); draw(); }
    window.addEventListener('resize', onResize);
    size(); rebuild(); for (var i = 0; i < 260; i++) step(); fit(); alpha = reduce ? 0 : 0.12; draw(); if (!reduce) raf = requestAnimationFrame(loop);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (!dead && !raf) draw(); });
    fitGraph = function () { fit(); draw(); };
    stopGraph = function () { dead = true; cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); stopGraph = fitGraph = null; };
  }

  /* ---------- scan ---------- */
  var scanMust = false;
  function renderScan(did) {
    var d = dom(did) || IDX.domains[0];
    var side = '<nav class="side" aria-label="Domains">' + IDX.domains.map(function (x) { return '<a href="#scan-' + x.id + '" class="' + (x.id === d.id ? 'on' : '') + '"><span>' + esc(x.title) + '</span><span class="mono">' + x.topics.length + '</span></a>'; }).join('') + '</nav>';
    view.innerHTML = '<div class="stack"><h1>Scan</h1><p class="lead">The 60-second version of each topic. Read down the cards for fast revision; open a title for the full deep dive.</p></div><div class="split">' + side + '<div class="stack" id="scan-body"><p class="loading">Loading…</p></div></div>';
    var on = view.querySelector('.side a.on'); if (on && on.parentNode.scrollWidth > on.parentNode.clientWidth) on.parentNode.scrollLeft = on.offsetLeft - 14;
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
      var extra = isVideo ? (g.source ? '<span class="muted">' + esc(g.source) + '</span>' : '') + '<span class="kind">' + (/youtube\.com\/results/.test(g.url) ? 'YouTube search' : /youtu\.?be/.test(g.url) ? 'Video' : 'Web page') + '</span>' : (g.year ? '<span class="muted mono">' + esc(g.year) + '</span>' : '');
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
        '<details class="toc-m"><summary>On this page</summary><nav aria-label="On this page">' + toc.slice(1).join('') + '</nav></details>' +
        '<section class="box" id="s-hy"><h2>High-yield in 60 seconds</h2>' + ul(t.highYield) + '</section>' + secs +
        (t.pearls.length ? '<section class="box pearls" id="s-pe"><h2>Viva pearls and traps</h2>' + ul(t.pearls) + '</section>' : '') +
        '<section id="s-res">' + (t.guidelines.length ? '<h2>Guidelines and key sources</h2>' + linkList(t.guidelines) : '') +
        (t.videos.length ? '<h2>Videos</h2>' + linkList(t.videos, true) : '') +
        (t.reading.length ? '<h2>Read further</h2>' + ul(t.reading) : '') + '</section>' +
        '<section id="s-q"><h2>Interview questions on this topic</h2><p class="muted">Answer aloud first, then open the model answer.</p>' + t.questions.map(function (q) { return qCard(q, false); }).join('') + '</section>' +
        '<div class="row spread prev-next">' + (i > 0 ? '<a class="btn" href="#t-' + list[i - 1].id + '">← ' + esc(list[i - 1].title) + '</a>' : '<span></span>') + (i < list.length - 1 ? '<a class="btn" href="#t-' + list[i + 1].id + '">' + esc(list[i + 1].title) + ' →</a>' : '') + '</div>' +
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
      '<li>In December 2026 the content was checked against three textbooks supplied by the owner: Miller’s Anesthesia 10th ed (2025), Barash, Cullen and Stoelting’s Clinical Anesthesia 9th ed (2024) and Benumof and Hagberg’s Airway Management 3rd ed (2013). Every topic’s “Read further” list now starts with exact chapter numbers in these books. The text is written in our own words; nothing is copied from the books. The textbooks’ tables are images in the supplied files, so table values were not checked. Benumof and Hagberg 3rd ed predates DAS 2015/2025, ASA 2022 and AIDAA 2025, so the guidelines take precedence where they differ.</li>' +
      '<li>Other standard texts (Stoelting, Morgan and Mikhail, Bonica, Oxford Textbook of Palliative Medicine and others) are cited by chapter subject only.</li>' +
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
    clearInterval(timer); if (stopGraph) stopGraph();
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
    if (d.jump) { e.preventDefault(); var el = document.getElementById(d.jump), tm = b.closest('.toc-m'); if (tm) tm.open = false; if (el) el.scrollIntoView(); return; }
    if (d.conf) { var k = +d.conf; store.conf[d.topic] = store.conf[d.topic] === k ? 0 : k; save(); b.parentNode.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', store.conf[d.topic] === +x.dataset.conf); }); return; }
    if (d.rate) { var r = +d.rate, cur = (store.q[d.q] || {}).r; if (cur === r) delete store.q[d.q]; else store.q[d.q] = { r: r, t: Date.now() }; save(); var nr = (store.q[d.q] || {}).r || 0; b.parentNode.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', nr === +x.dataset.rate); }); var card = b.closest('details.q'); if (card) card.className = 'q r' + nr; return; }
    if (d.mapf) { mapFilter = d.mapf; render(); return; }
    if (d.mapmode) { mapMode = d.mapmode; render(); return; }
    if (d.fold) { IDX.domains.forEach(function (x) { setShut(x.id, d.fold === 'shut'); }); render(); return; }
    if ('fit' in d) { if (fitGraph) fitGraph(); return; }
    if ('scanmust' in d) { scanMust = !scanMust; renderScan(route().arg); return; }
    if ('more' in d) { bf.n += 30; bankList(); return; }
    if (d.mock) { mockAct(d.mock); return; }
    if (d.rub) { mk.scores[mk.i][+d.rub] = +d.v; b.parentNode.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', x === b); }); return; }
    if ('reset' in d) { if (resetArmed) { store = { conf: {}, q: {}, mocks: [] }; save(); resetArmed = false; renderAbout(); b = view.querySelector('[data-reset]'); if (b) b.textContent = 'Progress erased'; } else { resetArmed = true; renderAbout(); } return; }
  });
  view.addEventListener('toggle', function (e) { var t = e.target; if (t.dataset && t.dataset.dom) setShut(t.dataset.dom, !t.open); }, true);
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
  var topEl = document.querySelector('.top'), st = document.getElementById('search-toggle');
  function setSearch(on) { topEl.classList.toggle('searching', on); st.setAttribute('aria-expanded', on); if (on) sb.focus(); else sr.hidden = true; }
  st.addEventListener('click', function () { setSearch(!topEl.classList.contains('searching')); });
  sr.addEventListener('click', function () { sr.hidden = true; sb.value = ''; setSearch(false); });
  document.addEventListener('click', function (e) { if (!e.target.closest('.search') && !e.target.closest('#search-toggle')) { sr.hidden = true; if (topEl.classList.contains('searching')) setSearch(false); } });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { sr.hidden = true; if (topEl.classList.contains('searching')) { setSearch(false); st.focus(); } } });

  /* ---------- small screens ---------- */
  // Label table cells with their column heading so wide tables can stack into cards on phones.
  function labelTables() {
    view.querySelectorAll('table:not([data-lab])').forEach(function (tb) {
      tb.setAttribute('data-lab', '');
      var hs = Array.prototype.map.call(tb.querySelectorAll('thead th'), function (th) { return th.textContent.trim(); });
      var cols = hs.length || (tb.rows[0] ? tb.rows[0].cells.length : 0);
      if (cols < 3) return;
      tb.classList.add('stack-sm');
      if (hs.length) Array.prototype.forEach.call(tb.tBodies[0] ? tb.tBodies[0].rows : [], function (tr) { Array.prototype.forEach.call(tr.cells, function (td, k) { if (hs[k]) td.setAttribute('data-label', hs[k]); }); });
    });
  }
  if (window.MutationObserver) new MutationObserver(labelTables).observe(view, { childList: true, subtree: true });
  var tt = document.getElementById('to-top'), ttRaf = 0;
  window.addEventListener('scroll', function () { if (ttRaf) return; ttRaf = requestAnimationFrame(function () { ttRaf = 0; tt.hidden = window.scrollY < 900; }); }, { passive: true });
  tt.addEventListener('click', function () { window.scrollTo(0, 0); view.focus({ preventScroll: true }); });

  getJSON('data/index.json').then(function (d) { IDX = d; render(); }).catch(function () { view.innerHTML = '<p class="empty">The syllabus could not be loaded. Reload the page to try again.</p>'; });
})();
