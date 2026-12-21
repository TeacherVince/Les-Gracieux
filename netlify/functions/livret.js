/* Les Gracieux — Défi des livrets : codes secrets et meilleurs scores.

   Les scores sont gardés côté serveur (Netlify Blobs, comme le compteur
   de « j'aime »), pour que tous les élèves voient le même top 10.

   Pas de code secret : l'élève choisit simplement son nom. Seuls les
   élèves de la liste ELEVES ci-dessous sont acceptés.

   GET  /.netlify/functions/livret
        -> { top: [{ slug, score }, ...] }   les 10 meilleurs, rien d'autre

   POST /.netlify/functions/livret  { action: "login", slug }
        -> { ok: true, me: {...} }

   POST /.netlify/functions/livret  { action: "score", slug, score }
        -> { ok: true, newRecord, me: {...} }

   « me » ne donne la place de l'élève QUE s'il est dans le top 10.
   Sinon, seulement le nombre de points qui lui manquent pour y entrer. */

const blobs = require("@netlify/blobs");

const TOP = 10;
const SCORE_MAX = 150; // au-delà, en 2 minutes, ce n'est pas crédible
const HORS_CLASSEMENT = ["test"];

const ELEVES = ["alexandre", "charlie", "clara", "daniel", "gabriel", "jora", "laura", "marc", "mateo", "mathis", "mattia", "micaela", "rose", "timeo", "valeria", "test"];

const HEADERS = {
  "Content-Type": "application/json",
  "Cache-Control": "no-store"
};

function reply(status, data) {
  return { statusCode: status, headers: HEADERS, body: JSON.stringify(data) };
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
  if (!ELEVES.includes(slug)) return reply(400, { error: "Élève inconnu." });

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
