import { PACKS, VARIANTS } from "../data/registry.js";
import { S, save } from "../core/state.js";
import { $, fmt } from "../core/util.js";
import { LV_CAP, OPEN_MAX, PITY, PITY_L, PITY_L_SOFT, PITY_SOFT, PITY_SR, XP, baseRates, cardsText, lvReward, xpNeed } from "../core/gacha.js";
import { go } from "../main.js";
import { openSheet, packEl, packRangeText, rewardRow, sheetHd, showPackInfo } from "./components.js";
import { startOpen } from "./opening.js";
import { showFurnace } from "./dex.js";
import { SFX } from "../core/audio.js";
import { ENTRIES, M, ORDER, RNAME, rBlank } from "../core/catalog.js";

/* =========================================================
   主頁：等級條、懸浮卡包、連開、卡包托盤、機率說明
   ========================================================= */
export function ownedKeys(){ return Object.keys(PACKS).filter(k => (S.packs[k] || 0) > 0); }
export function totalPacks(){ return Object.keys(S.packs).reduce((a, k) => a + (PACKS[k] ? S.packs[k] : 0), 0); }

export function renderHome(){
  $("lvtxt").textContent = S.lv + " 級";
  const need = xpNeed(S.lv), on = S.lv >= LV_CAP ? 10 : Math.min(10, Math.floor((S.xp || 0) / need * 10));
  $("segs").innerHTML = Array.from({ length:10 }, (_, i) => `<i class="${i < on ? "xp" : ""}"></i>`).join("");
  $("segs").title = S.lv >= LV_CAP ? "已滿級" : `${S.xp || 0} / ${need} exp`;
  $("chest").classList.toggle("ready", (S.xp || 0) >= xpNeed(S.lv) * .8);
  const keys = ownedKeys(); if(!keys.includes(S.sel)) S.sel = keys[0] || "basic";
  const st = $("stage"), have = S.packs[S.sel] || 0; st.innerHTML = "";
  if(!have){
    st.innerHTML = `<div class="empty-stage"><b>卡包都開完了</b>去市場領取免費卡包吧<br><br><button class="pbtn dark" type="button" id="goMk">前往市場</button></div>`;
    $("goMk").addEventListener("click", () => go("mkt"));
  } else {
    const fl = document.createElement("div"); fl.className = "floater";
    const tl = document.createElement("div"); tl.className = "tilt";
    const packW = Math.round(Math.min(205, window.innerWidth * .44, Math.max(132, window.innerHeight * .21)));
    tl.appendChild(packEl(S.sel, packW)); fl.appendChild(tl); st.appendChild(fl);
    st.insertAdjacentHTML("beforeend", `<div class="shadow"></div><div class="cnt">×${have}</div>` +
      [[18,22,0],[78,16,.8],[84,58,1.5],[14,66,2.1],[70,84,.4]].map(([l,t,dl]) => `<span class="spark" style="left:${l}%;top:${t}%;animation-delay:${dl}s">✦</span>`).join(""));
    tl.addEventListener("click", () => startOpen(S.sel, 1));
    st.onpointermove = ev => { const b = st.getBoundingClientRect(); tl.style.setProperty("--ry", ((ev.clientX - b.left) / b.width - .5) * 24 + "deg"); tl.style.setProperty("--rx", (.5 - (ev.clientY - b.top) / b.height) * 16 + "deg"); };
    st.onpointerleave = () => { tl.style.setProperty("--rx", "0deg"); tl.style.setProperty("--ry", "0deg"); };
  }
  $("multi").innerHTML = have > 1 ? `<button class="obtn" type="button" data-n="5" ${have < 5 ? "disabled" : ""}>5 連開</button><button class="obtn" type="button" data-n="10" ${have < 10 ? "disabled" : ""}>10 連開</button><button class="obtn" type="button" data-n="${Math.min(have, OPEN_MAX)}">${have > OPEN_MAX ? `開 ${OPEN_MAX} 包（共 ${fmt(have)}）` : `全部開完（${have}）`}</button>` : "";
  $("multi").querySelectorAll("button").forEach(b => b.addEventListener("click", () => startOpen(S.sel, +b.dataset.n)));
  const tp = totalPacks(); $("bulk-btn").hidden = tp < 2; $("bulk-n").textContent = tp > OPEN_MAX ? `開 ${OPEN_MAX} 包（共 ${fmt(tp)}）` : `全部 ${tp} 包`;
  const p5 = Math.min(PITY, S.pity || 0), pL = Math.min(PITY_L, S.pityL || 0);
  const softTag = p5 >= PITY_SOFT - 1 ? ' <span style="color:#ff8a6a">🔥軟保底UP中</span>' : "";
  const capTxt = S.autoSmeltCap === "M" ? "全" : (S.autoSmeltCap || "E") + "↓";
  const meltBtn = `<button type="button" id="h-melt" style="margin-left:6px;padding:1px 8px;border-radius:999px;font-size:11px;font-weight:800;border:1px solid ${S.autoSmelt ? "rgba(255,155,60,.55)" : "var(--line)"};background:${S.autoSmelt ? "rgba(255,120,40,.16)" : "transparent"};color:${S.autoSmelt ? "#ffb347" : "var(--sub)"}">${S.autoSmelt ? `🔥 自動熔煉:${capTxt}` : "自動熔煉:關"}</button>`;
  $("pity").innerHTML = `5★保底(SSR+) <b>${p5}/${PITY}</b>${softTag} · 傳說保底(L+) <b>${pL}/${PITY_L}</b>${meltBtn}`;
  const hm = $("h-melt"); if(hm) hm.addEventListener("click", () => { SFX.tap(); showFurnace(); });
  const tr = $("tray"); tr.innerHTML = ""; tr.style.display = keys.length ? "" : "none";
  keys.forEach(k => {
    const d = document.createElement("button"); d.type = "button"; d.dataset.k = k; d.className = "ti" + (k === S.sel ? " on" : "");
    d.appendChild(packEl(k, 56)); d.insertAdjacentHTML("beforeend", `<span class="x">×${S.packs[k]}</span><small>${PACKS[k].n}</small>`);
    d.addEventListener("click", () => { S.sel = k; save(); SFX.tap(); renderHome(); }); tr.appendChild(d);
  });
}

export function chestSheet(){
  const rw = S.lv >= LV_CAP ? {} : lvReward(S.lv + 1);
  const sh = openSheet(sheetHd("升級寶箱") + `<p class="muted">${S.lv >= LV_CAP ? `你已經達到最高等級 Lv ${LV_CAP}！` : `還差 <b>${xpNeed(S.lv) - (S.xp || 0)}</b> exp 升到 Lv ${S.lv + 1}。`}每張卡依稀有度給經驗：${ORDER.map(k => RNAME[k] + " +" + XP[k]).join("、")}。</p><div class="rwds" id="ch-rw"></div>`);
  rewardRow($("ch-rw"), rw);
}

export function infoSheet(){
  const r0 = baseRates(S.lv), r1 = baseRates(S.lv + 1), rM = baseRates(LV_CAP);
  const byR = rBlank(), spR = rBlank(); ENTRIES.forEach(e => byR[e.r]++); M.forEach(m => spR[m.r]++);
  const pct = x => x >= 10 ? x.toFixed(1) + "%" : x >= 1 ? x.toFixed(2) + "%" : x >= .01 ? x.toFixed(3) + "%" : x.toFixed(4) + "%";
  const one = x => x > 0 ? "約 1 / " + fmt(100 / x) : "—";
  const rows = ORDER.map(k => `<tr><th><span class="rbadge ${k}">${k}</span></th><td>${pct(r0[k])}</td><td>${pct(r1[k])}</td><td>${pct(rM[k])}</td><td>${one(r0[k])}</td><td>${spR[k]}</td><td>${byR[k]}</td></tr>`).join("");
  const wsum = VARIANTS.reduce((a, x) => a + x.w, 0);
  openSheet(sheetHd("機率與保底說明") + `<p class="muted">每張卡先依下表決定稀有度，再抽出該稀有度的一隻怪物與形態。高稀有度已調降回歸稀有價值，並實裝三段式軟硬保底機制：</p>
    <div class="panel" style="padding:10px 12px;margin:8px 0;font-size:12.5px;line-height:1.65">
      <div><b>① 4★ 小保底（SR+）</b>：連續 <b>${PITY_SR}</b> 張必出 SR 以上（目前 ${S.pity4 || 0}/${PITY_SR}）。</div>
      <div><b>② 5★ 軟硬保底（SSR+）</b>：第 <b>${PITY_SOFT}</b> 抽起每抽機率 +6%，第 <b>${PITY}</b> 抽必出 SSR 以上（目前 ${S.pity || 0}/${PITY}）。</div>
      <div><b>③ 傳說大保底（L+）</b>：第 <b>${PITY_L_SOFT}</b> 抽起每抽機率 +3%，第 <b>${PITY_L}</b> 抽必出 L / UR / M（目前 ${S.pityL || 0}/${PITY_L}）。</div>
    </div>
    <table class="rt rt8"><tr><th></th><th>Lv ${S.lv}</th><th>Lv ${S.lv + 1}</th><th>Lv ${LV_CAP}</th><th>現在每張</th><th>物種</th><th>圖鑑格</th></tr>${rows}</table>
    <p class="muted" style="margin-top:6px">稀有度由怪物本身決定：雜兵最高 SSR，精英 E，頭目 L / UR，只有各遊戲最終頭目和彩蛋才是 M。<br><b>${RNAME.N}</b>灰 · <b>${RNAME.R}</b>藍 · <b>${RNAME.SR}</b>綠 · <b>${RNAME.SSR}</b>金 · <b>${RNAME.E}</b>紫 · <b>${RNAME.L}</b>粉 · <b>${RNAME.UR}</b>七彩 · <b>${RNAME.M}</b>紅</p>
    <div class="hd" style="margin-top:14px"><h2 style="font-size:18px">形態</h2></div>
    <p class="muted">抽到怪物後，再決定牠的形態。每隻怪物有 ${VARIANTS.length} 種形態，每種都算一個圖鑑格，圖鑑共 <b>${fmt(ENTRIES.length)}</b> 格。形態只改變外觀和一點點屬性，不會改變稀有度。</p>
    <table class="rt"><tr><th>形態</th><th>機率</th><th>形態</th><th>機率</th></tr>${Array.from({ length:Math.ceil(VARIANTS.length / 2) }, (_, i) => { const a = VARIANTS[i], b = VARIANTS[i + Math.ceil(VARIANTS.length / 2)]; return `<tr><td>${a.label}</td><td>${(a.w / wsum * 100).toFixed(1)}%</td>${b ? `<td>${b.label}</td><td>${(b.w / wsum * 100).toFixed(1)}%</td>` : "<td></td><td></td>"}</tr>`; }).join("")}</table>
    <div class="hd" style="margin-top:14px"><h2 style="font-size:18px">卡包一覽</h2></div><div class="plist" id="pl"></div>`);
  Object.keys(PACKS).forEach(k => { const d = document.createElement("div"); d.className = "row"; d.style.cursor = "pointer"; const pk = packEl(k, 44); d.appendChild(pk); d.insertAdjacentHTML("beforeend", `<div><b>${PACKS[k].n}</b><p>${PACKS[k].d}${PACKS[k].name ? "（免費、不限次數）" : "<br><small style=\"color:var(--sub)\">" + packRangeText(k) + "</small>"}</p></div>`); d.addEventListener("click", () => { if(!PACKS[k].name) showPackInfo(k); }); $("pl").appendChild(d); });
}

$("chest").addEventListener("click", chestSheet);
$("lvinfo").addEventListener("click", infoSheet);
$("s-info").addEventListener("click", infoSheet);
