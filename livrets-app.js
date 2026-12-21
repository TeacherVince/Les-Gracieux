/* Défi des livrets — Les Gracieux
   Accueil (top 3 + élèves) → code secret → menu → concours / entraînement
   → fin de partie (Recommencer / Menu) → top 10.

   Règles :
   - Concours : 2 minutes, livrets 1 à 10, compte pour le top 10.
     Pas de pause : le chrono tourne sur l'horloge réelle, et si l'élève
     quitte l'onglet ou l'appli pendant la partie, la partie est annulée.
   - Entraînement : sans chrono, livrets au choix, ne compte pas.
   - Chaque calcul : 2 essais. À la 2e erreur, la réponse s'affiche un
     instant puis un nouveau calcul arrive. Les erreurs n'enlèvent pas de
     points, elles font seulement perdre du temps.
   - La réponse se valide toute seule dès que l'élève a tapé autant de
     chiffres que la bonne réponse (pas de bouton OK). */

(function () {
  "use strict";

  var API = "/.netlify/functions/livret";
  var DUREE = 120; // secondes
  var ELEVES = (window.LIVRETS_ELEVES || []).slice().sort(function (a, b) {
    if (a.horsClassement !== b.horsClassement) return a.horsClassement ? 1 : -1;
    return a.name.localeCompare(b.name, "fr", { sensitivity: "base" });
  });
  var BY_SLUG = {};
  ELEVES.forEach(function (e, i) { e.index = i; BY_SLUG[e.slug] = e; });

  var $ = function (id) { return document.getElementById(id); };
  var state = {
    eleve: null, code: null, me: null, top: null,
    livrets: [], mode: null, lastConfig: null, retourTop: "accueil"
  };

  /* ---------- Extraterrestres (dessinés, tous différents) ---------- */
  var COULEURS = ["#7fd3a8", "#7da2f5", "#d9a95e", "#c98fa0", "#9b8bd4", "#6fc6d6", "#e8a06f", "#a8d36f",
                  "#f2c94c", "#e07fb2", "#6f9fe0", "#b9e07f", "#e0c07f", "#8fd0c0", "#c4a0f0", "#f0a0a0"];

  function alienSvg(i) {
    var c = COULEURS[i % COULEURS.length];
    var forme = i % 4;              // forme de la tête
    var yeux = Math.floor(i / 4) % 4; // 0 : 1 œil, 1 : 2 yeux, 2 : 3 yeux, 3 : 2 grands yeux
    var antennes = i % 3;           // 0, 1 ou 2 antennes
    var tete = [
      '<ellipse cx="32" cy="36" rx="20" ry="18" fill="' + c + '"/>',
      '<ellipse cx="32" cy="35" rx="16" ry="21" fill="' + c + '"/>',
      '<path d="M12 40 Q12 16 32 16 Q52 16 52 40 Q52 54 32 54 Q12 54 12 40Z" fill="' + c + '"/>',
      '<path d="M14 30 Q32 8 50 30 Q56 52 32 54 Q8 52 14 30Z" fill="' + c + '"/>'
    ][forme];
    var ant = "";
    if (antennes >= 1) ant += '<path d="M26 18 L20 6" stroke="' + c + '" stroke-width="3" stroke-linecap="round"/><circle cx="20" cy="6" r="3.5" fill="#f2f4f8"/>';
    if (antennes === 2) ant += '<path d="M38 18 L44 6" stroke="' + c + '" stroke-width="3" stroke-linecap="round"/><circle cx="44" cy="6" r="3.5" fill="#f2f4f8"/>';
    if (antennes === 0) ant += '<path d="M32 16 L32 7" stroke="' + c + '" stroke-width="3" stroke-linecap="round"/><circle cx="32" cy="6" r="4" fill="#f2f4f8"/>';
    function oeil(x, y, r) {
      return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="#f2f4f8"/><circle cx="' + (x + r * 0.25) + '" cy="' + (y + r * 0.15) + '" r="' + (r * 0.5) + '" fill="#0a0e1a"/>';
    }
    var o = [
      oeil(32, 33, 8),
      oeil(25, 33, 5.5) + oeil(39, 33, 5.5),
      oeil(22, 34, 4.5) + oeil(32, 30, 5) + oeil(42, 34, 4.5),
      oeil(24, 32, 7) + oeil(40, 32, 7)
    ][yeux];
    var bouche = (i % 2) ? '<path d="M25 45 Q32 51 39 45" stroke="#0a0e1a" stroke-width="2.5" fill="none" stroke-linecap="round"/>'
                         : '<ellipse cx="32" cy="46" rx="4" ry="3" fill="#0a0e1a"/>';
    return '<svg viewBox="0 0 64 64" aria-hidden="true">' + ant + tete + o + bouche + '</svg>';
  }

  function alienHtml(eleve) {
    if (!eleve) return "";
    if (window.LIVRETS_ALIEN_IMAGES && eleve.image !== false) {
      return '<img src="aliens/' + eleve.slug + '.png" alt="" loading="lazy">';
    }
    return alienSvg(eleve.index);
  }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }

  /* ---------- Écrans ---------- */
  var SCREENS = ["accueil", "code", "menu", "compte", "jeu", "fin", "top"];
  function show(name) {
    SCREENS.forEach(function (s) { $("scr-" + s).hidden = (s !== name); });
    document.body.classList.toggle("lv-playing", name === "compte" || name === "jeu");
    window.scrollTo(0, 0);
  }

  /* ---------- Serveur ---------- */
  function api(body) {
    var opts = body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {};
    return fetch(API, opts).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (data) {
        if (!r.ok) { var err = new Error(data.error || "Erreur"); err.status = r.status; throw err; }
        return data;
      });
    });
  }

  function chargerTop() {
    return api(null).then(function (d) { state.top = d.top || []; return state.top; })
      .catch(function () { state.top = state.top || []; return state.top; });
  }

  /* ---------- Podium et top 10 ---------- */
  function podiumHtml(top) {
    var ordre = [1, 0, 2]; // 2e, 1er, 3e
    return ordre.map(function (k) {
      var e = top[k];
      var cls = "lv-pod lv-pod-" + (k + 1);
      if (!e) return '<div class="' + cls + ' lv-pod-empty"><div class="lv-pod-rank">' + (k + 1) + '</div><div class="lv-pod-name">…</div></div>';
      var el = BY_SLUG[e.slug] || { name: e.slug, index: 0, slug: e.slug };
      return '<div class="' + cls + '"><div class="lv-pod-rank">' + (k + 1) + '</div>' +
        '<div class="lv-alien">' + alienHtml(el) + '</div>' +
        '<div class="lv-pod-name">' + esc(el.name) + '</div>' +
        '<div class="lv-pod-score">' + e.score + '</div></div>';
    }).join("");
  }

  function renderAccueil() {
    $("liste-eleves").innerHTML = ELEVES.map(function (e) {
      return '<button type="button" class="lv-eleve" data-slug="' + e.slug + '">' +
        '<span class="lv-alien">' + alienHtml(e) + '</span><span>' + esc(e.name) + '</span></button>';
    }).join("");
    chargerTop().then(function (top) {
      $("podium-accueil").innerHTML = top.length ? podiumHtml(top) : "";
    });
  }

  function renderTop() {
    show("top");
    $("top-rows").innerHTML = '<div class="lv-empty">Chargement…</div>';
    $("podium-top").innerHTML = "";
    var p = state.eleve ? api({ action: "login", slug: state.eleve.slug, code: state.code })
      .then(function (d) { state.me = d.me; }).catch(function () {}) : Promise.resolve();
    Promise.all([chargerTop(), p]).then(function () {
      var top = state.top;
      $("podium-top").innerHTML = top.length ? podiumHtml(top) : "";
      var rows = top.slice(3).map(function (e, k) {
        var el = BY_SLUG[e.slug] || { name: e.slug, index: 0, slug: e.slug };
        var moi = state.eleve && state.eleve.slug === e.slug ? " lv-moi" : "";
        return '<div class="lv-row' + moi + '"><span class="lv-row-rank">' + (k + 4) + 'e</span>' +
          '<span class="lv-alien">' + alienHtml(el) + '</span>' +
          '<span class="lv-row-name">' + esc(el.name) + '</span>' +
          '<span class="lv-row-score">' + e.score + '</span></div>';
      }).join("");
      $("top-rows").innerHTML = top.length ? rows : '<div class="lv-empty">Personne n\'a encore joué au concours. À toi d\'ouvrir le bal !</div>';
      var perso = $("top-perso");
      if (state.eleve && state.me) {
        perso.hidden = false;
        perso.innerHTML = '<small>VISIBLE PAR TOI SEUL</small>' + statutHtml(state.me, true);
      } else {
        perso.hidden = true;
      }
    });
  }

  function statutHtml(me, long) {
    var nom = state.eleve ? esc(state.eleve.name) : "";
    if (!me || !me.best) return "<div><b>" + nom + "</b>, fais ton premier concours pour entrer dans le classement !</div>";
    var s = "<div><b>" + nom + "</b>, ton record : <b>" + me.best + "</b></div>";
    if (state.eleve && state.eleve.horsClassement) return s + "<div>Cet élève ne compte pas dans le classement.</div>";
    if (me.inTop) return s + "<div>Tu es <b>" + me.rank + (me.rank === 1 ? "er" : "e") + "</b> du top 10" + (me.rank === 1 ? ". Bravo, champion !" : ".") + "</div>";
    if (me.missing > 0) return s + "<div>Plus que <b>" + me.missing + " point" + (me.missing > 1 ? "s" : "") + "</b> pour entrer dans le top 10." + (long ? " Accroche-toi !" : "") + "</div>";
    return s;
  }

  /* ---------- Connexion ---------- */
  function choisirEleve(slug) {
    var e = BY_SLUG[slug];
    if (!e) return;
    var saved = null;
    try { saved = JSON.parse(sessionStorage.getItem("livrets-session") || "null"); } catch (err) {}
    state.eleve = e;
    if (saved && saved.slug === slug && saved.code) {
      state.code = saved.code;
      api({ action: "login", slug: slug, code: saved.code })
        .then(function (d) { state.me = d.me; ouvrirMenu(); })
        .catch(function () { demanderCode(); });
      return;
    }
    demanderCode();
  }

  var essaisCode = 0, bloqueJusqua = 0;
  function demanderCode() {
    $("code-alien").innerHTML = alienHtml(state.eleve);
    $("code-name").textContent = state.eleve.name;
    $("code-input").value = "";
    $("code-error").textContent = "";
    show("code");
    setTimeout(function () { $("code-input").focus(); }, 50);
  }

  $("form-code").addEventListener("submit", function (ev) {
    ev.preventDefault();
    var code = $("code-input").value.trim();
    if (!code) return;
    if (Date.now() < bloqueJusqua) {
      $("code-error").textContent = "Trop d'essais. Attends un petit moment.";
      return;
    }
    $("code-btn").disabled = true;
    api({ action: "login", slug: state.eleve.slug, code: code }).then(function (d) {
      essaisCode = 0;
      state.code = code;
      state.me = d.me;
      try { sessionStorage.setItem("livrets-session", JSON.stringify({ slug: state.eleve.slug, code: code })); } catch (err) {}
      ouvrirMenu();
    }).catch(function (err) {
      if (err.status === 401) {
        essaisCode++;
        if (essaisCode >= 5) { bloqueJusqua = Date.now() + 30000; essaisCode = 0; }
        $("code-error").textContent = "Ce n'est pas le bon code. Vérifie ta petite carte !";
      } else {
        $("code-error").textContent = "Le serveur ne répond pas. Réessaie dans un instant.";
      }
    }).then(function () { $("code-btn").disabled = false; });
  });

  /* ---------- Menu ---------- */
  var choix = {};
  function ouvrirMenu() {
    $("menu-alien").innerHTML = alienHtml(state.eleve);
    $("menu-name").textContent = "Salut " + state.eleve.name;
    var me = state.me;
    var info;
    if (!me || !me.best) info = "Pas encore de record au concours.";
    else if (state.eleve.horsClassement) info = "Ton record : <b>" + me.best + " points</b>";
    else if (me.inTop) info = "Ton record : <b>" + me.best + " points</b> · " + me.rank + (me.rank === 1 ? "er" : "e") + " du top 10";
    else info = "Ton record : <b>" + me.best + " points</b> · encore " + me.missing + " pour le top 10";
    $("menu-info").innerHTML = info;
    renderChips();
    show("menu");
  }

  function renderChips() {
    var html = "";
    for (var n = 1; n <= 10; n++) {
      html += '<button type="button" class="lv-chip" data-n="' + n + '" aria-pressed="' + (choix[n] ? "true" : "false") + '">' + n + '</button>';
    }
    $("chips").innerHTML = html;
    var liste = Object.keys(choix).filter(function (k) { return choix[k]; }).map(Number).sort(function (a, b) { return a - b; });
    var btn = $("btn-train");
    btn.disabled = liste.length === 0;
    if (!liste.length) btn.textContent = "Choisis au moins un livret";
    else if (liste.length === 10) btn.textContent = "C'est parti avec tous les livrets";
    else btn.textContent = "C'est parti avec " + (liste.length === 1 ? "le " : "") + liste.slice(0, -1).join(", ") + (liste.length > 1 ? " et " : "") + liste[liste.length - 1];
  }

  $("chips").addEventListener("click", function (ev) {
    var b = ev.target.closest(".lv-chip");
    if (!b) return;
    var n = Number(b.getAttribute("data-n"));
    choix[n] = !choix[n];
    renderChips();
  });

  function tousLesLivrets() { var a = []; for (var n = 1; n <= 10; n++) a.push(n); return a; }

  $("btn-tous").addEventListener("click", function () { lancer({ mode: "entrainement", livrets: tousLesLivrets() }); });
  $("btn-train").addEventListener("click", function () {
    var liste = Object.keys(choix).filter(function (k) { return choix[k]; }).map(Number);
    if (liste.length) lancer({ mode: "entrainement", livrets: liste });
  });
  $("btn-concours").addEventListener("click", function () { lancer({ mode: "concours", livrets: tousLesLivrets() }); });
  $("btn-changer").addEventListener("click", function () {
    try { sessionStorage.removeItem("livrets-session"); } catch (err) {}
    state.eleve = null; state.code = null; state.me = null;
    show("accueil"); renderAccueil();
  });

  /* ---------- Partie ---------- */
  var g = null; // partie en cours

  function lancer(config) {
    state.lastConfig = config;
    show("compte");
    var steps = ["3", "2", "1", "Go !"], k = 0;
    var el = $("count");
    function tick() {
      if (k >= steps.length) { demarrer(config); return; }
      el.textContent = steps[k];
      el.classList.remove("lv-pop"); void el.offsetWidth; el.classList.add("lv-pop");
      k++;
      g = { countdown: setTimeout(tick, k === steps.length ? 500 : 750) };
    }
    tick();
  }

  function demarrer(config) {
    var concours = config.mode === "concours";
    g = {
      mode: config.mode, livrets: config.livrets, concours: concours,
      points: 0, serie: 0, total: 0, input: "", essai: 0, lock: false,
      start: performance.now(), dernier: null, timer: null, fini: false
    };
    $("jeu-mode").textContent = concours ? "Concours · livrets 1 à 10" : "Entraînement · " + (config.livrets.length === 10 ? "tous les livrets" : "livrets " + config.livrets.slice().sort(function (a, b) { return a - b; }).join(", "));
    $("scr-jeu").classList.toggle("lv-notime", !concours);
    $("hud-label-temps").textContent = concours ? "Temps" : "Calculs";
    $("btn-terminer").hidden = concours;
    majHud();
    show("jeu");
    nouveauCalcul();
    if (concours) g.timer = setInterval(majTemps, 100);
    majTemps();
  }

  function nouveauCalcul() {
    var a, b, cle;
    do {
      a = g.livrets[Math.floor(Math.random() * g.livrets.length)];
      b = 1 + Math.floor(Math.random() * 10);
      cle = a + "x" + b;
    } while (cle === g.dernier && g.livrets.length * 10 > 1);
    g.dernier = cle;
    var gauche = Math.random() < 0.5;
    g.a = gauche ? a : b; g.b = gauche ? b : a; g.rep = a * b;
    g.input = ""; g.essai = 0; g.lock = false;
    $("calc").textContent = g.a + " × " + g.b;
    $("answer").className = "lv-answer";
    $("answer").textContent = "";
    $("feedback").className = "lv-feedback";
    $("feedback").textContent = "";
    $("essai1").className = ""; $("essai2").className = "";
  }

  function majHud() {
    $("hud-points").textContent = g.points;
    $("hud-serie").textContent = "×" + g.serie;
    if (!g.concours) $("hud-temps").textContent = g.total;
  }

  function majTemps() {
    if (!g || !g.concours || g.fini) return;
    var ecoule = (performance.now() - g.start) / 1000;
    var reste = Math.max(0, DUREE - ecoule);
    var s = Math.ceil(reste);
    $("hud-temps").textContent = Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
    $("hud-temps").classList.toggle("lv-urgent", s <= 10);
    $("hud-bar").style.width = (reste / DUREE * 100) + "%";
    if (reste <= 0) finir();
  }

  function taper(k) {
    if (!g || g.fini || g.lock || !g.rep) return;
    if (k === "del") { g.input = g.input.slice(0, -1); }
    else if (g.input.length < 3) { g.input += k; }
    $("answer").textContent = g.input;
    if (g.input.length === String(g.rep).length) verifier();
  }

  function verifier() {
    var juste = Number(g.input) === g.rep;
    g.lock = true;
    if (juste) {
      g.points++; g.serie++; g.total++;
      $("answer").className = "lv-answer lv-ok";
      $("feedback").className = "lv-feedback lv-ok";
      $("feedback").textContent = "Juste ! +1 point";
      majHud();
      setTimeout(function () { if (!g.fini) nouveauCalcul(); }, 280);
      return;
    }
    g.essai++;
    g.serie = 0;
    majHud();
    $("essai" + g.essai).className = "lv-used";
    $("answer").className = "lv-answer lv-ko";
    if (g.essai === 1) {
      $("feedback").className = "lv-feedback lv-ko";
      $("feedback").textContent = "Presque ! Encore un essai";
      setTimeout(function () {
        if (g.fini) return;
        g.input = ""; g.lock = false;
        $("answer").className = "lv-answer";
        $("answer").textContent = "";
      }, 500);
    } else {
      g.total++;
      majHud();
      setTimeout(function () {
        if (g.fini) return;
        $("answer").className = "lv-answer lv-show";
        $("answer").textContent = g.rep;
        $("feedback").className = "lv-feedback";
        $("feedback").textContent = g.a + " × " + g.b + " = " + g.rep;
      }, 350);
      setTimeout(function () { if (!g.fini) nouveauCalcul(); }, 1700);
    }
  }

  $("keypad").addEventListener("click", function (ev) {
    var b = ev.target.closest("button[data-k]");
    if (b) taper(b.getAttribute("data-k"));
  });
  document.addEventListener("keydown", function (ev) {
    if ($("scr-jeu").hidden) return;
    if (/^[0-9]$/.test(ev.key)) { ev.preventDefault(); taper(ev.key); }
    else if (ev.key === "Backspace") { ev.preventDefault(); taper("del"); }
  });

  function arreterTout() {
    if (g) {
      g.fini = true;
      if (g.timer) clearInterval(g.timer);
      if (g.countdown) clearTimeout(g.countdown);
    }
  }

  function finir() {
    if (!g || g.fini) return;
    arreterTout();
    var concours = g.concours, points = g.points, total = g.total;
    $("fin-label").textContent = concours ? "Concours terminé" : "Entraînement terminé";
    $("fin-score").textContent = points;
    $("fin-unit").textContent = concours ? (points > 1 ? "points" : "point") : (points > 1 ? "bonnes réponses" : "bonne réponse") + " sur " + total;
    $("fin-msg").innerHTML = concours ? "Envoi de ton score…" : (total ? "Continue comme ça, chaque calcul compte !" : "");
    show("fin");
    if (!concours) return;
    api({ action: "score", slug: state.eleve.slug, code: state.code, score: points }).then(function (d) {
      state.me = d.me;
      var msg = d.newRecord && points > 0 ? "<b>Nouveau record !</b><br>" : "";
      $("fin-msg").innerHTML = msg + statutMessage(d.me);
    }).catch(function () {
      $("fin-msg").innerHTML = "Ton score n'a pas pu être enregistré (connexion ?). Réessaie une partie un peu plus tard.";
    });
  }

  function statutMessage(me) {
    if (state.eleve.horsClassement) return "Ton record : <b>" + me.best + "</b>.";
    if (me.inTop) return "Tu es <b>" + me.rank + (me.rank === 1 ? "er" : "e") + "</b> du top 10 avec <b>" + me.best + "</b> points.";
    if (me.missing > 0) return "Ton record : <b>" + me.best + "</b>. Plus que <b>" + me.missing + " point" + (me.missing > 1 ? "s" : "") + "</b> pour entrer dans le top 10.";
    return "Ton record : <b>" + me.best + "</b>.";
  }

  function annuler() {
    if (!g || g.fini) return;
    var etaitConcours = g.concours && !g.countdown;
    arreterTout();
    if (!etaitConcours) return;
    $("fin-label").textContent = "Partie annulée";
    $("fin-score").textContent = "–";
    $("fin-unit").textContent = "";
    $("fin-msg").innerHTML = "Tu as quitté le jeu pendant le concours : la partie ne compte pas. Pas de pause possible !";
    show("fin");
  }

  // Pas de pause : quitter l'onglet ou l'appli pendant le concours annule la partie.
  document.addEventListener("visibilitychange", function () {
    if (document.hidden && g && !g.fini && (g.concours || g.countdown) && (!$("scr-jeu").hidden || !$("scr-compte").hidden)) {
      if (!$("scr-compte").hidden) { arreterTout(); ouvrirMenu(); return; }
      annuler();
    }
  });

  $("btn-quitter").addEventListener("click", function () {
    if (g && g.concours && !g.fini && !confirm("Quitter le concours ? Cette partie ne comptera pas.")) return;
    arreterTout();
    ouvrirMenu();
  });
  $("btn-terminer").addEventListener("click", finir);
  $("btn-recommencer").addEventListener("click", function () { if (state.lastConfig) lancer(state.lastConfig); });
  $("btn-menu").addEventListener("click", ouvrirMenu);

  /* ---------- Navigation ---------- */
  $("liste-eleves").addEventListener("click", function (ev) {
    var b = ev.target.closest(".lv-eleve");
    if (b) choisirEleve(b.getAttribute("data-slug"));
  });
  document.querySelectorAll("[data-go]").forEach(function (b) {
    b.addEventListener("click", function () {
      var go = b.getAttribute("data-go");
      if (go === "accueil") { state.eleve = null; show("accueil"); renderAccueil(); }
      if (go === "top") renderTop();
    });
  });
  $("btn-top-retour").addEventListener("click", function () {
    if (state.eleve && state.code) ouvrirMenu(); else { show("accueil"); renderAccueil(); }
  });

  show("accueil");
  renderAccueil();
})();
