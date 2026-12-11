/* Symétrix, tests du moteur géométrique.
   Utilisés par symetrix-tests.html (navigateur) et exécutables avec Node. */
(function (root) {
  'use strict';
  var E = root.SymEngine || (typeof require !== 'undefined' ? require('./symetrix-engine.js') : null);
  var tests = [];
  function test(name, fn) { tests.push({ name: name, fn: fn }); }
  function eq(a, b, msg) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((msg || '') + ' attendu ' + JSON.stringify(b) + ', obtenu ' + JSON.stringify(a)); }
  function ok(c, msg) { if (!c) throw new Error(msg || 'condition fausse'); }
  var V = function (k) { return E.makeAxis('v', k); }, H = function (k) { return E.makeAxis('h', k); };

  // --- Réflexion ---
  test('Réflexion par rapport à un axe vertical', function () { eq(E.reflectPoint([2, 3], V(5)), [8, 3]); });
  test('Réflexion par rapport à un axe horizontal', function () { eq(E.reflectPoint([2, 3], H(4)), [2, 5]); });
  test('Réflexion par rapport à un axe oblique (formule générale)', function () {
    eq(E.reflectOnLine([3, 1], 1, -1, 0), [1, 3]);
    eq(E.reflectOnLine([1, 2], 1, 1, -6), [4, 5]);
  });
  test('Axe décalé par rapport au centre du quadrillage', function () { eq(E.reflectPoint([2, 0], V(7)), [12, 0]); });
  test("Un point sur l'axe reste invariant", function () {
    eq(E.reflectPoint([8, 4], V(8)), [8, 4]); eq(E.reflectPoint([3, 6], H(6)), [3, 6]);
  });
  test('Conservation des longueurs', function () {
    var r = E.rng(7);
    for (var i = 0; i < 200; i++) {
      var p = [Math.floor(r() * 16), Math.floor(r() * 10)], q = [Math.floor(r() * 16), Math.floor(r() * 10)];
      var ax = r() < 0.5 ? V(Math.floor(r() * 16)) : H(Math.floor(r() * 10));
      ok(Math.abs(E.dist(p, q) - E.dist(E.reflectPoint(p, ax), E.reflectPoint(q, ax))) < 1e-12);
    }
  });
  test("Le segment PP' est perpendiculaire à l'axe", function () {
    var lines = [[1, 0, -8], [0, 1, -6], [1, -1, 0], [1, 1, -6], [2, 1, -3]];
    lines.forEach(function (L) {
      var p = [3, 1], q = E.reflectOnLine(p, L[0], L[1], L[2]);
      var dir = [L[1], -L[0]]; // vecteur directeur de l'axe
      ok(Math.abs((q[0] - p[0]) * dir[0] + (q[1] - p[1]) * dir[1]) < 1e-12);
    });
  });
  test("Égalité des distances à l'axe", function () {
    var ax = V(8);
    [[2, 3], [11, 7], [8, 1]].forEach(function (p) {
      var q = E.reflectPoint(p, ax);
      eq(E.signedDist(q, ax), -E.signedDist(p, ax));
    });
  });
  test('Une double réflexion restitue la figure', function () {
    var ax = H(5), segs = [[[1, 1], [4, 2]], [[4, 2], [2, 4]]];
    ok(E.sameSet(E.primitiveEdges(E.reflectSegs(E.reflectSegs(segs, ax), ax)), E.primitiveEdges(segs)));
  });
  test("Réflexion d'une case", function () {
    eq(E.reflectCell([5, 2], V(6)), [6, 2]); eq(E.reflectCell([0, 0], V(6)), [11, 0]); eq(E.reflectCell([3, 4], H(5)), [3, 5]);
  });

  // --- Validation des segments ---
  var ax8 = V(8);
  var model = [[[2, 2], [5, 2]], [[5, 2], [6, 6]], [[6, 6], [2, 2]]];
  var target = E.reflectSegs(model, ax8); // (14,2)-(11,2)-(10,6)
  test('Construction correcte acceptée', function () { ok(E.compareSegments(target, target, model, ax8).ok); });
  test('Ordre des sommets et sens de tracé différents', function () {
    var st = [[[14, 2], [10, 6]], [[11, 2], [14, 2]], [[10, 6], [11, 2]]];
    ok(E.compareSegments(st, target, model, ax8).ok);
  });
  test('Segment tracé en plusieurs morceaux / point intermédiaire', function () {
    var st = [[[11, 2], [12, 2]], [[12, 2], [14, 2]], [[14, 2], [10, 6]], [[10, 6], [11, 2]]];
    ok(E.compareSegments(st, target, model, ax8).ok);
  });
  test('Deux segments séparés par un vide ne sont pas fusionnés', function () {
    var a = E.primitiveEdges([[[0, 0], [2, 0]], [[3, 0], [5, 0]]]), b = E.primitiveEdges([[[0, 0], [5, 0]]]);
    ok(!E.sameSet(a, b));
  });
  test('Erreur de distance détectée', function () {
    var st = [[[14, 2], [11, 2]], [[11, 2], [9, 6]], [[9, 6], [14, 2]]];
    var res = E.compareSegments(st, target, model, ax8);
    ok(!res.ok); eq(res.wrong.length, 1); eq(res.wrong[0].type, 'distance');
  });
  test("Erreur d'alignement détectée", function () {
    var st = [[[14, 2], [11, 2]], [[11, 2], [10, 5]], [[10, 5], [14, 2]]];
    eq(E.compareSegments(st, target, model, ax8).wrong[0].type, 'alignement');
  });
  test('Sommet du mauvais côté détecté', function () {
    var st = [[[14, 2], [11, 2]], [[11, 2], [6, 6]], [[6, 6], [14, 2]]];
    eq(E.compareSegments(st, target, model, ax8).wrong[0].type, 'cote');
  });
  test("Point de l'axe déplacé détecté", function () {
    var m = [[[8, 1], [5, 3]], [[5, 3], [8, 5]]], t = E.reflectSegs(m, ax8);
    var st = [[[9, 1], [11, 3]], [[11, 3], [8, 5]]];
    var res = E.compareSegments(st, t, m, ax8);
    ok(!res.ok); eq(res.wrong[0].type, 'invariant');
  });
  test('Segment manquant détecté', function () {
    var res = E.compareSegments(target.slice(0, 2), target, model, ax8);
    ok(!res.ok); ok(res.missingEdges > 0); eq(res.wrong.length, 0);
  });
  test("Arête du modèle posée sur l'axe : rien à retracer", function () {
    var m = [[[8, 1], [8, 5]], [[8, 5], [5, 5]], [[5, 5], [8, 1]]], t = E.reflectSegs(m, ax8);
    var st = [[[8, 5], [11, 5]], [[11, 5], [8, 1]]];
    ok(E.compareSegments(st, t, m, ax8).ok);
  });

  // --- Validation des cases ---
  test('Cases : correct, en trop, manquante, mauvaise couleur', function () {
    var t = new Map([['6,1', 0], ['7,1', 1]]);
    ok(E.compareCells(new Map([['6,1', 0], ['7,1', 1]]), t).ok);
    var r = E.compareCells(new Map([['6,1', 0], ['7,1', 0], ['9,3', 0]]), t);
    eq(r.extra.length, 1); eq(r.wrongColor.length, 1); eq(r.missing.length, 0);
    eq(E.compareCells(new Map([['6,1', 0]]), t).missing.length, 1);
  });

  // --- Symétries parasites ---
  test('Rectangle : symétrique parallèlement (refusé comme modèle)', function () {
    var rect = [[[1, 1], [4, 1]], [[4, 1], [4, 3]], [[4, 3], [1, 3]], [[1, 3], [1, 1]]];
    ok(E.segsParallelSymmetric(rect, 'v')); ok(E.segsParallelSymmetric(rect, 'h'));
  });
  test('Triangle quelconque : pas de symétrie parasite', function () {
    var tri = [[[0, 0], [4, 1]], [[4, 1], [1, 3]], [[1, 3], [0, 0]]];
    ok(!E.segsParallelSymmetric(tri, 'v')); ok(!E.segsParallelSymmetric(tri, 'h'));
  });
  test('Figure non centrée sur le quadrillage', function () {
    var m = [[[1, 7], [3, 9]]], ax = V(5), t = E.reflectSegs(m, ax);
    eq(t, [[[9, 7], [7, 9]]]);
  });

  // --- Codes courts ---
  test('Codes courts : 2 lettres, 2 chiffres, aller-retour exact', function () {
    for (var N = 0; N < E.CODE_SPACE; N += 37) {
      var c = E.encode(N);
      ok(/^[A-Z2-9]{4}$/.test(c), c);
      ok((c.match(/[A-Z]/g) || []).length === 2, c + ' : pas exactement 2 lettres');
      ok(!/[01OIL]/.test(c), c + ' : caractère ambigu');
      eq(E.decode(c), N);
    }
    eq(E.CODE_SPACE, 203136);
  });
  test('Codes : niveau et série retrouvés, codes invalides refusés', function () {
    [1, 2].forEach(function (l) { E.SERIES[l].forEach(function (s) {
      for (var i = 0; i < 20; i++) { var info = E.parseCode(E.newCode(l, s.n)); eq([info.level, info.series], [l, s.n]); }
    }); });
    ok(E.parseCode('ABCD') === null); ok(E.parseCode('2345') === null); ok(E.parseCode('A0B2') === null); ok(E.parseCode('AB2') === null);
    ok(E.parseCode(E.newCode(1, 1).toLowerCase()) !== null);
  });

  // --- Générateur ---
  function checkChallenge(c, label) {
    ok(!c.fallback, label + ' : défi de secours utilisé');
    var ax = c.axis;
    if (c.kind === 'segments') {
      var pts = []; c.model.concat(c.target).forEach(function (s) { pts.push(s[0], s[1]); });
      pts.forEach(function (p) {
        ok(Number.isInteger(p[0]) && Number.isInteger(p[1]), label + ' : point non entier');
        ok(p[0] >= 0 && p[1] >= 0 && p[0] <= c.W && p[1] <= c.H, label + ' : hors de la grille ' + p);
      });
      ok(E.sameSet(E.primitiveEdges(E.reflectSegs(c.target, ax)), E.primitiveEdges(c.model)), label + ' : reflet incohérent');
      ok(!E.segsParallelSymmetric(c.model, ax.dir), label + ' : symétrie parasite');
      var sides = new Set(); c.model.forEach(function (s) { [s[0], s[1]].forEach(function (p) { var d = E.signedDist(p, ax); if (d) sides.add(Math.sign(d)); }); });
      if (c.crossing) ok(sides.size === 2 && c.series === 6, label + ' : figure à cheval mal placée');
      else ok(sides.size === 1, label + ' : le modèle traverse l\'axe');
      ok(E.compareSegments(c.target, c.target, c.model, ax).ok, label + ' : la solution n\'est pas acceptée');
      ok(c.labels.length >= 2, label + ' : sommets non nommés');
    } else {
      c.modelCells.forEach(function (m) {
        ok(m.x >= 0 && m.y >= 0 && m.x < c.W && m.y < c.H, label + ' : case hors grille');
        var t = E.reflectCell([m.x, m.y], ax);
        ok(c.targetCells.get(t[0] + ',' + t[1]) === m.col, label + ' : reflet de case incohérent');
        ok(t[0] >= 0 && t[1] >= 0 && t[0] < c.W && t[1] < c.H, label + ' : reflet hors grille');
      });
      ok(!E.cellsParallelSymmetric(c.modelCells, ax.dir), label + ' : symétrie parasite (cases)');
      ok(E.compareCells(c.targetCells, c.targetCells).ok, label + ' : la solution n\'est pas acceptée');
    }
  }
  function corner(pts, i) { var n = pts.length; return [pts[(i - 1 + n) % n], pts[i], pts[(i + 1) % n]]; }
  function seriesChecks(level, n, c, label) {
    if (level !== 2) {
      var nCells = c.modelCells.length;
      var bounds = { 1: [3, 5], 2: [6, 9], 3: [9, 14], 4: [15, 22] }[n];
      ok(nCells >= bounds[0] && nCells <= bounds[1], label + ' : ' + nCells + ' cases');
      return;
    }
    var line = c.modelLines[0].p;
    var segs = c.model;
    // qualité : côtés assez longs, pas d'angle trop aigu
    segs.forEach(function (sg) { ok(E.dist(sg[0], sg[1]) >= 1.4 - 1e-9, label + ' : côté trop court'); });
    if (n === 1) ok(segs.every(function (sg) { return sg[0][0] === sg[1][0] || sg[0][1] === sg[1][1]; }), label + ' : série 1 non droite');
    if (n === 2) ok(segs.some(function (sg) { return sg[0][0] !== sg[1][0] && sg[0][1] !== sg[1][1]; }), label + ' : série 2 sans biais');
    if (n === 3) { ok(line.length >= 3 && line.length <= 4, label + ' : sommets'); ok(E.concaveCount(line) === 0, label + ' : non convexe'); }
    if (n === 4) { ok(line.length >= 5 && line.length <= 6, label + ' : sommets'); ok(E.concaveCount(line) >= 1, label + ' : pas creuse'); }
    if (n === 5) {
      ok(segs.some(function (sg) { return E.onAxis(sg[0], c.axis) || E.onAxis(sg[1], c.axis); }), label + " : aucun sommet sur l'axe");
      ok(c.modelLines.length >= 2, label + ' : pas de trait intérieur');
    }
    if (n === 6 && !c.crossing) {
      var crossing = false;
      for (var i = 0; i < segs.length; i++) for (var j = i + 1; j < segs.length; j++) if (E.properCross(segs[i][0], segs[i][1], segs[j][0], segs[j][1])) crossing = true;
      ok(crossing, label + ' : aucun trait croisé');
    }
    ok(!Array.from(E.primitiveEdges(segs)).some(function (e) { return E.edgeOnAxis(e, c.axis); }), label + " : arête sur l'axe");
  }
  [1, 2].forEach(function (level) {
    E.SERIES[level].forEach(function (s) {
      test('Générateur, niveau ' + level + ' série ' + s.n + ' (' + s.name + ')', function () {
        for (var i = 0; i < 60; i++) {
          var code = E.newCode(level, s.n);
          var ser = E.makeSeries(code);
          ser.challenges.forEach(function (c, k) {
            var label = code + ' défi ' + (k + 1);
            checkChallenge(c, label);
            seriesChecks(level, s.n, c, label);
          });
        }
      });
    });
  });
  test('Même code, même série (reproductibilité)', function () {
    var code = E.newCode(2, 5), a = E.makeSeries(code), b = E.makeSeries(code);
    eq(JSON.stringify(a.challenges.map(function (c) { return c.model; })), JSON.stringify(b.challenges.map(function (c) { return c.model; })));
  });
  test('Variété : les défis d\'une série sont différents', function () {
    var ser = E.makeSeries(E.newCode(2, 4));
    var keys = new Set(ser.challenges.map(function (c) { return JSON.stringify(c.model); }));
    ok(keys.size === ser.challenges.length);
  });

  test('Série 6 du niveau 2 : deux figures à cheval sur l\'axe, sans segment à retracer par-dessus', function () {
    for (var k = 0; k < 40; k++) {
      var ser = E.makeSeries(E.newCode(2, 6));
      eq(ser.challenges.filter(function (c) { return c.crossing; }).length, 2);
      ser.challenges.filter(function (c) { return c.crossing; }).forEach(function (c) {
        var m = E.primitiveEdges(c.model), t = E.primitiveEdges(c.target), shared = 0;
        t.forEach(function (e) { if (m.has(e)) shared++; });
        eq(shared, 0);
        var res = E.compareSegments(c.target, c.target, c.model, c.axis);
        ok(res.ok);
      });
    }
  });

  // --- Axéo : reconnaître les axes ---
  var AX = root.AxeoEngine || (typeof require !== 'undefined' ? require('./axeo-engine.js') : null);
  test('Axéo : nombre d\'axes des formes connues', function () {
    var want = { carre: 4, carrePointe: 4, rectangle: 2, losange: 2, triIso: 1, triRectIso: 1, triQuel: 0, trapIso: 1, trapRect: 0, parallelo: 0, cerfVolant: 1, hexagone: 2, octogone: 4, maison: 1, croix: 4, fleche: 1 };
    Object.keys(want).forEach(function (k) { eq(AX.axesOf(AX.SHAPES[k].lines).axes.length, want[k], k); });
  });
  test('Axéo : le rectangle n\'a pas d\'axe en diagonale', function () { eq(AX.axesOf(AX.SHAPES.rectangle.lines).axes.sort(), ['h:0', 'v:0']); });
  test('Axéo : nombre d\'axes des lettres', function () {
    var want = { A: 1, B: 1, C: 1, D: 1, E: 1, F: 0, H: 2, I: 2, K: 1, L: 0, M: 1, N: 0, O: 2, P: 0, S: 0, T: 1, U: 1, V: 1, W: 1, X: 2, Y: 1, Z: 0 };
    Object.keys(want).forEach(function (k) { eq(AX.axesOf(AX.LETTERS[k]).axes.length, want[k], k); });
  });
  test('Axéo : un axe tracé par deux points quelconques', function () {
    eq(AX.axisKeyFromPoints([3, 0], [3, 9]), 'v:3');
    eq(AX.axisKeyFromPoints([0, 5], [7, 5]), 'h:5');
    eq(AX.axisKeyFromPoints([2, 1], [6, 5]), AX.axisKeyFromPoints([9, 8], [4, 3]));
    eq(AX.axisKeyFromPoints([1, 9], [4, 6]), 'a:10');
    ok(AX.axisKeyFromPoints([0, 0], [2, 1]).indexOf('o:') === 0);
  });
  test('Axéo : correction juste, presque, fausse, aucun axe', function () {
    var c = { axes: ['v:5', 'h:4'] };
    ok(AX.check(c, ['h:4', 'v:5'], false).ok);
    var p = AX.check(c, ['v:5'], false); ok(!p.ok); eq(p.missing, ['h:4']); eq(p.wrong, []);
    var w = AX.check(c, ['v:5', 'd:1'], false); eq(w.wrong, ['d:1']);
    ok(!AX.check(c, [], true).ok); ok(AX.check({ axes: [] }, [], true).ok);
  });
  test('Axéo : 50 séries par niveau, toutes les figures tiennent et ont le bon nombre d\'axes', function () {
    for (var n = 1; n <= 5; n++) for (var k = 0; k < 50; k++) {
      var ser = AX.makeSeries(AX.newCode(n));
      eq(ser.challenges.length, 6);
      ser.challenges.forEach(function (c) {
        var b = c.bbox; ok(b.x0 >= 1 && b.y0 >= 1 && b.x1 <= AX.W - 1 && b.y1 <= AX.H - 1, 'hors du quadrillage');
        eq(AX.axesOf(c.lines).axes.length, c.axes.length);
      });
    }
  });
  test('Axéo : un code Axéo ne lance pas Miroir, et inversement', function () {
    var a = AX.newCode(3); eq(E.parseCode(a).game, 'axeo'); ok(E.makeSeries(a) === null);
    ok(AX.makeSeries(E.newCode(2, 3)) === null);
  });

  // --- Symétrap : les erreurs du robot ---
  var TR = root.TrapEngine || (typeof require !== 'undefined' ? require('./symetrap-engine.js') : null);
  test('Symétrap : 40 séries par niveau, erreurs du bon nombre, réparables, jamais sur l\'axe', function () {
    for (var n = 1; n <= 5; n++) for (var k = 0; k < 40; k++) {
      var ser = TR.makeSeries(TR.newCode(n)), info = TR.SERIES[n - 1];
      ok(ser, 'série ' + n + ' non générée');
      var zeros = 0;
      ser.challenges.forEach(function (c) {
        var start = c.verts.map(function (v) { return v.start; });
        eq(TR.wrongIds(c, start).sort().join(), c.errors.slice().sort().join());
        eq(TR.wrongIds(c, c.verts.map(function (v) { return v.truth; })).length, 0);
        if (!c.errors.length) zeros++;
        else ok(c.errors.length >= info.errors[0] && c.errors.length <= info.errors[1]);
        c.errors.forEach(function (id) {
          var v = c.verts[id];
          ok(v.name, 'erreur sur un point sans nom');
          ok(!E.onAxis(v.start, c.axis) && Math.sign(E.signedDist(v.start, c.axis)) === Math.sign(E.signedDist(v.truth, c.axis)), 'erreur du mauvais côté');
        });
      });
      eq(zeros, info.zero);
      ok(!ser.challenges[0].errors.length === false || info.zero === 0 || ser.challenges[0].errors.length > 0);
    }
  });
  test('Symétrap : un code Symétrap ne lance ni Miroir ni Axéo', function () {
    var c = TR.newCode(2); eq(E.parseCode(c).game, 'trap'); ok(E.makeSeries(c) === null); ok(AX.makeSeries(c) === null);
  });

  function run() {
    return tests.map(function (t) {
      var t0 = Date.now();
      try { t.fn(); return { name: t.name, ok: true, ms: Date.now() - t0 }; }
      catch (e) { return { name: t.name, ok: false, error: e.message, ms: Date.now() - t0 }; }
    });
  }
  root.SymTests = { run: run };
  if (typeof module !== 'undefined' && module.exports && typeof require !== 'undefined' && require.main === module) {
    var res = run(), bad = res.filter(function (r) { return !r.ok; });
    res.forEach(function (r) { console.log((r.ok ? 'OK  ' : 'FAIL') + '  ' + r.name + (r.ok ? '' : '  -> ' + r.error) + '  (' + r.ms + ' ms)'); });
    console.log(res.length - bad.length + '/' + res.length + ' tests réussis');
    process.exit(bad.length ? 1 : 0);
  }
})(typeof window !== 'undefined' ? window : globalThis);
