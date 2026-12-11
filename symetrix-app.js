/* Symétrix, le laboratoire des miroirs : interface (phase 1, activité Miroir). */
(function () {
  'use strict';
  var E = window.SymEngine;
  var SITE_BACK = window.SITE_BACK || 'jeux-geometrie.html';
  var NS = 'http://www.w3.org/2000/svg';
  var app = document.getElementById('app');
  var modal = document.getElementById('modal');
  var toastEl = document.getElementById('toast');

  // ---------------------------------------------------------------
  // Préférences et progression (stockées sur l'appareil uniquement)
  // ---------------------------------------------------------------
  function load(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return Object.assign({}, d, v || {}); } catch (e) { return Object.assign({}, d); } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* stockage indisponible */ } }
  var prefs = load('symetrix.prefs', { speed: 'normal', reduce: false, labels: true, night: false, display: 'grid' });
  var DAY = { board: '#FFFFFF', grid: '#DEDBE7', border: '#CFCBDB', dot: '#A8A3BA', model: '#2563EB', student: '#7C3AED', ok: '#16A34A', warn: '#EA580C', warnInk: '#9A3412', amber: '#D97706', ink: '#1D1B26', badge: '#FFF7E6', badgeInk: '#78350F', halo: '#FFFFFF' };
  var NIGHT = { board: '#141833', grid: '#2A3060', border: '#3A4180', dot: '#6E76B0', model: '#5CC8FF', student: '#C79BFF', ok: '#4ADE80', warn: '#FB923C', warnInk: '#FDBA74', amber: '#FBBF24', ink: '#EEF0FF', badge: '#3A3220', badgeInk: '#FFE7A8', halo: '#141833' };
  // Mode jour par défaut (menus clairs et lisibles) ; le bouton nuit reste disponible.
  if (!prefs.jour) { prefs.night = false; prefs.jour = true; save('symetrix.prefs', prefs); }
  var P = prefs.night ? NIGHT : DAY;
  function applyNight() { P = prefs.night ? NIGHT : DAY; document.body.classList.toggle('night', !!prefs.night); var m = document.querySelector('meta[name=theme-color]'); if (m) m.setAttribute('content', prefs.night ? '#0F1226' : '#F4F3EF'); }
  applyNight();
  var done = load('symetrix.done', {});
  var SPEEDS = { lent: 2600, normal: 1500, rapide: 750 };
  function applyMotion() { document.body.classList.toggle('reduce-motion', !!prefs.reduce); }
  applyMotion();

  // ---------------------------------------------------------------
  // Petits outils
  // ---------------------------------------------------------------
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function $(sel, root) { return (root || document).querySelector(sel); }
  function svg(tag, attrs, parent) {
    var el = document.createElementNS(NS, tag);
    if (attrs) Object.keys(attrs).forEach(function (k) { el.setAttribute(k, attrs[k]); });
    if (parent) parent.appendChild(el);
    return el;
  }
  var toastTimer = null;
  function toast(msg) {
    toastEl.textContent = msg; toastEl.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 2400);
  }
  function plural(n, one, many) { return n + ' ' + (n > 1 ? many : one); }
  function ordinal(n) { return n === 1 ? '1re' : n + 'e'; }
  var K = E.key;

  var ICONS = {
    gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.6 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.6a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>',
    segment: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="5" cy="19" r="2.5"/><circle cx="19" cy="5" r="2.5"/><path d="M7 17L17 7"/></svg>',
    move: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3"/></svg>',
    erase: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M8 20h12M4 15l9-9 5 5-9 9H8z"/></svg>',
    paint: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="8" height="8" rx="1.5" fill="currentColor"/><rect x="13" y="13" width="8" height="8" rx="1.5"/><rect x="13" y="3" width="8" height="8" rx="1.5"/></svg>',
    understand: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 20V4M4 20h16M4 14h6v6"/></svg>',
    moon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>',
    sun: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5M11 18l-6-6 6-6"/></svg>'
  };
  function nightBtn() {
    return '<button class="btn icon-btn night-btn" aria-label="' + (prefs.night ? 'Mode jour' : 'Mode nuit') + '" title="' + (prefs.night ? 'Mode jour' : 'Mode nuit') + '">' + (prefs.night ? ICONS.sun : ICONS.moon) + '</button>';
  }
  function bindNight() {
    app.querySelectorAll('.night-btn').forEach(function (b) {
      b.onclick = function () {
        prefs.night = !prefs.night; save('symetrix.prefs', prefs); applyNight();
        b.innerHTML = prefs.night ? ICONS.sun : ICONS.moon;
        b.setAttribute('aria-label', prefs.night ? 'Mode jour' : 'Mode nuit'); b.title = b.getAttribute('aria-label');
        if (G && sv) { var gh = G.ghost; drawStatic(); if (gh) { G.ghost = false; } drawDynamic(); refreshPanel(); }
        if (window.SymAxeo && window.SymAxeo.active()) window.SymAxeo.redraw();
        if (window.SymTrap && window.SymTrap.active()) window.SymTrap.redraw();
      };
    });
  }
  function logoSvg(cls) {
    return '<svg class="' + (cls || '') + '" viewBox="0 0 34 34" aria-hidden="true"><path d="M15 6 L5 28 H15 Z" fill="#2563EB"/><path d="M19 6 L29 28 H19 Z" fill="#7C3AED"/><line x1="17" y1="2" x2="17" y2="32" stroke="#0E9F8E" stroke-width="2" stroke-dasharray="3 3"/></svg>';
  }

  // ---------------------------------------------------------------
  // État général
  // ---------------------------------------------------------------
  var S = { level: 2, seriesN: 1, series: null, idx: 0, results: [] };
  var G = null; // état du défi en cours
  var tipShown = false;
  var ch = null; // défi en cours (produit par le moteur)
  var sv = null, L = {}; // svg et ses calques

  // ---------------------------------------------------------------
  // Accueil
  // ---------------------------------------------------------------
  // Pas de page d'accueil : on arrive directement dans le jeu (comme LabyCode, PhotoCité, GéoCodeur).
  var START = window.SYM_START || 'miroir';
  function renderHome() {
    G = null;
    if (START === 'axeo' && window.SymAxeo) { window.SymAxeo.menu(); return; }
    if (START === 'trap' && window.SymTrap) { window.SymTrap.menu(); return; }
    if (window.SymAxeo) window.SymAxeo.stop();
    if (window.SymTrap) window.SymTrap.stop();
    renderMenu();
  }
  function backLink(id) { return '<a class="btn" id="' + id + '" href="' + esc(SITE_BACK) + '">' + ICONS.back + 'Jeux de géométrie</a>'; }
  function codeFormHtml() {
    return '<form class="code-form" id="codeForm"><label for="codeIn">Tu as un code de défi ?</label><input id="codeIn" autocomplete="off" autocapitalize="characters" maxlength="4" placeholder="K7M2" aria-label="Code de défi"><button class="btn soft" type="submit">Jouer</button></form>';
  }
  function bindCodeForm() {
    var f = $('#codeForm');
    if (!f) return;
    f.onsubmit = function (e) {
      e.preventDefault();
      var code = $('#codeIn').value.trim().toUpperCase();
      if (!E.parseCode(code)) { toast("Ce code n'existe pas. Vérifie-le."); return; }
      startSeries(code, 0);
    };
  }
  // Décor de l'accueil : un axe de lumière, des figures et leurs reflets, quelques étoiles.
  function labBg(game) {
    if (window.SYM_BG) return window.SYM_BG[game || 'symetrix'];
    return '<svg viewBox="0 0 800 600" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' +
      '<g class="stars" fill="#EEF0FF"><circle cx="90" cy="70" r="1.6"/><circle cx="210" cy="140" r="1.2"/><circle cx="330" cy="50" r="1.5"/><circle cx="470" cy="120" r="1.2"/><circle cx="600" cy="60" r="1.6"/><circle cx="720" cy="150" r="1.3"/><circle cx="150" cy="300" r="1.2"/><circle cx="660" cy="320" r="1.5"/><circle cx="60" cy="480" r="1.4"/><circle cx="740" cy="500" r="1.2"/><circle cx="260" cy="540" r="1.5"/><circle cx="540" cy="560" r="1.3"/></g>' +
      '<line class="beam" x1="400" y1="0" x2="400" y2="600" stroke="#FFD166" stroke-width="2.5" stroke-dasharray="10 9"/>' +
      '<path d="M150 470 L215 330 L250 440 Z" fill="#5CC8FF" fill-opacity=".10" stroke="#5CC8FF" stroke-opacity=".55" stroke-width="3" stroke-linejoin="round"/>' +
      '<path class="ghost" d="M650 470 L585 330 L550 440 Z" fill="none" stroke="#C79BFF" stroke-opacity=".5" stroke-width="3" stroke-linejoin="round" stroke-dasharray="8 7"/>' +
      '<path d="M90 230 L150 190 L150 250 Z" fill="#5CC8FF" fill-opacity=".08" stroke="#5CC8FF" stroke-opacity=".4" stroke-width="2.5" stroke-linejoin="round"/>' +
      '<path class="ghost" d="M710 230 L650 190 L650 250 Z" fill="none" stroke="#C79BFF" stroke-opacity=".4" stroke-width="2.5" stroke-linejoin="round" stroke-dasharray="7 6"/>' +
      '</svg>';
  }
  function illuMiroir() {
    return '<svg viewBox="0 0 200 120" aria-hidden="true"><path d="M30 95 L70 30 L88 85 Z" fill="#2563EB" fill-opacity=".14" stroke="#2563EB" stroke-width="4" stroke-linejoin="round"/>' +
      '<path d="M170 95 L130 30 L112 85 Z" fill="#7C3AED" fill-opacity=".14" stroke="#7C3AED" stroke-width="4" stroke-linejoin="round" stroke-dasharray="8 6"/>' +
      '<line x1="100" y1="10" x2="100" y2="112" stroke="#0E9F8E" stroke-width="4" stroke-dasharray="9 7"/></svg>';
  }
  function illuAxeo() {
    return '<svg viewBox="0 0 200 120" aria-hidden="true"><rect x="62" y="22" width="76" height="76" fill="#2563EB" fill-opacity=".12" stroke="#2563EB" stroke-width="4"/>' +
      '<g stroke="#2563EB" stroke-width="3" stroke-dasharray="7 6"><line x1="100" y1="8" x2="100" y2="112"/><line x1="48" y1="60" x2="152" y2="60"/><line x1="52" y1="12" x2="148" y2="108"/><line x1="148" y1="12" x2="52" y2="108"/></g></svg>';
  }
  function illuTrap() {
    return '<svg viewBox="0 0 200 120" aria-hidden="true"><path d="M30 95 L70 30 L88 85 Z" fill="#2563EB" fill-opacity=".14" stroke="#2563EB" stroke-width="4" stroke-linejoin="round"/>' +
      '<path d="M170 95 L138 26 L112 85 Z" fill="none" stroke="#EA580C" stroke-width="4" stroke-linejoin="round"/>' +
      '<circle cx="138" cy="26" r="13" fill="none" stroke="#EA580C" stroke-width="3" stroke-dasharray="5 4"/>' +
      '<line x1="100" y1="10" x2="100" y2="112" stroke="#0E9F8E" stroke-width="4" stroke-dasharray="9 7"/></svg>';
  }

  // ---------------------------------------------------------------
  // Menu Miroir : niveau, série, thème
  // ---------------------------------------------------------------
  function renderMenu() {
    G = null;
    setUrl(null);
    var list = E.SERIES[S.level];
    if (S.seriesN > list.length) S.seriesN = 1;
    var cur = list[S.seriesN - 1];
    var html =
      '<header class="topbar">' + backLink('mBack') + '<span class="logo">' + logoSvg() + '<span>SYMÉTRIX</span></span>' +
      '<span class="spacer"></span><button class="btn icon-btn" id="mSet" aria-label="Paramètres">' + ICONS.gear + '</button>' +
      nightBtn() + '</header>' +
      '<div class="menu"><h1>Symétrix <small>Je construis.</small></h1>' +
      '<h2>Niveau</h2><div class="choice-row">' +
      levelChoice(1, 'Niveau 1', 'Cases à remplir', '<svg class="ic" viewBox="0 0 46 46" aria-hidden="true"><rect x="4" y="12" width="10" height="10" fill="#2563EB"/><rect x="14" y="22" width="10" height="10" fill="#2563EB" fill-opacity=".5"/><rect x="32" y="12" width="10" height="10" fill="#7C3AED"/><line x1="28" y1="4" x2="28" y2="42" stroke="#0E9F8E" stroke-width="2.5" stroke-dasharray="4 3"/></svg>') +
      levelChoice(2, 'Niveau 2', 'Avec des segments', '<svg class="ic" viewBox="0 0 46 46" aria-hidden="true"><path d="M6 36 L16 10 L20 32" fill="none" stroke="#2563EB" stroke-width="3" stroke-linejoin="round"/><path d="M40 36 L30 10 L26 32" fill="none" stroke="#7C3AED" stroke-width="3" stroke-linejoin="round"/><line x1="23" y1="4" x2="23" y2="42" stroke="#0E9F8E" stroke-width="2.5" stroke-dasharray="4 3"/></svg>') +
      '</div><h2>Série</h2><div class="series-grid">' +
      list.map(function (s) {
        var isDone = done['M' + S.level + '-' + s.n];
        return '<button class="series-card" data-s="' + s.n + '" aria-pressed="' + (s.n === S.seriesN) + '"><span class="n">Série ' + s.n + '</span><b>' + esc(s.name) + '</b><span class="d">' + esc(s.desc) + '</span>' + (isDone ? '<span class="done">✓ réussie</span>' : '') + '</button>';
      }).join('') + '</div>' +
      '<div class="start"><button class="btn primary big" id="mGo">Commencer la série</button></div>' +
      '<h2>Mode Duo</h2><button class="duo-card" id="mDuo"><span class="duo-ic" aria-hidden="true">' + ICONS.segment + '</span><span><b>Crée ta figure pour un camarade</b><span class="d">L\'un dessine, l\'autre construit le reflet. Puis on change de rôle.</span></span></button>' +
      codeFormHtml() + '</div>';
    app.innerHTML = '<div class="lab-bg lab-bg-menu">' + labBg() + '</div>' + html;
    bindCodeForm();
    $('#mDuo').onclick = renderDuoSetup;
    $('#mSet').onclick = function () { openSettings(); };
    app.querySelectorAll('[data-level]').forEach(function (b) { b.onclick = function () { S.level = Number(b.dataset.level); S.seriesN = 1; renderMenu(); }; });
    app.querySelectorAll('[data-s]').forEach(function (b) { b.onclick = function () { S.seriesN = Number(b.dataset.s); renderMenu(); }; });
    $('#mGo').onclick = function () { startSeries(E.newCode(S.level, S.seriesN), 0); };
    bindNight();
  }
  // ---------------------------------------------------------------
  // Mode Duo : un élève dessine une figure, l'autre construit son reflet
  // ---------------------------------------------------------------
  function renderDuoSetup() {
    G = null; S.duo = null;
    setUrl(null);
    var d = load('symetrix.duo', { names: ['', ''], dir: 'v' });
    app.innerHTML = '<div class="lab-bg lab-bg-menu">' + labBg() + '</div>' +
      '<header class="topbar">' + backLink('dBackSite') + '<span class="logo">' + logoSvg() + '<span>SYMÉTRIX</span></span><span class="spacer"></span>' +
      '<button class="btn icon-btn" id="dSet" aria-label="Paramètres">' + ICONS.gear + '</button>' + nightBtn() + '</header>' +
      '<div class="menu duo-setup"><h1>Mode Duo <small>Je crée, tu construis.</small></h1>' +
      '<h2>Les joueurs</h2><div class="duo-names"><label>Joueur 1<input id="n1" maxlength="16" autocomplete="off" placeholder="Prénom" value="' + esc(d.names[0]) + '"></label>' +
      '<label>Joueur 2<input id="n2" maxlength="16" autocomplete="off" placeholder="Prénom" value="' + esc(d.names[1]) + '"></label></div>' +
      '<h2>L\'axe</h2><div class="choice-row">' +
      '<button class="choice" data-dir="v" aria-pressed="' + (d.dir === 'v') + '"><svg class="ic" viewBox="0 0 46 46" aria-hidden="true"><line x1="23" y1="4" x2="23" y2="42" stroke="#0E9F8E" stroke-width="3" stroke-dasharray="4 3"/></svg><b>Vertical</b></button>' +
      '<button class="choice" data-dir="h" aria-pressed="' + (d.dir === 'h') + '"><svg class="ic" viewBox="0 0 46 46" aria-hidden="true"><line x1="4" y1="23" x2="42" y2="23" stroke="#0E9F8E" stroke-width="3" stroke-dasharray="4 3"/></svg><b>Horizontal</b></button></div>' +
      '<div class="start"><button class="btn big" id="dBack">Retour aux séries</button><button class="btn primary big" id="dGo">Commencer</button></div></div>';
    var dir = d.dir;
    app.querySelectorAll('[data-dir]').forEach(function (b) {
      b.onclick = function () { dir = b.dataset.dir; app.querySelectorAll('[data-dir]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); };
    });
    $('#dSet').onclick = function () { openSettings(); };
    $('#dBack').onclick = renderMenu;
    $('#dGo').onclick = function () {
      var names = [$('#n1').value.trim() || 'Joueur 1', $('#n2').value.trim() || 'Joueur 2'];
      save('symetrix.duo', { names: [$('#n1').value.trim(), $('#n2').value.trim()], dir: dir });
      S.duo = { names: names, maker: 0, dir: dir, round: 1 };
      startBuild();
    };
    bindNight();
  }
  function duoName(i) { return S.duo ? S.duo.names[i] : ''; }
  // phase 1 : le créateur dessine sa figure (avec les outils habituels)
  function startBuild() {
    var g = E.GRIDS[2][S.duo.dir];
    S.series = { code: null, level: 2, series: 0, challenges: [], custom: true };
    S.idx = 0; S.results = [];
    ch = { kind: 'segments', builder: true, level: 2, series: 0, axis: E.makeAxis(S.duo.dir, g.k), W: g.W, H: g.H, model: [], target: [], modelLines: [], labels: [] };
    setUrl(null);
    newG();
    renderGame();
  }
  // phase 2 : le camarade construit le reflet
  function startCustom(c) {
    S.series = { code: null, level: 2, series: 0, challenges: [c], custom: true };
    S.idx = 0; S.results = [];
    ch = c;
    newG();
    renderGame();
  }
  function newG() {
    G = {
      segs: [], cells: new Map(), active: null, tool: 'segment', color: 0,
      history: [], future: [], attempts: 0, helps: 0, helpTarget: null, helpLevel: 0, marks: null, solved: false,
      ghost: false, understand: null, drag: null, pointer: null, snap: null, painted: null, folding: false
    };
  }
  function figureReady() {
    var pb = E.customProblem(G.segs, ch.axis.dir);
    if (pb) { setFeedback('warn', 'Pas encore !', [pb]); return; }
    var custom = E.makeCustom(G.segs, ch.axis.dir);
    custom.maker = duoName(S.duo.maker);
    var solver = duoName(1 - S.duo.maker);
    var link = shareFigUrl(G.segs, ch.axis.dir, custom.maker);
    openModal('<h2 id="modalTitle">Passe la tablette à ' + esc(solver) + ' !</h2>' +
      '<p style="margin:0">' + esc(solver) + ', construis le reflet de la figure de ' + esc(custom.maker) + '.</p>' +
      '<div class="row"><button class="btn" id="pLink">Copier le lien</button><button class="btn primary" id="pGo">C\'est parti !</button></div>',
      function (box) {
        box.querySelector('#pGo').onclick = function () { closeModal(); startCustom(custom); };
        box.querySelector('#pLink').onclick = function () {
          copyText(link).then(function () { toast('Lien copié : ton camarade peut l\'ouvrir sur une autre tablette.'); });
        };
      });
  }
  function shareFigUrl(segs, dir, name) {
    var u = new URL(location.href);
    u.search = '';
    u.searchParams.set('duo', E.figToStr(segs, dir));
    if (name) u.searchParams.set('de', name);
    return u.toString();
  }
  function copyText(t) {
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(t).catch(function () { window.prompt('Copie ce lien :', t); });
    window.prompt('Copie ce lien :', t);
    return Promise.resolve();
  }
  function afterDuoWin() {
    if (S.duo) {
      S.duo.maker = 1 - S.duo.maker; S.duo.round++;
      startBuild();
    } else renderDuoSetup();
  }

  function levelChoice(n, title, sub, icon) {
    return '<button class="choice" data-level="' + n + '" aria-pressed="' + (S.level === n) + '">' + icon + '<span><b>' + title + '</b><span>' + sub + '</span></span></button>';
  }

  // ---------------------------------------------------------------
  // Séries et défis
  // ---------------------------------------------------------------
  function setUrl(code, idx) {
    try {
      var u = new URL(location.href);
      u.searchParams.delete('serie'); u.searchParams.delete('code'); u.searchParams.delete('defi');
      if (code) { u.searchParams.set('code', code); if (idx) u.searchParams.set('defi', String(idx + 1)); }
      history.replaceState(null, '', u.pathname + u.search);
    } catch (e) { /* adresse non modifiable (aperçu local) */ }
  }
  function shareUrl(code) {
    var u = new URL(location.href);
    u.search = '';
    u.searchParams.set('code', code || S.series.code);
    return u.toString();
  }
  function startSeries(code, startIdx) {
    var info = E.parseCode(code);
    if (info && info.game === 'axeo') { G = null; if (window.SymTrap) window.SymTrap.stop(); window.SymAxeo.start(code, startIdx || 0); return; }
    if (info && info.game === 'trap') { G = null; if (window.SymAxeo) window.SymAxeo.stop(); window.SymTrap.start(code, startIdx || 0); return; }
    var ser = E.makeSeries(code);
    if (!ser) { toast("Ce code n'existe pas."); renderHome(); return; }
    S.series = ser; S.level = ser.level; S.seriesN = ser.series;
    S.results = [];
    startChallenge(Math.max(0, Math.min(E.SERIES_LENGTH - 1, startIdx || 0)));
  }
  function startChallenge(i) {
    S.idx = i;
    ch = S.series.challenges[i];
    setUrl(S.series.code, i);
    G = {
      segs: [], cells: new Map(), active: null, tool: ch.kind === 'segments' ? 'segment' : 'paint', color: ch.colors ? ch.colors[0] : 0,
      history: [], future: [], attempts: 0, helps: 0, helpTarget: null, helpLevel: 0, marks: null, solved: false,
      ghost: false, understand: null, drag: null, pointer: null, snap: null, painted: null, folding: false
    };
    renderGame();
  }

  // ---------------------------------------------------------------
  // Écran de jeu
  // ---------------------------------------------------------------
  function renderGame() {
    var sInfo = ch.series ? E.SERIES[ch.level][ch.series - 1] : null;
    var duo = !!S.series.custom;
    var n = E.SERIES_LENGTH;
    var dots = '';
    for (var i = 0; i < n; i++) dots += '<span class="dot ' + (i < S.idx ? 'done' : i === S.idx ? 'now' : '') + '"></span>';
    var isSeg = ch.kind === 'segments';
    var tools = ch.builder
      ? toolBtn('segment', 'Segment', ICONS.segment) + toolBtn('move', 'Déplacer', ICONS.move) + toolBtn('erase', 'Effacer', ICONS.erase)
      : isSeg
      ? toolBtn('segment', 'Segment', ICONS.segment) + toolBtn('move', 'Déplacer', ICONS.move) + toolBtn('erase', 'Effacer', ICONS.erase) + toolBtn('understand', 'Comprendre', ICONS.understand, 'understand')
      : toolBtn('paint', 'Colorier', ICONS.paint) + toolBtn('erase', 'Effacer', ICONS.erase) + toolBtn('understand', 'Comprendre', ICONS.understand, 'understand');
    var palette = !isSeg && ch.colors.length ? '<div class="palette" role="group" aria-label="Couleurs">' + ch.colors.map(function (c) {
      return '<button class="swatch" data-col="' + c + '" style="background:' + E.COLORS[c].hex + '" aria-label="' + E.COLORS[c].name + '" aria-pressed="' + (G.color === c) + '"></button>';
    }).join('') + '</div>' : '';
    app.innerHTML =
      '<div class="game">' +
      '<header class="topbar"><span class="logo">' + logoSvg() + '<span>SYMÉTRIX</span></span>' +
      (duo ? '<span class="crumb">Mode Duo</span>' + (S.duo ? '<span class="crumb series">Manche ' + S.duo.round + '</span>' : '') +
        '<span class="crumb">' + (ch.builder ? esc(duoName(S.duo.maker)) + ' crée' : 'Défi de ' + esc(ch.maker || 'ton camarade')) + '</span><span class="spacer"></span>'
      : '<span class="crumb">Niveau ' + ch.level + ' · Série ' + ch.series + '</span>' +
      '<span class="crumb series">' + esc(sInfo.name) + '</span>' +
      '<span class="crumb">Défi ' + (S.idx + 1) + ' / ' + n + '</span><span class="dots" aria-hidden="true">' + dots + '</span>' +
      '<span class="spacer"></span><button class="code-chip" id="gCode" title="Code de la série">Code : ' + esc(S.series.code) + '</button>') +
      '<button class="btn icon-btn" id="gSet" aria-label="Paramètres">' + ICONS.gear + '</button>' +
      nightBtn() + '<button class="btn" id="gBack">Retour</button></header>' +
      '<div class="game-body"><main class="board">' +
      '<div class="board-head"><p class="consigne">' + (ch.builder ? esc(duoName(S.duo.maker)) + ', dessine une figure d\'un seul côté de l\'axe.' : isSeg ? (ch.crossing ? (ch.axis.dir === 'h' ? 'La figure passe sur l\'axe : le haut se reflète en bas, et le bas en haut.' : 'La figure passe sur l\'axe : la gauche se reflète à droite, et la droite à gauche.') : 'Construis le symétrique de la figure bleue.') : "Complète les cases de l'autre côté de l'axe.") + '</p>' +
      (ch.builder ? '<div class="legend" aria-hidden="true"><span><i style="background:var(--blue)"></i>Ta figure</span><span><i style="border-top:3px dashed var(--axis);height:0"></i>Axe</span></div>' : isSeg ? '<div class="legend" aria-hidden="true"><span><i style="background:var(--blue)"></i>Modèle</span><span><i style="background:var(--violet-2)"></i>Ta figure</span><span><i style="border-top:3px dashed var(--axis);height:0"></i>Axe</span></div>' : '') + '</div>' +
      '<div class="board-svg"><svg id="sv" role="img" aria-label="Quadrillage de construction"></svg></div></main>' +
      '<aside class="panel"><section class="card tools"><span class="label">Outils</span><div class="tool-grid">' + tools + '</div>' + palette +
      '<div class="undo-row"><button class="btn" id="bUndo">↶ Annuler</button><button class="btn" id="bRedo">Rétablir ↷</button></div>' +
      '<div class="disp-row" role="group" aria-label="Affichage"><button class="disp" data-disp="grid" aria-pressed="false">Quadrillage</button><button class="disp" data-disp="dots" aria-pressed="false">Points</button></div>' +
      '<p class="tool-hint" id="hint"></p></section>' +
      '<div class="feedback-wrap"><section class="feedback info" id="fb" aria-live="polite" hidden></section></div>' +
      '<div class="actions"><button class="btn primary big" id="bCheck">Vérifier</button>' +
      (ch.builder ? '' : '<div class="row"><button class="btn soft" id="bFold">Revoir le pliage</button><button class="btn soft" id="bHelp">Besoin d\'aide ?</button></div>') + '</div>' +
      '</aside></div></div>';
    sv = $('#sv');
    $('#gBack').onclick = confirmQuit;
    $('#gSet').onclick = function () { openSettings(); };
    if ($('#gCode')) $('#gCode').onclick = function () { openSettings(); };
    app.querySelectorAll('.tool').forEach(function (b) { b.onclick = function () { setTool(b.dataset.tool); }; });
    app.querySelectorAll('.swatch').forEach(function (b) { b.onclick = function () { G.color = Number(b.dataset.col); setTool('paint'); refreshPanel(); }; });
    $('#bUndo').onclick = undo; $('#bRedo').onclick = redo;
    $('#bCheck').onclick = function () {
      if (ch.builder) { figureReady(); return; }
      if (G.solved) { if (S.series.custom) afterDuoWin(); else nextChallenge(); } else verify();
    };
    if ($('#bFold')) $('#bFold').onclick = toggleFold;
    if ($('#bHelp')) $('#bHelp').onclick = help;
    app.querySelectorAll('.disp').forEach(function (b) {
      b.onclick = function () {
        if (G.folding) return;
        prefs.display = b.dataset.disp; save('symetrix.prefs', prefs);
        G.ghost = false; drawStatic(); drawDynamic(); refreshPanel();
      };
    });
    bindNight();
    bindPointer();
    // sur un téléphone tenu en portrait, le quadrillage est petit : on conseille de le tourner (une fois)
    if (!tipShown && window.matchMedia && window.matchMedia('(max-width: 600px) and (orientation: portrait)').matches) {
      tipShown = true;
      setTimeout(function () { toast('Astuce : tourne ton téléphone pour agrandir le quadrillage.'); }, 600);
    }
    drawStatic();
    drawDynamic();
    refreshPanel();
  }
  function toolBtn(id, label, icon, extra) {
    return '<button class="tool ' + (extra || '') + '" data-tool="' + id + '" aria-pressed="false">' + icon + label + '</button>';
  }
  var HINTS = {
    segment: 'Touche un point, puis un autre : le segment apparaît. Touche à nouveau le dernier point pour arrêter.',
    move: 'Fais glisser un de tes points pour le déplacer.',
    erase: 'Touche un de tes segments pour l\'effacer.',
    eraseCells: 'Touche ou glisse sur tes cases pour les vider.',
    paint: 'Touche une case, ou glisse ton doigt sur plusieurs cases. Retouche une case pour la vider.',
    understand: 'Touche un sommet de la figure bleue pour voir où est son reflet. Retouche Comprendre pour revenir au dessin.',
    understandCells: 'Touche une case de la figure modèle pour voir où est son reflet. Retouche Comprendre pour revenir au coloriage.'
  };
  // Comprendre est une bascule : le retoucher ramène à l'outil de dessin.
  // Quitter Comprendre efface l'aide affichée (on travaille de mémoire).
  function setTool(t) {
    var draw = ch.kind === 'segments' ? 'segment' : 'paint';
    if (t === 'understand' && G.tool === 'understand') t = draw;
    var leaving = G.tool === 'understand' && t !== 'understand';
    G.tool = t; G.active = null; G.snap = null;
    if (t !== 'understand') G.understand = null;
    if (leaving && G.fbUnderstand) { G.fbUnderstand = false; setFeedback(null); }
    refreshPanel(); drawDynamic();
  }
  function refreshPanel() {
    if (!G) return;
    app.querySelectorAll('.tool').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.tool === G.tool)); });
    app.querySelectorAll('.swatch').forEach(function (b) { b.setAttribute('aria-pressed', String(Number(b.dataset.col) === G.color)); });
    app.querySelectorAll('.disp').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.disp === (prefs.display || 'grid'))); });
    var isSeg = ch.kind === 'segments';
    var hk = G.tool;
    if (!isSeg && hk === 'erase') hk = 'eraseCells';
    if (!isSeg && hk === 'understand') hk = 'understandCells';
    $('#hint').textContent = HINTS[hk] || '';
    $('#bUndo').disabled = !G.history.length || G.solved;
    $('#bRedo').disabled = !G.future.length || G.solved;
    var bc = $('#bCheck');
    bc.textContent = ch.builder ? 'Ma figure est prête' : G.solved ? (S.series.custom ? (S.duo ? 'Changer de rôle' : 'Créer ma figure') : S.idx === E.SERIES_LENGTH - 1 ? 'Voir le bilan' : 'Défi suivant') : 'Vérifier';
    var fold = $('#bFold');
    if (!fold) return;
    var canFold = G.solved || G.attempts >= 2 || G.helpLevel >= 5;
    fold.setAttribute('aria-disabled', String(!canFold));
    fold.textContent = G.ghost ? 'Masquer le pliage' : 'Revoir le pliage';
  }

  // ---------------------------------------------------------------
  // Dessin SVG
  // ---------------------------------------------------------------
  var PAD = 0.9;
  function drawStatic() {
    sv.innerHTML = '';
    sv.setAttribute('viewBox', [-PAD, -PAD, ch.W + 2 * PAD, ch.H + 2 * PAD].join(' '));
    sv.setAttribute('preserveAspectRatio', 'xMidYMid meet');
    ['grid', 'axis', 'model', 'ghost', 'student', 'marks', 'help', 'understand', 'preview', 'labels'].forEach(function (n) { L[n] = svg('g', { 'data-layer': n }, sv); });
    // quadrillage
    svg('rect', { x: 0, y: 0, width: ch.W, height: ch.H, fill: P.board }, L.grid);
    if (prefs.display === 'dots') {
      // points seuls : plus difficile, il faut compter sans les lignes
      for (var dx = 0; dx <= ch.W; dx++) for (var dy = 0; dy <= ch.H; dy++) svg('circle', { cx: dx, cy: dy, r: 0.055, fill: P.dot }, L.grid);
    } else {
      for (var x = 1; x < ch.W; x++) svg('line', { x1: x, y1: 0, x2: x, y2: ch.H, stroke: P.grid, 'stroke-width': 0.025 }, L.grid);
      for (var y = 1; y < ch.H; y++) svg('line', { x1: 0, y1: y, x2: ch.W, y2: y, stroke: P.grid, 'stroke-width': 0.025 }, L.grid);
      svg('rect', { x: 0, y: 0, width: ch.W, height: ch.H, fill: 'none', stroke: P.border, 'stroke-width': 0.03 }, L.grid);
    }
    // axe
    var ax = ch.axis, k = ax.k, ext = PAD * 0.75;
    var a1 = ax.dir === 'v' ? [k, -ext] : [-ext, k], a2 = ax.dir === 'v' ? [k, ch.H + ext] : [ch.W + ext, k];
    L.axisGlow = svg('line', { x1: a1[0], y1: a1[1], x2: a2[0], y2: a2[1], class: 'axis-glow' }, L.axis);
    svg('line', { x1: a1[0], y1: a1[1], x2: a2[0], y2: a2[1], class: 'axis-line' }, L.axis);
    var lab = svg('text', ax.dir === 'v' ? { x: k + 0.14, y: -0.5, class: 'axis-label' } : { x: -0.85, y: k - 0.14, class: 'axis-label' }, L.axis);
    lab.textContent = 'Axe';
    // modèle
    if (ch.kind === 'segments') {
      ch.modelLines.forEach(function (l) {
        if (l.c) svg('polygon', { points: l.p.map(function (p) { return p.join(','); }).join(' '), fill: P.model, 'fill-opacity': 0.08, stroke: 'none' }, L.model);
      });
      ch.model.forEach(function (s) { segLine(s, { stroke: P.model, 'stroke-width': 0.085 }, L.model); });
      ch.labels.forEach(function (lb) { svg('circle', { cx: lb.p[0], cy: lb.p[1], r: 0.12, fill: P.model }, L.model); });
    } else {
      ch.modelCells.forEach(function (c) { cellRect(c.x, c.y, E.COLORS[c.col].hex, L.model, false); });
    }
  }
  function segLine(s, attrs, parent) {
    var a = Object.assign({ x1: s[0][0], y1: s[0][1], x2: s[1][0], y2: s[1][1], 'stroke-linecap': 'round' }, attrs);
    return svg('line', a, parent);
  }
  function cellRect(x, y, fill, parent, student) {
    var inset = student ? 0.07 : 0.04;
    return svg('rect', { x: x + inset, y: y + inset, width: 1 - 2 * inset, height: 1 - 2 * inset, rx: student ? 0.12 : 0.05, fill: fill }, parent);
  }
  function centroid() {
    var pts = ch.kind === 'segments' ? ch.labels.map(function (l) { return l.p; }) : ch.modelCells.map(function (c) { return [c.x + 0.5, c.y + 0.5]; });
    var sx = 0, sy = 0; pts.forEach(function (p) { sx += p[0]; sy += p[1]; });
    return [sx / pts.length, sy / pts.length];
  }
  function labelOffset(p, c) {
    var dx = p[0] - c[0], dy = p[1] - c[1], d = Math.hypot(dx, dy) || 1;
    return [p[0] + dx / d * 0.42 - 0.13, p[1] + dy / d * 0.42 + 0.15];
  }
  function drawLabels() {
    L.labels.innerHTML = '';
    if (ch.kind !== 'segments' || !prefs.labels) return;
    var c = centroid();
    var focus = (!G.solved && G.helpTarget && G.helpTarget.name && G.helpLevel >= 3 && G.helpLevel < 5) ? G.helpTarget.name : null;
    // pendant les aides 3 et 4, le nom se place à côté de la ligne de comptage, pas dessus
    function focusOffset(p) { return ch.axis.dir === 'v' ? [p[0] - 0.13, p[1] - 0.48] : [p[0] - 0.75, p[1] + 0.15]; }
    ch.labels.forEach(function (lb) {
      if (focus && lb.name !== focus) return;
      var o = focus ? focusOffset(lb.p) : labelOffset(lb.p, c);
      var t = svg('text', { x: o[0], y: o[1], class: 'vlabel m' }, L.labels); t.textContent = lb.name;
    });
    // noms des reflets : seulement quand on les montre (aide, correction, réussite, Comprendre)
    var shown = new Set();
    if (G.solved || G.ghost) ch.labels.forEach(function (lb) { shown.add(lb.name); });
    if (G.helpTarget && G.helpLevel >= 4 && G.helpTarget.name) shown.add(G.helpTarget.name);
    if (G.understand && G.understand.name) shown.add(G.understand.name);
    var cr = E.reflectPoint(c, ch.axis);
    ch.labels.forEach(function (lb) {
      if (!shown.has(lb.name)) return;
      var q = E.reflectPoint(lb.p, ch.axis);
      if (E.onAxis(lb.p, ch.axis)) return;
      var o = (focus && lb.name === focus) ? focusOffset(q) : labelOffset(q, cr);
      var t = svg('text', { x: o[0], y: o[1], class: 'vlabel s' }, L.labels); t.textContent = lb.name + "'";
    });
  }

  function studentPoints() {
    var m = new Map();
    G.segs.forEach(function (s) { m.set(K(s[0]), s[0]); m.set(K(s[1]), s[1]); });
    return Array.from(m.values());
  }
  function drawDynamic() {
    drawStudent(); drawMarks(); drawHelp(); drawUnderstand(); drawPreview(); drawLabels();
  }
  function drawStudent() {
    L.student.innerHTML = '';
    if (ch.kind === 'segments') {
      var segs = G.segs;
      if (G.drag && G.drag.to) segs = moveSegs(G.segs, G.drag.from, G.drag.to);
      var col = G.solved ? P.ok : ch.builder ? P.model : P.student;
      segs.forEach(function (s) { segLine(s, { stroke: col, 'stroke-width': 0.09 }, L.student); });
      var pts = new Map(); segs.forEach(function (s) { pts.set(K(s[0]), s[0]); pts.set(K(s[1]), s[1]); });
      pts.forEach(function (p) { svg('circle', { cx: p[0], cy: p[1], r: 0.14, fill: col, stroke: P.halo, 'stroke-width': 0.04 }, L.student); });
      if (G.active) {
        svg('circle', { cx: G.active[0], cy: G.active[1], r: 0.15, fill: col }, L.student);
        svg('circle', { cx: G.active[0], cy: G.active[1], r: 0.32, class: 'active-ring' }, L.student);
      }
    } else {
      G.cells.forEach(function (col, k) {
        var p = E.unkey(k);
        var r = cellRect(p[0], p[1], E.COLORS[col].hex, L.student, true);
        if (G.solved) r.setAttribute('stroke', P.ok), r.setAttribute('stroke-width', 0.06);
      });
    }
  }
  function drawPreview() {
    L.preview.innerHTML = '';
    if (!G.snap || G.solved) return;
    var p = G.snap;
    if (ch.kind === 'segments') {
      if (G.tool === 'segment' && G.active && K(G.active) !== K(p)) {
        segLine([G.active, p], { stroke: P.student, 'stroke-width': 0.06, 'stroke-dasharray': '0.15 0.12', 'stroke-opacity': 0.8 }, L.preview);
      }
      if (G.tool === 'segment' || (G.tool === 'move' && G.drag)) {
        svg('circle', { cx: p[0], cy: p[1], r: 0.24, fill: P.student, 'fill-opacity': 0.16, stroke: P.student, 'stroke-width': 0.05 }, L.preview);
      }
    }
  }
  function drawMarks() {
    L.marks.innerHTML = '';
    var m = G.marks;
    if (!m) return;
    if (ch.kind === 'segments') {
      var present = new Set(studentPoints().map(K));
      m.correct.forEach(function (p) { if (present.has(K(p))) svg('circle', { cx: p[0], cy: p[1], r: 0.3, fill: 'none', stroke: P.ok, 'stroke-width': 0.05 }, L.marks); });
      m.wrong.forEach(function (w) {
        if (!present.has(K(w.p))) return;
        svg('circle', { cx: w.p[0], cy: w.p[1], r: 0.42, fill: 'none', stroke: P.warn, 'stroke-width': 0.07, 'stroke-dasharray': '0.13 0.09' }, L.marks);
        var t = svg('text', { x: w.p[0] + 0.36, y: w.p[1] - 0.34, class: 'vlabel', fill: P.warnInk, 'font-size': 0.4 }, L.marks); t.textContent = '?';
      });
    } else {
      m.extra.concat(m.wrongColor).forEach(function (p) {
        var k = K(p);
        if (!G.cells.has(k) || (m.colors && G.cells.get(k) !== m.colors[k])) return;
        svg('rect', { x: p[0] + 0.02, y: p[1] + 0.02, width: 0.96, height: 0.96, rx: 0.1, fill: 'none', stroke: P.warn, 'stroke-width': 0.08, 'stroke-dasharray': '0.14 0.1' }, L.marks);
        if (m.extra.some(function (q) { return K(q) === k; })) {
          var t = svg('text', { x: p[0] + 0.5, y: p[1] + 0.66, 'text-anchor': 'middle', class: 'vlabel', fill: P.warnInk, 'font-size': 0.5 }, L.marks); t.textContent = '×';
        }
      });
    }
  }

  // ---------------------------------------------------------------
  // Interaction : doigt, stylet ou souris
  // ---------------------------------------------------------------
  function toUser(ev) {
    var pt = sv.createSVGPoint(); pt.x = ev.clientX; pt.y = ev.clientY;
    var p = pt.matrixTransform(sv.getScreenCTM().inverse());
    return [p.x, p.y];
  }
  function snapPoint(u) { return [Math.max(0, Math.min(ch.W, Math.round(u[0]))), Math.max(0, Math.min(ch.H, Math.round(u[1])))]; }
  function inGrid(u, margin) { return u[0] >= -margin && u[1] >= -margin && u[0] <= ch.W + margin && u[1] <= ch.H + margin; }
  function cellAt(u) { var x = Math.floor(u[0]), y = Math.floor(u[1]); return (x >= 0 && y >= 0 && x < ch.W && y < ch.H) ? [x, y] : null; }

  function bindPointer() {
    // Safari sur iPad ne respecte pas toujours « touch-action: none » : on bloque nous-mêmes
    // le défilement, le zoom par pincement et le zoom par double toucher sur le quadrillage.
    ['touchstart', 'touchmove', 'touchend'].forEach(function (t) {
      sv.addEventListener(t, function (e) { if (e.cancelable) e.preventDefault(); }, { passive: false });
    });
    sv.addEventListener('gesturestart', function (e) { e.preventDefault(); });
    sv.addEventListener('pointerdown', onDown);
    sv.addEventListener('pointermove', onMove);
    sv.addEventListener('pointerup', onUp);
    sv.addEventListener('pointercancel', function (ev) { if (G && ev.pointerId === G.pointer) { G.pointer = null; G.drag = null; G.snap = null; G.painted = null; drawDynamic(); } });
    sv.addEventListener('pointerleave', function () { if (G && G.pointer === null && ev_mouse_hover) { G.snap = null; drawPreview(); } });
  }
  var ev_mouse_hover = false;
  function onDown(ev) {
    if (!G || G.folding || G.pointer !== null) return;
    ev.preventDefault();
    G.pointer = ev.pointerId;
    try { sv.setPointerCapture(ev.pointerId); } catch (e) { /* ignore */ }
    var u = toUser(ev);
    if (G.solved && G.tool !== 'understand') { G.pointer = null; return; }
    if (ch.kind === 'segments') {
      if (G.tool === 'segment') { G.snap = inGrid(u, 0.5) ? snapPoint(u) : null; drawPreview(); }
      else if (G.tool === 'move') {
        var near = nearestStudentPoint(u, 0.7);
        if (near) { G.drag = { from: near, to: near }; G.snap = near; drawDynamic(); }
      }
    } else if (G.tool === 'paint' || G.tool === 'erase') {
      var c = cellAt(u);
      if (!c) return;
      var k = K(c);
      if (isModelCell(k)) { toast('Cette case fait partie du modèle.'); return; }
      pushHistory();
      G.painted = new Set();
      G.paintMode = G.tool === 'erase' ? 'erase' : (G.cells.get(k) === G.color ? 'erase' : 'paint');
      paintCell(c);
    }
  }
  function onMove(ev) {
    if (!G) return;
    ev_mouse_hover = ev.pointerType === 'mouse';
    var u = toUser(ev);
    if (G.pointer === null) {
      // survol à la souris : on montre où le point s'accrocherait
      if (ev.pointerType === 'mouse' && ch.kind === 'segments' && G.tool === 'segment' && !G.solved) {
        var sp = inGrid(u, 0.5) ? snapPoint(u) : null;
        if (!sp !== !G.snap || (sp && K(sp) !== K(G.snap))) { G.snap = sp; drawPreview(); }
      }
      return;
    }
    if (ev.pointerId !== G.pointer) return;
    ev.preventDefault();
    if (ch.kind === 'segments') {
      if (G.tool === 'segment') { G.snap = inGrid(u, 0.5) ? snapPoint(u) : null; drawPreview(); }
      else if (G.tool === 'move' && G.drag) { var p = snapPoint(u); if (K(p) !== K(G.drag.to)) { G.drag.to = p; G.snap = p; drawStudent(); drawPreview(); } }
    } else if (G.painted) {
      var c = cellAt(u);
      if (c && !isModelCell(K(c))) paintCell(c);
    }
  }
  function onUp(ev) {
    if (!G || ev.pointerId !== G.pointer) return;
    G.pointer = null;
    var u = toUser(ev);
    if (ch.kind === 'segments') {
      if (G.tool === 'segment') tapSegmentTool(u);
      else if (G.tool === 'move') finishDrag();
      else if (G.tool === 'erase') eraseAt(u);
      else if (G.tool === 'understand') understandAt(u);
    } else {
      if (G.painted) { if (!G.painted.size) G.history.pop(); G.painted = null; afterEdit(); }
      else if (G.tool === 'understand') understandAt(u);
    }
    if (ev.pointerType !== 'mouse') G.snap = null;
    drawDynamic(); refreshPanel();
  }
  function tapSegmentTool(u) {
    if (!inGrid(u, 0.5)) { G.active = null; return; }
    var p = snapPoint(u);
    if (!G.active) { G.active = p; return; }
    if (K(G.active) === K(p)) { G.active = null; return; }
    var exists = G.segs.some(function (s) { return (K(s[0]) === K(G.active) && K(s[1]) === K(p)) || (K(s[1]) === K(G.active) && K(s[0]) === K(p)); });
    if (!exists) { pushHistory(); G.segs.push([G.active, p]); afterEdit(); }
    G.active = p;
  }
  function moveSegs(segs, from, to) {
    var kf = K(from);
    return segs.map(function (s) { return [K(s[0]) === kf ? to : s[0], K(s[1]) === kf ? to : s[1]]; })
      .filter(function (s) { return K(s[0]) !== K(s[1]); });
  }
  function finishDrag() {
    var d = G.drag; G.drag = null;
    if (!d || K(d.from) === K(d.to)) return;
    pushHistory();
    var moved = moveSegs(G.segs, d.from, d.to), seen = new Set();
    G.segs = moved.filter(function (s) { var e = E.primitiveEdges([s]); var k = Array.from(e).sort().join(';'); if (seen.has(k)) return false; seen.add(k); return true; });
    afterEdit();
  }
  function nearestStudentPoint(u, maxD) {
    var best = null, bd = maxD;
    studentPoints().forEach(function (p) { var d = Math.hypot(p[0] - u[0], p[1] - u[1]); if (d < bd) { bd = d; best = p; } });
    return best;
  }
  function distToSeg(u, s) {
    var a = s[0], b = s[1], dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
    var t = l2 ? Math.max(0, Math.min(1, ((u[0] - a[0]) * dx + (u[1] - a[1]) * dy) / l2)) : 0;
    return Math.hypot(u[0] - a[0] - t * dx, u[1] - a[1] - t * dy);
  }
  function eraseAt(u) {
    var best = -1, bd = 0.45;
    G.segs.forEach(function (s, i) { var d = distToSeg(u, s); if (d < bd) { bd = d; best = i; } });
    if (best < 0) return;
    pushHistory(); G.segs.splice(best, 1); afterEdit();
  }
  function isModelCell(k) { return ch.modelCells.some(function (c) { return K([c.x, c.y]) === k; }); }
  function paintCell(c) {
    var k = K(c);
    if (G.painted.has(k)) return;
    G.painted.add(k);
    if (G.paintMode === 'erase') G.cells.delete(k); else G.cells.set(k, G.color);
    drawStudent(); drawMarks();
  }

  // ---------------------------------------------------------------
  // Annuler / refaire
  // ---------------------------------------------------------------
  function snapshot() { return JSON.stringify({ s: G.segs, c: Array.from(G.cells.entries()) }); }
  function restore(snap) { var o = JSON.parse(snap); G.segs = o.s; G.cells = new Map(o.c); }
  function pushHistory() { G.history.push(snapshot()); if (G.history.length > 200) G.history.shift(); G.future = []; }
  function undo() { if (!G.history.length || G.solved) return; G.future.push(snapshot()); restore(G.history.pop()); G.active = null; afterEdit(); drawDynamic(); refreshPanel(); }
  function redo() { if (!G.future.length || G.solved) return; G.history.push(snapshot()); restore(G.future.pop()); G.active = null; afterEdit(); drawDynamic(); refreshPanel(); }
  function afterEdit() {
    // les repères d'une vérification précédente qui ne correspondent plus à rien disparaissent d'eux-mêmes (drawMarks)
    if (G.ghost) hideGhost();
  }
  document.addEventListener('keydown', function (ev) {
    if (!G || modal.hidden === false) return;
    if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'z') { ev.preventDefault(); if (ev.shiftKey) redo(); else undo(); }
    else if (ev.key === 'Escape') { G.active = null; drawDynamic(); }
  });

  // ---------------------------------------------------------------
  // Retours à l'élève
  // ---------------------------------------------------------------
  function setFeedback(kind, title, lines, sub) {
    var fb = $('#fb');
    if (!fb) return;
    if (!kind) { fb.hidden = true; return; }
    fb.hidden = false;
    fb.className = 'feedback ' + kind;
    fb.innerHTML = '<span class="t">' + esc(title) + '</span>' + (lines || []).map(function (l) { return '<p>' + esc(l) + '</p>'; }).join('') + (sub ? '<p class="s">' + esc(sub) + '</p>' : '');
  }
  var TYPE_MSG = {
    distance: "Vérifie la distance à l'axe : compte les carreaux.",
    alignement: "Vérifie l'alignement de ce point : il doit être juste en face de son modèle.",
    cote: "Ce point se trouve du mauvais côté de l'axe.",
    invariant: "Un point sur l'axe ne bouge pas.",
    extra: 'Ce point est en trop.'
  };

  function verify() {
    if (G.folding) return;
    G.active = null; G.understand = null;
    var res = ch.kind === 'segments' ? E.compareSegments(G.segs, ch.target, ch.model, ch.axis) : E.compareCells(G.cells, ch.targetCells);
    if (res.empty) { setFeedback('info', 'Ta figure est vide.', [ch.kind === 'segments' ? 'Commence par tracer les segments du reflet.' : 'Commence par colorier les cases du reflet.']); drawDynamic(); return; }
    G.attempts++;
    if (res.ok) {
      G.solved = true; G.marks = null; G.helpTarget = null;
      refreshPanel();
      playFold(true).then(function () {
        drawDynamic();
        var lines = [];
        if (G.attempts === 1 && !G.helps) lines.push('Du premier coup !');
        else if (G.attempts > 1) lines.push('Tu as compris ton erreur et corrigé ta construction.');
        S.results[S.idx] = { first: G.attempts === 1 && !G.helps, helps: G.helps > 0 };
        setFeedback('ok', 'Bravo, les deux figures se superposent !', lines, (ch.kind === 'segments' ? 'Tu peux observer les sommets avec l\'outil Comprendre.' : 'Tu peux observer les cases avec l\'outil Comprendre.'));
        refreshPanel();
      });
      return;
    }
    G.marks = res;
    if (ch.kind === 'cells') { res.colors = {}; G.cells.forEach(function (c, k) { res.colors[k] = c; }); }
    feedbackError(res);
    drawDynamic(); refreshPanel();
  }
  function feedbackError(res) {
    var second = G.attempts >= 2;
    var foldLine = second ? 'Tu peux aussi plier la feuille pour comparer.' : null;
    if (ch.kind === 'segments') {
      var nw = res.wrong.length, nm = res.missing.length, nc = res.correct.length;
      if (!nw && !nm) {
        var t = res.extraEdges ? 'Vérifie comment les points sont reliés.' : 'Il manque un segment.';
        setFeedback('warn', 'Presque !', ['Tous tes sommets sont bien placés.', t], foldLine);
        return;
      }
      if (!nw) {
        setFeedback('warn', 'Bien commencé !', [nc ? 'Tes sommets sont bien placés.' : '', 'Il manque encore ' + plural(nm, 'sommet', 'sommets') + '.'].filter(Boolean), foldLine);
        return;
      }
      var title = nw + nm <= 2 ? 'Presque !' : 'Pas encore.';
      var lines = [];
      if (nc) lines.push(plural(nc, 'sommet est bien placé', 'sommets sont bien placés') + '.');
      lines.push(nw > 1 ? 'Observe les points entourés.' : 'Observe le point entouré.');
      if (second) lines.push(TYPE_MSG[res.wrong[0].type]);
      if (nm > nw) lines.push('Il manque encore ' + plural(nm - nw, 'sommet', 'sommets') + '.');
      setFeedback('warn', title, lines, foldLine);
    } else {
      var ne = res.extra.length, nmi = res.missing.length, nwc = res.wrongColor.length;
      var tot = ne + nmi + nwc;
      var l = [];
      if (ne) l.push(plural(ne, 'case est en trop', 'cases sont en trop') + ' (entourée' + (ne > 1 ? 's' : '') + ').');
      if (nwc) l.push(plural(nwc, "case n'a pas", "cases n'ont pas") + ' la bonne couleur.');
      if (nmi) l.push('Il manque encore ' + plural(nmi, 'case', 'cases') + '.');
      if (second) l.push("Pour chaque case du modèle, compte les cases jusqu'à l'axe.");
      setFeedback('warn', tot <= 2 ? 'Presque !' : 'Pas encore.', l, foldLine);
    }
  }

  // ---------------------------------------------------------------
  // Pliage animé : la figure modèle se retourne autour de l'axe.
  // La composante perpendiculaire à l'axe est multipliée par cos(angle) : à 180°, c'est exactement la réflexion.
  // ---------------------------------------------------------------
  function buildFoldGroup(parent, success) {
    var g = svg('g', {}, parent);
    var shadow = svg('g', { opacity: 0 }, g);
    var body = svg('g', {}, g);
    var stroke = success ? P.ok : P.model;
    function addShape(container, isShadow) {
      if (ch.kind === 'segments') {
        ch.modelLines.forEach(function (l) {
          if (l.c) svg('polygon', { points: l.p.map(function (p) { return p.join(','); }).join(' '), fill: isShadow ? P.ink : stroke, 'fill-opacity': isShadow ? 0.25 : 0.12, stroke: 'none' }, container);
        });
        ch.model.forEach(function (s) { segLine(s, { stroke: isShadow ? P.ink : stroke, 'stroke-width': 0.1, 'stroke-opacity': isShadow ? 0.3 : 0.9, 'stroke-dasharray': success || isShadow ? 'none' : '0.2 0.12' }, container); });
      } else {
        ch.modelCells.forEach(function (c) {
          var r = svg('rect', { x: c.x + 0.04, y: c.y + 0.04, width: 0.92, height: 0.92, rx: 0.05, fill: isShadow ? P.ink : E.COLORS[c.col].hex, 'fill-opacity': isShadow ? 0.25 : 0.45, stroke: isShadow ? 'none' : stroke, 'stroke-width': 0.06, 'stroke-dasharray': success ? 'none' : '0.14 0.1' }, container);
          return r;
        });
      }
    }
    addShape(shadow, true); addShape(body, false);
    return { g: g, shadow: shadow, body: body };
  }
  function foldMatrix(theta) {
    var c = Math.cos(theta), k = ch.axis.k;
    return ch.axis.dir === 'v' ? [c, 0, 0, 1, k * (1 - c), 0] : [1, 0, 0, c, 0, k * (1 - c)];
  }
  function playFold(success) {
    return new Promise(function (resolve) {
      L.ghost.innerHTML = '';
      var fg = buildFoldGroup(L.ghost, success);
      var dur = prefs.reduce ? 0 : SPEEDS[prefs.speed] || 1500;
      G.folding = true;
      L.axisGlow.classList.add('on');
      function setT(theta) {
        fg.g.setAttribute('transform', 'matrix(' + foldMatrix(theta).join(' ') + ')');
        var s = Math.sin(theta);
        // ombre portée : plus la feuille est soulevée, plus l'ombre s'écarte
        fg.shadow.setAttribute('opacity', (0.6 * s).toFixed(3));
        var off = 0.22 * s;
        fg.shadow.setAttribute('transform', 'translate(' + (ch.axis.dir === 'v' ? off : off * 0.4) + ',' + (ch.axis.dir === 'h' ? off : off * 0.4) + ')');
        fg.body.setAttribute('opacity', (0.75 + 0.25 * Math.abs(Math.cos(theta))).toFixed(3));
      }
      function end() {
        setT(Math.PI);
        fg.shadow.setAttribute('opacity', 0);
        G.folding = false;
        L.axisGlow.classList.remove('on');
        resolve();
      }
      if (!dur) { end(); return; }
      var t0 = null;
      function frame(ts) {
        if (!G || !G.folding) return;
        if (t0 === null) t0 = ts;
        var t = Math.min(1, (ts - t0) / dur);
        var e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
        setT(e * Math.PI);
        if (t < 1) requestAnimationFrame(frame); else end();
      }
      setT(0.0001);
      requestAnimationFrame(frame);
    });
  }
  function toggleFold() {
    if (G.folding) return;
    if (G.ghost) { hideGhost(); refreshPanel(); drawDynamic(); return; }
    if (!(G.solved || G.attempts >= 2 || G.helpLevel >= 5)) {
      setFeedback('info', 'Pas tout de suite !', ['Vérifie ta figure au moins deux fois. Ensuite, tu pourras plier la feuille pour comparer.']);
      return;
    }
    G.ghost = true; refreshPanel();
    playFold(G.solved).then(function () { drawDynamic(); });
  }
  function hideGhost() { G.ghost = false; L.ghost.innerHTML = ''; }

  // ---------------------------------------------------------------
  // Aides progressives
  // ---------------------------------------------------------------
  // Le sommet (ou la case) aidé n'est jamais sur l'axe : on choisit en priorité un point à au moins 3 carreaux.
  function pickFar(cands) {
    if (!cands.length) return null;
    var far = cands.filter(function (c) { return c.d >= 3; });
    if (far.length) return far[0].t;
    cands.sort(function (a, b) { return b.d - a.d; });
    return cands[0].t;
  }
  function helpTargetFor() {
    var ax = ch.axis, cands = [];
    if (ch.kind === 'segments') {
      var have = E.edgePoints(E.primitiveEdges(G.segs));
      ch.labels.forEach(function (lb) {
        if (E.onAxis(lb.p, ax)) return;
        var q = E.reflectPoint(lb.p, ax);
        if (!have.has(K(q))) cands.push({ t: { p: lb.p, name: lb.name }, d: Math.abs(E.signedDist(lb.p, ax)) });
      });
      return pickFar(cands);
    }
    ch.modelCells.forEach(function (c) {
      var m = E.reflectCell([c.x, c.y], ax);
      if (G.cells.get(K(m)) !== c.col) cands.push({ t: { cell: [c.x, c.y], col: c.col }, d: cellRank([c.x, c.y]) });
    });
    return pickFar(cands);
  }
  function help() {
    if (G.folding) return;
    if (G.solved) { setFeedback('ok', 'Défi réussi !', ['Utilise l\'outil Comprendre pour observer un sommet et son reflet.']); return; }
    var t = helpTargetFor();
    if (!t) {
      setFeedback('help', 'Tous les points sont là.', [ch.kind === 'segments' ? 'Vérifie comment ils sont reliés : compare avec les segments de la figure bleue.' : 'Vérifie s\'il y a des cases en trop, puis appuie sur Vérifier.']);
      return;
    }
    var same = G.helpTarget && ((t.name && t.name === G.helpTarget.name) || (t.cell && G.helpTarget.cell && K(t.cell) === K(G.helpTarget.cell)));
    if (!same) { G.helpTarget = t; G.helpLevel = 0; }
    G.helpLevel = Math.min(5, G.helpLevel + 1);
    G.helps++;
    G.understand = null;
    var name = t.name ? 'le sommet ' + t.name : 'la case entourée';
    var Name = t.name ? 'Le sommet ' + t.name : 'La case entourée';
    var p = helpPoint(t), d = Math.abs(E.signedDist(p, ch.axis));
    var count = t.cell ? cellRank(t.cell) : d;
    var msgs = {
      1: ['Observe ' + name + '.', 'Où se trouve son reflet ?'],
      2: ['Le reflet se trouve sur cette ligne, de l\'autre côté de l\'axe.'],
      3: t.name && d === 0 ? [t.name + " est sur l'axe : il ne bouge pas. Son reflet, c'est lui-même !"]
        : t.cell ? ['Cette case est la ' + ordinal(count) + " case en partant de l'axe.", "Son reflet aussi, de l'autre côté."]
        : [Name + ' est à ' + plural(d, 'carreau', 'carreaux') + " de l'axe.", 'Son reflet aussi, de l\'autre côté.'],
      4: [t.name ? 'On compte autant de carreaux de l\'autre côté de l\'axe : voici ' + t.name + "'." : 'On compte autant de cases de l\'autre côté de l\'axe : voici le reflet.', t.name ? 'À toi pour les autres sommets !' : 'À toi pour les autres cases !'],
      5: ['Voici la correction. Compare-la avec ta figure, puis corrige ce qui ne va pas.']
    };
    setFeedback('help', 'Aide ' + G.helpLevel + ' sur 5', msgs[G.helpLevel], G.helpLevel < 5 ? 'Appuie encore pour plus d\'aide.' : null);
    if (G.helpLevel === 5) { G.ghost = true; playFold(false).then(function () { drawDynamic(); }); }
    drawDynamic(); refreshPanel();
  }
  function helpPoint(t) { return t.cell ? [t.cell[0] + 0.5, t.cell[1] + 0.5] : t.p; }
  function cellRank(cell) { var ax = ch.axis, u = ax.dir === 'v' ? cell[0] : cell[1]; return u >= ax.k ? u - ax.k + 1 : ax.k - u; }
  function drawHelp() {
    L.help.innerHTML = '';
    var t = G.helpTarget;
    if (!t || G.solved || !G.helpLevel) return;
    var ax = ch.axis, p = helpPoint(t);
    var lvl = G.helpLevel;
    var amber = P.amber;
    if (t.cell) svg('rect', { x: t.cell[0] - 0.06, y: t.cell[1] - 0.06, width: 1.12, height: 1.12, rx: 0.12, fill: 'none', stroke: amber, 'stroke-width': 0.08, class: 'pulse' }, L.help);
    else svg('circle', { cx: p[0], cy: p[1], r: 0.36, fill: 'none', stroke: amber, 'stroke-width': 0.08, class: 'pulse' }, L.help);
    if (lvl >= 2) {
      var a, b;
      if (ax.dir === 'v') { a = [0, p[1]]; b = [ch.W, p[1]]; } else { a = [p[0], 0]; b = [p[0], ch.H]; }
      if (t.cell) {
        // bande de cases (ligne ou colonne)
        var band = ax.dir === 'v' ? { x: 0, y: t.cell[1], width: ch.W, height: 1 } : { x: t.cell[0], y: 0, width: 1, height: ch.H };
        svg('rect', Object.assign({ fill: amber, 'fill-opacity': 0.09 }, band), L.help);
      } else {
        segLine([a, b], { stroke: amber, 'stroke-width': 0.05, 'stroke-dasharray': '0.18 0.12' }, L.help);
      }
    }
    if (lvl >= 3) {
      // numéros des carreaux comptés depuis l'axe : côté modèle (aide 3), puis aussi de l'autre côté (aide 4)
      var dd = t.cell ? cellRank(t.cell) : Math.abs(E.signedDist(p, ax));
      var sgn = Math.sign(t.cell ? (cellRankSide(t.cell)) : E.signedDist(p, ax)) || 1;
      var sides = lvl >= 4 ? [sgn, -sgn] : [sgn];
      sides.forEach(function (sd) {
        for (var i = 1; i <= dd; i++) {
          var uMid = ax.k + sd * (i - 0.5);
          var pos = ax.dir === 'v' ? [uMid, p[1]] : [p[0], uMid];
          badge(pos, String(i), L.help, sd !== sgn);
        }
      });
    }
    if (lvl >= 4) {
      if (t.cell) {
        var m = E.reflectCell(t.cell, ax);
        svg('rect', { x: m[0] + 0.05, y: m[1] + 0.05, width: 0.9, height: 0.9, rx: 0.1, fill: E.COLORS[t.col].hex, 'fill-opacity': 0.35, stroke: amber, 'stroke-width': 0.06, 'stroke-dasharray': '0.12 0.08' }, L.help);
      } else {
        var q = E.reflectPoint(p, ax), H = ax.dir === 'v' ? [ax.k, p[1]] : [p[0], ax.k];
        var s2 = 0.28, sq = Math.sign(ax.dir === 'v' ? q[0] - ax.k : q[1] - ax.k) || 1;
        var path = ax.dir === 'v' ? 'M' + (ax.k + sq * s2) + ' ' + H[1] + ' V' + (H[1] - s2) + ' H' + ax.k : 'M' + H[0] + ' ' + (ax.k + sq * s2) + ' H' + (H[0] + s2) + ' V' + ax.k;
        svg('path', { d: path, fill: 'none', stroke: P.ink, 'stroke-width': 0.045 }, L.help);
        svg('circle', { cx: q[0], cy: q[1], r: 0.36, fill: 'none', stroke: P.student, 'stroke-width': 0.07, 'stroke-dasharray': '0.12 0.08' }, L.help);
        svg('circle', { cx: q[0], cy: q[1], r: 0.12, fill: P.student, 'fill-opacity': 0.6 }, L.help);
      }
    }
  }
  function cellRankSide(cell) { var ax = ch.axis, u = ax.dir === 'v' ? cell[0] : cell[1]; return u >= ax.k ? 1 : -1; }
  // pastille numérotée, lisible même posée sur un trait
  function badge(pos, txt, parent, mirrored) {
    svg('circle', { cx: pos[0], cy: pos[1], r: 0.24, fill: P.badge, stroke: mirrored ? P.student : P.amber, 'stroke-width': 0.04 }, parent);
    var t = svg('text', { x: pos[0], y: pos[1] + 0.12, 'text-anchor': 'middle', class: 'vlabel', fill: P.badgeInk, 'font-size': 0.32, style: 'stroke:none' }, parent);
    t.textContent = txt;
  }

  // ---------------------------------------------------------------
  // Outil Comprendre
  // ---------------------------------------------------------------
  function understandAt(u) {
    var ax = ch.axis;
    if (ch.kind === 'segments') {
      var best = null, bd = 0.7;
      ch.labels.forEach(function (lb) {
        var cands = [lb.p, E.reflectPoint(lb.p, ax)];
        cands.forEach(function (c) { var d = Math.hypot(c[0] - u[0], c[1] - u[1]); if (d < bd) { bd = d; best = lb; } });
      });
      if (!best) { G.understand = null; setFeedback('info', 'Comprendre', ['Touche un sommet de la figure bleue.']); return; }
      G.fbUnderstand = true;
      if (E.onAxis(best.p, ax)) {
        G.understand = { p: best.p, name: best.name };
        setFeedback('help', 'Le point ' + best.name + " est sur l'axe", ["Son reflet, c'est lui-même : un point sur l'axe ne bouge pas."]);
        return;
      }
      var d = Math.abs(E.signedDist(best.p, ax));
      G.understand = { p: best.p, name: best.name };
      setFeedback('help', 'Le point ' + best.name + ' et son reflet ' + best.name + "'",
        ["Ils sont à la même distance de l'axe : " + plural(d, 'carreau', 'carreaux') + ' de chaque côté.', 'Le segment ' + best.name + best.name + "' coupe l'axe à angle droit."],
        'Retouche Segment pour construire de mémoire.');
    } else {
      var c = cellAt(u);
      if (!c) return;
      var src = ch.modelCells.find(function (mc) { return K([mc.x, mc.y]) === K(c); });
      if (!src) {
        var back = E.reflectCell(c, ax);
        src = ch.modelCells.find(function (mc) { return K([mc.x, mc.y]) === K(back); });
      }
      if (!src) { G.understand = null; setFeedback('info', 'Comprendre', ['Touche une case de la figure modèle.']); return; }
      G.fbUnderstand = true;
      var rank = cellRank([src.x, src.y]);
      G.understand = { cell: [src.x, src.y] };
      setFeedback('help', 'Une case et son reflet', ['Chacune est la ' + ordinal(rank) + " case en partant de l'axe.", "Elles sont l'une en face de l'autre, de chaque côté de l'axe."], 'Retouche Colorier pour colorier de mémoire.');
    }
  }
  function drawUnderstand() {
    L.understand.innerHTML = '';
    var U = G.understand;
    if (!U) return;
    var p = U.cell ? [U.cell[0] + 0.5, U.cell[1] + 0.5] : U.p;
    if (!U.cell && E.onAxis(p, ch.axis)) {
      svg('circle', { cx: p[0], cy: p[1], r: 0.36, fill: 'none', stroke: P.amber, 'stroke-width': 0.08 }, L.understand);
      return;
    }
    drawUnderstandMarks(p, L.understand, U.cell);
  }
  // Segment PP', angle droit sur l'axe, distances égales marquées.
  function drawUnderstandMarks(p, parent, cell) {
    var ax = ch.axis, k = ax.k;
    var q = ax.dir === 'v' ? [2 * k - p[0], p[1]] : [p[0], 2 * k - p[1]];
    var H = ax.dir === 'v' ? [k, p[1]] : [p[0], k];
    var ink = P.ink, amber = P.amber;
    segLine([p, q], { stroke: ink, 'stroke-width': 0.045, 'stroke-dasharray': '0.1 0.1' }, parent);
    var s = 0.28, sq = Math.sign(ax.dir === 'v' ? q[0] - k : q[1] - k) || 1;
    var path = ax.dir === 'v'
      ? 'M' + (k + sq * s) + ' ' + H[1] + ' V' + (H[1] - s) + ' H' + k
      : 'M' + H[0] + ' ' + (k + sq * s) + ' H' + (H[0] + s) + ' V' + k;
    svg('path', { d: path, fill: 'none', stroke: ink, 'stroke-width': 0.045 }, parent);
    [[p, H], [H, q]].forEach(function (pair) {
      var mid = [(pair[0][0] + pair[1][0]) / 2, (pair[0][1] + pair[1][1]) / 2];
      [-0.07, 0.07].forEach(function (o) {
        var a = ax.dir === 'v' ? [mid[0] + o, mid[1] - 0.17] : [mid[0] - 0.17, mid[1] + o];
        var b = ax.dir === 'v' ? [mid[0] + o, mid[1] + 0.17] : [mid[0] + 0.17, mid[1] + o];
        segLine([a, b], { stroke: ink, 'stroke-width': 0.05 }, parent);
      });
      // la distance (en carreaux) est écrite dans une petite pastille, de chaque côté de l'axe
      var d = cell ? cellRank(cell) : Math.abs(E.signedDist(p, ax));
      var c = ax.dir === 'v' ? [mid[0], mid[1] - 0.5] : [mid[0] + 0.5, mid[1]];
      badge(c, String(d), parent, false);
    });
    svg('circle', { cx: p[0], cy: p[1], r: 0.32, fill: 'none', stroke: amber, 'stroke-width': 0.065 }, parent);
    svg('circle', { cx: q[0], cy: q[1], r: 0.32, fill: 'none', stroke: amber, 'stroke-width': 0.065, 'stroke-dasharray': cell ? 'none' : '0.1 0.07' }, parent);
    // case : on montre aussi la couleur attendue, en contour pointillé
    if (cell) {
      var src = ch.modelCells.find(function (mc) { return mc.x === cell[0] && mc.y === cell[1]; });
      if (src) svg('rect', { x: q[0] - 0.42, y: q[1] - 0.42, width: 0.84, height: 0.84, rx: 0.08, fill: 'none', stroke: E.COLORS[src.col].hex, 'stroke-width': 0.08, 'stroke-dasharray': '0.14 0.09' }, parent);
    }
  }

  // ---------------------------------------------------------------
  // Enchaînement des défis et bilan
  // ---------------------------------------------------------------
  function nextChallenge() {
    if (S.idx < E.SERIES_LENGTH - 1) startChallenge(S.idx + 1);
    else renderEnd();
  }
  function renderEnd() {
    var ser = S.series;
    done['M' + ser.level + '-' + ser.series] = true; save('symetrix.done', done);
    var res = S.results.filter(Boolean);
    var first = res.filter(function (r) { return r.first; }).length;
    var withHelp = res.filter(function (r) { return r.helps; }).length;
    var after = res.length - first - withHelp;
    var info = E.SERIES[ser.level][ser.series - 1];
    G = null;
    setUrl(null);
    app.innerHTML =
      '<header class="topbar"><span class="logo">' + logoSvg() + '<span>SYMÉTRIX</span></span><span class="spacer"></span>' + nightBtn() + '</header>' +
      '<div class="end"><svg class="trophy" viewBox="0 0 140 140" aria-hidden="true"><path d="M62 30 L22 112 H62 Z" fill="#2563EB" fill-opacity=".15" stroke="#2563EB" stroke-width="5" stroke-linejoin="round"/>' +
      '<path d="M78 30 L118 112 H78 Z" fill="#16A34A" fill-opacity=".15" stroke="#16A34A" stroke-width="5" stroke-linejoin="round"/><line x1="70" y1="12" x2="70" y2="130" stroke="#0E9F8E" stroke-width="4" stroke-dasharray="8 6"/></svg>' +
      '<h1>Série terminée !</h1><p>Tu as réussi les ' + E.SERIES_LENGTH + ' défis de la série « ' + esc(info.name) + ' ».</p>' +
      '<ul class="stats"><li><b>' + first + '</b>du premier coup</li><li><b>' + Math.max(0, after) + '</b>après une correction</li><li><b>' + withHelp + '</b>avec de l\'aide</li></ul>' +
      '<div class="end-actions"><button class="btn primary big" id="eAgain">Nouvelle série</button><button class="btn big" id="eMenu">Choisir une autre série</button><a class="btn big" id="eHome" href="' + esc(SITE_BACK) + '">Jeux de géométrie</a></div>' +
      '<p>Code de cette série : <b>' + esc(ser.code) + '</b></p></div>';
    $('#eAgain').onclick = function () { startSeries(E.newCode(ser.level, ser.series), 0); };
    $('#eMenu').onclick = renderMenu;
    bindNight();
  }

  // ---------------------------------------------------------------
  // Fenêtres : paramètres, quitter
  // ---------------------------------------------------------------
  function openModal(html, bind) {
    var box = modal.querySelector('.box');
    box.innerHTML = html;
    modal.hidden = false;
    bind(box);
    var f = box.querySelector('button, input'); if (f) f.focus();
  }
  function closeModal() { modal.hidden = true; }
  modal.addEventListener('click', function (e) { if (e.target === modal) closeModal(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !modal.hidden) closeModal(); });

  function openSettings(axCode) {
    var inSeries = !!(G && S.series && S.series.code) || !!axCode;
    var curCode = axCode || (S.series && S.series.code);
    openModal(
      '<h2 id="modalTitle">Paramètres</h2>' +
      '<fieldset><legend>Vitesse des animations</legend><div class="seg-radio">' +
      ['lent', 'normal', 'rapide'].map(function (v) { return '<label><input type="radio" name="spd" value="' + v + '"' + (prefs.speed === v ? ' checked' : '') + '><span>' + v.charAt(0).toUpperCase() + v.slice(1) + '</span></label>'; }).join('') +
      '</div></fieldset>' +
      '<label class="check"><input type="checkbox" id="pReduce"' + (prefs.reduce ? ' checked' : '') + '> Réduire les animations</label>' +
      (axCode ? '' : '<label class="check"><input type="checkbox" id="pLabels"' + (prefs.labels ? ' checked' : '') + '> Afficher les noms des sommets</label>') +
      (inSeries ? '<div class="code-box"><span>Code de la série</span><b>' + esc(curCode) + '</b><p>Avec ce code ou ce lien, toute la classe reçoit exactement les mêmes défis.</p><button class="btn soft" id="pCopy">Copier le lien</button></div>' : '') +
      '<div class="row"><button class="btn primary" id="pClose">Fermer</button></div>',
      function (box) {
        box.querySelectorAll('input[name="spd"]').forEach(function (r) { r.onchange = function () { prefs.speed = r.value; save('symetrix.prefs', prefs); }; });
        box.querySelector('#pReduce').onchange = function (e) { prefs.reduce = e.target.checked; save('symetrix.prefs', prefs); applyMotion(); };
        var pl = box.querySelector('#pLabels');
        if (pl) pl.onchange = function (e) { prefs.labels = e.target.checked; save('symetrix.prefs', prefs); if (G) drawLabels(); };
        var cp = box.querySelector('#pCopy');
        if (cp) cp.onclick = function () {
          var url = shareUrl(curCode);
          var okFn = function () { toast('Lien copié !'); };
          if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(okFn, function () { prompt('Copie ce lien :', url); });
          else prompt('Copie ce lien :', url);
        };
        box.querySelector('#pClose').onclick = closeModal;
      });
  }
  function confirmQuit() {
    var hasWork = G && !G.solved && (G.segs.length || G.cells.size);
    var back = S.series && S.series.custom ? renderDuoSetup : renderMenu;
    if (!hasWork) { back(); return; }
    openModal('<h2 id="modalTitle">Quitter ce défi ?</h2><p style="margin:0">Ta construction ne sera pas gardée.</p>' +
      '<div class="row"><button class="btn" id="qNo">Continuer le défi</button><button class="btn primary" id="qYes">Quitter</button></div>',
      function (box) {
        box.querySelector('#qNo').onclick = closeModal;
        box.querySelector('#qYes').onclick = function () { closeModal(); back(); };
      });
  }

  // Boîte à outils partagée avec Axéo (axeo-app.js)
  window.SymUI = {
    E: E, app: app, svg: svg, esc: esc, $: $, toast: toast, plural: plural, prefs: prefs, save: save,
    pal: function () { return P; }, SPEEDS: SPEEDS, ICONS: ICONS, nightBtn: nightBtn, bindNight: bindNight, logoSvg: logoSvg,
    openModal: openModal, closeModal: closeModal, openSettings: openSettings, renderHome: renderHome, setUrl: setUrl,
    backLink: backLink, codeFormHtml: codeFormHtml, bindCodeForm: bindCodeForm,
    modalOpen: function () { return !modal.hidden; }, done: done,
    labBg: labBg, leaveMiroir: function () { G = null; sv = null; }
  };

  // ---------------------------------------------------------------
  // Démarrage : un lien ?serie=CODE ouvre directement la série
  // ---------------------------------------------------------------
  (function init() {
    var params = new URLSearchParams(location.search);
    var code = (params.get('code') || params.get('serie') || '').toUpperCase();
    if (!code && params.get('jeu') === 'axeo') { window.SymAxeo.menu(); return; }
    var fig = params.get('duo') && E.strToFig(params.get('duo'));
    if (fig) {
      S.duo = null;
      var cc = E.makeCustom(fig.segs, fig.dir);
      cc.maker = (params.get('de') || '').slice(0, 16) || 'ton camarade';
      startCustom(cc);
      return;
    }
    if (code && E.parseCode(code)) {
      var d = parseInt(params.get('defi') || '1', 10);
      startSeries(code, isNaN(d) ? 0 : d - 1);
    } else renderHome();
  })();

  // accès pour les tests automatisés de l'interface
  window.__symetrix = { state: function () { return { S: S, G: G, ch: ch }; } };
})();
