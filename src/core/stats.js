import { ORDER, ce, rIdx } from "./catalog.js";
import { fmt, gauss, hnum, ri, rng } from "./util.js";
import { PERS, STATS, TRAITS } from "../data/flavor.js";
import { makeIntro, makeWish } from "../data/lines.js";

/* =========================================================
   卡片數值：全部由卡片的「種子」決定，同一張卡永遠一樣
   ========================================================= */
export const FRAC = { R:"100", SR:"10000", SSR:"1000000", E:"100000000", L:"1000000000", UR:"10000000000", M:"100000000000" };
export const POP = 1e12, POPTXT = "1,000,000,000,000";

/* 單項數值 → 稀有度 → 全怪物排名（取對數） */
export const STAT_AT = { R:95, SR:125, SSR:155, E:185, L:210, UR:230, M:248 };
export const KN = [[0,0],[50,-.3],[95,-2],[125,-4],[155,-6],[185,-8],[210,-9],[230,-10],[248,-11],[256,-12]];
export function topLog(v){ for(let i = 1; i < KN.length; i++){ if(v <= KN[i][0]){ const [a,la] = KN[i-1], [b,lb] = KN[i]; return la + (lb - la) * (v - a) / (b - a); } } return -12; }
export function statTier(v){ let t = "N"; for(const k of ORDER){ if(STAT_AT[k] !== undefined && v >= STAT_AT[k]) t = k; } return t; }
export function rankFrom(tl, seed){ if(!Number.isFinite(tl)) tl = -12; const r = rng(seed), n = Math.round(Math.pow(10, tl) * POP * (.15 + .85 * r())); return Number.isFinite(n) ? Math.max(1, n) : 1; }
export const TRAIT_TL = [-.3, -2, -4, -6, -8, -9, -10, -11];   // 各稀有度天賦的排名（取對數）

/* =========================================================
   天賦（先天）與屬性（後天）
   稀有度看先天：天賦的品質由稀有度「保證」；屬性只和稀有度鬆散相關。
   戰力 = 天賦 70% + 屬性 30%
   ========================================================= */
export const POWER_W = { talent:.7, stat:.3 };
export const TALENT_PTS = [8, 11, 15, 20, 27, 36, 48, 65];     // 天賦分數：N R SR SSR E L UR M 各一個
export const TALENT_SOFT = 140;   // 天賦越多、分數越高，但有遞減效果（滿分 255）
/* 各稀有度的天賦規則
   n     天賦數量範圍
   must  一定會有的天賦等級（0=N … 7=M）。例如 UR 一定有 1 個 UR、1 個 L、1 個 E 天賦
   w     其餘天賦各等級（N R SR SSR E L UR M）的權重；最高只會比自己的稀有度高 1 級 */
export const TALENT_RULE = [
  { n:[3,4],   must:[0],       w:[85,15, 0, 0, 0, 0, 0, 0] },   // N
  { n:[4,5],   must:[1],       w:[40,50,10, 0, 0, 0, 0, 0] },   // R
  { n:[5,6],   must:[2,1],     w:[15,40,38, 7, 0, 0, 0, 0] },   // SR
  { n:[6,8],   must:[3,2],     w:[ 5,20,40,30, 5, 0, 0, 0] },   // SSR
  { n:[7,9],   must:[4,3,2],   w:[ 0, 8,25,37,25, 5, 0, 0] },   // E
  { n:[8,10],  must:[5,4,3],   w:[ 0, 0,10,28,35,22, 5, 0] },   // L
  { n:[9,11],  must:[6,5,4],   w:[ 0, 0, 0,10,28,35,22, 5] },   // UR
  { n:[10,12], must:[7,6,5],   w:[ 0, 0, 0, 0,10,30,40,20] }    // M
];
/* 屬性規則：平均值、波動、保底（屬性不一定高，但不會爛到不能看） */
export const STAT_RULE = { mean:[45,55,68,84,100,116,132,152], sd:[18,20,22,25,27,29,30,30], floor:[1,8,18,30,45,60,75,95] };
/* 各等級可以出現的天賦名稱：平凡的天賦只會是低等級，「創世」這種只會是高等級 */
export const TALENT_NAMES = [
  ["貪吃","膽小","群居","嗜睡","好奇","黏人","夜行","怕光","彈跳","分裂","鑽地","夜視"],
  ["夜行","怕光","彈跳","分裂","鑽地","夜視","劇毒","偽裝","飛行","尖叫","鐵頭","囤積"],
  ["劇毒","偽裝","飛行","尖叫","鐵頭","囤積","再生","狂暴","隱身","吸血","召喚","冰凍吐息","噴火","瞬移","鋼鐵皮膚"],
  ["再生","狂暴","隱身","吸血","召喚","冰凍吐息","噴火","瞬移","鋼鐵皮膚","劇烈爆炸","精神控制","不死","群體指揮","元素操控","時間感知"],
  ["劇烈爆炸","精神控制","不死","群體指揮","元素操控","時間感知","龍威","幻影分身","天災","心靈感應"],
  ["天災","心靈感應","時間感知","元素操控","龍威","幻影分身","時空裂隙","萬物共鳴","億中無一","吞噬星辰"],
  ["億中無一","吞噬星辰","命運改寫","時空裂隙","萬物共鳴","星河奔流","創世"],
  ["命運改寫","創世","星河奔流","輪迴","終焉","開天闢地","吞噬星辰"]
];
export const TRAIT_GOLD = TRAITS.findIndex(x => x[0] === "金光閃閃");
export const TALENT_POOL = TALENT_NAMES.map(list => list.map(n => TRAITS.findIndex(x => x[0] === n)).filter(i => i >= 0));
/* 之後在 flavor.js 新增、但沒有列在上面的天賦，所有等級都可能出現 */
{ const listed = new Set(TALENT_POOL.flat()); listed.add(TRAIT_GOLD);
  TRAITS.forEach((_, i) => { if(!listed.has(i)) TALENT_POOL.forEach(p => p.push(i)); }); }
/* SR 以上才可能出現的天賦有幾種（獎盃用） */
export const TRAIT_SRPLUS_N = new Set([...TALENT_POOL.slice(2).flat(), ...(TRAIT_GOLD >= 0 ? [TRAIT_GOLD] : [])]).size;

export function rollTalents(r, ti, gold){
  const R = TALENT_RULE[ti], n = ri(r, R.n[0], R.n[1]), tiers = [...R.must], tot = R.w.reduce((a, b) => a + b, 0), top = R.w.length - 1;
  while(tiers.length < n){ let x = r() * tot, k = 0; for(; k < top; k++){ if((x -= R.w[k]) < 0) break; } tiers.push(k); }
  tiers.sort((a, b) => b - a);
  const used = new Set(), out = [];
  for(const k of tiers){
    let pool = TALENT_POOL[k].filter(i => !used.has(i));
    for(let d = 1; !pool.length && d < 8; d++) pool = [...(TALENT_POOL[k + d] || []), ...(TALENT_POOL[k - d] || [])].filter(i => !used.has(i));
    const t = pool[Math.floor(r() * pool.length)]; used.add(t);
    out.push({ t, r:ORDER[k], s:(r() * 4294967296) >>> 0 });
  }
  if(gold && TRAIT_GOLD >= 0) out[out.length - 1] = { t:TRAIT_GOLD, r:"SSR", s:(r() * 4294967296) >>> 0 };   // 金色怪物一定有「金光閃閃」
  return out.sort((a, b) => rIdx(b.r) - rIdx(a.r));
}

export function speciesBase(m, ti){
  const sr = rng(hnum("sp:" + m.id) ^ 0x27d4eb2d);
  return STATS.map((_, i) => {
    let x = STAT_RULE.mean[ti] + (sr() - .5) * 16;
    if(m.k === "boss" && i === 0) x += 35;
    if(m.k === "critter" && i === 4) x += 30;
    if(m.k === "critter" && i === 1) x -= 20;
    if(m.gold && i === 4) x += 45;
    return Math.max(STAT_RULE.floor[ti], Math.round(x));
  });
}

export const HS_KW_META = {
  "嘲諷": { ic:"🛡️", desc:"敵方單體攻擊必須優先鎖定此單位" },
  "聖盾": { ic:"✨", desc:"開場獲得聖盾，完全抵擋首次受到的傷害" },
  "突襲": { ic:"🗡️", desc:"速度 +25% 且首次攻擊傷害 +20%" },
  "吸血": { ic:"🩸", desc:"造成傷害時回復 35% 生命" },
  "劇毒": { ic:"☠️", desc:"命中目標時附加持續劇毒傷害" },
  "戰吼": { ic:"📣", desc:"開戰時自動對敵方隨機單位造成法術衝擊" },
  "亡語": { ic:"💀", desc:"陣亡時對隨機敵人造成最後一擊" },
  "風怒": { ic:"⚡", desc:"普攻額外觸發一次 65% 傷害連擊" }
};
const HS_KW_RULES = [
  ["鋼鐵皮膚","鐵頭","群居"], "嘲諷",
  ["金光閃閃","不死","創世","萬物共鳴"], "聖盾",
  ["飛行","瞬移","隱身","時間感知"], "突襲",
  ["吸血","吞噬星辰"], "吸血",
  ["劇毒"], "劇毒",
  ["尖叫","龍威","群體指揮","元素操控"], "戰吼",
  ["劇烈爆炸","輪迴","終焉"], "亡語",
  ["狂暴","彈跳","幻影分身"], "風怒"
];
export function hsKeywords(traits, m, st){
  const names = new Set(traits.map(t => TRAITS[t.t][0])), out = [];
  for(let i = 0; i < HS_KW_RULES.length; i += 2){
    if(HS_KW_RULES[i].some(n => names.has(n))) out.push(HS_KW_RULES[i + 1]);
    if(out.length >= 2) break;
  }
  if(!out.length){
    if(m.k === "boss" || st[2] >= st[1] && st[2] >= st[3]) out.push("嘲諷");
    else if(m.k === "critter" || st[5] > st[1]) out.push("突襲");
    else out.push("戰吼");
  }
  return out;
}

export const INFO = new Map();
export function info(card){
  const e = ce(card), m = e.m, v = e.v, key = e.key + ":" + card.sd;
  if(INFO.has(key)) return INFO.get(key);
  const r = rng(card.sd ^ 0x5bd1e995), ti = rIdx(e.r), vb = v.st || [0,0,0,0,0,0];

  /* 屬性 = 物種固定基礎值 + 形態加成 + 透明個體值(IV: -15~+25) */
  const baseSt = speciesBase(m, ti);
  const iv = STATS.map(() => Math.max(-15, Math.min(25, Math.round(gauss(r) * 10))));
  const st = STATS.map((_, i) => Math.max(STAT_RULE.floor[ti], Math.min(255, baseSt[i] + vb[i] + iv[i])));

  /* 先天：天賦（品質由稀有度保證） */
  const traits = rollTalents(r, ti, m.gold || v.id === "gold");

  /* 戰力 = 天賦 70% + 屬性 30% */
  const talent = Math.round(255 * (1 - Math.exp(-traits.reduce((a, t) => a + TALENT_PTS[rIdx(t.r)], 0) / TALENT_SOFT)));
  const statAvg = st.reduce((a, b) => a + b, 0) / st.length;
  const pw = Math.round(POWER_W.talent * talent + POWER_W.stat * statAvg);
  const breakdown = {
    base: Math.round(POWER_W.stat * (baseSt.reduce((a, b) => a + b, 0) / st.length)),
    variant: Math.round(POWER_W.stat * (vb.reduce((a, b) => a + b, 0) / st.length)),
    iv: Math.round(POWER_W.stat * (iv.reduce((a, b) => a + b, 0) / st.length)),
    talent: Math.round(POWER_W.talent * talent),
    ivList: iv,
  };
  const keywords = hsKeywords(traits, m, st);
  const hs = {
    cost: Math.max(1, Math.min(10, Math.round(1 + ti * 1.05 + (keywords.length - 1) * 0.6 + (pw - (ti * 25 + 40)) / 90))),
    atk: Math.max(1, Math.round((Math.max(st[1], st[3]) * 0.055 + st[5] * 0.015) * (1 + talent / 500))),
    hp: Math.max(2, Math.round((st[0] * 0.065 + st[2] * 0.025) * (1 + talent / 500))),
    keywords
  };

  /* 壽命、體型等 */
  const life = m.k === "boss" ? ri(r, 300, 9000) * 12 : m.k === "critter" ? ri(r, 6, 84) : ri(r, 12, 900);
  const age = Math.floor(life * (.05 + r() * .9));
  const sex = r() < .5 ? "♂" : "♀", pers = PERS[Math.floor(r() * PERS.length)];
  let size = m.k === "boss" ? ri(r, 300, 4000) : m.k === "critter" ? ri(r, 5, 40) : ri(r, 30, 260);
  if(v.id === "mini") size = Math.max(1, Math.round(size * .3)); if(v.id === "giant") size *= 4;
  /* 自我介紹與心聲：用獨立的亂數產生，不影響上面的屬性與天賦 */
  const lc = { r:rng(card.sd ^ 0x7f4a7c15), e, m, v, pers, traits, life, age, size, ti };
  const quote = makeWish(lc), intro = makeIntro(lc);

  const out = { st, pw, talent, statAvg, breakdown, traits, hs, life, age, sex, pers, size, quote, intro };
  if(INFO.size >= 2000) INFO.delete(INFO.keys().next().value);
  INFO.set(key, out); return out;
}

export function fmtAge(mo){ const y = Math.floor(mo / 12), m = mo % 12; if(y >= 100) return fmt(y) + "歲"; return y ? `${y}歲${m ? m + "個月" : ""}` : `${m}個月`; }
export function fmtLeft(mo){ const y = Math.floor(mo / 12), m = mo % 12; if(y >= 100) return fmt(y) + "年"; return y ? `${y}年${m ? m + "個月" : ""}` : `${m}個月`; }
export function fmtSize(cm){ return cm >= 100 ? (cm / 100).toFixed(1) + " m" : cm + " cm"; }
