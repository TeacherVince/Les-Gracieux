/* Défi des livrets — liste des élèves (affichée par ordre alphabétique).

   Pour ajouter ou retirer un élève : modifier cette liste ET la liste des
   empreintes de codes dans netlify/functions/livret.js (même « slug »).

   Pictos d'extraterrestres : une image par élève dans le dossier aliens/,
   au nom du slug (ex. aliens/timeo.png). Un élève marqué image: false
   (ou toute la liste si la ligne ci-dessous passe à false) reçoit un
   petit extraterrestre dessiné automatiquement. */

window.LIVRETS_ALIEN_IMAGES = true;

window.LIVRETS_ELEVES = [
  { slug: "alexandre", name: "Alexandre" },
  { slug: "charlie",   name: "Charlie" },
  { slug: "clara",     name: "Clara" },
  { slug: "daniel",    name: "Daniel" },
  { slug: "gabriel",   name: "Gabriel" },
  { slug: "jora",      name: "Jora" },
  { slug: "laura",     name: "Laura" },
  { slug: "marc",      name: "Marc" },
  { slug: "mateo",     name: "Mateo" },
  { slug: "mathis",    name: "Mathis" },
  { slug: "mattia",    name: "Mattia" },
  { slug: "micaela",   name: "Micaela" },
  { slug: "rose",      name: "Rose" },
  { slug: "timeo",     name: "Timéo" },
  { slug: "valeria",   name: "Valeria" },
  { slug: "test",      name: "Élève test", horsClassement: true, image: false }
];
