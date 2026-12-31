import { NPC_SHOW_TAG, NPC_TAG, npcRoster } from "../core/npc.js";
import { Cloud } from "../core/cloud.js";
import { S } from "../core/state.js";
import { BT, btView } from "./battle.js";
import { $, esc, hms } from "../core/util.js";
import { SFX } from "../core/audio.js";
import { friendAva, presence, unsnap } from "./social.js";
import { entryCanvas } from "../core/pixel.js";
import { cardEl } from "./components.js";

/* =========================================================
   勝場榜：每 5 分鐘刷新，列出勝場最多的召喚師，可以挑戰他們
   ・真人玩家：從伺服器讀取（需要登入雲端帳號，並執行 supabase/board.sql）
   ・人機召喚師（NPC）：由 core/npc.js 依時間算出來，會隨時間成長，榜單上會標示「人機」
   ・挑戰：打對方的「防守隊」，真人是他在對戰頁設定的隊伍，NPC 是系統依等級算出的陣容
   ========================================================= */
export const BD_REFRESH = 300000, BD_SHOW = 30;
export let BD = { slot:-1, real:[], mine:null, npc:[], npcSlot:-1, loading:false, err:"" };

export const bdMedal = n => n <= 3 ? `<span class="mdl m${n}">${n}</span>` : String(n);   // 前三名用 CSS 畫的獎牌，不依賴 emoji 字型
export const bdRate = r => (r.wins + r.losses) ? Math.round(r.wins / (r.wins + r.losses) * 100) + "%" : "—";

/* ---------- 讀取資料（每 5 分鐘一次） ---------- */
export async function bdLoad(force){
  const slot = Math.floor(Date.now() / BD_REFRESH);
  if(!force && BD.slot === slot && !BD.loading) return;
  BD.loading = true;
  if(BD.npcSlot !== slot){ BD.npc = npcRoster(); BD.npcSlot = slot; }
  BD.err = "";
  if(Cloud.loggedIn && Cloud.boardOk){
    try{
      const [list, me] = await Promise.all([Cloud.leaderboard(), Cloud.myRank().catch(() => null)]);
      BD.real = (list || []).map(x => ({ npc:false, id:x.id, name:x.name || "召喚師", lv:x.lv || 1, wins:x.wins || 0, losses:x.losses || 0, seen_ago:x.seen_ago, avatar:x.avatar, snaps:x.showcase || [], me:x.id === Cloud.user }));
      BD.mine = me;
    }catch(e){ Cloud.noBoard(e); BD.real = []; BD.mine = null; BD.err = Cloud.boardOk ? e.message : "真人榜單還沒啟用（需要管理員執行 supabase/board.sql）"; }
  } else { BD.real = []; BD.mine = null; }
  BD.slot = slot; BD.loading = false;
}

/* ---------- 合併排名 ---------- */
export function bdRows(){
  const mineLocal = (S.battle && S.battle.w) || 0, loggedMe = Cloud.loggedIn && Cloud.boardOk;
  let rows = BD.real.concat(BD.npc);
  rows.sort((a, b) => b.wins - a.wins || a.losses - b.losses || (a.npc ? 1 : 0) - (b.npc ? 1 : 0) || String(a.id).localeCompare(String(b.id)));
  const top = rows.slice(0, BD_SHOW);
  let my = null;
  if(loggedMe){
    const inTop = top.find(r => r.me);
    if(inTop) my = { rank:top.indexOf(inTop) + 1, wins:inTop.wins, losses:inTop.losses, inTop:true };
    else if(BD.mine && BD.mine.wins >= 0){ const above = BD.npc.filter(n => n.wins > BD.mine.wins).length; my = { rank:BD.mine.rank + above, wins:BD.mine.wins, losses:BD.mine.losses }; }
  }
  if(!my){ const above = BD.npc.filter(n => n.wins > mineLocal).length + (loggedMe ? 0 : 0); my = { rank:above + 1, wins:mineLocal, losses:(S.battle && S.battle.l) || 0, local:true }; }
  return { top, my };
}

/* ---------- 畫面 ---------- */
export function btBoard(b){
  const run = BT.run;
  b.innerHTML = `<div class="bd-head"><div><b>勝場榜</b><small class="muted" id="bd-next"></small></div><button class="obtn" type="button" id="bd-re">立即刷新</button></div>
    <div class="panel bd-me" id="bd-me"></div><div id="bd-note"></div><div id="bd-list"><p class="muted" style="text-align:center;padding:30px 0">載入中…</p></div>`;
  const draw = () => {
    if(BT.view !== "board" || BT.run !== run || !$("bd-list")) return;
    const { top, my } = bdRows(), L = $("bd-list"); L.innerHTML = "";
    $("bd-me").innerHTML = `<div class="bd-rk">${my.rank <= 999 ? "第 " + my.rank + " 名" : "榜外"}</div><div class="grow"><b>你的戰績</b><small class="muted">${my.wins} 勝 ${my.losses} 敗 · 勝率 ${bdRate(my)}${my.local && !Cloud.loggedIn ? " · 未登入" : ""}</small></div>`;
    $("bd-note").innerHTML = BD.err ? `<p class="muted" style="margin:8px 2px">${esc(BD.err)}</p>` : (!Cloud.loggedIn && Cloud.on ? `<p class="muted" style="margin:8px 2px">登入雲端帳號後，你的勝場才會出現在榜單上，其他真人玩家也看得到你。</p>` : "");
    top.forEach((r, i) => L.appendChild(bdRow(r, i + 1)));
    if(!top.length) L.innerHTML = `<div class="empty">榜單還是空的</div>`;
  };
  const tick = () => { const el = $("bd-next"); if(!el || BT.view !== "board" || BT.run !== run){ clearInterval(BD.timer); return; }
    const left = (Math.floor(Date.now() / BD_REFRESH) + 1) * BD_REFRESH - Date.now(); el.textContent = ` · 每 5 分鐘刷新，下次 ${hms(left).slice(3)}`;
    if(Math.floor(Date.now() / BD_REFRESH) !== BD.slot && !BD.loading) bdLoad().then(draw); };
  clearInterval(BD.timer); BD.timer = setInterval(tick, 1000); tick();
  $("bd-re").addEventListener("click", async ev => { const bt = ev.currentTarget; bt.disabled = true; BD.npcSlot = -1; await bdLoad(true); draw(); setTimeout(() => { bt.disabled = false; }, 4000); SFX.tap(); });
  bdLoad().then(draw);
}

export function bdRow(r, rank){
  const d = document.createElement("div"); d.className = "panel frow bd-r" + (r.me ? " me" : "") + (rank <= 3 ? " top" + rank : ""); d.style.alignItems = "flex-start";
  const cards = r.npc ? r.team : (r.snaps || []).map(unsnap).filter(Boolean).slice(0, 3), pr = presence({ seen_ago:r.seen_ago });
  d.innerHTML = `<div class="bd-n">${bdMedal(rank)}</div><div class="av"><i class="pdot ${pr.on ? "on" : ""}"></i></div>
    <div class="grow"><b>${esc(r.name)}${r.npc && NPC_SHOW_TAG ? `<em class="npc-tag">${NPC_TAG}</em>` : ""}${r.me ? `<em class="me-tag">你</em>` : ""}</b>
      <small><b style="color:var(--ink)">${r.wins}</b> 勝 ${r.losses} 敗 · Lv ${r.lv}${pr.text ? ` · <span class="${pr.on ? "pon" : ""}">${pr.text}</span>` : ""}</small><div class="show"></div>
      <div class="acts" style="margin-top:6px"><button class="pbtn gold" type="button" ${cards.length && !r.me ? "" : "disabled"} style="padding:6px">${r.me ? "這是你" : cards.length ? "挑戰" : "沒有防守隊"}</button></div></div>`;
  d.querySelector(".av").appendChild(entryCanvas(friendAva({ avatar:r.avatar })));
  const show = d.querySelector(".show"); cards.forEach(c => show.appendChild(cardEl(c, { tiny:1, ro:1, owner:`${r.name} 的防守隊` })));
  if(!cards.length) show.style.display = "none";
  d.querySelector("button").addEventListener("click", () => btView("pre", { kind:"friend", name:r.name, cards, scale:1, label:"勝場榜", from:"board" }));
  return d;
}
