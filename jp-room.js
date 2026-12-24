/* Jeopardy game rooms: links the shared screen with a host phone and buzzers through Firestore (rules in firestore.rules).

     rooms/{code}                     { owner, createdAt, state }   what every phone may see; only the shared screen writes it
     rooms/{code}/players/{uid}       { name, team, at }            one per buzzer; team -1 = one device shared by all teams
     rooms/{code}/buzz/{round}_{uid}  { uid, name, team, round, at } the rules refuse it unless buzzing is open for that team
     rooms/{code}/host/{key}          { state }                     adds the answer; readable only by a phone that knows the key
     rooms/{code}/host/{key}/taps/{}  { t, step, at, i?, c?, r? }   buttons pressed on the host phone

   Phones sign in anonymously, in a Firebase app of their own, so this never touches the Google sign-in in cloud.js. */
const FB = "13.4.0", SAVED = "sm-jp-room";
const LETTERS = "BCDFGHJKMNPQRSTVWXZ";   // no vowels, so no accidental words, and no L, which is easy to misread
const pick = (abc, n) => Array.from(crypto.getRandomValues(new Uint32Array(n)), x => abc[x % abc.length]).join("");
const offline = () => Object.assign(new Error("No connection"), { code: "offline" });
const within = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(offline()), ms))]);

let linked = null;
function link() {
  return linked ||= (async () => {
    const cfg = window.SM_FIREBASE_CONFIG;
    if (!cfg || !cfg.apiKey) throw new Error("No Firebase settings");
    const base = `https://www.gstatic.com/firebasejs/${FB}/`;
    const [{ initializeApp }, A, F] = await Promise.all(["app", "auth", "firestore"].map(m => import(`${base}firebase-${m}.js`)))
      .catch(() => { throw offline(); });
    const app = initializeApp(cfg, "jeopardy"), auth = A.getAuth(app), db = F.getFirestore(app);
    await auth.authStateReady();
    if (!auth.currentUser) await A.signInAnonymously(auth).catch(e => { throw e.code === "auth/network-request-failed" ? offline() : e; });
    return { F, db, uid: auth.currentUser.uid };
  })().catch(e => { linked = null; throw e; });
}

/* ---------- the shared screen ---------- */
export async function openRoom({ onBuzz, onHostTap, onPlayers, onError }) {
  const { F, db, uid } = await within(link(), 15000);
  let code = null, key = null;
  try { const s = JSON.parse(sessionStorage.getItem(SAVED)); if (s && s.uid === uid) ({ code, key } = s); } catch (e) {}
  if (code) {
    const old = await within(F.getDoc(F.doc(db, "rooms", code)), 10000).catch(() => null);
    if (!old || !old.exists() || old.data().owner !== uid) code = null;
  }
  for (let tries = 1; !code; tries++) {
    const c = pick(LETTERS, 5);
    try { await within(F.setDoc(F.doc(db, "rooms", c), { owner: uid, createdAt: F.serverTimestamp(), state: {} }), 10000); code = c; key = pick(LETTERS + LETTERS.toLowerCase(), 28); }
    catch (e) { if (tries === 3 || e.code === "offline") throw e; }   // refused: someone else has that code, so try another
  }
  try { sessionStorage.setItem(SAVED, JSON.stringify({ code, key, uid })); } catch (e) {}

  const room = F.doc(db, "rooms", code), host = F.doc(room, "host", key), players = F.collection(room, "players");
  const gone = d => F.deleteDoc(d.ref).catch(() => {});
  let lastSent = "", closed = false, firstTaps = true, ids = [];
  const fail = e => { if (!closed) { console.warn("Jeopardy room", e); onError(e); } };
  const subs = [
    F.onSnapshot(players, s => { ids = s.docs; onPlayers(s.docs.map(d => d.data({ serverTimestamps: "estimate" })).sort((a, b) => a.at - b.at)); }, fail),
    F.onSnapshot(F.collection(room, "buzz"), s => s.docChanges().forEach(ch => {
      if (ch.type !== "added") return;
      const b = ch.doc.data(); onBuzz({ ...b, at: b.at ? b.at.toMillis() : Infinity }); gone(ch.doc);
    }), fail),
    F.onSnapshot(F.query(F.collection(host, "taps"), F.orderBy("at")), s => {
      s.docChanges().forEach(ch => { if (ch.type !== "added") return; const c = ch.doc.data(); if (!firstTaps || c.t === "hello") onHostTap(c); gone(ch.doc); });
      firstTaps = false;
    }, fail),
  ];
  return {
    code, key,
    publish(pub, forHost) {
      const now = JSON.stringify([pub, forHost]); if (now === lastSent || closed) return; lastSent = now;
      const b = F.writeBatch(db); b.update(room, { state: pub }); b.set(host, { state: forHost }); b.commit().catch(fail);
    },
    close() {
      closed = true; subs.forEach(u => u());
      try { sessionStorage.removeItem(SAVED); } catch (e) {}
      const b = F.writeBatch(db); ids.forEach(d => b.delete(d.ref)); b.delete(host); b.delete(room); b.commit().catch(() => {});
    },
  };
}

/* ---------- a phone ---------- */
export async function joinRoom(code, key, { onState, onGone }) {
  const { F, db, uid } = await within(link(), 15000);
  const room = F.doc(db, "rooms", code), watch = key ? F.doc(room, "host", key) : room;
  await new Promise((ok, no) => {
    let first = true;
    const stop = setTimeout(() => no(offline()), 15000);
    F.onSnapshot(watch, s => {
      if (!s.exists() && s.metadata.fromCache) return;
      clearTimeout(stop);
      const st = s.exists() ? s.data().state : null;
      if (first) { first = false; if (!st) { no(Object.assign(new Error("No such game"), { code: "no-room" })); return; } ok(); }
      if (st) onState(st); else onGone();
    }, e => { clearTimeout(stop); if (first) { first = false; no(e); } else onGone(); });
  });
  return {
    uid,
    sit: (name, team) => F.setDoc(F.doc(room, "players", uid), { name, team, at: F.serverTimestamp() }),
    leave: () => F.deleteDoc(F.doc(room, "players", uid)).catch(() => {}),
    buzz: (round, team, name) => F.setDoc(F.doc(room, "buzz", `${round}_${uid}`), { uid, name, team, round, at: F.serverTimestamp() }),
    tap: (t, step, extra) => F.addDoc(F.collection(F.doc(room, "host", key), "taps"), { t, step, ...extra, at: F.serverTimestamp() }),
  };
}
