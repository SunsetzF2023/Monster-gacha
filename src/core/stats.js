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

const INFO = new Map();
function info(card){
  const e = ce(card), m = e.m, v = e.v, key = e.key + ":" + card.sd;
  if(INFO.has(key)) return INFO.get(key);
  const r = rng(card.sd ^ 0x5bd1e995), ti = rIdx(e.r);
  const mean = [45,60,76,98,124][ti], sd = [18,20,22,26,30][ti], vb = v.st || [0,0,0,0,0,0];
  const st = STATS.map((_, i) => {
    let x = mean + gauss(r) * sd + vb[i];
    if(m.k === "boss" && i === 0) x += 35;
    if(m.k === "critter" && i === 4) x += 30;
    if(m.k === "critter" && i === 1) x -= 20;
    if(m.gold && i === 4) x += 45;
    return Math.max(1, Math.min(255, Math.round(x)));
  });
  const pw = Math.round(st.reduce((a, b) => a + b, 0) / 4);

  /* 特性 */
  const nT = ri(r, ...[[3,5],[4,6],[5,7],[6,9],[8,11]][ti]);
  const idx = [...TRAITS.keys()]; for(let i = idx.length - 1; i > 0; i--){ const j = Math.floor(r() * (i + 1)); [idx[i], idx[j]] = [idx[j], idx[i]]; }
  const w = [60 - ti*11, 25, 10 + ti*3, 4 + ti*3.5, 1 + ti*1.8];
  const traits = idx.slice(0, nT).map(t => { let x = r() * w.reduce((a, b) => a + b, 0), k = 0; for(; k < 4; k++){ if((x -= w[k]) < 0) break; } return { t, r:ORDER[k], s:(r() * 4294967296) >>> 0 }; });
  const shiny = m.gold || v.id === "gold", gi = TRAITS.findIndex(x => x[0] === "金光閃閃");
  if(shiny){ const has = traits.find(x => x.t === gi); if(has) has.r = ORDER[Math.max(3, rIdx(has.r))]; else traits[0] = { t:gi, r:"SSR", s:(r() * 4294967296) >>> 0 }; }
  traits.sort((a, b) => rIdx(b.r) - rIdx(a.r));

  /* 壽命、體型等 */
  const life = m.k === "boss" ? ri(r, 300, 9000) * 12 : m.k === "critter" ? ri(r, 6, 84) : ri(r, 12, 900);
  const age = Math.floor(life * (.05 + r() * .9));
  const sex = r() < .5 ? "♂" : "♀", pers = PERS[Math.floor(r() * PERS.length)];
  let size = m.k === "boss" ? ri(r, 300, 4000) : m.k === "critter" ? ri(r, 5, 40) : ri(r, 30, 260);
  if(v.id === "mini") size = Math.max(1, Math.round(size * .3)); if(v.id === "giant") size *= 4;
  const pool = m.k === "boss" ? BOSSQ : m.k === "critter" ? CRITQ : QUOTES;
  const quote = m.q && r() < .5 ? m.q : pool[Math.floor(r() * pool.length)];

  const out = { st, pw, traits, life, age, sex, pers, size, quote };
  INFO.set(key, out); return out;
}
function fmtAge(mo){ const y = Math.floor(mo / 12), m = mo % 12; if(y >= 100) return fmt(y) + "歲"; return y ? `${y}歲${m ? m + "個月" : ""}` : `${m}個月`; }
function fmtLeft(mo){ const y = Math.floor(mo / 12), m = mo % 12; if(y >= 100) return fmt(y) + "年"; return y ? `${y}年${m ? m + "個月" : ""}` : `${m}個月`; }
function fmtSize(cm){ return cm >= 100 ? (cm / 100).toFixed(1) + " m" : cm + " cm"; }
