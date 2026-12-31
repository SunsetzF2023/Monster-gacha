import { SKILLS } from "../data/skills.js";
import { BT, btEl, btHooks } from "./battle.js";
import { $, esc, fmt } from "../core/util.js";

/* =========================================================
   戰鬥畫面特效（v32）：只改外觀，戰鬥規則、數值、平衡完全不動
   ・每隻怪物腳下有光圈（我方藍、敵方紅），頭上有戰力徽章；血條扣血時有白色殘影
   ・正在行動的角色會亮起、微微放大
   ・每個技能依「屬性」有自己的動畫：火焰、冰霜、雷電、劇毒、暗影、聖光、星辰、爆炸、斬擊、連擊、
     重擊、射擊、吸血、咆哮、護盾、增益、詛咒……普攻依力／敏／智也不一樣
   ・必殺技有全畫面橫幅和閃光
   ・用包裝的方式接上 battle.js（btUnitEl、btSetHp、btPlay），不改原檔；按「跳過」時不播特效
   ========================================================= */
export const FX_COL = {
  fire:["#ff7a2a","#ffd23f"], ice:["#7fd8ff","#e8f9ff"], thunder:["#ffe94a","#ffffff"], poison:["#8fe04a","#3a8a2a"], dark:["#8a4ae0","#2a0f4a"],
  holy:["#fff2a8","#ffd25a"], cosmic:["#b07cff","#5cc8ff"], explode:["#ff5a2a","#ffd25a"], slash:["#ffffff","#ffe3a3"], multi:["#ffffff","#bfe9ff"],
  smash:["#ffcf7a","#a0602a"], arrow:["#ffffff","#7ab8ff"], drain:["#ff3a5a","#8a0f2a"], wave:["#ffffff","#ffd25a"], shield:["#7ab8ff","#d6efff"],
  buff:["#ffd25a","#ff9a3a"], curse:["#b07cff","#5a2a8a"], orb:["#c79cff","#ffffff"], claw:["#ffffff","#9ef0c0"], water:["#5cc8ff","#d6f4ff"]
};
/* 技能 → 動畫：先看技能名稱裡的字，再看效果 */
export const FX_WORDS = [
  [/火|焰|燒|噴火|熔|炎|灼/, "fire"], [/冰|霜|寒|凍|雪|零度/, "ice"], [/雷|電|閃電|霹/, "thunder"], [/毒|腐|瘴/, "poison"],
  [/暗|影|幽|魂|夜|支配|精神|幻/, "dark"], [/聖|光|治|生命|回春|輪迴|綻放|祝福/, "holy"], [/星|宇|天災|吞噬|時空|創世|開天|終焉|奧術|元素|共鳴|命運/, "cosmic"],
  [/爆|玉石|俱焚|自爆/, "explode"], [/咬|吸血|血之|盛宴|吞/, "drain"], [/射|箭|俯衝|彈/, "arrow"], [/吼|咆|尖叫|威壓|震懾/, "wave"],
  [/盾|殼|鋼|堅|護/, "shield"], [/踐踏|重壓|衝撞|鐵頭|重擊|蠻力|撞|全力/, "smash"], [/連|亂|拳|疾|斬|舞/, "multi"], [/水|浪|潮/, "water"]
];
export function fxKind(skillId, style){
  const s = (typeof SKILLS !== "undefined" && SKILLS[skillId]) || null;
  if(!s || s.basic) return style === "mag" ? "orb" : style === "spd" ? "claw" : "slash";
  for(const [re, k] of FX_WORDS) if(re.test(s.n)) return k;
  const fx = s.fx || [], has = k => fx.some(f => f.k === k);
  if(fx.some(f => f.k === "dot" && f.t === "burn")) return "fire";
  if(fx.some(f => f.k === "dot" && f.t === "poison")) return "poison";
  if(has("heal")) return "holy"; if(has("shield")) return "shield";
  if(fx.some(f => f.k === "dmg" && f.drain)) return "drain";
  if(fx.some(f => f.k === "dmg" && (f.hits || 1) > 1)) return "multi";
  if(has("stun")) return "thunder"; if(has("debuff")) return "curse"; if(has("buff") || has("dodge")) return "buff";
  if(fx.some(f => f.k === "dmg" && f.st === "mag")) return "orb";
  return "smash";
}
export const FX_FLY = new Set(["fire", "ice", "poison", "dark", "cosmic", "orb", "arrow", "water"]);   // 會從施放者飛向目標的
export let FXS = { kind:null, ult:false, from:null, name:"", first:true };

/* ---------- 工具 ---------- */
export const fxOn = () => !BT.skip && !(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
export const fxMs = ms => ms / (BT.speed || 1);
export function fxLayer(){
  const a = $("bt-arena"); if(!a) return null;
  let l = a.querySelector(".fx-layer"); if(!l){ l = document.createElement("div"); l.className = "fx-layer"; a.appendChild(l); }
  return l;
}
export function fxPos(id){
  const a = $("bt-arena"), u = btEl(id); if(!a || !u) return null;
  const ar = a.getBoundingClientRect(), s = (u.querySelector(".bt-spr") || u).getBoundingClientRect();
  return { x:s.left - ar.left + s.width / 2, y:s.top - ar.top + s.height / 2, w:s.width };
}
export function fxEl(cls, x, y, css){
  const l = fxLayer(); if(!l) return null;
  const e = document.createElement("i"); e.className = "fx " + cls; e.style.left = x + "px"; e.style.top = y + "px";
  if(css) for(const k in css) e.style.setProperty(k, css[k]);
  l.appendChild(e); return e;
}
export function fxGone(e, ms){ if(e) setTimeout(() => e.remove(), fxMs(ms)); }
export function fxAnim(e, frames, ms, ease){ if(!e) return null; return e.animate(frames, { duration:fxMs(ms), easing:ease || "ease-out", fill:"forwards" }); }
export const fxShake = (el, px) => { if(el) el.animate([{ transform:"translate(0,0)" }, { transform:`translate(${px}px,${-px / 2}px)` }, { transform:`translate(${-px}px,${px / 2}px)` }, { transform:"translate(0,0)" }], { duration:fxMs(260) }); };

/* ---------- 各種動畫 ---------- */
export function fxProjectile(kind, from, to){
  return new Promise(res => {
    const c = FX_COL[kind] || FX_COL.orb, p = fxEl("fx-orb fx-" + kind, from.x, from.y, { "--c1":c[0], "--c2":c[1] }); if(!p){ res(); return; }
    const dx = to.x - from.x, dy = to.y - from.y, ang = Math.atan2(dy, dx) * 180 / Math.PI;
    if(kind === "arrow") p.style.transform = `translate(-50%,-50%) rotate(${ang}deg)`;
    const a = fxAnim(p, [{ transform:`translate(-50%,-50%) rotate(${ang}deg) scale(.6)`, opacity:.4 }, { transform:`translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) rotate(${ang}deg) scale(1.1)`, opacity:1 }], 260, "cubic-bezier(.4,0,.9,.6)");
    /* 拖尾 */
    for(let i = 1; i <= 3; i++){ const t = fxEl("fx-orb fx-trail fx-" + kind, from.x, from.y, { "--c1":c[0], "--c2":c[1] });
      fxAnim(t, [{ transform:"translate(-50%,-50%) scale(.5)", opacity:.5 }, { transform:`translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(.2)`, opacity:0 }], 260 + i * 40, "cubic-bezier(.4,0,.9,.6)"); fxGone(t, 320 + i * 40); }
    (a ? a.finished : Promise.resolve()).then(() => { p.remove(); res(); }, () => { p.remove(); res(); });
  });
}
export function fxBurst(kind, at, big){
  const c = FX_COL[kind] || FX_COL.slash, n = big ? 14 : 9;
  const ring = fxEl("fx-ring", at.x, at.y, { "--c1":c[0] });
  fxAnim(ring, [{ transform:"translate(-50%,-50%) scale(.2)", opacity:1 }, { transform:`translate(-50%,-50%) scale(${big ? 3.2 : 2.2})`, opacity:0 }], 420); fxGone(ring, 440);
  const core = fxEl("fx-core", at.x, at.y, { "--c1":c[0], "--c2":c[1] });
  fxAnim(core, [{ transform:"translate(-50%,-50%) scale(.3)", opacity:1 }, { transform:`translate(-50%,-50%) scale(${big ? 2.4 : 1.6})`, opacity:0 }], 360); fxGone(core, 380);
  for(let i = 0; i < n; i++){
    const a = Math.PI * 2 * i / n + Math.random() * .4, d = (big ? 46 : 30) + Math.random() * 18;
    const s = fxEl("fx-spark", at.x, at.y, { "--c1":i % 2 ? c[0] : c[1] });
    fxAnim(s, [{ transform:"translate(-50%,-50%) scale(1)", opacity:1 }, { transform:`translate(calc(-50% + ${Math.cos(a) * d}px), calc(-50% + ${Math.sin(a) * d}px)) scale(.2)`, opacity:0 }], 420 + Math.random() * 120); fxGone(s, 560);
  }
}
export function fxSlash(at, count, col){
  const c = col || FX_COL.slash;
  for(let i = 0; i < count; i++) setTimeout(() => {
    const s = fxEl("fx-slash", at.x, at.y, { "--c1":c[0], "--c2":c[1] }); const r = (i % 2 ? 1 : -1) * (35 + Math.random() * 20);
    fxAnim(s, [{ transform:`translate(-50%,-50%) rotate(${r}deg) scaleX(.1)`, opacity:1 }, { transform:`translate(-50%,-50%) rotate(${r}deg) scaleX(1.3)`, opacity:1, offset:.5 }, { transform:`translate(-50%,-50%) rotate(${r}deg) scaleX(1.5)`, opacity:0 }], 260); fxGone(s, 280);
  }, fxMs(i * 90));
}
export function fxBolt(at){
  const l = fxLayer(); if(!l) return;
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"), top = -10, pts = [];
  let x = at.x + (Math.random() * 30 - 15), y = top; pts.push([x, y]);
  while(y < at.y){ y = Math.min(at.y, y + 14 + Math.random() * 16); x = at.x + (Math.random() * 26 - 13) * (1 - y / at.y * .7); pts.push([x, y]); }
  svg.setAttribute("class", "fx-bolt"); svg.setAttribute("width", l.clientWidth); svg.setAttribute("height", l.clientHeight);
  svg.innerHTML = `<polyline points="${pts.map(p => p.join(",")).join(" ")}" fill="none" stroke="#fff" stroke-width="5" stroke-linejoin="bevel"/><polyline points="${pts.map(p => p.join(",")).join(" ")}" fill="none" stroke="#ffe94a" stroke-width="2.4" stroke-linejoin="bevel"/>`;
  l.appendChild(svg); fxAnim(svg, [{ opacity:1 }, { opacity:.2 }, { opacity:1 }, { opacity:0 }], 300); setTimeout(() => svg.remove(), fxMs(320));
  const a = $("bt-arena"); if(a) fxAnim(fxEl("fx-flash", 0, 0, { "--c1":"rgba(255,250,200,.55)" }), [{ opacity:1 }, { opacity:0 }], 220);
}
export function fxRise(kind, at, n){
  const c = FX_COL[kind];
  for(let i = 0; i < (n || 8); i++){
    const s = fxEl(kind === "holy" ? "fx-plus" : "fx-spark", at.x + (Math.random() * 50 - 25), at.y + 18, { "--c1":i % 2 ? c[0] : c[1] });
    fxAnim(s, [{ transform:"translate(-50%,-50%) scale(.6)", opacity:0 }, { transform:"translate(-50%,-50%) scale(1)", opacity:1, offset:.25 }, { transform:`translate(-50%, calc(-50% - ${36 + Math.random() * 24}px)) scale(.6)`, opacity:0 }], 620 + Math.random() * 200); fxGone(s, 840);
  }
  const g = fxEl("fx-aura", at.x, at.y, { "--c1":c[0] }); fxAnim(g, [{ transform:"translate(-50%,-50%) scale(.6)", opacity:0 }, { transform:"translate(-50%,-50%) scale(1.15)", opacity:.9, offset:.4 }, { transform:"translate(-50%,-50%) scale(1.3)", opacity:0 }], 640); fxGone(g, 660);
}
export function fxShield(at){
  const s = fxEl("fx-shield", at.x, at.y, { "--c1":FX_COL.shield[0] });
  fxAnim(s, [{ transform:"translate(-50%,-50%) scale(.4)", opacity:0 }, { transform:"translate(-50%,-50%) scale(1.05)", opacity:1, offset:.35 }, { transform:"translate(-50%,-50%) scale(1)", opacity:.85, offset:.75 }, { transform:"translate(-50%,-50%) scale(1.1)", opacity:0 }], 700); fxGone(s, 720);
}
export function fxCurse(at){
  const s = fxEl("fx-curse", at.x, at.y, { "--c1":FX_COL.curse[0] });
  fxAnim(s, [{ transform:"translate(-50%,-50%) rotate(0) scale(1.4)", opacity:0 }, { transform:"translate(-50%,-50%) rotate(200deg) scale(1)", opacity:1, offset:.5 }, { transform:"translate(-50%,-50%) rotate(360deg) scale(.4)", opacity:0 }], 600); fxGone(s, 620);
}
export function fxDrain(to, from){
  for(let i = 0; i < 6; i++) setTimeout(() => {
    const s = fxEl("fx-spark", to.x + (Math.random() * 20 - 10), to.y + (Math.random() * 20 - 10), { "--c1":i % 2 ? "#ff3a5a" : "#ff9aaa" });
    fxAnim(s, [{ transform:"translate(-50%,-50%) scale(1)", opacity:1 }, { transform:`translate(calc(-50% + ${from.x - to.x}px), calc(-50% + ${from.y - to.y}px)) scale(.4)`, opacity:.2 }], 380, "ease-in"); fxGone(s, 400);
  }, fxMs(i * 40));
}
export function fxWave(from){
  for(let i = 0; i < 3; i++) setTimeout(() => { const r = fxEl("fx-ring", from.x, from.y, { "--c1":"rgba(255,255,255,.85)" });
    fxAnim(r, [{ transform:"translate(-50%,-50%) scale(.3)", opacity:.9 }, { transform:"translate(-50%,-50%) scale(5)", opacity:0 }], 520); fxGone(r, 540); }, fxMs(i * 110));
}
/* 必殺：全畫面橫幅 */
export function fxUltBanner(name, side){
  const l = fxLayer(); if(!l) return;
  const b = document.createElement("div"); b.className = "fx-ult " + (side === "A" ? "me" : "foe"); b.innerHTML = `<small>必殺</small><b>${esc(name)}</b>`; l.appendChild(b);
  fxAnim(b, [{ transform:"translate(-120%,-50%) skewX(-12deg)", opacity:0 }, { transform:"translate(-50%,-50%) skewX(-12deg)", opacity:1, offset:.25 }, { transform:"translate(-50%,-50%) skewX(-12deg)", opacity:1, offset:.75 }, { transform:"translate(20%,-50%) skewX(-12deg)", opacity:0 }], 900, "ease-in-out");
  setTimeout(() => b.remove(), fxMs(920));
  fxAnim(fxEl("fx-flash", 0, 0, { "--c1":"rgba(0,0,0,.45)" }), [{ opacity:0 }, { opacity:1, offset:.3 }, { opacity:0 }], 900);
}

/* 蓄力突進到目標身邊再彈回（近戰 / 體術） */
export function fxLunge(fromId, toId){
  return new Promise(res => {
    const u = btEl(fromId), from = fxPos(fromId), to = fxPos(toId);
    const spr = u && u.querySelector(".bt-spr");
    if(!spr || !from || !to || fromId === toId){ res(); return; }
    const dx = (to.x - from.x) * 0.68, dy = (to.y - from.y) * 0.68;
    const prevZ = u.style.zIndex; u.style.zIndex = "8";
    const a = fxAnim(spr, [
      { transform:"translate(0,0) scale(1)" },
      { transform:`translate(${-dx * 0.14}px, ${-dy * 0.14}px) scale(1.06)`, offset:.25 },
      { transform:`translate(${dx}px, ${dy}px) scale(1.18)`, offset:.55 },
      { transform:"translate(0,0) scale(1)" }
    ], 320, "cubic-bezier(.22,1,.36,1)");
    const done = () => { u.style.zIndex = prevZ || ""; res(); };
    if(a){ setTimeout(res, fxMs(185)); a.finished.then(done, done); } else done();
  });
}
/* 施法魔法陣 + 技能名浮條 */
export function fxCastCircle(at, col){
  const c = col || FX_COL.orb, ring = fxEl("fx-circle", at.x, at.y, { "--c1":c[0], "--c2":c[1] });
  fxAnim(ring, [{ transform:"translate(-50%,-50%) rotate(0deg) scale(.45)", opacity:0 }, { transform:"translate(-50%,-50%) rotate(90deg) scale(1.15)", opacity:.95, offset:.35 }, { transform:"translate(-50%,-50%) rotate(200deg) scale(1.35)", opacity:0 }], 560);
  fxGone(ring, 580);
}
export function fxSkillCallout(at, name, col){
  const l = fxLayer(); if(!l || !name) return;
  const c = col || FX_COL.orb, b = document.createElement("div");
  b.className = "fx-cast"; b.style.left = at.x + "px"; b.style.top = Math.max(22, at.y - 44) + "px";
  b.style.setProperty("--c1", c[0]); b.textContent = name; l.appendChild(b);
  fxAnim(b, [{ transform:"translate(-50%, 6px) scale(.85)", opacity:0 }, { transform:"translate(-50%, -2px) scale(1.04)", opacity:1, offset:.22 }, { transform:"translate(-50%, -6px) scale(1)", opacity:1, offset:.72 }, { transform:"translate(-50%, -14px) scale(.95)", opacity:0 }], 760);
  setTimeout(() => b.remove(), fxMs(780));
}
/* 擊倒碎裂爆發 */
export function fxShatter(at){
  fxBurst("dark", at, true);
  for(let i = 0; i < 18; i++){
    const a = Math.PI * 2 * i / 18 + Math.random() * .25, d = 38 + Math.random() * 44;
    const s = fxEl("fx-shard", at.x, at.y, { "--c1":i % 3 === 0 ? "#ffe08a" : i % 2 ? "#b07cff" : "#ff6b6b" });
    fxAnim(s, [{ transform:`translate(-50%,-50%) rotate(${i * 28}deg) scale(1)`, opacity:1 }, { transform:`translate(calc(-50% + ${Math.cos(a) * d}px), calc(-50% + ${Math.sin(a) * d}px)) rotate(${i * 28 + 180}deg) scale(.25)`, opacity:0 }], 560 + Math.random() * 140, "cubic-bezier(.16,1,.3,1)");
    fxGone(s, 720);
  }
}

/* 命中時播放：依技能動畫種類 */
export async function fxImpact(e){
  const kind = FXS.kind || "slash", to = fxPos(e.t), from = FXS.from ? fxPos(FXS.from) : null; if(!to) return;
  const big = FXS.ult, arena = $("bt-arena");
  if(FXS.first){
    if(FX_FLY.has(kind) && from) await fxProjectile(kind, from, to);
    else if(FXS.from && FXS.from !== e.t) await fxLunge(FXS.from, e.t);
  }
  FXS.first = false;
  if(e.dodge){ fxAnim(fxEl("fx-miss", to.x, to.y), [{ transform:"translate(-50%,-50%) scale(.6)", opacity:1 }, { transform:"translate(-50%,-50%) scale(1.4)", opacity:0 }], 300); return; }
  const targetEl = btEl(e.t), targetSpr = targetEl && targetEl.querySelector(".bt-spr");
  if(targetSpr){ targetSpr.classList.remove("fx-hit"); void targetSpr.offsetWidth; targetSpr.classList.add("fx-hit"); setTimeout(() => targetSpr.classList.remove("fx-hit"), fxMs(220)); }
  if(e.ab > 0) fxShield(to);
  switch(kind){
    case "slash": fxSlash(to, 1); break;
    case "claw": fxSlash(to, 3, FX_COL.claw); break;
    case "multi": fxSlash(to, 3, FX_COL.multi); break;
    case "thunder": fxBolt(to); fxBurst("thunder", to, big); break;
    case "smash": fxBurst("smash", to, true); fxShake(arena, big ? 7 : 4); break;
    case "explode": fxBurst("explode", to, true); fxBurst("fire", to, false); fxShake(arena, 8); break;
    case "drain": fxSlash(to, 2, FX_COL.drain); if(from) fxDrain(to, from); break;
    case "wave": fxBurst("wave", to, big); break;
    case "curse": fxCurse(to); fxBurst("curse", to, false); break;
    default: fxBurst(kind, to, big);
  }
  if(e.crit){
    fxShake(arena, 8);
    fxBurst("holy", to, true);
    const vig = fxEl("fx-vignette crit", 0, 0);
    fxAnim(vig, [{ opacity:0 }, { opacity:1, offset:.2 }, { opacity:0 }], 360);
    fxGone(vig, 380);
  }
}

/* ---------- 接上 battle.js ---------- */
btHooks.unitEl = function(u, side, orig){
  const d = orig(u, side);
  d.insertAdjacentHTML("afterbegin", `<i class="fx-base ${side}"></i><span class="fx-pw">⚔ ${fmt(Math.round(u.pw || 0))}</span>`);
  const bar = d.querySelector(".bt-hpb"); if(bar) bar.insertAdjacentHTML("afterbegin", '<b class="fx-ghost"></b>');
  return d;
};
btHooks.setHp = function(id, hp, orig){
  const u = btEl(id), g = u && u.querySelector(".fx-ghost"), i = u && u.querySelector(".bt-hpb i"), before = i ? i.style.width : "";
  orig(id, hp);
  if(g){ const now = i.style.width; if(!before){ g.style.width = now; return; }
    if(parseFloat(now) < parseFloat(before)){ g.style.transition = "none"; g.style.width = before; void g.offsetWidth; g.style.transition = `width ${fxMs(600)}ms ease-in ${fxMs(250)}ms`; g.style.width = now; } else g.style.width = now; }
};
btHooks.play = async function(e, init, orig){
  if(e.k === "use"){
    document.querySelectorAll(".bt-u.acting").forEach(x => x.classList.remove("acting"));
    const me = init.find(x => x.id === e.u), el = btEl(e.u); if(el) el.classList.add("acting");
    FXS = { kind:fxKind(e.id, me && me.style), ult:!!e.ult, from:e.u, name:e.n, first:true, side:me && me.side };
    if(fxOn()){
      const at = fxPos(e.u), k = FXS.kind, col = FX_COL[k] || FX_COL.orb;
      if(at && !e.basic){
        const g = fxEl("fx-aura", at.x, at.y, { "--c1":col[0] }); fxAnim(g, [{ transform:"translate(-50%,-50%) scale(.5)", opacity:0 }, { transform:"translate(-50%,-50%) scale(1.2)", opacity:.9, offset:.5 }, { transform:"translate(-50%,-50%) scale(1.4)", opacity:0 }], 500); fxGone(g, 520);
        fxCastCircle(at, col);
        if(!e.ult) fxSkillCallout(at, e.n, col);
      }
      if(e.ult) fxUltBanner(e.n, me && me.side);
      if(at && k === "wave") fxWave(at);
    }
    return orig(e, init);
  }
  if(fxOn()){
    if(e.k === "hit") await fxImpact(e);
      else if(e.k === "heal"){ const at = fxPos(e.t); if(at) fxRise("holy", at, 8); }
      else if(e.k === "shield"){ const at = fxPos(e.t); if(at) fxShield(at); const tu = btEl(e.t); if(tu) tu.classList.add("fx-shielded"); }
      else if(e.k === "buff"){ const at = fxPos(e.t); if(at) e.up ? fxRise("buff", at, 6) : fxCurse(at); }
      else if(e.k === "status" || e.k === "dot"){ const at = fxPos(e.t); if(at) fxBurst(e.s === "burn" ? "fire" : e.s === "poison" ? "poison" : "thunder", at, false); }
      else if(e.k === "revive"){ const at = fxPos(e.t); if(at){ fxRise("holy", at, 14); fxBurst("holy", at, true); } }
      else if(e.k === "dead"){ const at = fxPos(e.t), tu = btEl(e.t); if(tu) tu.classList.remove("fx-shielded"); if(at) fxShatter(at); }
    }
  if(e.k === "round") document.querySelectorAll(".bt-u.acting").forEach(x => x.classList.remove("acting"));
  return orig(e, init);
};
btHooks.onFight.push(() => {
  if(!fxOn()) return;
  const mine = [...document.querySelectorAll("#bt-mine .bt-u")], foes = [...document.querySelectorAll("#bt-foes .bt-u")];
  [...mine, ...foes].forEach((u, idx) => {
    const isFoe = foes.includes(u), yOff = isFoe ? -26 : 26;
    u.animate([{ transform:`translateY(${yOff}px) scale(1.28)`, opacity:0 }, { transform:"translateY(0) scale(1)", opacity:1 }], { duration:fxMs(340), delay:fxMs(idx * 55), easing:"cubic-bezier(.22,1,.36,1)", fill:"backwards" });
  });
  const l = fxLayer();
  if(l){
    const vs = document.createElement("div"); vs.className = "fx-vs"; vs.textContent = "VS"; l.appendChild(vs);
    fxAnim(vs, [{ transform:"translate(-50%,-50%) scale(2.2)", opacity:0 }, { transform:"translate(-50%,-50%) scale(1)", opacity:1, offset:.25 }, { transform:"translate(-50%,-50%) scale(1.06)", opacity:1, offset:.7 }, { transform:"translate(-50%,-50%) scale(.85)", opacity:0 }], 680);
    setTimeout(() => vs.remove(), fxMs(700));
  }
});

/* ---------- 樣式 ---------- */
(function(){
  const css = `
  .bt-u{z-index:1}
  .bt-u .bt-spr{position:relative;z-index:2;transition:transform .25s}
  .bt-u.acting .bt-spr{transform:scale(1.12)}
  .bt-u.acting .bt-spr canvas{filter:drop-shadow(0 0 6px #fff) drop-shadow(0 4px 4px rgba(0,0,0,.45))}
  .bt-u.acting::before{content:"▼";position:absolute;left:50%;top:-14px;transform:translateX(-50%);color:#ffe08a;font-size:12px;text-shadow:0 0 6px #ffb300;z-index:4;animation:fx-bob .6s ease-in-out infinite alternate}
  @keyframes fx-bob{to{transform:translate(-50%,-4px)}}
  .fx-base{position:absolute;left:50%;top:58px;width:70px;height:18px;transform:translateX(-50%);border-radius:50%;z-index:1;pointer-events:none}
  .fx-base.me{background:radial-gradient(ellipse,rgba(110,180,255,.75),rgba(60,120,230,.3) 55%,transparent 72%);box-shadow:0 0 12px rgba(110,180,255,.45)}
  .fx-base.foe{background:radial-gradient(ellipse,rgba(255,110,90,.75),rgba(230,60,50,.3) 55%,transparent 72%);box-shadow:0 0 12px rgba(255,110,90,.45)}
  .bt-u.acting .fx-base{animation:fx-pulse .8s ease-in-out infinite alternate}
  @keyframes fx-pulse{to{transform:translateX(-50%) scale(1.25);filter:brightness(1.4)}}
  .bt-u.dead .fx-base{opacity:.2}
  .fx-pw{position:absolute;right:2px;top:-4px;z-index:3;font-size:9px;font-weight:900;color:#fff;background:rgba(20,12,40,.72);border:1px solid rgba(255,224,138,.6);border-radius:999px;padding:0 5px;line-height:1.6}
  .bt-hpb{position:relative}
  .bt-hpb i{position:relative;z-index:1}
  .fx-ghost{position:absolute;left:0;top:0;bottom:0;width:100%;background:rgba(255,255,255,.75);z-index:0}
  .fx-layer{position:absolute;inset:0;z-index:6;pointer-events:none;overflow:hidden}
  .fx{position:absolute;display:block;pointer-events:none;will-change:transform,opacity}
  .fx-orb{width:18px;height:18px;border-radius:50%;background:radial-gradient(circle,var(--c2) 0 25%,var(--c1) 55%,transparent 72%);box-shadow:0 0 14px var(--c1),0 0 26px var(--c1)}
  .fx-orb.fx-trail{width:12px;height:12px;opacity:.5}
  .fx-orb.fx-arrow{width:26px;height:4px;border-radius:2px;background:linear-gradient(90deg,transparent,var(--c2),#fff);box-shadow:0 0 8px var(--c2)}
  .fx-orb.fx-ice{border-radius:3px;transform:rotate(45deg)}
  .fx-ring{width:30px;height:30px;border-radius:50%;border:3px solid var(--c1);box-shadow:0 0 10px var(--c1)}
  .fx-core{width:36px;height:36px;border-radius:50%;background:radial-gradient(circle,#fff 0 18%,var(--c2) 35%,var(--c1) 60%,transparent 72%)}
  .fx-spark{width:7px;height:7px;border-radius:50%;background:var(--c1);box-shadow:0 0 8px var(--c1)}
  .fx-plus{width:12px;height:12px;background:linear-gradient(var(--c1),var(--c1)) center/4px 100% no-repeat,linear-gradient(var(--c1),var(--c1)) center/100% 4px no-repeat;filter:drop-shadow(0 0 4px var(--c1))}
  .fx-slash{width:78px;height:5px;border-radius:50%;background:linear-gradient(90deg,transparent,var(--c2),#fff,var(--c2),transparent);box-shadow:0 0 10px var(--c1),0 0 20px var(--c2)}
  .fx-aura{width:90px;height:90px;border-radius:50%;background:radial-gradient(circle,transparent 30%,var(--c1) 60%,transparent 72%);opacity:0}
  .fx-shield{width:86px;height:86px;clip-path:polygon(25% 3%,75% 3%,100% 50%,75% 97%,25% 97%,0 50%);background:radial-gradient(circle,rgba(122,184,255,.12),rgba(122,184,255,.55));border:0;box-shadow:inset 0 0 18px #fff}
  .fx-curse{width:70px;height:70px;border-radius:50%;border:3px dashed var(--c1);box-shadow:0 0 14px var(--c1),inset 0 0 14px var(--c1)}
  .fx-miss{width:60px;height:60px;border-radius:50%;border:2px solid rgba(191,233,255,.9)}
  .fx-flash{position:absolute;inset:0;left:0!important;top:0!important;background:var(--c1);opacity:0}
  .fx-bolt{position:absolute;left:0;top:0;overflow:visible;filter:drop-shadow(0 0 6px #ffe94a) drop-shadow(0 0 12px #fff)}
  .fx-ult{position:absolute;left:50%;top:50%;z-index:9;min-width:76%;padding:10px 24px;text-align:center;color:#fff;border-radius:8px;
    background:linear-gradient(90deg,transparent,rgba(30,12,60,.92) 18%,rgba(30,12,60,.92) 82%,transparent);border-top:2px solid #ffe08a;border-bottom:2px solid #ffe08a;box-shadow:0 0 24px rgba(255,200,90,.6)}
  .fx-ult.foe{background:linear-gradient(90deg,transparent,rgba(70,10,10,.92) 18%,rgba(70,10,10,.92) 82%,transparent);border-color:#ff8a6a}
  .fx-ult small{display:block;font-size:11px;font-weight:900;letter-spacing:6px;color:#ffe08a}
  .fx-ult b{display:block;font-size:24px;font-weight:900;letter-spacing:4px;background:linear-gradient(180deg,#fff,#ffe08a 60%,#ff9a3a);-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 2px 2px rgba(0,0,0,.6))}
  .bt-num{font-size:20px;-webkit-text-stroke:1px rgba(0,0,0,.55);animation-duration:1s}
  .bt-num.crit{font-size:27px;color:#ffd54f;text-shadow:0 0 10px #ff9a3a,0 2px 0 #000}
  .bt-spr.fx-hit canvas{filter:brightness(2.5) contrast(1.25) drop-shadow(0 0 10px #fff);transform:translateX(3px)}
  .bt-u.fx-shielded .bt-spr::after{content:"";position:absolute;inset:-6px;border-radius:50%;border:2px solid rgba(122,184,255,.78);box-shadow:0 0 14px rgba(122,184,255,.65),inset 0 0 12px rgba(214,239,255,.4);pointer-events:none;animation:fx-shield-pulse 1.5s ease-in-out infinite alternate}
  @keyframes fx-shield-pulse{to{transform:scale(1.06);opacity:.82}}
  .fx-circle{width:84px;height:84px;border-radius:50%;border:2px dashed var(--c1);box-shadow:0 0 14px var(--c1),inset 0 0 12px var(--c2)}
  .fx-cast{position:absolute;z-index:8;padding:2px 10px;border-radius:999px;font-size:11px;font-weight:900;color:#fff;white-space:nowrap;pointer-events:none;background:rgba(16,10,36,.88);border:1px solid var(--c1);box-shadow:0 2px 10px rgba(0,0,0,.55),0 0 10px var(--c1)}
  .fx-vignette.crit{position:absolute;inset:0;left:0!important;top:0!important;background:radial-gradient(circle,transparent 52%,rgba(255,196,64,.42) 86%,rgba(255,110,40,.65) 100%);opacity:0;z-index:7}
  .fx-shard{width:9px;height:5px;border-radius:2px;background:var(--c1);box-shadow:0 0 8px var(--c1)}
  .fx-vs{position:absolute;left:50%;top:50%;z-index:9;font-size:34px;font-weight:900;font-style:italic;letter-spacing:4px;color:#ffe08a;text-shadow:0 0 16px #ff9a3a,0 3px 0 #240c0c;pointer-events:none}
  @media (prefers-reduced-motion:reduce){.bt-u.acting::before,.bt-u.acting .fx-base,.bt-u.fx-shielded .bt-spr::after{animation:none}}`;
  const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
})();
