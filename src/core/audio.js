import { S } from "./state.js";
import { rIdx } from "./catalog.js";

/* =========================================================
   音效（用 WebAudio 即時合成，不需要音檔）與震動
   ========================================================= */
export const SFX = {
  ctx:null, nb:null,
  init(){
    if(this.ctx) return;
    try{
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      const len = this.ctx.sampleRate * 1.5; this.nb = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.nb.getChannelData(0); for(let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }catch(e){}
  },
  ok(){ return S.sound && this.ctx; },
  /* 音調 */
  t(f, dur, o = {}){
    if(!this.ok()) return; const c = this.ctx, t0 = c.currentTime + (o.at || 0), os = c.createOscillator(), g = c.createGain();
    os.type = o.type || "sine"; os.frequency.setValueAtTime(f, t0); if(o.slide) os.frequency.exponentialRampToValueAtTime(Math.max(20, f * o.slide), t0 + dur);
    g.gain.setValueAtTime(.0001, t0); g.gain.exponentialRampToValueAtTime(o.vol || .15, t0 + (o.atk || .01)); g.gain.exponentialRampToValueAtTime(.0001, t0 + dur);
    os.connect(g).connect(c.destination); os.start(t0); os.stop(t0 + dur + .05);
  },
  /* 噪音（撕紙、刷卡） */
  n(dur, o = {}){
    if(!this.ok()) return; const c = this.ctx, t0 = c.currentTime + (o.at || 0), s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.nb; f.type = "bandpass"; f.Q.value = o.q || 1; f.frequency.setValueAtTime(o.f0 || 1000, t0); f.frequency.exponentialRampToValueAtTime(o.f1 || 3000, t0 + dur);
    g.gain.setValueAtTime(.0001, t0); g.gain.exponentialRampToValueAtTime(o.vol || .2, t0 + .02); g.gain.exponentialRampToValueAtTime(.0001, t0 + dur);
    s.connect(f).connect(g).connect(c.destination); s.start(t0); s.stop(t0 + dur + .05);
  },
  tap(){ this.t(700, .06, { type:"triangle", vol:.07 }); },
  charge(best){ for(let i = 0; i < 8; i++) this.t(90 + i*18 + (best >= 3 ? i*10 : 0), .13, { type:"sawtooth", vol:.035, at:i*.1 }); this.n(.9, { vol:.08, f0:300, f1: best >= 3 ? 4000 : 1500 }); },
  tear(){ this.n(.32, { vol:.4, f0:1500, f1:6000, q:.7 }); this.t(260, .25, { type:"triangle", vol:.1, slide:3, at:.03 }); },
  deal(i){ this.n(.07, { vol:.09, f0:2500, f1:4000, at:i*.06 }); },
  flip(){ this.n(.08, { vol:.14, f0:1800, f1:3500 }); this.t(1100, .05, { type:"triangle", vol:.05 }); },
  reveal(r){
    const notes = { N:[660], R:[587,880], SR:[523,659,988], SSR:[523,659,784,1047], E:[440,523,659,880,1047], L:[523,659,784,988,1319,1568], UR:[523,659,784,1047,1319,1568,2093], M:[294,392,440,587,784,880,1175,1568] }[r];
    if(r === "SSR"){
      notes.forEach((f, i) => this.t(f, .42, { type:"triangle", vol:.11, at:i*.07 }));
      this.t(90, .8, { vol:.4, slide:.5 });
      [523,659,784,1047].forEach(f => this.t(f, 1.3, { type:"sine", vol:.05, at:.35, atk:.15 }));
    } else if(r === "E"){
      notes.forEach((f, i) => this.t(f, .5, { type:"sine", vol:.11, at:i*.065 }));
      notes.forEach((f, i) => this.t(f*1.5, .45, { type:"triangle", vol:.04, at:i*.065 + .04 }));
      this.n(.9, { vol:.08, f0:2500, f1:6500, at:.15 });
    } else if(r === "L"){
      this.t(65, 1.1, { vol:.45, slide:.45 });
      notes.forEach((f, i) => this.t(f, .65, { type:"triangle", vol:.11, at:i*.065 }));
      [1319,1568,1976].forEach((f, i) => this.t(f, .8, { type:"sine", vol:.06, at:.42 + i*.09 }));
      this.n(1.2, { vol:.1, f0:4000, f1:9500, at:.2 });
    } else if(r === "UR"){
      this.t(70, 1.2, { vol:.45, slide:.5 });
      notes.forEach((f, i) => { this.t(f, .9, { type:"triangle", vol:.1, at:i*.06 }); this.t(f*2, .6, { type:"sine", vol:.045, at:i*.06 + .03 }); });
      [1319,1568,2093,2637].forEach((f, i) => this.t(f, .9, { type:"square", vol:.025, at:.48 + i*.1 }));
      this.n(1.5, { vol:.12, f0:5500, f1:11000, at:.22 });
    } else if(r === "M"){
      this.t(45, 1.8, { vol:.55, slide:.38 });
      this.n(1.4, { vol:.18, f0:180, f1:3600, at:.08 });
      [196,294,392,587].forEach((f, i) => this.t(f, 2.2, { type:"sawtooth", vol:.045, at:.25 + i*.08, atk:.25 }));
      notes.forEach((f, i) => this.t(f, 1.0, { type:"triangle", vol:.1, at:.32 + i*.07 }));
    } else {
      notes.forEach((f, i) => this.t(f, .35, { type:"triangle", vol:.1, at:i*.075 }));
      if(rIdx(r) >= 2) notes.forEach((f, i) => this.t(f*2, .4, { type:"sine", vol:.04, at:i*.075 + .03 }));
    }
  },
  level(){ [392,523,659,784,1047,1319].forEach((f, i) => this.t(f, .22, { type:"square", vol:.045, at:i*.08 })); },
  melt(){ this.n(.55, { vol:.12, f0:5000, f1:700 }); [1568,2093,2637].forEach((f, i) => this.t(f, .35, { type:"sine", vol:.04, at:.05 + i*.07 })); this.coin(); },
  hit(){ this.n(.1, { vol:.2, f0:1800, f1:300, q:.8 }); this.t(160, .1, { type:"square", vol:.08, slide:.5 }); },
  crit(){ this.n(.16, { vol:.3, f0:3000, f1:200, q:.6 }); this.t(110, .22, { type:"sawtooth", vol:.15, slide:.4 }); this.t(1319, .12, { type:"square", vol:.04, at:.04 }); },
  win(){ [523,659,784,1047,1319].forEach((f, i) => this.t(f, .3, { type:"triangle", vol:.1, at:i*.1 })); this.t(1568, 1, { type:"sine", vol:.06, at:.5 }); },
  lose(){ [392,349,311,262].forEach((f, i) => this.t(f, .35, { type:"triangle", vol:.09, at:i*.18 })); },
  msg(){ this.t(988, .09, { type:"sine", vol:.07 }); this.t(1319, .18, { type:"sine", vol:.07, at:.09 }); },
  coin(){ this.t(988, .08, { type:"square", vol:.05 }); this.t(1319, .28, { type:"square", vol:.05, at:.08 }); }
};
export function vib(p){ if(S.vib && navigator.vibrate) try{ navigator.vibrate(p); }catch(e){} }
if(typeof document !== "undefined") document.addEventListener("pointerdown", () => { SFX.init(); if(SFX.ctx && SFX.ctx.state === "suspended") SFX.ctx.resume(); }, { capture:true });
