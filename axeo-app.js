/* Axéo (Symétrix) : « Je reconnais ». Trouver tous les axes de symétrie d'une figure.
   Utilise la boîte à outils de symetrix-app.js (window.SymUI) et le moteur axeo-engine.js. */
(function () {
  'use strict';
  var A = window.AxeoEngine;
  function U() { return window.SymUI; }
  var PAD = 0.9;
  var S = { seriesN: 1, series: null, idx: 0, results: [] };
  var G = null, ch = null, sv = null, L = {};
  var running = false;

  // ---------------------------------------------------------------
  // Menu
  // ---------------------------------------------------------------
  function menu() {
    var u = U();
    u.leaveMiroir();
    running = false; G = null; sv = null;
    u.setUrl(null);
    var list = A.SERIES;
    u.app.innerHTML = (u.labBg ? '<div class="lab-bg lab-bg-menu">' + u.labBg() + '</div>' : '') +
      '<header class="topbar"><span class="logo">' + u.logoSvg() + '<span>SYMÉTRIX</span></span><span class="pill axeo-pill">Axéo</span>' +
      '<span class="spacer"></span><button class="btn icon-btn" id="mSet" aria-label="Paramètres">' + u.ICONS.gear + '</button>' +
      u.nightBtn() + '<button class="btn" id="mBack">Retour au laboratoire</button></header>' +
      '<div class="menu"><h1>Axéo <small>Je reconnais.</small></h1>' +
      '<h2>Série</h2><div class="series-grid">' +
      list.map(function (s) {
        var isDone = u.done['A-' + s.n];
        return '<button class="series-card" data-s="' + s.n + '" aria-pressed="' + (s.n === S.seriesN) + '"><span class="n">Série ' + s.n + '</span><b>' + u.esc(s.name) + '</b><span class="d">' + u.esc(s.desc) + '</span>' + (isDone ? '<span class="done">✓ réussie</span>' : '') + '</button>';
      }).join('') + '</div>' +
      '<div class="start"><button class="btn primary big" id="mGo">Commencer la série</button></div></div>';
    u.$('#mBack').onclick = u.renderHome;
    u.$('#mSet').onclick = function () { u.openSettings(); };
    u.app.querySelectorAll('[data-s]').forEach(function (b) { b.onclick = function () { S.seriesN = Number(b.dataset.s); menu(); }; });
    u.$('#mGo').onclick = function () { start(A.newCode(S.seriesN), 0); };
    u.bindNight();
  }

  // ---------------------------------------------------------------
  // Séries et défis
  // ---------------------------------------------------------------
  function start(code, idx) {
    var u = U();
    var ser = A.makeSeries(code);
    if (!ser) { u.toast("Ce code n'existe pas."); u.renderHome(); return; }
    u.leaveMiroir();
    S.series = ser; S.seriesN = ser.series; S.results = [];
    running = true;
    startChallenge(Math.max(0, Math.min(A.SERIES_LENGTH - 1, idx || 0)));
  }
  function startChallenge(i) {
    S.idx = i;
    ch = S.series.challenges[i];
    U().setUrl(S.series.code, i);
    G = {
      axes: [], noAxis: false, tool: 'axis', active: null, snap: null, pointer: null,
      history: [], future: [], attempts: 0, helps: 0, helpLevel: 0, help: null,
      marks: null, solved: false, folding: false, foldReady: false
    };
    renderGame();
  }

  var ICON_AXIS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 2v3M12 9.5v5M12 19v3"/><path d="M9 6L4 18h5z" stroke-linejoin="round"/><path d="M15 6l5 12h-5z" stroke-linejoin="round"/></svg>';
  var ICON_NONE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M6 18L18 6"/></svg>';

  function renderGame() {
    var u = U(), sInfo = A.SERIES[S.series.series - 1], n = A.SERIES_LENGTH, dots = '';
    for (var i = 0; i < n; i++) dots += '<span class="dot ' + (i < S.idx ? 'done' : i === S.idx ? 'now' : '') + '"></span>';
    u.app.innerHTML =
      '<div class="game">' +
      '<header class="topbar"><span class="logo">' + u.logoSvg() + '<span>SYMÉTRIX</span></span><span class="pill axeo-pill">Axéo</span>' +
      '<span class="crumb">Série ' + S.series.series + '</span><span class="crumb series">' + u.esc(sInfo.name) + '</span>' +
      '<span class="crumb">Défi ' + (S.idx + 1) + ' / ' + n + '</span><span class="dots" aria-hidden="true">' + dots + '</span>' +
      '<span class="spacer"></span><button class="code-chip" id="gCode" title="Code de la série">Code : ' + u.esc(S.series.code) + '</button>' +
      '<button class="btn icon-btn" id="gSet" aria-label="Paramètres">' + u.ICONS.gear + '</button>' +
      u.nightBtn() + '<button class="btn" id="gBack">Retour</button></header>' +
      '<div class="game-body"><main class="board">' +
      '<div class="board-head"><p class="consigne">Trace tous les axes de symétrie de la figure.</p>' +
      '<div class="legend" aria-hidden="true"><span><i style="background:var(--blue)"></i>Figure</span><span><i style="border-top:3px dashed var(--violet-2);height:0"></i>Tes axes</span></div></div>' +
      '<div class="board-svg"><svg id="sv" role="img" aria-label="Quadrillage"></svg></div></main>' +
      '<aside class="panel"><section class="card tools"><span class="label">Outils</span><div class="tool-grid">' +
      '<button class="tool" data-tool="axis" aria-pressed="false">' + ICON_AXIS + 'Tracer</button>' +
      '<button class="tool" data-tool="erase" aria-pressed="false">' + u.ICONS.erase + 'Effacer</button>' +
      '<button class="tool no-axis" id="bNone" aria-pressed="false">' + ICON_NONE + 'Aucun axe</button></div>' +
      '<div class="undo-row"><button class="btn" id="bUndo">↶ Annuler</button><button class="btn" id="bRedo">Rétablir ↷</button></div>' +
      '<div class="disp-row" role="group" aria-label="Affichage"><button class="disp" data-disp="grid" aria-pressed="false">Quadrillage</button><button class="disp" data-disp="dots" aria-pressed="false">Points</button></div>' +
      '<p class="tool-hint" id="hint"></p></section>' +
      '<div class="feedback-wrap"><section class="feedback info" id="fb" aria-live="polite" hidden></section></div>' +
      '<div class="actions"><button class="btn primary big" id="bCheck">Vérifier</button>' +
      '<div class="row"><button class="btn soft" id="bFold">Revoir le pliage</button><button class="btn soft" id="bHelp">Besoin d\'aide ?</button></div></div>' +
      '</aside></div></div>';
    sv = u.$('#sv');
    u.$('#gBack').onclick = confirmQuit;
    u.$('#gSet').onclick = function () { u.openSettings(S.series.code); };
    u.$('#gCode').onclick = function () { u.openSettings(S.series.code); };
    u.app.querySelectorAll('.tool[data-tool]').forEach(function (b) { b.onclick = function () { setTool(b.dataset.tool); }; });
    u.$('#bNone').onclick = toggleNone;
    u.$('#bUndo').onclick = undo;
    u.$('#bRedo').onclick = redo;
    u.$('#bCheck').onclick = function () { if (G.folding) return; if (G.solved) next(); else verify(); };
    u.$('#bFold').onclick = replayFold;
    u.$('#bHelp').onclick = help;
    u.app.querySelectorAll('.disp').forEach(function (b) {
      b.onclick = function () { u.prefs.display = b.dataset.disp; u.save('symetrix.prefs', u.prefs); drawStatic(); drawDynamic(); refreshPanel(); };
    });
    u.bindNight();
    bindPointer();
    drawStatic(); drawDynamic(); refreshPanel();
  }
  var HINTS = {
    axis: "Touche deux points du quadrillage : l'axe passe par ces deux points. Tu peux en tracer plusieurs.",
    erase: "Touche un de tes axes pour l'effacer."
  };
  function setTool(t) { G.tool = t; G.active = null; G.snap = null; refreshPanel(); drawDynamic(); }
  function refreshPanel() {
    var u = U();
    if (!G) return;
    u.app.querySelectorAll('.tool[data-tool]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.tool === G.tool)); });
    u.$('#bNone').setAttribute('aria-pressed', String(G.noAxis));
    u.app.querySelectorAll('.disp').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.disp === (u.prefs.display || 'grid'))); });
    u.$('#hint').textContent = G.noAxis ? 'Tu penses que cette figure n\'a aucun axe ? Touche Vérifier.' : HINTS[G.tool];
    u.$('#bUndo').disabled = !G.history.length || G.solved;
    u.$('#bRedo').disabled = !G.future.length || G.solved;
    u.$('#bCheck').textContent = G.solved ? (S.idx === A.SERIES_LENGTH - 1 ? 'Voir le bilan' : 'Défi suivant') : 'Vérifier';
    var canFold = G.solved || !!(G.marks && G.marks.wrong.length);
    u.$('#bFold').setAttribute('aria-disabled', String(!canFold));
  }

  // ---------------------------------------------------------------
  // Dessin
  // ---------------------------------------------------------------
  function svg(tag, attrs, parent) { return U().svg(tag, attrs, parent); }
  function P() { return U().pal(); }
  function drawStatic() {
    var u = U(), pal = P();
    sv.innerHTML = '';
    sv.setAttribute('viewBox', [-PAD, -PAD, ch.W + 2 * PAD, ch.H + 2 * PAD].join(' '));
    sv.setAttribute('preserveAspectRatio', 'xMidYMid meet');
    ['grid', 'figure', 'ghost', 'help', 'student', 'labels', 'preview'].forEach(function (n) { L[n] = svg('g', { 'data-layer': n }, sv); });
    svg('rect', { x: 0, y: 0, width: ch.W, height: ch.H, fill: pal.board }, L.grid);
    if (u.prefs.display === 'dots') {
      for (var dx = 0; dx <= ch.W; dx++) for (var dy = 0; dy <= ch.H; dy++) svg('circle', { cx: dx, cy: dy, r: 0.055, fill: pal.dot }, L.grid);
    } else {
      for (var x = 1; x < ch.W; x++) svg('line', { x1: x, y1: 0, x2: x, y2: ch.H, stroke: pal.grid, 'stroke-width': 0.025 }, L.grid);
      for (var y = 1; y < ch.H; y++) svg('line', { x1: 0, y1: y, x2: ch.W, y2: y, stroke: pal.grid, 'stroke-width': 0.025 }, L.grid);
      svg('rect', { x: 0, y: 0, width: ch.W, height: ch.H, fill: 'none', stroke: pal.border, 'stroke-width': 0.03 }, L.grid);
    }
    drawFigure(L.figure, pal.model, 0.09, 0.08, null);
    if (ch.name) {
      var b = ch.bbox, cx = (b.x0 + b.x1) / 2;
      var below = b.y1 + 0.85 <= ch.H + 0.55;
      var t = svg('text', { x: cx, y: below ? b.y1 + 0.85 : b.y0 - 0.4, 'text-anchor': 'middle', class: 'shape-name', fill: pal.ink, stroke: pal.board, 'stroke-width': 0.22, 'paint-order': 'stroke', 'stroke-linejoin': 'round' }, L.labels);
      t.textContent = ch.name;
    }
  }
  function drawFigure(parent, color, sw, fillOp, dash) {
    ch.lines.forEach(function (l) {
      var pts = l.p.map(function (p) { return p.join(','); }).join(' ');
      if (l.c) svg('polygon', { points: pts, fill: color, 'fill-opacity': fillOp, stroke: color, 'stroke-width': sw, 'stroke-linejoin': 'round', 'stroke-dasharray': dash || 'none' }, parent);
      else svg('polyline', { points: pts, fill: 'none', stroke: color, 'stroke-width': sw, 'stroke-linejoin': 'round', 'stroke-linecap': 'round', 'stroke-dasharray': dash || 'none' }, parent);
    });
  }
  function axisLine(ak, attrs, parent) {
    var s = A.axisSegment(ak, -0.55, -0.55, ch.W + 0.55, ch.H + 0.55);
    if (!s) return null;
    return svg('line', Object.assign({ x1: s[0][0], y1: s[0][1], x2: s[1][0], y2: s[1][1], 'stroke-linecap': 'round' }, attrs), parent);
  }
  function drawDynamic() {
    var pal = P();
    L.student.innerHTML = ''; L.preview.innerHTML = ''; L.help.innerHTML = '';
    var mk = G.marks;
    G.axes.forEach(function (ax) {
      var col = pal.student, dash = '0.34 0.2', w = 0.085;
      if (G.solved || (mk && mk.correct.indexOf(ax.key) >= 0)) { col = pal.ok; dash = '0.5 0.16'; w = 0.1; }
      else if (mk && mk.wrong.indexOf(ax.key) >= 0) { col = pal.warn; dash = '0.22 0.16'; w = 0.1; }
      axisLine(ax.key, { stroke: col, 'stroke-width': w, 'stroke-dasharray': dash }, L.student);
      [ax.p, ax.q].forEach(function (p) { svg('circle', { cx: p[0], cy: p[1], r: 0.13, fill: col, stroke: pal.halo, 'stroke-width': 0.035 }, L.student); });
    });
    // aide
    if (G.help) {
      if (G.help.points) G.help.points.forEach(function (p) {
        svg('circle', { cx: p[0], cy: p[1], r: 0.3, fill: 'none', stroke: pal.amber, 'stroke-width': 0.07 }, L.help);
        svg('circle', { cx: p[0], cy: p[1], r: 0.11, fill: pal.amber }, L.help);
      });
      if (G.help.axis) axisLine(G.help.axis, { stroke: pal.amber, 'stroke-width': 0.08, 'stroke-dasharray': '0.12 0.16', opacity: 0.9 }, L.help);
    }
    // point de départ et aperçu
    if (G.active) {
      svg('circle', { cx: G.active[0], cy: G.active[1], r: 0.3, fill: 'none', stroke: pal.student, 'stroke-width': 0.06, 'stroke-dasharray': '0.12 0.08' }, L.preview);
      svg('circle', { cx: G.active[0], cy: G.active[1], r: 0.14, fill: pal.student }, L.preview);
      if (G.snap && key(G.snap) !== key(G.active)) {
        var k = A.axisKeyFromPoints(G.active, G.snap);
        if (k) axisLine(k, { stroke: pal.student, 'stroke-width': 0.05, 'stroke-dasharray': '0.1 0.14', opacity: 0.7 }, L.preview);
      }
    }
    if (G.snap && G.tool === 'axis' && !G.solved) svg('circle', { cx: G.snap[0], cy: G.snap[1], r: 0.17, fill: 'none', stroke: pal.student, 'stroke-width': 0.05 }, L.preview);
  }
  function key(p) { return p[0] + ',' + p[1]; }

  // ---------------------------------------------------------------
  // Toucher et souris
  // ---------------------------------------------------------------
  function toUser(ev) {
    var pt = sv.createSVGPoint(); pt.x = ev.clientX; pt.y = ev.clientY;
    var p = pt.matrixTransform(sv.getScreenCTM().inverse());
    return [p.x, p.y];
  }
  function snapPoint(u) { return [Math.max(0, Math.min(ch.W, Math.round(u[0]))), Math.max(0, Math.min(ch.H, Math.round(u[1])))]; }
  function inGrid(u, m) { return u[0] >= -m && u[1] >= -m && u[0] <= ch.W + m && u[1] <= ch.H + m; }
  function bindPointer() {
    ['touchstart', 'touchmove', 'touchend'].forEach(function (t) {
      sv.addEventListener(t, function (e) { if (e.cancelable) e.preventDefault(); }, { passive: false });
    });
    sv.addEventListener('gesturestart', function (e) { e.preventDefault(); });
    sv.addEventListener('pointerdown', function (ev) {
      if (!G || G.folding || G.pointer !== null || G.solved) return;
      ev.preventDefault();
      G.pointer = ev.pointerId;
      try { sv.setPointerCapture(ev.pointerId); } catch (e) { /* rien */ }
      var u = toUser(ev);
      if (G.tool === 'axis') { G.snap = inGrid(u, 0.5) ? snapPoint(u) : null; drawDynamic(); }
    });
    sv.addEventListener('pointermove', function (ev) {
      if (!G || G.solved) return;
      var u = toUser(ev);
      if (G.pointer === null) {
        if (ev.pointerType === 'mouse' && G.tool === 'axis') {
          var sp = inGrid(u, 0.5) ? snapPoint(u) : null;
          if (!sp !== !G.snap || (sp && key(sp) !== key(G.snap))) { G.snap = sp; drawDynamic(); }
        }
        return;
      }
      if (ev.pointerId !== G.pointer) return;
      if (G.tool === 'axis') { var s2 = inGrid(u, 0.5) ? snapPoint(u) : null; if (!s2 !== !G.snap || (s2 && key(s2) !== key(G.snap))) { G.snap = s2; drawDynamic(); } }
    });
    sv.addEventListener('pointerup', function (ev) {
      if (!G || ev.pointerId !== G.pointer) return;
      G.pointer = null;
      var u = toUser(ev);
      if (G.tool === 'axis') tapAxis(u);
      else if (G.tool === 'erase') eraseAt(u);
      if (ev.pointerType !== 'mouse') G.snap = null;
      drawDynamic(); refreshPanel();
    });
    sv.addEventListener('pointercancel', function () { if (G) { G.pointer = null; G.snap = null; drawDynamic(); } });
  }
  function tapAxis(u) {
    if (!inGrid(u, 0.5)) { G.active = null; return; }
    var p = snapPoint(u);
    if (!G.active) { G.active = p; return; }
    if (key(G.active) === key(p)) { G.active = null; return; }
    var k = A.axisKeyFromPoints(G.active, p);
    if (G.axes.some(function (a) { return a.key === k; })) { U().toast('Tu as déjà tracé cet axe.'); G.active = null; return; }
    pushHistory();
    G.axes.push({ key: k, p: G.active, q: p });
    G.noAxis = false;
    G.active = null;
    afterEdit();
  }
  function distToAxis(ak, u) {
    var s = A.axisSegment(ak, -100, -100, 100, 100), a = s[0], b = s[1];
    var dx = b[0] - a[0], dy = b[1] - a[1];
    return Math.abs(dy * (u[0] - a[0]) - dx * (u[1] - a[1])) / Math.hypot(dx, dy);
  }
  function eraseAt(u) {
    var best = -1, bd = 0.45;
    G.axes.forEach(function (a, i) { var d = distToAxis(a.key, u); if (d < bd) { bd = d; best = i; } });
    if (best < 0) return;
    pushHistory();
    G.axes.splice(best, 1);
    afterEdit();
  }
  function toggleNone() {
    if (!G || G.solved || G.folding) return;
    pushHistory();
    if (G.noAxis) G.noAxis = false;
    else { G.noAxis = true; G.axes = []; G.active = null; }
    afterEdit(); drawDynamic(); refreshPanel();
  }
  function snapshot() { return { axes: G.axes.slice(), noAxis: G.noAxis }; }
  function restore(s) { G.axes = s.axes.slice(); G.noAxis = s.noAxis; }
  function pushHistory() { G.history.push(snapshot()); if (G.history.length > 100) G.history.shift(); G.future = []; }
  function undo() { if (!G || G.solved || !G.history.length) return; G.future.push(snapshot()); restore(G.history.pop()); G.active = null; afterEdit(); drawDynamic(); refreshPanel(); }
  function redo() { if (!G || G.solved || !G.future.length) return; G.history.push(snapshot()); restore(G.future.pop()); G.active = null; afterEdit(); drawDynamic(); refreshPanel(); }
  function afterEdit() {
    if (G.marks) { G.marks = null; setFeedback(null); }
    L.ghost.innerHTML = '';
  }
  document.addEventListener('keydown', function (ev) {
    if (!running || !G || U().modalOpen()) return;
    if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'z') { ev.preventDefault(); if (ev.shiftKey) redo(); else undo(); }
    else if (ev.key === 'Escape') { G.active = null; drawDynamic(); }
  });

  // ---------------------------------------------------------------
  // Retours
  // ---------------------------------------------------------------
  function setFeedback(kind, title, lines, sub) {
    var u = U(), fb = u.$('#fb');
    if (!fb) return;
    if (!kind) { fb.hidden = true; return; }
    fb.hidden = false;
    fb.className = 'feedback ' + kind;
    fb.innerHTML = '<span class="t">' + u.esc(title) + '</span>' + (lines || []).map(function (l) { return '<p>' + u.esc(l) + '</p>'; }).join('') + (sub ? '<p class="s">' + u.esc(sub) + '</p>' : '');
  }
  var FEM = { croix: true, 'flèche': true };
  function subject() {
    if (ch.letter) return 'La lettre ' + ch.letter;
    if (ch.name) return (FEM[ch.name] ? 'Cette ' : /^[aeiouyhéèêâîô]/i.test(ch.name) ? 'Cet ' : 'Ce ') + ch.name;
    return 'Cette figure';
  }
  function axesPhrase(n) { return n === 0 ? "n'a aucun axe de symétrie." : 'a ' + n + ' axe' + (n > 1 ? 's' : '') + ' de symétrie.'; }

  function verify() {
    if (G.folding) return;
    G.active = null; G.help = null;
    if (!G.axes.length && !G.noAxis) {
      setFeedback('info', 'Rien à vérifier.', ['Trace les axes de symétrie, ou touche « Aucun axe » si tu penses qu\'il n\'y en a pas.']);
      drawDynamic(); return;
    }
    G.attempts++;
    var res = A.check(ch, G.axes.map(function (a) { return a.key; }), G.noAxis);
    var u = U();
    if (res.ok) {
      G.solved = true; G.marks = null;
      S.results[S.idx] = { first: G.attempts === 1 && !G.helps, helps: G.helps > 0 };
      drawDynamic(); refreshPanel();
      var mine = G;
      playFolds(ch.axes, true).then(function () {
        if (G !== mine) return; // l'élève est déjà passé au défi suivant
        var lines = [];
        if (G.attempts === 1 && !G.helps) lines.push('Du premier coup !');
        if (res.total === 0) lines.push(ch.halfTurn ? 'Elle peut faire un demi-tour sur elle-même, mais aucun pliage ne marche.' : 'Aucun pliage ne fait se superposer les deux moitiés.');
        else if (res.total > 1) lines.push('Chaque pliage fait se superposer les deux moitiés.');
        setFeedback('ok', 'Bravo ! ' + subject() + ' ' + axesPhrase(res.total), lines);
        refreshPanel();
      });
      return;
    }
    if (res.noAxis) {
      setFeedback('warn', 'Pas tout à fait.', ['Cette figure a au moins un axe de symétrie.', 'Imagine que tu la plies dans toutes les directions.']);
      G.marks = null; refreshPanel(); return;
    }
    G.marks = res;
    drawDynamic(); refreshPanel();
    var nw = res.wrong.length, nm = res.missing.length, nc = res.correct.length;
    if (nw) {
      var lines = [nw === 1 ? "L'axe orange ne marche pas : les deux moitiés ne se superposent pas." : 'Les axes orange ne marchent pas : les deux moitiés ne se superposent pas.'];
      if (nc) lines.push(nc === 1 ? 'Ton axe vert est juste.' : 'Tes axes verts sont justes.');
      if (res.total === 0 && G.attempts >= 2) lines.push('Et si cette figure n\'avait aucun axe ?');
      setFeedback('warn', nw + nm <= 2 ? 'Presque !' : 'Pas encore.', lines, 'Efface ' + (nw === 1 ? "l'axe orange" : 'les axes orange') + ' avec l\'outil Effacer.');
      playFolds([res.wrong[0]], false);
      return;
    }
    var diagMissing = res.missing.some(function (k) { return k[0] === 'd' || k[0] === 'a'; });
    setFeedback('warn', 'Presque !', [(nc > 1 ? 'Tes axes sont justes,' : 'Ton axe est juste,') + ' mais il en manque.'],
      G.attempts >= 2 && diagMissing ? 'Pense aussi aux diagonales.' : null);
  }

  // ---------------------------------------------------------------
  // Pliage animé autour d'un axe quelconque
  // ---------------------------------------------------------------
  function normalOf(ak) {
    var t = ak.split(':'), ty = t[0], a, b, c;
    if (ty === 'v') { a = 1; b = 0; c = -Number(t[1]); }
    else if (ty === 'h') { a = 0; b = 1; c = -Number(t[1]); }
    else if (ty === 'd') { a = 1; b = -1; c = -Number(t[1]); }
    else if (ty === 'a') { a = 1; b = 1; c = -Number(t[1]); }
    else { var v = t[1].split(',').map(Number); a = v[0]; b = v[1]; c = v[2]; }
    var n = Math.hypot(a, b);
    return { nx: a / n, ny: b / n, c: c / n };
  }
  function foldMatrix(ak, theta) {
    var N = normalOf(ak), f = 1 - Math.cos(theta);
    return [1 - f * N.nx * N.nx, -f * N.nx * N.ny, -f * N.nx * N.ny, 1 - f * N.ny * N.ny, -f * N.c * N.nx, -f * N.c * N.ny];
  }
  function playFold(ak, success) {
    var u = U(), pal = P();
    var mine = G;
    return new Promise(function (resolve) {
      L.ghost.innerHTML = '';
      var glow = axisLine(ak, { stroke: success ? pal.ok : pal.warn, 'stroke-width': 0.28, opacity: 0.22 }, L.ghost);
      var g = svg('g', {}, L.ghost);
      drawFigure(g, success ? pal.ok : pal.warn, 0.1, 0.14, success ? null : '0.2 0.12');
      var dur = u.prefs.reduce ? 0 : (u.SPEEDS[u.prefs.speed] || 1500) * 0.8;
      G.folding = true;
      var t0 = null;
      function frame(ts) {
        if (G !== mine || !sv || !sv.isConnected) { mine.folding = false; resolve(); return; }
        if (t0 === null) t0 = ts;
        var k = dur ? Math.min(1, (ts - t0) / dur) : 1;
        var e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        g.setAttribute('transform', 'matrix(' + foldMatrix(ak, e * Math.PI).join(' ') + ')');
        if (k < 1) requestAnimationFrame(frame);
        else {
          mine.folding = false;
          if (success) setTimeout(function () { if (glow && glow.parentNode) { g.remove(); glow.remove(); } resolve(); }, dur ? 350 : 0);
          else resolve();
        }
      }
      requestAnimationFrame(frame);
    });
  }
  function playFolds(keys, success) {
    var p = Promise.resolve();
    keys.forEach(function (k) { p = p.then(function () { return playFold(k, success); }); });
    if (!keys.length) p = p.then(function () { return wobble(); });
    return p;
  }
  // figure sans axe : petite secousse, aucun pliage à montrer
  function wobble() { return new Promise(function (r) { setTimeout(r, 250); }); }
  function replayFold() {
    if (!G || G.folding) return;
    if (G.solved) { playFolds(ch.axes, true); return; }
    if (G.marks && G.marks.wrong.length) { playFolds([G.marks.wrong[0]], false); return; }
    U().toast('Vérifie d\'abord ta réponse.');
  }

  // ---------------------------------------------------------------
  // Aide progressive
  // ---------------------------------------------------------------
  function missingAxes() {
    var mine = new Set(G.axes.map(function (a) { return a.key; }));
    return ch.axes.filter(function (k) { return !mine.has(k); });
  }
  // pour une figure sans axe : le pliage le plus tentant (celui qui superpose le plus d'arêtes)
  function temptingAxis() {
    var E = U().E, set = E.primitiveEdges(E.linesToSegs(ch.lines));
    var cx = Math.round(ch.center[0]), cy = Math.round(ch.center[1]);
    var best = null, bs = -1;
    ['v:' + cx, 'h:' + cy, 'd:' + (cx - cy), 'a:' + (cx + cy)].forEach(function (k) {
      var n = 0;
      set.forEach(function (e) {
        var t = e.split('|'), a = A.reflectAxisKey(k, t[0].split(',').map(Number)), b = A.reflectAxisKey(k, t[1].split(',').map(Number));
        var k1 = a.join(',') + '|' + b.join(','), k2 = b.join(',') + '|' + a.join(',');
        if (set.has(k1) || set.has(k2)) n++;
      });
      if (n > bs) { bs = n; best = k; }
    });
    return best;
  }
  function help() {
    if (!G || G.solved || G.folding) return;
    G.helps++;
    G.helpLevel = Math.min(G.helpLevel + 1, 4);
    var total = ch.axes.length, miss = missingAxes();
    G.help = null;
    if (G.helpLevel === 1) {
      setFeedback('help', 'Un axe de symétrie, c\'est une ligne de pliage.', ['Si tu plies la figure sur cette ligne, les deux moitiés se recouvrent exactement.', 'Pense à toutes les directions.']);
    } else if (G.helpLevel === 2) {
      if (total) setFeedback('help', subject() + ' ' + axesPhrase(total), [G.axes.length ? 'Compare avec ce que tu as tracé.' : 'À toi de les trouver.']);
      else setFeedback('help', 'Plie-la dans ta tête.', ['Essaie à la verticale, à l\'horizontale et en diagonale.', 'Est-ce qu\'un de ces pliages marche vraiment ?']);
    } else if (!total) {
      var k = temptingAxis();
      setFeedback('help', 'Même ce pliage ne marche pas.', ['Les deux moitiés ne se superposent pas.', 'Cette figure n\'a aucun axe de symétrie.']);
      playFold(k, false);
    } else if (!miss.length) {
      setFeedback('help', 'Tu as déjà tous les axes justes.', ['Efface ceux qui sont en trop, puis vérifie.']);
    } else if (G.helpLevel === 3) {
      var ak = miss[0], pts = A.latticePointsOn(ak, ch.center);
      var mid = Math.floor(pts.length / 2), pick = [pts[Math.max(0, mid - 2)], pts[Math.min(pts.length - 1, mid + 2)]];
      G.help = { points: pick }; G.tool = 'axis';
      setFeedback('help', 'Un axe passe par ces deux points.', ['Il est ' + A.axisDirName(ak) + '.']);
    } else {
      G.help = { axis: miss[0] }; G.tool = 'axis';
      setFeedback('help', 'Voici un axe qui manque.', ['Trace-le par-dessus avec l\'outil Tracer.'], miss.length > 1 ? 'Il en manque encore d\'autres.' : null);
      G.helpLevel = 3; // le prochain appui montre l'axe suivant
    }
    drawDynamic(); refreshPanel();
  }

  // ---------------------------------------------------------------
  // Suite, bilan, quitter
  // ---------------------------------------------------------------
  function next() {
    if (S.idx < A.SERIES_LENGTH - 1) startChallenge(S.idx + 1);
    else renderEnd();
  }
  function renderEnd() {
    var u = U(), ser = S.series;
    u.done['A-' + ser.series] = true; u.save('symetrix.done', u.done);
    var res = S.results.filter(Boolean);
    var first = res.filter(function (r) { return r.first; }).length;
    var withHelp = res.filter(function (r) { return r.helps; }).length;
    var after = res.length - first - withHelp;
    var info = A.SERIES[ser.series - 1];
    G = null; sv = null;
    u.setUrl(null);
    u.app.innerHTML =
      '<header class="topbar"><span class="logo">' + u.logoSvg() + '<span>SYMÉTRIX</span></span><span class="pill axeo-pill">Axéo</span><span class="spacer"></span>' + u.nightBtn() + '</header>' +
      '<div class="end"><svg class="trophy" viewBox="0 0 140 140" aria-hidden="true"><rect x="35" y="35" width="70" height="70" fill="#2563EB" fill-opacity=".12" stroke="#2563EB" stroke-width="5"/>' +
      '<g stroke="#16A34A" stroke-width="4" stroke-dasharray="8 6"><line x1="70" y1="14" x2="70" y2="126"/><line x1="14" y1="70" x2="126" y2="70"/><line x1="22" y1="22" x2="118" y2="118"/><line x1="118" y1="22" x2="22" y2="118"/></g></svg>' +
      '<h1>Série terminée !</h1><p>Tu as réussi les ' + A.SERIES_LENGTH + ' défis de la série « ' + u.esc(info.name) + ' ».</p>' +
      '<ul class="stats"><li><b>' + first + '</b>du premier coup</li><li><b>' + Math.max(0, after) + '</b>après une correction</li><li><b>' + withHelp + '</b>avec de l\'aide</li></ul>' +
      '<div class="end-actions"><button class="btn primary big" id="eAgain">Nouvelle série</button><button class="btn big" id="eMenu">Choisir une autre série</button><button class="btn big" id="eHome">Retour au laboratoire</button></div>' +
      '<p>Code de cette série : <b>' + u.esc(ser.code) + '</b></p></div>';
    u.$('#eAgain').onclick = function () { start(A.newCode(ser.series), 0); };
    u.$('#eMenu').onclick = menu;
    u.$('#eHome').onclick = u.renderHome;
    u.bindNight();
  }
  function confirmQuit() {
    var u = U();
    var hasWork = G && !G.solved && (G.axes.length || G.noAxis);
    if (!hasWork) { menu(); return; }
    u.openModal('<h2 id="modalTitle">Quitter ce défi ?</h2><p style="margin:0">Tes axes ne seront pas gardés.</p>' +
      '<div class="row"><button class="btn" id="qNo">Continuer le défi</button><button class="btn primary" id="qYes">Quitter</button></div>',
      function (box) {
        box.querySelector('#qNo').onclick = u.closeModal;
        box.querySelector('#qYes').onclick = function () { u.closeModal(); menu(); };
      });
  }

  window.SymAxeo = {
    menu: menu, start: start,
    stop: function () { running = false; G = null; sv = null; },
    active: function () { return running && !!G && !!sv; },
    redraw: function () { if (G && sv) { drawStatic(); drawDynamic(); refreshPanel(); } },
    state: function () { return { S: S, G: G, ch: ch }; }
  };
})();
