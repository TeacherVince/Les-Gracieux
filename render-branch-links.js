/* Les Gracieux — génère, sur chaque page de branche, la section
   "Aller plus loin" (liens vers les vidéos et les exercices de la
   matière, s'il en existe) et la section "Liens utiles" (à partir de
   LINKS_DATA, propre à chaque branche). Rien à modifier dans ce
   fichier pour ajouter du contenu : voir art-links.js (et équivalents)
   pour les liens utiles, videos.js pour les vidéos, et
   qcm-questions.js / texte-trous-questions.js / vrai-faux-questions.js
   pour les exercices. */

(function () {
  "use strict";

  // Les exercices autocorrectifs (QCM, textes à trous, vrai/faux) sont
  // désactivés pour l'instant : la carte "Exercices" n'apparaît plus sur
  // les pages de branche, donc exercices.html n'est plus accessible
  // depuis le site. Tout le code (ici et dans exercices.html/.js,
  // qcm-questions.js, texte-trous-questions.js, vrai-faux-questions.js)
  // reste en place intact. Pour les réactiver plus tard : repasser cette
  // valeur à "true".
  var EXERCICES_ENABLED = false;

  // Chaque branche a sa propre médiathèque dédiée (davantage de vidéos,
  // organisées par catégorie) : la carte "Vidéos" y renvoie toujours,
  // plutôt que vers la bibliothèque générale (videos.html).
  var MEDIATHEQUE_BY_BRANCH = {
    "Français": {
      href: "francais-mediatheque.html",
      desc: "Une médiathèque pour réviser grammaire, conjugaison, orthographe et vocabulaire."
    },
    "Mathématiques": {
      href: "mathematiques-mediatheque.html",
      desc: "Des vidéos courtes pour découvrir ou revoir une notion en quelques minutes, classées par catégorie."
    },
    "Arts": {
      href: "arts-mediatheque.html",
      desc: "Des vidéos courtes pour découvrir la musique, l'image et la création, classées par catégorie."
    },
    "Sciences & Histoire": {
      href: "sciences-histoire-mediatheque.html",
      desc: "Des vidéos courtes pour explorer les sciences et l'histoire, classées par catégorie."
    }
  };

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function slugify(str) {
    return String(str)
      .normalize("NFD").replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/&/g, "et")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");
  }

  // Une branche "Sciences & Histoire" doit aussi matcher les exercices
  // tagués simplement "Sciences" ou "Histoire".
  function subjectMatches(branche, subject) {
    if (!subject) return false;
    var s = subject.trim().toLowerCase();
    var parts = branche.toLowerCase().split("&").map(function (p) { return p.trim(); });
    return parts.indexOf(s) !== -1;
  }

  document.addEventListener("DOMContentLoaded", function () {
    var branche = document.body.dataset.branch;
    if (!branche) return;
    var slug = slugify(branche);

    // ---- Aller plus loin : vidéos + exercices ----
    var extraSection = document.getElementById("branch-extra-section");
    var cardsHost = document.getElementById("branch-extra-links");
    if (extraSection && cardsHost) {
      var cards = "";

      // Mathématiques : les liens s'affichent en grandes lignes, les unes
      // sous les autres (Défi des livrets, Jeux de géométrie, Vidéos,
      // Défis, Fiches). Les fiches ont leur propre page.
      if (branche === "Mathématiques") {
        function row(href, iconClass, iconSvg, title, text, extra, external) {
          return '<a href="' + href + '" class="card card-row"' + (external ? ' target="_blank" rel="noopener"' : '') + '>' +
            '<div class="card-icon ' + iconClass + '">' + iconSvg + '</div>' +
            '<div class="card-row-body"><h3>' + title + '</h3><p>' + text + '</p>' + (extra || '') + '</div>' +
            '</a>';
        }
        var mt = MEDIATHEQUE_BY_BRANCH[branche];
        cards =
          row("https://script.google.com/macros/s/AKfycbyaJVlZheVHTY3VkXEiHiEbMo8tUSp3RBBh0FZjObLWysewnLj8nTeQqH9wFMqsbLRj/exec", "icon-gold",
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M8 4h8v5a4 4 0 0 1-8 0V4z"/><path d="M8 6H5v1.5A3 3 0 0 0 8 10.5"/><path d="M16 6h3v1.5a3 3 0 0 1-3 3"/><path d="M12 13v4"/><path d="M8.5 20h7"/><path d="M10 17h4v3h-4z"/></svg>',
            "Défi des livrets", "Les 6P de Morges-Est s'affrontent !", "", true) +
          row("jeux-geometrie.html", "icon-blue",
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h8M15 9h6M9 9v6M15 15h6M3 15h8M15 3v6M9 15v6"/></svg>',
            "Jeux de géométrie", "Se repérer, s'orienter et construire des symétries en jouant.") +
          row(mt.href, "icon-violet",
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M10 8.5l6 3.5-6 3.5v-7z" fill="currentColor" stroke="none"/></svg>',
            "Vidéos", escapeHtml(mt.desc)) +
          row("defis.html#defis-mathematiques", "icon-neutral",
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.5 2.5L16 9.5"/></svg>',
            "Défis Maths", "Des jeux et exercices pour s'entraîner en mathématiques.") +
          row("mathematiques-fiches.html", "icon-green",
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M9 13h6M9 17h6"/></svg>',
            "Fiches", "Les fiches à visionner et à télécharger.");
        cardsHost.className = "card-stack";
        cardsHost.innerHTML = cards;
        extraSection.style.display = "";
        return finishLinks();
      }

      var mediatheque = MEDIATHEQUE_BY_BRANCH[branche];
      if (mediatheque) {
        cards +=
          '<a href="' + mediatheque.href + '" class="card">' +
            '<div class="card-icon icon-violet">' +
              '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M10 8.5l6 3.5-6 3.5v-7z" fill="currentColor" stroke="none"/></svg>' +
            '</div>' +
            '<h3>Vidéos</h3>' +
            '<p>' + escapeHtml(mediatheque.desc) + '</p>' +
          '</a>';
      } else {
        var hasVideos = (window.VIDEOS_DATA || []).some(function (v) { return v.category === branche; });
        if (hasVideos) {
          cards +=
            '<a href="videos.html#video-' + slug + '" class="card">' +
              '<div class="card-icon icon-violet">' +
                '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M10 8.5l6 3.5-6 3.5v-7z" fill="currentColor" stroke="none"/></svg>' +
              '</div>' +
              '<h3>Vidéos</h3>' +
              '<p>Regarder les vidéos de cette matière.</p>' +
            '</a>';
        }
      }

      // Raccourci direct vers la section Défis de la matière (Français
      // ou Mathématiques uniquement, ce sont les 2 seules branches avec
      // des défis pour l'instant).
      if (branche === "Français") {
        cards +=
          '<a href="defis.html#defis-francais" class="card">' +
            '<div class="card-icon icon-blue">' +
              '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.5 2.5L16 9.5"/></svg>' +
            '</div>' +
            '<h3>Défis Français</h3>' +
            '<p>Des jeux et exercices pour s\'entraîner en français.</p>' +
          '</a>';
      } else if (branche === "Mathématiques") {
        cards +=
          '<a href="defis.html#defis-mathematiques" class="card">' +
            '<div class="card-icon icon-blue">' +
              '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.5 2.5L16 9.5"/></svg>' +
            '</div>' +
            '<h3>Défis Maths</h3>' +
            '<p>Des jeux et exercices pour s\'entraîner en mathématiques.</p>' +
          '</a>';
        cards +=
          '<a href="jeux-geometrie.html" class="card">' +
            '<div class="card-icon icon-gold">' +
              '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h8M15 9h6M9 9v6M15 15h6M3 15h8M15 3v6M9 15v6"/></svg>' +
            '</div>' +
            '<h3>Jeux de géométrie</h3>' +
            '<p>LabyCode, PhotoCité et GéoCodeur : se repérer et s\'orienter en jouant.</p>' +
          '</a>';
        // Défi des livrets (application Google externe, ouverte dans un
        // nouvel onglet).
        cards +=
          '<a href="https://script.google.com/macros/s/AKfycbyaJVlZheVHTY3VkXEiHiEbMo8tUSp3RBBh0FZjObLWysewnLj8nTeQqH9wFMqsbLRj/exec" class="card" target="_blank" rel="noopener">' +
            '<div class="card-icon icon-gold">' +
              '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M8 4h8v5a4 4 0 0 1-8 0V4z"/><path d="M8 6H5v1.5A3 3 0 0 0 8 10.5"/><path d="M16 6h3v1.5a3 3 0 0 1-3 3"/><path d="M12 13v4"/><path d="M8.5 20h7"/><path d="M10 17h4v3h-4z"/></svg>' +
            '</div>' +
            '<h3>Défi des livrets ↗</h3>' +
            '<p>S\'entraîner aux livrets en ligne et relever le défi.</p>' +
          '</a>';
      }

      var hasExercices = EXERCICES_ENABLED && ["QCM_DATA", "BLANKS_DATA", "TF_DATA"].some(function (key) {
        return (window[key] || []).some(function (set) { return subjectMatches(branche, set.subject); });
      });
      if (hasExercices) {
        cards +=
          '<a href="exercices.html?matiere=' + encodeURIComponent(branche) + '" class="card">' +
            '<div class="card-icon icon-gold">' +
              '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M9 11l3 3 8-8"/><path d="M20 12v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h9"/></svg>' +
            '</div>' +
            '<h3>Exercices</h3>' +
            '<p>S\'entraîner avec des exercices autocorrectifs.</p>' +
          '</a>';
      }

      cardsHost.innerHTML = cards;
      extraSection.style.display = cards ? "" : "none";
    }

    finishLinks();

    function finishLinks() {
    // ---- Liens utiles ----
      var linksSection = document.getElementById("branch-links-section");
      var linksHost = document.getElementById("branch-useful-links");
      if (linksSection && linksHost) {
        var links = window.LINKS_DATA || [];
        if (links.length) {
          linksHost.innerHTML =
            '<h2 class="section-title"><span class="spark">✦</span> Liens utiles</h2>' +
            '<div class="doc-list">' +
            links.map(function (l) {
              return (
                '<div class="doc-row">' +
                  '<div class="doc-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3h7v7"/><path d="M10 14L21 3"/><path d="M21 14v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h5"/></svg></div>' +
                  '<div class="doc-info"><h3>' + escapeHtml(l.label) + '</h3></div>' +
                  '<a class="btn btn-outline" href="' + escapeHtml(l.url) + '" target="_blank" rel="noopener">Ouvrir ↗</a>' +
                '</div>'
              );
            }).join('') +
            '</div>';
          linksSection.style.display = "";
        } else {
          linksSection.style.display = "none";
        }
      }
    }
  });
})();
