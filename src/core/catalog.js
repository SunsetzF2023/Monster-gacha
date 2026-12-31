import "../data/sprites.js";
import "../data/variants.js";
import "../data/monsters/angry-birds.js";
import "../data/monsters/classic-mobile.js";
import "../data/monsters/terraria.js";
import "../data/monsters/genshin.js";
import "../data/monsters/pokemon-go.js";
import "../data/monsters/battle-cats.js";
import "../data/monsters/kungfu-panda.js";
import "../data/monsters/terraria-more.js";
import "../data/monsters/minecraft-more.js";
import "../data/monsters/pokemon-more.js";
import "../data/monsters/genshin-more.js";
import "../data/monsters/others-more.js";
import "../data/groups.js";
import "../data/packs.js";
import { GAMES, GROUPS, MONSTERS, TPL, VARIANTS } from "../data/registry.js";
import { S } from "./state.js";

/* =========================================================
   目錄：把所有資料整理成可查詢的表
   物種 × 形態 = 圖鑑條目（ENTRIES）
   ========================================================= */
/* 稀有度（由低到高）：N 普通 / R 稀有 / SR 超稀有 / SSR 極稀有 / E 史詩 / L 傳說 / UR 究極 / M 神話
   顏色：灰 / 藍 / 綠 / 金 / 紫 / 粉 / 七彩 / 紅 */
export const ORDER = ["N","R","SR","SSR","E","L","UR","M"];
export const rIdx = r => ORDER.indexOf(r);
export const RCOL = { N:"#cfc8bb", R:"#3f7fe0", SR:"#3fae6a", SSR:"#f1c45b", E:"#9a5ce6", L:"#ff6bb0", UR:"#ff6b9d", M:"#ff4a3a" };
export const RNAME = { N:"普通", R:"稀有", SR:"超稀有", SSR:"極稀有", E:"史詩", L:"傳說", UR:"究極", M:"神話" };
export const rBlank = () => Object.fromEntries(ORDER.map(k => [k, 0]));   // { N:0, R:0, ... }

export const M = MONSTERS;
export const MI = {};     // 怪物 id → 怪物
export const VI = {};     // 形態 id → 形態
export const ENTRIES = []; // 所有圖鑑條目
export const EI = {};     // "怪物id|形態id" → 條目
export const GI = {};     // 組合 id → 組合

VARIANTS.forEach(v => VI[v.id] = v);
M.forEach((m, i) => {
  if(MI[m.id]) console.warn("⚠ 重複的怪物 id：", m.id);
  if(!TPL[m.t]) console.warn("⚠ 找不到像素模板：", m.t, "（", m.n, "）");
  if(!ORDER.includes(m.r)) console.warn("⚠ 稀有度寫錯：", m.r, "（", m.n, "）");
  m.idx = i; m.forms = []; MI[m.id] = m;
});
M.forEach(m => VARIANTS.forEach(v => {
  if(v.skipGold && m.gold) return;
  const rar = ORDER[Math.min(ORDER.length - 1, rIdx(m.r) + (v.rUp || 0))];
  const e = { key: m.id + "|" + v.id, m, v, r: rar, idx: ENTRIES.length };
  ENTRIES.push(e); EI[e.key] = e; m.forms.push(e);
}));
/* 組合成員："怪物id"（任何形態都算）或 "怪物id:形態"（必須是那個形態） */
GROUPS.forEach(g => {
  g.mem = g.members.map(sp => { const [id, f] = sp.split(":"); return { sp, id, f:f || null, m:MI[id] }; })
    .filter(x => {
      if(!x.m){ console.warn("⚠ 組合「" + g.n + "」裡有不存在的怪物：", x.sp); return false; }
      if(x.f && !EI[x.id + "|" + x.f]){ console.warn("⚠ 組合「" + g.n + "」的形態不存在：", x.sp); return false; }
      return true;
    });
  g.members = g.mem.map(x => x.sp);
  if(!g.reward) g.reward = { basic: g.members.length * 2, lucky: 1 };
  else { const d = { legend:"gold", gold:"lucky", super:"lucky" }, r = {}; for(const k in g.reward){ const nk = d[k] || k; r[nk] = (r[nk] || 0) + g.reward[k]; } g.reward = r; }
  if(GI[g.id]) console.warn("⚠ 重複的組合 id：", g.id);
  GI[g.id] = g;
});
export function memberHas(mb, ownS, ownE){ return mb.f ? ownE.has(mb.id + "|" + mb.f) : ownS.has(mb.id); }
export function memberName(mb){ return mb.f ? (VI[mb.f].n || "") + mb.m.n : mb.m.n; }
export function groupProgress(g, ownS, ownE){ ownS = ownS || ownedSpecies(); ownE = ownE || ownedEntries(); return g.mem.filter(mb => memberHas(mb, ownS, ownE)).length; }
export function groupDone(g, ownS, ownE){ return groupProgress(g, ownS, ownE) === g.mem.length; }

/* 從卡片取資料 */
export function ce(c){ return EI[c.m + "|" + (c.v || "base")] || ENTRIES[0]; }
export function entryName(e){ return (e.v.n || "") + e.m.n; }
export function place(m){ return m.p || (GAMES[m.g] || {}).p || ""; }
export function sceneOf(m){ return m.s || (GAMES[m.g] || {}).s || "field"; }
export function kindOf(m){ return m.k === "boss" ? "頭目" : m.k === "critter" ? "小動物" : "怪物"; }

/* 收藏狀態 */
export function ownedEntries(){ return new Set(S.cards.map(c => c.m + "|" + (c.v || "base"))); }
export function ownedSpecies(){ return new Set(S.cards.map(c => c.m)); }
