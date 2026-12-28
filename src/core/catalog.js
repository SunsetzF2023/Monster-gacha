/* =========================================================
   目錄：把所有資料整理成可查詢的表
   物種 × 形態 = 圖鑑條目（ENTRIES）
   ========================================================= */
const ORDER = ["N","R","SR","SSR","UR"];
const rIdx = r => ORDER.indexOf(r);
const RCOL = { N:"#cfc8bb", R:"#3f7fe0", SR:"#9a5ce6", SSR:"#f1c45b", UR:"#ff6b9d" };

const M = MONSTERS;
const MI = {};     // 怪物 id → 怪物
const VI = {};     // 形態 id → 形態
const ENTRIES = []; // 所有圖鑑條目
const EI = {};     // "怪物id|形態id" → 條目
const GI = {};     // 組合 id → 組合

VARIANTS.forEach(v => VI[v.id] = v);
M.forEach((m, i) => {
  if(MI[m.id]) console.warn("⚠ 重複的怪物 id：", m.id);
  if(!TPL[m.t]) console.warn("⚠ 找不到像素模板：", m.t, "（", m.n, "）");
  if(!ORDER.includes(m.r)) console.warn("⚠ 稀有度寫錯：", m.r, "（", m.n, "）");
  m.idx = i; m.forms = []; MI[m.id] = m;
});
M.forEach(m => VARIANTS.forEach(v => {
  if(v.skipGold && m.gold) return;
  const e = { key: m.id + "|" + v.id, m, v, r: ORDER[Math.min(4, rIdx(m.r) + v.bump)], idx: ENTRIES.length };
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
function memberHas(mb, ownS, ownE){ return mb.f ? ownE.has(mb.id + "|" + mb.f) : ownS.has(mb.id); }
function memberName(mb){ return mb.f ? (VI[mb.f].n || "") + mb.m.n : mb.m.n; }
function groupProgress(g, ownS, ownE){ ownS = ownS || ownedSpecies(); ownE = ownE || ownedEntries(); return g.mem.filter(mb => memberHas(mb, ownS, ownE)).length; }
function groupDone(g, ownS, ownE){ return groupProgress(g, ownS, ownE) === g.mem.length; }

/* 從卡片取資料 */
function ce(c){ return EI[c.m + "|" + (c.v || "base")] || ENTRIES[0]; }
function entryName(e){ return (e.v.n || "") + e.m.n; }
function place(m){ return m.p || (GAMES[m.g] || {}).p || ""; }
function sceneOf(m){ return m.s || (GAMES[m.g] || {}).s || "field"; }
function kindOf(m){ return m.k === "boss" ? "頭目" : m.k === "critter" ? "小動物" : "怪物"; }

/* 收藏狀態 */
function ownedEntries(){ return new Set(S.cards.map(c => c.m + "|" + (c.v || "base"))); }
function ownedSpecies(){ return new Set(S.cards.map(c => c.m)); }
