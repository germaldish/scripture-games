/* Extra games: Hangman ("keep your lamp lit"), Scripture Jeopardy, Which Verse? quiz, and Crossword.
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
  const hit=hm.answer.includes(ch); if(!hit) hm.miss++;
  const solved=[...hm.answer].every(c=>!/[A-Z]/.test(c)||hm.guessed.has(c));
  if(solved||hm.miss>=MAXMISS) hm.done=true;
  renderHang();
  if(!solved) sfx(hm.miss>=MAXMISS ? "lose" : hit ? "correct" : "wrong");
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
const jpPrefs=(()=>{ try{ return Object.assign({time:30,sound:true,minus:true}, JSON.parse(localStorage.getItem("sm-jp")||"{}")); }catch(e){ return {time:30,sound:true,minus:true}; } })();
const saveJp=()=>{ try{ localStorage.setItem("sm-jp",JSON.stringify(jpPrefs)); }catch(e){} };
const jp={ board:[], teams:[{name:"Team 1",score:0},{name:"Team 2",score:0}], open:null, reveal:false, left:0, timer:null, timeUp:false, left_page:false, missed:new Set() };
try{ const t=JSON.parse(localStorage.getItem("sm-jp-teams")||"null"); if(Array.isArray(t)&&t.length) jp.teams=t.slice(0,4).map((n,i)=>({name:String(n||`Team ${i+1}`).slice(0,16),score:0})); }catch(e){}
const saveTeams=()=>{ try{ localStorage.setItem("sm-jp-teams",JSON.stringify(jp.teams.map(t=>t.name))); }catch(e){} };

/* Sound: an original tune made on the fly with Web Audio (no recordings). */
const Snd=(()=>{
  let ctx=null, loop=null;
  const ac=()=>{ if(window.Sfx && Sfx.muted) return null; if(!ctx){ const A=window.AudioContext||window.webkitAudioContext; if(!A) return null; ctx=new A(); } if(ctx.state==="suspended") ctx.resume(); return ctx; };
  const hz=m=>440*Math.pow(2,(m-69)/12);
  function note(m,t,len,type="triangle",vol=.13){ const c=ac(); if(!c) return; const o=c.createOscillator(), g=c.createGain();
    o.type=type; o.frequency.value=hz(m); g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(vol,t+.015); g.gain.exponentialRampToValueAtTime(.0005,t+len);
    o.connect(g).connect(c.destination); o.start(t); o.stop(t+len+.05); }
  // "Thinking Tune": a bouncy pentatonic loop written for this site, with a soft bass on the beat.
  const MEL=[67,72,76,72, 74,72,69,72, 67,72,76,79, 77,76,74,null, 65,69,72,69, 71,69,67,69, 64,67,72,76, 74,72,71,null];
  const BASS=[48,48,53,53,48,48,55,55];
  return {
    unlock(){ ac(); },
    start(){ this.stop(); if(!jpPrefs.sound) return; const c=ac(); if(!c) return; const step=.19; let i=0, t=c.currentTime+.05;
      loop=setInterval(()=>{ while(t<c.currentTime+.4){ const m=MEL[i%MEL.length]; if(m) note(m,t,.17,"triangle",.11); if(i%4===0) note(BASS[(i/4|0)%BASS.length],t,.35,"sine",.16); i++; t+=step; } },80); },
    stop(){ if(loop){ clearInterval(loop); loop=null; } },
    tick(last){ if(!jpPrefs.sound) return; const c=ac(); if(c) note(last?84:79,c.currentTime,.12,"square",.06); },
    buzz(){ this.stop(); if(!jpPrefs.sound) return; const c=ac(); if(!c) return; const t=c.currentTime; note(43,t,.7,"sawtooth",.12); note(44,t,.7,"sawtooth",.08); },
    yes(){ if(!jpPrefs.sound) return; const c=ac(); if(!c) return; const t=c.currentTime; note(72,t,.15); note(76,t+.1,.15); note(79,t+.2,.35); },
    no(){ if(!jpPrefs.sound) return; const c=ac(); if(!c) return; const t=c.currentTime; note(60,t,.2,"square",.05); note(55,t+.18,.35,"square",.05); }
  };
})();

/* The site-wide mute (sounds.js) also stops the Jeopardy music. */
window.gamesSoundOff=()=>Snd.stop();

function clueFor(cat,p){
  const w=gw(p.text);
  if(cat==="book") return { q:`Which book is this from? “${phraseOf(p,4,9)}”`, a:bookOf(p.ref) };
  if(cat==="ref") return { q:`Give the reference: “${phraseOf(p,4,9)}”`, a:p.ref };
  if(cat==="finish"){
    const n=Math.max(3,Math.min(8,Math.floor(w.length/2)));
    return { q:`${p.ref}: “${w.slice(0,n).join(" ")} …” What comes next?`, a:w.slice(n,n+6).join(" ")+(w.length>n+6?" …":"") };
  }
  // missing word: a window of up to 18 words around a big word
  const idx=w.map((x,i)=>i).filter(i=>big(w[i]));
  const k=idx.length?shuffle(idx)[0]:Math.floor(w.length/2);
  const s=Math.max(0,k-9), e=Math.min(w.length,k+9);
  const word=bare(w[k]);
  const shown=w.slice(s,e).map((x,i)=>i+s===k? x.replace(word,"_____") : x).join(" ");
  return { q:`${p.ref}: “${s>0?"… ":""}${shown}${e<w.length?" …":""}”`, a:word };
}
function newJeopardy(){
  stopClock(); lockTabs(false);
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
  // one hidden Daily Double, worth twice as much
  if(jp.board.length && jp.board[0].length===5){ const col=jp.board[Math.floor(Math.random()*jp.board.length)]; col[2+Math.floor(Math.random()*3)].dd=true; }
  jp.open=null; jp.reveal=false; jp.teams.forEach(t=>t.score=0); renderJeopardy();
}
/* While a clue is open, the other tabs (where the verses are) are locked, and leaving the page forfeits the clue. */
function lockTabs(on){ document.body.classList.toggle("jp-lock",on); }
function stopClock(){ if(jp.timer){ clearInterval(jp.timer); jp.timer=null; } Snd.stop(); }
function startClock(){
  stopClock(); jp.timeUp=false;
  if(!jpPrefs.time){ jp.left=0; return; }
  jp.left=jpPrefs.time; Snd.start();
  jp.timer=setInterval(()=>{
    jp.left--;
    if(jp.left<=5 && jp.left>0){ Snd.stop(); Snd.tick(false); }
    if(jp.left<=0){ stopClock(); jp.timeUp=true; jp.reveal=true; Snd.buzz(); renderJeopardy(); return; }
    paintClock();
  },1000);
}
function paintClock(){
  const c=$("#jpClock"); if(!c) return;
  c.querySelector("b").textContent=String(Math.max(0,jp.left));
  c.querySelector("i").style.width=(100*jp.left/jpPrefs.time)+"%";
  c.classList.toggle("hurry", jp.left<=5);
}
document.addEventListener("visibilitychange",()=>{
  if(document.hidden && jp.open && !jp.reveal && (!jp.open.dd || jp.open.ddSeen)){ jp.left_page=true; stopClock(); }
  else if(!document.hidden && jp.left_page && jp.open){ jp.reveal=true; renderJeopardy(); }
});
function openClue(cell){
  Snd.unlock(); jp.open=cell; jp.reveal=false; jp.left_page=false; jp.timeUp=false; jp.missed=new Set(); cell.used=true; lockTabs(true);
  renderJeopardy(); if(!cell.dd) startClock();
}
function renderTeams(){
  const box=$("#jpTeams"); box.replaceChildren();
  jp.teams.forEach((t,i)=>{
    const c=el("label","team");
    c.append(el("span","tpen","✎"));
    const inp=el("input"); inp.value=t.name; inp.placeholder=`Team ${i+1}`; inp.setAttribute("aria-label",`Team ${i+1} name (tap to rename)`); inp.maxLength=16;
    inp.addEventListener("input",()=>{ t.name=inp.value.trim()||`Team ${i+1}`; saveTeams(); });
    inp.addEventListener("focus",()=>inp.select());
    c.append(inp, el("div","tscore",String(t.score)));
    box.append(c);
  });
  $("#jpAddTeam").disabled=jp.teams.length>=4; $("#jpDropTeam").disabled=jp.teams.length<=1;
  const tm=$("#jpTime"); if(tm) tm.value=String(jpPrefs.time);
  const sd=$("#jpSound"); if(sd){ sd.textContent=jpPrefs.sound?"🔊 Sound on":"🔇 Sound off"; sd.setAttribute("aria-pressed",jpPrefs.sound); }
  const mn=$("#jpMinus"); if(mn) mn.checked=jpPrefs.minus;
}
function renderJeopardy(){
  renderTeams();
  const b=$("#jpBoard"), clue=$("#jpClue");
  if(!jp.board.length || !jp.board[0].length || !jp.board[0][0].p){ b.replaceChildren(el("p","note","No verses yet. Pick another week or add a verse.")); clue.hidden=true; return; }
  if(jp.open){
    b.hidden=true; clue.hidden=false; clue.replaceChildren();
    const o=jp.open, val=o.dd?o.value*2:o.value;
    if(o.dd && !o.ddSeen){
      clue.append(el("div","jpdd","Daily Double!"), el("p","note",`This clue is worth ${val} points. Ready?`));
      const go=el("button","btn sun","Show the clue"); go.addEventListener("click",()=>{ o.ddSeen=true; renderJeopardy(); startClock(); }); clue.append(go); return;
    }
    clue.append(el("div","jpcat",`${o.cat.name} · ${val}${o.dd?" · Daily Double":""}`), el("p","jpq",o.q));
    if(jpPrefs.time && !jp.reveal){
      const ck=el("div","jpclock"); ck.id="jpClock"; ck.append(el("b",null,String(jp.left))); const bar=el("span","jpbar"); bar.append(el("i")); ck.append(bar); clue.append(ck); paintClock();
    }
    if(!jp.reveal){
      const s=el("button","btn sun",jpPrefs.time?"Stop the clock and show the answer":"Show answer");
      s.addEventListener("click",()=>{ stopClock(); jp.reveal=true; renderJeopardy(); }); clue.append(s);
    } else {
      if(jp.left_page) clue.append(el("p","jpwarn","Someone left the game while the clue was up, so nobody gets points for this one."));
      else if(jp.timeUp) clue.append(el("p","jpwarn","⏰ Time's up! Nobody gets points for this one."));
      clue.append(el("p","jpa",o.a));
      const row=el("div","row");
      if(!jp.left_page && !jp.timeUp){
        clue.append(el("p","note", jpPrefs.minus ? "Who got it right? Tap ✗ for a team that guessed wrong (they lose the points)." : "Who got it?"));
        jp.teams.forEach((t,i)=>{
          const g=el("span","jpscore");
          const x=el("button","btn",`✓ ${t.name} +${val}`); x.disabled=jp.missed.has(i);
          x.addEventListener("click",()=>{ t.score+=val; Snd.yes(); closeClue(); }); g.append(x);
          if(jpPrefs.minus){ const n=el("button","btn alt",`✗ −${val}`); n.setAttribute("aria-label",`${t.name} got it wrong, minus ${val}`); n.disabled=jp.missed.has(i);
            n.addEventListener("click",()=>{ t.score-=val; jp.missed.add(i); Snd.no(); renderJeopardy(); }); g.append(n); }
          row.append(g);
        });
      }
      const n=el("button","btn alt",jp.left_page||jp.timeUp?"Back to the board":"Nobody"); n.addEventListener("click",closeClue); row.append(n);
      clue.append(row);
    }
    return;
  }
  b.hidden=false; clue.hidden=true; b.replaceChildren();
  CATS.forEach(c=>b.append(el("div","jphead",c.name)));
  for(let r=0;r<5;r++) jp.board.forEach(col=>{
    const cell=col[r]; const x=el("button","jpcell"+(cell.used?" used":""), cell.used?"":String(cell.value));
    x.disabled=cell.used; x.setAttribute("aria-label",`${cell.cat.name} for ${cell.value}`);
    x.addEventListener("click",()=>openClue(cell));
    b.append(x);
  });
  const left=jp.board.flat().filter(c=>!c.used).length;
  const best=Math.max(...jp.teams.map(t=>t.score));
  $("#jpStatus").textContent = left ? `${left} clue${left===1?"":"s"} left` : (best>0 ? `Game over! ${jp.teams.filter(t=>t.score===best).map(t=>t.name).join(" and ")} win${jp.teams.filter(t=>t.score===best).length>1?"":"s"}!` : "Game over!");
}
function closeClue(){ stopClock(); lockTabs(false); jp.open=null; jp.reveal=false; jp.left_page=false; jp.timeUp=false; renderJeopardy();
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
      if(qz.n<qz.ROUND || !window.Rewards) sfx(p.id===qz.q.target.id?"correct":"wrong",{step:qz.streak-1});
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
$("#jpAddTeam").addEventListener("click",()=>{ if(jp.teams.length<4){ jp.teams.push({name:`Team ${jp.teams.length+1}`,score:0}); saveTeams(); renderJeopardy(); } });
$("#jpDropTeam").addEventListener("click",()=>{ if(jp.teams.length>1){ jp.teams.pop(); saveTeams(); renderJeopardy(); } });
$("#jpTime").addEventListener("change",e=>{ jpPrefs.time=+e.target.value; saveJp(); });
$("#jpSound").addEventListener("click",()=>{ jpPrefs.sound=!jpPrefs.sound; saveJp(); if(!jpPrefs.sound) Snd.stop(); else if(jp.timer) Snd.start(); renderTeams(); });
$("#jpMinus").addEventListener("change",e=>{ jpPrefs.minus=e.target.checked; saveJp(); });
$("#quizNew").addEventListener("click",newQuizRound);


/* ================= Crossword =================
   Built from one verse. Answers are words from it; the clue is the verse itself, shown with numbered blanks. */
const xw={ v:0, level:"easy", words:[], W:0, H:0, cells:{}, dir:"a", active:null, solved:false, revealed:false };
try{ xw.level=localStorage.getItem("sm-x-level")||"easy"; }catch(e){}
const XMAX=13;
function xLayout(words){
  let best=null;
  for(let trial=0;trial<80;trial++){
    const order = trial===0 ? [...words].sort((a,b)=>b.length-a.length) : [words.slice().sort((a,b)=>b.length-a.length)[0], ...shuffle(words.slice().sort((a,b)=>b.length-a.length).slice(1))];
    const grid=new Map(), placed=[];
    const put=(w,r,c,d)=>{ for(let k=0;k<w.length;k++){ const key=(d==="a"?r:r+k)+","+(d==="a"?c+k:c); const o=grid.get(key)||{ch:w[k],dirs:new Set()}; o.dirs.add(d); grid.set(key,o); } placed.push({w,r,c,d}); };
    const at=(r,c)=>grid.get(r+","+c);
    const box=()=>{ let r0=1e9,r1=-1e9,c0=1e9,c1=-1e9; grid.forEach((v,k)=>{ const [r,c]=k.split(",").map(Number); r0=Math.min(r0,r);r1=Math.max(r1,r);c0=Math.min(c0,c);c1=Math.max(c1,c); }); return {r0,r1,c0,c1}; };
    const fits=(w,r,c,d)=>{
      const dr=d==="a"?0:1, dc=d==="a"?1:0; let cross=0;
      if(at(r-dr,c-dc) || at(r+dr*w.length,c+dc*w.length)) return -1;
      for(let k=0;k<w.length;k++){
        const rr=r+dr*k, cc=c+dc*k, o=at(rr,cc);
        if(o){ if(o.ch!==w[k] || o.dirs.has(d)) return -1; cross++; }
        else if(at(rr+dc,cc+dr) || at(rr-dc,cc-dr)) return -1;   // no touching side by side
      }
      const b=box(), nb={ r0:Math.min(b.r0,r), r1:Math.max(b.r1,r+dr*(w.length-1)), c0:Math.min(b.c0,c), c1:Math.max(b.c1,c+dc*(w.length-1)) };
      if(nb.r1-nb.r0+1>XMAX || nb.c1-nb.c0+1>XMAX) return -1;
      return cross;
    };
    put(order[0],0,0,"a");
    let left=order.slice(1);
    for(let pass=0;pass<2;pass++){
      const still=[];
      for(const w of left){
        const opts=[];
        grid.forEach((o,key)=>{ const [r,c]=key.split(",").map(Number);
          for(let i=0;i<w.length;i++) if(w[i]===o.ch) for(const d of ["a","d"]){ if(o.dirs.has(d)) continue;
            const sr=d==="a"?r:r-i, sc=d==="a"?c-i:c, x=fits(w,sr,sc,d); if(x>0) opts.push({x,sr,sc,d}); } });
        if(opts.length){ const top=Math.max(...opts.map(o=>o.x)); const o=shuffle(opts.filter(o=>o.x===top))[0]; put(w,o.sr,o.sc,o.d); }
        else still.push(w);
      }
      left=still;
    }
    const b=box(), area=(b.r1-b.r0+1)*(b.c1-b.c0+1), score=placed.length*1000-area;
    if(!best || score>best.score) best={score,placed,b};
  }
  const {placed,b}=best;
  return { W:b.c1-b.c0+1, H:b.r1-b.r0+1, words:placed.map(p=>({w:p.w, r:p.r-b.r0, c:p.c-b.c0, d:p.d})) };
}
function newCross(){
  const item=deck.all[Math.min(xw.v,deck.all.length-1)];
  xw.cells={}; xw.active=null; xw.solved=false; xw.revealed=false; xw.dir="a"; xw.words=[];
  if(item){
    const all=[...new Set(item.text.toUpperCase().replace(/[^A-Z\s]/g," ").split(/\s+/).filter(w=>w.length>=3 && w.length<=XMAX && !STOP.has(w)))];
    let pick=all.filter(w=>w.length>=4); if(pick.length<5) pick=all;
    pick=shuffle(pick).slice(0,10);
    if(pick.length){
      const L=xLayout(pick); xw.W=L.W; xw.H=L.H;
      // number the starts in reading order
      const starts=[...new Set(L.words.map(w=>w.r*100+w.c))].sort((a,b)=>a-b);
      xw.words=L.words.map(w=>({...w, n:starts.indexOf(w.r*100+w.c)+1})).sort((a,b)=>a.n-b.n||(a.d<b.d?-1:1));
      xw.words.forEach(w=>{ for(let k=0;k<w.w.length;k++){ const r=w.d==="a"?w.r:w.r+k, c=w.d==="a"?w.c+k:w.c, key=r+","+c;
        const cell=xw.cells[key]||(xw.cells[key]={r,c,ch:w.w[k],val:"",given:false,words:[]}); cell.words.push(w);
        if(k===0){ cell.n=w.n; if(xw.level==="easy"){ cell.given=true; cell.val=w.w[0]; } } } });
    }
  }
  renderCross();
}
const xKey=(r,c)=>r+","+c;
function xWordAt(cell,dir){ return cell.words.find(w=>w.d===dir) || cell.words[0]; }
function xFocus(cell){ const inp=document.querySelector(`#xGrid input[data-k="${xKey(cell.r,cell.c)}"]`); if(inp){ inp.focus(); inp.select&&inp.select(); } }
function xDone(w){ return [...w.w].every((ch,k)=>{ const cell=xw.cells[xKey(w.d==="a"?w.r:w.r+k, w.d==="a"?w.c+k:w.c)]; return cell.val===ch; }); }
function xPaint(){
  const cur=xw.active?xWordAt(xw.active,xw.dir):null, on=new Set();
  if(cur) for(let k=0;k<cur.w.length;k++) on.add(xKey(cur.d==="a"?cur.r:cur.r+k, cur.d==="a"?cur.c+k:cur.c));
  document.querySelectorAll("#xGrid .xcell").forEach(d=>d.classList.toggle("hl",on.has(d.dataset.k)));
  document.querySelectorAll("#xVerse .xb").forEach(s=>s.classList.toggle("now",!!cur && s.dataset.w===cur.w));
  xw.words.forEach(w=>{ document.querySelectorAll(`#xVerse .xb[data-w="${w.w}"]`).forEach(s=>{ const d=xDone(w); s.classList.toggle("ok",d); s.querySelector(".xt").textContent = d ? w.w.toLowerCase() : "_".repeat(w.w.length); }); });
  document.querySelectorAll("#xBank span").forEach(s=>s.classList.toggle("got", xw.words.some(w=>w.w===s.textContent && xDone(w))));
  const left=xw.words.filter(w=>!xDone(w)).length, filled=xw.words.length-left;
  if(left && !xw.revealed && filled>(xw.heard||0)) sfx("correct",{step:filled});
  xw.heard=filled;
  if(!xw.words.length) $("#xNote").textContent="";
  else if(!left){
    $("#xNote").textContent = xw.revealed ? "Here are the answers. Try a new puzzle!" : "You solved the crossword! 🎉";
    if(!xw.solved && !xw.revealed){ xw.solved=true; if(window.Rewards) Rewards.win("cross", xw.level==="hard"?20:15, "Crossword solved!"); }
  } else $("#xNote").textContent=`${xw.words.length-left} of ${xw.words.length} words filled in`;
}
function xMove(cell,step){
  const w=xWordAt(cell,xw.dir), dr=w.d==="a"?0:1, dc=w.d==="a"?1:0;
  let r=cell.r+dr*step, c=cell.c+dc*step, nx=xw.cells[xKey(r,c)];
  while(nx && nx.given && step){ r+=dr*step; c+=dc*step; nx=xw.cells[xKey(r,c)]; }
  if(nx){ xw.dir=w.d; xw.active=nx; xFocus(nx); }
}
function renderCross(){
  picker("#crossPick",()=>xw.v,i=>{ xw.v=i; newCross(); });
  document.querySelectorAll("#crossLevel .chip").forEach(b=>b.setAttribute("aria-pressed",b.dataset.l===xw.level));
  $("#crossHow").textContent = xw.level==="easy" ? "First letters are filled in, with a word bank to help." : "No first letters and no word bank.";
  const g=$("#xGrid"), vb=$("#xVerse"), bank=$("#xBank");
  g.replaceChildren(); vb.replaceChildren(); bank.replaceChildren();
  const item=deck.all[Math.min(xw.v,deck.all.length-1)];
  if(!item || !xw.words.length){ g.append(el("p","note","No verse to make a crossword from. Pick another week or add a verse.")); $("#xNote").textContent=""; return; }
  // the verse with numbered blanks
  vb.append(el("b","xref",item.ref+" "));
  const label={}; xw.words.forEach(w=>{ (label[w.w]=label[w.w]||[]).push(w.n+(w.d==="a"?"→":"↓")); });
  item.text.split(/(\s+)/).forEach(tok=>{
    const m=tok.match(/^([^A-Za-z]*)([A-Za-z]+)([^A-Za-z]*)$/), up=m&&m[2].toUpperCase();
    if(m && label[up]){
      const s=el("span","xb"); s.dataset.w=up; s.tabIndex=0; s.setAttribute("role","button");
      s.append(el("sup",null,label[up].join(" ")), el("span","xt","_".repeat(up.length)));
      const go=()=>{ const w=xw.words.find(x=>x.w===up); const c=xw.cells[xKey(w.r,w.c)]; xw.dir=w.d; xw.active=c; xFocus(c.given?(xw.cells[xKey(w.d==="a"?w.r:w.r+1,w.d==="a"?w.c+1:w.c)]||c):c); xPaint(); };
      s.addEventListener("click",go); s.addEventListener("keydown",e=>{ if(e.key==="Enter"||e.key===" "){ e.preventDefault(); go(); } });
      vb.append(m[1], s, m[3]);
    } else vb.append(tok);
  });
  if(xw.level==="easy") shuffle([...new Set(xw.words.map(w=>w.w))]).forEach(w=>bank.append(el("span",null,w)));
  bank.hidden = xw.level!=="easy";
  // the grid
  g.style.gridTemplateColumns=`repeat(${xw.W},minmax(0,1fr))`; g.style.maxWidth=Math.min(560, xw.W*44)+"px";
  for(let r=0;r<xw.H;r++) for(let c=0;c<xw.W;c++){
    const cell=xw.cells[xKey(r,c)];
    if(!cell){ g.append(el("div","xblock")); continue; }
    const d=el("div","xcell"+(cell.given?" given":"")); d.dataset.k=xKey(r,c);
    if(cell.n) d.append(el("span","xn",String(cell.n)));
    const inp=el("input"); inp.dataset.k=xKey(r,c); inp.value=cell.val; inp.autocomplete="off"; inp.setAttribute("autocapitalize","characters"); inp.spellcheck=false;
    inp.setAttribute("aria-label",`Row ${r+1}, column ${c+1}`+(cell.n?`, clue ${cell.n}`:""));
    if(cell.given) inp.readOnly=true;
    inp.addEventListener("pointerdown",()=>{ if(xw.active===cell && cell.words.length>1){ xw.dir=xw.dir==="a"?"d":"a"; } else if(!cell.words.some(w=>w.d===xw.dir)) xw.dir=cell.words[0].d; xw.active=cell; setTimeout(xPaint); });
    inp.addEventListener("focus",()=>{ xw.active=cell; if(!cell.words.some(w=>w.d===xw.dir)) xw.dir=cell.words[0].d; xPaint(); });
    inp.addEventListener("input",()=>{
      if(cell.given){ inp.value=cell.val; return; }
      const ch=(inp.value.match(/[A-Za-z]/g)||[]).pop(); cell.val=ch?ch.toUpperCase():""; inp.value=cell.val; d.classList.remove("bad");
      if(cell.val) xMove(cell,1); xPaint();
    });
    inp.addEventListener("keydown",e=>{
      if(e.key==="Backspace" && !inp.value){ e.preventDefault(); xMove(cell,-1); const a=xw.active; if(a&&!a.given&&a!==cell){ a.val=""; const i2=document.querySelector(`#xGrid input[data-k="${xKey(a.r,a.c)}"]`); if(i2) i2.value=""; xPaint(); } }
      const arrows={ArrowRight:["a",1],ArrowLeft:["a",-1],ArrowDown:["d",1],ArrowUp:["d",-1]};
      if(arrows[e.key]){ e.preventDefault(); const [dd,st]=arrows[e.key]; const r2=cell.r+(dd==="d"?st:0), c2=cell.c+(dd==="a"?st:0), nx=xw.cells[xKey(r2,c2)]; if(nx){ if(nx.words.some(w=>w.d===dd)) xw.dir=dd; xw.active=nx; xFocus(nx); } }
    });
    d.append(inp); g.append(d);
  }
  xPaint();
}
$("#xNew").addEventListener("click",newCross);
$("#xCheck").addEventListener("click",()=>{
  let bad=0; Object.values(xw.cells).forEach(c=>{ const wrong=c.val && c.val!==c.ch; if(wrong) bad++; document.querySelector(`#xGrid .xcell[data-k="${xKey(c.r,c.c)}"]`)?.classList.toggle("bad",wrong); });
  if(xw.words.some(w=>!xDone(w))) $("#xNote").textContent = bad ? `${bad} letter${bad===1?" isn't":"s aren't"} right yet (shown in red).` : "Everything so far is right. Keep going!";
});
$("#xReveal").addEventListener("click",()=>{ xw.revealed=true; Object.values(xw.cells).forEach(c=>c.val=c.ch); renderCross(); });
document.querySelectorAll("#crossLevel .chip").forEach(b=>b.addEventListener("click",()=>{ xw.level=b.dataset.l; try{localStorage.setItem("sm-x-level",xw.level);}catch(e){} newCross(); }));

window.gamesRebuild = function(){ newHang(); newJeopardy(); newQuizRound(); newCross(); };
if(typeof YEAR!=="undefined" && YEAR) window.gamesRebuild();
})();
