/* =========================================================
   主頁：等級條、懸浮卡包、連開、卡包托盤、機率說明
   ========================================================= */
function ownedKeys(){ return Object.keys(PACKS).filter(k => (S.packs[k] || 0) > 0); }
function totalPacks(){ return Object.keys(S.packs).reduce((a, k) => a + (PACKS[k] ? S.packs[k] : 0), 0); }

function renderHome(){
  $("lvtxt").textContent = S.lv + " 級";
  const need = xpNeed(S.lv), on = Math.min(10, Math.floor((S.xp || 0) / need * 10));
  $("segs").innerHTML = Array.from({ length:10 }, (_, i) => `<i class="${i < on ? "xp" : ""}"></i>`).join("");
  $("segs").title = `${S.xp || 0} / ${need} exp`;
  $("chest").classList.toggle("ready", (S.xp || 0) >= xpNeed(S.lv) * .8);
  const keys = ownedKeys(); if(!keys.includes(S.sel)) S.sel = keys[0] || "basic";
  const st = $("stage"), have = S.packs[S.sel] || 0; st.innerHTML = "";
  if(!have){
    st.innerHTML = `<div class="empty-stage"><b>卡包都開完了</b>去市場領取免費卡包吧<br><br><button class="pbtn dark" type="button" id="goMk">前往市場</button></div>`;
    $("goMk").addEventListener("click", () => go("mkt"));
  } else {
    const fl = document.createElement("div"); fl.className = "floater";
    const tl = document.createElement("div"); tl.className = "tilt";
    tl.appendChild(packEl(S.sel, Math.min(220, window.innerWidth * .52))); fl.appendChild(tl); st.appendChild(fl);
    st.insertAdjacentHTML("beforeend", `<div class="shadow"></div><div class="cnt">×${have}</div>` +
      [[18,22,0],[78,16,.8],[84,58,1.5],[14,66,2.1],[70,84,.4]].map(([l,t,dl]) => `<span class="spark" style="left:${l}%;top:${t}%;animation-delay:${dl}s">✦</span>`).join(""));
    tl.addEventListener("click", () => startOpen(S.sel, 1));
    st.onpointermove = ev => { const b = st.getBoundingClientRect(); tl.style.setProperty("--ry", ((ev.clientX - b.left) / b.width - .5) * 24 + "deg"); tl.style.setProperty("--rx", (.5 - (ev.clientY - b.top) / b.height) * 16 + "deg"); };
    st.onpointerleave = () => { tl.style.setProperty("--rx", "0deg"); tl.style.setProperty("--ry", "0deg"); };
  }
  $("multi").innerHTML = have > 1 ? `<button class="obtn" type="button" data-n="5" ${have < 5 ? "disabled" : ""}>5 連開</button><button class="obtn" type="button" data-n="10" ${have < 10 ? "disabled" : ""}>10 連開</button><button class="obtn" type="button" data-n="${have}">全部開完（${have}）</button>` : "";
  $("multi").querySelectorAll("button").forEach(b => b.addEventListener("click", () => startOpen(S.sel, +b.dataset.n)));
  const tp = totalPacks(); $("bulk-btn").hidden = tp < 2; $("bulk-n").textContent = `全部 ${tp} 包`;
  $("pity").innerHTML = `再開 <b>${PITY - S.pity}</b> 張必出 SSR 以上`;
  const tr = $("tray"); tr.innerHTML = ""; tr.style.display = keys.length ? "" : "none";
  keys.forEach(k => {
    const d = document.createElement("button"); d.type = "button"; d.className = "ti" + (k === S.sel ? " on" : "");
    d.appendChild(packEl(k, 56)); d.insertAdjacentHTML("beforeend", `<span class="x">×${S.packs[k]}</span><small>${PACKS[k].n}</small>`);
    d.addEventListener("click", () => { S.sel = k; save(); SFX.tap(); renderHome(); }); tr.appendChild(d);
  });
}

function chestSheet(){
  const rw = lvReward(S.lv + 1);
  const sh = openSheet(sheetHd("升級寶箱") + `<p class="muted">還差 <b>${xpNeed(S.lv) - (S.xp || 0)}</b> exp 升到 Lv ${S.lv + 1}。每張卡依稀有度給經驗：普通 +1、稀有 +2、超稀有 +5、傳說 +10、神話 +30。</p><div class="rwds" id="ch-rw"></div>`);
  rewardRow($("ch-rw"), rw);
}

function infoSheet(){
  const r0 = baseRates(S.lv), r1 = baseRates(S.lv + 1), r9 = baseRates(100), tot = o => ORDER.reduce((a, k) => a + o[k], 0);
  const row = (lab, o) => `<tr><th>${lab}</th>${ORDER.map(k => `<td>${(o[k] / tot(o) * 100).toFixed(2)}%</td>`).join("")}</tr>`;
  const byR = {}; ENTRIES.forEach(e => byR[e.r] = (byR[e.r] || 0) + 1);
  openSheet(sheetHd("機率說明") + `<p class="muted">下表是怪物本身的稀有度機率，會隨等級提升；每張卡依稀有度給經驗，經驗滿了就升級。連續 ${PITY} 張沒有 SSR 以上時，下一張必出 SSR 以上。</p>
    <table class="rt"><tr><th></th>${ORDER.map(k => `<th><span class="rbadge ${k}">${k}</span></th>`).join("")}</tr>${row("Lv " + S.lv, r0)}${row("Lv " + (S.lv + 1), r1)}${row("Lv 100", r9)}
    <tr><th>圖鑑格</th>${ORDER.map(k => `<td>${byR[k] || 0}</td>`).join("")}</tr></table>
    <div class="hd" style="margin-top:14px"><h2 style="font-size:18px">形態</h2></div>
    <p class="muted">抽到一隻怪物後，會再決定牠的形態。每隻怪物有 ${VARIANTS.length} 種形態，每種都算一個圖鑑格，圖鑑共 <b>${ENTRIES.length}</b> 格。特殊形態會讓卡片稀有度再提升。</p>
    <table class="rt"><tr><th>形態</th><th>機率</th><th>稀有度</th></tr>${VARIANTS.map(v => `<tr><td>${v.label}</td><td>${(v.w / VARIANTS.reduce((a, x) => a + x.w, 0) * 100).toFixed(1)}%</td><td>${v.bump ? "+" + v.bump + " 級" : "—"}</td></tr>`).join("")}</table>
    <div class="hd" style="margin-top:14px"><h2 style="font-size:18px">卡包一覽</h2></div><div class="plist" id="pl"></div>`);
  Object.keys(PACKS).forEach(k => { const d = document.createElement("div"); d.className = "row"; d.appendChild(packEl(k, 40)); d.insertAdjacentHTML("beforeend", `<div><b>${PACKS[k].n}</b><p>${PACKS[k].d}${PACKS[k].name ? "（免費、不限次數）" : "，" + cardsText(PACKS[k])}</p></div>`); $("pl").appendChild(d); });
}

$("chest").addEventListener("click", chestSheet);
$("lvinfo").addEventListener("click", infoSheet);
$("s-info").addEventListener("click", infoSheet);
