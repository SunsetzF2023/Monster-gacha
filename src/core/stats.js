/* =========================================================
   卡片數值：全部由卡片的「種子」決定，同一張卡永遠一樣
   ========================================================= */
const FRAC = { R:"100", SR:"10000", SSR:"1000000", UR:"100000000" };
const POP = 1e12, POPTXT = "1,000,000,000,000";

/* 數值 → 全怪物排名（取對數） */
const KN = [[0,0],[50,-.3],[95,-2],[130,-4],[165,-6],[200,-8],[260,-10]];
function topLog(v){ for(let i = 1; i < KN.length; i++){ if(v <= KN[i][0]){ const [a,la] = KN[i-1], [b,lb] = KN[i]; return la + (lb - la) * (v - a) / (b - a); } } return -10; }
function statTier(v){ return v >= 200 ? "UR" : v >= 165 ? "SSR" : v >= 130 ? "SR" : v >= 95 ? "R" : "N"; }
function rankFrom(tl, seed){ const r = rng(seed); return Math.max(1, Math.round(Math.pow(10, tl) * POP * (.15 + .85 * r()))); }

/* =========================================================
   天賦（先天）與屬性（後天）
   稀有度看先天：天賦的品質由稀有度「保證」；屬性只和稀有度鬆散相關。
   戰力 = 天賦 70% + 屬性 30%
   ========================================================= */
const POWER_W = { talent:.7, stat:.3 };
const TALENT_PTS = [6, 10, 15, 25, 40];         // 天賦分數：N R SR SSR UR 各一個
const TALENT_SOFT = 120;                        // 天賦越多、分數越高，但有遞減效果（滿分 255）
/* 各稀有度的天賦規則
   n     天賦數量範圍
   must  一定會有的天賦等級。例如 UR 一定有 1 個 UR、1 個 SSR、1 個 SR 天賦
   w     其餘天賦各等級（N R SR SSR UR）的權重；最高只會比自己的稀有度高 1 級 */
const TALENT_RULE = [
  { n:[3,4],  must:[0],       w:[85,15, 0, 0, 0] },   // N
  { n:[4,5],  must:[1],       w:[40,50,10, 0, 0] },   // R
  { n:[5,6],  must:[2,1],     w:[15,40,38, 7, 0] },   // SR
  { n:[6,8],  must:[3,2],     w:[ 5,20,40,30, 5] },   // SSR
  { n:[8,10], must:[4,3,2],   w:[ 0,10,30,40,20] }    // UR
];
/* 屬性規則：平均值、波動、保底（屬性不一定高，但不會爛到不能看） */
const STAT_RULE = { mean:[45,55,68,84,102], sd:[18,20,22,25,28], floor:[1,8,18,30,45] };
/* 各等級可以出現的天賦名稱：平凡的天賦只會是低等級，「創世」這種只會是 UR */
const TALENT_NAMES = [
  ["貪吃","膽小","群居","嗜睡","好奇","黏人","夜行","怕光","彈跳","分裂","鑽地","夜視"],
  ["夜行","怕光","彈跳","分裂","鑽地","夜視","劇毒","偽裝","飛行","尖叫","鐵頭","囤積"],
  ["劇毒","偽裝","飛行","尖叫","鐵頭","囤積","再生","狂暴","隱身","吸血","召喚","冰凍吐息","噴火","瞬移","鋼鐵皮膚"],
  ["再生","狂暴","隱身","吸血","召喚","冰凍吐息","噴火","瞬移","鋼鐵皮膚","劇烈爆炸","精神控制","不死","群體指揮","元素操控","時間感知"],
  ["精神控制","不死","群體指揮","元素操控","時間感知","天災","心靈感應","億中無一","吞噬星辰","命運改寫","創世"]
];
const TRAIT_GOLD = TRAITS.findIndex(x => x[0] === "金光閃閃");
const TALENT_POOL = TALENT_NAMES.map(list => list.map(n => TRAITS.findIndex(x => x[0] === n)).filter(i => i >= 0));
/* 之後在 flavor.js 新增、但沒有列在上面的天賦，所有等級都可能出現 */
{ const listed = new Set(TALENT_POOL.flat()); listed.add(TRAIT_GOLD);
  TRAITS.forEach((_, i) => { if(!listed.has(i)) TALENT_POOL.forEach(p => p.push(i)); }); }
/* SR 以上才可能出現的天賦有幾種（獎盃用） */
const TRAIT_SRPLUS_N = new Set([...TALENT_POOL.slice(2).flat(), ...(TRAIT_GOLD >= 0 ? [TRAIT_GOLD] : [])]).size;

function rollTalents(r, ti, gold){
  const R = TALENT_RULE[ti], n = ri(r, R.n[0], R.n[1]), tiers = [...R.must], tot = R.w.reduce((a, b) => a + b, 0);
  while(tiers.length < n){ let x = r() * tot, k = 0; for(; k < 4; k++){ if((x -= R.w[k]) < 0) break; } tiers.push(k); }
  tiers.sort((a, b) => b - a);
  const used = new Set(), out = [];
  for(const k of tiers){
    let pool = TALENT_POOL[k].filter(i => !used.has(i));
    for(let d = 1; !pool.length && d < 5; d++) pool = [...(TALENT_POOL[k + d] || []), ...(TALENT_POOL[k - d] || [])].filter(i => !used.has(i));
    const t = pool[Math.floor(r() * pool.length)]; used.add(t);
    out.push({ t, r:ORDER[k], s:(r() * 4294967296) >>> 0 });
  }
  if(gold && TRAIT_GOLD >= 0) out[out.length - 1] = { t:TRAIT_GOLD, r:"SSR", s:(r() * 4294967296) >>> 0 };   // 金色怪物一定有「金光閃閃」
  return out.sort((a, b) => rIdx(b.r) - rIdx(a.r));
}

const INFO = new Map();
function info(card){
  const e = ce(card), m = e.m, v = e.v, key = e.key + ":" + card.sd;
  if(INFO.has(key)) return INFO.get(key);
  const r = rng(card.sd ^ 0x5bd1e995), ti = rIdx(e.r), vb = v.st || [0,0,0,0,0,0];

  /* 後天：屬性（只和稀有度鬆散相關，但有保底） */
  const st = STATS.map((_, i) => {
    let x = STAT_RULE.mean[ti] + gauss(r) * STAT_RULE.sd[ti] + vb[i];
    if(m.k === "boss" && i === 0) x += 35;
    if(m.k === "critter" && i === 4) x += 30;
    if(m.k === "critter" && i === 1) x -= 20;
    if(m.gold && i === 4) x += 45;
    return Math.max(STAT_RULE.floor[ti], Math.min(255, Math.round(x)));
  });

  /* 先天：天賦（品質由稀有度保證） */
  const traits = rollTalents(r, ti, m.gold || v.id === "gold");

  /* 戰力 = 天賦 70% + 屬性 30% */
  const talent = Math.round(255 * (1 - Math.exp(-traits.reduce((a, t) => a + TALENT_PTS[rIdx(t.r)], 0) / TALENT_SOFT)));
  const statAvg = st.reduce((a, b) => a + b, 0) / st.length;
  const pw = Math.round(POWER_W.talent * talent + POWER_W.stat * statAvg);

  /* 壽命、體型等 */
  const life = m.k === "boss" ? ri(r, 300, 9000) * 12 : m.k === "critter" ? ri(r, 6, 84) : ri(r, 12, 900);
  const age = Math.floor(life * (.05 + r() * .9));
  const sex = r() < .5 ? "♂" : "♀", pers = PERS[Math.floor(r() * PERS.length)];
  let size = m.k === "boss" ? ri(r, 300, 4000) : m.k === "critter" ? ri(r, 5, 40) : ri(r, 30, 260);
  if(v.id === "mini") size = Math.max(1, Math.round(size * .3)); if(v.id === "giant") size *= 4;
  /* 自我介紹與心聲：用獨立的亂數產生，不影響上面的屬性與天賦 */
  const lc = { r:rng(card.sd ^ 0x7f4a7c15), e, m, v, pers, traits, life, age, size, ti };
  const quote = makeWish(lc), intro = makeIntro(lc);

  const out = { st, pw, talent, statAvg, traits, life, age, sex, pers, size, quote, intro };
  INFO.set(key, out); return out;
}

function fmtAge(mo){ const y = Math.floor(mo / 12), m = mo % 12; if(y >= 100) return fmt(y) + "歲"; return y ? `${y}歲${m ? m + "個月" : ""}` : `${m}個月`; }
function fmtLeft(mo){ const y = Math.floor(mo / 12), m = mo % 12; if(y >= 100) return fmt(y) + "年"; return y ? `${y}年${m ? m + "個月" : ""}` : `${m}個月`; }
function fmtSize(cm){ return cm >= 100 ? (cm / 100).toFixed(1) + " m" : cm + " cm"; }
