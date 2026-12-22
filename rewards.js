/* Rewards: XP, daily goal, streaks with Shields of Faith, 15 mastery levels and badges.
   Loaded after the page's main script. Uses its globals: SM (store), save, $, el, selectTab, todayISO.

   Everything lives in store.rewards, which saves on this device and syncs through cloud.js when signed in:
     days: { "YYYY-MM-DD": xp earned that day }   streak and total XP are worked out from this
     wins: { game: times finished }                badges come from this
     mk:   { passageId: 1 }                        verses that already paid the "new verse mastered" bonus
     goal: daily XP goal
     rd:   { "yearId|book|chapter|fromVerse": "YYYY-MM-DD" or 0 }   chapters checked off as read (week-plan passages add "|toVerse"; 0 = unchecked
                                                   again; the key stays so the XP is only ever paid once)
     rw:   { "yearId|week": "YYYY-MM-DD" }         weeks whose whole reading was finished (bonus paid once)
   Levels count mastered verses, which are the verses marked "I know it" (store.known). */
(function(){
const LEVELS = [
  { at:0,   icon:"🌱", name:"Seedling",               line:"A little seed of faith is planted. (Alma 32:28)" },
  { at:1,   icon:"🌿", name:"Sprout",                 line:"It is beginning to swell and grow!" },
  { at:3,   icon:"🔍", name:"Seeker",                 line:"Seek, and ye shall find. (Matthew 7:7)" },
  { at:5,   icon:"🪔", name:"Lamp Lighter",           line:"Your lamp has oil and it's burning bright." },
  { at:8,   icon:"🛤️", name:"Iron Rod Holder",        line:"Holding fast to the word of God. (1 Nephi 15:24)" },
  { at:12,  icon:"🏠", name:"Wise Builder",           line:"Building your house upon the rock. (Matthew 7:24)" },
  { at:16,  icon:"🛡️", name:"Stripling Warrior",      line:"You do not doubt. (Alma 56:47–48)" },
  { at:20,  icon:"🧭", name:"Liahona Navigator",      line:"The word points the way. (Alma 37:44)" },
  { at:25,  icon:"🎣", name:"Fisher of Men",          line:"Follow me, and I will make you fishers of men. (Matthew 4:19)" },
  { at:30,  icon:"🗼", name:"Watchman on the Tower",  line:"Standing tall and keeping watch." },
  { at:40,  icon:"🚩", name:"Title of Liberty Bearer",line:"In memory of our God, our religion, and freedom. (Alma 46:12)" },
  { at:50,  icon:"📜", name:"Brass Plates Keeper",    line:"Treasuring the records of the prophets. (1 Nephi 5:21)" },
  { at:65,  icon:"✨", name:"Pillar of Light",         line:"Shining brighter than the noonday sun. (JS—History 1:16)" },
  { at:80,  icon:"💎", name:"Pearl of Great Price",   line:"You found a treasure worth everything. (Matthew 13:46)" },
  { at:100, icon:"👑", name:"Scripture Master",       line:"Treasure up my word. (JS—Matthew 1:37)" },
];
const GOALS = [ { xp:20, name:"Easy" }, { xp:30, name:"Steady" }, { xp:50, name:"Strong" }, { xp:80, name:"Mighty" } ];
const GAMES = ["build","match","search","hang","jeopardy","quiz","vanish"];
const BADGES = [
  { id:"first",    icon:"👣", name:"First Step",          desc:"Earn your first XP",                     test:s=>s.xp>0 },
  { id:"streak3",  icon:"🔥", name:"Kindled",              desc:"Reach a 3-day streak",                   test:s=>s.best>=3 },
  { id:"streak7",  icon:"📅", name:"Week of Faith",        desc:"Reach a 7-day streak",                   test:s=>s.best>=7 },
  { id:"streak30", icon:"🏔️", name:"Steadfast",            desc:"Reach a 30-day streak",                  test:s=>s.best>=30 },
  { id:"streak100",icon:"🏁", name:"Endure to the End",    desc:"Reach a 100-day streak",                 test:s=>s.best>=100 },
  { id:"goal5",    icon:"🎯", name:"Goal Getter",          desc:"Hit your daily goal on 5 days",          test:s=>s.goalDays>=5 },
  { id:"master1",  icon:"📖", name:"First Verse",          desc:"Master your first verse",                test:s=>s.known>=1 },
  { id:"master10", icon:"🏺", name:"Treasured Up",         desc:"Master 10 verses",                       test:s=>s.known>=10 },
  { id:"hang5",    icon:"🪔", name:"Burning Bright",       desc:"Win 5 Hangman puzzles",                  test:s=>w(s,"hang")>=5 },
  { id:"build10",  icon:"🧱", name:"Master Builder",       desc:"Build 10 verses in Verse builder",       test:s=>w(s,"build")>=10 },
  { id:"match5",   icon:"🃏", name:"Match Maker",          desc:"Finish 5 Match games",                   test:s=>w(s,"match")>=5 },
  { id:"search5",  icon:"🔎", name:"Word Detective",       desc:"Finish 5 Word searches",                 test:s=>w(s,"search")>=5 },
  { id:"cross5",   icon:"✏️", name:"Puzzle Solver",        desc:"Solve 5 Crosswords",                     test:s=>w(s,"cross")>=5 },
  { id:"vanish5",  icon:"🌬️", name:"By Heart",             desc:"Hide every word of a verse 5 times",     test:s=>w(s,"vanish")>=5 },
  { id:"quiz10",   icon:"⚡", name:"Quick Draw",           desc:"Play 10 rounds of Which verse?",         test:s=>w(s,"quiz")>=10 },
  { id:"perfect",  icon:"💯", name:"Sharp Sword",          desc:"Get a perfect round in Which verse?",    test:s=>w(s,"quizPerfect")>=1 },
  { id:"jeopardy3",icon:"🎉", name:"Game Night",           desc:"Finish 3 Jeopardy boards",               test:s=>w(s,"jeopardy")>=3 },
  { id:"hunt5",    icon:"🧭", name:"Scripture Sleuth",     desc:"Finish 5 rounds of Scripture hunt",      test:s=>w(s,"hunt")>=5 },
  { id:"lquiz5",   icon:"🕯️", name:"Lesson Learner",       desc:"Finish 5 Lesson quiz rounds",            test:s=>w(s,"lquiz")>=5 },
  { id:"explorer", icon:"🗺️", name:"Explorer",             desc:"Finish every kind of game once",         test:s=>GAMES.every(g=>w(s,g)>=1) },
  { id:"read1",    icon:"📗", name:"Open Book",            desc:"Check off your first chapter",           test:s=>s.read>=1 },
  { id:"read25",   icon:"🍞", name:"Feast upon the Word",  desc:"Read 25 chapters (2 Nephi 32:3)",        test:s=>s.read>=25 },
  { id:"read100",  icon:"📚", name:"Search the Scriptures",desc:"Read 100 chapters (John 5:39)",          test:s=>s.read>=100 },
  { id:"read250",  icon:"🌳", name:"Nourished by the Word",desc:"Read 250 chapters (Moroni 6:4)",         test:s=>s.read>=250 },
  { id:"week1",    icon:"✅", name:"Week Well Read",       desc:"Read every chapter for a week",          test:s=>s.readWeeks>=1 },
  { id:"week4",    icon:"🗓️", name:"Month of Study",       desc:"Finish the reading for 4 weeks",         test:s=>s.readWeeks>=4 },
  { id:"week13",   icon:"🌾", name:"Season of Harvest",    desc:"Finish the reading for 13 weeks",        test:s=>s.readWeeks>=13 },
  { id:"book1",    icon:"📕", name:"Cover to Cover",       desc:"Read every chapter of a book",           test:s=>s.books>=1 },
  { id:"xp1000",   icon:"🌟", name:"A Thousand Points of Light", desc:"Earn 1,000 XP",                     test:s=>s.xp>=1000 },
];
const w = (s,g) => s.wins[g]||0;

/* ---------- state ---------- */
const R = () => { const s=SM.getStore(); if(!s.rewards) s.rewards={days:{},wins:{},mk:{},rd:{},rw:{}}; const r=s.rewards; r.rd=r.rd||{}; r.rw=r.rw||{}; return r; };
const goalOf = r => GOALS.some(g=>g.xp===r.goal) ? r.goal : 30;
const addDay = (iso,n) => { const d=new Date(iso+"T12:00:00Z"); d.setUTCDate(d.getUTCDate()+n); return d.toISOString().slice(0,10); };
const levelIndex = n => { let i=0; LEVELS.forEach((l,k)=>{ if(n>=l.at) i=k; }); return i; };

/* Streak: one day counts when you earn any XP. Every 7 streak days earn a Shield of Faith (hold up to 2);
   a shield covers one missed day so the streak doesn't break. Today never breaks a streak: there's still time. */
function stats(){
  const r=R(), days=r.days||{}, today=todayISO(), goal=goalOf(r);
  const played=Object.keys(days).filter(k=>days[k]>0 && k<=today).sort();
  let streak=0, best=0, shields=0; const shielded=new Set();
  if(played.length){
    for(let d=played[0]; d<=today; d=addDay(d,1)){
      if(days[d]>0){ streak++; if(streak%7===0) shields=Math.min(2,shields+1); }
      else if(d!==today){ if(streak>0 && shields>0){ shields--; shielded.add(d); } else streak=0; }
      best=Math.max(best,streak);
    }
  }
  const xp=Object.values(days).reduce((a,b)=>a+(+b||0),0);
  const known=Object.keys(SM.getStore().known||{}).length;
  const rd=r.rd||{}, read=Object.keys(rd).filter(k=>rd[k] && k.split("|").length===4).length, readWeeks=Object.values(r.rw||{}).filter(Boolean).length;
  return { days, today, goal, streak, best, shields, shielded, xp, todayXP:days[today]||0, read, readWeeks, books:booksRead(rd),
    goalDays:Object.values(days).filter(x=>x>=goal).length, wins:r.wins||{}, known, level:levelIndex(known) };
}
/* Books finished: every chapter a Come Follow Me year schedules for that book is checked off. */
function booksRead(rd){
  if(typeof DATA==="undefined" || !DATA) return 0;
  let n=0;
  for(const y of DATA.years){
    const by={};
    for(const w of y.weeks) for(const ref of (w.refs||[])) (by[ref[0]]=by[ref[0]]||[]).push(readKey(y.id,ref));
    for(const b in by) if(by[b].every(k=>rd[k])) n++;
  }
  return n;
}
const readKey = (yid,[bk,c,v1]) => `${yid}|${bk}|${c}|${v1||""}`;
/* Passages from a week plan carry their last verse too, so they pay XP but don't count as whole chapters read. */
const planKey = (yid,ref) => ref[2] ? `${readKey(yid,ref)}|${ref[3]}` : readKey(yid,ref);
const earned = s => new Set(BADGES.filter(b=>b.test(s)).map(b=>b.id));

/* ---------- earning ---------- */
const seenToday = new Set();   // flashcard reviews pay once per verse per day on this visit
const sfx = (n,o) => { if(window.Sfx) Sfx.play(n,o); };
/* change(): an optional edit made after the "before" snapshot, so badges it unlocks are announced. */
function earn(xp, why, game, sound, change){
  const r=R(), before=stats();
  if(change) change();
  r.days=r.days||{}; r.wins=r.wins||{};
  r.days[before.today]=(r.days[before.today]||0)+xp;
  if(game) r.wins[game]=(r.wins[game]||0)+1;
  save();
  const after=stats();
  // One sound for the XP, then a bigger one for each celebration, spaced out so they don't pile up.
  let d=0; const next=n=>{ d+=.55; sfx(n,{delay:d}); };
  if(sound!==false) sfx(sound||"xp");
  toast(`+${xp} XP`, why);
  if(!before.todayXP){ toast(`🔥 ${after.streak}-day streak!`, after.streak>1 ? "You kept your streak going." : "Come back tomorrow to make it 2.", "fire"); next("streak"); }
  if(before.todayXP<after.goal && after.todayXP>=after.goal){ toast("🎯 Daily goal reached!", `${after.goal} XP today. Well done!`, "goal"); next("goal"); }
  const had=earned(before);
  BADGES.filter(b=>!had.has(b.id) && b.test(after)).forEach(b=>{ toast(`${b.icon} New badge: ${b.name}`, b.desc, "badge"); next("badge"); });
  refresh();
}
const Rewards = window.Rewards = {
  LEVELS, stats,
  win(game, xp, why){ earn(xp, why, game, "win"); },
  practice(id, why){ const k=todayISO()+id; if(seenToday.has(k)) return; seenToday.add(k); earn(2, why||"Flashcard practice"); },
  /* Call after a verse is marked "I know it". beforeCount = how many were known before the mark. */
  mastered(id, beforeCount){
    const r=R(); r.mk=r.mk||{};
    if(r.mk[id]){ Rewards.practice(id, "Reviewed a verse you know"); return; }
    r.mk[id]=1; seenToday.add(todayISO()+id);
    earn(10, "New verse mastered!", null, "correct");
    const now=Object.keys(SM.getStore().known).length;
    if(levelIndex(now)>levelIndex(beforeCount)) levelUp(levelIndex(now));
  },
  refresh(){ refresh(); },
  reading(){ reading(); },
};

/* ---------- header bar ---------- */
function bar(){
  const box=$("#rbar"); if(!box) return;
  const s=stats(), L=LEVELS[s.level], next=LEVELS[s.level+1];
  box.replaceChildren();
  const pill=(cls,label)=>{ const b=el("button","rpill "+cls); b.setAttribute("aria-label",label); b.addEventListener("click",()=>selectTab("rewards")); box.append(b); return b; };
  const st=pill("streak"+(s.todayXP?" lit":""), `${s.streak} day streak`);
  st.append(el("span","ri","🔥"), el("b",null,String(s.streak)), el("span","rl",s.streak===1?"day":"days"));
  const g=pill("goal", `${s.todayXP} of ${s.goal} XP today`);
  g.append(el("span","ri","⭐"), el("b",null,`${Math.min(s.todayXP,s.goal)}/${s.goal}`), el("span","rl","XP today"));
  const m=el("span","rmeter"); const f=el("i"); f.style.width=Math.min(100,100*s.todayXP/s.goal)+"%"; m.append(f); g.append(m);
  const lv=pill("level", `Level ${s.level+1}, ${L.name}`);
  lv.append(el("span","ri",L.icon), el("b",null,L.name), el("span","rl",`Lv ${s.level+1}`));
  if(next){ const m2=el("span","rmeter"); const f2=el("i"); f2.style.width=(100*(s.known-L.at)/(next.at-L.at))+"%"; m2.append(f2); lv.append(m2); }
  if(window.Sfx) box.append(Sfx.button());
  box.hidden=false;
}

/* ---------- rewards tab ---------- */
function panel(){
  const p=$("#rewardsBody"); if(!p || $("#panel-rewards").hidden) return;
  const s=stats(), L=LEVELS[s.level], next=LEVELS[s.level+1];
  p.replaceChildren();

  // Level
  const lc=el("div","rcard rlevel");
  lc.append(el("div","rbig",L.icon));
  const li=el("div"); li.append(el("div","eyebrow2",`Level ${s.level+1} of ${LEVELS.length}`), el("h3",null,L.name), el("p","rquote",L.line));
  if(next){
    const need=next.at-s.known;
    const m=el("div","rmeter big"); const f=el("i"); f.style.width=(100*(s.known-L.at)/(next.at-L.at))+"%"; m.append(f);
    li.append(m, el("p","note",`${s.known} verse${s.known===1?"":"s"} mastered. Master ${need} more to become ${next.icon} ${next.name}.`));
  } else li.append(el("p","note",`${s.known} verses mastered. You reached the top level!`));
  lc.append(li); p.append(lc);

  // Streak + goal
  const row=el("div","rgrid");
  const sc=el("div","rcard");
  sc.append(el("div","rstat",`🔥 ${s.streak}`), el("div","rsub",`day streak · best ${s.best}`));
  // Last week and this week, Sunday to Saturday, with the day letters on top. Days after today are faded.
  const cal=el("div","rcal");
  const dow=new Date(s.today+"T12:00:00Z").getUTCDay(), start=addDay(s.today,-dow-7);
  ["S","M","T","W","T","F","S"].forEach(x=>cal.append(el("span","rdow",x)));
  for(let i=0;i<14;i++){
    const d=addDay(start,i), on=(s.days[d]||0)>0, sh=s.shielded.has(d), fut=d>s.today;
    const c=el("span","rday"+(on?" on":"")+(sh?" sh":"")+(d===s.today?" today":"")+(fut?" fut":""), on?"✓":sh?"🛡️":"");
    c.title=new Date(d+"T12:00:00").toLocaleDateString(undefined,{weekday:"short",month:"short",day:"numeric"})+(on?` · ${s.days[d]} XP`:sh?" · covered by a shield":"");
    cal.append(c);
  }
  sc.append(cal);
  sc.append(el("p","note",`🛡️ Shields of Faith: ${s.shields} of 2. You earn one every 7 days in a row, and it saves your streak if you miss a day.`));
  if(!s.todayXP) sc.append(el("p","rnudge","Play any game today to keep your streak!"));
  row.append(sc);

  const gc=el("div","rcard");
  gc.append(el("div","rstat",`⭐ ${s.todayXP}`), el("div","rsub",`XP today · ${s.xp.toLocaleString()} total`));
  const m=el("div","rmeter big"); const f=el("i"); f.style.width=Math.min(100,100*s.todayXP/s.goal)+"%"; m.append(f); gc.append(m);
  gc.append(el("p","note", s.todayXP>=s.goal ? "Daily goal done! 🎉" : `${s.goal-s.todayXP} XP to go for today's goal.`));
  const gp=el("div","picker"); gp.setAttribute("aria-label","Daily goal");
  GOALS.forEach(g=>{ const b=el("button","chip",`${g.name} · ${g.xp}`); b.setAttribute("aria-pressed",s.goal===g.xp);
    b.addEventListener("click",()=>{ R().goal=g.xp; save(); refresh(); }); gp.append(b); });
  gc.append(el("div","rsub","Daily goal"), gp);
  row.append(gc); p.append(row);

  // Reading
  const rc=el("div","rcard");
  rc.append(el("h3",null,"📖 Reading"));
  const rg=el("div","rreadstats");
  [[s.read,"chapters read"],[s.readWeeks,"weeks finished"],[s.books,"books finished"]].forEach(([n,l])=>{ const x=el("div"); x.append(el("b","rstat",String(n)), el("span","rsub",l)); rg.append(x); });
  rc.append(rg, el("p","note","Check off each chapter on the This week tab as your family reads it."));
  const go=el("button","btn alt","Go to this week's reading"); go.addEventListener("click",()=>selectTab("verses")); rc.append(go);
  p.append(rc);

  // Badges
  const have=earned(s);
  const bc=el("div","rcard"); bc.append(el("h3",null,`Badges · ${have.size} of ${BADGES.length}`));
  const bg=el("div","rbadges");
  BADGES.forEach(b=>{ const x=el("div","rbadge"+(have.has(b.id)?" got":"")); x.append(el("span","bi",b.icon), el("b",null,b.name), el("small",null,b.desc)); bg.append(x); });
  bc.append(bg); p.append(bc);

  // Ladder
  const lad=el("div","rcard"); lad.append(el("h3",null,"The road to Scripture Master"), el("p","note","Master verses to climb. A verse counts as mastered when you can say the whole thing and mark it “I know it” on the flashcards."));
  const ol=el("ol","rladder");
  LEVELS.forEach((l,i)=>{ const li=el("li",i<s.level?"past":i===s.level?"now":"lock");
    li.append(el("span","li-i",i<=s.level?l.icon:"🔒"), el("span","li-n",`${i+1}. ${l.name}`), el("span","li-a",l.at===0?"Start":`${l.at} verse${l.at===1?"":"s"}`)); ol.append(li); });
  lad.append(ol); p.append(lad);

  // How to earn
  const how=el("div","rcard"); how.append(el("h3",null,"How to earn XP"));
  const t=el("ul","rhow");
  [["Read a chapter for the week","+1 per verse"],["Finish the whole week's reading","+20"],["Find a verse in Scripture hunt","+1 to +3 (+5 round)"],["Lesson quiz round","+2 per right (+5 perfect)"],["Master a new verse (“I know it”)","+10"],["Review a flashcard","+2"],["Build a verse","+15 (+5 with no mistakes)"],["Hide every word and say it","+10"],
   ["Finish a Match game or Word search","+15 (+5 harder)"],["Solve a Crossword","+15 (+5 harder)"],["Solve a Hangman puzzle","+10 (+5 perfect)"],["Which verse? round","+2 per right (+5 perfect)"],["Finish a Jeopardy board","+20"]]
   .forEach(([a,b])=>{ const li=el("li"); li.append(el("span",null,a), el("b",null,b)); t.append(li); });
  how.append(t); p.append(how);
}

/* ---------- celebrations ---------- */
let tbox=null;
function toast(title, sub, kind){
  if(!tbox){ tbox=el("div","rtoasts"); tbox.setAttribute("aria-live","polite"); document.body.append(tbox); }
  const t=el("div","rtoast"+(kind?" "+kind:"")); t.append(el("b",null,title)); if(sub) t.append(el("span",null,sub));
  tbox.append(t);
  while(tbox.children.length>4) tbox.firstChild.remove();
  setTimeout(()=>{ t.classList.add("out"); setTimeout(()=>t.remove(),400); }, 3200);
}
function levelUp(i){
  const L=LEVELS[i], ov=el("div","rover"); ov.setAttribute("role","dialog"); ov.setAttribute("aria-modal","true"); ov.setAttribute("aria-label","Level up");
  const conf=el("div","rconf");
  const cols=["var(--sun)","var(--sea)","var(--good)","#E86FA0","#8E7CF0"];
  for(let k=0;k<40;k++){ const c=el("i"); c.style.left=Math.random()*100+"%"; c.style.background=cols[k%cols.length]; c.style.animationDelay=(Math.random()*.6)+"s"; c.style.animationDuration=(1.6+Math.random()*1.4)+"s"; conf.append(c); }
  const card=el("div","rmodal");
  card.append(el("div","eyebrow2","Level up!"), el("div","rbig",L.icon), el("h2",null,L.name), el("p","rquote",L.line), el("p","note",`Level ${i+1} of ${LEVELS.length}`));
  const nx=LEVELS[i+1]; if(nx) card.append(el("p","note",`Next: ${nx.icon} ${nx.name} at ${nx.at} verses`));
  const ok=el("button","btn sun","Keep going!"); card.append(ok);
  sfx("levelup",{delay:.3});
  const close=()=>{ ov.remove(); document.removeEventListener("keydown",esc); };
  const esc=e=>{ if(e.key==="Escape") close(); };
  ok.addEventListener("click",close); ov.addEventListener("click",e=>{ if(e.target===ov) close(); }); document.addEventListener("keydown",esc);
  ov.append(conf,card); document.body.append(ov); ok.focus();
}

/* ---------- this week's reading (on the This week tab) ---------- */
function chapterName(ref){
  const [bk,c,v1,v2]=ref, b=(typeof STUDY!=="undefined" && STUDY && STUDY.books[bk]);
  const name=b ? (b.w==="dc"?"D&C":b.n) : bk.split(".").pop().replace(/^\w/,x=>x.toUpperCase());
  return `${name} ${c}${v1?`:${v1}${v2>v1?"–"+v2:""}`:""}`;
}
/* Reading pays 1 XP for every verse in the chapter (or in the verse range the week assigns). */
function verseCount(ref){
  const [bk,c,v1,v2]=ref; if(v1) return v2-v1+1;
  const b=(typeof STUDY!=="undefined" && STUDY && STUDY.books[bk]); return b ? (b.vc[c-1]||0) : 0;
}
function chapterLink(ref){
  if(typeof STUDY==="undefined" || !STUDY) return null;
  const p=STUDY.providers.find(x=>x.id==="gl"), [bk,c,v1,v2]=ref; if(!p || !STUDY.books[bk]) return null;
  const u=fillTpl(v1&&p.verse?p.verse:p.chapter, bk, c, v1||null);
  return v2>v1 ? u.replace(`id=p${v1}#`,`id=p${v1}-p${v2}#`) : u;
}
/* Rows with a checkbox, XP and a Read link. items: [{r:ref, tag?}] with their keys alongside; allKeys: the whole week's. */
function readRows(items, keys, allKeys){
  const r=R(), list=el("ul","readlist");
  items.forEach(({r:ref,tag},i)=>{
    const k=keys[i], on=!!r.rd[k], li=el("li",on?"on":null);
    const b=el("button","readchk"); b.dataset.k=k; b.setAttribute("aria-pressed",String(on)); b.setAttribute("aria-label",`${chapterName(ref)}, ${on?"read":"not read yet"}`);
    b.append(el("span","box",on?"✓":""), el("span","nm",chapterName(ref)));
    if(tag) b.querySelector(".nm").append(el("span","rtag",tag));
    const n=verseCount(ref); if(n) b.append(el("span","rxp"+((k in r.rd)?" paid":""),`+${n} XP`));
    b.addEventListener("click",()=>toggleRead(k, allKeys, ref));
    li.append(b);
    const u=chapterLink(ref); if(u){ const a=el("a","readgo","Read"); a.href=u; a.target="_blank"; a.rel="noopener"; a.setAttribute("aria-label",`Read ${chapterName(ref)} in Gospel Library`); li.append(a); }
    list.append(li);
  });
  return list;
}
/* Which groups of a week plan the person opened or closed, so checking something off doesn't fold them again. */
const planOpen = {};
const outLink = (label, href) => { const a=el("a",null,label); a.href=href; a.target="_blank"; a.rel="noopener"; return a; };
/* A week plan (Christmas): one group per day, then the scriptures in the Come, Follow Me lesson by topic. */
function planGroups(box, plan, wkId, allKeys){
  const r=R(), today=todayISO();
  const group=(g,isOpen)=>{
    const id=wkId+"|"+g.t, keys=g.refs.map(x=>planKey(YEAR.id,x.r)), n=keys.filter(k=>r.rd[k]).length, full=n===keys.length;
    const d=el("details","rplan"+(full?" full":"")+(g.date===today?" today":"")); d.open = id in planOpen ? planOpen[id] : isOpen;
    const s=el("summary"), t=el("span","rplan-t");
    if(g.date) t.append(el("span","rplan-d", fmtDate(g.date)+(g.date===today?" · Today":"")));
    t.append(el("span",null,g.t)); s.append(t, el("span","rplan-n",full?"✓ Done":`${n}/${keys.length}`));
    s.addEventListener("click",()=>{ planOpen[id]=!d.open; });
    d.append(s, readRows(g.refs, keys, allKeys));
    if(g.talk) d.append(el("p","rplan-talk","💬 "+g.talk));
    if(g.date){ const l=el("p","rplan-l"); l.append(outLink("🎵 "+g.song, g.songUrl), outLink("Video and activities for this day", g.u)); d.append(l); }
    box.append(d);
  };
  const h=el("div","rplan-h"); h.append(el("h4",null,"🎄 "+plan.title), el("p","note",plan.note), outLink("Open the plan",plan.url)); box.append(h);
  plan.days.forEach(g=>group(g,true));
  if(plan.parts.length){
    const c=el("div","rplan-h"); c.append(el("h4",null,"📖 Come, Follow Me scriptures"), el("p","note","The scriptures in this week's Christmas lesson, by topic. Ones already in the daily plan aren't repeated."), outLink("Open the lesson",plan.parts[0].u)); box.append(c);
    plan.parts.forEach((g,i)=>group(g,i===0));
  }
}
function reading(){
  const box=$("#readBox"); if(!box) return;
  if(typeof YEAR==="undefined" || !YEAR){ box.hidden=true; return; }
  const wk=SCHED.find(x=>x.n===L), plan=wk&&wk.plan, refs=(wk&&wk.refs)||[];
  const items=refs.map(x=>({r:x})), planItems=plan?[...plan.days,...plan.parts].flatMap(g=>g.refs):[], total=items.length+planItems.length;
  const focusKey=box.contains(document.activeElement) ? document.activeElement.dataset.k : null;
  box.replaceChildren(); box.hidden=!total; if(!total) return;
  const r=R(), refKeys=refs.map(x=>readKey(YEAR.id,x)), keys=[...refKeys, ...planItems.map(x=>planKey(YEAR.id,x.r))], done=keys.filter(k=>r.rd[k]).length, all=done===total;
  const head=el("div","readhead");
  const ht=el("div"); ht.append(el("h3",null,"📖 This week's reading"), el("p","note",`${wk.block} · check off each ${plan?"scripture":"chapter"} when you read it. 1 XP for every verse, +20 when the week is done.`));
  const cnt=el("div","readcount"); cnt.append(el("b",null,`${done}/${total}`), el("span",null,"read"));
  head.append(ht,cnt); box.append(head);
  const m=el("div","rmeter big"); const f=el("i"); f.style.width=(100*done/total)+"%"; m.append(f); box.append(m);
  if(all) box.append(el("p","readdone","🎉 You finished this week's reading!"));
  if(items.length) box.append(readRows(items, refKeys, keys));
  if(plan) planGroups(box, plan, `${YEAR.id}|${L}`, keys);
  if(focusKey){ const b=[...box.querySelectorAll(".readchk")].find(x=>x.dataset.k===focusKey); if(b) b.focus({preventScroll:true}); }
}
function toggleRead(k, keys, ref){
  const r=R();
  if(r.rd[k]){ r.rd[k]=0; save(); sfx("uncheck"); refresh(); return; }
  const paid=k in r.rd, wkKey=`${YEAR.id}|${L}`, today=todayISO();
  const all=keys.every(x=>x===k || r.rd[x]), bonus=all && !r.rw[wkKey];
  const mark=()=>{ r.rd[k]=today; if(bonus) r.rw[wkKey]=today; };
  const n=verseCount(ref)||5, xp=(paid?0:n)+(bonus?20:0);
  if(xp) earn(xp, bonus?"You finished this week's reading!":`${chapterName(ref)} read · ${n} verses`, null, bonus?"win":"check", mark);
  else { mark(); save(); sfx("check"); }
  reading();
}

function refresh(){ bar(); panel(); reading(); }
refresh();
})();
