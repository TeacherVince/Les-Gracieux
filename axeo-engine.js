/* Axéo, moteur : figures, détection exacte des axes de symétrie, séries.
   S'appuie sur SymEngine (symetrix-engine.js). Aucun accès au DOM.
   Un axe est noté par une clé : 'v:k' (x = k), 'h:k' (y = k),
   'd:k' (x - y = k, diagonale « \ » à l'écran) ou 'a:k' (x + y = k, diagonale « / »). */
(function (root) {
  'use strict';
  var E = root.SymEngine || (typeof require !== 'undefined' ? require('./symetrix-engine.js') : null);
  var W = 16, H = 12; // quadrillage d'Axéo (en carreaux)
  var SERIES_LENGTH = 6;

  function rint(r, a, b) { return a + Math.floor(r() * (b - a + 1)); }
  function pick(r, arr) { return arr[Math.floor(r() * arr.length)]; }
  function shuffle(r, arr) { var a = arr.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function key(p) { return p[0] + ',' + p[1]; }
  function unkey(s) { var t = s.split(','); return [Number(t[0]), Number(t[1])]; }
  function edgeKey(p, q) { var first = (p[0] < q[0] || (p[0] === q[0] && p[1] < q[1])); return first ? key(p) + '|' + key(q) : key(q) + '|' + key(p); }

  // ---------------------------------------------------------------
  // Réflexions exactes (entiers ou demi-entiers)
  // ---------------------------------------------------------------
  function reflectBy(type, k, p) {
    var x = p[0], y = p[1];
    if (type === 'v') return [2 * k - x, y];
    if (type === 'h') return [x, 2 * k - y];
    if (type === 'd') return [y + k, x - k];
    return [k - y, k - x]; // 'a'
  }
  function parseAxis(ak) { var t = ak.split(':'); return { type: t[0], k: Number(t[1]) }; }
  function reflectAxisKey(ak, p) { var a = parseAxis(ak); return reflectBy(a.type, a.k, p); }
  function reflectEdges(set, type, k) {
    var out = new Set();
    set.forEach(function (e) { var t = e.split('|'); out.add(edgeKey(reflectBy(type, k, unkey(t[0])), reflectBy(type, k, unkey(t[1])))); });
    return out;
  }

  // Tous les axes de symétrie d'une figure. Un axe de symétrie passe forcément par le centre
  // des milieux des arêtes élémentaires (la réflexion permute ces arêtes).
  // Seules 4 directions sont possibles pour une figure posée sur le quadrillage.
  function axesOf(lines) {
    var set = E.primitiveEdges(E.linesToSegs(lines));
    var sx = 0, sy = 0, n = 0;
    set.forEach(function (e) { var t = e.split('|'), a = unkey(t[0]), b = unkey(t[1]); sx += (a[0] + b[0]) / 2; sy += (a[1] + b[1]) / 2; n++; });
    var mx = sx / n, my = sy / n;
    function half(v) { return Math.round(v * 2) / 2; }
    var cands = [['v', half(mx)], ['h', half(my)], ['d', half(mx - my)], ['a', half(mx + my)]];
    var axes = [], offLattice = false;
    cands.forEach(function (c) {
      if (E.sameSet(reflectEdges(set, c[0], c[1]), set)) {
        if (Number.isInteger(c[1])) axes.push(c[0] + ':' + c[1]);
        else offLattice = true;
      }
    });
    return { axes: axes, offLattice: offLattice, center: [mx, my] };
  }
  // Symétrie de rotation d'un demi-tour (pour signaler « elle tourne, mais ne se plie pas »)
  function hasHalfTurn(lines, center) {
    var set = E.primitiveEdges(E.linesToSegs(lines));
    var cx = Math.round(center[0] * 2), cy = Math.round(center[1] * 2), out = new Set();
    set.forEach(function (e) { var t = e.split('|'), a = unkey(t[0]), b = unkey(t[1]); out.add(edgeKey([cx - a[0], cy - a[1]], [cx - b[0], cy - b[1]])); });
    return E.sameSet(out, set);
  }

  // Axe tracé par l'élève (deux points du quadrillage) → clé, ou clé « oblique » (jamais juste)
  function axisKeyFromPoints(p, q) {
    var dx = q[0] - p[0], dy = q[1] - p[1];
    if (!dx && !dy) return null;
    if (dx === 0) return 'v:' + p[0];
    if (dy === 0) return 'h:' + p[1];
    if (dx === dy) return 'd:' + (p[0] - p[1]);
    if (dx === -dy) return 'a:' + (p[0] + p[1]);
    var g = E.gcd(dx, dy), a = dy / g, b = -dx / g;
    if (a < 0 || (a === 0 && b < 0)) { a = -a; b = -b; }
    return 'o:' + a + ',' + b + ',' + (-(a * p[0] + b * p[1]));
  }
  // Extrémités de l'axe à l'intérieur d'un rectangle [x0,x1]×[y0,y1]
  function axisSegment(ak, x0, y0, x1, y1) {
    var t = ak.split(':'), type = t[0];
    if (type === 'v') { var k = Number(t[1]); return [[k, y0], [k, y1]]; }
    if (type === 'h') { var k2 = Number(t[1]); return [[x0, k2], [x1, k2]]; }
    var a, b, c;
    if (type === 'd') { a = 1; b = -1; c = -Number(t[1]); }
    else if (type === 'a') { a = 1; b = 1; c = -Number(t[1]); }
    else { var u = t[1].split(',').map(Number); a = u[0]; b = u[1]; c = u[2]; }
    var pts = [];
    function add(p) { if (p[0] >= x0 - 1e-9 && p[0] <= x1 + 1e-9 && p[1] >= y0 - 1e-9 && p[1] <= y1 + 1e-9 && !pts.some(function (q) { return Math.abs(q[0] - p[0]) < 1e-9 && Math.abs(q[1] - p[1]) < 1e-9; })) pts.push(p); }
    if (b) { add([x0, -(a * x0 + c) / b]); add([x1, -(a * x1 + c) / b]); }
    if (a) { add([-(b * y0 + c) / a, y0]); add([-(b * y1 + c) / a, y1]); }
    return pts.length >= 2 ? [pts[0], pts[1]] : null;
  }
  // Deux points du quadrillage sur l'axe, proches du centre de la figure (pour l'aide)
  function latticePointsOn(ak, center) {
    var t = parseAxis(ak), cx = Math.round(center[0]), cy = Math.round(center[1]), pts = [];
    for (var s = -6; s <= 6; s++) {
      var p;
      if (t.type === 'v') p = [t.k, cy + s];
      else if (t.type === 'h') p = [cx + s, t.k];
      else if (t.type === 'd') p = [cx + s, cx + s - t.k];
      else p = [cx + s, t.k - cx - s];
      if (p[0] >= 0 && p[0] <= W && p[1] >= 0 && p[1] <= H) pts.push(p);
    }
    return pts;
  }
  function axisDirName(ak) {
    var t = ak.charAt(0);
    return t === 'v' ? 'vertical' : t === 'h' ? 'horizontal' : 'en diagonale';
  }

  // ---------------------------------------------------------------
  // Transformations (toutes gardent les points sur le quadrillage)
  // ---------------------------------------------------------------
  function mapLines(lines, f) { return lines.map(function (l) { return { p: l.p.map(f), c: l.c }; }); }
  var rot90 = function (p) { return [-p[1], p[0]]; };
  var rot45 = function (p) { return [p[0] - p[1], p[0] + p[1]]; }; // rotation de 45° agrandie (√2)
  var flipX = function (p) { return [-p[0], p[1]]; };
  function bboxOf(lines) {
    var b = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
    lines.forEach(function (l) { l.p.forEach(function (p) { b.x0 = Math.min(b.x0, p[0]); b.y0 = Math.min(b.y0, p[1]); b.x1 = Math.max(b.x1, p[0]); b.y1 = Math.max(b.y1, p[1]); }); });
    return b;
  }
  function poly(pts) { return { p: pts, c: true }; }
  function line(pts) { return { p: pts, c: false }; }

  // ---------------------------------------------------------------
  // Formes connues (centrées sur l'origine)
  // ---------------------------------------------------------------
  var SHAPES = {
    carre: { name: 'carré', lines: [poly([[-3, -3], [3, -3], [3, 3], [-3, 3]])] },
    carrePointe: { name: 'carré', lines: [poly([[0, -4], [4, 0], [0, 4], [-4, 0]])] },
    rectangle: { name: 'rectangle', lines: [poly([[-4, -2], [4, -2], [4, 2], [-4, 2]])] },
    rectangleLong: { name: 'rectangle', lines: [poly([[-5, -2], [5, -2], [5, 2], [-5, 2]])] },
    rectanglePetit: { name: 'rectangle', lines: [poly([[-3, -1], [3, -1], [3, 1], [-3, 1]])] },
    losange: { name: 'losange', lines: [poly([[0, -4], [3, 0], [0, 4], [-3, 0]])] },
    triIso: { name: 'triangle isocèle', lines: [poly([[0, -3], [3, 3], [-3, 3]])] },
    triIsoHaut: { name: 'triangle isocèle', lines: [poly([[0, -4], [2, 3], [-2, 3]])] },
    triRectIso: { name: 'triangle rectangle isocèle', lines: [poly([[-3, 3], [-3, -3], [3, 3]])] },
    triQuel: { name: 'triangle', lines: [poly([[-4, 2], [3, 3], [1, -3]])] },
    trapIso: { name: 'trapèze isocèle', lines: [poly([[-2, -2], [2, -2], [4, 2], [-4, 2]])] },
    trapRect: { name: 'trapèze rectangle', lines: [poly([[-3, -2], [1, -2], [4, 2], [-3, 2]])] },
    parallelo: { name: 'parallélogramme', lines: [poly([[-2, -2], [4, -2], [2, 2], [-4, 2]])] },
    cerfVolant: { name: 'cerf-volant', lines: [poly([[0, -4], [2, -2], [0, 4], [-2, -2]])] },
    hexagone: { name: 'hexagone', lines: [poly([[-2, -3], [2, -3], [4, 0], [2, 3], [-2, 3], [-4, 0]])] },
    octogone: { name: 'octogone', lines: [poly([[-2, -4], [2, -4], [4, -2], [4, 2], [2, 4], [-2, 4], [-4, 2], [-4, -2]])] },
    maison: { name: 'pentagone', lines: [poly([[-3, 3], [3, 3], [3, -1], [0, -4], [-3, -1]])] },
    croix: { name: 'croix', lines: [poly([[-1, -3], [1, -3], [1, -1], [3, -1], [3, 1], [1, 1], [1, 3], [-1, 3], [-1, 1], [-3, 1], [-3, -1], [-1, -1]])] },
    fleche: { name: 'flèche', lines: [poly([[0, -4], [3, -1], [1, -1], [1, 4], [-1, 4], [-1, -1], [-3, -1]])] }
  };

  // ---------------------------------------------------------------
  // Lettres majuscules (6 carreaux de haut, 4 de large, centrées)
  // ---------------------------------------------------------------
  var LETTERS = {
    A: [line([[-2, 3], [0, -3], [2, 3]]), line([[-1, 0], [1, 0]])],
    B: [poly([[-2, -3], [1, -3], [2, -2], [2, -1], [1, 0], [2, 1], [2, 2], [1, 3], [-2, 3]]), line([[-2, 0], [1, 0]])],
    C: [line([[2, -3], [-1, -3], [-2, -2], [-2, 2], [-1, 3], [2, 3]])],
    D: [poly([[-2, -3], [1, -3], [2, -2], [2, 2], [1, 3], [-2, 3]])],
    E: [line([[2, -3], [-2, -3], [-2, 3], [2, 3]]), line([[-2, 0], [1, 0]])],
    F: [line([[2, -3], [-2, -3], [-2, 3]]), line([[-2, 0], [1, 0]])],
    H: [line([[-2, -3], [-2, 3]]), line([[2, -3], [2, 3]]), line([[-2, 0], [2, 0]])],
    I: [line([[0, -3], [0, 3]]), line([[-1, -3], [1, -3]]), line([[-1, 3], [1, 3]])],
    K: [line([[-2, -3], [-2, 3]]), line([[2, -3], [-2, 0], [2, 3]])],
    L: [line([[-2, -3], [-2, 3], [2, 3]])],
    M: [line([[-2, 3], [-2, -3], [0, 0], [2, -3], [2, 3]])],
    N: [line([[-2, 3], [-2, -3], [2, 3], [2, -3]])],
    O: [poly([[-1, -3], [1, -3], [2, -2], [2, 2], [1, 3], [-1, 3], [-2, 2], [-2, -2]])],
    P: [line([[-2, 3], [-2, -3], [1, -3], [2, -2], [2, -1], [1, 0], [-2, 0]])],
    S: [line([[2, -3], [-2, -3], [-2, 0], [2, 0], [2, 3], [-2, 3]])],
    T: [line([[-2, -3], [2, -3]]), line([[0, -3], [0, 3]])],
    U: [line([[-2, -3], [-2, 2], [-1, 3], [1, 3], [2, 2], [2, -3]])],
    V: [line([[-2, -3], [0, 3], [2, -3]])],
    W: [line([[-2, -3], [-1, 3], [0, -1], [1, 3], [2, -3]])],
    X: [line([[-2, -3], [2, 3]]), line([[2, -3], [-2, 3]])],
    Y: [line([[-2, -3], [0, 0], [2, -3]]), line([[0, 0], [0, 3]])],
    Z: [line([[-2, -3], [2, -3], [-2, 3], [2, 3]])]
  };
  var LETTERS_1 = ['A', 'B', 'C', 'D', 'E', 'K', 'M', 'T', 'U', 'V', 'W', 'Y'];
  var LETTERS_2 = ['H', 'I', 'O', 'X'];
  var LETTERS_0 = ['F', 'L', 'N', 'P', 'S', 'Z'];

  // ---------------------------------------------------------------
  // Figures abstraites, construites à partir de la symétrie voulue
  // ---------------------------------------------------------------
  function incSeq(r, n, lo, hi) { // n entiers strictement croissants dans ]lo, hi[
    var pool = []; for (var v = lo + 1; v < hi; v++) pool.push(v);
    if (pool.length < n) return null;
    return shuffle(r, pool).slice(0, n).sort(function (a, b) { return a - b; });
  }
  // 1 axe vertical (x = 0) : une moitié monotone, puis son reflet
  function genOneAxis(r, h, wmax, nIn) {
    var ys = incSeq(r, nIn, -h, h); if (!ys) return null;
    var half = [[0, -h]].concat(ys.map(function (y) { return [rint(r, 1, wmax), y]; })).concat([[0, h]]);
    var other = half.slice(1, -1).reverse().map(flipX);
    return [poly(half.concat(other))];
  }
  // 2 axes (x = 0 et y = 0) : un quart monotone
  function quarter(r, w, h, nIn) {
    var xs = incSeq(r, nIn, 0, w), ys = incSeq(r, nIn, -h, 0); if (!xs || !ys) return null;
    return [[0, -h]].concat(xs.map(function (x, i) { return [x, ys[i]]; })).concat([[w, 0]]);
  }
  function fromQuarter(q) {
    var q2 = q.slice(0, -1).reverse().map(function (p) { return [p[0], -p[1]]; });      // quart du bas, à droite
    var right = q.concat(q2);                                                          // (0,-h) … (w,0) … (0,h)
    var left = right.slice(1, -1).reverse().map(flipX);
    return [poly(right.concat(left))];
  }
  function genTwoAxes(r, w, h, nIn) { var q = quarter(r, w, h, nIn); return q && fromQuarter(q); }
  // 4 axes : le quart est lui-même symétrique par rapport à la diagonale x = -y
  function genFourAxes(r, h, nIn) {
    for (var t = 0; t < 80; t++) {
      var tt = rint(r, 1, h - 1), pts = [[0, -h]];
      for (var i = 0; i < nIn; i++) {
        var x = rint(r, 1, h - 1), y = rint(r, -h, -1);
        if (!(x < -y)) { var sw = x; x = -y; y = -sw; }
        if (!(x < -y)) { x = Math.max(1, -y - 1); }
        pts.push([x, y]);
      }
      pts.push([tt, -tt]);
      var back = pts.slice(0, -1).reverse().map(function (p) { return [-p[1], -p[0]]; });
      var f = fromQuarter(pts.concat(back));
      if (E.isSimplePolygon(f[0].p)) return f;
    }
    return null;
  }
  // aucun axe, mais un quart de tour (moulinet)
  function genPinwheel(r, h, nIn) {
    var pts = [[0, -h]];
    for (var i = 0; i < nIn; i++) pts.push([rint(r, 1, h), rint(r, -h, -1)]);
    var all = pts.slice();
    var cur = pts;
    for (var k = 0; k < 3; k++) { cur = cur.map(rot90); all = all.concat(cur); }
    return [poly(all)];
  }
  // aucun axe, mais un demi-tour
  function genHalfTurn(r, w, nIn) {
    var xs = incSeq(r, nIn, -w, w); if (!xs) return null;
    var chain = [[w, 0]].concat(xs.reverse().map(function (x) { return [x, -rint(r, 1, 3)]; })).concat([[-w, 0]]);
    var other = chain.slice(1, -1).map(function (p) { return [-p[0], -p[1]]; });
    return [poly(chain.concat(other))];
  }
  // presque symétrique : un seul sommet décalé d'un carreau
  function genNearly(r, h, wmax, nIn) {
    var f = genOneAxis(r, h, wmax, nIn); if (!f) return null;
    var pts = f[0].p.slice(), idx = rint(r, 1, nIn);
    pts[idx] = [pts[idx][0] + (r() < 0.5 ? -1 : 1), pts[idx][1]];
    if (pts[idx][0] < 1) pts[idx][0] = 2;
    return [poly(pts)];
  }

  // ---------------------------------------------------------------
  // Un défi = une figure, placée sur le quadrillage, avec ses axes exacts
  // ---------------------------------------------------------------
  function place(r, lines) {
    var b = bboxOf(lines), m = 1;
    var dxMin = m - b.x0, dxMax = W - m - b.x1, dyMin = m - b.y0, dyMax = H - m - b.y1;
    if (dxMin > dxMax || dyMin > dyMax) return null;
    var cx = Math.round((dxMin + dxMax) / 2), cy = Math.round((dyMin + dyMax) / 2);
    var dx = Math.max(dxMin, Math.min(dxMax, cx + rint(r, -2, 2))), dy = Math.max(dyMin, Math.min(dyMax, cy + rint(r, -1, 1)));
    return mapLines(lines, function (p) { return [p[0] + dx, p[1] + dy]; });
  }
  function simpleOk(lines) { return lines.every(function (l) { return !l.c || E.isSimplePolygon(l.p); }); }
  // pas de pointes trop fines ni de sommets inutiles (figures inventées seulement)
  function niceOk(lines) {
    return lines.every(function (l) {
      var n = l.p.length;
      for (var i = 0; i < n; i++) {
        var a = l.p[(i - 1 + n) % n], b = l.p[i], c = l.p[(i + 1) % n];
        var ang = E.cornerAngle(a, b, c);
        if (ang < 28 || ang > 179.5) return false;
      }
      return true;
    });
  }

  // recettes : chacune produit des lignes (centrées) et le nombre d'axes attendu
  var RECIPES = {
    shape: function (r, o) {
      var s = SHAPES[o.id], lines = s.lines;
      if (o.rot) lines = mapLines(lines, rot90);
      if (o.r45) lines = mapLines(lines, rot45);
      if (o.flip) lines = mapLines(lines, flipX);
      return { lines: lines, name: s.name };
    },
    letter: function (r, o) { return { lines: LETTERS[o.id], name: null, letter: o.id }; },
    one: function (r, o) { var f = genOneAxis(r, o.h || rint(r, 3, 4), o.w || 4, o.n || rint(r, 2, 3)); if (!f) return null; if (o.rot) f = mapLines(f, rot90); if (o.r45) f = mapLines(f, rot45); return { lines: f }; },
    two: function (r, o) { var f = genTwoAxes(r, o.w || rint(r, 3, 5), o.h || rint(r, 3, 4), o.n || rint(r, 1, 2)); if (!f) return null; if (o.r45) f = mapLines(f, rot45); return { lines: f }; },
    four: function (r, o) { var f = genFourAxes(r, o.h || rint(r, 3, 4), o.n || 1); if (!f) return null; if (o.r45) f = mapLines(f, rot45); return { lines: f }; },
    pin: function (r, o) { return { lines: genPinwheel(r, o.h || 3, o.n || rint(r, 1, 2)) }; },
    turn: function (r, o) { var f = genHalfTurn(r, o.w || rint(r, 4, 5), o.n || rint(r, 2, 3)); if (!f) return null; if (o.rot) f = mapLines(f, rot90); return { lines: f }; },
    nearly: function (r, o) { var f = genNearly(r, o.h || rint(r, 3, 4), 4, o.n || rint(r, 2, 3)); if (!f) return null; if (o.rot) f = mapLines(f, rot90); return { lines: f }; }
  };

  function build(r, spec) {
    for (var t = 0; t < 60; t++) {
      var made = RECIPES[spec.kind](r, spec);
      if (!made || !made.lines || !simpleOk(made.lines)) continue;
      if (spec.kind !== 'shape' && spec.kind !== 'letter' && !niceOk(made.lines)) continue;
      var placed = place(r, made.lines);
      if (!placed) continue;
      var info = axesOf(placed);
      if (info.offLattice) continue;
      if (spec.count != null && info.axes.length !== spec.count) continue;
      if (spec.needDiag && !info.axes.some(function (a) { return a[0] === 'd' || a[0] === 'a'; })) continue;
      var b = bboxOf(placed);
      return {
        lines: placed, name: made.name || null, letter: made.letter || null,
        axes: info.axes, center: info.center, halfTurn: !info.axes.length && hasHalfTurn(placed, info.center),
        bbox: b, W: W, H: H, kind: spec.kind
      };
    }
    return null;
  }

  // ---------------------------------------------------------------
  // Séries : 6 défis, progression d'une série à l'autre
  // ---------------------------------------------------------------
  var SERIES = [
    { n: 1, name: 'Formes connues', desc: 'Carré, losange, trapèze… avec leur nom.' },
    { n: 2, name: 'Lettres', desc: 'Les majuscules ont-elles un axe ?' },
    { n: 3, name: 'En diagonale', desc: 'Des axes qui penchent.' },
    { n: 4, name: 'Figures mystères', desc: 'Des formes inconnues, et des pièges.' },
    { n: 5, name: 'Expert', desc: 'Tout mélangé, de 0 à 4 axes.' }
  ];
  function plan(series, r) {
    var B = function (o) { return o; };
    if (series === 1) {
      var two = shuffle(r, [B({ kind: 'shape', id: 'rectangle', count: 2 }), B({ kind: 'shape', id: 'losange', count: 2 }), B({ kind: 'shape', id: 'hexagone', count: 2 })]);
      var one = shuffle(r, [B({ kind: 'shape', id: 'triIso', count: 1 }), B({ kind: 'shape', id: 'trapIso', count: 1 }), B({ kind: 'shape', id: 'maison', count: 1 }), B({ kind: 'shape', id: 'cerfVolant', count: 1 }), B({ kind: 'shape', id: 'fleche', count: 1 })]);
      var zero = pick(r, [B({ kind: 'shape', id: 'parallelo', count: 0 }), B({ kind: 'shape', id: 'trapRect', count: 0 }), B({ kind: 'shape', id: 'triQuel', count: 0 })]);
      var list = [one[0], two[0], one[1], two[1], one[2]];
      list.forEach(function (o) { if (r() < 0.4 && o.id !== 'hexagone') o.rot = true; });
      list.splice(rint(r, 2, 5), 0, zero);
      return list;
    }
    if (series === 2) {
      var l1 = shuffle(r, LETTERS_1), l2 = shuffle(r, LETTERS_2), l0 = shuffle(r, LETTERS_0);
      var ls = shuffle(r, [l1[0], l1[1], l1[2], l2[0], l2[1], l0[0]]);
      if (LETTERS_0.indexOf(ls[0]) >= 0) { var tmp = ls[0]; ls[0] = ls[1]; ls[1] = tmp; }
      return ls.map(function (id) { return { kind: 'letter', id: id, count: LETTERS_2.indexOf(id) >= 0 ? 2 : LETTERS_0.indexOf(id) >= 0 ? 0 : 1 }; });
    }
    if (series === 3) {
      var a = [{ kind: 'shape', id: 'carre', count: 4 }, { kind: 'shape', id: 'carrePointe', count: 4 }];
      var b = shuffle(r, [
        { kind: 'shape', id: 'triRectIso', count: 1, rot: r() < 0.5, flip: r() < 0.5 },
        { kind: 'shape', id: 'rectanglePetit', r45: true, count: 2, rot: r() < 0.5 },
        { kind: 'shape', id: 'cerfVolant', r45: true, count: 1, rot: r() < 0.5 },
        { kind: 'one', r45: true, count: 1, h: 3, w: 2, n: 2, rot: r() < 0.5 },
        { kind: 'shape', id: 'octogone', count: 4 }
      ]);
      return [a[0], b[0], b[1], a[1], b[2], b[3]];
    }
    if (series === 4) {
      return shuffle(r, [
        { kind: 'one', count: 1, rot: r() < 0.5 },
        { kind: 'two', count: 2 },
        { kind: 'one', r45: true, count: 1, h: 3, w: 2, n: 2 },
        { kind: 'four', count: 4 },
        r() < 0.5 ? { kind: 'pin', count: 0 } : { kind: 'turn', count: 0 },
        { kind: 'nearly', count: 0, rot: r() < 0.5 }
      ]);
    }
    return shuffle(r, [
      { kind: 'one', count: 1, h: 4, n: 3, rot: r() < 0.5 },
      { kind: 'two', count: 2, w: 5, h: 4, n: 2, r45: r() < 0.5 },
      { kind: 'four', count: 4, h: 4, n: 2 },
      { kind: 'pin', count: 0, h: 4, n: 2 },
      { kind: 'nearly', count: 0, h: 4, n: 3, rot: r() < 0.5 },
      { kind: 'one', r45: true, count: 1, h: 3, w: 2, n: 2, rot: r() < 0.5 }
    ]);
  }
  function makeSeries(code) {
    var info = E.parseCode(code);
    if (!info || info.game !== 'axeo') return null;
    var base = 'AX.' + info.series + '.' + info.seed;
    var specs = plan(info.series, E.rng(E.hashStr(base)));
    var challenges = specs.map(function (sp, i) {
      var c = build(E.rng(E.hashStr(base + '.' + i)), sp);
      if (!c) c = build(E.rng(E.hashStr(base + '.' + i + '.b')), { kind: 'shape', id: 'rectangle', count: 2 }); // filet de sécurité
      c.index = i;
      return c;
    });
    return { code: info.code, game: 'axeo', series: info.series, challenges: challenges };
  }

  // Correction d'une réponse : axes justes, faux et manquants
  function check(ch, studentKeys, noAxis) {
    var truth = new Set(ch.axes), st = new Set(studentKeys);
    var correct = [], wrong = [], missing = [];
    st.forEach(function (k) { if (truth.has(k)) correct.push(k); else wrong.push(k); });
    truth.forEach(function (k) { if (!st.has(k)) missing.push(k); });
    var ok = noAxis ? truth.size === 0 && st.size === 0 : (!wrong.length && !missing.length && st.size > 0);
    return { ok: ok, correct: correct, wrong: wrong, missing: missing, total: truth.size, noAxis: !!noAxis };
  }

  var api = {
    W: W, H: H, SERIES: SERIES, SERIES_LENGTH: SERIES_LENGTH, SHAPES: SHAPES, LETTERS: LETTERS,
    axesOf: axesOf, hasHalfTurn: hasHalfTurn, axisKeyFromPoints: axisKeyFromPoints, axisSegment: axisSegment,
    reflectAxisKey: reflectAxisKey, latticePointsOn: latticePointsOn, axisDirName: axisDirName, parseAxis: parseAxis,
    build: build, makeSeries: makeSeries, check: check, newCode: function (n) { return E.newCode('A', n); }
  };
  root.AxeoEngine = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
