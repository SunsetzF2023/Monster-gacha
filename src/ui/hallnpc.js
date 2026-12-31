import { S, save } from "../core/state.js";
import { $, esc, fmt, hnum, rng, toast, today } from "../core/util.js";
import { evGameList, npcGuild, npcInfo, npcList, npcPick } from "./events.js";
import { ENTRIES, ce, entryName } from "../core/catalog.js";
import { cardFrom } from "../core/gacha.js";
import { HALL, cardTags, fmtStars, hallHooks, hallLeft, hallLoad, hallStars } from "./hall.js";
import { myTitle, npcTitle, ttlHtml } from "./titles.js";
import { Cloud } from "../core/cloud.js";
import { CLOUD_CONFIG } from "../config.js";
import { SFX } from "../core/audio.js";
import { cardEl, closeSheet, openSheet, sheetHd } from "./components.js";
import { arBadgeFor } from "./arena.js";
import { btCardRow } from "./battle.js";
import { info } from "../core/stats.js";
import { showDetail } from "./detail.js";
import { refresh } from "../main.js";

/* =========================================================
   大廳的人機召喚師（v35：接入 AI）
   ・人機名冊（天梯那 999 位）會在大廳上架卡片，每 4 小時換一批，用流星碎片就能買，買到直接放進收藏
   ・大廳聊天：玩家可以發言；人機召喚師由 AI（豆包等）即時發言、回覆玩家（supabase/functions/npc-chat）
   ・AI 還沒設定、沒登入、或伺服器還沒更新時，自動改用預先寫好的台詞，畫面不會空
   ・管理員打開大廳時，會自動把人機名冊同步到資料庫（mg_npcs，每天一次），AI 就知道每位人機是誰、什麼個性
   ========================================================= */
export const HN_MS = 4 * 3600e3, HN_N = 24;
export const HN_RAR = [["N", 22], ["R", 26], ["SR", 22], ["SSR", 16], ["E", 8], ["L", 4], ["UR", 1.6], ["M", .4]];
export const HN_PRICE = { N:[1, 20], R:[10, 100], SR:[50, 500], SSR:[300, 3000], E:[1000, 10000], L:[5000, 50000], UR:[20000, 200000], M:[100000, 600000] };
export const HN_STYLES = ["hot", "cool", "show", "newbie", "funny", "zen", "trader", "fan"];
export const HN_TICK = 45000, HN_POLL = 12000;
export let HN = { ok:true, ai:true, msgs:[], last:0, tickAt:0, sending:false, polling:false };
export const hnPeriod = () => Math.floor(Date.now() / HN_MS);
export const hnNoSql = e => /mg_hall_feed|mg_hall_say|mg_npc_sync|PGRST202|42883|42P01/i.test(((e && e.message) || "") + ((e && e.code) || ""));
export function hnBought(P){ S.hallNpc = S.hallNpc && typeof S.hallNpc === "object" ? S.hallNpc : {}; Object.keys(S.hallNpc).forEach(k => { if(+k < P - 2) delete S.hallNpc[k]; }); return S.hallNpc[P] = S.hallNpc[P] || []; }
export function hnListings(){
  const P = hnPeriod(), r = rng(hnum("hall-npc:" + P)), sellers = npcPick("hall:" + P, 18, .5), bought = new Set(hnBought(P)), out = [];
  const tot = HN_RAR.reduce((a, x) => a + x[1], 0), byR = {}; ENTRIES.forEach(e => { (byR[e.r] = byR[e.r] || []).push(e); });
  for(let k = 0; k < HN_N; k++){
    let x = r() * tot, rar = "N"; for(const [q, w] of HN_RAR){ if((x -= w) < 0){ rar = q; break; } }
    const pool = byR[rar] || ENTRIES, e = pool[Math.floor(r() * pool.length)], seller = sellers[k % sellers.length];
    const key = `npc-${P}-${k}`, [lo, hi] = HN_PRICE[rar], price = Math.round(lo * Math.pow(hi / lo, r()));
    const card = { m:e.m.id, v:e.v.id, s:hnum(key) >>> 0 };
    if(bought.has(key)) continue;
    const c = Object.assign(cardFrom(card.m, card.v, card.s), { u:0, f:0, t:0 });
    out.push({ id:-1 - k, npc:1, key, seller_id:"npc", seller_npc:seller.id, seller_name:seller.name, card, price, tags:cardTags(c),
      created_at:new Date(P * HN_MS + k * 60000).toISOString(), expires_at:new Date((P + 1) * HN_MS).toISOString() });
  }
  return out;
}

/* ---------- 預設台詞（AI 沒設定時使用） ---------- */
export const HN_LINES = [
  "有人收 {rar} 嗎？價格好商量", "剛上架了「{card}」，先到先得", "今天的試煉規則好難，誰有《{game}》的卡？", "混沌之主也太硬了吧，打了五次都打不贏",
  "{b} 你的「{card}」賣不賣？", "恭喜 {b} 抽到「{card}」！", "{guild} 招人中，每天建設就好，歡迎加入", "天梯又掉分了……", "一鍵開包開到手軟",
  "求組隊討伐混沌，傷害排行衝一下", "有沒有人跟我換「{card}」", "這期開包爭鋒好卷，前幾名都開了好幾千包", "{b} 是不是又上天梯前十了？", "流星碎片不夠用啊",
  "新來的朋友可以先玩試煉，不用花卡包", "我的「{card}」終於練好了", "誰知道「{card}」是哪個遊戲的？", "{guild} 本週戰團戰衝第一！", "今天運氣好，十連出了兩張 {rar}",
  "大廳的 {rar} 怎麼都這麼貴", "收 SSR 以上，私聊", "{b} 剛剛那場打得好漂亮", "有人知道污染（X）的卡能不能收服嗎", "等混沌之主的血條打到一半再衝傷害", "賣卡賣卡，便宜出清"
];
export function hnLine(slot){
  const r = rng(hnum("hall-chat:" + slot)), ppl = npcPick("chat:" + Math.floor(slot / 12), 24, .5), a = ppl[Math.floor(r() * ppl.length)], b = ppl[Math.floor(r() * ppl.length)];
  const e = ENTRIES[Math.floor(r() * ENTRIES.length)], games = typeof evGameList === "function" ? evGameList() : ["泰拉瑞亞"];
  const txt = HN_LINES[Math.floor(r() * HN_LINES.length)].replace("{rar}", ["SSR", "E", "L", "UR"][Math.floor(r() * 4)]).replace("{card}", entryName(e)).replace("{game}", games[Math.floor(r() * games.length)])
    .replace("{b}", b === a ? "大家" : "@" + b.name).replace("{guild}", (typeof npcGuild === "function" && npcGuild(a.b.i)) || "星海議會");
  return { name:a.name, title:typeof npcTitle === "function" ? npcTitle(a.b.i) : "", body:txt, at:Date.now() - (Math.floor(Date.now() / 20000) - slot) * 20000, npc:true };
}

/* ---------- 雲端：讀聊天、發言、叫 AI 說話、同步名冊 ---------- */
export async function hnFetch(){
  if(!Cloud.loggedIn || !HN.ok || HN.polling) return;
  HN.polling = true;
  try{
    const rows = await Cloud.rpc("mg_hall_feed", { p_after:0 }) || [];
    HN.msgs = rows.map(x => ({ id:x.id, name:x.name, title:x.title, body:x.body, npc:x.npc, mine:x.mine, at:new Date(x.created_at).getTime() })).reverse();
  }catch(e){ if(hnNoSql(e)) HN.ok = false; }
  HN.polling = false; hnFeed();
}
export async function hnAiTick(force){
  if(!Cloud.loggedIn || !HN.ok || HN.running || document.hidden) return;
  if(!force && Date.now() - HN.tickAt < 12000) return;
  HN.tickAt = Date.now(); HN.running = true;
  try{
    await Cloud.ensureToken();
    const r = await fetch(CLOUD_CONFIG.url.replace(/\/$/, "") + "/functions/v1/npc-chat", { method:"POST",
      headers:{ apikey:CLOUD_CONFIG.key, Authorization:"Bearer " + Cloud.sess.access_token, "Content-Type":"application/json" }, body:"{}" });
    if(r.status === 404){ HN.ai = false; return; }                                   // 還沒部署 Edge Function
    const j = await r.json().catch(() => null);
    if(j && j.error === "not_configured") HN.ai = false;                              // 還沒設定 AI 金鑰
    if(j && j.ok){ HN.status = "AI 已回覆"; await hnFetch(); } else { HN.status = "AI: " + (j?.error || r.status); hnFeed(); }
  }catch(e){ HN.status = "AI 連線失敗"; } finally { HN.running = false; }
}
export async function hnSay(){
  const inp = $("hn-in"); if(!inp || HN.sending) return;
  const t = inp.value.trim(); if(!t) return;
  if(!Cloud.loggedIn){ toast("登入雲端帳號後才能在大廳發言"); return; }
  HN.sending = true;
  try{
    const r = await Cloud.rpc("mg_hall_say", { p_body:t.slice(0, 120), p_title:typeof myTitle === "function" ? myTitle() : "" }) || {};
    if(r.ok){ inp.value = ""; SFX.tap(); await hnFetch(); setTimeout(() => hnAiTick(true), 1200); }
    else toast({ too_fast:"說話太快了，等幾秒再說", daily_cap:"今天在大廳說太多話了", bad_len:"最多 120 字" }[r.error] || "發言失敗");
  }catch(e){ if(hnNoSql(e)){ HN.ok = false; toast("大廳聊天還沒啟用（需要管理員執行 supabase/ai.sql）"); } else toast("發言失敗：" + e.message); }
  HN.sending = false;
}
/* 管理員：把人機名冊同步到資料庫（每天一次），讓 AI 知道每位人機的名字、稱號、戰團、個性 */
export async function hnSync(){
  if(!Cloud.loggedIn || !Cloud.isAdmin || !HN.ok) return;
  const day = today(); if(S.npcSync === day) return;
  try{
    const list = npcList().slice(0, 300).map(n => ({ id:n.id, name:n.name, title:typeof npcTitle === "function" ? npcTitle(n.b.i) : "", guild:typeof npcGuild === "function" ? npcGuild(n.b.i) : "",
      style:HN_STYLES[hnum("npc-style:" + n.id) % HN_STYLES.length], rank:n.b.i }));
    const r = await Cloud.rpc("mg_npc_sync", { p_list:list });
    if(r && r.ok){ S.npcSync = day; save(); }
  }catch(e){ if(hnNoSql(e)) HN.ok = false; }
}

/* ---------- 畫面 ---------- */
export function hnAgo(t){ const s = Math.max(0, Math.round((Date.now() - t) / 1000)); return s < 45 ? "剛剛" : s < 3600 ? Math.round(s / 60) + " 分鐘前" : Math.round(s / 3600) + " 小時前"; }
export function hnFeed(){
  const box = $("hn-feed"); if(!box) return;
  const rows = HN.msgs.slice(-20);
  const keep = $("hn-in") ? $("hn-in").value : "";
  box.innerHTML = `<div class="hn-hd"><b>大廳聊天</b><small>本大廳包含 AI 角色</small><small>${esc(HN.status || "AI NPC · 公開聊天會傳送至 AI 服務，請勿輸入私密資料")}</small></div><div class="hn-list" id="hn-list">`
    + rows.map(x => `<div class="hn-l${x.mine ? " me" : ""}"><b>${x.npc ? `<button type="button" class="hn-prof" data-mid="${Number(x.id)}">${esc(x.name)}</button>` : esc(x.name)}</b>${x.title && typeof ttlHtml === "function" ? ttlHtml(x.title) : ""}<span class="hn-t">${esc(x.body)}</span><small>${hnAgo(x.at)}</small></div>`).join("")
    + `</div>` + (Cloud.loggedIn && HN.ok ? `<form class="hn-form" id="hn-form" autocomplete="off"><input class="io" id="hn-in" maxlength="120" placeholder="在大廳說點什麼…" enterkeyhint="send"><button class="pbtn gold" type="submit">發送</button></form>` : "");
  box.querySelectorAll(".hn-prof").forEach(btn => btn.addEventListener("click", () => {
    const msg = HN.msgs.find(x => Number(x.id) === Number(btn.dataset.mid) && x.npc);
    const n = msg && npcList().find(n => n.name === msg.name);
    if(!n){ toast("暫無角色資料"); return; }
    const t = npcInfo(n);
    openSheet(sheetHd(esc(t.name)) + `<p class="muted">AI 召喚師 · ${esc(t.id)}</p><p>Lv ${t.lv} · 戰力 ${t.power}</p><p>戰團：${esc(t.guild || "未加入")}</p><div>${arBadgeFor(t.i+1,t.title)}</div><div id="hn-team"></div>`);
    $("hn-team").appendChild(btCardRow(t.cards));
  }));
  const l = $("hn-list"); if(l) l.scrollTop = l.scrollHeight;
  const f = $("hn-form"); if(f){ $("hn-in").value = keep; f.addEventListener("submit", ev => { ev.preventDefault(); hnSay(); }); }
}

/* ---------- 買人機的商品 ---------- */
export function hnDetail(it, c){
  const e = ce(c), P = hnPeriod();
  openSheet(sheetHd(esc(entryName(e))) + `<div id="hd-card" style="max-width:220px;margin:6px auto 10px"></div>
    <div class="panel" style="padding:12px 14px"><div class="goal">價格<span style="font-size:18px;color:var(--gold)">${fmtStars(it.price)}</span></div>
      <div class="goal">賣家<span style="color:var(--ink)">${esc(it.seller_name)}</span></div>
      <div class="goal">剩餘時間<span style="color:var(--ink)">${hallLeft(it.expires_at)}</span></div>
      <div class="goal">戰力<span style="color:var(--ink)">${info(c).pw}</span></div></div>
    <p class="muted" style="margin-top:8px">買到的卡會直接放進你的收藏。</p>
    <div class="acts"><button class="obtn" type="button" id="hd-view">看完整資料</button><button class="pbtn gold" type="button" id="hd-buy">用 ${fmtStars(it.price)} 購買</button></div>`);
  $("hd-card").appendChild(cardEl(c, { click:false }));
  $("hd-view").addEventListener("click", () => { closeSheet(); showDetail(c, { ro:1, owner:`大廳商品 · ${it.seller_name}` }); });
  $("hd-buy").addEventListener("click", async () => {
    if(HALL.busy) return; if(!confirm(`用 ${fmtStars(it.price)} 購買「${entryName(e)}」？`)) return;
    HALL.busy = true; $("hd-buy").disabled = true;
    try{
      const r = await Cloud.rpc("mg_buy_npc", { p_key:it.key, p_price:it.price }) || { ok:false };
      if(r.ok){
        hnBought(P).push(it.key); S.cards.push(Object.assign(cardFrom(it.card.m, it.card.v, it.card.s), { u:++S.cid, f:0, t:Date.now(), from:String(it.seller_name).slice(0, 16) }));
        save(); SFX.coin(); toast(`購買成功！「${entryName(e)}」已放進收藏`); closeSheet(); await hallStars(); await hallLoad(); refresh();
      } else {
        if(r.error === "gone"){ hnBought(P).push(it.key); save(); }
        toast({ gone:"這件商品已經被買走了", poor:`流星碎片不夠（需要 ${fmt(r.need || it.price)}，你有 ${fmt(r.have || 0)}）`, not_logged_in:"登入已過期，請重新登入" }[r.error] || "購買失敗，請再試一次");
        if(r.error === "gone"){ closeSheet(); await hallLoad(); }
      }
    }catch(err){ toast(/mg_buy_npc|PGRST202|42883/i.test(err.message + (err.code || "")) ? "要買人機的商品，請管理員先執行 v34 的 SQL" : err.message); }
    HALL.busy = false; if($("hd-buy")) $("hd-buy").disabled = false;
  });
}

/* ---------- 接上大廳（包裝，不改 hall.js） ---------- */
(function(){
  hallHooks.detailOverride = (it, c) => hnDetail(it, c);
  hallHooks.onListingCard.push((w, it) => { if(w && it.npc) w.classList.add("hn-ls"); });
  hallHooks.onBrowse.push(() => { const b = $("hall-body"); if(b && !$("hn-feed")){ b.insertAdjacentHTML("afterbegin", '<div class="hn-feed" id="hn-feed"></div>'); hnFeed(); hnFetch(); hnSync().then(() => hnAiTick()); } });
  const open = () => $("hall") && $("hall").classList.contains("on") && $("hn-feed");
  setInterval(() => { if(!open()) return; if(HN.ok && Cloud.loggedIn){ hnFetch(); hnAiTick(); } else hnFeed(); }, HN_POLL);
  setTimeout(() => {
    if(Cloud && Cloud.browseListings){ const _br = Cloud.browseListings; Cloud.browseListings = async function(){ const real = await _br.apply(this, arguments) || []; let npc = []; try{ npc = hnListings(); }catch(e){ console.error(e); } return [...real, ...npc]; }; }
    if(Cloud && Cloud.diagnose){ const _dg = Cloud.diagnose; Cloud.diagnose = async function(){ const out = await _dg.apply(this, arguments);
      try{ await this.rpc("mg_hall_feed", { p_after:0 }); out.push(["大廳聊天", true, "已啟用"]); }catch(e){ out.push(["大廳聊天", false, "請執行 supabase/ai.sql（" + e.message + "）"]); }
      try{ await this.ensureToken(); const r = await fetch(CLOUD_CONFIG.url.replace(/\/$/, "") + "/functions/v1/npc-chat", { method:"POST", headers:{ apikey:CLOUD_CONFIG.key, Authorization:"Bearer " + (this.sess ? this.sess.access_token : CLOUD_CONFIG.key), "Content-Type":"application/json" }, body:"{}" });
        const j = await r.json().catch(() => ({}));
        out.push(["AI 人機", r.ok && j.error !== "not_configured" && j.error !== "ai_failed" && j.error !== "no_npcs",
          r.status === 404 ? "還沒部署 Edge Function npc-chat" : j.error === "not_configured" ? "還沒設定 AI_KEY / AI_MODEL" : j.error === "no_npcs" ? "人機名冊是空的（用管理員帳號打開一次大廳）" : j.error === "ai_failed" ? "AI 服務回應錯誤：" + (j.detail || j.status) : j.ok ? "已啟用（剛剛讓 " + j.who + " 說了一句）" : "已啟用（" + (j.error || "冷卻中") + "）"]); }
      catch(e){ out.push(["AI 人機", false, "連不上 Edge Function：" + e.message]); }
      return out; }; }
  }, 0);
  const css = `
  .hn-feed{margin:0 0 10px;padding:10px 12px;border-radius:14px;background:linear-gradient(180deg,var(--p1),var(--p2));border:1.5px solid var(--line)}
  .hn-hd{display:flex;align-items:baseline;gap:8px;margin-bottom:6px}.hn-hd b{font-size:14px;font-weight:900}.hn-hd small{font-size:11px;color:var(--sub)}
  .hn-list{max-height:230px;overflow-y:auto;-webkit-overflow-scrolling:touch}
  .hn-l{display:flex;flex-wrap:wrap;align-items:center;gap:4px 6px;padding:5px 0;border-top:1px dashed var(--line);font-size:12.5px;line-height:1.5}
  .hn-l:first-child{border-top:0}.hn-l > b{font-weight:900;color:#4a87e6}.hn-l.me > b{color:#e0a630}.hn-l .ttl{margin:0!important}.hn-l .hn-t{flex:1 1 100%}.hn-l small{flex:1 1 100%;font-size:10.5px;color:var(--sub);margin-top:-3px}
  .hn-form{display:flex;gap:6px;margin-top:8px}.hn-form .io{flex:1;margin:0;min-width:0}.hn-form button{flex:none;padding:8px 14px}`;
  const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
})();
