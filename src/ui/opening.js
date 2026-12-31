import { S } from "../core/state.js";
import { $, sleep, toast } from "../core/util.js";
import { PACKS } from "../data/registry.js";
import { SFX, vib } from "../core/audio.js";
import { OPEN_MAX, XP, XP_NAME, baseRates, openPacks, pendingLv } from "../core/gacha.js";
import { ORDER, RCOL, ce, rIdx } from "../core/catalog.js";
import { refresh } from "../main.js";
import { cardEl, openSheet, packEl, rewardRow, sheetHd } from "./components.js";
import { showDetail } from "./detail.js";
import { fateLine, fateOpts, fateSheet, shareFate } from "./fate.js";
import { playLevelUps } from "./lvup.js";

/* =========================================================
   開包演出：蓄力 → 撕開 → 發牌 → 翻牌 → 傳說降臨 → 升級
   ========================================================= */
export let OP = null, revealing = false;
export function setOP(v){ OP = v; }

export function startOpen(key, n){
  const have = S.packs[key] || 0;
  if(!have){ toast(`沒有${PACKS[key].n}了，去市場領取吧`); return; }
  SFX.init(); n = Math.max(1, Math.min(n, have, OPEN_MAX));
  const res = openPacks(key, n), all = res.flatMap(p => p.cards), best = all.reduce((a, x) => Math.max(a, rIdx(ce(x.c).r)), 0);
  OP = { key, res, all, best, stage:0 };
  setupOpen(key, PACKS[key].n + (res.length > 1 ? ` ×${res.length}` : ""), res.length > 1 ? ("×" + res.length) : null, best);
  refresh();
}

export function setupOpen(key, title, qty, best){
  $("o-title").textContent = title;
  $("o-hint").textContent = "點擊撕開卡包";
  const pk = $("o-pack"); pk.innerHTML = ""; pk.appendChild(packEl(key, Math.min(230, window.innerWidth * .56), qty));
  const au = $("o-aura"); au.className = "aura" + (best === 6 ? " rb" : best === 7 ? " fire" : "");
  au.style.setProperty("--ac", best >= 1 ? RCOL[ORDER[best]] + "cc" : "rgba(255,255,255,.35)");
  $("opk").className = "opk"; $("opk").style.display = ""; $("o-slots").innerHTML = ""; $("o-slots").className = "slots"; $("o-btns").innerHTML = ""; $("o-skip").style.display = "";
  $("open").classList.toggle("fate", !!(OP && OP.fate)); $("open").classList.add("on"); $("open").scrollTop = 0;
}

export async function tearOpen(){
  if(!OP || OP.stage !== 0) return; const op = OP; op.stage = 1;
  const opk = $("opk"); $("o-hint").textContent = op.best >= 3 ? "感覺到強大的氣息……" : op.best >= 2 ? "有光芒在閃爍……" : "……";
  SFX.charge(op.best); opk.classList.add("charge"); if(op.best >= 3) vib([30,40,30,40,60]);
  await sleep(900); if(OP !== op || op.skip) return;
  $("o-pack").querySelector(".pack").classList.add("torn"); SFX.tear();
  await sleep(380); if(OP !== op || op.skip) return; opk.classList.add("gone"); await sleep(420); if(OP !== op || op.skip) return;
  opk.style.display = "none"; dealCards();
}

export function dealCards(){
  OP.stage = 2; const box = $("o-slots"), n = OP.all.length;
  box.className = "slots " + (n === 1 ? "c1" : n === 2 ? "c2" : (n <= 6 || n === 9) ? "c3" : "c5");
  $("o-hint").textContent = n > 1 ? "點擊卡片翻開" : "點擊翻開";
  OP.all.forEach(({ c, isNew }, i) => {
    const e = ce(c), s = document.createElement("div"); s.className = "slot"; s.style.animationDelay = (i * .05) + "s";
    const inn = document.createElement("div"); inn.className = "in";
    const ft = document.createElement("div"); ft.className = "ft"; ft.appendChild(cardEl(c, { mini: n > 1 && n <= 6, tiny: n > 6, click:false }));
    if(isNew) ft.insertAdjacentHTML("afterbegin", '<span class="newtag">NEW</span>');
    const bk = document.createElement("div"); bk.className = "bk";
    if(rIdx(e.r) >= 2){ bk.classList.add("g"); bk.style.setProperty("--gc", RCOL[e.r]); }
    inn.appendChild(ft); inn.appendChild(bk); s.appendChild(inn); s._c = c;
    s.addEventListener("click", () => { if(s.classList.contains("flip")){ showDetail(c, OP && OP.fate ? fateOpts(c) : {}); return; } reveal(s); });
    box.appendChild(s); SFX.deal(Math.min(i, 10));
  });
  renderOpenBtns();
}

export function renderOpenBtns(){
  if(!OP) return;
  const b = $("o-btns"), left = [...$("o-slots").children].some(s => !s.classList.contains("flip")), more = S.packs[OP.key] || 0;
  if(OP.fate && !left){
    const c = OP.fate, m = OP.key;
    b.innerHTML = `<div class="fatebox open-fb">${fateLine(c)}</div><button class="pbtn gold" type="button" id="o-fv">查看鑑定書</button><button class="pbtn dark" type="button" id="o-fs">分享</button><button class="obtn" type="button" id="o-fa">換個名字</button><button class="obtn" type="button" id="o-fx">返回</button>`;
    $("o-skip").style.display = "none"; $("o-hint").textContent = "";
    $("o-fv").addEventListener("click", () => showDetail(c, fateOpts(c)));
    $("o-fs").addEventListener("click", () => shareFate(c));
    $("o-fa").addEventListener("click", () => { closeOpen(true); fateSheet(m, ""); });
    $("o-fx").addEventListener("click", () => closeOpen(true));
    return;
  }
  b.innerHTML = left ? `<button class="obtn" type="button" id="o-all">全部翻開</button>`
    : `<button class="pbtn gold" type="button" id="o-done">收下</button>` + (more ? `<button class="pbtn dark" type="button" id="o-again">再開一包（${more}）</button>` : "");
  $("o-skip").style.display = left ? "" : "none"; if(!left) $("o-hint").textContent = "";
  const a = $("o-all"); if(a) a.addEventListener("click", revealAll);
  const d = $("o-done"); if(d) d.addEventListener("click", () => closeOpen());
  const g = $("o-again"); if(g) g.addEventListener("click", () => { const k = OP.key; closeOpen(true); startOpen(k, 1); });
}

export async function reveal(s, quick){
  if(s.classList.contains("flip") || s._busy) return; s._busy = 1;
  const e = ce(s._c); s.classList.add("flip"); SFX.flip();
  await sleep(quick ? 100 : 220); if(!OP || OP.skip) return; SFX.reveal(e.r);
  const gives = !(OP && OP.fate);
  if(rIdx(e.r) >= 3) await legend(s._c); else if(gives) expPop(e.r);
  if(!quick) renderOpenBtns();
}
export async function revealAll(){
  if(revealing || !OP) return; revealing = true;
  const op = OP;
  for(const s of [...$("o-slots").children]){
    if(OP !== op || op.skip) break;
    if(!s.classList.contains("flip")){ await reveal(s, true); await sleep(90); }
  }
  revealing = false;
  if(OP === op) renderOpenBtns();
}
export function skipOpen(){
  if(!OP) return;
  OP.skip = true; revealing = false;
  if(OP.stage < 2){ OP.stage = 2; $("opk").style.display = "none"; dealCards(); }
  const lg = $("legend"); if(lg.classList.contains("on")) lg.click();
  [...$("o-slots").children].forEach(s => { s._busy = 1; s.classList.add("flip"); });
  SFX.reveal(ORDER[OP.best] || "N");
  renderOpenBtns();
}
export function closeOpen(silent){ $("open").classList.remove("on", "fate"); OP = null; revealing = false; refresh(); if(silent !== true) setTimeout(playLevelUps, 120); }

/* SSR / E / L / UR / M 全螢幕演出（各稀有度獨立特效） */
export function legend(card){
  return new Promise(res => {
    const e = ce(card), lg = $("legend");
    lg.className = "legend on " + e.r; lg.style.setProperty("--lc", RCOL[e.r]);
    $("lg-card").innerHTML = ""; $("lg-card").appendChild(cardEl(card, { click:false }));
    $("lg-r").textContent = e.r;
    { const x = $("lg-xp"); if(card.fate){ x.innerHTML = ""; x.classList.remove("go"); } else { x.style.setProperty("--xc", RCOL[e.r]); x.innerHTML = `<i></i>${XP_NAME[e.r]} <b>exp +${XP[e.r]}</b>`; x.classList.remove("go"); void x.offsetWidth; x.classList.add("go"); } }
    $("lg-t").textContent = { M:"神 話 降 臨", UR:"萬 中 無 一", L:"傳 說 降 臨", E:"史 詩 降 臨" }[e.r] || (e.m.k === "boss" ? "頭 目 降 臨" : "金 光 乍 現");
    lg.querySelectorAll(".pt,.lg-ring").forEach(p => p.remove());
    if(rIdx(e.r) >= 5){
      const r1 = document.createElement("i"); r1.className = "lg-ring"; lg.appendChild(r1);
      if(rIdx(e.r) >= 6){ const r2 = document.createElement("i"); r2.className = "lg-ring r2"; lg.appendChild(r2); }
    }
    const cols = { UR:["#ff6b9d","#ffe66b","#7be07b","#5cc8ff","#b07cff","#fff"], M:["#ff4a3a","#ff9a3a","#ffd060","#ff2a1a","#fff"], L:["#ff6bb0","#ffb3d6","#fff","#ff8ac4"], E:["#9a5ce6","#c8a0ff","#fff","#7a3fd6"] }[e.r] || ["#ffe08a","#fff6c8","#f1c45b","#fff"];
    const pCount = e.r === "M" ? 64 : e.r === "UR" ? 58 : 44;
    const pShape = (e.r === "UR" || e.r === "L") ? " star" : e.r === "M" ? " ember" : "";
    for(let i = 0; i < pCount; i++){
      const p = document.createElement("i"); p.className = "pt" + pShape; const a = Math.random() * Math.PI * 2, d = 120 + Math.random() * 260;
      p.style.setProperty("--dx", Math.cos(a) * d + "px"); p.style.setProperty("--dy", Math.sin(a) * d + "px"); p.style.setProperty("--pc", cols[i % cols.length]); p.style.animationDelay = (Math.random() * .25) + "s"; lg.appendChild(p);
    }
    document.body.classList.remove("shake"); void document.body.offsetWidth; document.body.classList.add("shake");
    vib(e.r === "M" ? [120,60,120,60,120,60,300] : e.r === "UR" ? [80,50,80,50,200] : [60,40,120]);
    const done = () => { lg.classList.remove("on"); lg.removeEventListener("click", done); res(); };
    setTimeout(() => lg.addEventListener("click", done), 380);
  });
}

export function showLevelUps(){
  if(!pendingLv.length) return;
  const L = pendingLv.splice(0), last = L[L.length - 1], tot = {};
  L.forEach(x => { for(const k in x.rw) tot[k] = (tot[k] || 0) + x.rw[k]; });
  const r0 = baseRates(last.lv - L.length), r1 = baseRates(last.lv);
  openSheet(sheetHd("升級！", false) + `<div style="text-align:center;margin:8px 0"><div style="font-size:54px;font-weight:900;background:linear-gradient(180deg,#e7b24c,#9a6a1c);-webkit-background-clip:text;background-clip:text;color:transparent">Lv ${last.lv}</div>
    <p class="muted">高稀有度機率提升了：SSR ${r0.SSR.toFixed(2)}% → <b style="color:#d39a1f">${r1.SSR.toFixed(2)}%</b>，E ${r0.E.toFixed(2)}% → <b style="color:#9a5ce6">${r1.E.toFixed(2)}%</b></p></div>
    <div class="rwds" id="lu-rw"></div><div class="acts"><button class="pbtn gold" type="button" data-x>收下獎勵</button></div>`);
  rewardRow($("lu-rw"), tot, 64); SFX.level();
}

$("o-pack").addEventListener("click", tearOpen);
$("o-back").addEventListener("click", () => { SFX.tap(); closeOpen(true); });
$("o-skip").addEventListener("click", skipOpen);

/* 翻牌時飄出「普通卡 exp+1」 */
export function expPop(r){
  let box = document.getElementById("xpfx");
  if(!box){ box = document.createElement("div"); box.id = "xpfx"; box.className = "xpfx"; document.body.appendChild(box); }
  const c = document.createElement("div"); c.className = "xpchip"; c.style.setProperty("--xc", RCOL[r]);
  c.innerHTML = `<i></i>${XP_NAME[r]} <b>exp+${XP[r]}</b>`; box.appendChild(c);
  setTimeout(() => c.remove(), 1900);
}
