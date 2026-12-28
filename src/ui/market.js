/* =========================================================
   市場：等級禮包、免費基礎包、每 5 分鐘刷新的貨架、碎片兌換
   ========================================================= */
const MK_INT = 60 * 1000, MK_CAP = 30, SHELF_INT = 5 * 60 * 1000;   // 貨架每 5 分鐘重新上架
const EXCH = [["lucky",60],["variant",100],["gamble",150],["super",150],["gold",400],["legend",1500]];
const SHELF_POOL = () => ["basic","basic","basic", ...THEMES, ...THEMES, "critter","critter","slime","mini","africa"];
const SHELF_RARE = ["lucky","variant","super"];   // 每次貨架有 15% 機率出現 1 格稀有包（黃金包、傳說包不會上架）

/* 等級禮包：Lv30 起，每升 10 級可以領 1 個黃金包（可以囤著，按住按鈕領取） */
const LVG_START = 30, LVG_STEP = 10, LVG_PACK = "gold", HOLD_MS = 650;
function lvGiftTotal(){ return S.lv >= LVG_START ? Math.floor((S.lv - LVG_START) / LVG_STEP) + 1 : 0; }
function lvGiftAvail(){ return Math.max(0, lvGiftTotal() - (S.lvGift || 0)); }
function claimLvGift(){
  if(lvGiftAvail() <= 0) return; S.lvGift = (S.lvGift || 0) + 1; S.packs[LVG_PACK] = (S.packs[LVG_PACK] || 0) + 1; dAdd("market", 1);
  save(); SFX.coin(); vib(40); toast(`獲得 ${PACKS[LVG_PACK].n} ×1`); refresh();
}
function renderLvGift(){
  const box = $("m-lvgift"); if(!box) return;
  if(!box.dataset.built){
    box.dataset.built = 1;
    box.innerHTML = `<div id="lg-p"></div><div class="grow"><h3>${PACKS[LVG_PACK].n}<small id="lg-n"></small></h3><p id="lg-t"></p><button class="pbtn gold hold" type="button" id="lg-b"><i></i><span>長按領取</span></button></div>`;
    $("lg-p").appendChild(packEl(LVG_PACK, 84));
    const b = $("lg-b"); let timer = null, t0 = 0, raf = 0;
    const stop = () => { clearTimeout(timer); cancelAnimationFrame(raf); b.style.setProperty("--p", "0%"); b.classList.remove("holding"); };
    const tick = () => { const p = Math.min(1, (Date.now() - t0) / HOLD_MS); b.style.setProperty("--p", p * 100 + "%"); if(p < 1) raf = requestAnimationFrame(tick); };
    b.addEventListener("pointerdown", ev => { if(b.disabled || ev.button > 0) return; ev.preventDefault(); b.classList.add("holding"); t0 = Date.now(); tick(); timer = setTimeout(() => { stop(); claimLvGift(); }, HOLD_MS); });
    ["pointerup","pointerleave","pointercancel"].forEach(n => b.addEventListener(n, stop));
    b.addEventListener("contextmenu", ev => ev.preventDefault());
    b.addEventListener("keydown", ev => { if((ev.key === "Enter" || ev.key === " ") && !b.disabled){ ev.preventDefault(); claimLvGift(); } });
  }
  const av = lvGiftAvail(), next = S.lv < LVG_START ? LVG_START : LVG_START + lvGiftTotal() * LVG_STEP;
  $("lg-n").textContent = av ? "待領 " + av : "";
  $("lg-t").textContent = av ? `Lv${LVG_START} 起，每升 ${LVG_STEP} 級可免費領 1 個` : `再升到 Lv${next} 可免費領取（現在 Lv${S.lv}）`;
  const b = $("lg-b"); b.disabled = !av; b.querySelector("span").textContent = av ? "長按領取" : "尚未解鎖";
}
const DARK_SHELF = ["gold","super","boss","legend","space","variant","night","gamble","ancient"];

function mkTick(){ const now = Date.now(), m = S.mk; if(m.stock >= MK_CAP){ m.t = now; return; } const n = Math.floor((now - m.t) / MK_INT); if(n > 0){ m.stock = Math.min(MK_CAP, m.stock + n); m.t = m.stock >= MK_CAP ? now : m.t + n * MK_INT; } }
function shelf(){
  const slot = Math.floor(Date.now() / SHELF_INT);
  if(S.shelf) S.shelf.items = S.shelf.items.filter(x => PACKS[x.k]);
  if(!S.shelf || S.shelf.slot !== slot){
    const r = rng(slot ^ +S.uid), pool = SHELF_POOL(), items = [];
    while(items.length < 6){ const k = pool[Math.floor(r() * pool.length)]; if(!items.includes(k) || r() < .15) items.push(k); }
    if(r() < .15) items[Math.floor(r() * 6)] = SHELF_RARE[Math.floor(r() * SHELF_RARE.length)];
    S.shelf = { slot, items:items.map(k => ({ k, got:0 })) };
  }
  return S.shelf;
}

function renderMkt(){
  mkTick(); renderLvGift(); const fr = $("m-free");
  if(!fr.dataset.built){
    fr.innerHTML = `<div id="mf-p"></div><div class="grow"><h3>基礎包<small id="mf-s"></small></h3><p>每 1 分鐘補充 1 包 · <span id="mf-t"></span></p><button class="pbtn dark" type="button" id="mf-b">免費領取</button></div>`;
    $("mf-p").appendChild(packEl("basic", 84)); $("mf-b").addEventListener("click", claimFree); fr.dataset.built = 1;
  }
  $("mf-s").textContent = "×" + S.mk.stock; $("mf-b").disabled = S.mk.stock <= 0; $("mf-b").textContent = S.mk.stock > 0 ? "免費領取" : "已領取";
  $("mf-t").innerHTML = S.mk.stock >= MK_CAP ? "已滿" : `下一包 <b>${hms(MK_INT - (Date.now() - S.mk.t))}</b>`;
  const sf = shelf(); $("m-reset").textContent = hms((sf.slot + 1) * SHELF_INT - Date.now());
  const box = $("m-shelf"), sig = sf.slot + ":" + sf.items.map(x => x.got).join("");
  if(box.dataset.sig !== sig){
    box.dataset.sig = sig; box.innerHTML = "";
    sf.items.forEach(it => {
      const P = PACKS[it.k], d = document.createElement("div");
      d.className = "sh" + (DARK_SHELF.includes(it.k) ? " dk" : "") + (it.got ? " done" : ""); d.style.cssText = `--c1:${P.c[0]};--c2:${P.c[1]}`;
      d.appendChild(packEl(it.k, 70));
      d.insertAdjacentHTML("beforeend", `<b>${P.n}</b><button class="pbtn ${it.got ? "" : "gold"}" type="button" ${it.got ? "disabled" : ""}>${it.got ? "已領取" : "領取"}</button>`);
      d.querySelector("button").addEventListener("click", () => { if(it.got) return; it.got = 1; S.packs[it.k] = (S.packs[it.k] || 0) + 1; dAdd("market", 1); save(); SFX.coin(); toast(`獲得 ${P.n} ×1`); refresh(); });
      box.appendChild(d);
    });
  }
  const fate = $("m-fate");
  if(!fate.dataset.built){
    fate.dataset.built = 1;
    ["rebirth","past"].forEach(k => {
      const d = document.createElement("div"); d.className = "panel exch"; d.appendChild(packEl(k, 44, "∞"));
      d.insertAdjacentHTML("beforeend", `<div class="grow"><b>${PACKS[k].n}</b><p>${PACKS[k].d}</p></div><button class="pbtn dark" type="button">輸入名字</button>`);
      d.querySelector("button").addEventListener("click", () => fateSheet(k)); fate.appendChild(d);
    });
  }
  $("m-dust").textContent = S.dust;
  const ex = $("m-exch");
  if(ex.dataset.d !== String(S.dust)){
    ex.dataset.d = S.dust; ex.innerHTML = "";
    EXCH.forEach(([k, cost]) => {
      const d = document.createElement("div"); d.className = "panel exch"; d.appendChild(packEl(k, 44));
      d.insertAdjacentHTML("beforeend", `<div class="grow"><b>${PACKS[k].n}</b><p>${PACKS[k].d}</p></div><button class="pbtn gold" type="button" ${S.dust < cost ? "disabled" : ""}>${cost} 碎片</button>`);
      d.querySelector("button").addEventListener("click", () => { if(S.dust < cost) return; S.dust -= cost; S.packs[k] = (S.packs[k] || 0) + 1; save(); SFX.coin(); toast(`兌換 ${PACKS[k].n} ×1`); refresh(); });
      ex.appendChild(d);
    });
  }
}
function claimFree(){ mkTick(); if(S.mk.stock <= 0) return; if(S.mk.stock >= MK_CAP) S.mk.t = Date.now(); S.mk.stock--; S.packs.basic = (S.packs.basic || 0) + 1; dAdd("market", 1); save(); SFX.coin(); toast("領取基礎包 ×1"); refresh(); }
