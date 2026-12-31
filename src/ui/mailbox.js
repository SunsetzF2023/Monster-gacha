import { addPacksTo, cardFrom, rwText } from "../core/gacha.js";
import { PACKS } from "../data/registry.js";
import { Cloud } from "../core/cloud.js";
import { cardEl, closeSheet, openSheet, sheetHd } from "./components.js";
import { $, esc, fmt, toast } from "../core/util.js";
import { SFX, vib } from "../core/audio.js";
import { showAccount } from "./account.js";
import { EI, ce, entryName, rIdx } from "../core/catalog.js";
import { handleParsed, parseInput } from "./social.js";
import { S, save } from "../core/state.js";
import { refresh } from "../main.js";
import { legend } from "./opening.js";
import { showCodes } from "./codes.js";

/* =========================================================
   信箱（主頁右下角，原本叫「禮物」）
   ・收件匣：開發團隊的信（可附卡包）＋ 好友送的卡、大廳退回的卡（沒領的）
   ・歷史：領過的信、好友送卡（誰、什麼時候、送了什麼）、你送出去的卡
   ・兌換紀錄：兌換碼的名稱、時間與每一種卡包的數量
   ・信件由開發者在 Supabase 的 mg_mail 表新增；每封信保留 30 天，領過的留在歷史裡
   ・好友禮物仍然走原本的禮物表，貼禮物碼／連結的功能也保留（在收件匣最下面）
   ========================================================= */
export let MB = { tab:"in", mail:[], gifts:[], hist:[], codes:[], busy:false, loaded:{} };

export const mbDate = iso => { const d = new Date(iso); return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; };
export const mbPacks = rw => rwText(Object.fromEntries(Object.entries(rw || {}).filter(([k, n]) => PACKS[k] && n > 0)));
export const mbDaysLeft = iso => { const d = Math.ceil((new Date(iso) - Date.now()) / 864e5); return d <= 0 ? "今天到期" : `剩 ${d} 天`; };
export const MB_KIND = { dev:["開發團隊", "#e0a630"], friend:["好友", "#4a87e6"], hall:["大廳", "#9a5ce6"], system:["系統", "#8a93a0"] };

export function showGift(){
  const signed = Cloud.loggedIn;
  openSheet(sheetHd("信箱") + `<div class="seg mb-seg" id="mb-seg"><button type="button" data-t="in" class="on">收件匣<i class="badge" id="mb-bi"></i></button><button type="button" data-t="hist">歷史</button><button type="button" data-t="codes">兌換紀錄</button></div><div id="mb-body"></div>`);
  $("mb-seg").querySelectorAll("button").forEach(b => b.addEventListener("click", () => { MB.tab = b.dataset.t; mbTabs(); mbRender(); SFX.tap(); }));
  MB.tab = "in"; mbTabs(); MB.loaded = {}; mbRender();
}
export function mbTabs(){ $("mb-seg").querySelectorAll("button").forEach(b => b.classList.toggle("on", b.dataset.t === MB.tab)); }
export function mbBadge(){ const n = (MB.mail || []).filter(m => !m.claimed_at).length + (Cloud.inbox || []).length, b = $("mb-bi"); if(b){ b.textContent = n > 99 ? "99+" : n; b.classList.toggle("on", n > 0); } }
export const mbBody = () => $("mb-body");
export function mbNeedLogin(){ mbBody().innerHTML = `<div class="empty" style="padding:30px 10px">登入雲端帳號後，才能收到開發團隊的信、看到好友送卡與兌換紀錄。<br><br><button class="pbtn gold" type="button" id="mb-login">登入／註冊</button></div>`; $("mb-login").addEventListener("click", () => { closeSheet(); showAccount("login"); }); }

export async function mbRender(){
  const b = mbBody(); if(!b) return;
  if(!Cloud.loggedIn){ if(MB.tab === "in"){ mbInLocal(); return; } mbNeedLogin(); return; }
  b.innerHTML = `<p class="muted" style="text-align:center;padding:26px 0">載入中…</p>`;
  const tab = MB.tab;
  try{
    if(tab === "in"){ await Promise.all([Cloud.mailOk ? Cloud.mailbox().then(x => { MB.mail = x; }).catch(e => { Cloud.noMail(e); MB.mail = []; }) : (MB.mail = []), Cloud.loadInbox().catch(() => {})]); }
    else if(tab === "hist"){ await Promise.all([Cloud.mailOk ? Cloud.mailbox().then(x => { MB.mail = x; }).catch(e => { Cloud.noMail(e); MB.mail = []; }) : (MB.mail = []), Cloud.mailOk ? Cloud.giftHistory().then(x => { MB.hist = x; }).catch(e => { Cloud.noMail(e); MB.hist = []; }) : (MB.hist = [])]); }
    else { MB.codes = await Cloud.myCodes().catch(e => { Cloud.noCodes(e); return null; }); }
  }catch(e){ if(mbBody() && MB.tab === tab) mbBody().innerHTML = `<p class="muted" style="padding:20px 0">${esc(e.message)}</p>`; return; }
  if(!mbBody() || MB.tab !== tab) return;
  mbBadge();
  tab === "in" ? mbIn() : tab === "hist" ? mbHist() : mbCodes();
}

/* ---------- 收件匣 ---------- */
export function mbMailCard(m){
  const k = MB_KIND[m.kind] || MB_KIND.system, d = document.createElement("div"); d.className = "mb-mail" + (m.claimed_at ? " done" : "");
  const rw = mbPacks(m.rewards), hasCard = m.card && EI[m.card.m + "|" + (m.card.v || "base")];
  d.innerHTML = `<div class="mb-ic" style="--kc:${k[1]}">${m.kind === "dev" ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/></svg>` : `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="9" width="18" height="12" rx="1"/><path d="M12 9v12M3 13h18M8 9a2.5 2.5 0 1 1 4-2.5A2.5 2.5 0 1 1 16 9"/></svg>`}</div>
    <div class="mb-main"><div class="mb-top"><b>${esc(m.title || "（無標題）")}</b><span class="mb-from" style="--kc:${k[1]}">${esc(m.from_name || k[0])}</span></div>
      ${m.body ? `<p>${esc(m.body)}</p>` : ""}${rw ? `<div class="mb-rw"><i></i>${esc(rw)}</div>` : ""}<div class="mb-card"></div>
      <div class="mb-meta">${mbDate(m.created_at)}${m.claimed_at ? "" : " · " + mbDaysLeft(m.expires_at)}</div></div>`;
  if(hasCard){ const c = Object.assign(cardFrom(m.card.m, m.card.v || "base", m.card.s), { u:0, f:0, t:0 }); d.querySelector(".mb-card").appendChild(cardEl(c, { tiny:1, ro:1, owner:`${m.from_name} 送的卡` })); }
  return d;
}
export function mbIn(){
  const b = mbBody(), unread = MB.mail.filter(m => !m.claimed_at), gifts = Cloud.inbox || [];
  b.innerHTML = `<div id="mb-list"></div>${gifts.length ? `<div class="hd" style="margin-top:12px"><h2 style="font-size:17px">好友與大廳的禮物（${gifts.length}）</h2></div><div id="mb-gifts"></div>` : ""}
    <div class="hd" style="margin-top:16px"><h2 style="font-size:17px">輸入禮物碼</h2></div><p class="muted">貼上好友給你的禮物碼或連結</p>
    <textarea class="io" id="gi" placeholder="G.xxxxx" style="height:64px"></textarea><div class="acts" style="margin-top:0"><button class="obtn" type="button" id="gi-b">領取</button></div>`;
  const L = $("mb-list");
  if(!unread.length && !gifts.length) L.innerHTML = `<div class="empty" style="padding:26px 0">收件匣是空的</div>`;
  unread.forEach(m => { const d = mbMailCard(m), btn = document.createElement("button"); btn.type = "button"; btn.className = "pbtn gold mb-claim"; btn.textContent = m.rewards && Object.keys(m.rewards).length ? "領取附件" : "標為已讀";
    btn.addEventListener("click", () => mbClaim(m, btn)); d.querySelector(".mb-main").appendChild(btn); L.appendChild(d); });
  if(unread.length > 1){ const all = document.createElement("button"); all.type = "button"; all.className = "pbtn gold"; all.style.cssText = "width:100%;margin-top:6px"; all.textContent = `全部領取（${unread.length}）`; all.addEventListener("click", () => mbClaimAll(unread, all)); L.appendChild(all); }
  if(gifts.length) mbGifts(gifts);
  $("gi-b").addEventListener("click", () => { try{ const p = parseInput($("gi").value); closeSheet(); handleParsed(p); }catch(e){ toast("代碼無效，請確認是否完整"); } });
}
/* 沒登入時：只有禮物碼可以用 */
export function mbInLocal(){
  mbBody().innerHTML = `<div class="empty" style="padding:18px 0 6px">登入雲端帳號後，會收到開發團隊的信，好友也能直接把卡送進你的信箱。</div><div class="acts"><button class="pbtn gold" type="button" id="mb-login">登入／註冊</button></div>
    <div class="hd" style="margin-top:16px"><h2 style="font-size:17px">輸入禮物碼</h2></div><p class="muted">貼上好友給你的禮物碼或連結</p><textarea class="io" id="gi" placeholder="G.xxxxx" style="height:64px"></textarea><div class="acts" style="margin-top:0"><button class="obtn" type="button" id="gi-b">領取</button></div>`;
  $("mb-login").addEventListener("click", () => { closeSheet(); showAccount("login"); });
  $("gi-b").addEventListener("click", () => { try{ const p = parseInput($("gi").value); closeSheet(); handleParsed(p); }catch(e){ toast("代碼無效，請確認是否完整"); } });
}

/* 好友 / 大廳禮物：沿用原本的領取流程（Cloud.claim），顯示成清單 */
export function mbGifts(gifts){
  const box = $("mb-gifts"); box.innerHTML = `<div class="grid g3" id="gi-g"></div><div class="acts"><button class="pbtn gold" type="button" id="gi-all">全部領取（${gifts.length}）</button></div>`;
  gifts.forEach(g => { const c = Object.assign(cardFrom(g.card.m, g.card.v || "base", g.card.s), { u:0, f:0, t:0 }); if(!EI[c.m + "|" + c.v]) return;
    const w = document.createElement("div"); w.appendChild(cardEl(c, { mini:1, ro:1, owner:`${g.from_name || "好友"} 送的卡` }));
    w.insertAdjacentHTML("beforeend", `<div class="mb-gl"><b>${esc(g.from_name || "好友")}</b><small>${g.created_at ? mbDate(g.created_at) : ""}</small></div>`); $("gi-g").appendChild(w); });
  $("gi-all").addEventListener("click", () => mbClaimGifts(gifts));
}
export async function mbClaimGifts(list){
  const btn = $("gi-all"); if(btn) btn.disabled = true; let best = null, n = 0;
  for(const g of list){
    try{
      const card = await Cloud.claim(g.id); if(!card || !EI[card.m + "|" + (card.v || "base")]) continue;
      const c = Object.assign(cardFrom(card.m, card.v || "base", card.s), { u:++S.cid, cid:card.cid || undefined, f:0, t:Date.now(), from:String(g.from_name || "好友").slice(0, 16) });
      S.cards.push(c); n++; if(!best || rIdx(ce(c).r) > rIdx(ce(best).r)) best = c;
    }catch(e){}
  }
  Cloud.inbox = []; save(); refresh();
  if(!n){ toast("沒有可以領取的禮物"); mbRender(); return; }
  SFX.reveal(ce(best).r); toast(`領取了 ${n} 份禮物！`);
  mbRender(); if(rIdx(ce(best).r) >= 3){ closeSheet(); legend(best); }
}

/* ---------- 領信：先由伺服器記下「已領取」，再把附件加進存檔 ---------- */
export function mbApply(r){
  const got = {};
  for(const k in r.rewards || {}){ if(!PACKS[k]) continue; const n = Math.floor(+r.rewards[k]); if(n > 0) got[k] = Math.min(n, 1000000); }
  addPacksTo(got);
  let card = null;
  if(r.card && EI[r.card.m + "|" + (r.card.v || "base")]){ card = Object.assign(cardFrom(r.card.m, r.card.v || "base", r.card.s), { u:++S.cid, f:0, t:Date.now(), from:String(r.from_name || "").slice(0, 16) }); S.cards.push(card); }
  save(); return { got, card };
}
export async function mbClaim(m, btn){
  if(MB.busy) return; MB.busy = true; if(btn) btn.disabled = true;
  try{
    const r = await Cloud.mailClaim(m.id);
    if(r.ok){ const x = mbApply(r); SFX.coin(); vib([30, 40, 60]); toast(Object.keys(x.got).length ? `獲得 ${rwText(x.got)}` : "已讀"); m.claimed_at = new Date().toISOString(); refresh(); Cloud.loadMailUnread(); }
    else { toast({ already:"這封信已經領過了", expired:"這封信已經過期了", gone:"這封信已經不在了" }[r.error] || "領取失敗，請再試一次"); }
  }catch(e){ Cloud.noMail(e); toast("連線失敗：" + e.message); }
  MB.busy = false; if(MB.tab === "in" && mbBody()) mbRender();
}
export async function mbClaimAll(list, btn){
  if(MB.busy) return; MB.busy = true; if(btn) btn.disabled = true; const tot = {}; let n = 0;
  for(const m of list){
    try{ const r = await Cloud.mailClaim(m.id); if(r.ok){ const x = mbApply(r); for(const k in x.got) tot[k] = (tot[k] || 0) + x.got[k]; n++; m.claimed_at = new Date().toISOString(); } }catch(e){ Cloud.noMail(e); break; }
  }
  if(n){ SFX.coin(); vib([30, 40, 60]); toast(`領取了 ${n} 封信${Object.keys(tot).length ? "：" + rwText(tot) : ""}`); refresh(); Cloud.loadMailUnread(); } else toast("沒有可以領取的信");
  MB.busy = false; if(MB.tab === "in" && mbBody()) mbRender();
}

/* ---------- 歷史 ---------- */
export function mbHist(){
  const b = mbBody(), rows = [];
  MB.mail.filter(m => m.claimed_at).forEach(m => rows.push({ t:new Date(m.claimed_at).getTime(), el:() => { const d = mbMailCard(m); return d; } }));
  (MB.hist || []).forEach(g => rows.push({ t:new Date(g.claimed_at || g.created_at).getTime(), el:() => mbGiftRow(g) }));
  rows.sort((a, c) => c.t - a.t);
  if(!rows.length){ b.innerHTML = `<div class="empty" style="padding:30px 0">${Cloud.mailOk ? "還沒有歷史紀錄。<br>從現在開始，收到的信、好友送卡、你送出的卡都會記在這裡。" : "信箱功能還沒啟用（需要管理員執行 supabase/mail.sql）"}</div>`; return; }
  b.innerHTML = `<div id="mb-hl"></div>`; rows.slice(0, 120).forEach(r => $("mb-hl").appendChild(r.el()));
}
export function mbGiftRow(g){
  const c = g.card && EI[g.card.m + "|" + (g.card.v || "base")] ? Object.assign(cardFrom(g.card.m, g.card.v || "base", g.card.s), { u:0, f:0, t:0 }) : null, e = c ? ce(c) : null;
  const fromHall = String(g.from_name || "").startsWith("大廳"), d = document.createElement("div"); d.className = "mb-mail done";
  const hallWho = String(g.from_name || "").replace(/^大廳[：:]?\s*/, ""), who = g.from_me ? "你送出" : fromHall ? (hallWho ? `大廳：<b>${esc(hallWho)}</b> 的商品` : "大廳退回") : `好友 <b>${esc(g.from_name || "好友")}</b> 送來`, k = g.from_me ? MB_KIND.friend : fromHall ? MB_KIND.hall : MB_KIND.friend;
  d.innerHTML = `<div class="mb-ic" style="--kc:${k[1]}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="9" width="18" height="12" rx="1"/><path d="M12 9v12M3 13h18M8 9a2.5 2.5 0 1 1 4-2.5A2.5 2.5 0 1 1 16 9"/></svg></div>
    <div class="mb-main"><div class="mb-top"><b>${who}${e ? `《${esc(entryName(e))}》` : "一張卡"}</b></div><div class="mb-card"></div><div class="mb-meta">${mbDate(g.created_at)}${g.claimed_at && !g.from_me ? " · 已領取" : g.from_me && !g.claimed_at ? " · 對方還沒領取" : ""}</div></div>`;
  if(c) d.querySelector(".mb-card").appendChild(cardEl(c, { tiny:1, ro:1, owner:g.from_me ? "你送出的卡" : `${g.from_name || "好友"} 送的卡` }));
  return d;
}

/* ---------- 兌換紀錄 ---------- */
export function mbCodes(){
  const b = mbBody(), list = MB.codes;
  if(list === null){ b.innerHTML = `<div class="empty" style="padding:30px 0">兌換碼功能還沒啟用（需要管理員執行 supabase/codes.sql）</div>`; return; }
  if(!list.length){ b.innerHTML = `<div class="empty" style="padding:30px 0">還沒有兌換紀錄<br><br><button class="obtn" type="button" id="mb-cd">去兌換</button></div>`; $("mb-cd").addEventListener("click", () => { closeSheet(); showCodes(); }); return; }
  b.innerHTML = `<div class="acts" style="margin:0 0 8px"><button class="obtn" type="button" id="mb-cd">兌換新的碼</button></div><div id="mb-cl"></div>`; $("mb-cd").addEventListener("click", () => { closeSheet(); showCodes(); });
  list.forEach(x => {
    const d = document.createElement("div"); d.className = "mb-mail done";
    const rw = Object.entries(x.rewards || {}).filter(([k, n]) => PACKS[k] && n > 0), total = rw.reduce((a, [, n]) => a + n, 0);
    d.innerHTML = `<div class="mb-ic" style="--kc:#2f9a5e"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12v8a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-8M2 7h20v5H2zM12 21V7M12 7a3 3 0 1 0-3-3c0 1.7 3 3 3 3zM12 7a3 3 0 1 1 3-3c0 1.7-3 3-3 3z"/></svg></div>
      <div class="mb-main"><div class="mb-top"><b>${esc(x.title || x.code)}</b><span class="mb-from" style="--kc:#2f9a5e">${esc(x.code)}</span></div>
        <div class="mb-chips">${rw.map(([k, n]) => `<span><i></i>${esc(PACKS[k].n)} <b>×${fmt(n)}</b></span>`).join("")}</div>
        <div class="mb-meta">${mbDate(x.created_at)} · 共 ${fmt(total)} 個卡包</div></div>`;
    $("mb-cl").appendChild(d);
  });
}

$("s-gift").addEventListener("click", showGift);   // 主頁右下角的「信箱」按鈕
