import { PACKS } from "../data/registry.js";
import { addPacksTo, rwText } from "../core/gacha.js";
import { Cloud } from "../core/cloud.js";
import { $, esc, fmt, toast } from "../core/util.js";
import { showAccount } from "./account.js";
import { openSheet, rewardRow, sheetHd } from "./components.js";
import { save } from "../core/state.js";
import { SFX, vib } from "../core/audio.js";
import { refresh } from "../main.js";

/* =========================================================
   兌換碼
   ・一定要登入雲端帳號。碼的檢查、次數、「註冊 N 天內才能領」都在資料庫裡判斷，手機上改不了
   ・獎勵在資料庫記錄之後才回傳，手機加進存檔再回報「已收到」。如果兌換時剛好斷線，
     伺服器記了、手機沒收到，下次開遊戲會自動補發（settleCodes），不會讓玩家白白用掉一次
   ・開發者在 Supabase 的 mg_codes 表新增兌換碼（見 README），獎勵格式：{"basic":1000,"gold":10}
   ========================================================= */
export const CODE_ERR = {
  not_logged_in:"登入已過期，請重新登入", empty:"請輸入兌換碼", invalid:"兌換碼不存在或已失效", not_started:"這組兌換碼還沒開始，請稍後再試",
  expired:"這組兌換碼已經過期", sold_out:"這組兌換碼已經被領完了", already:"你已經兌換過這組兌換碼了", unknown:"兌換失敗，請再試一次"
};
export let CD_BUSY = false;

/* 把伺服器回傳的獎勵加進存檔；只接受遊戲裡真的有的卡包，數量取整數並設上限，避免異常資料 */
export function applyCodeRewards(rw){
  const got = {};
  for(const k in rw || {}){ if(!PACKS[k]) continue; const n = Math.floor(+rw[k]); if(!(n > 0)) continue; got[k] = Math.min(n, 1000000); }
  addPacksTo(got); return got;
}

export function showCodes(){
  if(!Cloud.on){ toast("雲端功能還沒設定"); return; }
  if(!Cloud.loggedIn){ toast("登入雲端帳號後才能兌換"); showAccount("login"); return; }
  openSheet(sheetHd("兌換碼") + `<p class="muted">輸入兌換碼領取卡包。每組兌換碼有自己的規則（有些只限新帳號、有些限時）。</p>
    <form id="cd-form" autocomplete="off"><input class="io" id="cd-in" placeholder="輸入兌換碼" maxlength="40" autocapitalize="characters" spellcheck="false" style="text-transform:uppercase;letter-spacing:2px;text-align:center;font-weight:800">
    <p class="muted" id="cd-msg" style="min-height:22px;text-align:center" aria-live="polite"></p>
    <div class="acts" style="margin-top:2px"><button class="pbtn gold" type="submit" id="cd-go">兌換</button></div></form>
    <div class="hd" style="margin-top:16px"><h2 style="font-size:18px">兌換紀錄</h2></div><div id="cd-log"><p class="muted" style="padding:8px 0">載入中…</p></div>`);
  $("cd-form").addEventListener("submit", async ev => { ev.preventDefault(); await redeemNow(); });
  codeLog();
}

export async function redeemNow(){
  if(CD_BUSY) return; const raw = $("cd-in").value, msg = $("cd-msg"), btn = $("cd-go");
  if(!raw.trim()){ msg.style.color = "#d0453a"; msg.textContent = CODE_ERR.empty; return; }
  CD_BUSY = true; btn.disabled = true; msg.style.color = ""; msg.textContent = "兌換中…";
  try{
    const r = await Cloud.redeemCode(raw);
    if(r.ok){
      const got = applyCodeRewards(r.rewards); save();                 // 先存進存檔，再回報「已收到」
      if(r.log_id) Cloud.codeDelivered(r.log_id);
      SFX.coin(); vib([30, 40, 60]);
      msg.style.color = "#2f9a5e"; msg.textContent = `兌換成功！${r.title ? "「" + r.title + "」" : ""}`;
      $("cd-in").value = ""; refresh(); showCodeResult(r.title, got); codeLog();
    } else {
      msg.style.color = "#d0453a";
      msg.textContent = r.error === "not_new" ? `這組兌換碼只限註冊 ${r.days} 天內的新帳號` : r.error === "locked" ? `輸入錯誤太多次，請 ${r.wait} 分鐘後再試` : (CODE_ERR[r.error] || CODE_ERR.unknown);
      SFX.tap();
    }
  }catch(e){
    Cloud.noCodes(e);
    msg.style.color = "#d0453a"; msg.textContent = Cloud.codesOk ? "連線失敗：" + e.message + "。如果剛才有按下兌換，請稍後重新開啟遊戲，未收到的獎勵會自動補發" : "兌換碼功能還沒啟用，請管理員執行 supabase/codes.sql";
  }
  CD_BUSY = false; if($("cd-go")) $("cd-go").disabled = false;
}

/* 成功畫面：列出獲得的卡包 */
export function showCodeResult(title, got){
  const total = Object.values(got).reduce((a, b) => a + b, 0);
  openSheet(sheetHd("兌換成功 🎉", false) + `<p style="text-align:center;font-size:15px;margin:4px 0 2px"><b>${esc(title || "兌換獎勵")}</b></p>
    <p class="muted" style="text-align:center">共 <b>${fmt(total)}</b> 個卡包，已放進你的卡包托盤</p><div class="rwds" id="cd-rw"></div>
    <div class="acts"><button class="pbtn gold" type="button" data-x>收下</button></div>`);
  rewardRow($("cd-rw"), got, 64);
}

/* 兌換紀錄 */
export async function codeLog(){
  const box = $("cd-log"); if(!box) return;
  try{
    const list = await Cloud.myCodes(); if(!$("cd-log")) return;
    if(!list.length){ $("cd-log").innerHTML = `<div class="empty" style="padding:14px 0">還沒有兌換紀錄</div>`; return; }
    $("cd-log").innerHTML = list.map(x => { const d = new Date(x.created_at), rw = rwText(Object.fromEntries(Object.entries(x.rewards || {}).filter(([k]) => PACKS[k])));
      return `<div class="setrow"><div><b>${esc(x.title || x.code)}</b><small>${esc(rw)}</small></div><small style="color:var(--sub);white-space:nowrap">${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}</small></div>`; }).join("");
  }catch(e){ Cloud.noCodes(e); if($("cd-log")) $("cd-log").innerHTML = `<p class="muted">${Cloud.codesOk ? esc(e.message) : "兌換碼功能還沒啟用（需要管理員執行 supabase/codes.sql）"}</p>`; }
}

/* 開遊戲時：把「伺服器記了、手機沒收到」的獎勵補發 */
export let CD_SETTLING = false;
export async function settleCodes(){
  if(CD_SETTLING || !Cloud.loggedIn || !Cloud.codesOk) return; CD_SETTLING = true;
  try{
    const list = await Cloud.codePending(); let n = 0, tot = {};
    for(const x of list){
      const got = applyCodeRewards(x.rewards); save();
      await Cloud.codeDelivered(x.id);
      for(const k in got) tot[k] = (tot[k] || 0) + got[k]; n++;
    }
    if(n){ refresh(); toast(`補發了 ${n} 筆兌換碼獎勵：${rwText(tot)}`); }
  }catch(e){ Cloud.noCodes(e); }
  CD_SETTLING = false;
}
