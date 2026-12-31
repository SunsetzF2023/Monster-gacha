import { S, save } from "../core/state.js";
import { Cloud } from "../core/cloud.js";
import { $, esc, toast } from "../core/util.js";
import { openSheet, sheetHd } from "./components.js";
import { showAccount } from "./account.js";
import { SFX } from "../core/audio.js";

/* =========================================================
   玩家意見反饋與開發者回覆系統
   ========================================================= */
export const FB_CATS = [
  ["bug", "🐛 Bug 回報"],
  ["suggest", "💡 功能建議"],
  ["balance", "⚖️ 數值平衡"],
  ["other", "💬 吐槽 / 其他"]
];
const FB_CAT_LABEL = Object.fromEntries(FB_CATS);
const FB_ST_LABEL = { open:["待處理", "#e0a630"], replied:["已回覆", "#4a87e6"], resolved:["已解決", "#2f9a5e"] };
const QUICK_REPLIES = [
  "已收到，感謝回報！我們會盡快排查處理。",
  "已在最新版本修復，請重新整理試試看！",
  "好建議！已記下來，會在後續更新評估加入。"
];

function fmtTime(iso){
  if(!iso) return "";
  const d = new Date(iso);
  if(Number.isNaN(d.getTime())) return "";
  return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

export async function showFeedback(){
  let cat = "bug";
  openSheet(sheetHd("意見反饋") + `
    <p class="muted">遇到 Bug、卡頓、排版錯位，或有任何建議與想法，都可以直接寫在這裡，開發者會在這裡回覆你。</p>
    ${!Cloud.loggedIn && Cloud.on ? `<div class="panel" style="padding:10px 12px;margin:8px 0;display:flex;align-items:center;gap:10px"><span class="muted" style="flex:1">登入雲端帳號後才能把反饋傳給開發者並收到回覆。</span><button class="pbtn gold" type="button" id="fb-login">去登入</button></div>` : ""}
    <div class="seg" id="fb-cats" style="margin:10px 0;flex-wrap:wrap">
      ${FB_CATS.map(([k, n], i) => `<button type="button" data-c="${k}" class="${i === 0 ? "on" : ""}">${n}</button>`).join("")}
    </div>
    <textarea class="io" id="fb-txt" rows="4" maxlength="1000" placeholder="請描述問題或建議（至少 2 個字；會自動附帶裝置尺寸與等級方便排查）"></textarea>
    <div class="acts"><button class="pbtn gold" type="button" id="fb-send">送出反饋</button></div>
    <div class="hd" style="margin-top:16px"><h2 style="font-size:17px">我的反饋紀錄</h2></div>
    <div id="fb-mine"><p class="muted" style="padding:10px 0">載入中…</p></div>`);

  if($("fb-login")) $("fb-login").addEventListener("click", () => showAccount("login"));
  $("fb-cats").querySelectorAll("button").forEach(b => b.addEventListener("click", () => {
    cat = b.dataset.c;
    $("fb-cats").querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b));
  }));

  const loadMine = async () => {
    const box = $("fb-mine"); if(!box) return;
    if(!Cloud.loggedIn){ box.innerHTML = `<p class="muted" style="padding:8px 0">登入雲端帳號後即可查看歷史反饋與開發者回覆。</p>`; return; }
    try{
      const rows = (await Cloud.rpc("mg_feedback_mine")) || [];
      if(!$("fb-mine")) return;
      if(!rows.length){ box.innerHTML = `<p class="muted" style="padding:8px 0">還沒有送出過反饋。</p>`; return; }
      box.innerHTML = rows.map(r => {
        const st = FB_ST_LABEL[r.status] || FB_ST_LABEL.open;
        return `<div class="panel" style="padding:10px 12px;margin-bottom:8px">
          <div style="display:flex;align-items:center;gap:6px;margin-bottom:4px">
            <span class="rbadge SSR" style="background:${st[1]};color:#fff">${st[0]}</span>
            <b style="font-size:13px">${esc(FB_CAT_LABEL[r.category] || r.category)}</b>
            <small class="muted" style="margin-left:auto">${fmtTime(r.created_at)}</small>
          </div>
          <p style="font-size:13.5px;line-height:1.5;white-space:pre-wrap">${esc(r.content)}</p>
          ${r.reply ? `<div style="margin-top:8px;padding:8px 10px;border-radius:10px;background:rgba(74,135,230,.12);border-left:3px solid #4a87e6">
            <small style="font-weight:900;color:#4a87e6">開發者回覆 · ${fmtTime(r.replied_at)}</small>
            <p style="font-size:13px;line-height:1.5;margin-top:2px;white-space:pre-wrap">${esc(r.reply)}</p>
          </div>` : ""}
        </div>`;
      }).join("");
    }catch(e){
      box.innerHTML = `<p class="muted" style="padding:8px 0">暫時無法載入反饋紀錄（${esc(e.message)}）</p>`;
    }
  };

  $("fb-send").addEventListener("click", async () => {
    const txt = $("fb-txt").value.trim();
    if(txt.length < 2){ toast("請至少輸入 2 個字"); return; }
    if(!Cloud.loggedIn){ toast("請先登入雲端帳號再送出"); showAccount("login"); return; }
    const btn = $("fb-send"); btn.disabled = true;
    try{
      const meta = {
        screen: `${window.innerWidth}x${window.innerHeight}`,
        lv: S.lv,
        cards: (S.cards || []).length,
        ua: navigator.userAgent.slice(0, 120)
      };
      const r = await Cloud.rpc("mg_feedback_submit", { p_uid:String(S.uid || ""), p_name:String(S.name || ""), p_category:cat, p_content:txt, p_meta:meta });
      if(r && r.ok){
        $("fb-txt").value = "";
        SFX.coin();
        toast("反饋已送出，感謝你的回報！");
        loadMine();
      } else {
        toast({ rate_limit:"送出太頻繁了，請 1 小時後再試", bad_length:"內容長度需在 2~1000 字之間", not_logged_in:"請先登入雲端帳號" }[r && r.error] || "送出失敗，請稍後再試");
      }
    }catch(e){
      toast("送出失敗：" + e.message);
    } finally {
      btn.disabled = false;
    }
  });

  loadMine();
}

export async function showFeedbackAdmin(){
  if(!Cloud.isAdmin){ toast("僅限開發者使用"); return; }
  let filter = "open";
  openSheet(sheetHd("玩家反饋管理（開發者）") + `
    <div class="seg" id="fba-seg" style="margin-bottom:10px">
      <button type="button" data-s="open" class="on">待回覆</button>
      <button type="button" data-s="replied">已回覆</button>
      <button type="button" data-s="all">全部</button>
    </div>
    <div id="fba-list"><p class="muted" style="padding:14px 0">載入中…</p></div>`);

  const load = async () => {
    const box = $("fba-list"); if(!box) return;
    box.innerHTML = `<p class="muted" style="padding:14px 0">載入中…</p>`;
    try{
      const res = await Cloud.rpc("mg_feedback_admin_list", { p_status:filter });
      if(!$("fba-list")) return;
      if(!res || !res.ok){ box.innerHTML = `<p class="muted">讀取失敗：${esc(res && res.error || "無權限")}</p>`; return; }
      const items = res.items || [];
      if(!items.length){ box.innerHTML = `<div class="empty" style="padding:20px 0">目前沒有符合條件的反饋 🎉</div>`; return; }
      box.innerHTML = "";
      items.forEach(r => {
        const st = FB_ST_LABEL[r.status] || FB_ST_LABEL.open;
        const m = r.meta || {};
        const card = document.createElement("div"); card.className = "panel"; card.style.cssText = "padding:12px;margin-bottom:10px";
        card.innerHTML = `
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:6px">
            <span class="rbadge SSR" style="background:${st[1]};color:#fff">${st[0]}</span>
            <b>${esc(r.name || "召喚師")}</b>
            <small class="muted">UID ${esc(r.uid || "—")}</small>
            <small class="muted" style="margin-left:auto">${esc(FB_CAT_LABEL[r.category] || r.category)} · ${fmtTime(r.created_at)}</small>
          </div>
          ${m.screen ? `<small class="muted" style="display:block;margin-bottom:4px">裝置 ${esc(m.screen)} · Lv ${m.lv || "?"} · 卡 ${m.cards ?? "?"}</small>` : ""}
          <p style="font-size:13.5px;line-height:1.5;white-space:pre-wrap;margin-bottom:8px">${esc(r.content)}</p>
          ${r.reply ? `<div style="padding:6px 10px;border-radius:8px;background:rgba(74,135,230,.12);margin-bottom:8px"><small style="color:#4a87e6;font-weight:900">已回覆（${fmtTime(r.replied_at)}）：</small><span style="font-size:13px">${esc(r.reply)}</span></div>` : ""}
          <div style="display:flex;gap:4px;flex-wrap:wrap;margin-bottom:6px">
            ${QUICK_REPLIES.map((q, idx) => `<button type="button" class="obtn" style="padding:3px 8px;font-size:11px" data-q="${idx}">範本${idx + 1}</button>`).join("")}
          </div>
          <div style="display:flex;gap:6px">
            <input class="io" style="margin:0;flex:1" placeholder="輸入回覆內容…" value="${esc(r.reply || "")}">
            <button type="button" class="pbtn gold" data-send>回覆</button>
          </div>`;
        const inp = card.querySelector("input");
        card.querySelectorAll("[data-q]").forEach(qb => qb.addEventListener("click", () => { inp.value = QUICK_REPLIES[+qb.dataset.q] || ""; }));
        card.querySelector("[data-send]").addEventListener("click", async () => {
          const v = inp.value.trim(); if(!v){ toast("請輸入回覆內容"); return; }
          const res2 = await Cloud.rpc("mg_feedback_reply", { p_id:r.id, p_reply:v, p_status:"replied" });
          if(res2 && res2.ok){ SFX.coin(); toast("已回覆玩家！"); load(); }
          else toast("回覆失敗");
        });
        box.appendChild(card);
      });
    }catch(e){
      box.innerHTML = `<p class="muted">載入失敗：${esc(e.message)}</p>`;
    }
  };

  $("fba-seg").querySelectorAll("button").forEach(b => b.addEventListener("click", () => {
    filter = b.dataset.s;
    $("fba-seg").querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b));
    load();
  }));
  load();
}
