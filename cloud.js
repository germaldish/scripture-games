/* Cloud save: optional Google sign-in that syncs "I know it" marks and added verses through Firebase.
   The page works the same without it. This file does nothing until cloud-config.js holds a Firebase config.

   Firestore layout (one tree per signed-in user; rules in firestore.rules only let a user touch their own tree):
     users/{uid}                  { name, createdAt, lastSeen }            profile
     users/{uid}/data/progress    { known: {passageId: ms}, custom: [...], updatedAt }
   Later features get their own collection under users/{uid}, for example users/{uid}/notes/{noteId}.

   The page exposes window.SM (see page.html): getStore(), setStore(store), useKey(localStorageKey), onChange. */
const FB = "13.4.0";
const cfg = window.SM_FIREBASE_CONFIG;
const box = document.getElementById("account");

if (cfg && cfg.apiKey && box && window.SM) start().catch(err => { console.warn("Cloud save unavailable", err); });

async function start() {
  const base = `https://www.gstatic.com/firebasejs/${FB}/`;
  const [{ initializeApp }, A, F] = await Promise.all([
    import(base + "firebase-app.js"), import(base + "firebase-auth.js"), import(base + "firebase-firestore.js"),
  ]);
  const app = initializeApp(cfg);
  const auth = A.getAuth(app);
  let db;
  try { db = F.initializeFirestore(app, { localCache: F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager() }) }); }
  catch (e) { db = F.getFirestore(app); }

  const SM = window.SM;
  const DEVICE_KEY = "sm-progress";
  let unsub = null, ref = null, last = null, deleteArmed = false;

  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const norm = s => ({ known: { ...(s && s.known) }, custom: [...((s && s.custom) || [])] });
  const deviceStore = () => { try { return norm(JSON.parse(localStorage.getItem(DEVICE_KEY))); } catch (e) { return norm(null); } };
  const same = (a, b) => JSON.stringify(norm(a)) === JSON.stringify(norm(b));
  const msg = t => { const m = box.querySelector(".acct-msg"); if (m) m.textContent = t || ""; };

  /* ---------- UI ---------- */
  function drawSignedOut() {
    box.replaceChildren();
    const b = el("button", "acct-btn", "Sign in with Google to save progress");
    b.addEventListener("click", async () => {
      msg("");
      try { await A.signInWithPopup(auth, new A.GoogleAuthProvider()); }
      catch (e) {
        if (e && e.code === "auth/popup-closed-by-user") return;
        msg(e && e.code === "auth/popup-blocked" ? "Your browser blocked the sign-in window. Allow pop-ups for this site and try again." : "Sign-in didn't work. Please try again.");
      }
    });
    box.append(b, el("span", "acct-msg"));
    box.hidden = false;
  }
  function drawSignedIn(user) {
    box.replaceChildren();
    const who = el("span", "acct-who", "Saving to " + (user.displayName || user.email || "your account"));
    const out = el("button", "acct-link", "Sign out");
    out.addEventListener("click", () => A.signOut(auth));
    const del = el("button", "acct-link", "Delete cloud data");
    del.addEventListener("click", async () => {
      if (!deleteArmed) { deleteArmed = true; del.textContent = "Tap again to delete"; setTimeout(() => { deleteArmed = false; del.textContent = "Delete cloud data"; }, 5000); return; }
      try {
        if (unsub) { unsub(); unsub = null; }
        await F.deleteDoc(ref);
        await F.deleteDoc(F.doc(db, "users", user.uid));
        try { localStorage.removeItem("sm-progress-" + user.uid); } catch (e) {}
        await A.signOut(auth);
      } catch (e) { msg("Couldn't delete right now. Check your connection and try again."); }
    });
    box.append(who, out, del, el("span", "acct-msg"));
    box.hidden = false;
  }
  function askMerge(n, yes, no) {
    const bar = el("div", "acct-merge");
    bar.append(el("span", null, `This device has ${n} mark${n === 1 ? "" : "s"} or verse${n === 1 ? "" : "s"} that aren't in your account yet. Add them?`));
    const y = el("button", "acct-btn", "Add them"), x = el("button", "acct-link", "No thanks");
    y.addEventListener("click", () => { bar.remove(); yes(); });
    x.addEventListener("click", () => { bar.remove(); no(); });
    bar.append(y, x);
    box.append(bar);
  }

  /* ---------- sync ---------- */
  // Local edits go up as field-level updates, so marks made on two devices at once don't overwrite each other.
  function push(store) {
    if (!ref) return;
    const prev = last || norm(null), next = norm(store), args = [];
    for (const id in next.known) if (prev.known[id] !== next.known[id]) args.push(new F.FieldPath("known", id), next.known[id]);
    for (const id in prev.known) if (!(id in next.known)) args.push(new F.FieldPath("known", id), F.deleteField());
    if (JSON.stringify(prev.custom) !== JSON.stringify(next.custom)) args.push("custom", next.custom);
    last = next;
    if (!args.length) return;
    F.updateDoc(ref, "updatedAt", F.serverTimestamp(), ...args)
      .catch(() => F.setDoc(ref, { known: next.known, custom: next.custom, updatedAt: F.serverTimestamp() }, { merge: true }));
  }

  async function signedIn(user) {
    drawSignedIn(user);
    ref = F.doc(db, "users", user.uid, "data", "progress");
    F.setDoc(F.doc(db, "users", user.uid), { name: user.displayName || "", lastSeen: F.serverTimestamp() }, { merge: true }).catch(() => {});

    let cloud;
    try { const snap = await F.getDoc(ref); cloud = snap.exists() ? norm(snap.data()) : null; }
    catch (e) { msg("Couldn't reach your saved progress. Showing this device's copy for now."); cloud = null; }
    if (!cloud) {
      cloud = norm(null);
      await F.setDoc(ref, { known: {}, custom: [], updatedAt: F.serverTimestamp() }, { merge: true }).catch(() => {});
      await F.setDoc(F.doc(db, "users", user.uid), { createdAt: F.serverTimestamp() }, { merge: true }).catch(() => {});
    }

    // Marks made on this device before signing in: offer to add them to the account (shared family devices may say no).
    const dev = deviceStore();
    const newKnown = Object.keys(dev.known).filter(id => !(id in cloud.known));
    const ids = new Set(cloud.custom.map(c => c.id));
    const newCustom = dev.custom.filter(c => !ids.has(c.id));
    const extra = newKnown.length + newCustom.length;

    SM.useKey("sm-progress-" + user.uid);
    last = norm(cloud);
    SM.setStore(cloud);
    SM.onChange = push;

    if (extra && localStorage.getItem("sm-merged-" + user.uid) !== "1") {
      askMerge(extra, () => {
        const s = norm(SM.getStore());
        for (const id of newKnown) s.known[id] = dev.known[id];
        s.custom.push(...newCustom);
        SM.setStore(s); push(s);
        try { localStorage.setItem("sm-merged-" + user.uid, "1"); } catch (e) {}
      }, () => { try { localStorage.setItem("sm-merged-" + user.uid, "1"); } catch (e) {} });
    }

    // Live updates from the user's other devices.
    unsub = F.onSnapshot(ref, snap => {
      if (!snap.exists() || snap.metadata.hasPendingWrites) return;
      const s = norm(snap.data());
      last = norm(s);
      if (!same(s, SM.getStore())) SM.setStore(s);
    }, () => {});
  }

  function signedOut() {
    if (unsub) { unsub(); unsub = null; }
    ref = null; last = null;
    SM.onChange = null;
    SM.useKey(DEVICE_KEY);
    SM.setStore(deviceStore());
    drawSignedOut();
  }

  A.onAuthStateChanged(auth, u => { if (u) signedIn(u); else signedOut(); });
}
