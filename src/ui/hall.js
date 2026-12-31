import { info } from "../core/stats.js";
import { I18N } from "../core/i18n.js";
import { EI, MI, ORDER, VI, ce, entryName, rIdx } from "../core/catalog.js";
import { btStyle } from "../core/battle-engine.js";
import { STATS, TRAITS } from "../data/flavor.js";
import { $, esc, fmt, toast } from "../core/util.js";
import { S, save } from "../core/state.js";
import { Cloud } from "../core/cloud.js";
import { refresh, refreshLite } from "../main.js";
import { showAccount } from "./account.js";
import { cardFrom } from "../core/gacha.js";
import { cardEl, closeSheet, openSheet, sheetHd } from "./components.js";
import { GAMES, VARIANTS } from "../data/registry.js";
import { showDetail } from "./detail.js";
import { SFX } from "../core/audio.js";

/* =========================================================
   召喚師大廳：玩家之間買賣卡片，用「流星碎片」交易
   ・流星碎片的餘額存在伺服器，玩家無法自己修改
   ・上架：先把卡從自己的存檔移除，再登記到大廳；3 天沒賣掉會退回禮物箱，也可以隨時下架
   ・購買：由資料庫一次完成（扣款、賣家入帳扣 5%、卡片寄到買家禮物箱），買家到「禮物」領取
   ・需要登入雲端帳號，而且要先執行 supabase/hall.sql
   ========================================================= */
export const HALL_FEE = .05, HALL_MAX = 10, HALL_DAYS = 3;
export let HALL = { tab:"browse", items:[], mine:[], f:{ r:"全部", g:"全部", s:"全部", v:"全部", life:"全部", q:"" }, sort:"new", busy:false };

/* ---------- 標籤：由卡片自己的資料算出來，存進商品裡方便篩選 ---------- */
export const STYLE_N = { atk:"力系", spd:"敏系", mag:"智系" };
export const LIFE_BANDS = [["短命（1 年內）", 12], ["普通（1~10 年）", 120], ["長壽（10~100 年）", 1200], ["千年（100 年以上）", Infinity]];
export function lifeBand(life){ return LIFE_BANDS.find(b => life < b[1])[0]; }
export function cardTags(card){
  const I = info(card), e = ce(card), st = I.st, top = st.indexOf(Math.max(...st));
  return { r:e.r, g:e.m.g, s:btStyle(st), v:e.v.id, top:STATS[top], pw:I.pw, life:lifeBand(I.life), kind:e.m.k || "", tl:I.traits.slice(0, 3).map(t => TRAITS[t.t][0]) };
}
export const fmtStars = n => fmt(n) + " ✦";
export const hallLeft = iso => { const ms = new Date(iso) - Date.now(); if(ms <= 0) return "已過期"; const h = Math.floor(ms / 36e5); return h >= 24 ? `${Math.floor(h / 24)} 天 ${h % 24} 小時` : h >= 1 ? `${h} 小時` : `${Math.max(1, Math.floor(ms / 6e4))} 分鐘`; };

/* ---------- 上架的安全處理 ---------- */
export function restoreCard(c){ S.cards.push(Object.assign({}, c, { u:++S.cid, f:0, t:Date.now() })); }
/* 問伺服器：這個上架編號到底有沒有成功。有 → 卡確實在大廳；沒有 → 把卡還給玩家；問不到 → 先不動，之後再問 */
export async function settleSale(req){
  const p = (S.pendSell || []).find(x => x.req === req); if(!p) return true;
  try{
    const id = await Cloud.listingByReq(req);
    S.pendSell = S.pendSell.filter(x => x.req !== req);
    if(id){ save(); return true; }
    restoreCard(p.card); save(); return false;
  }catch(e){ return null; }
}
export async function settlePending(){
  if(!Cloud.loggedIn || !Cloud.hallOk || !(S.pendSell || []).length) return;
  let back = 0; for(const p of S.pendSell.slice()){ if(Date.now() - p.t < 20000) continue; const r = await settleSale(p.req); if(r === false) back++; }
  if(back){ toast(`有 ${back} 張卡上架沒成功，已還給你`); refresh(); }
}

/* ---------- 進入大廳 ---------- */
export async function openHall(tab){
  if(!Cloud.on){ toast("雲端功能還沒設定"); return; }
  if(!Cloud.loggedIn){ toast("登入雲端帳號後才能進入召喚師大廳"); showAccount("login"); return; }
  $("hall").classList.add("on"); document.body.classList.add("noscroll"); HALL.tab = tab || "browse";
  hallTabs(); $("hall-body").innerHTML = `<p class="muted" style="text-align:center;padding:40px 0">載入中…</p>`;
  Cloud.expireListings(); settlePending(); await hallStars(); await hallLoad();
}
export function closeHall(){ $("hall").classList.remove("on"); document.body.classList.remove("noscroll"); refresh(); }
export async function hallStars(){ const n = await Cloud.myStars(); $("hall-stars").textContent = fmtStars(n); return n; }
export function hallTabs(){ document.querySelectorAll("#hall-tabs button").forEach(b => b.classList.toggle("on", b.dataset.t === HALL.tab)); }
export async function hallLoad(){
  if(!Cloud.hallOk){ $("hall-body").innerHTML = `<div class="empty" style="padding:40px 14px">大廳還沒啟用。<br>請管理員到 Supabase 執行 <b>supabase/hall.sql</b>。</div>`; return; }
  try{
    if(HALL.tab === "browse"){ HALL.items = await Cloud.browseListings(); hallBrowse(); }
    else if(HALL.tab === "mine"){ HALL.mine = await Cloud.myListings(); hallMine(); }
    else hallSell();
  }catch(e){ Cloud.noHall(e); $("hall-body").innerHTML = `<div class="empty" style="padding:40px 14px">${esc(Cloud.hallOk ? e.message : "大廳還沒啟用，請管理員執行 supabase/hall.sql")}</div>`; }
}

/* ---------- 商品卡 ---------- */
export const hallHooks = { onListingCard:[], onBrowse:[], detailOverride:null };
export function listingCard(it){
  const c = Object.assign(cardFrom(it.card.m, it.card.v || "base", it.card.s), { u:0, f:0, t:0 });
  if(!EI[c.m + "|" + c.v]) return null;
  const w = document.createElement("div"); w.className = "ls";
  w.appendChild(cardEl(c, { mini:1, onClick:() => hallDetail(it, c) }));
  w.insertAdjacentHTML("beforeend", `<div class="ls-p">${fmtStars(it.price)}</div><div class="ls-s">${esc(it.seller_name || "召喚師")} · 剩 ${hallLeft(it.expires_at)}</div>`);
  hallHooks.onListingCard.forEach(fn => { try{ fn(w, it); }catch(e){} });
  return w;
}

/* ---------- 瀏覽（分門別類） ---------- */
export const HALL_SORTS = { new:["最新上架", (a, b) => b.id - a.id], soon:["即將下架", (a, b) => new Date(a.expires_at) - new Date(b.expires_at)], low:["價格低到高", (a, b) => a.price - b.price], high:["價格高到低", (a, b) => b.price - a.price],
  pw:["戰力高到低", (a, b) => (b.tags.pw || 0) - (a.tags.pw || 0)], rar:["稀有度", (a, b) => rIdx(b.tags.r || "N") - rIdx(a.tags.r || "N") || b.id - a.id] };
export function hallFilterOpts(){
  const games = ["全部", ...Object.keys(GAMES)];
  return [
    ["r", "稀有度", ["全部", ...ORDER].reverse().sort((a, b) => a === "全部" ? -1 : b === "全部" ? 1 : rIdx(b) - rIdx(a))],
    ["g", "世界", games],
    ["s", "屬性系", ["全部", "力系", "敏系", "智系"]],
    ["v", "形態", ["全部", ...VARIANTS.map(v => v.label)]],
    ["life", "壽命", ["全部", ...LIFE_BANDS.map(b => b[0])]]
  ];
}
export function hallPass(it){
  const f = HALL.f, t = it.tags || {};
  if(f.r !== "全部" && t.r !== f.r) return false;
  if(f.g !== "全部" && t.g !== f.g) return false;
  if(f.s !== "全部" && STYLE_N[t.s] !== f.s) return false;
  if(f.v !== "全部" && (VI[t.v] || {}).label !== f.v) return false;
  if(f.life !== "全部" && t.life !== f.life) return false;
  if(f.q){ const m = MI[it.card.m], e = EI[it.card.m + "|" + (it.card.v || "base")]; const hay = I18N.norm(((e ? entryName(e) : "") + (m ? m.g : "") + (t.tl || []).join("") + (t.top || "")).toLowerCase()); if(!hay.includes(I18N.norm(f.q.toLowerCase()))) return false; }
  return true;
}
export function hallBrowse(){
  const b = $("hall-body"), opts = hallFilterOpts();
  b.innerHTML = `<div class="hl-tools"><input class="io" id="hl-q" placeholder="搜尋名稱、世界、天賦" value="${esc(HALL.f.q)}" autocomplete="off" style="margin:0;flex:1"><select class="sort" id="hl-sort" style="margin:0">${Object.entries(HALL_SORTS).map(([k, v]) => `<option value="${k}"${HALL.sort === k ? " selected" : ""}>${v[0]}</option>`).join("")}</select></div>
    <div id="hl-f"></div><div class="muted" id="hl-n" style="margin:6px 2px"></div><div class="grid g3" id="hl-g"></div>`;
  const fx = $("hl-f");
  opts.forEach(([k, lab, list]) => {
    const row = document.createElement("div"); row.className = "hl-row"; row.innerHTML = `<small>${lab}</small><div class="gfil">${list.map(x => `<button type="button" data-v="${esc(x)}" class="${HALL.f[k] === x ? "on" : ""}">${esc(x)}</button>`).join("")}</div>`;
    row.querySelectorAll("button").forEach(btn => btn.addEventListener("click", () => { HALL.f[k] = btn.dataset.v; hallBrowse(); }));
    fx.appendChild(row);
  });
  $("hl-q").addEventListener("input", ev => { HALL.f.q = ev.target.value.trim(); clearTimeout(HALL.qt); HALL.qt = setTimeout(hallGrid, 200); });
  $("hl-sort").addEventListener("change", ev => { HALL.sort = ev.target.value; hallGrid(); });
  hallGrid();
  hallHooks.onBrowse.forEach(fn => { try{ fn(); }catch(e){} });
}
export function hallGrid(){
  const g = $("hl-g"); if(!g) return; g.innerHTML = "";
  const list = HALL.items.filter(hallPass).sort(HALL_SORTS[HALL.sort][1]);
  $("hl-n").textContent = `共 ${list.length} 件商品` + (HALL.items.length !== list.length ? `（全部 ${HALL.items.length} 件）` : "");
  if(!list.length){ g.innerHTML = `<div class="empty">${HALL.items.length ? "沒有符合條件的商品" : "大廳還沒有商品，去上架第一張吧"}</div>`; return; }
  list.slice(0, 90).forEach(it => { const el = listingCard(it); if(el) g.appendChild(el); });
  if(list.length > 90) g.insertAdjacentHTML("beforeend", `<div class="empty" style="padding:12px 0">只顯示前 90 件，請用篩選縮小範圍</div>`);
}

/* ---------- 商品詳情與購買 ---------- */
export function hallDetail(it, c){
  if(hallHooks.detailOverride && it && it.npc) return hallHooks.detailOverride(it, c);
  const e = ce(c), mine = it.seller_id === Cloud.user;
  const sh = openSheet(sheetHd(esc(entryName(e))) + `<div id="hd-card" style="max-width:220px;margin:6px auto 10px"></div>
    <div class="panel" style="padding:12px 14px"><div class="goal">價格<span style="font-size:18px;color:var(--gold)">${fmtStars(it.price)}</span></div>
      <div class="goal">賣家<span style="color:var(--ink)">${esc(it.seller_name || "召喚師")}</span></div>
      <div class="goal">剩餘時間<span style="color:var(--ink)">${hallLeft(it.expires_at)}</span></div>
      <div class="goal">戰力<span style="color:var(--ink)">${info(c).pw}</span></div></div>
    <p class="muted" style="margin-top:8px">購買後卡片會寄到你的<b>禮物箱</b>，到「禮物」領取。</p>
    <div class="acts"><button class="obtn" type="button" id="hd-view">看完整資料</button>${mine ? `<button class="obtn" type="button" disabled>這是你的商品</button>` : `<button class="pbtn gold" type="button" id="hd-buy">用 ${fmtStars(it.price)} 購買</button>`}</div>`);
  $("hd-card").appendChild(cardEl(c, { click:false }));
  $("hd-view").addEventListener("click", () => { closeSheet(); showDetail(c, { ro:1, owner:`大廳商品 · ${it.seller_name || "召喚師"}` }); });
  const bb = $("hd-buy"); if(bb) bb.addEventListener("click", async () => {
    if(HALL.busy) return; if(!confirm(`用 ${fmtStars(it.price)} 購買「${entryName(e)}」？`)) return;
    HALL.busy = true; bb.disabled = true;
    try{
      const r = await Cloud.buyListing(it.id);
      if(r.ok){ SFX.coin(); toast(`購買成功！到「禮物」領取 🎁`); closeSheet(); await hallStars(); await Cloud.loadInbox().catch(() => {}); await hallLoad(); refreshLite(); }
      else toast({ gone:"這件商品已經被買走或下架了", poor:`流星碎片不夠（需要 ${fmt(r.need || it.price)}，你有 ${fmt(r.have || 0)}）`, own:"不能買自己的商品", not_logged_in:"登入已過期，請重新登入" }[r.error] || "購買失敗，請再試一次");
      if(r.error === "gone"){ closeSheet(); await hallLoad(); }
    }catch(err){ Cloud.noHall(err); toast(err.message); }
    HALL.busy = false; if($("hd-buy")) $("hd-buy").disabled = false;
  });
}

/* ---------- 上架 ---------- */
export function hallSell(){
  const b = $("hall-body"), pool = S.cards.filter(c => !c.f);
  b.innerHTML = `<p class="muted">選一張卡上架。賣出後收到的流星碎片扣 <b>${Math.round(HALL_FEE * 100)}%</b> 手續費；${HALL_DAYS} 天沒賣掉會退回你的禮物箱，也可以隨時下架。每人最多同時上架 ${HALL_MAX} 張。已收藏的卡要先取消收藏才能上架。</p>
    <div class="seg" id="sl-sort" style="margin:10px 0"><button type="button" data-v="pow" class="on">戰力</button><button type="button" data-v="rar">稀有度</button><button type="button" data-v="new">最新</button></div>
    <div class="grid g3" id="sl-g"></div>`;
  let sort = "pow", lim = 60;
  const draw = () => {
    const g = $("sl-g"); g.innerHTML = "";
    const list = [...pool].sort(sort === "rar" ? (a, c) => rIdx(ce(c).r) - rIdx(ce(a).r) || info(c).pw - info(a).pw : sort === "new" ? (a, c) => c.u - a.u : (a, c) => info(c).pw - info(a).pw);
    if(!list.length){ g.innerHTML = `<div class="empty">${S.cards.length ? "你的卡都已經收藏了，先取消收藏才能上架" : "你還沒有卡片"}</div>`; return; }
    list.slice(0, lim).forEach(c => g.appendChild(cardEl(c, { mini:1, onClick:() => sellSheet(c) })));
    if(list.length > lim){ const m = document.createElement("button"); m.type = "button"; m.className = "obtn more"; m.textContent = "載入更多"; m.style.gridColumn = "1/-1"; m.addEventListener("click", () => { lim += 60; draw(); }); g.appendChild(m); }
  };
  $("sl-sort").querySelectorAll("button").forEach(x => x.addEventListener("click", () => { sort = x.dataset.v; $("sl-sort").querySelectorAll("button").forEach(y => y.classList.toggle("on", y === x)); draw(); }));
  draw();
}
export const priceHint = r => ({ N:"1 ~ 20", R:"10 ~ 100", SR:"50 ~ 500", SSR:"300 ~ 3,000", E:"1,000 ~ 10,000", L:"5,000 ~ 50,000", UR:"20,000 ~ 200,000", M:"100,000 以上" }[r] || "");
export function sellSheet(card){
  const e = ce(card), I = info(card);
  openSheet(sheetHd("上架") + `<div id="sl-card" style="max-width:200px;margin:6px auto 10px"></div>
    <p class="muted" style="text-align:center">${esc(entryName(e))} · 戰力 ${I.pw}</p>
    <input class="io" id="sl-price" inputmode="numeric" placeholder="輸入價格（流星碎片）" maxlength="6" autocomplete="off">
    <p class="muted" id="sl-get" style="min-height:20px">${e.r} 級卡的參考價格：${priceHint(e.r)}</p>
    <div class="acts" style="margin-top:6px"><button class="pbtn gold" type="submit" id="sl-go">確認上架</button></div>`);
  $("sl-card").appendChild(cardEl(card, { click:false }));
  const inp = $("sl-price"), upd = () => { const p = parseInt(inp.value, 10); $("sl-get").textContent = p >= 1 ? `賣出後你會收到 ${fmt(p - Math.floor(p * HALL_FEE))} ✦（手續費 ${fmt(Math.floor(p * HALL_FEE))}）` : `${e.r} 級卡的參考價格：${priceHint(e.r)}`; };
  inp.addEventListener("input", () => { inp.value = inp.value.replace(/\D/g, "").slice(0, 6); upd(); });
  $("sl-go").addEventListener("click", async () => {
    const price = parseInt(inp.value, 10); if(!(price >= 1 && price <= 999999)){ toast("價格要在 1 到 999,999 之間"); return; }
    if(HALL.busy) return;
    const live = S.cards.find(c => c.u === card.u); if(!live){ toast("這張卡已經不在了"); closeSheet(); return; }
    if(live.f){ toast("已收藏的卡不能上架"); return; }
    if(!confirm(`把「${entryName(e)}」以 ${fmtStars(price)} 上架？\n上架期間這張卡會從你的圖鑑移除。`)) return;
    HALL.busy = true; $("sl-go").disabled = true;
    const snapCard = { m:live.m, v:live.v || "base", s:live.sd, fu:S.uid }, tags = cardTags(live);
    const req = "r" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    /* 先把這張卡記在「待確認」清單裡再移出存檔：就算中途斷線或關掉網頁，下次開遊戲會去問伺服器，才決定要不要把卡還回來 */
    S.pendSell = (S.pendSell || []).concat([{ req, card:{ m:live.m, v:live.v || "base", sd:live.sd, no:live.no, from:live.from }, t:Date.now() }]);
    S.cards = S.cards.filter(c => c.u !== live.u); save();
    try{
      const r = await Cloud.listCard(snapCard, price, tags, req, live.cid);
      if(r.ok){ S.pendSell = S.pendSell.filter(x => x.req !== req); save(); SFX.coin(); toast("已上架"); closeSheet(); refresh(); HALL.tab = "mine"; hallTabs(); await hallLoad(); }
      else {   // 伺服器明確拒絕：卡一定沒上架，安全地還回來
        S.pendSell = S.pendSell.filter(x => x.req !== req); restoreCard({ m:live.m, v:live.v || "base", sd:live.sd, no:live.no, from:live.from }); save();
        toast({ too_many:`最多同時上架 ${HALL_MAX} 張`, bad_price:"價格不正確", bad_card:"卡片資料有誤", not_logged_in:"登入已過期，請重新登入" }[r.error] || "上架失敗，卡片已還給你");
        refresh();
      }
    }catch(err){   // 網路錯誤：不知道伺服器有沒有收到，所以不能直接還卡，要先問伺服器
      Cloud.noHall(err); toast("網路不穩，正在確認上架結果…"); const ok = await settleSale(req);
      toast(ok === true ? "已上架" : ok === false ? "沒有上架成功，卡片已還給你" : "還不確定上架結果，卡片先保管著，稍後會自動確認"); refresh();
      if(ok === true){ closeSheet(); HALL.tab = "mine"; hallTabs(); await hallLoad(); }
    }
    HALL.busy = false; if($("sl-go")) $("sl-go").disabled = false;
  });
}

/* ---------- 我的商品 ---------- */
export function hallMine(){
  const b = $("hall-body"), open = HALL.mine.filter(x => x.status === "open"), done = HALL.mine.filter(x => x.status !== "open");
  const lab = { sold:"已售出", cancelled:"已下架", expired:"已過期退回" };
  b.innerHTML = `<div class="goal" style="margin:2px 2px 8px">上架中<span>${open.length} / ${HALL_MAX}</span></div><div id="mn-open"></div>
    <div class="goal" style="margin:16px 2px 8px">最近紀錄</div><div id="mn-done"></div>`;
  if(!open.length) $("mn-open").innerHTML = `<div class="empty" style="padding:16px 0">沒有上架中的商品</div>`;
  open.forEach(it => {
    const c = Object.assign(cardFrom(it.card.m, it.card.v || "base", it.card.s), { u:0, f:0, t:0 }); if(!EI[c.m + "|" + c.v]) return;
    const row = document.createElement("div"); row.className = "panel frow"; row.style.alignItems = "center";
    row.innerHTML = `<div style="width:84px;flex:none"></div><div class="grow"><b>${esc(entryName(ce(c)))}</b><small>${fmtStars(it.price)} · 剩 ${hallLeft(it.expires_at)}</small><div class="acts" style="margin-top:6px"><button class="obtn" type="button" style="padding:6px;color:#c0392b">下架</button></div></div>`;
    row.firstChild.appendChild(cardEl(c, { tiny:1, click:false }));
    row.querySelector("button").addEventListener("click", async ev => {
      const btn = ev.currentTarget; if(!confirm("下架這件商品？卡片會退回你的禮物箱。")) return; btn.disabled = true;
      try{ const r = await Cloud.cancelListing(it.id); if(r.ok){ toast("已下架，卡片退回禮物箱"); await Cloud.loadInbox().catch(() => {}); refreshLite(); await hallLoad(); } else { toast("這件商品已經不在了"); await hallLoad(); } }catch(e){ toast(e.message); btn.disabled = false; }
    });
    $("mn-open").appendChild(row);
  });
  if(!done.length) $("mn-done").innerHTML = `<div class="empty" style="padding:16px 0">還沒有紀錄</div>`;
  done.slice(0, 20).forEach(it => { const e = EI[it.card.m + "|" + (it.card.v || "base")]; if(!e) return;
    $("mn-done").insertAdjacentHTML("beforeend", `<div class="setrow"><div><b>${esc(entryName(e))}</b><small>${fmtStars(it.price)}${it.status === "sold" ? " · 實收 " + fmt(it.price - Math.floor(it.price * HALL_FEE)) + " ✦" : ""}</small></div><span class="rbadge ${it.status === "sold" ? "SSR" : "N"}">${lab[it.status] || it.status}</span></div>`); });
}

/* ---------- 測試用：領流星碎片（只有 mg_admins 名單裡的人有用） ---------- */
export async function hallGrant(){
  const v = prompt("測試用：給自己加多少流星碎片？（需要是管理員）", "1000"); if(!v) return;
  try{ const r = await Cloud.grantStars(parseInt(v, 10)); if(r.ok){ toast("已增加，現在有 " + fmt(r.stars) + " ✦"); await hallStars(); } else toast(r.error === "not_admin" ? "你不是管理員，無法使用這個功能" : "失敗：" + (r.error || "")); }
  catch(e){ Cloud.noHall(e); toast(e.message); }
}

/* ---------- 事件 ---------- */
$("hall-back").addEventListener("click", closeHall);
$("hall-tabs").querySelectorAll("button").forEach(b => b.addEventListener("click", async () => { HALL.tab = b.dataset.t; hallTabs(); $("hall-body").innerHTML = ""; SFX.tap(); await hallLoad(); }));
$("hall-stars").addEventListener("click", hallGrant);
$("sd-hall").addEventListener("click", () => openHall("browse"));
