import { S, save } from "../core/state.js";
import { ce, ownedEntries } from "../core/catalog.js";
import { ARX, AR_TITLES, AR_TOP, arBadgeFor, arLadder, onArLoad, arMyPts, arTitle } from "./arena.js";
import { Cloud } from "../core/cloud.js";
import { $, esc, fmt, hnum, toast } from "../core/util.js";
import { BT, btBody, btFight, btHooks } from "./battle.js";
import { openSheet, sheetHd } from "./components.js";
import { SFX } from "../core/audio.js";
import { onFriendRow, onShowcaseSnaps } from "./social.js";
import { CH, onChHeader } from "./chat.js";
import { onProfile } from "./settings.js";

/* =========================================================
   稱號系統（v32）
   ・排名稱號：依天梯排名自動獲得（混沌、鴻蒙……見習），不用裝配
   ・成就稱號：達成條件後解鎖，可以自由「裝配／卸下」，同時只能裝一個；不加戰力，純展示
   ・顯示位置：天梯、好友列表、聊天室、戰前畫面、「我的」頁面
   ・別人怎麼看到你的稱號：附在雲端的「展示卡」資料最後面（{ t:"稱號id" }），不需要新的 SQL；
     讀卡片的地方都會自動略過這一筆
   ・人機召喚師約一半會裝配成就稱號，排名越高越常見高階稱號
   ========================================================= */
/* [id, 名稱, 等級(1 銅 2 銀 3 金 4 彩), 說明, 進度函式() → [目前, 目標]] */
export const TITLES = [
  ["rookie",  "初出茅廬",   1, "完成第一場對戰",                () => [ttlWins() + ttlLoss(), 1]],
  ["war100",  "百戰勇士",   2, "累積勝利 100 場",               () => [ttlWins(), 100]],
  ["war1000", "千勝傳說",   4, "累積勝利 1,000 場",             () => [ttlWins(), 1000]],
  ["streak",  "連勝高手",   2, "最高連勝達到 10 場",            () => [(S.battle && S.battle.best) || 0, 10]],
  ["undying", "不敗神話",   4, "最高連勝達到 30 場",            () => [(S.battle && S.battle.best) || 0, 30]],
  ["perfect", "完美征服者", 3, "滿血獲勝 20 場",                () => [ttlStat("perfect"), 20]],
  ["giant",   "逆天改命",   2, "戰勝戰力比你高 30% 以上的對手",  () => [ttlStat("upset"), 1]],
  ["slayer",  "以弱勝強",   3, "戰勝戰力比你高 30% 以上的對手 20 次", () => [ttlStat("upset"), 20]],
  ["tower10", "登塔者",     1, "怪物塔登上第 10 層",            () => [S.tower || 0, 10]],
  ["tower50", "塔頂征服者", 3, "怪物塔登上第 50 層",            () => [S.tower || 0, 50]],
  ["opener",  "開包狂人",   2, "累積開啟 1,000 個卡包",         () => [S.opened || 0, 1000]],
  ["collect", "萬怪收藏家", 3, "圖鑑收集 500 格",               () => [ttlDex(), 500]],
  ["lucky",   "歐皇",       2, "擁有至少 1 張神話（M）卡",       () => [ttlRar("M"), 1]],
  ["myth",    "神話之主",   4, "擁有 5 種不同的神話（M）卡",     () => [ttlRar("M", true), 5]],
  ["ladder1", "天梯新星",   2, "天梯積分達到 500",               () => [ttlPts(), 500]],
  ["ladder2", "天梯強者",   3, "天梯積分達到 1,500",             () => [ttlPts(), 1500]],
  ["social",  "交際達人",   1, "擁有 5 位好友",                  () => [ttlFriends(), 5]],
  ["ar_silver",   "白銀召喚師", 1, "天梯排名進入前 600 名",        () => [arRankProg(600), 1]],
  ["ar_gold",     "黃金召喚師", 2, "天梯排名進入前 300 名",        () => [arRankProg(300), 1]],
  ["ar_diamond",  "鑽石召喚師", 2, "天梯排名進入前 100 名",        () => [arRankProg(100), 1]],
  ["ar_hall",     "殿堂召喚師", 3, "天梯排名進入前 30 名",         () => [arRankProg(30), 1]],
  ["ar_peak",     "巔峰召喚師", 3, "天梯排名進入前 25 名",         () => [arRankProg(25), 1]],
  ["ar_supreme",  "至尊召喚師", 3, "天梯排名進入前 20 名",         () => [arRankProg(20), 1]],
  ["ar_master",   "主宰召喚師", 4, "天梯排名進入前 10 名",         () => [arRankProg(10), 1]],
  ["ar_wuji",     "無極召喚師", 4, "天梯排名進入前 4 名",          () => [arRankProg(4), 1]],
  ["ar_taichu",   "太初召喚師", 4, "天梯排名進入前 3 名",          () => [arRankProg(3), 1]],
  ["ar_hongmeng", "鴻蒙召喚師", 4, "天梯排名進入前 2 名",          () => [arRankProg(2), 1]],
  ["ar_chaos",    "混沌召喚師", 4, "天梯排名登上第 1 名",          () => [arRankProg(1), 1]]
];
export const TTL = Object.fromEntries(TITLES.map(t => [t[0], { id:t[0], n:t[1], tier:t.tier || t[2], d:t[3], p:t[4] }]));

/* ---------- 進度來源 ---------- */
export function ttlStat(k){ return (S.ttlStat && S.ttlStat[k]) || 0; }
export function ttlWins(){ return (S.battle && S.battle.w) || 0; }
export function ttlLoss(){ return (S.battle && S.battle.l) || 0; }
export function ttlDex(){ try{ return ownedEntries().size; }catch(e){ return 0; } }
export function ttlRar(r, distinct){ try{ const a = S.cards.filter(c => ce(c).r === r); return distinct ? new Set(a.map(c => c.m)).size : a.length; }catch(e){ return 0; } }
export function ttlPts(){ try{ return typeof arMyPts === "function" ? arMyPts() : 0; }catch(e){ return 0; } }
export function arRankProg(maxRank){ const b = S.arBestRank || 99999; return b <= maxRank ? 1 : 0; }
export function recordArRank(rank){ if(!rank || rank < 1) return; if(!S.arBestRank || rank < S.arBestRank){ S.arBestRank = rank; save(); } }
export function ttlFriends(){ return ((typeof Cloud !== "undefined" && Cloud.friends) ? Cloud.friends.length : 0) + (S.friends || []).length; }
export function ttlProgress(id){ try{ const [a, b] = TTL[id].p(); return [Math.max(0, a || 0), b]; }catch(e){ return [0, 1]; } }
export const ttlUnlocked = id => { const [a, b] = ttlProgress(id); return a >= b; };

/* ---------- 顯示 ---------- */
export function ttlHtml(id){ const t = TTL[id]; return t ? `<span class="ttl q${t.tier}" data-ttl="${id}" role="button" tabindex="0">${t.n}</span>` : ""; }
export function myTitle(){ return S.title && TTL[S.title] && ttlUnlocked(S.title) ? S.title : ""; }
/* 從雲端展示卡資料裡讀出對方裝配的稱號 */
export function snapTitle(list){ const x = (list || []).find(o => o && o.t && !o.m); return x && TTL[x.t] ? x.t : ""; }
/* 人機召喚師的稱號：固定、看起來像真人（排名越前面越常裝高階稱號） */
export function npcTitle(i){
  const h = hnum("npc-title:" + i); if(h % 100 >= 55) return "";
  const pool = TITLES.filter(t => i < 100 ? t[2] >= 3 : i < 400 ? t[2] >= 2 && t[2] <= 3 : t[2] <= 2);
  return pool[(h >>> 7) % pool.length][0];
}

/* ---------- 戰鬥結束時記錄「滿血勝利」與「以弱勝強」 ---------- */
export function ttlAfterBattle(win){
  try{
    const u = BT.units || [], A = u.filter(x => x.side === "A"), B = u.filter(x => x.side === "B");
    const hp = A.reduce((s, x) => s + Math.max(0, x.hp || 0), 0) / Math.max(1, A.reduce((s, x) => s + (x.max || 0), 0));
    const pw = list => list.reduce((s, x) => s + (x.pw || 0), 0);
    S.ttlStat = S.ttlStat || {};
    if(win && hp >= .995) S.ttlStat.perfect = (S.ttlStat.perfect || 0) + 1;
    if(win && pw(B) >= pw(A) * 1.3) S.ttlStat.upset = (S.ttlStat.upset || 0) + 1;
  }catch(e){}
}
/* 新解鎖的稱號：提示一次 */
export function ttlCheckNew(){
  S.ttlSeen = S.ttlSeen || [];
  const fresh = TITLES.filter(t => !S.ttlSeen.includes(t[0]) && ttlUnlocked(t[0]));
  if(!fresh.length) return;
  fresh.forEach(t => S.ttlSeen.push(t[0])); save();
  setTimeout(() => toast(`🎖 解鎖新稱號「${fresh[0][1]}」${fresh.length > 1 ? ` 等 ${fresh.length} 個` : ""}，到「我的 → 稱號」裝配`), 900);
}

/* ---------- 稱號頁 ---------- */
export function showTitles(){
  const cur = myTitle(), list = [...TITLES].sort((a, b) => ttlUnlocked(b[0]) - ttlUnlocked(a[0]) || b[2] - a[2]);
  const got = TITLES.filter(t => ttlUnlocked(t[0])).length;
  openSheet(sheetHd("稱號") + `<p class="muted">已解鎖 <b>${got}</b> / ${TITLES.length}。裝配的稱號（含天梯段位稱號與成就稱號）會顯示在天梯、好友列表、聊天室、戰團和「我的」頁面，不加戰力。</p>
    <div class="ttl-cur">目前裝配：${cur ? ttlHtml(cur) : '<span class="muted">（未裝配）</span>'}${cur ? '<button class="obtn" type="button" id="ttl-off">卸下</button>' : ""}</div>
    <div id="ttl-list"></div>`);
  const L = $("ttl-list");
  list.forEach(([id, n, tier, d]) => {
    const [a, b] = ttlProgress(id), ok = a >= b, on = cur === id, row = document.createElement("div");
    row.className = "ttl-row" + (ok ? "" : " lock") + (on ? " on" : "");
    row.innerHTML = `<div class="grow">${ok ? ttlHtml(id) : `<span class="ttl q0">${n}</span>`}<small>${d}</small>${ok ? "" : `<div class="ttl-bar"><i style="width:${Math.min(100, a / b * 100)}%"></i></div><small>${fmt(Math.min(a, b))} / ${fmt(b)}</small>`}</div>
      ${ok ? `<button class="${on ? "obtn" : "pbtn gold"}" type="button">${on ? "已裝配" : "裝配"}</button>` : ""}`;
    const btn = row.querySelector("button");
    if(btn && !on) btn.addEventListener("click", () => ttlEquip(id));
    L.appendChild(row);
  });
  const off = $("ttl-off"); if(off) off.addEventListener("click", () => ttlEquip(""));
}
export function ttlEquip(id){
  S.title = id || ""; save(); SFX.tap(); toast(id ? `已裝配「${TTL[id].n}」` : "已卸下稱號");
  if(typeof Cloud !== "undefined" && Cloud.loggedIn && Cloud.upload){ Cloud.meta && (Cloud.meta.dirty = true); Cloud.upload(true).catch(() => {}); }   // 讓別人也看得到
  if(typeof ARX !== "undefined") ARX.dirty = true;
  showTitles();
}

/* ---------- 接上其他畫面（包裝，不改原檔） ---------- */
(function(){
  /* ① 展示卡資料：最後面附上裝配的稱號 */
  onShowcaseSnaps(a => { const t = myTitle(); return t ? [...a, { t }] : a; });

  /* ② 天梯：排名稱號擴充到所有名次；每列加上成就稱號 */
  if(typeof AR_TITLES !== "undefined"){
    AR_TITLES.push([31, 100, "精英召喚師", "t9"], [101, 300, "資深召喚師", "t10"], [301, 600, "熟練召喚師", "t11"], [601, 1e9, "見習召喚師", "t12"]);
    onArLoad(() => { const raw = ARX.rawShow || {}; ["top", "pow", "near"].forEach(k => (ARX.real[k] || []).forEach(r => { r.title = raw[r.id] || ""; })); });
    if(Cloud.rpc){ const _rpc = Cloud.rpc; Cloud.rpc = async function(fn){ const out = await _rpc.apply(this, arguments);
      if(fn === "mg_arena_list" && Array.isArray(out)){ ARX.rawShow = ARX.rawShow || {}; out.forEach(x => { ARX.rawShow[x.id] = snapTitle(x.showcase); }); }
      return out; }; }
  }

  /* ③ 好友列表、聊天室 */
  onFriendRow((d, f, cloud) => { const id = snapTitle(cloud ? f.showcase : f.w); const b = d.querySelector(".grow > b"); if(b && id) b.insertAdjacentHTML("afterend", ttlHtml(id)); });
  onChHeader(() => { try{ const id = snapTitle(CH.f.showcase), el = $("ch-name"); el.querySelectorAll(".ttl").forEach(x => x.remove()); if(id) el.insertAdjacentHTML("beforeend", " " + ttlHtml(id)); }catch(e){} });

  /* ④ 戰前畫面：雙方名字旁顯示稱號 */
  btHooks.onPre.push((b, o) => {
    try{
      const g = b.querySelectorAll(".panel .goal"), add = (el, html) => { if(!el || !html) return; const t = el.firstChild, w = document.createElement("span"); w.className = "ttl-nm"; el.insertBefore(w, t); w.appendChild(t); w.insertAdjacentHTML("beforeend", html); };
      if(o.kind === "arena" && o.arena && typeof arBadgeFor === "function"){
        add(g[0], arBadgeFor(o.arena.rank, o.arena.title || ""));
        add(g[1], arBadgeFor(arLadder().me.rank, myTitle()));
      } else { add(g[0], o.title ? ttlHtml(o.title) : ""); add(g[1], myTitle() ? ttlHtml(myTitle()) : ""); }
    }catch(e){}
  });

  /* ⑤ 戰鬥結果：記錄成就進度、檢查新稱號 */
  btHooks.onReward.push((kind, win) => { ttlAfterBattle(win); ttlCheckNew(); });

  /* ⑥ 「我的」頁面：加「稱號」按鈕 */
  onProfile(() => {
    const acts = $("pf-set") && $("pf-set").parentElement; if(!acts) return; const t = myTitle();
    acts.insertAdjacentHTML("beforebegin", `<button class="panel ttl-pf" type="button" id="pf-ttl"><span>🎖 稱號</span><span>${t ? ttlHtml(t) : '<small class="muted">未裝配</small>'}</span><b>›</b></button>`);
    $("pf-ttl").addEventListener("click", showTitles);
  });

  setTimeout(ttlCheckNew, 2500);
})();

/* ---------- 點稱號看說明（天梯、戰前、戰鬥中、好友、聊天室……任何地方都可以點） ---------- */
export const TTL_TIER = ["", "銅", "銀", "金", "彩虹"];
export function ttlInfo(el, who){
  const rk = el.dataset.rk, id = el.dataset.ttl, holder = who ? `<p class="muted" style="text-align:center;margin-top:-4px">持有者：<b>${esc(who)}</b></p>` : "";
  if(rk && typeof arTitle === "function"){
    const r = +rk, t = AR_TITLES.find(x => r >= x[0] && r <= x[1]); if(!t) return;
    const range = t[0] === t[1] ? `第 ${t[0]} 名` : t[1] > 99999 ? `第 ${t[0]} 名以後` : `第 ${t[0]}~${t[1]} 名`, top = t[1] <= AR_TOP;
    openSheet(sheetHd("稱號資料") + `<div class="ttl-big">${el.outerHTML}</div>${holder}
      <div class="ttl-kv"><b>類型</b><span>${top ? "榮耀稱號（榮耀殿堂專屬）" : "排名稱號"}</span></div>
      <div class="ttl-kv"><b>獲得條件</b><span>「積分天梯」或「最強戰力」排在${range}</span></div>
      <div class="ttl-kv"><b>說明</b><span>${top ? "自動獲得，名次掉出範圍就會失去；可由裝配的成就稱號取代。" : "自動獲得，跟著名次變化；裝配了成就稱號時，會改顯示裝配的那一個。"}不加戰力。</span></div>
      <div class="acts"><button class="obtn" type="button" data-x>關閉</button></div>`);
    return;
  }
  const T = TTL[id]; if(!T) return;
  const [a, b] = ttlProgress(id), ok = a >= b, on = myTitle() === id;
  openSheet(sheetHd("稱號資料") + `<div class="ttl-big">${ttlHtml(id)}</div>${holder}
    <div class="ttl-kv"><b>類型</b><span>成就稱號 · ${TTL_TIER[T.tier]}</span></div>
    <div class="ttl-kv"><b>獲得條件</b><span>${esc(T.d)}</span></div>
    <div class="ttl-kv"><b>說明</b><span>達成後可以在「我的 → 稱號」自由裝配或卸下，不加戰力。</span></div>
    <div class="ttl-kv"><b>你的進度</b><span>${ok ? (on ? "已解鎖 · 裝配中" : "已解鎖") : `${fmt(Math.min(a, b))} / ${fmt(b)}`}</span></div>
    ${ok ? "" : `<div class="ttl-bar" style="margin:4px 0 0"><i style="width:${Math.min(100, a / b * 100)}%"></i></div>`}
    <div class="acts"><button class="obtn" type="button" data-x>關閉</button><button class="pbtn gold" type="button" id="ttl-go">${ok && !on ? "去裝配" : "查看所有稱號"}</button></div>`);
  $("ttl-go").addEventListener("click", showTitles);
}
/* 找出這個稱號是誰的（顯示「持有者」） */
export function ttlWho(el){
  const box = el.closest(".ar-nm, .ar-me .grow, .ttl-nm, .ttl-side, .frow .grow, .ch-who, .ev-nm, .ev-onm, .ev-mem .grow, .ev-prof-meta");
  const b = box && (box.querySelector("b") || box.firstChild);
  return b ? String(b.textContent || "").trim().slice(0, 16) : "";
}
document.addEventListener("click", ev => {
  const el = ev.target.closest && ev.target.closest(".ar-tt[data-rk], .ttl[data-ttl]");
  if(!el || el.closest(".ttl-big") || el.closest(".ttl-row")) return;
  ev.preventDefault(); ev.stopPropagation(); try{ SFX.tap(); }catch(e){} ttlInfo(el, ttlWho(el));
}, true);
document.addEventListener("keydown", ev => { if(ev.key !== "Enter") return; const el = ev.target.closest && ev.target.closest(".ar-tt[data-rk], .ttl[data-ttl]"); if(el){ ev.preventDefault(); ttlInfo(el, ttlWho(el)); } });

/* ---------- 戰鬥畫面上方：雙方名字與稱號（點稱號可以看說明） ---------- */
btHooks.onFight.push(o => {
  try{
    const body = btBody(), arena = body && body.querySelector(".bt-arena"); if(!arena) return;
    let foe = "", mine = myTitle() ? ttlHtml(myTitle()) : "";
    if(o.kind === "arena" && o.arena && typeof arBadgeFor === "function"){ foe = arBadgeFor(o.arena.rank, o.arena.title || ""); mine = arBadgeFor(arLadder().me.rank, myTitle()); }
    else if(o.title) foe = ttlHtml(o.title);
    if(!foe && !mine) return;
    arena.insertAdjacentHTML("beforebegin", `<div class="ttl-vsbar"><div class="ttl-side foe"><b>${esc(o.name || "對手")}</b>${foe}</div><span class="ttl-vs">VS</span><div class="ttl-side me"><b>${esc(S.name || "我")}</b>${mine}</div></div>`);
  }catch(e){}
});

/* ---------- 樣式 ---------- */
(function(){
  const css = `
  .ttl{display:inline-block;vertical-align:2px;margin-left:5px;font-size:10px;font-weight:900;letter-spacing:.5px;padding:1px 8px;border-radius:6px;white-space:nowrap;border:1px solid}
  .ttl.q0{color:var(--sub);border-color:var(--line);background:transparent;margin-left:0}
  .ttl.q1{color:#e7a874;border-color:#d9a070;background:rgba(217,160,112,.16)}
  .ttl.q2{color:#bcd2ee;border-color:#9fb3cc;background:rgba(120,150,190,.25)}
  .ttl.q3{color:#ffd25a;border-color:#e7b24c;background:rgba(241,196,91,.2)}
  .ttl.q4{color:#fff;border-color:transparent;background:linear-gradient(90deg,#ff6b9d,#b07cff,#5cc8ff,#ff6b9d);background-size:300% 100%;animation:ttl-holo 5s linear infinite;text-shadow:0 1px 1px rgba(0,0,0,.35)}
  @keyframes ttl-holo{to{background-position:300% 0}}
  @media (prefers-reduced-motion:reduce){.ttl.q4{animation:none}}
  .ar-tt.t9{background:linear-gradient(180deg,#6fd197,#2f9a5c)}.ar-tt.t10{background:linear-gradient(180deg,#6aa3f5,#2f68c8)}
  .ar-tt.t11{background:linear-gradient(180deg,#a8a0b6,#6e6680)}.ar-tt.t12{background:linear-gradient(180deg,#c8bfae,#8f8370)}
  .ttl-cur{display:flex;align-items:center;gap:8px;margin:10px 0;padding:10px 12px;border-radius:14px;background:var(--field);border:1.5px solid var(--line);font-weight:800;font-size:13px}
  .ttl-cur .obtn{margin-left:auto;padding:5px 12px;font-size:12px}
  .ttl-row{display:flex;align-items:center;gap:10px;padding:10px 12px;margin-bottom:8px;border-radius:14px;border:1.5px solid var(--line);background:linear-gradient(180deg,var(--p1),var(--p2))}
  .ttl-row.on{border-color:#e0a630;box-shadow:0 0 0 2px rgba(224,166,48,.25)}
  .ttl-row.lock{opacity:.75}.ttl-row .grow{flex:1;min-width:0}.ttl-row .ttl{margin-left:0}
  .ttl-row small{display:block;font-size:12px;color:var(--sub);margin-top:3px}
  .ttl-row button{flex:none;padding:6px 14px;font-size:13px}
  .ttl-bar{height:6px;border-radius:4px;background:var(--line);overflow:hidden;margin-top:5px}.ttl-bar i{display:block;height:100%;background:linear-gradient(90deg,#f7d57a,#d79d2e)}
  .ttl-chg{font-size:11px;font-weight:800;color:var(--sub);margin-left:6px;padding:1px 8px;border:1px solid var(--line);border-radius:999px}
  .ttl-nm{display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap;min-width:0}.ttl-nm .ttl,.ttl-nm .ar-tt{margin-left:0}
  .ttl[data-ttl],.ar-tt[data-rk]{cursor:pointer}
  .ttl-big{text-align:center;margin:6px 0 12px}.ttl-big .ttl,.ttl-big .ar-tt{font-size:16px;padding:4px 16px;margin:0}
  .ttl-kv{display:flex;gap:12px;padding:9px 2px;border-bottom:1px solid var(--line);font-size:13px;line-height:1.6}.ttl-kv b{flex:none;width:68px;color:var(--sub)}.ttl-kv span{flex:1}
  .ttl-vsbar{display:flex;align-items:center;gap:8px;margin:0 0 8px;padding:8px 10px;border-radius:14px;background:linear-gradient(180deg,var(--p1),var(--p2));border:1.5px solid var(--line)}
  .ttl-side{flex:1;min-width:0;display:flex;flex-wrap:wrap;align-items:center;gap:4px 6px}.ttl-side.me{justify-content:flex-end;text-align:right}
  .ttl-side b{font-size:13px;font-weight:900;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}.ttl-side .ttl,.ttl-side .ar-tt{margin-left:0}
  .ttl-vs{flex:none;font-weight:900;color:var(--gold);font-size:14px}
  .ttl-pf{width:100%;display:flex;align-items:center;gap:10px;padding:12px 14px;margin:0 0 10px;text-align:left;font-weight:800}
  .ttl-pf span:first-child{flex:none}.ttl-pf span:nth-child(2){flex:1}.ttl-pf .ttl{margin-left:0}`;
  const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
})();
(function(){ const st = document.createElement("style"); st.textContent = `:root[data-theme=light] .ttl.q1{color:#9a5a2a}:root[data-theme=light] .ttl.q2{color:#4a6488}:root[data-theme=light] .ttl.q3{color:#9a6410}@media (prefers-color-scheme:light){:root[data-theme=auto] .ttl.q1{color:#9a5a2a}:root[data-theme=auto] .ttl.q2{color:#4a6488}:root[data-theme=auto] .ttl.q3{color:#9a6410}}`; document.head.appendChild(st); })();
