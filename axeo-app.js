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
    if (window.SymTrap) window.SymTrap.stop();
    running = false; G = null; sv = null;
    u.setUrl(null);
    var list = A.SERIES;
    u.app.innerHTML = (u.labBg ? '<div class="lab-bg lab-bg-menu">' + u.labBg('axeo') + '</div>' : '') +
      '<header class="topbar">' + u.backLink('mBack') + '<span class="logo">' + u.logoSvg() + '<span>AXÉO</span></span>' +
      '<span class="spacer"></span><button class="btn icon-btn" id="mSet" aria-label="Paramètres">' + u.ICONS.gear + '</button>' +
      u.nightBtn() + '</header>' +
      '<div class="menu"><h1>Axéo <small>Je reconnais.</small></h1>' +
      '<h2>Série</h2><div class="series-grid">' +
      list.map(function (s) {
        var isDone = u.done['A-' + s.n];
        return '<button class="series-card" data-s="' + s.n + '" aria-pressed="' + (s.n === S.seriesN) + '"><span class="n">Série ' + s.n + '</span><b>' + u.esc(s.name) + '</b><span class="d">' + u.esc(s.desc) + '</span>' + (isDone ? '<span class="done">✓ réussie</span>' : '') + '</button>';
      }).join('') + '</div>' +
      '<div class="start"><button class="btn primary big" id="mGo">Commencer la série</button></div>' + u.codeFormHtml() + '</div>';
    u.bindCodeForm();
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
    if (!ser) { u.toast("Ce code n'existe pas."); menu(); return; }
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
      '<header class="topbar"><span class="logo">' + u.logoSvg() + '<span>AXÉO</span></span>' +
      '<span class="crumb">Série ' + S.series.series + '</span><span class="crumb series">' + u.esc(sInfo.name) + '</span>' +
      '<span class="crumb">Défi ' + (S.idx + 1) + ' / ' + n + '</span><span class="dots" aria-hidden="true">' + dots + '</span>' +
      '<span class="spacer"></span><button class="code-chip" id="gCode" title="Code de la série">Code : ' + u.esc(S.series.code) + '</button>' +
      '<button class="btn icon-btn" id="gSet" aria-label="Paramètres">' + u.ICONS.gear + '</button>' +
      u.nightBtn() + '<button class="btn" id="gBack">Retour</button></header>' +
      '<div class="game-body"><main class="board">' +
      '<div class="board-head"><p class="consigne">' + (ch.pair ? 'Ces deux images sont-elles symétriques ? Trace l\'axe, ou touche « Aucun axe ».' : 'Trace tous les axes de symétrie de la figure.') + '</p>' +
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
    if (ch.pair) return 'Ce dessin';
    if (ch.letter) return (ch.digit ? 'Le chiffre ' : 'La lettre ') + ch.letter;
    if (ch.name) return (ch.fem || FEM[ch.name] ? 'Cette ' : /^[aeiouyhéèêâîô]/i.test(ch.name) ? 'Cet ' : 'Ce ') + ch.name;
    return 'Cette figure';
  }
  function axesPhrase(n) { return n === 0 ? "n'a aucun axe de symétrie." : 'a ' + n + ' axe' + (n > 1 ? 's' : '') + ' de symétrie.'; }
  function bravoTitle(total) {
    if (ch.pair === 'mirror') return 'Bravo ! Les deux images sont symétriques par rapport à cet axe.';
    if (ch.pair === 'slide') return 'Bravo ! Ces deux images ne sont pas symétriques.';
    if (ch.pair === 'turn') return 'Bravo ! Ces deux images ne sont pas symétriques.';
    return 'Bravo ! ' + subject() + ' ' + axesPhrase(total);
  }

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
        if (ch.pair === 'slide') lines.push("L'image a seulement glissé : elle n'est pas retournée comme dans un miroir.");
        else if (ch.pair === 'turn') lines.push("L'image a tourné d'un demi-tour : ce n'est pas un reflet.");
        else if (res.total === 0) lines.push(ch.halfTurn ? 'Elle peut faire un demi-tour sur elle-même, mais aucun pliage ne marche.' : 'Aucun pliage ne fait se superposer les deux moitiés.');
        else if (res.total > 1) lines.push('Chaque pliage fait se superposer les deux moitiés.');
        setFeedback('ok', bravoTitle(res.total), lines);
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
  // moitié du quadrillage située d'un côté de l'axe (polygone)
  function halfPlane(ak, sign) {
    var N = normalOf(ak), x0 = 0, y0 = 0, x1 = ch.W, y1 = ch.H;
    var rect = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], out = [];
    function sd(p) { return sign * (N.nx * p[0] + N.ny * p[1] + N.c); }
    for (var i = 0; i < 4; i++) {
      var a = rect[i], b = rect[(i + 1) % 4], da = sd(a), db = sd(b);
      if (da >= 0) out.push(a);
      if ((da >= 0) !== (db >= 0)) { var t = da / (da - db); out.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]); }
    }
    return out;
  }
  var clipSeq = 0;
  function clipFor(poly, parent) {
    var id = 'axclip' + (++clipSeq);
    var cp = svg('clipPath', { id: id }, parent);
    svg('polygon', { points: poly.map(function (p) { return p.join(','); }).join(' ') }, cp);
    return 'url(#' + id + ')';
  }
  function animate(dur, from, to, onStep) {
    return new Promise(function (resolve) {
      if (!dur) { onStep(to); resolve(); return; }
      var t0 = null;
      function frame(ts) {
        if (!sv || !sv.isConnected) { resolve(); return; }
        if (t0 === null) t0 = ts;
        var k = Math.min(1, (ts - t0) / dur);
        var e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        onStep(from + (to - from) * e);
        if (k < 1) requestAnimationFrame(frame); else resolve();
      }
      requestAnimationFrame(frame);
    });
  }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  // Pliage d'une vraie feuille : la moitié de la feuille se soulève, passe par-dessus l'axe
  // et vient se poser sur l'autre moitié (comme du papier calque). Puis la feuille se déplie.
  function playFold(ak, success) {
    var u = U(), pal = P(), mine = G;
    var speed = u.prefs.reduce ? 0 : (u.SPEEDS[u.prefs.speed] || 1500);
    L.ghost.innerHTML = '';
    G.folding = true;
    var defs = svg('defs', {}, L.ghost);
    var stayPoly = halfPlane(ak, 1), foldPoly = halfPlane(ak, -1);
    var col = success ? pal.ok : pal.warn;
    // l'axe brille pendant le pliage
    var glow = axisLine(ak, { stroke: col, 'stroke-width': 0.3, opacity: 0.25 }, L.ghost);
    // ombre portée de la feuille soulevée
    var shadow = svg('polygon', { points: foldPoly.map(function (p) { return p.join(','); }).join(' '), fill: '#000', opacity: 0 }, L.ghost);
    // la feuille qui se plie : papier, quadrillage, demi-figure
    var sheet = svg('g', {}, L.ghost);
    var inner = svg('g', { 'clip-path': clipFor(foldPoly, defs) }, sheet);
    var paper = svg('polygon', { points: foldPoly.map(function (p) { return p.join(','); }).join(' '), fill: u.prefs.night ? '#1F2552' : '#FFFFFF', stroke: pal.border, 'stroke-width': 0.06 }, inner);
    var gridG = svg('g', { opacity: 0.8 }, inner);
    for (var x = 1; x < ch.W; x++) svg('line', { x1: x, y1: 0, x2: x, y2: ch.H, stroke: pal.grid, 'stroke-width': 0.025 }, gridG);
    for (var y = 1; y < ch.H; y++) svg('line', { x1: 0, y1: y, x2: ch.W, y2: y, stroke: pal.grid, 'stroke-width': 0.025 }, gridG);
    var front = svg('g', {}, inner), back = svg('g', { opacity: 0 }, inner);
    drawFigure(front, pal.model, 0.1, 0.1, null);
    drawFigure(back, col, 0.13, 0.2, success ? null : '0.22 0.12');
    // la moitié qui ne bouge pas, au-dessus du fond mais sous la feuille
    L.figure.style.visibility = 'hidden';
    var stay = svg('g', { 'clip-path': clipFor(stayPoly, defs) }, L.ghost);
    drawFigure(stay, pal.model, 0.1, 0.1, null);
    L.ghost.insertBefore(stay, shadow);
    var N = normalOf(ak);
    function setT(theta) {
      sheet.setAttribute('transform', 'matrix(' + foldMatrix(ak, theta).join(' ') + ')');
      var sn = Math.sin(theta), c = Math.cos(theta);
      shadow.setAttribute('opacity', ((u.prefs.night ? 0.45 : 0.2) * sn).toFixed(3));
      shadow.setAttribute('transform', 'translate(' + (0.18 * sn) + ',' + (0.28 * sn) + ') matrix(' + foldMatrix(ak, theta).join(' ') + ')');
      // la feuille devient transparente en se posant (papier calque) pour voir si tout se superpose
      paper.setAttribute('fill-opacity', (c > 0 ? 0.96 : 0.96 - 0.78 * Math.min(1, -c * 1.4)).toFixed(3));
      gridG.setAttribute('opacity', (c > 0 ? 0.8 : 0.25).toFixed(2));
      front.setAttribute('opacity', c > 0 ? 1 : 0);
      back.setAttribute('opacity', c > 0 ? 0 : Math.min(1, -c * 1.6).toFixed(3));
    }
    function cleanup() {
      if (L.figure) L.figure.style.visibility = '';
      mine.folding = false;
    }
    setT(0.0001);
    return animate(speed, 0, Math.PI, setT)
      .then(function () { return wait(speed ? (success ? 650 : 1100) : 0); })
      .then(function () { return animate(speed * 0.6, Math.PI, 0, setT); })
      .then(function () {
        if (G !== mine) { mine.folding = false; return; }
        L.ghost.innerHTML = '';
        cleanup();
        if (!success) {
          // on laisse le reflet orange en pointillés pour montrer ce qui ne colle pas
          var gh = svg('g', { transform: 'matrix(' + foldMatrix(ak, Math.PI).join(' ') + ')' }, L.ghost);
          drawFigure(gh, pal.warn, 0.1, 0.1, '0.2 0.12');
          axisLine(ak, { stroke: pal.warn, 'stroke-width': 0.28, opacity: 0.18 }, L.ghost);
        }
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
      '<header class="topbar"><span class="logo">' + u.logoSvg() + '<span>AXÉO</span></span><span class="spacer"></span>' + u.nightBtn() + '</header>' +
      '<div class="end"><svg class="trophy" viewBox="0 0 140 140" aria-hidden="true"><rect x="35" y="35" width="70" height="70" fill="#2563EB" fill-opacity=".12" stroke="#2563EB" stroke-width="5"/>' +
      '<g stroke="#16A34A" stroke-width="4" stroke-dasharray="8 6"><line x1="70" y1="14" x2="70" y2="126"/><line x1="14" y1="70" x2="126" y2="70"/><line x1="22" y1="22" x2="118" y2="118"/><line x1="118" y1="22" x2="22" y2="118"/></g></svg>' +
      '<h1>Série terminée !</h1><p>Tu as réussi les ' + A.SERIES_LENGTH + ' défis de la série « ' + u.esc(info.name) + ' ».</p>' +
      '<ul class="stats"><li><b>' + first + '</b>du premier coup</li><li><b>' + Math.max(0, after) + '</b>après une correction</li><li><b>' + withHelp + '</b>avec de l\'aide</li></ul>' +
      '<div class="end-actions"><button class="btn primary big" id="eAgain">Nouvelle série</button><button class="btn big" id="eMenu">Choisir une autre série</button><a class="btn big" id="eHome" href="' + u.esc(window.SITE_BACK || 'jeux-geometrie.html') + '">Jeux de géométrie</a></div>' +
      '<p>Code de cette série : <b>' + u.esc(ser.code) + '</b></p></div>';
    u.$('#eAgain').onclick = function () { start(A.newCode(ser.series), 0); };
    u.$('#eMenu').onclick = menu;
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
