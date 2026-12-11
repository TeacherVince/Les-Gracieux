/* Les Gracieux — génère les deux blocs "Informations de la semaine" et
   "Devoirs" de la page d'accueil à partir de cette-semaine.js. Le titre
   "Semaine du ... au ..." est calculé automatiquement à partir de la
   date du jour (lundi-vendredi de la semaine en cours) : rien à
   modifier manuellement pour ça. */

(function () {
  "use strict";

  var MOIS_FR = [
    "janvier", "février", "mars", "avril", "mai", "juin",
    "juillet", "août", "septembre", "octobre", "novembre", "décembre"
  ];

  var JOURS = [
    { key: "mardi", label: "Mardi" },
    { key: "mercredi", label: "Mercredi" },
    { key: "jeudi", label: "Jeudi" },
    { key: "vendredi", label: "Vendredi" }
  ];

  // Calcule "Semaine du 10 au 14 août 2026" (ou "du 31 août au
  // 4 septembre 2026" si la semaine chevauche deux mois) à partir de
  // la date du jour, en prenant le lundi et le vendredi de la semaine
  // en cours (le week-end reste rattaché à la semaine qui vient de
  // se terminer).
  function computeWeekLabel() {
    var today = new Date();
    var day = today.getDay(); // 0 = dimanche ... 6 = samedi
    var diffToMonday = day === 0 ? -6 : 1 - day;
    var monday = new Date(today);
    monday.setDate(today.getDate() + diffToMonday);
    var friday = new Date(monday);
    friday.setDate(monday.getDate() + 4);

    var dM = monday.getDate(), mM = monday.getMonth(), yM = monday.getFullYear();
    var dF = friday.getDate(), mF = friday.getMonth(), yF = friday.getFullYear();

    if (yM !== yF) {
      return "Semaine du " + dM + " " + MOIS_FR[mM] + " " + yM + " au " + dF + " " + MOIS_FR[mF] + " " + yF;
    }
    if (mM !== mF) {
      return "Semaine du " + dM + " " + MOIS_FR[mM] + " au " + dF + " " + MOIS_FR[mF] + " " + yF;
    }
    return "Semaine du " + dM + " au " + dF + " " + MOIS_FR[mM] + " " + yF;
  }

  var TYPES = {
    sortie:   { label: "Sorties & événements", icon: "bus", color: "icon-green" },
    divers:   { label: "Nouveauté", icon: "sparkle", color: "icon-blue" },
    defi:     { label: "Défi des élèves", icon: "trophy", color: "icon-violet" },
    materiel: { label: "À prévoir", icon: "bag", color: "icon-gold" },
    info:     { label: "Infos", icon: "info", color: "icon-neutral" }
  };

  var ICONS = {
    bus: '<rect x="3" y="6" width="18" height="11" rx="2"/><path d="M3 12h18"/><circle cx="7.5" cy="19" r="1.5"/><circle cx="16.5" cy="19" r="1.5"/>',
    bag: '<path d="M6 8V6a3 3 0 0 1 3-3h6a3 3 0 0 1 3 3v2"/><rect x="3" y="8" width="18" height="13" rx="2"/><path d="M3 13h18"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 8h.01"/><path d="M11 12h1v5h1"/>',
    trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0V4z"/><path d="M8 6H5a3 3 0 0 0 3 4"/><path d="M16 6h3a3 3 0 0 1-3 4"/><path d="M12 13v4"/><path d="M8 20h8"/>',
    sparkle: '<path d="M12 3v4"/><path d="M12 17v4"/><path d="M3 12h4"/><path d="M17 12h4"/><path d="M5.6 5.6l2.8 2.8"/><path d="M15.6 15.6l2.8 2.8"/><path d="M18.4 5.6l-2.8 2.8"/><path d="M8.4 15.6l-2.8 2.8"/>'
  };

  // Icônes illustrées (viewBox 40x40, couleurs dans style.css, classe .illu).
  // Le type "info" garde son icône simple d'origine.
  var ICONS_ILLU = {
    bus: '<path class="i-b i-bf" d="M20 36S9 24 9 16a11 11 0 0 1 22 0c0 8-11 20-11 20z"/><circle cx="20" cy="16" r="4.2" fill="#d9a95e"/>',
    bag: '<path class="i-g i-gf" d="M20 5a10 10 0 0 0-6 18c1.5 1.3 2 2.5 2 4v1h8v-1c0-1.5.5-2.7 2-4A10 10 0 0 0 20 5z"/><path class="i-b" d="M16.5 32h7M18 36h4"/><path class="i-g" d="M17.5 17l2.5 3 2.5-3M20 20v6"/><path class="i-g" d="M5 9l3 2M35 9l-3 2M3 20h3M34 20h3"/>',
    trophy: '<path class="i-g i-gf" d="M12 6h16v9a8 8 0 0 1-16 0z"/><path class="i-g" d="M12 9H7v3a5 5 0 0 0 5 5M28 9h5v3a5 5 0 0 1-5 5M20 23v6M13 34h14M15 29h10"/>',
    sparkle: '<path class="i-g i-gf" d="M20 4c1.5 9 5 13 15 16-10 3-13.5 7-15 16-1.5-9-5-13-15-16 10-3 13.5-7 15-16z"/><path class="i-b" d="M32 5v5M29.5 7.5h5"/>'
  };

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  function infoItemHtml(item) {
    var meta = TYPES[item.type] || TYPES.info;
    // Chaque ligne du texte (séparée par "\n") devient son propre bloc,
    // avec un léger espace entre elles : plus lisible que de simples
    // retours à la ligne quand une case regroupe 2 informations (ex.
    // piscine + sortie).
    var textHtml = item.text.split("\n").map(function (line) {
      return '<span class="week-item-line">' + escapeHtml(line) + '</span>';
    }).join("");
    if (item.link) {
      // Un lien vers un autre site (ex. le Défi des livrets) s'ouvre
      // dans un nouvel onglet ; un lien vers une page du site, non.
      var external = /^https?:\/\//.test(item.link);
      textHtml = '<a class="week-item-link" href="' + escapeHtml(item.link) + '"' +
        (external ? ' target="_blank" rel="noopener"' : '') + '>' + textHtml + '</a>';
    }
    return (
      '<div class="week-item">' +
        '<span class="week-item-icon ' + meta.color + '">' +
          (ICONS_ILLU[meta.icon]
            ? '<svg class="illu" viewBox="0 0 40 40" aria-hidden="true">' + ICONS_ILLU[meta.icon] + '</svg>'
            : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' + ICONS[meta.icon] + '</svg>') +
        '</span>' +
        '<span class="week-item-body">' +
          '<span class="week-item-label">' + meta.label + '</span>' +
          '<p class="week-item-text">' + textHtml + '</p>' +
        '</span>' +
      '</div>'
    );
  }

  function renderInfoCard(host, infos) {
    var bodyHtml = infos.length
      ? '<div class="week-grid">' + infos.map(infoItemHtml).join("") + '</div>'
      : '<p class="comment-empty">Rien de particulier cette semaine.</p>';

    host.innerHTML =
      '<div class="week-card-header">' +
        '<h2 class="section-title"><span class="spark">✦</span> Informations de la semaine</h2>' +
      '</div>' +
      bodyHtml;
  }

  function devoirDayHtml(jour, items) {
    // Un item peut être soit un simple texte, soit un objet
    // { text: "...", test: true } pour un test/concours à mettre en
    // évidence (même couleur dorée que le cadre "note" plus bas), sans
    // devoir passer par le cadre séparé si ça concerne un jour précis.
    var bodyHtml = items && items.length
      ? '<ul class="devoirs-day-list">' + items.map(function (item) {
          var isObj = item && typeof item === "object";
          var text = isObj ? item.text : item;
          var cls = isObj && item.test ? ' class="is-test"' : '';
          return '<li' + cls + '>' + escapeHtml(text) + '</li>';
        }).join("") + '</ul>'
      : '<p class="devoirs-day-empty">Rien de prévu.</p>';

    return (
      '<div class="devoirs-day">' +
        '<h3 class="devoirs-day-title">' + jour.label + '</h3>' +
        bodyHtml +
      '</div>'
    );
  }

  function renderDevoirsCard(host, devoirs) {
    var gridHtml = '<div class="devoirs-grid">' +
      JOURS.map(function (jour) {
        return devoirDayHtml(jour, (devoirs && devoirs[jour.key]) || []);
      }).join("") +
    '</div>';

    var noteHtml = (devoirs && devoirs.note)
      ? '<p class="devoirs-note">' + escapeHtml(devoirs.note) + '</p>'
      : '';

    var parentNoteHtml = (devoirs && devoirs.parentNote)
      ? '<p class="devoirs-note">' + escapeHtml(devoirs.parentNote) + '</p>'
      : '';

    host.innerHTML =
      '<div class="week-card-header">' +
        '<h2 class="section-title"><span class="spark">✦</span> Devoirs</h2>' +
        '<span class="week-updated">' + escapeHtml(computeWeekLabel()) + '</span>' +
      '</div>' +
      gridHtml +
      noteHtml +
      parentNoteHtml;
  }

  document.addEventListener("DOMContentLoaded", function () {
    var data = window.CETTE_SEMAINE_DATA;
    if (!data) return;

    var infoHost = document.getElementById("week-info-card");
    if (infoHost) renderInfoCard(infoHost, data.infos || []);

    var devoirsHost = document.getElementById("week-devoirs-card");
    if (devoirsHost) renderDevoirsCard(devoirsHost, data.devoirs || {});
  });
})();
