import { $, b64d, esc, hstr, toast } from "../core/util.js";
import { LEGACY_IDS, S, save } from "../core/state.js";
import { EI, ENTRIES, ce, entryName, rIdx } from "../core/catalog.js";
import { teamCards } from "./battle.js";
import { info } from "../core/stats.js";
import { dAdd } from "./daily.js";
import { SFX } from "../core/audio.js";
import { refresh, refreshLite } from "../main.js";
import { Cloud } from "../core/cloud.js";
import { entryCanvas } from "../core/pixel.js";
import { cardEl, closeSheet, openSheet, sheetHd, vanishCards } from "./components.js";
import { openChat } from "./chat.js";
import { showAccount } from "./account.js";
import { cardFrom } from "../core/gacha.js";
import { legend } from "./opening.js";
import { showDetail } from "./detail.js";
import { fateCard, fateOpts } from "./fate.js";

/* =========================================================
   好友 · 分享 · 禮物
   ・登入雲端帳號：用 UID 加好友會「雙方同時」成為好友，禮物直接寄到對方信箱
   ・沒登入（本機模式）：好友只存在自己的手機，雙方都要加一次；禮物用禮物碼傳送
   加好友：直接輸入 8 位數 UID，或打開對方的邀請連結。
   ========================================================= */
export const SALT = "wanguai-2026-gift";
export const BASE = () => location.href.split("#")[0];
export const s36 = n => (n >>> 0).toString(36);
export const p36 = s => parseInt(s, 36) >>> 0;
export const sig = parts => hstr(parts.join(".") + SALT);

export function avatarEntry(){
  if(S.avatarChoice && EI[S.avatarChoice]) return EI[S.avatarChoice];
  const f = S.cards.filter(c => c.f), pool = f.length ? f : S.cards;
  if(!pool.length) return EI["ter-bunny|base"] || ENTRIES[0];
  return ce(pool.reduce((a, c) => rIdx(ce(c).r) > rIdx(ce(a).r) ? c : a));
}
export function friendAva(f){ return EI[f.a || f.avatar] || EI["dq-slime|base"] || ENTRIES[0]; }
const showcaseHooks = [];
export function onShowcaseSnaps(fn){ showcaseHooks.push(fn); }
export function showcaseSnaps(){
  const tm = (typeof teamCards === "function" ? teamCards() : []);
  let res = tm.length ? tm.map(c => ({ m:c.m, v:c.v || "base", s:c.sd, n:c.no }))
    : [...S.cards].sort((a, b) => (b.f - a.f) || rIdx(ce(b).r) - rIdx(ce(a).r) || info(b).pw - info(a).pw).slice(0, 3).map(c => ({ m:c.m, v:c.v || "base", s:c.sd, n:c.no }));
  showcaseHooks.forEach(fn => { try{ res = fn(res) || res; }catch(e){} });
  return res;
}
export function defaultName(uid){ return "玩家" + String(uid).slice(-4); }

/* ---------- 代碼格式（短） ----------
   UID 邀請： F.<uid>.<等級>.<頭像怪物>.<頭像形態>.<暱稱>
   禮物：     G.<送>.<收>.<怪物>.<形態>.<種子>.<編號>.<簽名>.<暱稱>
   分享卡片： C.<uid>.<怪物>.<形態>.<種子>.<簽名>.<暱稱>
   命運：     R.<名字>（轉世） / P.<名字>（前世） */
export function inviteCode(){ const a = avatarEntry(); return `F.${S.uid}.${S.lv}.${a.m.id}.${a.v.id}.${S.name}`; }
export function inviteLink(){ const a = avatarEntry(); return `${BASE()}#f=${S.uid}.${S.lv}.${a.m.id}.${a.v.id}.${encodeURIComponent(S.name)}`; }
export function giftCode(card, to){
  const gid = s36(Date.now()) + Math.random().toString(36).slice(2, 5), p = [S.uid, to, card.m, card.v || "base", s36(card.sd), gid];
  return "G." + p.join(".") + "." + sig([...p, S.name]) + "." + S.name;
}
export function cardCode(card){ const p = [S.uid, card.m, card.v || "base", s36(card.sd)]; return "C." + p.join(".") + "." + sig([...p, S.name]) + "." + S.name; }

/* 解析：UID、連結、短代碼、舊版長代碼都可以 */
export function parseInput(txt){
  txt = String(txt || "").trim();
  if(/^\d{8}$/.test(txt)) return { type:"f", uid:txt };
  let body = txt;
  const h = txt.match(/#([fgctp])=(.+)$/i);
  if(h){ body = h[1].toUpperCase() + "." + h[2]; if(h[1] === "t") body = h[2]; }
  try{ body = decodeURIComponent(body); }catch(e){}
  const legacy = body.match(/WG-([PGC])\.([A-Za-z0-9_-]+)/) || txt.match(/#([pgc])=([A-Za-z0-9_-]{30,})$/);
  if(legacy){ const o = b64d(legacy[2]); if(!verifyOld(o)) throw 0; return { type:"old" + legacy[1].toLowerCase(), o }; }
  const p = body.split(".");
  switch(p[0]){
    case "F": if(!/^\d{8}$/.test(p[1])) throw 0; return { type:"f", uid:p[1], lv:+p[2] || 0, a:p[3] && p[4] ? p[3] + "|" + p[4] : null, name:p.slice(5).join(".") };
    case "G": { const name = p.slice(8).join("."); if(p.length < 9 || p[7] !== sig([...p.slice(1, 7), name])) throw 0;
      return { type:"g", from:p[1], to:p[2], m:p[3], v:p[4], sd:p36(p[5]), gid:p[6], name }; }
    case "C": { const name = p.slice(6).join("."); if(p.length < 7 || p[5] !== sig([...p.slice(1, 5), name])) throw 0;
      return { type:"c", uid:p[1], m:p[2], v:p[3], sd:p36(p[4]), name }; }
    case "R": case "P": { const name = p.slice(1).join(".").trim(); if(!name) throw 0; return { type:"t", mode:p[0] === "P" ? "past" : "rebirth", name }; }
  }
  throw 0;
}
/* 舊版（v3/v4）長代碼 */
export function verifyOld(o){ const { h, ...rest } = o; return h === hstr(JSON.stringify(rest) + SALT); }
export function unsnap(o){
  if(!o) return null;
  const m = o.i !== undefined ? LEGACY_IDS[o.i] : o.m, v = o.v || "base";
  if(!m || !EI[m + "|" + v]) return null;
  return { m, v, sd:o.s >>> 0, no:String(o.n), u:0, f:0, t:0 };
}

/* ---------- 複製 / 系統分享 ---------- */
export function copyText(t, msg){
  const done = () => toast(msg || "已複製，貼給好友吧");
  if(navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(t).then(done, () => fallbackCopy(t, done)); else fallbackCopy(t, done);
}
export function fallbackCopy(t, cb){ const a = document.createElement("textarea"); a.value = t; a.style.position = "fixed"; a.style.opacity = "0"; document.body.appendChild(a); a.select(); try{ document.execCommand("copy"); cb(); }catch(e){ prompt("請手動複製：", t); } a.remove(); }
export async function shareText(title, text, url){
  dAdd("share", 1); S.shared++; save();
  if(navigator.share){ try{ await navigator.share({ title, text, url }); return; }catch(e){ if(e && e.name === "AbortError") return; } }
  copyText(url ? text + "\n" + url : text);
}
export function shareCard(card){
  const e = ce(card);
  shareText("萬怪之一", `我在《萬怪之一》抽到了 ${e.r}「${entryName(e)}」！戰力 ${info(card).pw}，你也來試試？`, BASE() + "#c=" + encodeURIComponent(cardCode(card).slice(2)));
}
export function shareInvite(){ shareText("萬怪之一", `來《萬怪之一》加我好友！我的 UID：${S.uid}`, inviteLink()); }

/* ---------- 好友 ---------- */
export function addFriend(x, quiet){
  const uid = String(x.uid || "");
  if(!/^\d{8}$/.test(uid)){ toast("UID 是 8 位數字"); return false; }
  if(uid === S.uid){ toast("這是你自己的 UID"); return false; }
  const old = S.friends.find(f => f.uid === uid);
  const f = Object.assign(old || { uid, name:defaultName(uid), lv:0, a:null, w:[], t:Date.now() });
  if(x.name) f.name = String(x.name).slice(0, 16);
  if(x.lv) f.lv = x.lv;
  if(x.a && EI[x.a]) f.a = x.a;
  if(!old){ S.friends.push(f); if(!quiet){ toast(`已加 ${f.name} 為好友`); SFX.coin(); } }
  else if(!quiet) toast(`已更新 ${f.name} 的資料`);
  save(); refreshLite(); return !old;
}
/* 用 UID 加好友：登入時走雲端（雙向），否則加到本機 */
export async function addByUid(uid, name, extra = {}, quiet = false){
  uid = String(uid || "").trim();
  if(!/^\d{8}$/.test(uid)){ toast("UID 是 8 位數字，請再確認"); return null; }
  if(uid === S.uid){ toast("這是你自己的 UID"); return null; }
  if(Cloud.loggedIn){
    try{
      const r = await Cloud.addFriend(uid);
      if(r.ok){ S.friends = S.friends.filter(x => x.uid !== uid); save(); if(!quiet){ toast(`已和 ${r.name || name || defaultName(uid)} 互相成為好友`); SFX.coin(); } refreshLite(); return "cloud"; }
      if(r.error === "self"){ toast("這是你自己的 UID"); return null; }
      addFriend({ uid, name, ...extra }, true); if(!quiet) toast("對方還沒註冊雲端帳號，已先加到本機好友"); return "local";
    }catch(e){ toast(e.message); return null; }
  }
  return addFriend({ uid, name, ...extra }) ? "local" : "exists";
}
/* 在線狀態：對方開著遊戲時每 45 秒回報一次；100 秒內有回報就算在線 */
export function presence(f){
  const s = f.seen_ago;
  if(s === undefined || s === null) return { on:false, text:"" };
  if(s < 100) return { on:true, text:"在線" };
  if(s < 3600) return { on:false, text:`${Math.max(1, Math.round(s / 60))} 分鐘前在線` };
  if(s < 86400) return { on:false, text:`${Math.round(s / 3600)} 小時前在線` };
  return { on:false, text:`${Math.round(s / 86400)} 天前在線` };
}
/* ---------- 好友備註：存在存檔的 S.notes（以 UID 為鍵），會跟著雲端存檔同步，重新整理、換裝置都還在 ---------- */
export function applyNote(f){
  if(!f) return f;
  if(f.realName === undefined) f.realName = f.name || "";
  const n = S.notes && S.notes[f.uid];
  f.name = n || f.realName || defaultName(f.uid);
  return f;
}
export function editNote(f, after){
  S.notes = S.notes || {};
  const cur = S.notes[f.uid] || "";
  const v = prompt(`給 ${f.realName || f.name || defaultName(f.uid)} 設定備註（最多 16 字，留空 = 取消備註）`, cur);
  if(v === null) return;
  const t = v.trim().slice(0, 16);
  if(t) S.notes[f.uid] = t; else delete S.notes[f.uid];
  applyNote(f);
  (Cloud.friends || []).forEach(x => { if(x.uid === f.uid) applyNote(x); });
  S.friends.forEach(x => { if(x.uid === f.uid) applyNote(x); });
  save(); SFX.tap(); toast(t ? `已設定備註：${t}` : "已取消備註");
  if(after) after();
}
/* 依 id / uid / 原暱稱查詢好友備註與雲端展示卡（排行榜、天梯、戰團共用） */
export async function ensureFriendsLoaded(){
  if(Cloud.loggedIn && !Cloud.friends){
    try{ await Cloud.loadFriends(); }catch(e){}
  }
}
export function friendMetaFor(x){
  if(!x || x.npc || x.me || x.isMe || (Cloud.user && x.id && String(x.id) === String(Cloud.user))) return null;
  const list = [...(Cloud.friends || []), ...(S.friends || [])];
  const f = list.find(fr =>
    (x.id && fr.id && String(fr.id) === String(x.id)) ||
    (x.uid && fr.uid && String(fr.uid) === String(x.uid)) ||
    (x.name && ((fr.realName && fr.realName === x.name) || (!fr.realName && fr.name === x.name)))
  );
  if(!f) return null;
  const note = S.notes && f.uid ? S.notes[f.uid] : "";
  return { friend:f, note:note || "", showcase:f.showcase || null };
}
export function displayNameOf(x){
  if(!x) return "";
  if(x.me || x.isMe || (Cloud.user && x.id && String(x.id) === String(Cloud.user))) return S.name || x.name || "";
  const hit = friendMetaFor(x);
  return (hit && hit.note) ? hit.note : (x.name || "");
}
export function friendNoteTag(x){
  const hit = friendMetaFor(x);
  return hit && hit.note ? '<em class="fr-note">備註</em>' : "";
}
export function friendRow(f, cloud){
  applyNote(f);
  const d = document.createElement("div"); d.className = "panel frow"; d.style.alignItems = "flex-start";
  const pr = cloud ? presence(f) : null, un = cloud ? (Cloud.unread[f.id] || 0) : 0;
  const sub = cloud ? `${pr.text ? `<span class="${pr.on ? "pon" : ""}">${pr.text}</span> · ` : ""}Lv ${f.lv} · ${f.species} 種` : `UID ${esc(f.uid)}${f.lv ? " · Lv " + f.lv : ""} · 本機好友`;
  d.innerHTML = `<div class="av">${cloud ? `<i class="pdot ${pr.on ? "on" : ""}"></i>` : ""}</div><div class="grow"><b>${cloud ? "☁ " : ""}${esc(f.name || defaultName(f.uid))}${S.notes && S.notes[f.uid] ? '<em class="fr-note">備註</em>' : ""}</b>${S.notes && S.notes[f.uid] && f.realName ? `<small>暱稱：${esc(f.realName)}</small>` : ""}<small>${sub}</small>${cloud ? `<small style="opacity:.75">UID ${esc(f.uid)}</small>` : ""}<div class="show"></div>
    <div class="acts" style="margin-top:8px">${cloud && Cloud.chatOk ? `<button class="pbtn dark" type="button" data-c style="padding:6px;position:relative">聊天${un ? `<i class="badge on" style="top:-6px;right:-4px">${un > 99 ? "99+" : un}</i>` : ""}</button>` : ""}<button class="obtn" type="button" data-g style="padding:6px">送卡</button><button class="obtn" type="button" data-n style="padding:6px">備註</button><button class="obtn" type="button" data-d style="padding:6px;color:#c0392b">刪除</button></div></div>`;
  d.querySelector(".av").appendChild(entryCanvas(friendAva(f)));
  const show = d.querySelector(".show"), w = (cloud ? f.showcase : f.w) || [];
  w.forEach(x => { const c = unsnap(x); if(c) show.appendChild(cardEl(c, { tiny:1, ro:1, owner:`${f.name} 的展示卡` })); });
  if(!w.length) show.style.display = "none";
  const ch = d.querySelector("[data-c]"); if(ch) ch.addEventListener("click", () => openChat(f));
  d.querySelector("[data-g]").addEventListener("click", () => giftChooseCard(f));
  const n = d.querySelector("[data-n]"); if(n) n.addEventListener("click", () => editNote(f, showFriends));
  d.querySelector("[data-d]").addEventListener("click", async () => {
    if(!confirm(`刪除好友 ${f.name}？${cloud ? "\n對方的列表也會同時移除你，你們之間的留言也看不到了。" : ""}`)) return;
    if(cloud){ try{ await Cloud.removeFriend(f.uid); }catch(e){ toast(e.message); return; } }
    else { S.friends = S.friends.filter(x => x.uid !== f.uid); save(); }
    showFriends(); refreshLite();
  });
  friendRowHooks.forEach(fn => { try{ fn(d, f, cloud); }catch(e){} });
  return d;
}
const friendRowHooks = [];
export function onFriendRow(fn){ friendRowHooks.push(fn); }
/* 排序：有未讀的 → 在線的 → 最近上線的 */
export function sortFriends(list){ return list.slice().sort((a, b) => ((Cloud.unread[b.id] || 0) > 0) - ((Cloud.unread[a.id] || 0) > 0) || presence(b).on - presence(a).on || (a.seen_ago ?? 1e9) - (b.seen_ago ?? 1e9)); }
/* 畫好友列表；開著好友頁時會每 20 秒左右自動更新在線狀態 */
export function fillFriendList(L){
  const renderLocal = () => { S.friends.forEach(f => L.appendChild(friendRow(f, false))); };
  if(!Cloud.loggedIn){ L.innerHTML = ""; if(!S.friends.length) L.innerHTML = `<div class="empty" style="padding:20px 0">還沒有好友</div>`; renderLocal(); return Promise.resolve(); }
  return Promise.all([Cloud.loadFriends(), Cloud.loadUnread()]).then(([list]) => {
    if(!L.isConnected) return; L.innerHTML = "";
    sortFriends(list).forEach(f => L.appendChild(friendRow(f, true)));
    renderLocal();
    if(!list.length && !S.friends.length) L.innerHTML = `<div class="empty" style="padding:20px 0">還沒有好友</div>`;
    refreshLite();
  }).catch(e => { if(L.isConnected){ L.innerHTML = `<p class="muted">雲端好友載入失敗：${esc(e.message)}</p>`; renderLocal(); } });
}
export function showFriends(){
  const cloud = Cloud.loggedIn;
  openSheet(sheetHd("好友") + `<div class="panel" style="padding:14px;margin-bottom:12px">
      <div class="muted">我的 UID</div>
      <div style="display:flex;align-items:center;gap:10px"><div class="uid" style="flex:1">${S.uid}</div><button class="obtn" type="button" id="fr-copy" style="padding:6px 14px">複製</button></div>
      <div class="acts" style="margin-top:10px"><button class="pbtn dark" type="button" id="fr-share">分享邀請連結</button></div></div>
    <form id="fr-form"><input class="io" id="fr-in" inputmode="numeric" maxlength="8" placeholder="輸入好友的 8 位數 UID" autocomplete="off">
    <div class="acts" style="margin-top:0"><button class="pbtn gold" type="submit" id="fr-add">加好友</button></div></form>
    <p class="muted" style="margin-top:10px">${cloud ? "☁ 你已登入雲端帳號：輸入 UID 後，<b>雙方會同時成為好友</b>，可以看到對方是否在線、傳留言（對方不在線也會保存，他上線後就看得到），送的卡也會直接寄到對方的禮物箱。"
      : `目前是本機模式：好友只存在這台手機，<b>雙方都要加一次對方</b>才會互相看到。${Cloud.on ? `<a href="#" id="fr-login" style="color:var(--accent);font-weight:800">登入雲端帳號</a>後就會自動互加。` : ""}`}</p>
    <div class="hd" style="margin-top:14px"><h2 style="font-size:18px">好友列表</h2></div><div id="fr-list">${cloud ? `<div class="muted" style="padding:10px 0">載入中…</div>` : ""}</div>`);
  $("fr-copy").addEventListener("click", () => { dAdd("share", 1); save(); copyText(S.uid, "已複製 UID"); });
  $("fr-share").addEventListener("click", shareInvite);
  const lg = $("fr-login"); if(lg) lg.addEventListener("click", ev => { ev.preventDefault(); showAccount("login"); });
  $("fr-form").addEventListener("submit", async ev => { ev.preventDefault(); const btn = $("fr-add"); btn.disabled = true;
    const r = await addByUid($("fr-in").value); btn.disabled = false; if(r) showFriends(); });
  fillFriendList($("fr-list"));
}
/* 有人加了我 → 提醒把我的 UID 也傳回去 */
export function addedSheet(name){
  openSheet(sheetHd("已加好友 🎉") + `<p style="font-size:15px;margin:6px 0 10px">你已經把 <b>${esc(name)}</b> 加為好友。</p>
    <p class="muted">好友列表存在各自的手機裡。想讓對方也看到你，請把你的 UID 或邀請連結傳給他。</p>
    <div class="panel" style="padding:12px 14px;margin-top:10px;display:flex;align-items:center;gap:10px"><div class="uid" style="flex:1">${S.uid}</div><button class="obtn" type="button" id="ad-copy" style="padding:6px 14px">複製</button></div>
    <div class="acts"><button class="pbtn gold" type="button" id="ad-share">傳我的邀請連結給他</button></div>`);
  $("ad-copy").addEventListener("click", () => copyText(S.uid, "已複製 UID"));
  $("ad-share").addEventListener("click", shareInvite);
}

/* ---------- 禮物 ---------- */
export async function allFriends(){
  let list = [];
  if(Cloud.loggedIn){ try{ list = (Cloud.friends || await Cloud.loadFriends()).slice(); }catch(e){} }
  return list.concat(S.friends.filter(f => !list.some(x => x.uid === f.uid)));
}
export async function giftPick(card){
  const list = await allFriends();
  if(!list.length){ toast("先加好友才能送卡"); showFriends(); return; }
  openSheet(sheetHd("送給誰？") + `<div id="gp"></div>`);
  list.forEach(f => { const b = document.createElement("button"); b.type = "button"; b.className = "panel frow"; b.style.width = "100%"; b.style.textAlign = "left";
    b.innerHTML = `<div class="av"></div><div class="grow"><b>${f.id ? "☁ " : ""}${esc(f.name || defaultName(f.uid))}</b><small>UID ${esc(f.uid)}${f.id ? " · 直接寄到禮物箱" : " · 用禮物碼傳送"}</small></div>`; b.querySelector(".av").appendChild(entryCanvas(friendAva(f)));
    b.addEventListener("click", () => makeGift(card, f)); $("gp").appendChild(b); });
}
export function giftChooseCard(f){
  const pool = [...S.cards].sort((a, b) => b.u - a.u).slice(0, 60);
  openSheet(sheetHd(`送卡給 ${esc(f.name)}`) + `<p class="muted">選一張卡（最近的 60 張）</p><div class="grid g3" id="gc" style="margin-top:10px"></div>`);
  if(!pool.length) $("gc").innerHTML = `<div class="empty">還沒有卡</div>`;
  pool.forEach(c => $("gc").appendChild(cardEl(c, { mini:1, onClick:() => makeGift(c, f) })));
}
export const GIVING = new Set();
export async function makeGift(card, f){
  if(GIVING.has(card.u)) return;
  const live = S.cards.find(c => c.u === card.u);
  if(!live){ toast("這張卡已經不在了"); return; }
  card = live;
  const e = ce(card), nm = entryName(e), fn = f.name || defaultName(f.uid);
  if(card.f && !confirm(`「${nm}」是收藏中的卡，確定要送出嗎？`)) return;
  if(!confirm(`把 ${e.r}「${nm}」送給 ${fn}？送出後這張卡會從你的圖鑑移除。`)) return;
  if(f.id && Cloud.loggedIn){
    GIVING.add(card.u);
    try{ await Cloud.sendGift(f.id, card); }catch(err){ GIVING.delete(card.u); toast("送出失敗：" + err.message); return; }
    GIVING.delete(card.u);
    if(!S.cards.some(c => c.u === card.u)) return;      // 等待期間已經被別的操作移走了
    const rar = ce(card).r; S.cards = S.cards.filter(c => c.u !== card.u); S.sent++; save(); $("detail").classList.remove("on"); closeSheet(); refresh();
    SFX.coin(); toast(`已寄給 ${fn}，對方打開遊戲就會收到 🎁`);
    const ids = new Set([card.u]); ids.rars = new Map([[card.u, rar]]); setTimeout(() => vanishCards(ids), 160); return;
  }
  const code = giftCode(card, f.uid), url = BASE() + "#g=" + encodeURIComponent(code.slice(2));
  const rar0 = ce(card).r; S.cards = S.cards.filter(c => c.u !== card.u); S.sent++; save(); $("detail").classList.remove("on"); refresh();
  { const ids = new Set([card.u]); ids.rars = new Map([[card.u, rar0]]); setTimeout(() => vanishCards(ids), 160); }
  openSheet(sheetHd("禮物已打包 🎁") + `<p class="muted">把禮物碼或連結傳給 <b>${esc(f.name)}</b>。只有 UID ${esc(f.uid)} 能領取，而且只能領一次。</p><textarea class="io" readonly id="gcode" style="height:64px">${esc(code)}</textarea>
    <div class="acts"><button class="obtn" type="button" id="g-copy">複製禮物碼</button><button class="pbtn gold" type="button" id="g-share">分享連結</button></div>`);
  SFX.coin();
  $("g-copy").addEventListener("click", () => copyText(code));
  $("g-share").addEventListener("click", () => shareText("萬怪之一", `${S.name} 送你一張 ${e.r}「${nm}」！`, url));
}
export function redeemGift(g){
  if(String(g.to) !== S.uid) return toast("這份禮物不是送給你的");
  if(S.redeemed.includes(g.gid)) return toast("這份禮物已經領過了");
  if(!EI[g.m + "|" + g.v]) return toast("禮物碼無效");
  const c = Object.assign(cardFrom(g.m, g.v, g.sd), { u:++S.cid, f:0, t:Date.now(), from:String(g.name || "好友").slice(0, 16) });
  S.cards.push(c); S.redeemed.push(g.gid);
  if(Cloud.loggedIn) addByUid(g.from, c.from, {}, true).catch(() => {}); else addFriend({ uid:g.from, name:c.from }, true);
  save(); refresh();
  const e = ce(c); SFX.reveal(e.r); toast(`收到 ${c.from} 的 ${e.r}「${entryName(e)}」！`);
  if(rIdx(e.r) >= 3) legend(c);
}
export function redeemOld(o){
  if(String(o.to) !== S.uid) return toast("這份禮物不是送給你的");
  if(S.redeemed.includes(o.g)) return toast("這份禮物已經領過了");
  const c = unsnap(o.c); if(!c) return toast("禮物碼無效");
  redeemGift({ to:o.to, gid:o.g, m:c.m, v:c.v, sd:c.sd, from:o.f, name:o.fn });
}
/* 信箱（原本的禮物箱）已移到 src/ui/mailbox.js：開發團隊的信、好友送卡、歷史、兌換紀錄 */

/* ---------- 打開連結 / 貼上代碼後的處理 ---------- */
export function handleParsed(p){
  switch(p.type){
    case "f": {
      if(Cloud.loggedIn){ addByUid(p.uid, p.name, { lv:p.lv, a:p.a }); break; }
      const isNew = addFriend(p, true); toast(isNew ? `已加 ${p.name || defaultName(p.uid)} 為好友` : "已更新好友資料"); if(isNew){ SFX.coin(); addedSheet(p.name || defaultName(p.uid)); } break; }
    case "g": redeemGift(p); break;
    case "c": {
      if(!EI[p.m + "|" + p.v]) return toast("連結無效");
      const c = Object.assign(cardFrom(p.m, p.v, p.sd), { u:0, f:0, t:0 }), mine = p.uid === S.uid;
      if(!mine){ if(Cloud.loggedIn) addByUid(p.uid, p.name, {}, true).catch(() => {}); else addFriend({ uid:p.uid, name:p.name }, true); }
      showDetail(c, { ro:1, owner: mine ? "這是你分享的卡" : `${p.name}（UID ${p.uid}）分享的卡` }); break;
    }
    case "t": showDetail(fateCard(p.mode, p.name), fateOpts(fateCard(p.mode, p.name))); break;
    case "oldp": addByUid(p.o.u, p.o.n); break;
    case "oldg": redeemOld(p.o); break;
    case "oldc": { const c = unsnap(p.o.c); if(c) showDetail(c, { ro:1, owner:`${p.o.n}（UID ${p.o.u}）分享的卡` }); break; }
  }
}
export function handleHash(){
  if(!location.hash || location.hash.length < 4) return;
  const h = location.hash; history.replaceState(null, "", BASE());
  try{ handleParsed(parseInput(h)); }catch(e){ toast("連結無效"); }
}

$("sd-friend").addEventListener("click", showFriends);
window.addEventListener("hashchange", handleHash);
