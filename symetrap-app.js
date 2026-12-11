/* Symétrap : « Je corrige ». Le robot a construit le reflet d'une figure.
   1. Repérer ses erreurs, 2. les réparer. Utilise window.SymUI (symetrix-app.js) et symetrap-engine.js. */
(function () {
  'use strict';
  var T = window.TrapEngine;
  function U() { return window.SymUI; }
  function E0() { return window.SymEngine; }
  var PAD = 0.9;
  var S = { seriesN: 1, series: null, idx: 0, results: [] };
  var G = null, ch = null, sv = null, L = {};
  var running = false;
  // « repérer » et « réparer » se ressemblent : quand les deux mots sont visibles, on met en gras la lettre qui change
  var REPERER = '<span class="w">Rep<b class="diff">é</b>rer</span>', REPARER = '<span class="w">Rép<b class="diff">a</b>rer</span>';

  var ROBOT = '<svg class="robot" viewBox="0 0 64 64" aria-hidden="true"><line x1="32" y1="6" x2="32" y2="14" stroke="currentColor" stroke-width="3"/><circle cx="32" cy="5" r="4" fill="#EA580C"/>' +
    '<rect x="12" y="14" width="40" height="30" rx="9" fill="none" stroke="currentColor" stroke-width="3.5"/><circle class="eye" cx="24" cy="28" r="4.5" fill="currentColor"/><circle class="eye" cx="40" cy="28" r="4.5" fill="currentColor"/>' +
    '<path d="M24 37 q8 5 16 0" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><rect x="20" y="47" width="24" height="14" rx="4" fill="none" stroke="currentColor" stroke-width="3.5"/></svg>';

  // ---------------------------------------------------------------
  // Menu
  // ---------------------------------------------------------------
  function menu() {
    var u = U();
    u.leaveMiroir();
    if (window.SymAxeo) window.SymAxeo.stop();
    running = false; G = null; sv = null;
    u.setUrl(null);
    u.app.innerHTML = (u.labBg ? '<div class="lab-bg lab-bg-menu">' + u.labBg('symetrap') + '</div>' : '') +
      '<header class="topbar">' + u.backLink('mBack') + '<span class="logo">' + u.logoSvg() + '<span>SYMÉTRAP</span></span>' +
      '<span class="spacer"></span><button class="btn icon-btn" id="mSet" aria-label="Paramètres">' + u.ICONS.gear + '</button>' + u.nightBtn() + '</header>' +
      '<div class="menu"><h1>Symétrap <small>Je corrige.</small></h1>' +
      '<p class="trap-intro">' + ROBOT + '<span>Le robot a construit des reflets… mais il se trompe parfois. D\'abord, ' + REPERER.toLowerCase() + ' ses erreurs. Ensuite, les ' + REPARER.toLowerCase() + '.</span></p>' +
      '<h2>Série</h2><div class="series-grid">' +
      T.SERIES.map(function (s) {
        var isDone = u.done['T-' + s.n];
        return '<button class="series-card" data-s="' + s.n + '" aria-pressed="' + (s.n === S.seriesN) + '"><span class="n">Série ' + s.n + '</span><b>' + u.esc(s.name) + '</b><span class="d">' + u.esc(s.desc) + '</span>' + (isDone ? '<span class="done">✓ réussie</span>' : '') + '</button>';
      }).join('') + '</div>' +
      '<div class="start"><button class="btn primary big" id="mGo">Commencer la série</button></div>' + u.codeFormHtml() + '</div>';
    u.bindCodeForm();
    u.$('#mSet').onclick = function () { u.openSettings(); };
    u.app.querySelectorAll('[data-s]').forEach(function (b) { b.onclick = function () { S.seriesN = Number(b.dataset.s); menu(); }; });
    u.$('#mGo').onclick = function () { start(T.newCode(S.seriesN), 0); };
    u.bindNight();
  }

  // ---------------------------------------------------------------
  // Séries et défis
  // ---------------------------------------------------------------
  function start(code, idx) {
    var u = U();
    var ser = T.makeSeries(code);
    if (!ser) { u.toast("Ce code n'existe pas."); menu(); return; }
    u.leaveMiroir();
    if (window.SymAxeo) window.SymAxeo.stop();
    S.series = ser; S.seriesN = ser.series; S.results = [];
    running = true;
    startChallenge(Math.max(0, Math.min(T.SERIES_LENGTH - 1, idx || 0)));
  }
  function startChallenge(i) {
    S.idx = i;
    ch = S.series.challenges[i];
    U().setUrl(S.series.code, i);
    G = {
      phase: 'find', found: new Set(), misses: 0, okTaps: new Set(),
      pos: ch.verts.map(function (v) { return v.start.slice(); }),
      sel: null, history: [], helps: 0, helpLevel: 0, help: null, checks: 0,
      stillWrong: null, solved: false, folding: false, pointer: null, snap: null
    };
    renderGame();
  }

  function renderGame() {
    var u = U(), sInfo = T.SERIES[S.series.series - 1], n = T.SERIES_LENGTH, dots = '';
    for (var i = 0; i < n; i++) dots += '<span class="dot ' + (i < S.idx ? 'done' : i === S.idx ? 'now' : '') + '"></span>';
    u.app.innerHTML =
      '<div class="game">' +
      '<header class="topbar"><span class="logo">' + u.logoSvg() + '<span>SYMÉTRAP</span></span>' +
      '<span class="crumb">Série ' + S.series.series + '</span><span class="crumb series">' + u.esc(sInfo.name) + '</span>' +
      '<span class="crumb">Défi ' + (S.idx + 1) + ' / ' + n + '</span><span class="dots" aria-hidden="true">' + dots + '</span>' +
      '<span class="spacer"></span><button class="code-chip" id="gCode" title="Code de la série">Code : ' + u.esc(S.series.code) + '</button>' +
      '<button class="btn icon-btn" id="gSet" aria-label="Paramètres">' + u.ICONS.gear + '</button>' +
      u.nightBtn() + '<button class="btn" id="gBack">Retour</button></header>' +
      '<div class="game-body"><main class="board">' +
      '<div class="board-head"><p class="consigne" id="consigne"></p>' +
      '<div class="legend" aria-hidden="true"><span><i style="background:var(--blue)"></i>Modèle</span><span><i style="background:var(--violet-2)"></i>Reflet du robot</span></div></div>' +
      '<div class="board-svg"><svg id="sv" role="img" aria-label="Quadrillage"></svg></div></main>' +
      '<aside class="panel">' +
      '<section class="card trap-steps"><div class="steps" aria-label="Étapes"><span class="step" data-step="find"><i>1</i>' + REPERER + '</span><span class="arrow">→</span><span class="step" data-step="fix"><i>2</i>' + REPARER + '</span></div>' +
      '<div class="robot-row">' + ROBOT + '<p class="bubble" id="bubble"></p></div>' +
      '<div class="undo-row" id="undoRow"><button class="btn" id="bUndo">↶ Annuler</button></div>' +
      '<div class="disp-row" role="group" aria-label="Affichage"><button class="disp" data-disp="grid" aria-pressed="false">Quadrillage</button><button class="disp" data-disp="dots" aria-pressed="false">Points</button></div></section>' +
      '<div class="feedback-wrap"><section class="feedback info" id="fb" aria-live="polite" hidden></section></div>' +
      '<div class="actions"><button class="btn primary big" id="bMain"></button>' +
      '<div class="row"><button class="btn soft" id="bFold">Revoir le pliage</button><button class="btn soft" id="bHelp">Besoin d\'aide ?</button></div></div>' +
      '</aside></div></div>';
    sv = u.$('#sv');
    u.$('#gBack').onclick = confirmQuit;
    u.$('#gSet').onclick = function () { u.openSettings(S.series.code); };
    u.$('#gCode').onclick = function () { u.openSettings(S.series.code); };
    u.$('#bMain').onclick = mainAction;
    u.$('#bUndo').onclick = undo;
    u.$('#bHelp').onclick = help;
    u.$('#bFold').onclick = function () { if (G.solved && !G.folding) playFold(true); };
    u.app.querySelectorAll('.disp').forEach(function (b) {
      b.onclick = function () { u.prefs.display = b.dataset.disp; u.save('symetrix.prefs', u.prefs); drawStatic(); drawDynamic(); refreshPanel(); };
    });
    u.bindNight();
    bindPointer();
    drawStatic(); drawDynamic(); refreshPanel();
  }

  function refreshPanel() {
    var u = U();
    if (!G) return;
    var phase = G.solved ? 'done' : G.phase;
    u.app.querySelectorAll('.step').forEach(function (s) {
      s.classList.toggle('now', s.dataset.step === phase);
      s.classList.toggle('past', phase === 'done' || (phase === 'fix' && s.dataset.step === 'find'));
    });
    var consigne = u.$('#consigne'), bubble = u.$('#bubble'), main = u.$('#bMain');
    if (G.solved) {
      consigne.textContent = 'Défi réussi !';
      bubble.textContent = 'Merci ! Mon reflet est parfait maintenant.';
      main.textContent = S.idx === T.SERIES_LENGTH - 1 ? 'Voir le bilan' : 'Défi suivant';
    } else if (G.phase === 'find') {
      consigne.textContent = 'Touche les points que le robot a mal placés.';
      bubble.textContent = G.found.size ? 'Oups… tu en as trouvé ' + G.found.size + '. Il y en a d\'autres ?' : 'J\'ai construit le reflet ! Est-ce que tout est juste ?';
      main.innerHTML = G.found.size ? '<span class="w">J\'ai fini de rep<b class="diff">é</b>rer</span>' : 'Tout est juste !';
    } else {
      consigne.textContent = 'Touche un point rouge, puis touche sa bonne place.';
      bubble.textContent = G.sel != null ? 'Où dois-je mettre le point ' + nameOf(G.sel) + ' ?' : 'Aide-moi à remettre mes points à la bonne place.';
      main.textContent = 'Vérifier';
    }
    u.$('#undoRow').style.display = G.phase !== 'fix' || G.solved ? 'none' : '';
    u.$('#bUndo').disabled = !G.history.length;
    u.$('#bFold').setAttribute('aria-disabled', String(!G.solved));
    u.app.querySelectorAll('.disp').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.disp === (u.prefs.display || 'grid'))); });
  }
  function nameOf(id) { return (ch.verts[id].name || '?') + '\''; }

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
    ['grid', 'axis', 'model', 'ghost', 'help', 'robot', 'marks', 'labels', 'preview'].forEach(function (n) { L[n] = svg('g', { 'data-layer': n }, sv); });
    svg('rect', { x: 0, y: 0, width: ch.W, height: ch.H, fill: pal.board }, L.grid);
    if (u.prefs.display === 'dots') {
      for (var dx = 0; dx <= ch.W; dx++) for (var dy = 0; dy <= ch.H; dy++) svg('circle', { cx: dx, cy: dy, r: 0.055, fill: pal.dot }, L.grid);
    } else {
      for (var x = 1; x < ch.W; x++) svg('line', { x1: x, y1: 0, x2: x, y2: ch.H, stroke: pal.grid, 'stroke-width': 0.025 }, L.grid);
      for (var y = 1; y < ch.H; y++) svg('line', { x1: 0, y1: y, x2: ch.W, y2: y, stroke: pal.grid, 'stroke-width': 0.025 }, L.grid);
      svg('rect', { x: 0, y: 0, width: ch.W, height: ch.H, fill: 'none', stroke: pal.border, 'stroke-width': 0.03 }, L.grid);
    }
    var a = axisEnds();
    svg('line', { x1: a[0][0], y1: a[0][1], x2: a[1][0], y2: a[1][1], stroke: pal.amber, 'stroke-width': 0.08, 'stroke-dasharray': '0.3 0.2' }, L.axis);
    drawModel(L.model, pal.model, 0.09, 0.1);
    ch.labels.forEach(function (lb) { label(lb.p, lb.name, pal.model, L.labels); });
  }
  function axisEnds() { var k = ch.axis.k; return ch.axis.dir === 'v' ? [[k, -0.6], [k, ch.H + 0.6]] : [[-0.6, k], [ch.W + 0.6, k]]; }
  function drawModel(parent, color, sw, fo) {
    ch.modelLines.forEach(function (l) {
      var pts = l.p.map(function (p) { return p.join(','); }).join(' ');
      if (l.c) svg('polygon', { points: pts, fill: color, 'fill-opacity': fo, stroke: color, 'stroke-width': sw, 'stroke-linejoin': 'round' }, parent);
      else svg('polyline', { points: pts, fill: 'none', stroke: color, 'stroke-width': sw, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, parent);
    });
  }
  function label(p, text, color, parent) {
    // le nom se place à l'extérieur, en s'éloignant du centre de la figure
    var c = centerOf(p), dx = p[0] - c[0], dy = p[1] - c[1], n = Math.hypot(dx, dy) || 1;
    var t = svg('text', { x: p[0] + dx / n * 0.48, y: p[1] + dy / n * 0.48 + 0.16, 'text-anchor': 'middle', class: 'vlabel', fill: color }, parent);
    t.textContent = text;
  }
  var centers = {};
  function centerOf(p) {
    var side = Math.sign(signed(p)) || 1;
    if (!centers[side]) {
      var sx = 0, sy = 0, n = 0;
      ch.verts.forEach(function (v) { var q = side === Math.sign(signed(v.model)) ? v.model : v.truth; sx += q[0]; sy += q[1]; n++; });
      centers[side] = [sx / n, sy / n];
    }
    return centers[side];
  }
  function signed(p) { return ch.axis.dir === 'v' ? p[0] - ch.axis.k : p[1] - ch.axis.k; }
  function drawDynamic() {
    var pal = P();
    centers = {};
    L.robot.innerHTML = ''; L.marks.innerHTML = ''; L.preview.innerHTML = ''; L.help.innerHTML = '';
    L.labels.querySelectorAll('.rl').forEach(function (n) { n.remove(); });
    var col = G.solved ? pal.ok : pal.student;
    ch.lines.forEach(function (l) {
      var pts = l.ids.map(function (id) { return G.pos[id].join(','); }).join(' ');
      if (l.c) svg('polygon', { points: pts, fill: col, 'fill-opacity': 0.1, stroke: col, 'stroke-width': 0.09, 'stroke-linejoin': 'round' }, L.robot);
      else svg('polyline', { points: pts, fill: 'none', stroke: col, 'stroke-width': 0.09, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, L.robot);
    });
    ch.verts.forEach(function (v, id) {
      if (!v.name || E0().onAxis(v.model, ch.axis)) return; // un point sur l'axe est son propre reflet
      var p = G.pos[id], found = G.found.has(id), still = G.stillWrong && G.stillWrong.indexOf(id) >= 0;
      var c = G.solved ? pal.ok : found ? pal.warn : pal.student;
      svg('circle', { cx: p[0], cy: p[1], r: 0.15, fill: c, stroke: pal.halo, 'stroke-width': 0.04 }, L.robot);
      label(p, v.name + '\'', c, L.labels);
      L.labels.lastChild.classList.add('rl');
      if (found && !G.solved) {
        svg('circle', { cx: p[0], cy: p[1], r: 0.42, fill: 'none', stroke: pal.warn, 'stroke-width': 0.08, 'stroke-dasharray': still ? '0.12 0.08' : 'none' }, L.marks);
        if (G.phase === 'find') {
          svg('path', { d: 'M' + (p[0] + 0.32) + ' ' + (p[1] - 0.62) + 'l0.26 0.26m0 -0.26l-0.26 0.26', stroke: pal.warn, 'stroke-width': 0.08, 'stroke-linecap': 'round' }, L.marks);
        }
      }
      if (G.okTaps.has(id) && G.phase === 'find') {
        svg('path', { d: 'M' + (p[0] + 0.28) + ' ' + (p[1] - 0.5) + 'l0.12 0.14 0.24 -0.3', fill: 'none', stroke: pal.ok, 'stroke-width': 0.07, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, L.marks);
      }
    });
    if (G.sel != null) {
      var sp = G.pos[G.sel];
      svg('circle', { cx: sp[0], cy: sp[1], r: 0.5, fill: 'none', stroke: pal.student, 'stroke-width': 0.08, 'stroke-dasharray': '0.14 0.08' }, L.preview);
      if (G.snap) svg('circle', { cx: G.snap[0], cy: G.snap[1], r: 0.18, fill: 'none', stroke: pal.student, 'stroke-width': 0.05 }, L.preview);
    }
    drawHelp();
  }

  // ---------------------------------------------------------------
  // Toucher
  // ---------------------------------------------------------------
  function toUser(ev) {
    var pt = sv.createSVGPoint(); pt.x = ev.clientX; pt.y = ev.clientY;
    var p = pt.matrixTransform(sv.getScreenCTM().inverse());
    return [p.x, p.y];
  }
  function snapPoint(u) { return [Math.max(0, Math.min(ch.W, Math.round(u[0]))), Math.max(0, Math.min(ch.H, Math.round(u[1])))]; }
  function nearestVert(u) {
    var best = -1, bd = 0.55;
    ch.verts.forEach(function (v, id) { if (!v.name || E0().onAxis(v.model, ch.axis)) return; var p = G.pos[id], d = Math.hypot(p[0] - u[0], p[1] - u[1]); if (d < bd) { bd = d; best = id; } });
    return best;
  }
  function bindPointer() {
    ['touchstart', 'touchmove', 'touchend'].forEach(function (t) {
      sv.addEventListener(t, function (e) { if (e.cancelable) e.preventDefault(); }, { passive: false });
    });
    sv.addEventListener('gesturestart', function (e) { e.preventDefault(); });
    sv.addEventListener('pointerdown', function (ev) {
      if (!G || G.folding || G.solved || G.pointer !== null) return;
      ev.preventDefault();
      G.pointer = ev.pointerId;
      try { sv.setPointerCapture(ev.pointerId); } catch (e) { /* rien */ }
    });
    sv.addEventListener('pointermove', function (ev) {
      if (!G || G.solved || G.phase !== 'fix' || G.sel == null) return;
      var sp = snapPoint(toUser(ev));
      if (!G.snap || sp[0] !== G.snap[0] || sp[1] !== G.snap[1]) { G.snap = sp; drawDynamic(); }
    });
    sv.addEventListener('pointerup', function (ev) {
      if (!G || ev.pointerId !== G.pointer) return;
      G.pointer = null;
      var u = toUser(ev);
      if (G.phase === 'find') tapFind(u); else tapFix(u);
      if (ev.pointerType !== 'mouse') G.snap = null;
      drawDynamic(); refreshPanel();
    });
    sv.addEventListener('pointercancel', function () { if (G) { G.pointer = null; G.snap = null; } });
  }
  function tapFind(u) {
    var id = nearestVert(u);
    if (id < 0 || G.found.has(id)) return;
    G.help = null;
    if (ch.errors.indexOf(id) >= 0) {
      G.found.add(id);
      setFeedback('ok', 'Bien vu ! Le point ' + nameOf(id) + ' est faux.', [explain(id)]);
    } else {
      G.misses++;
      G.okTaps.add(id);
      setFeedback('info', 'Non, le point ' + nameOf(id) + ' est juste.', ['Il est à la même distance de l\'axe que ' + ch.verts[id].name + ', sur la même ligne.']);
    }
  }
  // ce qui ne va pas, dit simplement
  function explain(id) {
    var v = ch.verts[id], p = G.pos[id], t = v.truth;
    var dir = ch.axis.dir, along = dir === 'v' ? p[1] !== t[1] : p[0] !== t[0];
    if (along) return 'Il n\'est pas sur la même ligne que ' + v.name + ' : il est décalé.';
    var dp = Math.abs(signed(p)), dt = Math.abs(signed(t));
    return dp > dt ? 'Il est trop loin de l\'axe.' : 'Il est trop près de l\'axe.';
  }
  function tapFix(u) {
    var id = nearestVert(u);
    if (G.sel == null) {
      if (id >= 0 && G.found.has(id)) { G.sel = id; G.help = null; setFeedback(null); }
      else if (id >= 0) U().toast('Ce point est juste : touche un point rouge.');
      return;
    }
    if (id === G.sel) { G.sel = null; return; }
    if (id >= 0 && G.found.has(id) && id !== G.sel) { G.sel = id; return; }
    var q = snapPoint(u);
    if (ch.verts.some(function (v, k) { return k !== G.sel && G.pos[k][0] === q[0] && G.pos[k][1] === q[1]; })) { U().toast('Il y a déjà un point ici.'); return; }
    G.history.push(G.pos.map(function (p) { return p.slice(); }));
    G.pos[G.sel] = q;
    G.sel = null; G.stillWrong = null;
    setFeedback(null);
  }
  function undo() {
    if (!G || !G.history.length || G.solved) return;
    G.pos = G.history.pop(); G.sel = null; G.stillWrong = null;
    drawDynamic(); refreshPanel();
  }
  document.addEventListener('keydown', function (ev) {
    if (!running || !G || U().modalOpen()) return;
    if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'z') { ev.preventDefault(); undo(); }
    else if (ev.key === 'Escape') { G.sel = null; drawDynamic(); refreshPanel(); }
  });

  // ---------------------------------------------------------------
  // Étapes
  // ---------------------------------------------------------------
  function setFeedback(kind, title, lines, sub) {
    var u = U(), fb = u.$('#fb');
    if (!fb) return;
    if (!kind) { fb.hidden = true; return; }
    fb.hidden = false;
    fb.className = 'feedback ' + kind;
    fb.innerHTML = '<span class="t">' + title + '</span>' + (lines || []).map(function (l) { return '<p>' + u.esc(l) + '</p>'; }).join('') + (sub ? '<p class="s">' + sub + '</p>' : '');
  }
  function mainAction() {
    if (!G || G.folding) return;
    if (G.solved) { next(); return; }
    G.help = null;
    if (G.phase === 'find') {
      var all = ch.errors.every(function (id) { return G.found.has(id); });
      if (!all) {
        G.misses++;
        setFeedback('warn', G.found.size ? 'Pas encore : il reste au moins une erreur.' : 'Le robot s\'est trompé quelque part.', ['Compare chaque point avec son modèle : même distance de l\'axe, et sur la même ligne.']);
        drawDynamic(); refreshPanel(); return;
      }
      if (!ch.errors.length) { win(); return; }
      G.phase = 'fix'; G.helpLevel = 0;
      setFeedback('ok', 'Bravo, tu as repéré toutes les erreurs !', ['Maintenant, répare-les : touche un point rouge, puis sa bonne place.'], 'Étape 2 : ' + REPARER.toLowerCase() + '.');
      drawDynamic(); refreshPanel(); return;
    }
    G.checks++;
    var wrong = T.wrongIds(ch, G.pos);
    if (!wrong.length) { win(); return; }
    G.stillWrong = wrong;
    setFeedback('warn', 'Pas encore !', [wrong.length === 1 ? 'Le point ' + nameOf(wrong[0]) + ' n\'est pas à sa place.' : 'Les points ' + wrong.map(nameOf).join(', ') + ' ne sont pas à leur place.', explain(wrong[0])]);
    drawDynamic(); refreshPanel();
  }
  function win() {
    G.solved = true; G.sel = null; G.stillWrong = null;
    var first = !G.misses && !G.helps && G.checks <= 1;
    S.results[S.idx] = { first: first, helps: G.helps > 0 };
    drawDynamic(); refreshPanel();
    var mine = G;
    playFold(true).then(function () {
      if (G !== mine) return;
      var lines = [];
      if (first) lines.push('Du premier coup !');
      setFeedback('ok', ch.errors.length ? 'Bravo, le reflet est réparé !' : 'Bravo ! Le robot n\'avait fait aucune erreur.', lines.concat(['Plié sur l\'axe, le modèle et son reflet se superposent.']));
      refreshPanel();
    });
  }

  // ---------------------------------------------------------------
  // Aide
  // ---------------------------------------------------------------
  function help() {
    if (!G || G.solved || G.folding) return;
    G.helps++;
    G.helpLevel = Math.min(G.helpLevel + 1, 3);
    G.help = null;
    if (G.phase === 'find') {
      var left = ch.errors.filter(function (id) { return !G.found.has(id); });
      if (G.helpLevel === 1 || !left.length) {
        setFeedback('help', 'Comment trouver une erreur ?', ['Pour chaque point du robot, compte les carreaux jusqu\'à l\'axe.', 'Il doit être à la même distance que son modèle, et sur la même ligne.']);
      } else if (G.helpLevel === 2) {
        G.help = { model: left[0] };
        setFeedback('help', 'Regarde bien le point ' + ch.verts[left[0]].name + '.', ['Compare-le avec son reflet ' + nameOf(left[0]) + '.']);
      } else {
        G.help = { model: left[0], guide: true };
        setFeedback('help', 'Compte les carreaux.', [ch.verts[left[0]].name + ' est à ' + Math.abs(signed(ch.verts[left[0]].model)) + ' carreaux de l\'axe. Et ' + nameOf(left[0]) + ' ?']);
      }
    } else {
      var w = T.wrongIds(ch, G.pos);
      if (!w.length) { setFeedback('help', 'Tout semble à sa place.', ['Touche Vérifier.']); }
      else if (G.helpLevel === 1) {
        setFeedback('help', 'Où va le point ?', ['Pars du modèle, traverse l\'axe tout droit, et compte autant de carreaux de l\'autre côté.']);
      } else if (G.helpLevel === 2) {
        G.help = { model: w[0], guide: true };
        setFeedback('help', 'Suis la ligne pointillée.', [ch.verts[w[0]].name + ' est à ' + Math.abs(signed(ch.verts[w[0]].model)) + ' carreaux de l\'axe : ' + nameOf(w[0]) + ' aussi, de l\'autre côté.']);
      } else {
        G.help = { model: w[0], guide: true, target: true };
        setFeedback('help', 'Voici la bonne place de ' + nameOf(w[0]) + '.', ['Touche le point rouge, puis le rond jaune.']);
      }
    }
    drawDynamic(); refreshPanel();
  }
  function drawHelp() {
    if (!G.help) return;
    var pal = P(), id = G.help.model, m = ch.verts[id].model, t = ch.verts[id].truth;
    svg('circle', { cx: m[0], cy: m[1], r: 0.42, fill: 'none', stroke: pal.amber, 'stroke-width': 0.08 }, L.help);
    if (G.help.guide) {
      var a = ch.axis.dir === 'v' ? [m[0], m[1]] : [m[0], m[1]], b = t;
      svg('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1], stroke: pal.amber, 'stroke-width': 0.06, 'stroke-dasharray': '0.14 0.12' }, L.help);
      // numéros des carreaux, de chaque côté de l'axe
      var d = Math.abs(signed(m)), sg = Math.sign(signed(m));
      for (var i = 1; i <= d; i++) {
        [sg, -sg].forEach(function (s, side) {
          if (side === 1 && !G.help.target && G.phase === 'find') return;
          var off = ch.axis.k + s * (i - 0.5);
          var c = ch.axis.dir === 'v' ? [off, m[1] - 0.32] : [m[0] + 0.32, off];
          var tx = svg('text', { x: c[0], y: c[1] + 0.12, 'text-anchor': 'middle', class: 'vlabel', fill: pal.amber }, L.help);
          tx.textContent = String(d - i + 1);
        });
      }
    }
    if (G.help.target) svg('circle', { cx: t[0], cy: t[1], r: 0.34, fill: 'none', stroke: pal.amber, 'stroke-width': 0.09 }, L.help);
  }

  // ---------------------------------------------------------------
  // Pliage final : la feuille du modèle se plie sur l'axe et se pose sur le reflet réparé
  // ---------------------------------------------------------------
  function halfPlane(sign) {
    var k = ch.axis.k, W = ch.W, H = ch.H;
    if (ch.axis.dir === 'v') return sign < 0 ? [[0, 0], [k, 0], [k, H], [0, H]] : [[k, 0], [W, 0], [W, H], [k, H]];
    return sign < 0 ? [[0, 0], [W, 0], [W, k], [0, k]] : [[0, k], [W, k], [W, H], [0, H]];
  }
  function foldMatrix(theta) {
    var c = Math.cos(theta), k = ch.axis.k;
    return ch.axis.dir === 'v' ? [c, 0, 0, 1, k * (1 - c), 0] : [1, 0, 0, c, 0, k * (1 - c)];
  }
  function animate(dur, from, to, step) {
    return new Promise(function (resolve) {
      if (!dur) { step(to); resolve(); return; }
      var t0 = null;
      function frame(ts) {
        if (!sv || !sv.isConnected) { resolve(); return; }
        if (t0 === null) t0 = ts;
        var k = Math.min(1, (ts - t0) / dur), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        step(from + (to - from) * e);
        if (k < 1) requestAnimationFrame(frame); else resolve();
      }
      requestAnimationFrame(frame);
    });
  }
  function playFold(success) {
    var u = U(), pal = P(), mine = G;
    var speed = u.prefs.reduce ? 0 : (u.SPEEDS[u.prefs.speed] || 1500);
    var side = Math.sign(signed(ch.verts[0].model)) || -1;
    var poly = halfPlane(side).map(function (p) { return p.join(','); }).join(' ');
    L.ghost.innerHTML = '';
    G.folding = true;
    var shadow = svg('polygon', { points: poly, fill: '#000', opacity: 0 }, L.ghost);
    var sheet = svg('g', {}, L.ghost);
    var paper = svg('polygon', { points: poly, fill: u.prefs.night ? '#1F2552' : '#FFFFFF', stroke: pal.border, 'stroke-width': 0.06 }, sheet);
    var front = svg('g', {}, sheet), back = svg('g', { opacity: 0 }, sheet);
    drawModel(front, pal.model, 0.1, 0.1);
    drawModel(back, success ? pal.ok : pal.warn, 0.13, 0.2);
    L.model.style.visibility = 'hidden';
    function setT(th) {
      var m = 'matrix(' + foldMatrix(th).join(' ') + ')', sn = Math.sin(th), c = Math.cos(th);
      sheet.setAttribute('transform', m);
      shadow.setAttribute('transform', 'translate(' + (0.18 * sn) + ',' + (0.28 * sn) + ') ' + m);
      shadow.setAttribute('opacity', ((u.prefs.night ? 0.45 : 0.2) * sn).toFixed(3));
      paper.setAttribute('fill-opacity', (c > 0 ? 0.96 : 0.96 - 0.78 * Math.min(1, -c * 1.4)).toFixed(3));
      front.setAttribute('opacity', c > 0 ? 1 : 0);
      back.setAttribute('opacity', c > 0 ? 0 : Math.min(1, -c * 1.6).toFixed(3));
    }
    setT(0.0001);
    return animate(speed, 0, Math.PI, setT)
      .then(function () { return new Promise(function (r) { setTimeout(r, speed ? 650 : 0); }); })
      .then(function () { return animate(speed * 0.6, Math.PI, 0, setT); })
      .then(function () {
        mine.folding = false;
        if (G !== mine) return;
        L.ghost.innerHTML = '';
        L.model.style.visibility = '';
      });
  }

  // ---------------------------------------------------------------
  // Suite, bilan, quitter
  // ---------------------------------------------------------------
  function next() { if (S.idx < T.SERIES_LENGTH - 1) startChallenge(S.idx + 1); else renderEnd(); }
  function renderEnd() {
    var u = U(), ser = S.series;
    u.done['T-' + ser.series] = true; u.save('symetrix.done', u.done);
    var res = S.results.filter(Boolean);
    var first = res.filter(function (r) { return r.first; }).length;
    var withHelp = res.filter(function (r) { return r.helps; }).length;
    var after = Math.max(0, res.length - first - withHelp);
    var info = T.SERIES[ser.series - 1];
    G = null; sv = null;
    u.setUrl(null);
    u.app.innerHTML =
      '<header class="topbar"><span class="logo">' + u.logoSvg() + '<span>SYMÉTRAP</span></span><span class="spacer"></span>' + u.nightBtn() + '</header>' +
      '<div class="end"><div class="end-robot">' + ROBOT + '</div>' +
      '<h1>Série terminée !</h1><p>Le robot te remercie : tu as corrigé les ' + T.SERIES_LENGTH + ' reflets de la série « ' + u.esc(info.name) + ' ».</p>' +
      '<ul class="stats"><li><b>' + first + '</b>du premier coup</li><li><b>' + after + '</b>après une correction</li><li><b>' + withHelp + '</b>avec de l\'aide</li></ul>' +
      '<div class="end-actions"><button class="btn primary big" id="eAgain">Nouvelle série</button><button class="btn big" id="eMenu">Choisir une autre série</button><a class="btn big" href="' + u.esc(window.SITE_BACK || 'jeux-geometrie.html') + '">Jeux de géométrie</a></div>' +
      '<p>Code de cette série : <b>' + u.esc(ser.code) + '</b></p></div>';
    u.$('#eAgain').onclick = function () { start(T.newCode(ser.series), 0); };
    u.$('#eMenu').onclick = menu;
    u.bindNight();
  }
  function confirmQuit() {
    var u = U();
    var hasWork = G && !G.solved && (G.found.size || G.history.length);
    if (!hasWork) { menu(); return; }
    u.openModal('<h2 id="modalTitle">Quitter ce défi ?</h2><p style="margin:0">Ton travail ne sera pas gardé.</p>' +
      '<div class="row"><button class="btn" id="qNo">Continuer le défi</button><button class="btn primary" id="qYes">Quitter</button></div>',
      function (box) {
        box.querySelector('#qNo').onclick = u.closeModal;
        box.querySelector('#qYes').onclick = function () { u.closeModal(); menu(); };
      });
  }

  window.SymTrap = {
    menu: menu, start: start,
    stop: function () { running = false; G = null; sv = null; },
    active: function () { return running && !!G && !!sv; },
    redraw: function () { if (G && sv) { drawStatic(); drawDynamic(); refreshPanel(); } },
    state: function () { return { S: S, G: G, ch: ch }; }
  };
})();
