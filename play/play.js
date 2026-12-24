/* A phone in a Jeopardy game. #CODE makes it a buzzer; #CODE.KEY (from the host's QR code) makes it the host's private view.
   The shared screen runs the game (games.js); this page only shows its state and sends taps. */
import { joinRoom } from "../jp-room.js";
const app = document.getElementById("app");
const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
const btn = (cls, txt, fn) => { const b = el("button", cls, txt); b.type = "button"; b.addEventListener("click", fn); return b; };
const show = (...kids) => app.replaceChildren(...kids.filter(Boolean));
const list = n => n.length < 2 ? n.join("") : n.slice(0, -1).join(", ") + " and " + n.at(-1);

let room = null, S = null, code = "", key = "", me = null, sent = "", sentTeam = -1, over = false, busyStep = "", helloBoot = "", turning = false;

/* Keep the screen on while playing, where the browser allows it. */
let wake = null;
async function stayAwake() { try { if (navigator.wakeLock && !document.hidden) wake = await navigator.wakeLock.request("screen"); } catch (e) {} }
document.addEventListener("visibilitychange", () => { if (!document.hidden && room) stayAwake(); });

/* ---------- getting in ---------- */
function askCode(msg) {
  const f = el("form", "stack"), lab = el("label", null, "Game code"), i = el("input", "code");
  i.maxLength = 5; i.autocomplete = "off"; i.spellcheck = false; i.setAttribute("autocapitalize", "characters"); i.value = code;
  lab.append(i); const go = el("button", "b sun big", "Join");
  f.append(lab, go);
  f.addEventListener("submit", e => { e.preventDefault(); const c = i.value.toUpperCase().replace(/[^A-Z]/g, ""); if (c.length === 5) enter(c, ""); else i.focus(); });
  show(el("h1", null, "Join the Jeopardy game"), el("p", "soft", "The code is on the big screen, under “Phones”."), msg && el("p", "err", msg), f);
}
async function enter(c, k) {
  code = c; key = k; show(el("p", "mid", "Joining…"));
  try { history.replaceState(null, "", "#" + c + (k ? "." + k : "")); } catch (e) {}
  try {
    room = await joinRoom(c, k, { onState: s => { S = s; if (room) draw(); }, onGone: () => { over = true; draw(); } });
  } catch (e) {
    console.warn(e);
    const m = e.code === "no-room" ? (k ? "This host link has expired. Scan the host code on the big screen again." : "No game has that code. Check the big screen and try again.")
      : e.code === "offline" ? "Couldn't connect. Check your internet and try again." : "Couldn't join the game. Please try again.";
    if (k) show(el("h1", null, "Host phone"), el("p", "err", m), btn("b sun", "Try again", () => location.reload())); else askCode(m);
    return;
  }
  stayAwake();
  if (!k) { try { me = JSON.parse(sessionStorage.getItem("jp-me-" + c)); } catch (e) {} if (me) room.sit(me.name, me.team).catch(() => {}); }
  draw();
}

function draw() {
  if (over) { show(el("p", "mid", "This game has ended. Thanks for playing!")); return; }
  if (!S || !S.step) { show(el("p", "mid", "Waiting for the big screen…")); return; }
  if (key) drawHost(); else if (!me) drawJoin(); else drawBuzzer();
}

/* ---------- buzzer ---------- */
let joinName = null;
function drawJoin() {
  const old = app.querySelector("#nm"), focused = old && document.activeElement === old;
  let saved = ""; try { saved = localStorage.getItem("jp-name") || ""; } catch (e) {}
  const lab = el("label", null, "Your name"), i = el("input"); i.id = "nm"; i.maxLength = 24; i.autocomplete = "off"; i.value = joinName ?? saved;
  i.addEventListener("input", () => { joinName = i.value; }); lab.append(i);
  const sit = team => {
    const name = i.value.trim() || (team < 0 ? "Shared device" : S.teams[team].name.slice(0, 24));
    me = { name, team }; try { localStorage.setItem("jp-name", i.value.trim()); sessionStorage.setItem("jp-me-" + code, JSON.stringify(me)); } catch (e) {}
    room.sit(name, team).catch(() => {}); draw();
  };
  const teams = el("div", "stack"); S.teams.forEach((t, k) => teams.append(btn("b sun big", t.name, () => sit(k))));
  show(el("h1", null, "You're in!"), lab, el("h2", null, "Which team are you on?"), teams,
    S.teams.length > 1 && btn("b line", "Share this device: a buzzer for every team", () => sit(-1)));
  if (focused) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); }
}
function press(team) {
  if (S.phase !== "hands" || S.missed.includes(team) || sent === S.round) return;
  const round = sent = S.round; sentTeam = team;
  if (navigator.vibrate) navigator.vibrate(60);
  room.buzz(round, team, me.team < 0 ? S.teams[team].name.slice(0, 24) : me.name).catch(() => {});
  setTimeout(() => { if (sent === round && S.phase === "hands" && S.round === round) { sent = ""; draw(); } }, 4000);   // it never got through: let them try again
  draw();
}
function drawBuzzer() {
  const mine = me.team < 0 ? S.teams.map((_, k) => k) : [me.team];
  if (mine.some(k => !S.teams[k])) { me = null; drawJoin(); return; }
  const many = mine.length > 1, name = k => S.teams[k].name, up = S.phase === "answer";
  const who = up ? (S.by && S.by !== name(S.answering) ? `${S.by} (${name(S.answering)})` : name(S.answering)) : "";
  const status = { setup: "Waiting for the game to start", board: `${name(S.control)} picks the next square`, dd: `Daily Double for ${name(S.control)}!`,
    read: "Listen to the clue…", hands: "Buzz in if you know it!", answer: S.dd ? `Daily Double: ${who} is answering` : `${who} buzzed first`,
    done: S.result === "right" ? `${name(S.answering)} got it!` : "Look at the big screen for the answer", over: "Game over!" }[S.phase] || "";
  const pads = el("div", "buzzers" + (many ? " many" : ""));
  mine.forEach(k => {
    const b = el("button", "buzz"), open = S.phase === "hands", missed = S.missed.includes(k), pre = many ? name(k) + ": " : ""; b.type = "button";
    if (open && missed) b.textContent = pre + "you already tried this one";
    else if (open && sent === S.round) { b.textContent = sentTeam === k ? pre + "Buzzed!" : name(k); if (sentTeam === k) b.classList.add("sent"); }
    else if (open) { b.classList.add("go"); b.textContent = many ? name(k) : "BUZZ!"; }
    else if (up && S.answering === k) { b.classList.add("me"); b.textContent = pre + (many || S.dd || S.by === me.name ? "say your answer!" : "your team is up!"); }
    else b.textContent = many ? name(k) : S.phase === "read" ? "Get ready…" : "Wait for a clue";
    if (!many) b.textContent = b.textContent.charAt(0).toUpperCase() + b.textContent.slice(1);
    b.disabled = !(open && !missed && sent !== S.round);
    b.addEventListener("pointerdown", e => { e.preventDefault(); press(k); });
    b.addEventListener("click", () => press(k));   // keyboards and screen readers
    pads.append(b);
  });
  const foot = el("div", "foot");
  foot.append(el("span", null, many ? "Shared by all teams" : `${me.name} · ${name(me.team)}`), btn("", "Change team", () => { me = null; try { sessionStorage.removeItem("jp-me-" + code); } catch (e) {} room.leave(); draw(); }));
  show(scores(), el("p", "say", status), pads, foot);
}
function scores(tap) {
  const box = el("div", "scores");
  S.teams.forEach((t, k) => {
    const c = el(tap ? "button" : "div", "sc" + (S.phase !== "setup" && S.control === k ? " ctrl" : ""), t.name); c.append(el("b", null, String(t.score)));
    if (tap) { c.type = "button"; c.addEventListener("click", () => tap(k)); }
    box.append(c);
  });
  return box;
}

/* ---------- host ---------- */
function tap(t, extra) {
  if (busyStep === S.step) return;
  const step = busyStep = S.step; draw();
  room.tap(t, step, extra).catch(() => {});
  setTimeout(() => { if (busyStep === step) { busyStep = ""; draw(); } }, 4000);
}
function drawHost() {
  if (helloBoot !== S.boot) { helloBoot = S.boot; room.tap("hello", S.step).catch(() => {}); }
  const name = k => S.teams[k].name, out = [scores(turning && S.phase === "board" ? k => { turning = false; tap("turn", { i: k }); } : null)], add = (...x) => out.push(...x.filter(Boolean));
  const clue = (label = "Answer (only you can see this)") => { add(el("div", "cat", `${S.cat} · ${S.val}${S.dd ? " · Daily Double" : ""}`), el("p", "clue", S.q.replace(/_{4,}/g, "____")));
    const a = el("div", "ans"); a.append(el("small", null, label), el("b", null, S.a)); add(a); };
  const nobody = txt => btn("b line", txt, () => tap("none"));
  if (S.phase !== "board") turning = false;

  if (S.phase === "setup") {
    const g = el("div", "stack"); S.teams.forEach((t, k) => g.append(btn("b sun big", t.name, () => tap("start", { i: k }))));
    if (S.teams.length > 1) g.append(btn("b line", "🎲 Pick for us", () => tap("start")));
    add(el("h1", null, "You're the host"), el("p", "soft", "Name the teams on the big screen. When everyone is ready, tap the team that goes first."), g);
  } else if (S.phase === "board") {
    add(el("p", "say", turning ? "Tap the team that should pick next" : `${name(S.control)}, pick a square!`));
    const b = el("div", "board"); S.cats.forEach(c => b.append(el("div", null, c)));
    for (let r = 0; r < 5; r++) S.used.forEach((col, c) => { const x = btn("", String((r + 1) * 100), () => tap("pick", { c, r })); x.disabled = col[r] === "1"; x.setAttribute("aria-label", `${S.cats[c]} for ${(r + 1) * 100}`); b.append(x); });
    add(b);
    const row = el("div", "two"), u = btn("b line", "↶ Undo last score", () => tap("undo")); u.disabled = !S.undo;
    row.append(u); if (S.teams.length > 1) row.append(btn("b line", turning ? "Never mind" : "Change whose turn", () => { turning = !turning; draw(); })); add(row);
  } else if (S.phase === "dd") {
    add(el("h1", null, "🎁 Daily Double!"), el("p", "soft", `Only ${name(S.control)} answers. It's worth ${S.val}.`), btn("b sun big", "Show the clue", () => tap("dd")));
  } else if (S.phase === "read") {
    clue(); add(btn("b sun big", "🔔 Open the buzzers", () => tap("open")), nobody("Skip this clue"));
  } else if (S.phase === "hands") {
    clue(); add(el("p", "say", "Waiting for a buzz…"));
    const g = el("div", "two"); S.teams.forEach((t, k) => { if (!S.missed.includes(k)) g.append(btn("b line", "✋ " + t.name, () => tap("hand", { i: k }))); });
    add(g, nobody("Nobody knows it"));
  } else if (S.phase === "answer") {
    const t = name(S.answering); add(el("p", "say", `🗣️ ${S.by && S.by !== t ? `${S.by} for ${t}` : t}`)); clue();
    const g = el("div", "two"); g.append(btn("b good big", `✓ Right +${S.val}`, () => tap("right")), btn("b bad big", S.minus ? `✗ Wrong −${S.val}` : "✗ Wrong", () => tap("wrong"))); add(g);
    if (!S.dd) add(btn("b line", "Oops, wrong team", () => tap("back")));
  } else if (S.phase === "done") {
    add(el("p", "say", S.result === "right" ? `✓ ${name(S.answering)} got it!` : "No one got this one")); clue("Answer"); add(btn("b sun big", "Back to the board", () => tap("next")));
  } else if (S.phase === "over") {
    const best = Math.max(...S.teams.map(t => t.score)), w = S.teams.filter(t => t.score === best).map(t => t.name), u = btn("b line", "↶ Undo last score", () => tap("undo")); u.disabled = !S.undo;
    add(el("h1", null, best > 0 ? `🎉 ${list(w)} win${w.length > 1 ? "" : "s"}!` : "Game over!"), btn("b sun big", "New board", () => tap("new")), u);
  }
  const foot = el("div", "foot"); foot.append(el("span", null, "Host phone · keep this screen to yourself")); add(foot);
  show(...out);
  if (busyStep === S.step) app.querySelectorAll("button").forEach(b => { b.disabled = true; });
}

/* ---------- boot ---------- */
function boot() {
  const m = location.hash.slice(1).match(/^([A-Za-z]{5})(?:\.([A-Za-z]{20,}))?$/);
  if (m) enter(m[1].toUpperCase(), m[2] || ""); else askCode();
}
window.addEventListener("hashchange", () => location.reload());
boot();
