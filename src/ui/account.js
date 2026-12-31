import { Cloud } from "../core/cloud.js";
import { closeSheet, openSheet, sheetHd } from "./components.js";
import { S } from "../core/state.js";
import { $, esc, toast } from "../core/util.js";
import { refresh } from "../main.js";
import { SFX } from "../core/audio.js";

/* =========================================================
   帳號介面：註冊 / 登入 / 同步狀態 / 改密碼 / 存檔衝突 / 連線檢查
   ========================================================= */
export function saveSummary(s){
  return { lv:s.lv || 1, cards:(s.cards || []).length, species:new Set((s.cards || []).map(c => c.m)).size, opened:s.opened || 0, name:s.name || "" };
}
export function fmtTime(iso){ if(!iso) return "—"; const d = new Date(iso); return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2,"0")}:${String(d.getMinutes()).padStart(2,"0")}`; }

export function showAccount(tab = "login"){
  if(!Cloud.on){
    openSheet(sheetHd("雲端帳號") + `<p class="muted">雲端功能還沒設定。管理員需要在 <b>src/config.js</b> 填入 Supabase 的 key，並執行 <b>supabase/setup.sql</b>。<br><br>目前存檔只保存在這台裝置的瀏覽器裡。</p>`);
    return;
  }
  if(Cloud.loggedIn){
    const su = saveSummary(S);
    openSheet(sheetHd("雲端帳號") + `
      <div class="panel" style="padding:14px 16px">
        <div class="goal">帳號<span style="font-size:15px;color:var(--ink)">${esc(Cloud.sess.username || "")}</span></div>
        <div class="goal">UID<span class="uid" style="font-size:16px;color:var(--ink)">${S.uid}</span></div>
        <div class="goal">同步<span id="ac-status">${esc(Cloud.status || (Cloud.meta.dirty ? "等待上傳" : "已同步"))}</span></div>
        <p class="muted" style="margin-top:6px">雲端存檔時間 ${fmtTime(Cloud.meta.at)} · Lv ${su.lv} · ${su.cards} 張卡</p>
      </div>
      <p class="muted" style="margin-top:10px">進度會自動上傳。換手機時，在新手機用同一組帳號密碼登入即可。</p>
      <div class="acts"><button class="pbtn gold" type="button" id="ac-sync">立即同步</button><button class="obtn" type="button" id="ac-pw">修改密碼</button></div>
      <div class="acts"><button class="obtn" type="button" id="ac-out" style="color:#c0392b">登出</button></div>`);
    $("ac-sync").addEventListener("click", async () => { const b = $("ac-sync"); b.disabled = true; try{ await Cloud.reconcile(); if(Cloud.meta.dirty) await Cloud.upload(true); else Cloud.setStatus("已同步"); toast("已同步"); }catch(e){ toast(e.message); } b.disabled = false; });
    $("ac-pw").addEventListener("click", passwordSheet);
    $("ac-out").addEventListener("click", async () => {
      if(!confirm("確定登出？\n這台裝置上的進度會保留，但不會再同步到雲端。")) return;
      await Cloud.signOut(); closeSheet(); refresh(); toast("已登出");
    });
    return;
  }
  const reg = tab === "register";
  openSheet(sheetHd("雲端帳號") + `
    <div class="seg" id="ac-seg" style="margin:6px 0 12px"><button type="button" data-v="login" class="${reg ? "" : "on"}">登入</button><button type="button" data-v="register" class="${reg ? "on" : ""}">註冊</button></div>
    <p class="muted">${reg ? "註冊後，目前這台裝置的進度會上傳成為你的雲端存檔。" : "登入後可以在任何裝置繼續遊戲，好友也會互相同步。"}</p>
    <form id="ac-form" autocomplete="on">
      <input class="io" id="ac-u" name="username" autocomplete="username" autocapitalize="off" spellcheck="false" maxlength="20" placeholder="帳號（4~20 個英文字母、數字或底線）">
      <input class="io" id="ac-p" name="password" type="password" autocomplete="${reg ? "new-password" : "current-password"}" maxlength="72" placeholder="密碼（至少 6 個字元）" style="margin-top:0">
      ${reg ? `<input class="io" id="ac-p2" type="password" autocomplete="new-password" maxlength="72" placeholder="再輸入一次密碼" style="margin-top:0">` : ""}
      <p class="muted" id="ac-err" style="color:#d0453a;min-height:20px" aria-live="polite"></p>
      <div class="acts" style="margin-top:4px"><button class="pbtn gold" type="submit" id="ac-go">${reg ? "註冊並上傳存檔" : "登入"}</button></div>
    </form>
    <p class="muted" style="margin-top:12px">⚠ 帳號沒有綁定信箱，<b>忘記密碼就無法找回</b>，請自己記好。</p>`);
  $("ac-seg").querySelectorAll("button").forEach(b => b.addEventListener("click", () => showAccount(b.dataset.v)));
  $("ac-form").addEventListener("submit", async ev => {
    ev.preventDefault();
    const u = $("ac-u").value.trim(), p = $("ac-p").value, err = t => { $("ac-err").textContent = t; };
    if(!Cloud.validUser(u)) return err("帳號要 4~20 個英文字母、數字或底線");
    if(p.length < 6) return err("密碼至少 6 個字元");
    if(reg && p !== $("ac-p2").value) return err("兩次輸入的密碼不一樣");
    const btn = $("ac-go"); btn.disabled = true; btn.textContent = reg ? "註冊中…" : "登入中…"; err("");
    try{
      if(reg) await Cloud.signUp(u, p); else await Cloud.signIn(u, p);
      SFX.coin(); toast(reg ? "註冊成功，存檔已上傳" : "登入成功"); refresh();
      if($("mask").classList.contains("on") && $("ac-form")) closeSheet();
    }catch(e){ err(e.message); btn.disabled = false; btn.textContent = reg ? "註冊並上傳存檔" : "登入"; }
  });
}

export function passwordSheet(){
  openSheet(sheetHd("修改密碼") + `<form id="pw-form"><input class="io" type="password" id="pw1" autocomplete="new-password" placeholder="新密碼（至少 6 個字元）"><input class="io" type="password" id="pw2" autocomplete="new-password" placeholder="再輸入一次" style="margin-top:0">
    <p class="muted" id="pw-err" style="color:#d0453a;min-height:20px" aria-live="polite"></p><div class="acts" style="margin-top:4px"><button class="pbtn gold" type="submit">確認修改</button></div></form>`);
  $("pw-form").addEventListener("submit", async ev => {
    ev.preventDefault(); const a = $("pw1").value, b = $("pw2").value;
    if(a.length < 6) return $("pw-err").textContent = "密碼至少 6 個字元";
    if(a !== b) return $("pw-err").textContent = "兩次輸入的密碼不一樣";
    try{ await Cloud.changePassword(a); closeSheet(); toast("密碼已修改"); }catch(e){ $("pw-err").textContent = e.message; }
  });
}

/* 雲端與本機存檔不同時，讓玩家選 */
export function conflictSheet(row, cb){
  const c = saveSummary(row.data), l = saveSummary(S);
  const box = (t, s, time) => `<div class="panel" style="flex:1;padding:12px"><b style="font-size:15px">${t}</b><p class="muted" style="margin-top:6px">Lv ${s.lv}<br>${s.cards} 張卡<br>${s.species} 個物種<br>開了 ${s.opened} 包${time ? "<br>" + time : ""}</p></div>`;
  openSheet(sheetHd("選擇存檔", false) + `<p class="muted">雲端和這台裝置上的進度不一樣，要用哪一份？<b>沒選的那份會被覆蓋。</b></p>
    <div style="display:flex;gap:10px;margin-top:12px">${box("☁ 雲端", c, fmtTime(row.updated_at))}${box("📱 這台裝置", l, "")}</div>
    <div class="acts"><button class="pbtn gold" type="button" id="cf-c">用雲端</button><button class="pbtn dark" type="button" id="cf-l">用這台裝置</button></div>`);
  $("cf-c").addEventListener("click", () => { closeSheet(); cb(true); });
  $("cf-l").addEventListener("click", () => { if(!confirm("確定用這台裝置的進度覆蓋雲端存檔？")) return; closeSheet(); cb(false); });
}

export async function diagnoseSheet(){
  if(!Cloud.on){ showAccount(); return; }
  openSheet(sheetHd("雲端連線檢查") + `<div id="dg" class="muted">檢查中…</div>`);
  const r = await Cloud.diagnose();
  const el = $("dg"); if(!el) return;
  el.innerHTML = r.map(([n, ok, t]) => `<div class="setrow"><div><b>${ok ? "✅" : "❌"} ${n}</b><small>${esc(t)}</small></div></div>`).join("");
}

