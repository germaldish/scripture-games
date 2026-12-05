/* Sounds: short, cheerful effects made on the fly with Web Audio. No recordings, so nothing is copyrighted.
   Sfx.play(name, {step}) plays one; Sfx.muted / Sfx.setMuted(bool) is remembered on this device ("sm-sound").
   Any button tap gets a soft click unless something louder played for the same tap.
   Names: tap, flip, correct, wrong, xp, check, uncheck, win, streak, goal, badge, levelup, lose, whoosh. */
(function(){
let ctx=null, master=null, noiseBuf=null, lastPlay=0;
let muted=false; try{ muted=localStorage.getItem("sm-sound")==="off"; }catch(e){}

function ac(){
  if(muted) return null;
  if(!ctx){ const A=window.AudioContext||window.webkitAudioContext; if(!A) return null;
    ctx=new A(); master=ctx.createGain(); master.gain.value=.9;
    const comp=ctx.createDynamicsCompressor(); master.connect(comp).connect(ctx.destination); }
  if(ctx.state==="suspended") ctx.resume();
  return ctx;
}
const hz=m=>440*Math.pow(2,(m-69)/12);
/* One note with a quick attack and a soft tail. glide bends the pitch by that many semitones. */
function tone(m,t,len,{type="sine",vol=.12,glide=0,attack=.008}={}){
  const o=ctx.createOscillator(), g=ctx.createGain();
  o.type=type; o.frequency.setValueAtTime(hz(m),t);
  if(glide) o.frequency.exponentialRampToValueAtTime(hz(m+glide),t+len);
  g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(vol,t+attack); g.gain.exponentialRampToValueAtTime(.0005,t+len);
  o.connect(g).connect(master); o.start(t); o.stop(t+len+.05);
}
/* A bell: a sine with a quiet partial an octave and a fifth up. */
function bell(m,t,len,vol=.1){ tone(m,t,len,{vol}); tone(m+19,t,len*.6,{vol:vol*.25}); }
/* Filtered noise for swishes. */
function noise(t,len,{from=800,to=3000,vol=.08,q=1.2}={}){
  if(!noiseBuf){ noiseBuf=ctx.createBuffer(1,ctx.sampleRate*.6,ctx.sampleRate); const d=noiseBuf.getChannelData(0); for(let i=0;i<d.length;i++) d[i]=Math.random()*2-1; }
  const s=ctx.createBufferSource(), f=ctx.createBiquadFilter(), g=ctx.createGain();
  s.buffer=noiseBuf; f.type="bandpass"; f.Q.value=q; f.frequency.setValueAtTime(from,t); f.frequency.exponentialRampToValueAtTime(to,t+len);
  g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(vol,t+len*.3); g.gain.exponentialRampToValueAtTime(.0005,t+len);
  s.connect(f).connect(g).connect(master); s.start(t); s.stop(t+len+.05);
}

const SOUNDS={
  tap(t){ tone(88,t,.045,{vol:.035,glide:-5}); },
  flip(t){ noise(t,.12,{from:1800,to:500,vol:.07}); tone(79,t+.02,.06,{vol:.03}); },
  // A bright two-note "ding ding". step raises it a little for each right answer in a row.
  correct(t,o){ const k=Math.min(o.step||0,7); bell(79+k,t,.18,.11); bell(84+k,t+.09,.32,.12); },
  wrong(t){ tone(50,t,.16,{type:"triangle",vol:.16,glide:-3}); tone(46,t+.13,.26,{type:"triangle",vol:.14,glide:-4}); },
  xp(t){ [84,88,91].forEach((m,i)=>bell(m,t+i*.05,.16,.06)); },
  check(t){ tone(67,t,.08,{vol:.13,glide:12,attack:.004}); bell(91,t+.07,.22,.07); },
  uncheck(t){ tone(72,t,.09,{vol:.08,glide:-7}); },
  whoosh(t){ noise(t,.28,{from:400,to:4000,vol:.06}); },
  win(t){ [72,76,79,84].forEach((m,i)=>tone(m,t+i*.085,.22,{type:"triangle",vol:.11})); [72,76,79].forEach(m=>tone(m+12,t+.34,.6,{vol:.06})); bell(96,t+.36,.5,.05); },
  streak(t){ noise(t,.35,{from:300,to:2500,vol:.07,q:.8}); [69,74,78,81].forEach((m,i)=>tone(m,t+.12+i*.07,.2,{type:"triangle",vol:.09})); },
  goal(t){ [67,72,76].forEach((m,i)=>tone(m,t+i*.1,.16,{type:"square",vol:.04})); [72,79,84].forEach(m=>tone(m,t+.32,.7,{type:"triangle",vol:.08})); },
  badge(t){ [84,88,91,96,100].forEach((m,i)=>bell(m,t+i*.06,.5,.05)); tone(60,t,.6,{vol:.07}); noise(t+.05,.5,{from:5000,to:9000,vol:.03,q:3}); },
  levelup(t){
    const mel=[[67,0],[67,.12],[72,.24],[76,.42],[74,.6],[79,.78]];
    mel.forEach(([m,d])=>tone(m,t+d,.2,{type:"triangle",vol:.12}));
    [60,64,67,72].forEach(m=>tone(m+12,t+.98,1.2,{type:"triangle",vol:.06}));
    tone(48,t+.98,1.2,{vol:.12}); [91,96,100].forEach((m,i)=>bell(m,t+1.0+i*.08,.8,.045));
  },
  lose(t){ [67,64,60,55].forEach((m,i)=>tone(m,t+i*.16,.28,{type:"triangle",vol:.1,glide:i===3?-2:0})); },
};

const Sfx=window.Sfx={
  get muted(){ return muted; },
  setMuted(v){ muted=!!v; try{ localStorage.setItem("sm-sound",muted?"off":"on"); }catch(e){}
    if(muted && window.gamesSoundOff) gamesSoundOff();
    document.querySelectorAll(".sfx-btn").forEach(paint); },
  /* Play a sound now, or after delay seconds. */
  play(name,o={}){
    lastPlay=performance.now();
    const c=ac(), f=SOUNDS[name]; if(!c||!f) return;
    try{ f(c.currentTime+.01+(o.delay||0),o); }catch(e){}
  },
  /* A sound toggle button, used in the header bar. */
  button(){
    const b=document.createElement("button"); b.className="rpill sfx-btn"; b.type="button";
    b.addEventListener("click",()=>{ Sfx.setMuted(!muted); if(!muted) Sfx.play("check"); });
    paint(b); return b;
  },
};
function paint(b){ b.textContent=muted?"🔇":"🔊"; b.title=muted?"Sounds are off. Tap to turn them on.":"Sounds are on. Tap to turn them off."; b.setAttribute("aria-label",muted?"Turn sounds on":"Turn sounds off"); b.setAttribute("aria-pressed",String(!muted)); }

/* Soft click on any button tap, after the button's own handler: skipped if that handler already played a sound. */
let tapStart=0;
document.addEventListener("click",e=>{
  const b=e.target.closest("button,.tab,[role=button],input[type=checkbox],select"); if(!b || b.disabled || b.classList.contains("sfx-btn")) return;
  if(lastPlay>=tapStart) return;
  Sfx.play("tap");
});
document.addEventListener("click",()=>{ tapStart=performance.now(); },true);
})();
