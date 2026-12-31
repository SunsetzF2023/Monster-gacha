import { S, save } from "../core/state.js";
import { HS_KW_META, info } from "../core/stats.js";
import { $, esc, hnum, rng, toast, today } from "../core/util.js";
import { M, MI, ORDER, ce, rIdx, sceneOf } from "../core/catalog.js";
import { addPacksTo, cardFrom, rwText } from "../core/gacha.js";
import { dAdd } from "./daily.js";
import { refresh } from "../main.js";
import { BD, btBoard } from "./board.js";
import { cardEl } from "./components.js";
import { SFX, vib } from "../core/audio.js";
import { allFriends, defaultName, friendAva, showFriends, unsnap } from "./social.js";
import { drawBg, entryCanvas } from "../core/pixel.js";
import { BT_AP_MAX, BT_STAT_NAME, BT_STYLE, btBattle, canUse } from "../core/battle-engine.js";
import { skillDesc } from "../data/skills.js";
import { Cloud } from "../core/cloud.js";

/* =========================================================
   放置對決（異步對戰）
   ・配將：選 3 張卡組成「防守隊」。登入雲端後，好友挑戰你時打的就是這支隊伍，你不用在線
   ・好友挑戰：雙方輪流用技能對打，播放戰鬥過程，贏了拿獎勵
   ・怪物塔：單機 50 層，首次通關有獎勵
   數值來源：每張卡自己的六項屬性 + 天賦；技能依外形、形態、天賦決定（見 data/skills.js）
   ========================================================= */

/* ---------- 規則 ---------- */
export const BT_TOWER_MAX = 50;
export const BT_DAILY_REWARD = 5;     // 每天前幾場有獎勵
/* 怪物塔：每層的敵人強度。f 是層數 */
export const btScale = f => .8 + f * .006;      // 第 1 層 ×0.8，第 50 層 ×1.1
/* 敵人的稀有度會隨層數平順上升：第 1 層是 N，第 50 層是 UR（t 介於 0~6） */
/* 首次通關獎勵 */
export function btFloorReward(f){
  if(f === BT_TOWER_MAX) return { gold:1, legend:1 };
  if(f % 10 === 0) return { super:1, lucky:1 };
  if(f % 5 === 0) return { lucky:1 };
  return { basic:1 };
}

/* 戰鬥引擎（技能、出手順序、傷害計算）在 src/core/battle-engine.js */

/* ---------- 隊伍 ---------- */
export const btHooks = { onView:[], onReward:[], onPre:[], onClose:[], onFight:[], teamOverride:null, unitEl:null, setHp:null, play:null };
export const BT_COST_CAP = 15;
export function teamCards(){ if(btHooks.teamOverride){ const r = btHooks.teamOverride(); if(r) return r; } return (S.team || []).map(u => S.cards.find(c => c.u === u)).filter(Boolean); }
export function teamPower(cards){ return cards.reduce((a, c) => a + info(c).pw, 0); }
export function teamCost(cards){ return cards.reduce((a, c) => a + (info(c).hs ? info(c).hs.cost : 1), 0); }
export function bestTeam(){
  const sorted = [...S.cards].sort((a, b) => info(b).pw - info(a).pw);
  const picked = []; let cost = 0;
  for(const c of sorted){
    const cc = info(c).hs.cost;
    if(picked.length < 3 && cost + cc <= BT_COST_CAP){ picked.push(c); cost += cc; }
    if(picked.length === 3) break;
  }
  if(!picked.length && sorted.length) return [...S.cards].sort((a, b) => info(a).hs.cost - info(b).hs.cost).slice(0, 3);
  return picked;
}
export function btEnsureTeam(){ let t = teamCards(); if(!t.length && S.cards.length){ S.team = bestTeam().map(c => c.u); save(); t = teamCards(); } return t; }

/* 怪物塔每層的敵人（固定） */
export function btTowerTeam(f){
  const r = rng(hnum("tower:" + f)), t = (f - 1) / (BT_TOWER_MAX - 1) * 6, lo = Math.floor(t), used = new Set(), cards = [];
  for(let i = 0; i < 3; i++){
    let tier = f === BT_TOWER_MAX ? 6 : Math.min(6, lo + (r() < t - lo ? 1 : 0));
    if(f % 10 === 0 && i === 0) tier = Math.min(6, tier + 1);                      // 守關頭目比同層的小兵高一級
    let pool = M.filter(m => m.r === ORDER[tier] && (f % 10 !== 0 || i !== 0 || m.k === "boss"));
    for(let d = 1; !pool.length && d < 8; d++) pool = M.filter(m => rIdx(m.r) === tier - d || rIdx(m.r) === tier + d);
    let m, n = 0; do{ m = pool[Math.floor(r() * pool.length)]; }while(used.has(m.id) && pool.length > 1 && ++n < 8);
    used.add(m.id); cards.push(cardFrom(m.id, "base", hnum("tower:" + f + ":" + i)));
  }
  return { cards, scale:btScale(f), name:f % 10 === 0 ? `第 ${f} 層 · 守關頭目` : `第 ${f} 層` };
}

/* ---------- 戰績與獎勵 ---------- */
export function btDay(){ if(!S.btDay || S.btDay.date !== today()) S.btDay = { date:today(), duels:0, wins:0 }; return S.btDay; }
export function btRecord(win, who){
  const B = S.battle = S.battle || { w:0, l:0, streak:0, best:0, hist:[] };
  if(win){ B.w++; B.streak++; B.best = Math.max(B.best, B.streak); } else { B.l++; B.streak = 0; }
  B.hist = [{ t:Date.now(), who, win:win ? 1 : 0 }, ...(B.hist || [])].slice(0, 20);
  dAdd("duel", 1); if(win) dAdd("duelwin", 1);
}
export function btReward(kind, win, floor){
  const effKind = kind === "arena" ? "friend" : kind;
  const rw = {}, txt = [];
  if(effKind === "tower"){
    if(win && floor === (S.tower || 0) + 1){ S.tower = floor; const p = btFloorReward(floor); addPacksTo(p); txt.push("首次通關：" + rwText(p)); }
    else if(win) txt.push("這層已經通關過了");
  } else {
    const d = btDay(); d.duels++;
    if(d.duels <= 10){ const dust = win ? 15 : 5; S.dust += dust; txt.push(`+${dust} 碎片`); }
    if(win){ d.wins++; if(d.wins <= BT_DAILY_REWARD){ addPacksTo({ basic:1 }); txt.push("基礎包 ×1"); } }
    if(d.duels > 10) txt.push("今天的對戰獎勵已經領完了");
  }
  save();
  btHooks.onReward.forEach(fn => { try{ fn(kind, win, floor, txt); }catch(e){} });
  return txt;
}

/* =========================================================
   畫面
   ========================================================= */
export let BT = { view:"hub", speed:1, skip:false, run:0, returnTo:null };
export function btBody(){ return $("bt-body"); }
export function btOpen(view = "hub", arg){ BT.returnTo = arg && arg.returnTo ? arg.returnTo : null; $("btl").classList.add("on"); btView(view, arg); }
export function btClose(){ BT.run++; const ret = BT.returnTo; BT.returnTo = null; $("btl").classList.remove("on"); btHooks.onClose.forEach(fn => { try{ fn(ret); }catch(e){} }); refresh(); if(typeof ret === "function") ret(); }
export const btViews = { hub:btHub, team:btTeamView, friends:btFriends, tower:btTower, pre:btPre, rec:btRecView, board:btBoard };
export const btTitles = { hub:"放置對決", team:"配將", friends:"好友挑戰", tower:"怪物塔", pre:"戰前", rec:"戰績", board:"勝場榜" };
export function btView(view, arg){
  BT.view = view; BT.run++; const b = btBody(); b.innerHTML = ""; b.scrollTop = 0; $("bt-rec").style.display = view === "hub" ? "" : "none";
  btViews[view](b, arg);
  $("bt-title").textContent = btTitles[view] || "放置對決";
  btHooks.onView.forEach(fn => { try{ fn(view, arg); }catch(e){} });
}
export const btCardRow = (cards, o = {}) => { const d = document.createElement("div"); d.className = "grid g3"; cards.forEach(c => { try{ d.appendChild(cardEl(c, { mini:1, ro:1, ...o })); }catch(e){ console.error("卡片顯示失敗", c, e); } }); return d; };

/* ---------- 主畫面 ---------- */
export function btHub(b){
  const t = btEnsureTeam(), B = S.battle || {}, d = btDay(), left = Math.max(0, BT_DAILY_REWARD - d.wins);
  b.innerHTML = `<div class="panel bt-hero"><div class="bt-h1"><div><b>我的防守隊</b><small class="muted" id="bt-pw"></small></div><button class="obtn" type="button" id="bt-team">配將</button></div><div id="bt-myteam"></div></div>
    <div class="bt-modes">
      <button class="bt-mode friend" type="button" id="bt-m1"><b>好友挑戰</b><small>挑戰好友的防守隊<br>對方不用在線</small></button>
      <button class="bt-mode tower" type="button" id="bt-m2"><b>怪物塔</b><small>單機 ${BT_TOWER_MAX} 層<br>已登上第 ${S.tower || 0} 層</small></button>
    </div>
    <button class="bt-mode board" type="button" id="bt-m3"><b>勝場榜</b><small>每 5 分鐘刷新 · 挑戰榜上的召喚師</small></button>
    <div class="bt-stats"><div><b>${B.w || 0}</b><small>勝</small></div><div><b>${B.l || 0}</b><small>敗</small></div><div><b>${B.streak || 0}</b><small>連勝</small></div><div><b>${S.tower || 0}</b><small>塔層</small></div></div>
    <p class="muted" style="text-align:center;margin-top:10px">今天對戰獎勵：還能再贏 <b>${left}</b> 場拿基礎包</p>
    <div class="panel bt-how"><b>怎麼打</b><p class="muted">雙方 3 張卡自動輪流出手，速度快的先動；每出手 3 次放一次必殺。<br>屬性相剋：<span style="color:#e0533c">力</span>克<span style="color:#3fae6a">敏</span>、<span style="color:#3fae6a">敏</span>克<span style="color:#9a5ce6">智</span>、<span style="color:#9a5ce6">智</span>克<span style="color:#e0533c">力</span>。卡片是哪一系，看它最高的是攻擊、速度還是魔力。<br>天賦越好，整張卡都會更強；吸血、再生、不死、劇毒、瞬移……這些天賦也會真的生效。</p></div>`;
  const box = $("bt-myteam");
  if(!t.length) box.innerHTML = `<p class="muted" style="padding:14px 0;text-align:center">你還沒有卡片，先去開幾包再來吧</p>`;
  else { box.appendChild(btCardRow(t)); $("bt-pw").textContent = ` · 戰力 ${teamPower(t)} · 💎 ${teamCost(t)}/${BT_COST_CAP}`; }
  $("bt-team").addEventListener("click", () => btView("team"));
  $("bt-m1").addEventListener("click", () => btView("friends"));
  $("bt-m2").addEventListener("click", () => btView("tower"));
  $("bt-m3").addEventListener("click", () => btView("board"));
}

/* ---------- 配將 ---------- */
export function btTeamView(b){
  let sel = teamCards().map(c => c.u), sort = "pow", lim = 60;
  b.innerHTML = `<p class="muted">選 1~3 張卡，總費用上限 <b>${BT_COST_CAP} 💎</b>。這支隊伍就是你的「防守隊」，好友挑戰你時打的就是它。</p>
    <div class="panel" style="margin:10px 0"><div id="tm-slots" class="grid g3"></div>
      <div class="goal" style="margin-top:10px">隊伍費用<span id="tm-cost" style="font-size:16px"></span></div>
      <div class="goal" style="margin-top:4px">隊伍戰力<span id="tm-pw" style="color:var(--gold);font-size:16px"></span></div>
      <div class="acts"><button class="obtn" type="button" id="tm-auto">一鍵最強</button><button class="pbtn gold" type="button" id="tm-save">儲存</button></div></div>
    <div class="seg" id="tm-seg" style="margin-bottom:10px"><button type="button" data-v="pow" class="on">戰力</button><button type="button" data-v="cost">費用</button><button type="button" data-v="rar">稀有度</button><button type="button" data-v="new">最新</button></div>
    <div class="grid g3" id="tm-list"></div><button class="obtn more" type="button" id="tm-more">載入更多</button>`;
  const draw = () => {
    const cards = sel.map(u => S.cards.find(c => c.u === u)).filter(Boolean), curCost = teamCost(cards);
    $("tm-slots").innerHTML = ""; cards.forEach(c => $("tm-slots").appendChild(cardEl(c, { mini:1, onClick:() => { sel = sel.filter(x => x !== c.u); draw(); } })));
    for(let i = cards.length; i < 3; i++) $("tm-slots").insertAdjacentHTML("beforeend", `<div class="bt-empty">空位</div>`);
    const costEl = $("tm-cost"); costEl.textContent = `💎 ${curCost} / ${BT_COST_CAP}`; costEl.style.color = curCost > BT_COST_CAP ? "#ff5c5c" : "#6ec8ff";
    $("tm-pw").textContent = teamPower(cards);
    const list = [...S.cards].sort(sort === "rar" ? (a, c) => rIdx(ce(c).r) - rIdx(ce(a).r) || info(c).pw - info(a).pw : sort === "cost" ? (a, c) => info(a).hs.cost - info(c).hs.cost || info(c).pw - info(a).pw : sort === "new" ? (a, c) => c.u - a.u : (a, c) => info(c).pw - info(a).pw);
    $("tm-list").innerHTML = ""; list.slice(0, lim).forEach(c => { const el = cardEl(c, { mini:1, onClick:() => { if(sel.includes(c.u)) sel = sel.filter(x => x !== c.u); else if(sel.length >= 3) toast("最多 3 張，先點上面的卡取消一張"); else if(curCost + info(c).hs.cost > BT_COST_CAP) toast(`超出費用上限 ${BT_COST_CAP} 💎（目前 ${curCost} + ${info(c).hs.cost}）`); else sel.push(c.u); draw(); } }); if(sel.includes(c.u)) el.classList.add("picked"); $("tm-list").appendChild(el); });
    $("tm-more").style.display = list.length > lim ? "block" : "none";
    if(!S.cards.length) $("tm-list").innerHTML = `<div class="empty">還沒有卡片</div>`;
  };
  $("tm-auto").addEventListener("click", () => { sel = bestTeam().map(c => c.u); draw(); });
  $("tm-save").addEventListener("click", () => { if(!sel.length){ toast("至少要選 1 張卡"); return; } const cards = sel.map(u => S.cards.find(c => c.u === u)).filter(Boolean); if(teamCost(cards) > BT_COST_CAP){ toast(`隊伍總費用不能超過 ${BT_COST_CAP} 💎`); return; } S.team = sel.slice(0, 3); save(); SFX.coin(); toast("防守隊已儲存"); btView("hub"); });
  $("tm-more").addEventListener("click", () => { lim += 60; draw(); });
  $("tm-seg").querySelectorAll("button").forEach(x => x.addEventListener("click", () => { sort = x.dataset.v; $("tm-seg").querySelectorAll("button").forEach(y => y.classList.toggle("on", y === x)); draw(); }));
  draw();
}

/* ---------- 好友挑戰 ---------- */
export async function btFriends(b){
  b.innerHTML = `<p class="muted">挑戰好友設定好的防守隊。對方不用在線，結果也不會影響對方。<br>登入雲端帳號的好友，才看得到他最新的防守隊。</p><div id="bf-list"><p class="muted" style="padding:14px 0">載入中…</p></div>`;
  const list = await allFriends(), box = $("bf-list"); if(!box || BT.view !== "friends") return;
  box.innerHTML = "";
  if(!list.length){ box.innerHTML = `<div class="empty" style="padding:30px 0">還沒有好友，先去加幾個吧</div><div class="acts"><button class="pbtn dark" type="button" id="bf-add">好友列表</button></div>`; $("bf-add").addEventListener("click", showFriends); return; }
  list.forEach(f => {
    const cards = ((f.id ? f.showcase : f.w) || []).map(unsnap).filter(Boolean).slice(0, 3), pw = teamPower(cards);
    const d = document.createElement("div"); d.className = "panel frow"; d.style.alignItems = "flex-start";
    d.innerHTML = `<div class="av"></div><div class="grow"><b>${f.id ? "☁ " : ""}${esc(f.name || defaultName(f.uid))}</b><small>UID ${esc(f.uid)}${f.lv ? " · Lv " + f.lv : ""}${cards.length ? " · 戰力 " + pw : ""}</small><div class="show"></div>
      <div class="acts" style="margin-top:8px"><button class="pbtn gold" type="button" ${cards.length ? "" : "disabled"}>${cards.length ? "挑戰" : "沒有防守隊"}</button></div></div>`;
    d.querySelector(".av").appendChild(entryCanvas(friendAva(f)));
    const show = d.querySelector(".show"); cards.forEach(c => show.appendChild(cardEl(c, { tiny:1, ro:1, owner:`對手的防守隊` })));
    if(!cards.length) show.style.display = "none";
    d.querySelector("button").addEventListener("click", () => btView("pre", { kind:"friend", name:f.name || defaultName(f.uid), cards, scale:1, label:"好友", fid:f.id || null }));
    box.appendChild(d);
  });
}

/* ---------- 怪物塔 ---------- */
export function btTower(b){
  const cur = Math.min(BT_TOWER_MAX, (S.tower || 0) + 1), done = (S.tower || 0) >= BT_TOWER_MAX, tm = btTowerTeam(cur), mine = btEnsureTeam();
  b.innerHTML = `<div class="panel bt-hero"><div class="bt-h1"><div><b>${done ? "已登頂" : tm.name}</b><small class="muted"> · 已通關 ${S.tower || 0} / ${BT_TOWER_MAX}</small></div></div><div id="bt-foe"></div>
    <div class="goal" style="margin-top:10px">敵方戰力<span style="color:var(--gold);font-size:16px">約 ${Math.round(teamPower(tm.cards) * tm.scale)}</span></div>
    <div class="goal">我的戰力<span style="font-size:16px;color:var(--ink)">${mine.length ? teamPower(mine) : "—"}</span></div>
    <p class="muted">首次通關獎勵：${rwText(btFloorReward(cur))}</p>
    <div class="acts"><button class="obtn" type="button" id="bt-t-team">換隊伍</button><button class="pbtn gold" type="button" id="bt-t-go">${done ? "再打一次" : "挑戰第 " + cur + " 層"}</button></div></div>
    <div class="hd" style="margin-top:14px"><h2 style="font-size:18px">之後的獎勵</h2></div><div id="bt-nx" class="plist"></div>`;
  $("bt-foe").appendChild(btCardRow(tm.cards));
  for(let f = cur; f < Math.min(BT_TOWER_MAX, cur + 12); f++) if(f % 5 === 0 || f === cur) $("bt-nx").insertAdjacentHTML("beforeend", `<div class="row"><div class="bt-fl-n">${f}</div><div><b>第 ${f} 層${f % 10 === 0 ? " · 守關頭目" : ""}</b><p>${rwText(btFloorReward(f))}</p></div></div>`);
  $("bt-t-team").addEventListener("click", () => btView("team"));
  $("bt-t-go").addEventListener("click", () => { if(!mine.length){ toast("你還沒有卡片"); return; } btView("pre", { kind:"tower", floor:done ? BT_TOWER_MAX : cur, name:tm.name, cards:tm.cards, scale:tm.scale, label:"怪物塔" }); });
}

/* ---------- 戰績 ---------- */
export function btRecView(b){
  const B = S.battle || {}, h = B.hist || [];
  b.innerHTML = `<div class="bt-stats"><div><b>${B.w || 0}</b><small>勝</small></div><div><b>${B.l || 0}</b><small>敗</small></div><div><b>${B.best || 0}</b><small>最高連勝</small></div><div><b>${S.tower || 0}</b><small>塔層</small></div></div>
    <div class="hd" style="margin-top:16px"><h2 style="font-size:18px">最近 20 場</h2></div><div id="bt-hist"></div>`;
  if(!h.length) $("bt-hist").innerHTML = `<div class="empty" style="padding:20px 0">還沒有對戰紀錄</div>`;
  h.forEach(x => { const d = new Date(x.t); $("bt-hist").insertAdjacentHTML("beforeend", `<div class="setrow"><div><b>${x.win ? "勝" : "敗"} · ${esc(x.who)}</b><small>${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}</small></div><span class="rbadge ${x.win ? "SSR" : "N"}">${x.win ? "WIN" : "LOSE"}</span></div>`); });
}

/* ---------- 戰前 ---------- */
export function btPre(b, o){
  BT.from = o.from || (o.kind === "tower" ? "tower" : "friends");
  const mine = btEnsureTeam(); if(!mine.length){ toast("你還沒有卡片"); btView("hub"); return; }
  b.innerHTML = `<div class="panel"><div class="goal">${esc(o.name)}<span>戰力 ${Math.round(teamPower(o.cards) * (o.scale || 1))}</span></div><div id="pr-foe"></div></div>
    <div class="bt-vs">VS</div>
    <div class="panel"><div class="goal">我的隊伍<span>戰力 ${teamPower(mine)}</span></div><div id="pr-me"></div><div class="acts"><button class="obtn" type="button" id="pr-team">換隊伍</button></div></div>
    <div class="acts"><button class="obtn" type="button" id="pr-back">返回</button><button class="pbtn gold" type="button" id="pr-go">開戰！</button></div>`;
  $("pr-foe").appendChild(btCardRow(o.cards)); $("pr-me").appendChild(btCardRow(mine));
  $("pr-team").addEventListener("click", () => btView("team"));
  $("pr-back").addEventListener("click", () => { if(BT.returnTo) btClose(); else btView(o.from || (o.kind === "tower" ? "tower" : "friends")); });
  $("pr-go").addEventListener("click", () => btFight(o));
  btHooks.onPre.forEach(fn => { try{ fn(b, o); }catch(e){} });
}

/* ---------- 戰鬥回放 ---------- */
export function _btUnitEl(u, side){
  const d = document.createElement("div"); d.className = "bt-u " + side; d.dataset.id = u.id;
  const kws = ((u.hs && u.hs.keywords) || []).map(k => `<span class="sty" style="background:rgba(30,20,55,.82);border:1px solid rgba(255,255,255,.22)" title="${k}">${(HS_KW_META[k] && HS_KW_META[k].ic) || ""}${k}</span>`).join("");
  d.innerHTML = `<div class="bt-fl"></div><div class="bt-spr"></div><div class="bt-nm">${esc(u.name)}</div><div class="bt-hpb"><i></i></div><div class="bt-ap"></div><div class="bt-tags"><span class="rbadge ${u.r}">${u.r}</span><span class="sty" style="background:${BT_STYLE[u.style].c}">${BT_STYLE[u.style].n}</span>${kws}</div>`;
  const cv = entryCanvas(u.e); d.querySelector(".bt-spr").appendChild(cv); return d;
}
export function btUnitEl(u, side){ return btHooks.unitEl ? btHooks.unitEl(u, side, _btUnitEl) : _btUnitEl(u, side); }
export const btEl = id => document.querySelector(`.bt-u[data-id="${id}"]`);
export function btFloat(id, text, cls){ const u = btEl(id); if(!u) return; const f = document.createElement("i"); f.className = "bt-num " + (cls || ""); f.textContent = text; u.querySelector(".bt-fl").appendChild(f); setTimeout(() => f.remove(), 1000); }
export function _btSetHp(id, hp){ const u = btEl(id); if(!u) return; const max = +u.dataset.max, p = Math.max(0, hp / max * 100); const i = u.querySelector(".bt-hpb i"); i.style.width = p + "%"; i.style.background = p > 50 ? "linear-gradient(90deg,#4cd37b,#9be07b)" : p > 25 ? "linear-gradient(90deg,#f0b43a,#ffe08a)" : "linear-gradient(90deg,#e0533c,#ff8a6a)"; }
export function btSetHp(id, hp){ return btHooks.setHp ? btHooks.setHp(id, hp, _btSetHp) : _btSetHp(id, hp); }
export const btWait = ms => new Promise(r => setTimeout(r, BT.skip ? 0 : ms / BT.speed));

/* ---------- 播放一個事件（自動與手動共用） ---------- */
export async function _btPlay(e, init){
    if(e.k === "round"){ $("bt-round").textContent = `第 ${e.n} 回合`; $("bt-line").textContent = ""; await btWait(280); }
    else if(e.k === "use"){
      const el = btEl(e.u), who = init.find(x => x.id === e.u);
      if(el && !e.basic){ el.classList.add("glow"); setTimeout(() => el.classList.remove("glow"), 600 / BT.speed); }
      $("bt-line").innerHTML = e.basic ? `${esc(who.name)} 發動攻擊` : `${esc(who.name)} 使用${e.ult ? "必殺" : ""}【${esc(e.n)}】${e.cost ? `<small>（${e.cost} AP）</small>` : ""}`;
      if(e.ult){ SFX.charge(3); await btWait(520); } else if(!e.basic){ SFX.charge(1); await btWait(340); } else await btWait(120);
    }
    else if(e.k === "hit"){
      const a = btEl(e.u), t = btEl(e.t), dir = init.find(x => x.id === e.u).side === "A" ? -1 : 1;
      if(a && !BT.skip) a.animate([{ transform:"translateY(0)" }, { transform:`translateY(${dir * 34}px)` }, { transform:"translateY(0)" }], { duration:300 / BT.speed, easing:"ease-out" });
      await btWait(150);
      if(e.dodge){ btFloat(e.t, "閃避", "dodge"); SFX.tap(); }
      else {
        if(t && !BT.skip) t.animate([{ transform:"translateX(0)" }, { transform:"translateX(-7px)" }, { transform:"translateX(7px)" }, { transform:"translateX(0)" }], { duration:240 / BT.speed });
        if(e.ab) btFloat(e.t, "擋 " + e.ab, "shield"); if(e.d > 0 || !e.ab) btFloat(e.t, (e.crit ? "暴擊 " : "") + "-" + e.d, (e.crit ? "crit " : "") + (e.skill ? "skill " : "") + (e.adv > 0 ? "adv" : e.adv < 0 ? "weak" : "")); btSetHp(e.t, e.hp); e.crit ? SFX.crit() : SFX.hit();
      }
      await btWait(300);
    }
    else if(e.k === "heal"){ btFloat(e.t, "+" + e.h, "heal"); btSetHp(e.t, e.hp); await btWait(260); }
    else if(e.k === "dot"){ btFloat(e.t, (e.s === "burn" ? "灼燒 " : e.s === "poison" ? "中毒 " : "") + "-" + e.d, "dot"); btSetHp(e.t, e.hp); await btWait(220); }
    else if(e.k === "shield"){ btFloat(e.t, "護盾 +" + e.v, "shield"); await btWait(260); }
    else if(e.k === "buff"){ btFloat(e.t, e.s === "dodge" ? "迴避" : BT_STAT_NAME[e.s] + (e.up ? "↑" : "↓"), e.up ? "heal" : "weak"); await btWait(200); }
    else if(e.k === "status"){ btFloat(e.t, e.s === "stun" ? "暈眩" : e.s === "burn" ? "灼燒" : "中毒", e.s === "stun" ? "dodge" : "dot"); await btWait(220); }
    else if(e.k === "skip"){ btFloat(e.u, "無法行動", "dodge"); await btWait(260); }
    else if(e.k === "revive"){ btFloat(e.t, "不死！", "heal"); btSetHp(e.t, e.hp); btEl(e.t)?.classList.remove("dead"); await btWait(500); }
    else if(e.k === "dead"){ btEl(e.t)?.classList.add("dead"); await btWait(420); }
  if(e.k === "use") btSetAp(e.u, e.ap);
  if(e.k === "round") for(const u of BT.units || []) if(u.alive) btSetAp(u.id, u.ap);
}
export async function btPlay(e, init){ return btHooks.play ? btHooks.play(e, init, _btPlay) : _btPlay(e, init); }
export function btSetAp(id, ap){ const u = btEl(id); if(!u) return; const el = u.querySelector(".bt-ap"); if(!el) return; el.innerHTML = Array.from({ length:BT_AP_MAX }, (_, i) => `<i class="${i < ap ? "on" : ""}"></i>`).join(""); }

/* ---------- 手動選技能的面板 ---------- */
export function btChoose(req){
  return new Promise(resolve => {
    const bt = BT.bt, u = req.unit, panel = $("bt-pick"); BT.picking = true;
    const foes = req.foes, mark = id => { document.querySelectorAll(".bt-u.foe").forEach(e => e.classList.toggle("tgt", id === true || e.dataset.id === id)); };
    const done = (ent, pick) => { BT.picking = false; panel.classList.remove("on"); panel.innerHTML = ""; document.querySelectorAll(".bt-u").forEach(e => e.classList.remove("tgt", "turn")); resolve({ ent, pick }); };
    const el = btEl(u.id); if(el) el.classList.add("turn");
    panel.classList.add("on");
    panel.innerHTML = `<div class="pk-h"><b>${esc(u.name)}</b><span class="pk-ap">AP <i>${u.ap}</i> / ${BT_AP_MAX}</span><button class="obtn" type="button" id="pk-auto">這回合交給 AI</button></div><div class="pk-grid" id="pk-grid"></div><div class="pk-desc" id="pk-desc">點技能看說明，再點一次使用</div><div class="pk-tgt" id="pk-tgt"></div>`;
    let sel = null;
    const grid = $("pk-grid");
    const sg = bt.suggest(u);
    u.skills.forEach(ent => {
      const sk = ent.sk, ok = canUse(u, ent), why = ent.left <= 0 ? "已用完" : u.ap < sk.cost ? `AP 不足（要 ${sk.cost}）` : "";
      const b = document.createElement("button"); b.type = "button"; b.className = "pk-s" + (sk.ult ? " ult" : "") + (ok ? "" : " off") + (sg && sg.ent === ent ? " sug" : "");
      b.innerHTML = `${sg && sg.ent === ent ? `<i class="sg">AI 建議</i>` : ""}<b>${esc(sk.n)}</b><span>${sk.basic ? "0 AP · 回 +1" : sk.cost + " AP" + (sk.ult ? " · 一場 1 次" : "")}</span>${why ? `<em>${why}</em>` : ""}`;
      b.addEventListener("click", () => {
        $("pk-desc").textContent = skillDesc(sk) + (why ? `（${why}）` : "");
        if(!ok){ SFX.tap(); return; }
        if(sel === ent){ go(); return; }           // 再點一次 = 使用
        sel = ent; grid.querySelectorAll(".pk-s").forEach(x => x.classList.remove("sel")); b.classList.add("sel"); SFX.tap();
        if(sk.tgt === "foe") showTargets(); else { $("pk-tgt").innerHTML = `<button class="pbtn gold" type="button" id="pk-go">使用【${esc(sk.n)}】</button>`; $("pk-go").addEventListener("click", go); mark(false); }
      });
      grid.appendChild(b);
    });
    function showTargets(){
      const pv = f => { const p = bt.preview(u, sel.sk, f); return p ? `<small>約 -${p.dmg}${p.kill ? " · 可擊殺" : ""}${p.adv > 0 ? " · 剋制" : p.adv < 0 ? " · 被剋" : ""}</small>` : ""; };
      $("pk-tgt").innerHTML = `<span class="muted">選擇目標（預估傷害）：</span>` + foes.map(f => `<button class="pbtn dark tg" type="button" data-t="${f.id}"><b>${esc(f.name)}</b><span>血量 ${Math.round(f.hp / f.max * 100)}%</span>${pv(f)}</button>`).join("");
      $("pk-tgt").querySelectorAll("button").forEach(x => { x.addEventListener("click", () => go(foes.find(f => f.id === x.dataset.t))); x.addEventListener("mouseenter", () => mark(x.dataset.t)); });
    }
    function go(target){ if(!sel) return; if(sel.sk.tgt === "foe" && !target) target = foes[0]; done(sel, target); }
    $("pk-auto").addEventListener("click", () => done(null));
  });
}

export async function btFight(o){
  const mine = teamCards(), seed = (Math.random() * 4294967296) >>> 0;
  const run = ++BT.run; BT.skip = false; BT.speed = BT.speed || 1; BT.view = "fight"; BT.from = o.from || (o.kind === "tower" ? "tower" : "friends"); BT.picking = false;
  if(S.btManual === undefined) S.btManual = false;
  const bt = btBattle(mine, o.cards, seed, { scaleB:o.scale, manual:!!S.btManual }); BT.units = bt.units; BT.bt = bt; const init = bt.init;
  const b = btBody(); $("bt-title").textContent = o.name; $("bt-rec").style.display = "none";
  b.innerHTML = `<div class="bt-arena" id="bt-arena"><canvas class="bt-bg" id="bt-bg" width="64" height="40"></canvas><div class="bt-row" id="bt-foes"></div><div class="bt-mid"><b id="bt-round">準備</b><span id="bt-line"></span></div><div class="bt-row" id="bt-mine"></div></div>
    <div class="bt-pick" id="bt-pick"></div>
    <div class="acts bt-ctl"><button class="obtn" type="button" id="bt-manual">${S.btManual ? "手動選技能" : "自動戰鬥"}</button><button class="obtn" type="button" id="bt-spd">速度 ×${BT.speed}</button><button class="obtn" type="button" id="bt-skip">跳過</button></div><div id="bt-res"></div>`;
  const mon = o.cards[0] ? MI[o.cards[0].m] : null; drawBg($("bt-bg").getContext("2d"), mon ? sceneOf(mon) : "field", rng(seed));
  init.forEach(u => { const el = btUnitEl(u, u.side === "A" ? "me" : "foe"); el.dataset.max = u.max; $(u.side === "A" ? "bt-mine" : "bt-foes").appendChild(el); btSetHp(u.id, u.hp); btSetAp(u.id, u.ap); });
  btHooks.onFight.forEach(fn => { try{ fn(o); }catch(e){} });
  $("bt-spd").addEventListener("click", () => { BT.speed = BT.speed === 1 ? 2 : 1; $("bt-spd").textContent = "速度 ×" + BT.speed; });
  $("bt-skip").addEventListener("click", () => { BT.skip = true; });
  $("bt-manual").addEventListener("click", () => { S.btManual = !S.btManual; bt.setManual(S.btManual); $("bt-manual").textContent = S.btManual ? "手動選技能" : "自動戰鬥"; save(); SFX.tap(); });
  const alive = () => run === BT.run && $("btl").classList.contains("on");
  await btWait(600);
  let step = bt.it.next(), cursor = 0;
  while(true){
    while(cursor < bt.ev.length){ if(!alive()) return; await btPlay(bt.ev[cursor++], init); }
    if(step.done) break;
    // 輪到玩家的卡：暫停，等玩家選
    const choice = (S.btManual && !BT.skip) ? await btChoose(step.value) : null;
    if(!alive()) return;
    step = bt.it.next(choice && choice.ent ? choice : undefined);
  }
  const res = step.value;
  if(!alive()) return;
  const win = res.win === "A"; btRecord(win, o.name); const rw = btReward(o.kind, win, o.floor); refresh();
  if(o.kind !== "tower") Cloud.reportBattle(win).then(r => { if(r && r.ok && typeof BD !== "undefined") BD.slot = -1; });   // 回報給勝場榜（怪物塔不算）
  win ? SFX.win() : SFX.lose(); if(win) vib([60, 40, 120]);
  $("bt-res").innerHTML = `<div class="bt-result ${win ? "win" : "lose"}"><b>${win ? "勝利！" : "敗北"}</b><small>${res.rounds} 回合 · 我方剩餘血量 ${Math.round(res.left.A * 100)}%</small>${rw.map(t => `<p>${esc(t)}</p>`).join("")}
    <div class="acts"><button class="obtn" type="button" id="rs-back">返回</button><button class="pbtn gold" type="button" id="rs-again">${win && o.kind === "tower" && o.floor < BT_TOWER_MAX ? "下一層" : "再打一次"}</button></div></div>`;
  $("bt-res").scrollIntoView({ behavior:"smooth", block:"end" });
  $("rs-back").addEventListener("click", () => { if(BT.returnTo) btClose(); else btView(o.from || (o.kind === "tower" ? "tower" : "friends")); });
  $("rs-again").addEventListener("click", () => {
    if(o.kind === "tower"){ const n = win && o.floor === S.tower && o.floor < BT_TOWER_MAX ? o.floor + 1 : o.floor, tm = btTowerTeam(n); btView("pre", { kind:"tower", floor:n, name:tm.name, cards:tm.cards, scale:tm.scale, label:"怪物塔" }); }
    else btView("pre", o);
  });
}

/* ---------- 啟動 ---------- */
$("sd-battle").addEventListener("click", () => btOpen("hub"));
$("bt-back").addEventListener("click", () => { if(BT.view === "hub" || (BT.returnTo && (BT.view === "pre" || BT.view === "fight"))) btClose(); else if(BT.view === "pre" || BT.view === "fight") btView(BT.from || "hub"); else btView("hub"); });
$("bt-rec").addEventListener("click", () => btView("rec"));
