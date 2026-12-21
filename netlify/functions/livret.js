/* Les Gracieux — Défi des livrets : codes secrets et meilleurs scores.

   Les scores sont gardés côté serveur (Netlify Blobs, comme le compteur
   de « j'aime »), pour que tous les élèves voient le même top 10.

   Les codes des élèves ne sont PAS écrits ici en clair (le dépôt GitHub
   est public) : on ne garde que leur empreinte (hash SHA-256). La liste
   des vrais codes reste uniquement sur l'ordinateur de l'enseignant.

   GET  /.netlify/functions/livret
        -> { top: [{ slug, score }, ...] }   les 10 meilleurs, rien d'autre

   POST /.netlify/functions/livret  { action: "login", slug, code }
        -> { ok: true, me: {...} }  ou  401 si le code est faux

   POST /.netlify/functions/livret  { action: "score", slug, code, score }
        -> { ok: true, newRecord, me: {...} }

   « me » ne donne la place de l'élève QUE s'il est dans le top 10.
   Sinon, seulement le nombre de points qui lui manquent pour y entrer. */

const crypto = require("crypto");
const blobs = require("@netlify/blobs");

const SEL = "livrets-gracieux:";
const TOP = 10;
const SCORE_MAX = 150; // au-delà, en 2 minutes, ce n'est pas crédible
const HORS_CLASSEMENT = ["test"];

const CODES = {
  "alexandre": "1804340c2b80b3385ff5c3e350f7a49acec96f429369566bbeecb16301c319b8",
  "charlie": "823fb0ad7d37eed1a2c061f12ade1d67d97327261e7a4a2e69192905c66ce922",
  "clara": "267037057475dad3dfcc5c6829dd53e525ecaf72f63560d764002f720be0c05f",
  "daniel": "2a519cbca4a01ba02ecf182f494854faf6061994aca4f9b78f30074416d13010",
  "gabriel": "febe5cfdcc3215d21f9c7a31e89f1ff08ec031c4a67a256ad9523d1396d8cef4",
  "jora": "58e31554832adb34e504ed2ac03c80b32378a558c56c77251fe8df33708ea418",
  "laura": "4b771fe38847c5898755e11e419108e2e6ff1f90188da56e8b69e57f063d5bdd",
  "marc": "84c9b1bf12164ed9730df039688109ed998cea68b5eb9fbd5851eadafffbbca2",
  "mateo": "b442d1d272755fd990245b268851c51c6e223c905b35542635a0f2adb0d72ab5",
  "mathis": "a7aa034d5f895cbe54ef813e9f1d99484613bc322ae2afaae5d7ad76a8de26ad",
  "mattia": "ecf52002a4e97d9fdd90139551037a5ed83b83f7c0d9f14d917c3b4812474003",
  "micaela": "ff00b7935fa28f4062f10ff4a5370a001fc3c3751378d254be5e8ab2b676bc71",
  "rose": "4df1dc4c79131eefa2a483f56a3c9ee09bf45244ca5dd3139ab45e7ca8edfc00",
  "timeo": "7802d3fcfaf92f3b6f059ae681be5a9ea0fd67ca484283d43021113b2bc45449",
  "valeria": "0df1f732b8d1aa393b938487edbbe2cf6e9eef1886d9552360ced9d7e3957587",
  "test": "517dea82d65495b7406bc7119a07d9865fd0b814ce608e64d608873a97188369"
};

const HEADERS = {
  "Content-Type": "application/json",
  "Cache-Control": "no-store"
};

function reply(status, data) {
  return { statusCode: status, headers: HEADERS, body: JSON.stringify(data) };
}

function normalize(code) {
  return String(code || "")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toUpperCase().replace(/[^A-Z0-9]/g, "");
}

function codeOk(slug, code) {
  const expected = CODES[slug];
  if (!expected) return false;
  const got = crypto.createHash("sha256").update(SEL + slug + ":" + normalize(code)).digest("hex");
  return crypto.timingSafeEqual(Buffer.from(got), Buffer.from(expected));
}

async function readAll(store) {
  const list = await store.list({ prefix: "best/" });
  const all = [];
  for (const item of list.blobs) {
    const data = await store.get(item.key, { type: "json" });
    if (data && typeof data.best === "number") {
      all.push({ slug: item.key.slice(5), best: data.best, at: data.at || "", last: data.last });
    }
  }
  return all;
}

function ranking(all) {
  return all
    .filter(e => !HORS_CLASSEMENT.includes(e.slug) && e.best > 0)
    .sort((a, b) => b.best - a.best || String(a.at).localeCompare(String(b.at)));
}

function meFrom(all, slug) {
  const mine = all.find(e => e.slug === slug);
  const best = mine ? mine.best : 0;
  const last = mine && typeof mine.last === "number" ? mine.last : null;
  const ranked = ranking(all);
  const idx = ranked.findIndex(e => e.slug === slug);
  if (idx >= 0 && idx < TOP) return { best, last, inTop: true, rank: idx + 1 };
  let missing = 0;
  if (ranked.length >= TOP) missing = Math.max(1, ranked[TOP - 1].best - best + 1);
  else missing = best > 0 ? 0 : 1;
  return { best, last, inTop: false, missing };
}

exports.handler = async function (event) {
  try { if (blobs.connectLambda) blobs.connectLambda(event); } catch (e) { /* mode classique */ }
  const store = blobs.getStore("livrets");

  if (event.httpMethod === "GET") {
    const top = ranking(await readAll(store)).slice(0, TOP).map(e => ({ slug: e.slug, score: e.best }));
    return reply(200, { top });
  }

  if (event.httpMethod !== "POST") return reply(405, { error: "Méthode non supportée." });

  let p;
  try { p = JSON.parse(event.body || "{}"); } catch (e) { return reply(400, { error: "Requête invalide." }); }

  const slug = String(p.slug || "");
  if (!codeOk(slug, p.code)) return reply(401, { error: "Code incorrect." });

  if (p.action === "login") {
    return reply(200, { ok: true, me: meFrom(await readAll(store), slug) });
  }

  if (p.action === "score") {
    const score = Number(p.score);
    if (!Number.isInteger(score) || score < 0 || score > SCORE_MAX) {
      return reply(400, { error: "Score invalide." });
    }
    const key = "best/" + slug;
    const old = (await store.get(key, { type: "json" })) || { best: 0 };
    const newRecord = score > (old.best || 0);
    const data = {
      best: newRecord ? score : old.best,
      at: newRecord ? new Date().toISOString() : old.at,
      last: score
    };
    await store.setJSON(key, data);
    const all = await readAll(store);
    return reply(200, { ok: true, newRecord, me: meFrom(all, slug) });
  }

  return reply(400, { error: "Action inconnue." });
};
