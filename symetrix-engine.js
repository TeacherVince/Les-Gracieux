/* Symétrix, moteur géométrique commun.
   Aucune dépendance, aucun accès au DOM : utilisable par le jeu et par la page de tests.
   Toutes les coordonnées sont des entiers (intersections ou cases du quadrillage). */
(function (root) {
  'use strict';

  // ---------------------------------------------------------------
  // Aléatoire reproductible (graine)
  // ---------------------------------------------------------------
  function hashStr(s) {
    var h = 2166136261 >>> 0;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function rint(r, a, b) { return a + Math.floor(r() * (b - a + 1)); }
  function pick(r, arr) { return arr[Math.floor(r() * arr.length)]; }
  function shuffle(r, arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }

  // ---------------------------------------------------------------
  // Points, axes, réflexion
  // ---------------------------------------------------------------
  function key(p) { return p[0] + ',' + p[1]; }
  function unkey(s) { var t = s.split(','); return [Number(t[0]), Number(t[1])]; }
  function gcd(a, b) { a = Math.abs(a); b = Math.abs(b); while (b) { var t = a % b; a = b; b = t; } return a; }

  // Un axe est une droite ax + by + c = 0. Les axes du jeu sont verticaux (x = k) ou horizontaux (y = k).
  function makeAxis(dir, k) {
    return dir === 'v' ? { dir: 'v', k: k, a: 1, b: 0, c: -k } : { dir: 'h', k: k, a: 0, b: 1, c: -k };
  }
  // Formule générale, valable quelle que soit l'orientation de la droite.
  function reflectOnLine(p, a, b, c) {
    var n = a * a + b * b;
    var d = (a * p[0] + b * p[1] + c) / n;
    return [p[0] - 2 * a * d, p[1] - 2 * b * d];
  }
  function reflectPoint(p, ax) {
    var q = reflectOnLine(p, ax.a, ax.b, ax.c);
    return [q[0] + 0, q[1] + 0]; // +0 évite les -0
  }
  // Une case (cx, cy) occupe le carré [cx, cx+1] × [cy, cy+1] : on réfléchit son coin puis on reprend le bon coin.
  function reflectCell(cell, ax) {
    return ax.dir === 'v' ? [2 * ax.k - 1 - cell[0], cell[1]] : [cell[0], 2 * ax.k - 1 - cell[1]];
  }
  function signedDist(p, ax) { return ax.dir === 'v' ? p[0] - ax.k : p[1] - ax.k; }
  function cellSide(cell, ax) { var u = ax.dir === 'v' ? cell[0] : cell[1]; return u >= ax.k ? 1 : -1; }
  function onAxis(p, ax) { return signedDist(p, ax) === 0; }
  function dist(p, q) { return Math.hypot(p[0] - q[0], p[1] - q[1]); }

  // ---------------------------------------------------------------
  // Segments : forme canonique
  // Chaque segment est découpé en « arêtes élémentaires » entre deux points du réseau.
  // Deux figures sont identiques si elles ont le même ensemble d'arêtes élémentaires :
  // l'ordre, le sens de tracé et les points intermédiaires n'ont plus d'importance.
  // ---------------------------------------------------------------
  function edgeKey(p, q) {
    var first = (p[0] < q[0] || (p[0] === q[0] && p[1] < q[1]));
    return first ? key(p) + '|' + key(q) : key(q) + '|' + key(p);
  }
  function primitiveEdges(segs) {
    var set = new Set();
    for (var i = 0; i < segs.length; i++) {
      var p = segs[i][0], q = segs[i][1];
      var dx = q[0] - p[0], dy = q[1] - p[1];
      var g = gcd(dx, dy);
      if (!g) continue;
      var sx = dx / g, sy = dy / g;
      for (var j = 0; j < g; j++) {
        set.add(edgeKey([p[0] + sx * j, p[1] + sy * j], [p[0] + sx * (j + 1), p[1] + sy * (j + 1)]));
      }
    }
    return set;
  }
  function edgePoints(set) {
    var pts = new Set();
    set.forEach(function (e) { var t = e.split('|'); pts.add(t[0]); pts.add(t[1]); });
    return pts;
  }
  // Sommets « réels » d'une figure : extrémités, embranchements et changements de direction.
  function corners(set) {
    var adj = new Map();
    function add(k, d) { if (!adj.has(k)) adj.set(k, []); adj.get(k).push(d); }
    set.forEach(function (e) {
      var t = e.split('|'), a = unkey(t[0]), b = unkey(t[1]);
      add(t[0], [b[0] - a[0], b[1] - a[1]]);
      add(t[1], [a[0] - b[0], a[1] - b[1]]);
    });
    var out = new Set();
    adj.forEach(function (dirs, k) {
      var straight = dirs.length === 2 && dirs[0][0] === -dirs[1][0] && dirs[0][1] === -dirs[1][1];
      if (!straight) out.add(k);
    });
    return out;
  }
  function sameSet(A, B) {
    if (A.size !== B.size) return false;
    var ok = true;
    A.forEach(function (e) { if (!B.has(e)) ok = false; });
    return ok;
  }
  function setMinus(A, B) { var out = []; A.forEach(function (e) { if (!B.has(e)) out.push(e); }); return out; }
  function reflectSegs(segs, ax) {
    return segs.map(function (s) { return [reflectPoint(s[0], ax), reflectPoint(s[1], ax)]; });
  }
  function edgeOnAxis(e, ax) { var t = e.split('|'); return onAxis(unkey(t[0]), ax) && onAxis(unkey(t[1]), ax); }
  function linesToSegs(lines) {
    var segs = [];
    lines.forEach(function (l) {
      for (var i = 0; i + 1 < l.p.length; i++) segs.push([l.p[i], l.p[i + 1]]);
      if (l.c) segs.push([l.p[l.p.length - 1], l.p[0]]);
    });
    return segs;
  }
  function bbox(points) {
    var b = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
    points.forEach(function (p) {
      b.x0 = Math.min(b.x0, p[0]); b.y0 = Math.min(b.y0, p[1]);
      b.x1 = Math.max(b.x1, p[0]); b.y1 = Math.max(b.y1, p[1]);
    });
    return b;
  }
  function segPoints(segs) { var a = []; segs.forEach(function (s) { a.push(s[0], s[1]); }); return a; }

  // Vrai si la figure possède un axe de symétrie parallèle à l'axe du défi :
  // son reflet serait alors une simple translation, et l'élève pourrait réussir en recopiant.
  function segsParallelSymmetric(segs, dir) {
    var b = bbox(segPoints(segs));
    var ax = dir === 'v' ? { a: 2, b: 0, c: -(b.x0 + b.x1) } : { a: 0, b: 2, c: -(b.y0 + b.y1) };
    var refl = segs.map(function (s) {
      return [reflectOnLine(s[0], ax.a, ax.b, ax.c), reflectOnLine(s[1], ax.a, ax.b, ax.c)];
    });
    return sameSet(primitiveEdges(segs), primitiveEdges(refl));
  }
  function cellsParallelSymmetric(cells, dir) {
    var pts = []; cells.forEach(function (c) { pts.push([c.x, c.y]); });
    var b = bbox(pts);
    var a = new Map(), m = new Map();
    cells.forEach(function (c) {
      a.set(c.x + ',' + c.y, c.col);
      var x = dir === 'v' ? b.x0 + b.x1 - c.x : c.x, y = dir === 'h' ? b.y0 + b.y1 - c.y : c.y;
      m.set(x + ',' + y, c.col);
    });
    if (a.size !== m.size) return false;
    var ok = true;
    a.forEach(function (col, k) { if (m.get(k) !== col) ok = false; });
    return ok;
  }

  // ---------------------------------------------------------------
  // Validation d'une construction par segments
  // ---------------------------------------------------------------
  // student, target, model : listes de segments [[x,y],[x,y]].
  function compareSegments(student, target, model, ax) {
    var modelEdges = primitiveEdges(model);
    // Une arête du modèle posée sur l'axe est son propre reflet : l'élève n'a pas à la retracer.
    function filt(set) {
      var out = new Set();
      set.forEach(function (e) { if (!(edgeOnAxis(e, ax) && modelEdges.has(e))) out.add(e); });
      return out;
    }
    var S = filt(primitiveEdges(student)), T = filt(primitiveEdges(target));
    var ok = sameSet(S, T);
    var cS = corners(S), cT = corners(T);
    var tPts = edgePoints(T), sPts = edgePoints(S);
    var modelSide = 0, sides = {};
    segPoints(model).forEach(function (p) { var d = signedDist(p, ax); if (d) { modelSide = Math.sign(d); sides[modelSide] = true; } });
    if (sides[1] && sides[-1]) modelSide = 0; // figure à cheval sur l'axe : pas de « mauvais côté »

    var correct = [], wrongPts = [], missing = [];
    cS.forEach(function (k) { if (cT.has(k)) correct.push(k); else if (!tPts.has(k)) wrongPts.push(k); });
    cT.forEach(function (k) { if (!sPts.has(k)) missing.push(k); });

    // Chaque sommet faux est rapproché du sommet attendu le plus proche pour diagnostiquer l'erreur.
    var free = missing.map(unkey);
    var wrong = wrongPts.map(unkey).map(function (p) {
      var best = -1, bd = Infinity;
      free.forEach(function (t, i) { if (!t) return; var d = dist(p, t); if (d < bd) { bd = d; best = i; } });
      var t = best >= 0 ? free[best] : null;
      if (best >= 0) free[best] = null;
      var type;
      var sd = signedDist(p, ax);
      if (sd !== 0 && Math.sign(sd) === modelSide) type = 'cote';
      else if (!t) type = 'extra';
      else if (onAxis(t, ax)) type = 'invariant';
      else if ((ax.dir === 'v' ? p[1] !== t[1] : p[0] !== t[0])) type = 'alignement';
      else type = 'distance';
      return { p: p, t: t, type: type };
    });
    return {
      ok: ok,
      correct: correct.map(unkey),
      wrong: wrong,
      missing: missing.map(unkey),
      missingEdges: setMinus(T, S).length,
      extraEdges: setMinus(S, T).length,
      empty: S.size === 0
    };
  }

  // ---------------------------------------------------------------
  // Validation d'une construction par cases
  // ---------------------------------------------------------------
  // Maps "x,y" -> indice de couleur.
  function compareCells(student, target) {
    var extra = [], missing = [], wrongColor = [], correct = [];
    student.forEach(function (col, k) {
      if (!target.has(k)) extra.push(unkey(k));
      else if (target.get(k) !== col) wrongColor.push(unkey(k));
      else correct.push(unkey(k));
    });
    target.forEach(function (col, k) { if (!student.has(k)) missing.push(unkey(k)); });
    return {
      ok: !extra.length && !missing.length && !wrongColor.length,
      extra: extra, missing: missing, wrongColor: wrongColor, correct: correct,
      empty: student.size === 0
    };
  }


  // ---------------------------------------------------------------
  // Séries : des figures abstraites dont la difficulté augmente vraiment.
  // ---------------------------------------------------------------
  var SERIES = {
    1: [
      { n: 1, name: 'Premières cases', desc: "3 à 5 cases, près de l'axe." },
      { n: 2, name: 'Vertical et horizontal', desc: "Plus de cases, l'axe change de direction." },
      { n: 3, name: 'Trous et cases isolées', desc: 'Des motifs en couleurs, avec des trous.' },
      { n: 4, name: 'Grand motif', desc: 'Beaucoup de cases, loin de l\'axe.' }
    ],
    2: [
      { n: 1, name: 'Segments', desc: 'Un ou deux segments droits.' },
      { n: 2, name: 'Lignes brisées', desc: 'Des segments en biais apparaissent.' },
      { n: 3, name: 'Triangles et quadrilatères', desc: "L'axe peut être horizontal." },
      { n: 4, name: 'Formes creuses', desc: 'Plus de sommets, plus loin de l\'axe.' },
      { n: 5, name: "Sur l'axe et traits croisés", desc: "Sommets sur l'axe, traits qui se croisent." },
      { n: 6, name: 'Grand défi', desc: 'Beaucoup de sommets, pentes raides, axe décalé.' }
    ]
  };
  var SERIES_LENGTH = 6;
  var GRIDS = {
    1: { v: { W: 14, H: 9, k: 7 }, h: { W: 14, H: 12, k: 6 } },
    2: { v: { W: 20, H: 12, k: 10 }, h: { W: 18, H: 14, k: 7 } }
  };
  var COLORS = [
    { id: 'a', name: 'bleu', hex: '#2563EB' },
    { id: 'b', name: 'orange', hex: '#F59E0B' },
    { id: 'c', name: 'vert', hex: '#0F9D58' },
    { id: 'd', name: 'rouge', hex: '#DC2626' }
  ];

  // ---------------------------------------------------------------
  // Outils de géométrie sur le réseau
  // ---------------------------------------------------------------
  function cross(o, a, b) { return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); }
  function onSeg(p, a, b) {
    return cross(a, b, p) === 0 && Math.min(a[0], b[0]) <= p[0] && p[0] <= Math.max(a[0], b[0]) &&
      Math.min(a[1], b[1]) <= p[1] && p[1] <= Math.max(a[1], b[1]);
  }
  function segsIntersect(a, b, c, d) {
    var d1 = cross(c, d, a), d2 = cross(c, d, b), d3 = cross(a, b, c), d4 = cross(a, b, d);
    if (((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))) return true;
    return onSeg(a, c, d) || onSeg(b, c, d) || onSeg(c, a, b) || onSeg(d, a, b);
  }
  // Croisement franc (pas de contact aux extrémités, pas de chevauchement)
  function properCross(a, b, c, d) {
    var d1 = cross(c, d, a), d2 = cross(c, d, b), d3 = cross(a, b, c), d4 = cross(a, b, d);
    return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
  }
  function isSimplePolygon(pts) {
    var n = pts.length;
    for (var i = 0; i < n; i++) for (var j = i + 1; j < n; j++) {
      if (j === i + 1 || (i === 0 && j === n - 1)) continue;
      if (segsIntersect(pts[i], pts[(i + 1) % n], pts[j], pts[(j + 1) % n])) return false;
    }
    return true;
  }
  function area2(pts) { var s = 0; for (var i = 0; i < pts.length; i++) { var a = pts[i], b = pts[(i + 1) % pts.length]; s += a[0] * b[1] - b[0] * a[1]; } return s; }
  function pointInPolygon(p, pts) {
    var inside = false;
    for (var i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      var a = pts[i], b = pts[j];
      if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) inside = !inside;
    }
    return inside;
  }
  // « pas » d'une direction : 1 = horizontal, vertical ou 45°, 2 = pente 1/2 ou 2, 3 = pente 1/3, 2/3…
  function stepOf(p, q) {
    var dx = q[0] - p[0], dy = q[1] - p[1], g = gcd(dx, dy);
    if (!g) return 99;
    return Math.max(Math.abs(dx / g), Math.abs(dy / g));
  }
  function isOrtho(p, q) { return p[0] === q[0] || p[1] === q[1]; }
  // angle (en degrés, 0 à 180) entre les deux côtés qui partent de b
  function cornerAngle(a, b, c) {
    var v1 = [a[0] - b[0], a[1] - b[1]], v2 = [c[0] - b[0], c[1] - b[1]];
    var cos = (v1[0] * v2[0] + v1[1] * v2[1]) / (Math.hypot(v1[0], v1[1]) * Math.hypot(v2[0], v2[1]));
    return Math.acos(Math.max(-1, Math.min(1, cos))) * 180 / Math.PI;
  }
  function polyQuality(pts, closed, o) {
    var n = pts.length;
    var keys = new Set(pts.map(key));
    if (keys.size !== n) return false;
    for (var i = 0; i < n; i++) {
      if (!closed && i === n - 1) break;
      var p = pts[i], q = pts[(i + 1) % n];
      var L = dist(p, q);
      if (L < o.minEdge || L > o.maxEdge) return false;
      if (stepOf(p, q) > o.maxStep) return false;
    }
    for (var j = 0; j < n; j++) {
      if (!closed && (j === 0 || j === n - 1)) continue;
      var a = pts[(j - 1 + n) % n], b = pts[j], c = pts[(j + 1) % n];
      var ang = cornerAngle(a, b, c);
      if (ang < o.minAngle || ang > 172) return false; // pas d'angle trop aigu, pas de faux sommet presque aligné
    }
    return true;
  }
  function concaveCount(pts) {
    var s = Math.sign(area2(pts)), n = pts.length, c = 0;
    for (var i = 0; i < n; i++) if (Math.sign(cross(pts[(i - 1 + n) % n], pts[i], pts[(i + 1) % n])) === -s) c++;
    return c;
  }
  function bboxOf(pts) { return bbox(pts); }

  // Polygone en « étoile » autour d'un centre, construit secteur par secteur.
  function genPolygon(r, o) {
    for (var tries = 0; tries < 600; tries++) {
      var n = o.n, w = o.w, h = o.h;
      var cx = w / 2, cy = h / 2, off = r() * Math.PI * 2, pts = [];
      var ok = true;
      for (var i = 0; i < n && ok; i++) {
        var a0 = off + (i / n) * Math.PI * 2, a1 = off + ((i + 1) / n) * Math.PI * 2;
        var cands = [];
        for (var x = 0; x <= w; x++) for (var y = 0; y <= h; y++) {
          var ang = Math.atan2(y - cy, x - cx); while (ang < a0) ang += Math.PI * 2;
          if (ang >= a1) continue;
          var rr = Math.hypot((x - cx) / (w / 2 || 1), (y - cy) / (h / 2 || 1));
          if (rr < o.rMin || rr > 1.05) continue;
          var p = [x, y];
          if (pts.length) {
            var prev = pts[pts.length - 1], L = dist(prev, p);
            if (L < o.minEdge || L > o.maxEdge || stepOf(prev, p) > o.maxStep) continue;
          }
          cands.push(p);
        }
        if (!cands.length) { ok = false; break; }
        pts.push(pick(r, cands));
      }
      if (!ok) continue;
      if (!polyQuality(pts, true, o)) continue;
      if (!isSimplePolygon(pts)) continue;
      var b = bboxOf(pts), bw = b.x1 - b.x0, bh = b.y1 - b.y0;
      if (!bw || !bh || Math.abs(area2(pts)) / 2 < o.minFill * bw * bh) continue;
      var cc = concaveCount(pts);
      if (o.convex && cc) continue;
      if (o.concave && cc < o.concave) continue;
      return pts;
    }
    return null;
  }
  // Ligne brisée ouverte sans croisement.
  function genPolyline(r, o) {
    for (var tries = 0; tries < 800; tries++) {
      var pts = [[rint(r, 0, o.w), rint(r, 0, o.h)]];
      var guard = 0;
      while (pts.length < o.n + 1 && guard++ < 60) {
        var prev = pts[pts.length - 1];
        var p = [rint(r, 0, o.w), rint(r, 0, o.h)];
        if (o.ortho && !isOrtho(prev, p)) continue;
        var L = dist(prev, p);
        if (L < o.minEdge || L > o.maxEdge || stepOf(prev, p) > o.maxStep) continue;
        pts.push(p);
      }
      if (pts.length < o.n + 1) continue;
      if (!polyQuality(pts, false, o)) continue;
      var bad = false;
      for (var a = 0; a + 1 < pts.length && !bad; a++)
        for (var c = a + 2; c + 1 < pts.length; c++) if (segsIntersect(pts[a], pts[a + 1], pts[c], pts[c + 1])) bad = true;
      if (bad) continue;
      if (o.needOblique && pts.every(function (q, i) { return i === 0 || isOrtho(pts[i - 1], q); })) continue;
      return pts;
    }
    return null;
  }
  // Diagonales intérieures (entre sommets non voisins) qui restent dans la figure.
  function innerDiagonals(pg, maxStep) {
    var n = pg.length, out = [];
    for (var i = 0; i < n; i++) for (var j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue;
      var A = pg[i], B = pg[j];
      if (stepOf(A, B) > maxStep || dist(A, B) < 2) continue;
      if (!pointInPolygon([(A[0] + B[0]) / 2, (A[1] + B[1]) / 2], pg)) continue;
      var clean = true;
      for (var q = 0; q < n && clean; q++) {
        var e0 = pg[q], e1 = pg[(q + 1) % n];
        if (q === i || q === j || (q + 1) % n === i || (q + 1) % n === j) continue;
        if (segsIntersect(A, B, e0, e1)) clean = false;
      }
      // pas de diagonale qui frôle un autre sommet
      for (var s = 0; s < n && clean; s++) if (s !== i && s !== j && onSeg(pg[s], A, B)) clean = false;
      if (clean) out.push([A, B]);
    }
    return out;
  }
  function crossingPair(diags, r) {
    var pairs = [];
    for (var i = 0; i < diags.length; i++) for (var j = i + 1; j < diags.length; j++)
      if (properCross(diags[i][0], diags[i][1], diags[j][0], diags[j][1])) pairs.push([diags[i], diags[j]]);
    return pairs.length ? pick(r, pairs) : null;
  }
  // Étoile qui se recoupe (pentagramme, heptagramme) à partir d'un polygone convexe.
  function genStar(r, o) {
    for (var t = 0; t < 40; t++) {
      var n = pick(r, [5, 7]);
      var pg = genPolygon(r, { n: n, w: o.w, h: o.h, rMin: 0.75, minEdge: 1.4, maxEdge: 99, maxStep: 9, minAngle: 60, minFill: 0.3, convex: true });
      if (!pg) continue;
      var step = n === 5 ? 2 : pick(r, [2, 3]);
      var star = []; for (var i = 0; i < n; i++) star.push(pg[(i * step) % n]);
      var ok = true;
      for (var a = 0; a < n && ok; a++) {
        var p = star[a], q = star[(a + 1) % n];
        if (stepOf(p, q) > o.maxStep || dist(p, q) < 2) ok = false;
        for (var s = 0; s < n && ok; s++) if (s !== a && s !== (a + 1) % n && onSeg(star[s], p, q)) ok = false;
      }
      if (ok) return star;
    }
    return null;
  }

  // ---------------------------------------------------------------
  // Placement sur la grille. u = perpendiculaire à l'axe, w = le long de l'axe.
  // ---------------------------------------------------------------
  function fromUW(q, dir) { return dir === 'v' ? [q[0], q[1]] : [q[1], q[0]]; }
  function sideRoom(g, dir, k) { var U = dir === 'v' ? g.W : g.H; return Math.min(k, U - k); }

  function placeShape(lines, dir, g, k, gapMin, gapMax, r) {
    var L = dir === 'v' ? g.H : g.W;
    var all = []; lines.forEach(function (l) { all = all.concat(l.p); });
    var b = bbox(all), ulen = b.x1 - b.x0, wlen = b.y1 - b.y0;
    var room = sideRoom(g, dir, k);
    var gMax = Math.min(gapMax, room - ulen);
    if (gMax < gapMin || wlen > L) return null;
    var gap = rint(r, gapMin, gMax), side = r() < 0.5 ? -1 : 1;
    var flip = r() < 0.5;
    var woff = rint(r, 0, L - wlen);
    function f(p) {
      var u = p[0] - b.x0; // 0..ulen
      if (flip) u = ulen - u;
      var uu = side > 0 ? k + gap + u : k - gap - u;
      return fromUW([uu, p[1] - b.y0 + woff], dir);
    }
    return lines.map(function (l) { return { p: l.p.map(f), c: !!l.c }; });
  }
  // Figure à cheval sur l'axe : une partie de chaque côté (dernière série du niveau 2)
  function placeCrossing(lines, dir, g, k, r) {
    var L = dir === 'v' ? g.H : g.W;
    var all = []; lines.forEach(function (l) { all = all.concat(l.p); });
    var b = bbox(all), ulen = b.x1 - b.x0, wlen = b.y1 - b.y0;
    var room = sideRoom(g, dir, k);
    if (ulen < 4 || wlen > L) return null;
    var t = rint(r, 2, ulen - 2); // la partie de la figure qui dépasse de l'autre côté de l'axe
    if (Math.max(t, ulen - t) > room) return null;
    var flip = r() < 0.5, woff = rint(r, 0, L - wlen);
    function f(p) {
      var u = p[0] - b.x0;
      if (flip) u = ulen - u;
      return fromUW([k - t + u, p[1] - b.y0 + woff], dir);
    }
    return lines.map(function (l) { return { p: l.p.map(f), c: !!l.c }; });
  }
  function placeCellsShape(cells, dir, g, k, gapMin, gapMax, r) {
    var L = dir === 'v' ? g.H : g.W;
    var b = bbox(cells.map(function (c) { return [c.x, c.y]; }));
    var ulen = b.x1 - b.x0 + 1, wlen = b.y1 - b.y0 + 1;
    var room = sideRoom(g, dir, k);
    var gMax = Math.min(gapMax, room - ulen);
    if (gMax < gapMin || wlen > L) return null;
    var gap = rint(r, gapMin, gMax), side = r() < 0.5 ? -1 : 1, flip = r() < 0.5;
    var woff = rint(r, 0, L - wlen);
    return cells.map(function (c) {
      var u = c.x - b.x0; if (flip) u = ulen - 1 - u;
      var uu = side > 0 ? k + gap + u : k - 1 - gap - u;
      var p = fromUW([uu, c.y - b.y0 + woff], dir);
      return { x: p[0], y: p[1], col: c.col };
    });
  }

  // ---------------------------------------------------------------
  // Motifs de cases
  // ---------------------------------------------------------------
  function genBlob(r, n, w, h) {
    for (var tries = 0; tries < 200; tries++) {
      var set = new Map(), s = [rint(r, 0, w - 1), rint(r, 0, h - 1)];
      set.set(key(s), s);
      var guard = 0;
      while (set.size < n && guard++ < 800) {
        var base = pick(r, Array.from(set.values()));
        var d = pick(r, [[1, 0], [-1, 0], [0, 1], [0, -1]]);
        var p = [base[0] + d[0], base[1] + d[1]];
        if (p[0] < 0 || p[1] < 0 || p[0] >= w || p[1] >= h) continue;
        set.set(key(p), p);
      }
      if (set.size === n) return Array.from(set.values());
    }
    return null;
  }
  // Couleurs par plages (chaque case prend la couleur du « germe » le plus proche) : des motifs lisibles.
  function colorPatches(r, pts, ncol) {
    var cols = shuffle(r, [0, 1, 2, 3]).slice(0, ncol);
    var seeds = shuffle(r, pts).slice(0, ncol);
    return pts.map(function (p) {
      var best = 0, bd = Infinity;
      seeds.forEach(function (s, i) { var d = Math.abs(s[0] - p[0]) + Math.abs(s[1] - p[1]) + r() * 0.8; if (d < bd) { bd = d; best = i; } });
      return { x: p[0], y: p[1], col: cols[best] };
    });
  }
  function cellsMotif(r, series, room, dir) {
    var maxW = Math.max(2, room), H = dir === 'v' ? 9 : 14;
    var pts;
    if (series === 1) { pts = genBlob(r, rint(r, 3, 5), Math.min(3, maxW), 4); return pts && pts.map(function (p) { return { x: p[0], y: p[1], col: 0 }; }); }
    if (series === 2) { pts = genBlob(r, rint(r, 6, 9), Math.min(4, maxW), Math.min(5, H)); return pts && colorPatches(r, pts, rint(r, 1, 2)); }
    if (series === 3) {
      var w3 = Math.min(5, maxW), h3 = Math.min(6, H);
      pts = genBlob(r, rint(r, 9, 12), w3, h3);
      if (!pts) return null;
      var m = new Map(pts.map(function (p) { return [key(p), p]; }));
      // un trou : une case retirée au milieu du motif
      var inner = pts.filter(function (p) { return [[1, 0], [-1, 0], [0, 1], [0, -1]].every(function (d) { return m.has(key([p[0] + d[0], p[1] + d[1]])); }); });
      if (inner.length) m.delete(key(pick(r, inner)));
      // une ou deux cases isolées
      var iso = rint(r, 1, 2), guard = 0;
      while (iso > 0 && guard++ < 200) {
        var c = [rint(r, 0, w3 - 1), rint(r, 0, h3 - 1)];
        if (m.has(key(c))) continue;
        var touches = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]].some(function (d) { return m.has(key([c[0] + d[0], c[1] + d[1]])); });
        if (touches) continue;
        m.set(key(c), c); iso--;
      }
      return colorPatches(r, Array.from(m.values()), rint(r, 2, 3));
    }
    // série 4 : deux ou trois amas et des cases isolées, sur une grande surface
    var w4 = Math.min(6, maxW), h4 = Math.min(dir === 'v' ? 9 : 8, H);
    var all = new Map(), clusters = rint(r, 2, 3);
    for (var c4 = 0; c4 < clusters; c4++) {
      var bl = genBlob(r, rint(r, 4, 7), 3, 3);
      if (!bl) return null;
      var ox = rint(r, 0, w4 - 3), oy = rint(r, 0, h4 - 3);
      bl.forEach(function (p) { var q = [p[0] + ox, p[1] + oy]; all.set(key(q), q); });
    }
    var extra = rint(r, 2, 4), g4 = 0;
    while (extra > 0 && g4++ < 300) {
      var e = [rint(r, 0, w4 - 1), rint(r, 0, h4 - 1)];
      if (all.has(key(e))) continue;
      all.set(key(e), e); extra--;
    }
    var arr = Array.from(all.values());
    if (arr.length < 15 || arr.length > 22) return null;
    return colorPatches(r, arr, 3);
  }

  // ---------------------------------------------------------------
  // Codes courts : 4 caractères, exactement 2 lettres et 2 chiffres, sans 0/O, 1/I/L.
  // Le code contient le niveau, la série et la graine du générateur.
  // ---------------------------------------------------------------
  var LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ', DIGITS = '23456789';
  var PATTERNS = [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3]];
  // Les codes courts couvrent tous les jeux du laboratoire : Miroir (niveaux 1 et 2) puis Axéo ('A', 5 séries).
  var AXEO_SERIES_COUNT = 5;
  var COMBOS = []; [1, 2].forEach(function (l) { SERIES[l].forEach(function (s) { COMBOS.push([l, s.n]); }); });
  for (var axn = 1; axn <= AXEO_SERIES_COUNT; axn++) COMBOS.push(['A', axn]);
  // Symétrap ('T', 5 séries), puis des places réservées pour de futurs jeux : la liste garde sa longueur,
  // donc les codes déjà donnés aux élèves ne changeront plus.
  var TRAP_SERIES_COUNT = 5;
  for (var tn = 1; tn <= TRAP_SERIES_COUNT; tn++) COMBOS.push(['T', tn]);
  for (var rn = 1; rn <= 10; rn++) COMBOS.push(['R', rn]);
  var CODE_SPACE = PATTERNS.length * 23 * 23 * 8 * 8;
  function encode(N) {
    var p = N % 6, rest = Math.floor(N / 6);
    var l1 = rest % 23; rest = Math.floor(rest / 23);
    var l2 = rest % 23; rest = Math.floor(rest / 23);
    var d1 = rest % 8; rest = Math.floor(rest / 8);
    var d2 = rest % 8;
    var out = [], lp = PATTERNS[p], L = [LETTERS[l1], LETTERS[l2]], D = [DIGITS[d1], DIGITS[d2]], li = 0, di = 0;
    for (var i = 0; i < 4; i++) out.push(lp.indexOf(i) >= 0 ? L[li++] : D[di++]);
    return out.join('');
  }
  function decode(code) {
    var s = String(code || '').trim().toUpperCase();
    if (!/^[A-Z2-9]{4}$/.test(s)) return null;
    var lpos = [], L = [], D = [];
    for (var i = 0; i < 4; i++) {
      var ch = s[i];
      if (LETTERS.indexOf(ch) >= 0) { lpos.push(i); L.push(LETTERS.indexOf(ch)); }
      else if (DIGITS.indexOf(ch) >= 0) D.push(DIGITS.indexOf(ch));
      else return null;
    }
    if (L.length !== 2 || D.length !== 2) return null;
    var p = -1;
    PATTERNS.forEach(function (pt, i) { if (pt[0] === lpos[0] && pt[1] === lpos[1]) p = i; });
    return p + 6 * (L[0] + 23 * (L[1] + 23 * (D[0] + 8 * D[1])));
  }
  function parseCode(code) {
    var N = decode(code);
    if (N === null || N < 0) return null;
    var combo = COMBOS[N % COMBOS.length];
    if (combo[0] === 'R') return null; // place réservée : pas encore de jeu
    return { game: combo[0] === 'A' ? 'axeo' : combo[0] === 'T' ? 'trap' : 'miroir', level: combo[0], series: combo[1], seed: Math.floor(N / COMBOS.length), code: encode(N) };
  }
  function newCode(level, series) {
    var ci = -1;
    COMBOS.forEach(function (c, i) { if (c[0] === level && c[1] === series) ci = i; });
    var maxSeed = Math.floor(CODE_SPACE / COMBOS.length);
    var seed = Math.floor(Math.random() * maxSeed);
    return encode(seed * COMBOS.length + ci);
  }

  function labelModel(lines, segs) {
    var c = corners(primitiveEdges(segs));
    var labels = [], seen = new Set(), ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    lines.forEach(function (l) { l.p.forEach(function (p) { var k = key(p); if (c.has(k) && !seen.has(k)) { seen.add(k); labels.push({ p: p, name: ABC[labels.length] || '?' }); } }); });
    return labels;
  }
  function finishSeg(base, lines, dir, k, g) {
    var ax = makeAxis(dir, k), segs = linesToSegs(lines);
    base.kind = 'segments'; base.axis = ax; base.W = g.W; base.H = g.H;
    base.modelLines = lines; base.model = segs; base.target = reflectSegs(segs, ax);
    base.labels = labelModel(lines, segs);
    return base;
  }
  function finishCells(base, cells, dir, k, g) {
    var ax = makeAxis(dir, k), t = new Map();
    cells.forEach(function (c) { t.set(key(reflectCell([c.x, c.y], ax)), c.col); });
    base.kind = 'cells'; base.axis = ax; base.W = g.W; base.H = g.H;
    base.modelCells = cells; base.targetCells = t;
    var used = new Set(); cells.forEach(function (c) { used.add(c.col); });
    base.colors = Array.from(used).sort();
    return base;
  }

  // Réglages de difficulté du niveau 2, série par série
  var SEG_PRESETS = {
    1: { dirs: ['v'], gap: [1, 2] },
    2: { dirs: ['v'], gap: [1, 3] },
    3: { dirs: ['v', 'h'], gap: [1, 3] },
    4: { dirs: ['v', 'h'], gap: [2, 5] },
    5: { dirs: ['v', 'h'], gap: [0, 0] },
    6: { dirs: ['v', 'h'], gap: [0, 6], offset: 2 }
  };

  function segShape(r, s, room) {
    var lines;
    if (s === 1) {
      var pl1 = genPolyline(r, { n: rint(r, 1, 2), w: Math.min(3, room), h: 4, ortho: true, minEdge: 2, maxEdge: 4, maxStep: 1, minAngle: 80 });
      lines = pl1 && [{ p: pl1 }];
    } else if (s === 2) {
      var pl2 = genPolyline(r, { n: rint(r, 3, 4), w: Math.min(4, room), h: 5, minEdge: 1.4, maxEdge: 5, maxStep: 2, minAngle: 40, needOblique: true });
      lines = pl2 && [{ p: pl2 }];
    } else if (s === 3) {
      var p3 = genPolygon(r, { n: rint(r, 3, 4), w: Math.min(rint(r, 3, 5), room), h: rint(r, 3, 5), rMin: 0.6, minEdge: 2, maxEdge: 6, maxStep: 2, minAngle: 35, minFill: 0.35, convex: true });
      lines = p3 && [{ p: p3, c: true }];
    } else if (s === 4) {
      var p4 = genPolygon(r, { n: rint(r, 5, 6), w: Math.min(rint(r, 4, 6), room), h: rint(r, 4, 6), rMin: 0.35, minEdge: 1.4, maxEdge: 6, maxStep: 2, minAngle: 35, minFill: 0.3, concave: 1 });
      lines = p4 && [{ p: p4, c: true }];
    } else if (s === 5) {
      var p5 = genPolygon(r, { n: rint(r, 5, 7), w: Math.min(rint(r, 5, 6), room), h: rint(r, 5, 7), rMin: 0.4, minEdge: 1.4, maxEdge: 6, maxStep: 2, minAngle: 35, minFill: 0.3 });
      if (!p5) return null;
      var diags5 = innerDiagonals(p5, 2);
      if (!diags5.length) return null;
      lines = [{ p: p5, c: true }];
      var pair5 = r() < 0.5 ? crossingPair(diags5, r) : null;
      if (pair5) { lines.push({ p: pair5[0] }); lines.push({ p: pair5[1] }); }
      else lines.push({ p: pick(r, diags5) });
    } else {
      if (r() < 0.35) {
        var st = genStar(r, { w: Math.min(rint(r, 6, 8), room), h: rint(r, 6, 8), maxStep: 3 });
        lines = st && [{ p: st, c: true }];
      } else {
        var p6 = genPolygon(r, { n: rint(r, 8, 10), w: Math.min(rint(r, 6, 8), room), h: rint(r, 7, 9), rMin: 0.35, minEdge: 1.4, maxEdge: 6, maxStep: 3, minAngle: 30, minFill: 0.3, concave: 1 });
        if (!p6) return null;
        var d6 = innerDiagonals(p6, 3);
        var pair6 = crossingPair(d6, r);
        if (!pair6) return null;
        lines = [{ p: p6, c: true }, { p: pair6[0] }, { p: pair6[1] }];
      }
    }
    return lines;
  }

  function tryChallenge(level, s, r, index, attempt) {
    var base = { level: level, series: s }, dir, g, k, room;
    if (level === 1) {
      dir = s === 1 ? 'v' : ((index + attempt) % 2 === 0 ? 'v' : 'h');
      g = GRIDS[1][dir]; k = g.k; room = sideRoom(g, dir, k);
      var gapR = s === 1 ? [0, 1] : s === 2 ? [0, 3] : s === 3 ? [0, 4] : [0, 5];
      var motif = cellsMotif(r, s, room - gapR[0], dir);
      if (!motif) return null;
      var cells = placeCellsShape(motif, dir, g, k, gapR[0], gapR[1], r);
      if (!cells || cellsParallelSymmetric(cells, dir)) return null;
      return finishCells(base, cells, dir, k, g);
    }
    var pre = SEG_PRESETS[s];
    dir = pre.dirs.length === 1 ? pre.dirs[0] : ((index + attempt) % 2 === 0 ? 'v' : 'h');
    g = GRIDS[2][dir];
    k = g.k + (pre.offset ? rint(r, -pre.offset, pre.offset) : 0);
    room = sideRoom(g, dir, k);
    // Série 6 : deux défis où la figure passe sur l'axe (le haut se reflète en bas et le bas en haut)
    if (s === 6 && (index === 3 || index === 5)) {
      var pc = genPolygon(r, { n: rint(r, 6, 8), w: rint(r, 6, 8), h: rint(r, 5, 7), rMin: 0.35, minEdge: 1.4, maxEdge: 6, maxStep: 2, minAngle: 35, minFill: 0.3, concave: 1 });
      if (!pc) return null;
      var cl = placeCrossing([{ p: pc, c: true }], dir, g, k, r);
      if (!cl) return null;
      var csegs = linesToSegs(cl), cax = makeAxis(dir, k);
      var cm = primitiveEdges(csegs), ct = primitiveEdges(reflectSegs(csegs, cax));
      if (sameSet(cm, ct)) return null; // figure déjà symétrique : rien à construire
      if (segsParallelSymmetric(csegs, dir)) return null;
      var shared = false; ct.forEach(function (e) { if (cm.has(e)) shared = true; });
      if (shared) return null; // aucun segment à retracer par-dessus la figure
      if (Array.from(cm).some(function (e) { return edgeOnAxis(e, cax); })) return null;
      var cc = finishSeg(base, cl, dir, k, g);
      cc.crossing = true;
      return cc;
    }
    var gapMin = pre.gap[0];
    if (s === 6 && r() < 0.3) gapMin = 0;
    var shape = segShape(r, s, room - gapMin);
    if (!shape) return null;
    var lines = placeShape(shape, dir, g, k, gapMin, s === 6 && gapMin === 0 ? 0 : pre.gap[1], r);
    if (!lines) return null;
    var segs = linesToSegs(lines), ax = makeAxis(dir, k);
    if (segsParallelSymmetric(segs, dir)) return null;
    // aucune arête posée sur l'axe (illisible pour l'élève)
    if (Array.from(primitiveEdges(segs)).some(function (e) { return edgeOnAxis(e, ax); })) return null;
    if (s === 5 && !segPoints(segs).some(function (p) { return onAxis(p, ax); })) return null;
    return finishSeg(base, lines, dir, k, g);
  }
  function fallbackChallenge(level, index) {
    if (level === 1) return Object.assign(finishCells({ level: 1 }, [{ x: 8, y: 2, col: 0 }, { x: 9, y: 2, col: 0 }, { x: 9, y: 3, col: 0 }], 'v', 7, GRIDS[1].v), { index: index, fallback: true });
    return Object.assign(finishSeg({ level: 2 }, [{ p: [[12, 2], [15, 3], [13, 6]], c: true }], 'v', 10, GRIDS[2].v), { index: index, fallback: true });
  }
  function genChallenge(level, s, seedStr, index) {
    var r = rng(hashStr(seedStr + '#' + index));
    for (var attempt = 0; attempt < 300; attempt++) {
      var c = tryChallenge(level, s, r, index, attempt);
      if (c) { c.index = index; return c; }
    }
    return fallbackChallenge(level, index);
  }
  function makeSeries(code) {
    var info = parseCode(code);
    if (!info || info.game !== 'miroir') return null;
    var challenges = [];
    for (var i = 0; i < SERIES_LENGTH; i++) challenges.push(genChallenge(info.level, info.series, 'S' + info.level + '.' + info.series + '.' + info.seed, i));
    return { code: info.code, level: info.level, series: info.series, challenges: challenges };
  }

  // ---------------------------------------------------------------
  // Mode Duo : une figure dessinée par un élève devient un défi
  // ---------------------------------------------------------------
  function chainLines(segs) {
    // relie les segments bout à bout en lignes brisées (fermées si elles bouclent)
    var left = segs.map(function (sg) { return [sg[0], sg[1]]; }), lines = [];
    while (left.length) {
      var cur = left.shift(), pts = [cur[0], cur[1]], grown = true;
      while (grown) {
        grown = false;
        for (var i = 0; i < left.length; i++) {
          var a = left[i][0], b = left[i][1], end = pts[pts.length - 1], start = pts[0];
          if (key(a) === key(end)) { pts.push(b); } else if (key(b) === key(end)) { pts.push(a); }
          else if (key(b) === key(start)) { pts.unshift(a); } else if (key(a) === key(start)) { pts.unshift(b); }
          else continue;
          left.splice(i, 1); grown = true; break;
        }
      }
      var closed = pts.length > 3 && key(pts[0]) === key(pts[pts.length - 1]);
      if (closed) pts.pop();
      lines.push({ p: pts, c: closed && isSimplePolygon(pts) });
    }
    return lines;
  }
  function customProblem(segs, dir) {
    var g = GRIDS[2][dir], ax = makeAxis(dir, g.k), edges = primitiveEdges(segs);
    if (edges.size < 2) return 'Trace au moins deux segments.';
    if (Array.from(edges).some(function (e) { return edgeOnAxis(e, ax); })) return 'Ne trace pas sur l\'axe lui-même.';
    var sides = {};
    segPoints(segs).forEach(function (p) { var d = signedDist(p, ax); if (d) sides[Math.sign(d)] = true; });
    if (sides[1] && sides[-1]) return 'Ta figure doit rester d\'un seul côté de l\'axe.';
    if (!sides[1] && !sides[-1]) return 'Ta figure doit être à côté de l\'axe.';
    return null;
  }
  function makeCustom(segs, dir) {
    var g = GRIDS[2][dir], lines = chainLines(segs);
    var c = finishSeg({ level: 2, series: 0, custom: true }, lines, dir, g.k, g);
    c.index = 0;
    return c;
  }
  // figure → texte court pour un lien (chaque coordonnée tient en un caractère)
  var B36 = '0123456789abcdefghijklmnopqrstuvwxyz';
  function figToStr(segs, dir) {
    return dir + segs.map(function (sg) { return B36[sg[0][0]] + B36[sg[0][1]] + B36[sg[1][0]] + B36[sg[1][1]]; }).join('');
  }
  function strToFig(str) {
    str = String(str || '').toLowerCase();
    var dir = str[0], body = str.slice(1);
    if ((dir !== 'v' && dir !== 'h') || !body.length || body.length % 4 || body.length > 4 * 40) return null;
    var g = GRIDS[2][dir], segs = [];
    for (var i = 0; i < body.length; i += 4) {
      var v = body.substr(i, 4).split('').map(function (c) { return B36.indexOf(c); });
      if (v.some(function (n) { return n < 0; }) || v[0] > g.W || v[2] > g.W || v[1] > g.H || v[3] > g.H) return null;
      segs.push([[v[0], v[1]], [v[2], v[3]]]);
    }
    if (customProblem(segs, dir)) return null;
    return { segs: segs, dir: dir };
  }

  var api = {
    customProblem: customProblem, makeCustom: makeCustom, figToStr: figToStr, strToFig: strToFig, segPoints: segPoints,
    hashStr: hashStr, rng: rng, key: key, unkey: unkey, gcd: gcd,
    makeAxis: makeAxis, reflectOnLine: reflectOnLine, reflectPoint: reflectPoint, reflectCell: reflectCell,
    signedDist: signedDist, onAxis: onAxis, cellSide: cellSide, dist: dist,
    primitiveEdges: primitiveEdges, corners: corners, edgePoints: edgePoints, sameSet: sameSet,
    reflectSegs: reflectSegs, linesToSegs: linesToSegs, segsParallelSymmetric: segsParallelSymmetric,
    cellsParallelSymmetric: cellsParallelSymmetric, edgeOnAxis: edgeOnAxis,
    compareSegments: compareSegments, compareCells: compareCells,
    isSimplePolygon: isSimplePolygon, concaveCount: concaveCount, stepOf: stepOf, cornerAngle: cornerAngle, properCross: properCross,
    COLORS: COLORS, SERIES: SERIES, AXEO_SERIES_COUNT: AXEO_SERIES_COUNT, TRAP_SERIES_COUNT: TRAP_SERIES_COUNT, SERIES_LENGTH: SERIES_LENGTH, GRIDS: GRIDS, CODE_SPACE: CODE_SPACE,
    encode: encode, decode: decode, parseCode: parseCode, newCode: newCode, makeSeries: makeSeries, genChallenge: genChallenge
  };
  root.SymEngine = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
