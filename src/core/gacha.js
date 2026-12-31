import { S, save } from "./state.js";
import { ENTRIES, M, ORDER, ce, ownedEntries, rBlank, rIdx, sceneOf } from "./catalog.js";
import { PACKS } from "../data/registry.js";
import { ri, rng } from "./util.js";
import { dAdd } from "../ui/daily.js";
import { Cloud } from "./cloud.js";

/* =========================================================
   抽卡核心：機率、卡池、開包、升級
   ========================================================= */
export const OPEN_MAX = 1000;   // 單次連開／一鍵開包最多開幾包（太多會讓手機卡住，也會讓存檔暴增）；想調整改這個數字
export const PITY_SR = 10;      // 4★ 小保底：連續 10 張必出 SR 以上
export const PITY_SOFT = 74;    // 5★ 軟保底起點：第 74 抽起 SSR+ 機率每抽 +6%
export const PITY = 90;         // 5★ 硬保底：第 90 抽必出 SSR 以上
export const PITY_L_SOFT = 150; // 傳說軟保底起點：第 150 抽起 L+ 機率每抽 +3%
export const PITY_L = 180;      // 傳說大保底：第 180 抽必出 L 以上（L / UR / M）
export const SEGS = 5;   // 開幾包升一級
export const XP = { N:1, R:2, SR:5, SSR:10, E:20, L:40, UR:80, M:200 };
export const XP_NAME = { N:"普通卡", R:"稀有卡", SR:"超稀有卡", SSR:"極稀有卡", E:"史詩卡", L:"傳說卡", UR:"究極卡", M:"神話卡" };
export function xpNeed(lv){ lv = lv || S.lv; return lv < LV_SOFT ? 10 + Math.floor(lv / 10) * 2 : 50 + Math.floor((lv - LV_SOFT) / 14); }   // Lv200 以前維持原樣，之後成長放緩
export function gainXp(n){
  if(S.lv >= LV_CAP){ S.lv = LV_CAP; S.xp = 0; return; }        // 滿級後不再累積經驗
  S.xp = (S.xp || 0) + n;
  while(S.xp >= xpNeed(S.lv) && S.lv < LV_CAP){
    S.xp -= xpNeed(S.lv); S.lv++;
    const rw = lvReward(S.lv); for(const k in rw) S.packs[k] = (S.packs[k] || 0) + rw[k];
    pendingLv.push({ lv:S.lv, rw });
  }
  if(S.lv >= LV_CAP) S.xp = 0;
}

/* =========================================================
   基礎機率（每張卡，%）
   壓低高稀有度基礎膨脹，讓 SSR / E / L / UR / M 保持稀有成就感，並搭配軟硬保底
   ========================================================= */
export const LV_CAP = 3000;   // 等級上限
export const LV_SOFT = 200;   // Lv1 ~ Lv200 成長段
export const RATE_LV1 = { R:16,  SR:3.2, SSR:.45, E:.08,  L:.018, UR:.004, M:.0005 };  // Lv1
export const RATE_MAX = { R:20,  SR:5.2, SSR:.90, E:.20,  L:.055, UR:.012, M:.002  };  // Lv200
export const RATE_END = { R:23,  SR:7.0, SSR:1.5, E:.40,  L:.12,  UR:.03,  M:.006  };  // Lv3000（滿級）
export const RATE_CURVE = .7;
export function baseRates(lv){
  lv = Math.min(Math.max(lv || S.lv, 1), LV_CAP); const r = {}; let sum = 0;
  for(const k in RATE_LV1){
    r[k] = lv <= LV_SOFT
      ? RATE_LV1[k] * Math.pow(RATE_MAX[k] / RATE_LV1[k], (lv - 1) / (LV_SOFT - 1))
      : RATE_MAX[k] * Math.pow(RATE_END[k] / RATE_MAX[k], Math.pow((lv - LV_SOFT) / (LV_CAP - LV_SOFT), RATE_CURVE));
    sum += r[k];
  }
  r.N = 100 - sum; return r;
}
/* 保底時的稀有度權重 */
export const GUARANTEE = { SSR:68, E:22, L:8, UR:1.8, M:.2 };
export const GUARANTEE_L = { L:82, UR:16, M:2 };
export function guaranteeRar(){ return pickR(Object.assign(rBlank(), GUARANTEE)); }
export function guaranteeLRar(){ return pickR(Object.assign(rBlank(), GUARANTEE_L)); }
export function rateTable(def, lv){
  const r = def.rates ? Object.assign(rBlank(), def.rates) : baseRates(lv);
  if(def.mult) for(const k in def.mult) r[k] *= def.mult[k];
  if(def.min) ORDER.forEach(k => { if(rIdx(k) < rIdx(def.min)) r[k] = 0; });
  return r;
}
export function pickR(r){ let x = Math.random() * ORDER.reduce((a, k) => a + r[k], 0); for(const k of ORDER){ if((x -= r[k]) < 0) return k; } return "N"; }

/* 抽卡分兩步：① 依機率決定稀有度，抽出一隻該稀有度的怪物
              ② 再依形態權重決定形態（特殊形態會讓卡片稀有度再提升）
   卡包設了 exact:1 時，機率直接決定「最終」稀有度（含形態加成），例如傳說包必出 UR */
export function inPack(def, m){
  if(def.games && !def.games.includes(m.g)) return false;
  if(def.k && m.k !== def.k) return false;
  if(def.sprites && !def.sprites.includes(m.t)) return false;
  if(def.scenes && !def.scenes.includes(sceneOf(m))) return false;
  return true;
}
export function formOk(def, e){
  if(def.forms === "special") return e.v.id !== "base";
  if(Array.isArray(def.forms)) return def.forms.includes(e.v.id);
  return true;
}
export function formW(def, e){ return (e.v.w || 1) * ((def.formMult && def.formMult[e.v.id]) || 1); }
export function weighted(list, w, r = Math.random){ let x = r() * list.reduce((a, e) => a + w(e), 0); for(const e of list){ if((x -= w(e)) < 0) return e; } return list[0]; }
export const POOLS = {}, EXACT = {};
export function poolOf(key){
  if(POOLS[key]) return POOLS[key];
  const b = Object.fromEntries(ORDER.map(k => [k, []])); M.forEach(m => { if(inPack(PACKS[key], m)) b[m.r].push(m); });
  return POOLS[key] = b;
}
export function exactOf(key){
  if(EXACT[key]) return EXACT[key];
  const def = PACKS[key], b = Object.fromEntries(ORDER.map(k => [k, []]));
  ENTRIES.forEach(e => { if(inPack(def, e.m) && formOk(def, e)) b[e.r].push(e); });
  return EXACT[key] = b;
}
export function pickForm(def, m, r = Math.random){ const list = m.forms.filter(e => formOk(def, e)); return list.length ? weighted(list, e => formW(def, e), r) : m.forms[0]; }
export function rarOrder(def, i){ const lo = def.min ? rIdx(def.min) : 0, o = [i]; for(let d = 1; d < ORDER.length; d++){ if(def.min) o.push(i + d, i - d); else o.push(i - d, i + d); } return { o, lo }; }
export function pickEntry(key, rar){
  const def = PACKS[key], { o, lo } = rarOrder(def, rIdx(rar));
  for(const strict of [1, 0]) for(const j of o){
    if(j < 0 || j >= ORDER.length || (strict && j < lo)) continue;
    if(def.exact){ const p = exactOf(key)[ORDER[j]]; if(p.length) return weighted(p, e => formW(def, e)); }
    else { const p = poolOf(key)[ORDER[j]]; if(p.length) return pickForm(def, p[Math.floor(Math.random() * p.length)]); }
  }
  return ENTRIES[0];
}
/* 特殊玩法的卡包：一次決定整包的內容 */
export function rollSpecial(key){
  const def = PACKS[key];
  if(def.mode === "twin"){
    const e1 = pickEntry(key, pickR(rateTable(def))), rest = e1.m.forms.filter(f => f !== e1 && formOk(def, f));
    return [e1, rest.length ? weighted(rest, e => formW(def, e)) : e1];
  }
  return null;
}
export function cardsText(def){ return (def.cards || (def.mode === "twin" ? 2 : 3)) + " 張"; }
export function makeCard(e){ const sd = (Math.random() * 4294967296) >>> 0; return Object.assign(cardFrom(e.m.id, e.v.id, sd), { u:++S.cid, f:0, t:Date.now() }); }
export function cardFrom(m, v, sd){ sd = sd >>> 0; return { m, v, sd, no:String(ri(rng(sd), 1e9, 9e10)) }; }

/* 開 n 包，回傳每包的結果 */
export let pendingLv = [];
export function openPacks(key, n){
  const def = PACKS[key], out = [], own = ownedEntries();   // 只在開頭算一次已擁有的圖鑑格，之後邊開邊補（原本每開一包就掃一遍所有卡片，卡越多越慢）
  for(let p = 0; p < n; p++){
    if((S.packs[key] || 0) <= 0) break;
    S.packs[key]--; S.opened++; dAdd("open", 1); if(def.theme) dAdd("theme", 1);
    const cards = [], fixed = rollSpecial(key), cnt = fixed ? fixed.length : (def.cards || 3), g = def.gold ? Math.floor(Math.random() * cnt) : -1;
    for(let i = 0; i < cnt; i++){
      let e;
      if(fixed) e = fixed[i];
      else {
        const p4 = S.pity4 || 0, p5 = S.pity || 0, pL = S.pityL || 0;
        let rar;
        if(pL >= PITY_L - 1){
          rar = guaranteeLRar();
        } else if(pL >= PITY_L_SOFT - 1 && Math.random() < (pL - (PITY_L_SOFT - 2)) * 0.03){
          rar = guaranteeLRar();
        } else if(p5 >= PITY - 1 || i === g){
          rar = guaranteeRar();
        } else if(p5 >= PITY_SOFT - 1 && Math.random() < (p5 - (PITY_SOFT - 2)) * 0.06){
          rar = guaranteeRar();
        } else {
          rar = pickR(rateTable(def));
          if(p4 >= PITY_SR - 1 && rIdx(rar) < 2) rar = "SR";
        }
        e = pickEntry(key, rar);
      }
      const c = makeCard(e), isNew = !own.has(e.key); own.add(e.key);
      S.cards.push(c); cards.push({ c, isNew });
      const t = rIdx(e.r);
      S.pity4 = t >= 2 ? 0 : (S.pity4 || 0) + 1;
      S.pity = t >= 3 ? 0 : (S.pity || 0) + 1;
      S.pityL = t >= 5 ? 0 : (S.pityL || 0) + 1;
      S.maxPity = Math.max(S.maxPity || 0, S.pity);
      if(t >= 2) dAdd("sr", 1); if(t >= 3) dAdd("ssr", 1);
      if(e.m.k === "critter") dAdd("critter", 1); if(e.m.k === "boss") dAdd("boss", 1);
      if(e.v.id !== "base") dAdd("form", 1);
    }
    const best = cards.reduce((a, x) => Math.max(a, rIdx(ce(x.c).r)), 0);
    S.streak = best >= 1 ? S.streak + 1 : 0; S.best = Math.max(S.best, S.streak);
    if(cards.filter(x => rIdx(ce(x.c).r) >= 2).length >= 3){ S.tot = S.tot || {}; S.tot.triple = 1; }
    gainXp(cards.reduce((a, x) => a + XP[ce(x.c).r], 0));
    out.push({ cards, best });
  }
  save();
  if(Cloud.loggedIn && out.length){
    const drawn = out.flatMap(p => p.cards.map(x => x.c));
    Cloud.mintCards(drawn).catch(() => {});
  }
  openPacksHooks.forEach(fn => { try{ fn(out); }catch(e){} });
  return out;
}
const openPacksHooks = [];
export function onOpenPacks(fn){ openPacksHooks.push(fn); }

export const THEMES = Object.keys(PACKS).filter(k => PACKS[k].theme);
export const LV_BASE_PACKS = 5;      // 每升一級送幾個基礎包（Lv1~Lv100 剛好自給自足；之後升級需要的包數越來越多，要靠貨架、大廳、兌換補）
export function lvReward(lv){
  const rw = { basic:LV_BASE_PACKS };   // 每升一級保底送的基礎包數量；想調整改上面這個數字
  if(lv % 3 === 0) rw[THEMES[Math.floor(lv / 3) % THEMES.length]] = 1;
  if(lv % 5 === 0) rw.variant = 1; if(lv % 10 === 0) rw.lucky = 1; if(lv % 20 === 0) rw.gold = 1; if(lv % 50 === 0) rw.legend = 1;
  return rw;
}
export function addPacksTo(rw){ for(const k in rw) S.packs[k] = (S.packs[k] || 0) + rw[k]; }
export function rwText(rw){ return Object.keys(rw).map(k => `${PACKS[k].n} ×${rw[k]}`).join("、"); }
