/* "This week's lesson" games: Scripture hunt (look it up and find the verse) and Lesson quiz (questions on the
   week's chapters), plus the chapter words for Word search in lesson mode.
   Loaded after the page's main script. Uses its globals: MODE, YEAR, L, SCHED, STUDY, $, el, shuffle, sfx,
   selectTab, fillTpl, Rewards. Data: lesson/<yearId>-<week>.json from build_lesson.py, holding the King James
   text of the week's chapters and, for some weeks, hand-written questions (q), look-it-up clues (find),
   talk-about-it prompts (talk) and a big idea (big). Weeks without written questions get questions made from
   the chapter text. */
(function(){
const cache = {};
let D = null, loadingKey = null;
const key = () => (typeof YEAR!=="undefined" && YEAR) ? `${YEAR.id}-${L}` : null;

const STOPW = new Set(("THAT THIS WITH THEE THOU THINE THEY THEM THEIR UNTO UPON SHALL HATH DOTH FROM HAVE WILL WHICH WHAT WHEN WERE YOUR " +
 "THERE THESE THOSE ALSO INTO EVEN BEEN ARE NOT FOR AND THE SAID SAITH NEITHER NOR BUT YEA THEREFORE BECAUSE BEHOLD CAME COME SHOULD " +
 "WOULD COULD UNTIL AGAINST AMONG MANY MUCH MADE MAKE BEFORE AFTER ABOUT OVER UNDER THEN THAN SUCH SOME EVERY THING THINGS " +
 "ANOTHER OTHER WHOM WHOSE WHERE WHILE HERE NOW ONLY VERY WENT GONE CAUSE CAUSED SHALT WILT HAST ART DIDST DOEST MINE THEMSELVES " +
 "HIMSELF HERSELF ITSELF YOURSELVES OURSELVES THEREOF THEREIN WHEREFORE WHEREIN HITHER THITHER BOTH EACH SAME WHITHER ALSO TOWARD").split(" "));
/* Words kept out of puzzles and made-up questions, so the games stay comfortable for young kids. */
const AVOID = /\b(harlot\w*|whore\w*|adulter\w*|fornicat\w*|concubine\w*|naked\w*|breasts?|womb|circumcis\w*|foreskins?|dung|piss\w*|strumpet|lusts?|lusteth|lewd\w*|rape\w*|ravish\w*|bastards?|eunuchs?|bowels|vomit|drunk\w*|stones of the|lie with|uncover)\b/i;
const FAITH = /\b(lord|god|christ|jesus|saviour|redeemer|messiah|faith|believe|love|pray|prayer|spirit|holy|mercy|merciful|salvation|peace|heart|light|repent|repentance|glory|rejoice|joy|hope|truth|covenant|temple|heaven|father|son|forgive|grace|righteous|righteousness|worship|praise|word|commandments|blessed|bless|life|lamb)\b/i;
const words = t => t.split(/\s+/).filter(Boolean);
const clean = w => w.replace(/[^A-Za-z'’-]/g,"");
const norm = s => s.toLowerCase().replace(/[^a-z0-9 ]+/g," ").replace(/\s+/g," ").trim();
const pick = a => a[Math.floor(Math.random()*a.length)];
const glLink = (bk,c,v) => {
  if(typeof STUDY==="undefined" || !STUDY || !STUDY.books[bk]) return null;
  const p=STUDY.providers.find(x=>x.id==="gl"); if(!p) return null;
  return fillTpl(v&&p.verse?p.verse:p.chapter, bk, c, v||null);
};
const linkA = (label, href, cls) => { const a=el("a",cls||"lnk alt",label); a.href=href; a.target="_blank"; a.rel="noopener"; return a; };
function parseRef(ref){
  const m=ref.match(/^(.*?)\s*(\d+):(\d+)(?:[–-](\d+))?$/); if(!m) return null;
  const name=m[1].trim(), c=+m[2], a=+m[3];
  const ch=D.chapters.find(x=>x.c===c && (x.name.replace(/\s+\d+$/,"")===name || x.name.startsWith(name)));
  return ch ? { ch, v:a, z:+(m[4]||a) } : null;
}
const verseText = (ch,v) => (ch.v.find(x=>x[0]===v)||[0,""])[1];
const chLabel = ch => ch.name;
const refOf = (ch,v) => `${ch.name}:${v}`;

/* ---------- loading ---------- */
async function load(){
  const k=key(); if(!k) return;
  if(cache[k]!==undefined){ D=cache[k]; return; }
  loadingKey=k; D=null;
  try { const r=await fetch(`lesson/${k}.json`,{cache:"no-cache"}); cache[k] = r.ok ? await r.json() : false; }
  catch(e){ cache[k]=null; }
  if(loadingKey===k){ D=cache[k]; }
}

/* ---------- picking good verses and phrases from the text ---------- */
function scoreVerse(t){
  const n=words(t).length; if(n<7 || n>70 || AVOID.test(t)) return 0;
  let s=1; if(FAITH.test(t)) s+=3; if(n<=40) s+=1;
  if(/\b(begat|son of \w+, (the|which) son of)\b/i.test(t)) s=0;
  return s;
}
/* Verses that speak of the Lord, faith, prayer and so on come first; others only fill in when a week has few. */
function weightedVerses(){
  const out=[];
  D.chapters.forEach(ch=>ch.v.forEach(([v,t])=>{ const s=scoreVerse(t); if(s) out.push({ch,v,t,s}); }));
  const strong=out.filter(x=>x.s>=4);
  return strong.length>=12 ? strong : out;
}
function weightedPick(list, used){
  const pool=list.filter(x=>!used.has(refOf(x.ch,x.v))); if(!pool.length) return null;
  let tot=pool.reduce((a,x)=>a+x.s,0), r=Math.random()*tot;
  for(const x of pool){ r-=x.s; if(r<=0) return x; } return pool[pool.length-1];
}
/* A phrase of 4–10 words from the verse that appears nowhere else in the week's chapters. */
let allNorm=null;
function phraseOf(x){
  const parts=x.t.split(/(?<=[,;:.?!])\s+/).map(s=>s.replace(/^(And|For|But|Then|Now|Yea|Behold),?\s+/,"").replace(/[,;:.?!]+$/,"").trim()).filter(s=>{ const n=words(s).length; return n>=4 && n<=10; });
  const good=parts.filter(s=>FAITH.test(s));
  const cands=shuffle(good.length?good:parts);
  if(!cands.length){ const w=words(x.t); if(w.length<6) return null; const a=Math.floor(Math.random()*Math.max(1,w.length-7)); cands.push(w.slice(a,a+7).join(" ").replace(/[,;:.?!]+$/,"")); }
  if(!allNorm) allNorm=D.chapters.flatMap(ch=>ch.v.map(([v,t])=>({r:refOf(ch,v),n:norm(t)})));
  for(const p of cands){ const n=norm(p); if(allNorm.filter(o=>o.n.includes(n)).length===1) return p; }
  return null;
}

/* ---------- celebrations ---------- */
function burst(target, n=18){
  const box=el("div","lburst"); const cols=["var(--sun)","var(--sea)","var(--good)","#E86FA0","#8E7CF0"];
  for(let i=0;i<n;i++){ const s=el("i"); const a=Math.random()*Math.PI*2, d=40+Math.random()*70;
    s.style.setProperty("--dx",Math.cos(a)*d+"px"); s.style.setProperty("--dy",Math.sin(a)*d+"px");
    s.style.background=cols[i%cols.length]; s.style.animationDelay=(Math.random()*.08)+"s"; box.append(s); }
  target.append(box); setTimeout(()=>box.remove(),1100);
}
function floatUp(target, text){ const f=el("span","lfloat",text); target.append(f); setTimeout(()=>f.remove(),1300); }
const GENERIC_TALK = [
  "What did you learn about Jesus Christ in this week's chapters?",
  "Which verse from this week would you like to remember? Why?",
  "Who in these chapters showed faith? What can we learn from them?",
  "How can our family live what we read this week?",
  "What question do you have about this week's reading? Let's look for the answer together.",
];
const talkList = () => (D && D.talk && D.talk.length) ? D.talk : GENERIC_TALK;
function talkCard(){
  const c=el("div","ltalk"); c.append(el("div","ltalk-h","💬 Talk about it"), el("p",null,pick(talkList()))); return c;
}
function emptyNote(box){
  box.replaceChildren(el("p","note", D===false||!D ? "There are no chapters to play with this week. Pick another week, or switch to Mastery verses." : "Loading this week's lesson…"));
}

/* ================= Scripture hunt ================= */
const H = { level:"easy", round:[], i:0, stars:0, tries:0, chPick:null, found:false, t0:0, timer:null, missed:new Set() };
try{ H.level=localStorage.getItem("sm-hunt-level")||"easy"; }catch(e){}
const ROUND_H=6;
function newHunt(){
  clearInterval(H.timer);
  H.round=[]; H.i=0; H.stars=0; H.done=false;
  if(!D || !D.chapters.length){ renderHunt(); return; }
  const used=new Set();
  shuffle(D.find||[]).slice(0,3).forEach(f=>{ const p=parseRef(f.ref); if(p){ H.round.push({ch:p.ch, v:p.v, clue:f.clue, kind:"ask"}); used.add(refOf(p.ch,p.v)); } });
  const list=weightedVerses(); let guard=0;
  while(H.round.length<ROUND_H && guard++<80){
    const x=weightedPick(list, used); if(!x) break; used.add(refOf(x.ch,x.v));
    const ph=phraseOf(x); if(ph) H.round.push({ch:x.ch, v:x.v, phrase:ph, kind:"phrase"});
  }
  H.round=shuffle(H.round);
  startClue();
}
function startClue(){
  H.tries=0; H.found=false; H.missed=new Set(); H.chPick = (H.level==="easy" || D.chapters.length===1) ? H.round[H.i]?.ch : null;
  H.t0=Date.now(); clearInterval(H.timer);
  H.timer=setInterval(()=>{ const s=$("#huntClock"); if(s && !H.found && !$("#panel-hunt").hidden) s.textContent=clock(); },500);
  renderHunt();
}
const clock = () => { const s=Math.floor((Date.now()-H.t0)/1000); return `⏱ ${Math.floor(s/60)}:${String(s%60).padStart(2,"0")}`; };
function renderHunt(){
  const box=$("#huntBox"); if(!box) return;
  document.querySelectorAll("#huntLevel .chip").forEach(b=>b.setAttribute("aria-pressed",b.dataset.l===H.level));
  if(!D || !H.round.length){ emptyNote(box); return; }
  box.replaceChildren();
  if(H.done){ huntSummary(box); return; }
  const c=H.round[H.i];
  const top=el("div","lhead");
  const dots=el("div","ldots"); H.round.forEach((x,k)=>dots.append(el("span","ldot"+(k<H.i?" ok":"")+(k===H.i?" now":""))));
  top.append(dots, el("span","lclock",""), el("span","count",`⭐ ${H.stars}`));
  top.children[1].id="huntClock"; top.children[1].textContent=clock();
  box.append(top);

  const card=el("div","lclue"+(H.found?" got":""));
  card.append(el("div","lmag","🔎"));
  const ct=el("div","lclue-t");
  if(c.kind==="ask") ct.append(el("p","lask",c.clue));
  else { ct.append(el("div","glabel","Find the verse that says")); ct.append(el("p","scripture lphrase","“"+c.phrase+"”")); }
  ct.append(el("p","note", H.level==="easy" || D.chapters.length===1 ? `📖 Look in ${chLabel(c.ch)}. Grab your scriptures, or open the chapter.` : `📖 It's somewhere in this week's reading: ${D.block}. Find the chapter, then the verse.`));
  card.append(ct); box.append(card);

  if(H.found){
    const v=el("div","lverse");
    const t=verseText(c.ch,c.v);
    v.append(el("div","lref",`${refOf(c.ch,c.v)}`));
    const p=el("p","scripture");
    if(c.phrase){ const i=t.indexOf(c.phrase); if(i>=0){ p.append(t.slice(0,i), el("mark",null,c.phrase), t.slice(i+c.phrase.length)); } else p.textContent=t; }
    else p.textContent=t;
    v.append(p);
    const row=el("div","row");
    const u=glLink(c.ch.bk,c.ch.c,c.v); if(u) row.append(linkA("Read it in Gospel Library",u));
    const nx=el("button","btn sun",H.i+1<H.round.length?"Next clue →":"See my score 🎉");
    nx.addEventListener("click",()=>{ H.i++; if(H.i>=H.round.length){ H.done=true; finishHunt(); } else startClue(); });
    row.append(nx); v.append(row); box.append(v);
    setTimeout(()=>nx.focus(),50);
    return;
  }

  if(!H.chPick){
    box.append(el("div","glabel","Which chapter is it in?"));
    const chs=el("div","picker");
    D.chapters.forEach(ch=>{
      const b=el("button","chip",chLabel(ch));
      if(H.missed.has("c:"+ch.name)){ b.disabled=true; b.classList.add("lno"); }
      b.addEventListener("click",()=>{
        if(ch===c.ch){ H.chPick=ch; sfx("correct"); renderHunt(); }
        else { H.tries++; H.missed.add("c:"+ch.name); sfx("wrong"); renderHunt(); }
      });
      chs.append(b);
    });
    box.append(chs);
  } else {
    const head=el("div","row");
    head.append(el("div","glabel",`Tap the verse number in ${chLabel(H.chPick)}`));
    const u=glLink(H.chPick.bk,H.chPick.c); if(u) head.append(linkA("Open the chapter",u,"lnk alt sm"));
    box.append(head);
    const g=el("div","lnums");
    H.chPick.v.forEach(([n])=>{
      const b=el("button","lnum",String(n));
      if(H.missed.has(n)){ b.disabled=true; b.classList.add("lno"); }
      b.addEventListener("click",()=>tapVerse(n,b));
      g.append(b);
    });
    box.append(g);
    const hint=el("p","lhint"); hint.id="huntHint"; hint.setAttribute("aria-live","polite"); box.append(hint);
    if(H.tries>=3){ const s=el("button","btn alt sm","Show me the answer"); s.addEventListener("click",()=>{ H.tries=99; reveal(0); }); box.append(s); }
  }
}
function tapVerse(n,b){
  const c=H.round[H.i];
  if(n===c.v){
    const got = H.tries===0?3 : H.tries===1?2 : 1;
    b.classList.add("lyes"); burst(b); sfx("correct",{step:H.i+1});
    setTimeout(()=>reveal(got),450);
    return;
  }
  H.tries++; H.missed.add(n); sfx("wrong");
  b.classList.add("lno","shake"); b.disabled=true;
  const h=$("#huntHint");
  if(h){ h.textContent = n<c.v ? `Not verse ${n}. Look further down the chapter ⬇` : `Not verse ${n}. Look further up the chapter ⬆`; h.classList.remove("pulse"); void h.offsetWidth; h.classList.add("pulse"); }
  if(H.tries===3 && h){ const s=el("button","btn alt sm","Show me the answer"); s.addEventListener("click",()=>{ H.tries=99; reveal(0); }); h.after(s); }
}
function reveal(got){
  H.found=true; H.stars+=got; clearInterval(H.timer);
  renderHunt();
  const card=document.querySelector("#huntBox .lclue");
  if(card && got){ floatUp(card, "+"+got+" ⭐"); burst(card, 24); }
}
function finishHunt(){
  const xp=H.stars+5;
  if(window.Rewards) Rewards.win("hunt", xp, `Scripture hunt: ${H.stars} of ${H.round.length*3} stars`);
  renderHunt();
}
function huntSummary(box){
  const max=H.round.length*3;
  const c=el("div","lend");
  c.append(el("div","lbig", H.stars===max?"🏆":H.stars>=max*.6?"🌟":"👍"));
  c.append(el("h3",null, H.stars===max ? "Perfect hunt!" : "Hunt complete!"));
  c.append(el("p",null,`You earned ${H.stars} of ${max} stars finding ${H.round.length} verses in ${D.block}.`));
  box.append(c); burst(c,30);
  box.append(talkCard());
  const again=el("button","btn","Hunt again"); again.addEventListener("click",newHunt);
  box.append(again);
}

/* ================= Lesson quiz ================= */
const Q = { round:[], i:0, right:0, picked:null, done:false, streak:0 };
const ROUND_Q=8;
function blankQuestion(x){
  const ws=words(x.t).map((w,i)=>({w,i,c:clean(w)})).filter(o=>o.c.length>=4 && !STOPW.has(o.c.toUpperCase()));
  if(!ws.length) return null;
  const strong=ws.filter(o=>FAITH.test(o.c)), target=pick(strong.length?strong:ws);
  const ans=target.c, len=ans.length;
  const pool=[...new Set(x.ch.v.flatMap(([,t])=>words(t).map(clean)).filter(w=>w.length>=4 && !STOPW.has(w.toUpperCase()) && !AVOID.test(w) && w.toLowerCase()!==ans.toLowerCase() && Math.abs(w.length-len)<=3 && !x.t.toLowerCase().includes(w.toLowerCase())))];
  if(pool.length<3) return null;
  const caseFix = w => /^[A-Z]/.test(ans) ? w[0].toUpperCase()+w.slice(1) : w.toLowerCase()===w ? w : w.toLowerCase();
  const wrong=[...new Set(shuffle(pool).map(caseFix))].filter(w=>w.toLowerCase()!==ans.toLowerCase()).slice(0,3);
  if(wrong.length<3) return null;
  const shown=words(x.t).map((w,i)=>i===target.i ? w.replace(target.c,"_____") : w).join(" ");
  return { kind:"blank", label:"✏️ Missing word", q:"Which word is missing?", verse:shown, a:ans, w:wrong, ch:x.ch, v:x.v, why:"" };
}
function whereQuestion(x){
  if(D.chapters.length<2) return null;
  const ph=phraseOf(x); if(!ph) return null;
  const others=shuffle(D.chapters.filter(ch=>ch!==x.ch)).slice(0,3).map(chLabel);
  return { kind:"where", label:"📍 Where is it?", q:`Which chapter says “${ph}”?`, a:chLabel(x.ch), w:others, ch:x.ch, v:x.v, why:"" };
}
function newQuiz(){
  Q.round=[]; Q.i=0; Q.right=0; Q.picked=null; Q.done=false; Q.streak=0;
  if(!D){ renderQuiz(); return; }
  (shuffle(D.q||[]).slice(0,ROUND_Q-2)).forEach(q=>{ const p=parseRef(q.ref); Q.round.push({ kind:"ask", label:"📖 Lesson question", q:q.q, a:q.a, w:q.w, ch:p&&p.ch, v:p&&p.v, ref:q.ref, why:q.why }); });
  if(D.chapters.length){
    const list=weightedVerses(), used=new Set(Q.round.filter(x=>x.ch).map(x=>refOf(x.ch,x.v))); let guard=0, flip=Math.random()<.5;
    while(Q.round.length<ROUND_Q && guard++<60){
      const x=weightedPick(list,used); if(!x) break; used.add(refOf(x.ch,x.v));
      flip=!flip; const q=(flip?whereQuestion(x):null)||blankQuestion(x); if(q) Q.round.push(q);
    }
  }
  Q.round=shuffle(Q.round).map(q=>({...q, opts:shuffle([q.a,...q.w])}));
  renderQuiz();
}
function renderQuiz(){
  const box=$("#lquizBox"); if(!box) return;
  if(!D || !Q.round.length){ emptyNote(box); return; }
  box.replaceChildren();
  if(Q.done){ quizSummary(box); return; }
  const q=Q.round[Q.i];
  const top=el("div","lhead");
  const dots=el("div","ldots"); Q.round.forEach((x,k)=>dots.append(el("span","ldot"+(x.res===true?" ok":x.res===false?" miss":"")+(k===Q.i?" now":""))));
  top.append(dots, el("span","count",`${Q.right} right`+(Q.streak>=3?` · 🔥 ${Q.streak} in a row`:"")));
  box.append(top);
  const card=el("div","lq");
  card.append(el("div","glabel",q.label), el("p","lask",q.q));
  if(q.verse){ card.append(el("p","scripture lqverse",q.verse)); card.append(el("div","lref",refOf(q.ch,q.v))); }
  box.append(card);
  const opts=el("div","quizopts");
  q.opts.forEach(o=>{
    const b=el("button","qopt",o);
    if(Q.picked!=null){ b.disabled=true; if(o===q.a) b.classList.add("right"); else if(o===Q.picked) b.classList.add("wrong"); }
    b.addEventListener("click",()=>answer(o,b));
    opts.append(b);
  });
  box.append(opts);
  if(Q.picked!=null){
    const w=el("div","lwhy"+(Q.picked===q.a?" yes":""));
    w.append(el("b",null, Q.picked===q.a ? pick(["That's right!","Yes!","Well done!","You got it!"]) : `The answer is: ${q.a}`));
    if(q.why) w.append(el("p",null,q.why));
    else if(q.ch){ const t=verseText(q.ch,q.v); w.append(el("p","scripture",t)); }
    const row=el("div","row");
    const ref = q.ref || (q.ch ? refOf(q.ch,q.v) : "");
    if(ref) row.append(el("span","lref",ref));
    if(q.ch){ const u=glLink(q.ch.bk,q.ch.c,q.v); if(u) row.append(linkA("Look it up",u,"lnk alt sm")); }
    w.append(row);
    box.append(w);
    const nx=el("button","btn sun",Q.i+1<Q.round.length?"Next question →":"See my score 🎉");
    nx.addEventListener("click",()=>{ Q.i++; Q.picked=null; if(Q.i>=Q.round.length){ Q.done=true; finishQuiz(); } else renderQuiz(); });
    box.append(nx); setTimeout(()=>nx.focus(),50);
  }
}
function answer(o,b){
  if(Q.picked!=null) return;
  const q=Q.round[Q.i]; Q.picked=o;
  if(o===q.a){ Q.right++; Q.streak++; q.res=true; sfx("correct",{step:Q.streak}); }
  else { Q.streak=0; q.res=false; sfx("wrong"); }
  renderQuiz();
  const btn=[...document.querySelectorAll("#lquizBox .qopt")].find(x=>x.textContent===q.a);
  if(btn && o===q.a){ burst(btn); floatUp(btn,"+2 XP"); }
  if(o!==q.a){ const bad=[...document.querySelectorAll("#lquizBox .qopt")].find(x=>x.textContent===o); if(bad) bad.classList.add("shake"); }
}
function finishQuiz(){
  const n=Q.round.length, perfect=Q.right===n;
  if(window.Rewards){ if(perfect) Rewards.win("lquizPerfect",5,"A perfect lesson quiz!"); Rewards.win("lquiz", Math.max(2,2*Q.right), `Lesson quiz: ${Q.right} of ${n} right`); }
  renderQuiz();
}
function quizSummary(box){
  const n=Q.round.length;
  const c=el("div","lend");
  c.append(el("div","lbig", Q.right===n?"🏆":Q.right>=n*.6?"🌟":"👍"));
  c.append(el("h3",null, Q.right===n?"A perfect round!":"Round complete!"));
  c.append(el("p",null,`${Q.right} of ${n} right on ${D.block}.`));
  box.append(c); burst(c,30);
  box.append(talkCard());
  const again=el("button","btn","Play another round"); again.addEventListener("click",newQuiz); box.append(again);
}

/* ================= Word search items: one per chapter, using its most-used words ================= */
function searchItems(){
  if(!D || !D.chapters.length) return [];
  return D.chapters.map(ch=>{
    const f={};
    ch.v.forEach(([,t])=>t.toUpperCase().replace(/[^A-Z\s]/g," ").split(/\s+/).forEach(w=>{ if(w.length>=4 && w.length<=12 && !STOPW.has(w) && !/(ETH|EST)$/.test(w) && !AVOID.test(w)) f[w]=(f[w]||0)+1; }));
    const top=Object.keys(f).sort((a,b)=>f[b]-f[a]||a.localeCompare(b)).slice(0,18);
    return { id:"lesson:"+ch.bk+":"+ch.c, ref:chLabel(ch), text:top.join(" ") };
  });
}

/* ================= Crossword items: the scriptures the week's Come, Follow Me lesson cites ================= */
/* Falls back to the verses behind this week's written questions, then to a few faith-filled verses from the text. */
function crossItems(){
  if(!D) return [];
  if(D.cited && D.cited.length) return D.cited.map(c=>({ id:"cited:"+c.ref, ref:c.ref, text:c.v.map(x=>x[1]).join(" ") }));
  const seen=new Set(), out=[];
  [...(D.find||[]),...(D.q||[])].forEach(f=>{ const p=parseRef(f.ref); if(!p) return; const r=refOf(p.ch,p.v); if(seen.has(r)) return; seen.add(r); out.push({ id:"lesson:"+r, ref:r, text:verseText(p.ch,p.v) }); });
  if(out.length) return out.slice(0,12);
  const list=weightedVerses().filter(x=>x.s>=4 && words(x.t).length>=12).sort((a,b)=>b.s-a.s), used=new Set();
  for(const x of list){ const r=refOf(x.ch,x.v); if(used.has(r)) continue; used.add(r); out.push({ id:"lesson:"+r, ref:r, text:x.t }); if(out.length>=8) break; }
  return out;
}

/* ================= Jeopardy board for the week's lesson =================
   Four categories of five clues, easier to harder: this week's topics (the written questions), Look It Up
   (find the verse), Finish the Verse and Missing Word (from the scriptures the lesson cites). Weeks without
   written questions get Which Chapter? (or Name the Reference) in place of the topics column. */
function jeopardy(){
  if(!D || !D.chapters.length) return null;
  const cited=(D.cited||[]).map(c=>({ ref:c.ref, t:c.v[0][1], all:c.v.map(x=>x[1]).join(" ") })).filter(c=>!AVOID.test(c.all));
  const weighted=weightedVerses();
  const verses=shuffle(cited.length>=5 ? cited : [...cited, ...shuffle(weighted).slice(0,12).map(x=>({ ref:refOf(x.ch,x.v), t:x.t, all:x.t }))]);
  const five=(list,make)=>{ const out=[]; for(const x of list){ const c=make(x); if(c) out.push(c); if(out.length===5) break; } return out.length===5 ? out : null; };
  const byLen=a=>a.sort((x,y)=>x.len-y.len);
  const cats=[];
  if((D.q||[]).length>=5){
    cats.push({ id:"topic", name:"This Week's Lesson", clues:shuffle(D.q).slice(0,5).map(q=>({ q:q.q, a:`${q.a} (${q.ref})` })) });
  } else if(D.chapters.length>=2){
    const used=new Set(); const c=five(shuffle(weighted), x=>{ const r=refOf(x.ch,x.v); if(used.has(r)) return null; used.add(r); const ph=phraseOf(x); return ph ? { q:`Which chapter says “${ph}”?`, a:chLabel(x.ch) } : null; });
    if(c) cats.push({ id:"where", name:"Which Chapter?", clues:c });
  }
  { // the week's written look-it-up clues first, then verses the lesson cites, then other faith-filled verses
    const used=new Set(), src=[];
    shuffle(D.find||[]).forEach(f=>{ const p=parseRef(f.ref); if(p) src.push({ ask:f.clue, ch:p.ch, v:p.v }); });
    shuffle(cited).forEach(c=>{ const p=parseRef(c.ref.replace(/[–-]\d+$/,"").replace(/,.*$/,"")); if(p) src.push({ ch:p.ch, v:p.v, t:verseText(p.ch,p.v), s:5 }); });
    shuffle(weighted).forEach(x=>src.push(x));
    const c=five(src, x=>{ const r=refOf(x.ch,x.v); if(used.has(r)) return null;
      if(x.ask){ used.add(r); return { q:`Look it up! ${x.ask}`, a:r, len:x.ch.v.length }; }
      const ph=phraseOf(x); if(!ph || words(ph).length<5) return null; used.add(r);
      return { q:`Look it up! Which verse in ${chLabel(x.ch)} says “${ph}”?`, a:r, len:x.ch.v.length }; });
    if(c) cats.push({ id:"look", name:"Look It Up", clues:byLen(c) }); }
  { const c=five(verses, x=>{ const w=words(x.t); if(w.length<8) return null; const n=Math.max(4,Math.min(9,Math.floor(w.length/2)));
      return { q:`${x.ref}: “${w.slice(0,n).join(" ")} …” What comes next?`, a:w.slice(n,n+7).join(" ")+(w.length>n+7?" …":""), len:w.length }; });
    if(c) cats.push({ id:"finish", name:"Finish the Verse", clues:byLen(c) }); }
  { const seen=new Set(); const c=five(shuffle(verses), x=>{ const w=words(x.t);
      const idx=w.map((y,i)=>i).filter(i=>{ const b=clean(w[i]); return b.length>=4 && !STOPW.has(b.toUpperCase()) && !AVOID.test(b) && !seen.has(b.toLowerCase()); });
      if(!idx.length) return null; const strong=idx.filter(i=>FAITH.test(clean(w[i]))); const k=pick(strong.length&&Math.random()<.6?strong:idx), word=clean(w[k]); seen.add(word.toLowerCase());
      const s=Math.max(0,k-9), e=Math.min(w.length,k+9);
      const shown=w.slice(s,e).map((y,i)=>i+s===k ? y.replace(word,"_____") : y).join(" ");
      return { q:`${x.ref}: “${s>0?"… ":""}${shown}${e<w.length?" …":""}”`, a:word, len:word.length }; });
    if(c) cats.push({ id:"blank", name:"Missing Word", clues:byLen(c) }); }
  if(cats.length<4 && cited.length>=5){
    const c=five(shuffle(cited), x=>{ const w=words(x.t); if(w.length<6) return null; const a=Math.floor(Math.random()*Math.max(1,w.length-6)); return { q:`Give the reference: “${w.slice(a,a+7).join(" ").replace(/[,;:.?!]+$/,"")}”`, a:x.ref }; });
    if(c) cats.push({ id:"ref", name:"Name the Reference", clues:c });
  }
  return cats.length>=4 ? cats.slice(0,4) : null;
}

/* ================= This week tab card ================= */
function weekCard(){
  const box=$("#lessonCard"); if(!box) return;
  box.hidden = MODE!=="lesson"; if(box.hidden) return;
  box.replaceChildren();
  box.append(el("h3",null,"📖 This week's lesson"));
  if(!D){ box.append(el("p","note", D===false ? "No chapters to play with this week. Pick another week, or switch to Mastery verses." : "Loading…")); return; }
  box.append(el("p","note",`Games this week use ${D.block}${D.chapters.length?` (${D.chapters.length} chapter${D.chapters.length===1?"":"s"})`:""}.`));
  const row=el("div","row");
  [["hunt","🔎 Scripture hunt"],["lquiz","❓ Lesson quiz"],["cross","✏️ Crossword"],["jeopardy","🎉 Jeopardy"],["search","🔤 Word search"]].forEach(([t,l])=>{ const b=el("button","btn"+(t==="hunt"?" sun":""),l); b.addEventListener("click",()=>selectTab(t)); row.append(b); });
  box.append(row);
  const tl=el("div","ltalk"); tl.append(el("div","ltalk-h","💬 Talk about it together"));
  const ul=el("ul"); talkList().slice(0,3).forEach(t=>ul.append(el("li",null,t))); tl.append(ul); box.append(tl);
}

/* ---------- wiring ---------- */
document.querySelectorAll("#huntLevel .chip").forEach(b=>b.addEventListener("click",()=>{ H.level=b.dataset.l; try{localStorage.setItem("sm-hunt-level",H.level);}catch(e){} newHunt(); }));
$("#huntNew") && $("#huntNew").addEventListener("click",newHunt);
$("#lquizNew") && $("#lquizNew").addEventListener("click",newQuiz);

let gen=0;
const Lesson = window.Lesson = {
  get data(){ return D; },
  searchItems, crossItems, jeopardy, AVOID,
  async rebuild(){
    const my=++gen; allNorm=null;
    weekCard(); emptyNote($("#huntBox")); emptyNote($("#lquizBox"));
    await load(); if(my!==gen) return;
    allNorm=null; newHunt(); newQuiz(); weekCard();
    if(MODE==="lesson"){ if(window.newSearch) newSearch(); if(window.resetCross) resetCross(); if(window.resetJeopardy) resetJeopardy(); }
  },
  modeChanged(){ weekCard(); },
};
if(typeof DATA!=="undefined" && DATA) Lesson.rebuild();
})();
