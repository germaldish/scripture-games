/* Extra games: Hangman ("keep your lamp lit"), Scripture Jeopardy, and Which Verse? quiz.
   Loaded after the page's main script and uses its globals: deck, PASS, L, YEAR, el, $, shuffle, chunk, STOP.
   The page calls gamesRebuild() from rebuild() whenever the week or year changes. */
(function(){
const G = {};
const gw = t => t.split(/\s+/).filter(Boolean);
const bare = w => w.replace(/^[^A-Za-z']+|[^A-Za-z']+$/g,"");
const bookOf = ref => ref.replace(/\s+\d+(:[\d–\-, ]+)?$/,"").trim();
const big = w => { const b=bare(w); return b.length>=5 && !STOP.has(b.toUpperCase()); };

/* Verses for the games: this week's deck first, then other mastery verses from this year so far, then the rest of the year. */
function pool(min){
  const out=[...deck.all], seen=new Set(out.map(p=>p.id));
  const add = arr => arr.forEach(p=>{ if(!seen.has(p.id)){ seen.add(p.id); out.push(p); } });
  if(out.length<min) add(shuffle(PASS.filter(p=>p.week<=L)));
  if(out.length<min) add(shuffle(PASS));
  return out.filter(p=>p.text);
}
/* A phrase from the verse, 3–7 words, taken from the verse's own phrase breaks. */
function phraseOf(p, minW=3, maxW=7){
  const clauses=p.text.split(/(?<=[,;:.?!—])\s+/).map(c=>c.replace(/[,;:.?!—]+$/,"").trim()).filter(Boolean);
  const fit=clauses.filter(c=>{ const n=gw(c).length; return n>=minW && n<=maxW; });
  if(fit.length) return shuffle(fit)[0];
  const long=clauses.filter(c=>gw(c).length>maxW);
  const src=long.length?shuffle(long)[0]:p.text;
  return gw(src).slice(0,maxW).join(" ").replace(/[,;:.?!—]+$/,"");
}

/* ================= Hangman: keep your lamp lit ================= */
const MAXMISS=7;
const hm={ mode:"word", answer:"", item:null, guessed:new Set(), miss:0, done:false };
function lampSVG(left){
  const f=left/MAXMISS;
  const flame = left>0 ? `<path d="M60 ${44-34*f} C ${60+10*f} ${50-18*f}, ${60+9*f} 52, 60 56 C ${60-9*f} 52, ${60-10*f} ${50-18*f}, 60 ${44-34*f}Z" fill="var(--sun)"/><circle cx="60" cy="50" r="${3+3*f}" fill="#FFE7A3"/>` : `<path d="M58 54 q-6 -10 2 -18 q-4 10 4 16" fill="none" stroke="var(--muted)" stroke-width="2" opacity=".6"/>`;
  return `<svg viewBox="0 0 120 100" width="150" height="125" aria-hidden="true">${flame}
    <path d="M14 62 Q40 92 78 86 Q100 82 110 66 L92 66 Q86 74 70 74 L30 74 Q20 70 14 62Z" fill="var(--sea)"/>
    <path d="M30 64 Q60 52 92 64 L92 66 Q60 58 30 66Z" fill="var(--sea-deep)"/>
    <rect x="56" y="54" width="8" height="10" rx="2" fill="var(--sea-deep)"/>
    <ellipse cx="60" cy="90" rx="26" ry="4" fill="var(--line)"/></svg>`;
}
function newHang(){
  const ps=pool(1); hm.guessed=new Set(); hm.miss=0; hm.done=false;
  if(!ps.length){ hm.item=null; renderHang(); return; }
  hm.item=shuffle(ps.slice(0,Math.max(deck.all.length,1)))[0];
  if(hm.mode==="word"){
    const ws=[...new Set(gw(hm.item.text).filter(big).map(w=>bare(w).toUpperCase()))];
    hm.answer = ws.length ? shuffle(ws)[0] : bare(gw(hm.item.text)[0]).toUpperCase();
  } else hm.answer = phraseOf(hm.item,3,6).toUpperCase();
  hm.hint=false; renderHang();
}
function guessHang(ch){
  if(hm.done||!hm.item||hm.guessed.has(ch)) return;
  hm.guessed.add(ch);
  if(!hm.answer.includes(ch)) hm.miss++;
  const solved=[...hm.answer].every(c=>!/[A-Z]/.test(c)||hm.guessed.has(c));
  if(solved||hm.miss>=MAXMISS) hm.done=true;
  renderHang();
  if(solved && window.Rewards) Rewards.win("hang", hm.miss===0?15:10, hm.miss===0?"Perfect! Your lamp is full.":"Puzzle solved!");
}
function renderHang(){
  $("#hangMode").querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed",b.dataset.m===hm.mode));
  const box=$("#hangBoard"), kb=$("#hangKeys"), st=$("#hangStatus"), hint=$("#hangHint");
  box.replaceChildren(); kb.replaceChildren(); hint.replaceChildren();
  if(!hm.item){ st.textContent="No verses this week yet. Pick another week or add a verse."; $("#hangLamp").innerHTML=lampSVG(MAXMISS); return; }
  const left=MAXMISS-hm.miss; $("#hangLamp").innerHTML=lampSVG(left);
  const lost=hm.done&&hm.miss>=MAXMISS;
  hm.answer.split(" ").forEach(word=>{
    const wbox=el("span","hw");
    [...word].forEach(c=>{ const letter=/[A-Z]/.test(c); const show=!letter||hm.guessed.has(c)||hm.done;
      wbox.append(el("span","hl"+(letter?"":" punct")+(lost&&letter&&!hm.guessed.has(c)?" missed":""), show?c:"")); });
    box.append(wbox);
  });
  "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").forEach(c=>{
    const used=hm.guessed.has(c), b=el("button","key"+(used?(hm.answer.includes(c)?" hit":" miss"):""),c);
    b.disabled=used||hm.done; b.setAttribute("aria-label","Guess "+c);
    b.addEventListener("click",()=>guessHang(c)); kb.append(b);
  });
  hint.append(el("b",null,hm.item.ref));
  if(hm.hint||hm.done){
    const p=el("p","scripture");
    const re=new RegExp("\\b("+hm.answer.replace(/[.*+?^${}()|[\]\\]/g,"\\$&").replace(/ /g,"\\W+")+")\\b","i");
    const m=hm.item.text.match(re);
    if(m && !hm.done){ p.append(hm.item.text.slice(0,m.index)); p.append(el("span","hblank","_____")); p.append(hm.item.text.slice(m.index+m[0].length)); }
    else if(m){ p.append(hm.item.text.slice(0,m.index)); p.append(el("mark",null,m[0])); p.append(hm.item.text.slice(m.index+m[0].length)); }
    else p.textContent=hm.item.text;
    hint.append(p);
  }
  $("#hangHintBtn").hidden=hm.hint||hm.done;
  st.textContent = !hm.done ? `${left} drop${left===1?"":"s"} of oil left` : lost ? "Your lamp went out! Here's the answer." : (hm.miss===0?"Perfect! Your lamp is full and bright.":"You got it! Your lamp is still burning.");
  st.className="hstatus"+(hm.done?(lost?" lost":" won"):"");
}

/* ================= Scripture Jeopardy ================= */
const CATS=[
  {id:"book", name:"Which Book?"},
  {id:"finish", name:"Finish the Verse"},
  {id:"blank", name:"Missing Word"},
  {id:"ref", name:"Name the Reference"}
];
const VALUES=[100,200,300,400,500];
const jp={ board:[], teams:[{name:"Team 1",score:0},{name:"Team 2",score:0}], open:null, reveal:false };
function clueFor(cat,p){
  const w=gw(p.text);
  if(cat==="book") return { q:`Which book is this from? \u201c${phraseOf(p,4,9)}\u201d`, a:bookOf(p.ref) };
  if(cat==="ref") return { q:`Give the reference: \u201c${phraseOf(p,4,9)}\u201d`, a:p.ref };
  if(cat==="finish"){
    const n=Math.max(3,Math.min(8,Math.floor(w.length/2)));
    return { q:`${p.ref}: \u201c${w.slice(0,n).join(" ")} \u2026\u201d What comes next?`, a:w.slice(n,n+6).join(" ")+(w.length>n+6?" \u2026":"") };
  }
  // missing word: a window of up to 18 words around a big word
  const idx=w.map((x,i)=>i).filter(i=>big(w[i]));
  const k=idx.length?shuffle(idx)[0]:Math.floor(w.length/2);
  const s=Math.max(0,k-9), e=Math.min(w.length,k+9);
  const word=bare(w[k]);
  const shown=w.slice(s,e).map((x,i)=>i+s===k? x.replace(word,"_____") : x).join(" ");
  return { q:`${p.ref}: \u201c${s>0?"\u2026 ":""}${shown}${e<w.length?" \u2026":""}\u201d`, a:word };
}
function newJeopardy(){
  const ps=pool(5);
  // the bigger the value, the more it leans on this week's verses (they come first in the pool)
  const focusFirst=ps.slice(0,Math.max(5,deck.all.length));
  jp.board=CATS.map(c=>{
    const pick=[]; let src=shuffle(focusFirst); const rest=shuffle(ps.filter(p=>!focusFirst.includes(p)));
    while(pick.length<5 && (src.length||rest.length)) pick.push((src.length?src:rest).shift());
    while(pick.length<5 && ps.length) pick.push(ps[pick.length%ps.length]);
    // put this week's focus verses on the high-value rows
    const fIds=new Set(deck.focus.map(p=>p.id));
    pick.sort((a,b)=>(fIds.has(a.id)?1:0)-(fIds.has(b.id)?1:0));
    return pick.map((p,i)=>({ cat:c, value:VALUES[i], p, used:false, ...(p?clueFor(c.id,p):{q:"",a:""}) }));
  });
  jp.open=null; jp.reveal=false; jp.teams.forEach(t=>t.score=0); renderJeopardy();
}
function renderTeams(){
  const box=$("#jpTeams"); box.replaceChildren();
  jp.teams.forEach((t,i)=>{
    const c=el("div","team");
    const inp=el("input"); inp.value=t.name; inp.setAttribute("aria-label",`Team ${i+1} name`); inp.maxLength=16;
    inp.addEventListener("input",()=>{ t.name=inp.value||`Team ${i+1}`; if(jp.open) renderJeopardy(); });
    c.append(inp, el("div","tscore",String(t.score)));
    box.append(c);
  });
  $("#jpAddTeam").disabled=jp.teams.length>=4; $("#jpDropTeam").disabled=jp.teams.length<=1;
}
function renderJeopardy(){
  renderTeams();
  const b=$("#jpBoard"), clue=$("#jpClue");
  if(!jp.board.length || !jp.board[0].length || !jp.board[0][0].p){ b.replaceChildren(el("p","note","No verses yet. Pick another week or add a verse.")); clue.hidden=true; return; }
  if(jp.open){
    b.hidden=true; clue.hidden=false; clue.replaceChildren();
    const o=jp.open;
    clue.append(el("div","jpcat",`${o.cat.name} \u00b7 ${o.value}`), el("p","jpq",o.q));
    if(!jp.reveal){ const s=el("button","btn sun","Show answer"); s.addEventListener("click",()=>{ jp.reveal=true; renderJeopardy(); }); clue.append(s); }
    else {
      clue.append(el("p","jpa",o.a));
      clue.append(el("p","note","Who got it?"));
      const row=el("div","row");
      jp.teams.forEach(t=>{ const x=el("button","btn",`${t.name} +${o.value}`); x.addEventListener("click",()=>{ t.score+=o.value; closeClue(); }); row.append(x); });
      const n=el("button","btn alt","Nobody"); n.addEventListener("click",closeClue); row.append(n);
      clue.append(row);
    }
    return;
  }
  b.hidden=false; clue.hidden=true; b.replaceChildren();
  CATS.forEach(c=>b.append(el("div","jphead",c.name)));
  for(let r=0;r<5;r++) jp.board.forEach(col=>{
    const cell=col[r]; const x=el("button","jpcell"+(cell.used?" used":""), cell.used?"":String(cell.value));
    x.disabled=cell.used; x.setAttribute("aria-label",`${cell.cat.name} for ${cell.value}`);
    x.addEventListener("click",()=>{ jp.open=cell; jp.reveal=false; cell.used=true; renderJeopardy(); });
    b.append(x);
  });
  const left=jp.board.flat().filter(c=>!c.used).length;
  const best=Math.max(...jp.teams.map(t=>t.score));
  $("#jpStatus").textContent = left ? `${left} clue${left===1?"":"s"} left` : (best>0 ? `Game over! ${jp.teams.filter(t=>t.score===best).map(t=>t.name).join(" and ")} win${jp.teams.filter(t=>t.score===best).length>1?"":"s"}!` : "Game over!");
}
function closeClue(){ jp.open=null; jp.reveal=false; renderJeopardy();
  if(jp.board.flat().every(c=>c.used) && window.Rewards) Rewards.win("jeopardy",20,"Jeopardy board finished!"); }

/* ================= Which verse? quiz ================= */
const qz={ q:null, n:0, right:0, streak:0, answered:false, ROUND:10 };
function newQuizRound(){ qz.n=0; qz.right=0; qz.streak=0; nextQuiz(); }
function nextQuiz(){
  const ps=pool(4); qz.answered=false;
  if(ps.length<2){ qz.q=null; renderQuiz(); return; }
  const target=shuffle(ps.slice(0,Math.max(deck.all.length,2)))[0];
  const others=shuffle(ps.filter(p=>p.id!==target.id && p.ref!==target.ref)).slice(0,3);
  qz.q={ target, phrase:phraseOf(target,5,10), opts:shuffle([target,...others]) };
  renderQuiz();
}
function renderQuiz(){
  const box=$("#quizBox"); box.replaceChildren();
  if(!qz.q){ box.append(el("p","note","Add at least two verses to play.")); $("#quizScore").textContent=""; return; }
  if(qz.n>=qz.ROUND && !qz.answered){
    box.append(el("div","win",`You got ${qz.right} of ${qz.ROUND}!` + (qz.right===qz.ROUND?" A perfect round!":qz.right>=7?" Great job!":" Keep practicing!")));
    const again=el("button","btn","Play again"); again.addEventListener("click",newQuizRound); box.append(again);
    $("#quizScore").textContent=""; return;
  }
  box.append(el("p","quizq scripture","\u201c"+qz.q.phrase+"\u201d"));
  const opts=el("div","quizopts");
  qz.q.opts.forEach(p=>{
    const b=el("button","qopt",p.ref);
    if(qz.answered){ if(p.id===qz.q.target.id) b.classList.add("right"); else if(p.id===qz.picked) b.classList.add("wrong"); b.disabled=true; }
    b.addEventListener("click",()=>{ if(qz.answered) return; qz.answered=true; qz.picked=p.id; qz.n++;
      if(p.id===qz.q.target.id){ qz.right++; qz.streak++; } else qz.streak=0; renderQuiz();
      if(qz.n>=qz.ROUND && window.Rewards){ const perfect=qz.right===qz.ROUND; if(perfect) Rewards.win("quizPerfect",5,"A perfect round!"); Rewards.win("quiz",Math.max(2,2*qz.right),`${qz.right} of ${qz.ROUND} right`); } });
    opts.append(b);
  });
  box.append(opts);
  if(qz.answered){
    box.append(el("p","note", qz.picked===qz.q.target.id ? (qz.streak>=3?`Right! ${qz.streak} in a row!`:"Right!") : `It's ${qz.q.target.ref}.`));
    const nx=el("button","btn",qz.n>=qz.ROUND?"See your score":"Next question"); nx.addEventListener("click",nextQuiz); box.append(nx);
  }
  $("#quizScore").textContent=`Question ${Math.min(qz.n+(qz.answered?0:1),qz.ROUND)} of ${qz.ROUND} \u00b7 ${qz.right} right`;
}

/* ================= wiring ================= */
$("#hangMode").querySelectorAll("button").forEach(b=>b.addEventListener("click",()=>{ hm.mode=b.dataset.m; newHang(); }));
$("#hangNew").addEventListener("click",newHang);
$("#hangHintBtn").addEventListener("click",()=>{ hm.hint=true; renderHang(); });
document.addEventListener("keydown",e=>{
  if($("#panel-hang").hidden || e.ctrlKey||e.metaKey||e.altKey) return;
  if(/^[a-z]$/i.test(e.key) && !(e.target instanceof HTMLInputElement) && !(e.target instanceof HTMLTextAreaElement)) guessHang(e.key.toUpperCase());
});
$("#jpNew").addEventListener("click",newJeopardy);
$("#jpAddTeam").addEventListener("click",()=>{ if(jp.teams.length<4){ jp.teams.push({name:`Team ${jp.teams.length+1}`,score:0}); renderJeopardy(); } });
$("#jpDropTeam").addEventListener("click",()=>{ if(jp.teams.length>1){ jp.teams.pop(); renderJeopardy(); } });
$("#quizNew").addEventListener("click",newQuizRound);

window.gamesRebuild = function(){ newHang(); newJeopardy(); newQuizRound(); };
if(typeof YEAR!=="undefined" && YEAR) window.gamesRebuild();
})();
