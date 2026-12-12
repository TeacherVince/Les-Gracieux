/* =======================================================================
   DÉFIS — moteur d'affichage de la page defis.html
   -----------------------------------------------------------------------
   Lit window.DEFIS_DATA (voir defis-data.js) et construit les deux
   sections (Français / Mathématiques), chacune sous forme d'une grille
   de tuiles "sujet", dans le même langage visuel que le reste du site
   (.card / .card-icon).
   ======================================================================= */

(function () {
  "use strict";

  var ICONS = {
    pencil: '<path d="M4 20l1-4L16 5l3 3L8 19l-4 1z"/><path d="M14 7l3 3"/>',
    puzzle: '<path d="M7 4h4v2.2a1.6 1.6 0 0 0 2.6 1.2A1.6 1.6 0 0 1 16.2 9H19v4h-2.2a1.6 1.6 0 0 0 0 3.2H19v4h-4v-2.2a1.6 1.6 0 0 0-3.2 0V20H7v-4H4.8a1.6 1.6 0 0 1 0-3.2H7v-4H4.8A1.6 1.6 0 1 1 7 6.2V4z"/>',
    check: '<circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.5 2.5L16 9.5"/>',
    book: '<path d="M4 5.5C6 4.5 9 4.3 12 5.6c3-1.3 6-1.1 8-.1v13c-2-1-5-1.2-8 .1-3-1.3-6-1.1-8-.1v-13z"/><path d="M12 5.6v13"/>',
    headphones: '<path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="3.2" y="14" width="4" height="6" rx="1.4"/><rect x="16.8" y="14" width="4" height="6" rx="1.4"/>',
    feather: '<path d="M19 5c-6 0-13 3-14 12 2-1 3-2 4-3M19 5c0 6-3 13-12 14M19 5l-9 9"/>',
    // Contour bosselé façon "cerveau simplifié" classique (silhouette
    // arrondie + plis internes en petites boucles + tige du tronc
    // cérébral), inspiré du picto de référence fourni par Vincent.
    // Testé et vérifié visuellement à la taille réelle de l'icône.
    brain: '<path d="M5 15C3.8 13.4 3.8 11.2 5.2 9.6C5 7.6 6.6 5.9 8.6 6C9 4.3 11 3.5 12.6 4.4C14.3 3.6 16.2 4.6 16.7 6.3C18.5 6.4 19.7 8.1 19.2 9.8C20.4 10.9 20.4 12.8 19.1 13.9C19.4 15.6 18.2 17.2 16.5 17.4C16 19 14.2 19.9 12.6 19.3C11 20.2 9 19.7 8 18.3C6 18.5 4.2 17 4.2 15.9C4.2 15.6 4.5 15.2 5 15Z"/><path d="M8 9.5c1 .3 1.2 1.4.4 2.1"/><path d="M12 6.8c.3 1.4-.5 2.3-1.6 2.1"/><path d="M14.5 9.3c1.6-.2 2.7 1 2.4 2.3c-.3 1.2-1.8 1.7-2.8.9"/><path d="M9.3 13.2c1.1.2 1.6 1.2 1 2.2"/><path d="M13.6 14.5c1 .6 1.1 1.7.4 2.4"/><path d="M14 19.1v2.6"/>',
    hash: '<text x="12" y="12.6" text-anchor="middle" dominant-baseline="central" font-family="Arial, Helvetica, sans-serif" font-size="13" font-weight="700" letter-spacing="1.6" fill="currentColor" stroke="none">123</text>',
    ops: '<text x="5" y="9" text-anchor="middle" dominant-baseline="central" font-family="Arial, Helvetica, sans-serif" font-size="15" font-weight="700" fill="currentColor" stroke="none">×</text>' +
         '<text x="19" y="9" text-anchor="middle" dominant-baseline="central" font-family="Arial, Helvetica, sans-serif" font-size="15" font-weight="700" fill="currentColor" stroke="none">−</text>' +
         '<text x="12" y="20" text-anchor="middle" dominant-baseline="central" font-family="Arial, Helvetica, sans-serif" font-size="15" font-weight="700" fill="currentColor" stroke="none">+</text>',
    grid: '<rect x="4" y="4" width="7" height="7" rx="1.2"/><rect x="13" y="4" width="7" height="7" rx="1.2"/><rect x="4" y="13" width="7" height="7" rx="1.2"/><rect x="13" y="13" width="7" height="7" rx="1.2"/>',
    ruler: '<rect x="3.5" y="7" width="17" height="10" rx="1.4" transform="rotate(0 12 12)"/><path d="M7 7v3M10.5 7v2M14 7v3M17.5 7v2"/>',
    shape: '<path d="M12 4l3 5H9l3-5z"/><circle cx="7" cy="16" r="3.2"/><rect x="13.5" y="12.5" width="7" height="7" rx="1.2"/>',
    bulb: '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>'
  };

  function svgIcon(key) {
    var inner = ICONS[key] || ICONS.check;
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' + inner + '</svg>';
  }

  function el(tag, className) {
    var e = document.createElement(tag);
    if (className) e.className = className;
    return e;
  }

  function renderBranch(branchKey, branch, host) {
    var section = el("section", "section defis-branch");
    section.id = "defis-" + branchKey;
    var wrap = el("div", "wrap");

    var title = el("h2", "section-title");
    title.innerHTML = '<span class="spark">✦</span> ' + branch.label;
    wrap.appendChild(title);

    var grid = el("div", "card-grid defis-grid");

    branch.subjects.forEach(function (subject) {
      var isReady = subject.status === "disponible";
      var tile = el(isReady ? "a" : "div", "card defis-tile" + (isReady ? "" : " defis-tile-soon"));
      if (isReady) tile.href = "defis-" + subject.id + ".html";

      var icon = el("div", "card-icon icon-" + subject.color);
      icon.innerHTML = svgIcon(subject.icon);
      tile.appendChild(icon);

      var h3 = el("h3");
      h3.textContent = subject.name;
      if (!isReady) {
        var badge = el("span", "badge-soon");
        badge.textContent = "Bientôt";
        h3.appendChild(badge);
      }
      tile.appendChild(h3);

      var p = el("p");
      p.textContent = subject.tagline;
      tile.appendChild(p);

      if (!isReady && subject.note) {
        var note = el("p", "defis-tile-note");
        note.textContent = subject.note;
        tile.appendChild(note);
      }

      grid.appendChild(tile);
    });

    wrap.appendChild(grid);
    section.appendChild(wrap);
    host.appendChild(section);
  }

  document.addEventListener("DOMContentLoaded", function () {
    var host = document.getElementById("defis-content");
    if (!host || !window.DEFIS_DATA) return;
    renderBranch("francais", window.DEFIS_DATA.francais, host);
    renderBranch("mathematiques", window.DEFIS_DATA.mathematiques, host);
  });
})();
