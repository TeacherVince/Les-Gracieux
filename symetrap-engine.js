/* Symétrap, moteur : le robot construit le reflet d'une figure… et se trompe parfois.
   S'appuie sur SymEngine (figures du niveau 2 de Symétrix). Aucun accès au DOM. */
(function (root) {
  'use strict';
  var E = root.SymEngine || (typeof require !== 'undefined' ? require('./symetrix-engine.js') : null);
  var SERIES_LENGTH = 6;

  function rint(r, a, b) { return a + Math.floor(r() * (b - a + 1)); }
  function shuffle(r, arr) { var a = arr.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function key(p) { return p[0] + ',' + p[1]; }

  var SERIES = [
    { n: 1, name: 'Un seul piège', desc: 'Le robot fait une erreur.', base: 3, errors: [1, 1], types: ['distance'], zero: 0 },
    { n: 2, name: 'Décalages', desc: 'Trop loin, trop près, décalé.', base: 3, errors: [1, 2], types: ['distance', 'alignement'], zero: 0 },
    { n: 3, name: 'A-t-il raison ?', desc: 'Parfois, tout est juste !', base: 4, errors: [0, 2], types: ['distance', 'alignement'], zero: 2 },
    { n: 4, name: 'Grandes figures', desc: 'Des traits à l\'intérieur.', base: 5, errors: [2, 3], types: ['distance', 'alignement'], zero: 0 },
    { n: 5, name: 'Expert', desc: 'Axe décalé, pentes raides.', base: 6, errors: [1, 3], types: ['distance', 'alignement'], zero: 1 }
  ];

  // Déplace le reflet d'un sommet : « distance » (perpendiculairement à l'axe) ou « alignement » (le long de l'axe).
  function displace(r, t, ax, type, W, H) {
    var d = rint(r, 1, 2) * (r() < 0.5 ? -1 : 1);
    var perp = ax.dir === 'v' ? [1, 0] : [0, 1], along = ax.dir === 'v' ? [0, 1] : [1, 0];
    var v = type === 'distance' ? perp : along;
    var q = [t[0] + v[0] * d, t[1] + v[1] * d];
    if (q[0] < 0 || q[1] < 0 || q[0] > W || q[1] > H) return null;
    // le point doit rester du même côté de l'axe, sans tomber dessus
    var s0 = E.signedDist(t, ax), s1 = E.signedDist(q, ax);
    if (!s1 || Math.sign(s0) !== Math.sign(s1)) return null;
    return q;
  }
  function collinear(a, b, c) { return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) === 0; }

  function buildChallenge(info, sInfo, i, zeroSet) {
    var base = sInfo.base, seedStr = 'T' + sInfo.n + '.' + info.seed;
    for (var attempt = 0; attempt < 40; attempt++) {
      // index décalé pour la série 6 : jamais de figure à cheval sur l'axe ici
      var m = E.genChallenge(2, base, seedStr + '.' + attempt, base === 6 ? i + 10 : i);
      if (!m || m.fallback || m.kind !== 'segments' || m.crossing) continue;
      var r = E.rng(E.hashStr(seedStr + '#err' + i + '.' + attempt));
      var ax = m.axis;
      // sommets : chaque point des lignes du modèle, avec son reflet exact
      var ids = {}, verts = [];
      function idOf(p) {
        var k = key(p);
        if (ids[k] == null) { ids[k] = verts.length; var t = E.reflectPoint(p, ax); verts.push({ model: p, truth: t, start: t.slice(), name: null }); }
        return ids[k];
      }
      var lines = m.modelLines.map(function (l) { return { ids: l.p.map(idOf), c: !!l.c }; });
      m.labels.forEach(function (lb) { verts[ids[key(lb.p)]].name = lb.name; });
      // nombre d'erreurs
      var nErr = zeroSet[i] ? 0 : rint(r, Math.max(1, sInfo.errors[0]), sInfo.errors[1]);
      var cand = shuffle(r, verts.map(function (v, k) { return k; }).filter(function (k) { return verts[k].name && !E.onAxis(verts[k].model, ax); }));
      var errors = [], used = new Set(verts.map(function (v) { return key(v.truth); }));
      for (var c = 0; c < cand.length && errors.length < nErr; c++) {
        var k = cand[c], v = verts[k];
        var type = sInfo.types[Math.floor(r() * sInfo.types.length)];
        var q = displace(r, v.truth, ax, type, m.W, m.H) || displace(r, v.truth, ax, type === 'distance' ? 'alignement' : 'distance', m.W, m.H);
        if (!q || used.has(key(q))) continue;
        // l'erreur doit se voir : le sommet déplacé reste un vrai coin (pas aligné avec ses voisins)
        var flat = false;
        lines.forEach(function (l) {
          var n = l.ids.length;
          l.ids.forEach(function (id, j) {
            if (id !== k) return;
            var prev = j > 0 ? l.ids[j - 1] : (l.c ? l.ids[n - 1] : null), next = j < n - 1 ? l.ids[j + 1] : (l.c ? l.ids[0] : null);
            if (prev != null && next != null && collinear(verts[prev].start, q, verts[next].start)) flat = true;
          });
        });
        if (flat) continue;
        used.add(key(q));
        v.start = q; v.errType = E.dist(q, v.truth) && (type);
        errors.push(k);
      }
      if (errors.length !== nErr) continue;
      // la figure du robot ne doit pas se croiser elle-même là où le modèle ne se croise pas
      var okPoly = lines.every(function (l) { return !l.c || E.isSimplePolygon(l.ids.map(function (id) { return verts[id].start; })); });
      if (!okPoly) continue;
      return { index: i, W: m.W, H: m.H, axis: ax, modelLines: m.modelLines, model: m.model, labels: m.labels, verts: verts, lines: lines, errors: errors };
    }
    return null;
  }

  function makeSeries(code) {
    var info = E.parseCode(code);
    if (!info || info.game !== 'trap') return null;
    var sInfo = SERIES[info.series - 1];
    var r = E.rng(E.hashStr('TS.' + info.series + '.' + info.seed));
    var zeroSet = {};
    // les défis « tout est juste » ne tombent jamais en premier
    shuffle(r, [1, 2, 3, 4, 5]).slice(0, sInfo.zero).forEach(function (i) { zeroSet[i] = true; });
    var challenges = [];
    for (var i = 0; i < SERIES_LENGTH; i++) {
      var c = buildChallenge(info, sInfo, i, zeroSet);
      if (!c) return null;
      challenges.push(c);
    }
    return { code: info.code, game: 'trap', series: info.series, challenges: challenges };
  }

  // sommets encore faux, d'après les positions actuelles
  function wrongIds(ch, pos) {
    var out = [];
    ch.verts.forEach(function (v, k) { var p = pos[k]; if (p[0] !== v.truth[0] || p[1] !== v.truth[1]) out.push(k); });
    return out;
  }

  var api = {
    SERIES: SERIES, SERIES_LENGTH: SERIES_LENGTH, makeSeries: makeSeries, wrongIds: wrongIds,
    newCode: function (n) { return E.newCode('T', n); }
  };
  root.TrapEngine = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
