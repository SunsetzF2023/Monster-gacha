import { BT, btHooks } from "./battle.js";
import { Cloud } from "../core/cloud.js";
import { $, esc, toast } from "../core/util.js";
import { CH, onChHeader, onCloseChat } from "./chat.js";
import { S } from "../core/state.js";
import { defaultName } from "./social.js";

/* =========================================================
   玩家對戰紀錄（v33）
   ・真人玩家之間的天梯對戰、好友挑戰，每一場都會記到伺服器（supabase/duel.sql），就算還不是好友也一樣
   ・挑戰之後雙方自動成為好友
   ・聊天室上方有七彩動態的戰績看板：兩人總勝敗、最近一場「你 勝／敗 對方」、最近 10 場
   ・人機召喚師、怪物塔不記錄；沒登入或還沒執行 SQL 時，這個功能自動略過，不影響對戰
   ========================================================= */
export let DUEL = { cur:null, ok:true, cache:{} };
export const DUEL_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const duelNoSql = e => /mg_duel|PGRST202|42883|42P01/i.test(((e && e.message) || "") + ((e && e.code) || ""));

/* 這一場的對手是不是真人？是的話記下對手 id */
export function duelTarget(o){
  if(!o) return null;
  if(o.kind === "arena" && o.arena && DUEL_UUID.test(String(o.arena.id))) return { id:String(o.arena.id), kind:"arena", name:o.name };
  if(o.kind === "friend" && o.fid && DUEL_UUID.test(String(o.fid))) return { id:String(o.fid), kind:"friend", name:o.name };
  return null;
}
export function duelHp(){
  const u = BT.units || [], part = s => { const a = u.filter(x => x.side === s), mx = a.reduce((t, x) => t + (x.max || 0), 0); return mx ? a.reduce((t, x) => t + Math.max(0, x.hp || 0), 0) / mx : 0; };
  return { A:part("A"), B:part("B") };
}
export async function duelRecord(t, win){
  if(!Cloud.loggedIn || !DUEL.ok) return null;
  const hp = duelHp();
  try{
    const r = await Cloud.rpc("mg_duel_record", { p_opp:t.id, p_win:!!win, p_hp:+hp.A.toFixed(3), p_enemy_hp:+hp.B.toFixed(3), p_kind:t.kind });
    if(r && r.ok){
      Object.keys(DUEL.cache).forEach(k => delete DUEL.cache[k]);                 // 戰績變了，聊天室下次重新讀
      if(r.new_friend){ Cloud.friends = null; setTimeout(() => toast(`⚔ 你和 ${t.name} 對戰過了，已自動成為好友`), 2600); }
      duelLine(r.new_friend ? `對戰紀錄已保存 · 已和 ${t.name} 自動成為好友` : "對戰紀錄已保存");
    }
    return r;
  }catch(e){ if(duelNoSql(e)) DUEL.ok = false; return null; }
}

/* 結果畫面上「對戰紀錄保存中…」那一行，改成實際結果 */
export function duelLine(text){ const p = [...document.querySelectorAll("#bt-res .bt-result p")].find(x => /對戰紀錄/.test(x.textContent)); if(p){ if(text === null) p.remove(); else p.textContent = text; } }   // null = 伺服器還沒啟用這個功能，直接拿掉這一行

/* ---------- 聊天室的七彩戰績看板 ---------- */
export async function duelVs(uid, force){
  const c = DUEL.cache[uid]; if(!force && c && Date.now() - c.t < 15000) return c.v;
  const v = await Cloud.rpc("mg_duel_vs", { p_uid:String(uid) }); DUEL.cache[uid] = { t:Date.now(), v }; return v;
}
export function duelBox(){
  let b = $("ch-duel");
  if(!b){ b = document.createElement("div"); b.id = "ch-duel"; b.className = "dv"; const list = $("ch-list"); list.parentNode.insertBefore(b, list); }
  return b;
}
export async function duelShow(){
  if(typeof CH === "undefined" || !CH || !CH.f) return;
  const f = CH.f, box = duelBox();
  if(!Cloud.loggedIn || !DUEL.ok || !f.uid){ box.style.display = "none"; return; }
  let v; try{ v = await duelVs(f.uid); }catch(e){ if(duelNoSql(e)) DUEL.ok = false; box.style.display = "none"; return; }
  if(!CH || CH.f.uid !== f.uid) return;                                            // 讀取期間換了聊天對象
  if(!v || !v.ok || !(v.wins + v.losses)){ box.style.display = "none"; box.innerHTML = ""; return; }
  const last = v.recent[0], me = esc(S.name || "你"), him = esc(f.name || defaultName(f.uid)), d = new Date(last.at);
  const when = `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  const how = last.win ? (last.hp >= .995 ? "滿血完勝" : last.hp >= .75 ? "輕鬆取勝" : last.hp >= .5 ? "穩穩拿下" : "驚險獲勝") : "惜敗";
  box.style.display = "";
  box.className = "dv " + (last.win ? "win" : "lose");
  box.innerHTML = `<div class="dv-in">
      <div class="dv-top"><span class="dv-tag">⚔ 對戰紀錄</span><span class="dv-score"><b>${v.wins}</b> 勝 <b>${v.losses}</b> 敗</span></div>
      <div class="dv-main"><span class="dv-me">${me}</span><span class="dv-res">${last.win ? "勝" : "敗"}</span><span class="dv-him">${him}</span></div>
      <div class="dv-sub">最近一場：${last.mine ? "你發起挑戰" : "對方挑戰你"} · ${last.kind === "arena" ? "天梯" : "好友挑戰"} · ${how} · ${when}</div>
      <div class="dv-dots">${v.recent.slice(0, 10).reverse().map(x => `<i class="${x.win ? "w" : "l"}" title="${x.win ? "勝" : "敗"}">${x.win ? "勝" : "敗"}</i>`).join("")}</div>
    </div>${Array.from({ length:8 }, (_, i) => `<em class="dv-sp" style="left:${8 + i * 12}%;animation-delay:${(i * .37).toFixed(2)}s"></em>`).join("")}`;
}

/* ---------- 接上原本的程式 ---------- */
btHooks.onView.push((view, arg) => { if(view === "pre") DUEL.cur = duelTarget(arg); });
btHooks.onReward.push((kind, win, floor, txt) => {
  const t = (kind === "arena" || kind === "friend") ? DUEL.cur : null;
  if(t && Cloud.loggedIn && DUEL.ok){
    txt.push("對戰紀錄保存中…");
    setTimeout(() => duelRecord(t, win).then(r => { if(!DUEL.ok) duelLine(null); else if(!r || !r.ok) duelLine(r && r.error === "too_fast" ? "對戰太頻繁，這場沒有記錄" : "對戰紀錄沒有保存成功"); }), 0);
  }
});
onChHeader(() => duelShow());
onCloseChat(() => { const b = $("ch-duel"); if(b){ b.style.display = "none"; b.innerHTML = ""; } });
setTimeout(() => {
  if(Cloud && Cloud.diagnose){ const _dg = Cloud.diagnose; Cloud.diagnose = async function(){ const out = await _dg.apply(this, arguments);
    try{ await this.rpc("mg_duel_vs", { p_uid:"00000000" }); out.push(["對戰紀錄", true, "已啟用"]); }
    catch(e){ const ok = /JWT|401|not_logged/i.test(e.message); out.push(["對戰紀錄", ok, ok ? "需要登入才能檢查" : "請執行 supabase/duel.sql（" + e.message + "）"]); }
    return out; }; }
}, 0);

/* ---------- 樣式：七彩流動邊框、彩虹文字、閃光粒子 ---------- */
(function(){
  const css = `
  .dv{position:relative;flex:none;width:calc(100% - 28px);max-width:492px;margin:8px auto 2px;border-radius:18px;padding:2.5px;overflow:hidden;isolation:isolate;
    background:linear-gradient(90deg,#ff4f8b,#ffb35c,#ffe66b,#6fe08a,#5cc8ff,#9a7cff,#ff4f8b);background-size:300% 100%;animation:dv-flow 4s linear infinite;
    box-shadow:0 0 14px rgba(255,120,200,.45),0 0 26px rgba(120,180,255,.3)}
  .dv.lose{box-shadow:0 0 14px rgba(150,120,255,.45),0 0 26px rgba(120,180,255,.25)}
  .dv-in{position:relative;z-index:1;border-radius:15.5px;padding:10px 14px 9px;background:linear-gradient(160deg,rgba(28,18,48,.94),rgba(18,12,32,.96));color:#fff;text-align:center}
  .dv-top{display:flex;justify-content:space-between;align-items:center;font-size:11px;font-weight:900;letter-spacing:1px}
  .dv-tag{color:#ffe08a}.dv-score{color:#d9ceef}.dv-score b{font-size:14px;color:#fff}
  .dv-main{display:flex;align-items:center;justify-content:center;gap:10px;margin:4px 0 2px;min-width:0}
  .dv-me,.dv-him{font-size:16px;font-weight:900;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:36%}
  .dv-me{color:#ffe9b0}.dv-him{color:#d9ceef}
  .dv-res{flex:none;font-size:30px;font-weight:900;line-height:1.1;letter-spacing:2px;padding:0 4px;
    background:linear-gradient(90deg,#ff4f8b,#ffb35c,#ffe66b,#6fe08a,#5cc8ff,#9a7cff,#ff4f8b);background-size:300% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;
    animation:dv-flow 3s linear infinite,dv-pop 1.6s ease-in-out infinite;filter:drop-shadow(0 0 6px rgba(255,220,140,.8))}
  .dv.lose .dv-res{filter:drop-shadow(0 0 6px rgba(150,170,255,.8))}
  .dv-sub{font-size:11px;color:#b9aed0;font-weight:700}
  .dv-dots{display:flex;justify-content:center;gap:4px;margin-top:6px;flex-wrap:wrap}
  .dv-dots i{font-style:normal;font-size:10px;font-weight:900;width:20px;height:20px;line-height:20px;border-radius:6px}
  .dv-dots i.w{background:linear-gradient(180deg,#ffe08a,#d79d2e);color:#4a2c00}
  .dv-dots i.l{background:rgba(255,255,255,.12);color:#b9aed0}
  .dv-sp{position:absolute;z-index:2;bottom:-6px;width:5px;height:5px;border-radius:50%;background:#fff;box-shadow:0 0 6px #fff,0 0 10px #ffe08a;opacity:0;animation:dv-rise 3s ease-in infinite;pointer-events:none}
  .dv-sp:nth-of-type(3n){background:#5cc8ff;box-shadow:0 0 8px #5cc8ff}.dv-sp:nth-of-type(3n+1){background:#ff8ac4;box-shadow:0 0 8px #ff8ac4}
  @keyframes dv-flow{to{background-position:300% 0}}
  @keyframes dv-pop{0%,100%{transform:scale(1)}50%{transform:scale(1.12)}}
  @keyframes dv-rise{0%{opacity:0;transform:translateY(0)}20%{opacity:1}100%{opacity:0;transform:translateY(-90px)}}
  @media (prefers-reduced-motion:reduce){.dv,.dv-res,.dv-sp{animation:none!important}.dv-sp{display:none}}`;
  const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
})();
