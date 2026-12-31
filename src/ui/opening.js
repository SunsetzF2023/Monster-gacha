import { S } from "../core/state.js";
import { $, fmt, sleep, toast } from "../core/util.js";
import { PACKS } from "../data/registry.js";
import { SFX, vib } from "../core/audio.js";
import { OPEN_MAX, XP, XP_NAME, baseRates, openPacks, pendingLv } from "../core/gacha.js";
import { ORDER, RCOL, ce, rBlank, rIdx } from "../core/catalog.js";
import { info } from "../core/stats.js";
import { refresh } from "../main.js";
import { cardEl, openSheet, packEl, rewardRow, sheetHd } from "./components.js";
import { showDetail } from "./detail.js";
import { fateLine, fateOpts, fateSheet, shareFate } from "./fate.js";
import { playLevelUps } from "./lvup.js";
import { autoSmeltNow } from "./dex.js";

/* =========================================================
   開包演出：蓄力 → 撕開 → 發牌 → 翻牌 → 傳說降臨 → 升級
   ========================================================= */
export const DEAL_FLIP_MAX = 50, DEAL_SUMMARY_SHOW = 36;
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
  const oldSum = $("o-sum"); if(oldSum) oldSum.remove();
  $("opk").className = "opk"; $("opk").style.display = ""; $("o-slots").innerHTML = ""; $("o-slots").className = "slots"; $("o-btns").innerHTML = ""; $("o-skip").style.display = "";
  $("open").classList.toggle("fate", !!(OP && OP.fate)); $("open").classList.add("on"); $("open").scrollTop = 0;
}

export function clearRitual(){
  const cv = $("o-ritual");
  if(cv){
    if(cv._raf) cancelAnimationFrame(cv._raf);
    if(cv._timer) clearTimeout(cv._timer);
    const done = cv._done; cv._done = null;
    cv.remove();
    if(done) done();
  }
}

/* 召喚儀式：召喚師小人聚集刻畫傳送門 → 流星雨降落並依最高稀有度變色 → 閃現出卡（輕量 60fps + 必完保底） */
export function playSummonRitual(best, op){
  if(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return Promise.resolve();
  return new Promise(res => {
    clearRitual();
    const host = $("open"); if(!host){ res(); return; }
    let settled = false;
    const finish = () => {
      if(settled) return; settled = true;
      if(cv._raf) cancelAnimationFrame(cv._raf);
      if(cv._timer) clearTimeout(cv._timer);
      cv._done = null;
      if(cv.parentNode) cv.remove();
      res();
    };
    const cv = document.createElement("canvas");
    cv.id = "o-ritual"; cv.className = "ritual-cv"; cv._done = finish;
    const dpr = window.innerWidth <= 520 ? 1 : Math.min(1.5, window.devicePixelRatio || 1);
    const W = Math.min(440, window.innerWidth), H = window.innerHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    host.appendChild(cv);
    const ctx = cv.getContext("2d");
    if(!ctx){ finish(); return; }
    ctx.scale(dpr, dpr);

    const cx = W / 2, cy = H * 0.46;
    const rarKey = ORDER[best] || "N";
    const PAL = {
      N:["#9ec5ff","#e6f0ff"], R:["#4ea2ff","#bfe0ff"], SR:["#4ade80","#d1fae5"],
      SSR:["#fbbf24","#fef3c7"], E:["#c084fc","#f3e8ff"], L:["#ff6bb0","#ffe4f2"],
      UR:["#ff6b9d","#5cc8ff","#ffe66b"], M:["#ff3b2f","#ffb347"]
    }[rarKey] || ["#9ec5ff","#ffffff"];
    const mainCol = PAL[0], glowCol = PAL[1] || "#ffffff";
    const isRainbow = rarKey === "UR";

    /* 6 位圍繞傳送門的像素召喚師小人 */
    const summoners = Array.from({ length:6 }, (_, i) => ({
      ang: (Math.PI * 2 * i / 6) - Math.PI / 2,
      phase: i * 0.9
    }));
    /* 18 道流星（無逐幀漸層分配，手機零卡頓） */
    const meteors = Array.from({ length:18 }, (_, i) => ({
      x0: W * (0.12 + Math.random() * 1.08),
      y0: -30 - Math.random() * H * 0.4,
      len: 44 + Math.random() * 68,
      spd: 0.8 + Math.random() * 0.65,
      delay: 0.3 + Math.random() * 0.32,
      w: i === 0 ? 5 : 1.8 + Math.random() * 2,
      hero: i === 0,
      hue: i * 52
    }));
    const stars = Array.from({ length:22 }, () => ({ x:Math.random() * W, y:Math.random() * H, r:1 + Math.random() * 1.5, p:Math.random() * 6 }));

    const drawChibi = (x, y, col, bob) => {
      const yy = y + bob;
      ctx.fillStyle = "rgba(0,0,0,.4)"; ctx.fillRect(x - 7, yy + 11, 14, 4);
      ctx.fillStyle = "#2b2248"; ctx.fillRect(x - 6, yy - 2, 12, 14);
      ctx.fillStyle = col; ctx.fillRect(x - 4, yy, 8, 3);
      ctx.fillStyle = "#3c2f66"; ctx.fillRect(x - 7, yy - 12, 14, 10);
      ctx.fillStyle = "#ffe8a3"; ctx.fillRect(x - 4, yy - 8, 2.5, 2.5); ctx.fillRect(x + 1.5, yy - 8, 2.5, 2.5);
      ctx.fillStyle = "#d8b46a"; ctx.fillRect(x + 8, yy - 14, 2.5, 26);
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x + 9.2, yy - 16, 4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(x + 9.2, yy - 16, 1.8, 0, Math.PI * 2); ctx.fill();
    };

    const DUR = 1050, t0 = performance.now();
    let meteorSfx = false, flashSfx = false;
    cv._timer = setTimeout(finish, DUR + 450);

    const step = now => {
      try{
        if(settled || OP !== op || op.skip){ finish(); return; }
        const p = Math.min(1, (now - t0) / DUR);
        ctx.clearRect(0, 0, W, H);

        /* 深空星幕 */
        const bgA = p < 0.84 ? Math.min(0.9, p * 4.5) : Math.max(0, (1 - p) / 0.16);
        ctx.fillStyle = `rgba(9, 6, 22, ${bgA})`;
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = "#ffffff";
        for(let i = 0; i < stars.length; i++){
          const s = stars[i];
          ctx.globalAlpha = (0.22 + 0.55 * Math.abs(Math.sin(p * 7 + s.p))) * bgA;
          ctx.fillRect(s.x, s.y, s.r, s.r);
        }

        /* 階段 1：傳送門旋轉刻畫 + 召喚師小人聚集施法 */
        const portalP = Math.min(1, p / 0.4);
        const shiftP = Math.max(0, Math.min(1, (p - 0.48) / 0.18));
        const activeCol = shiftP > 0.3 ? (isRainbow ? `hsl(${(now * 0.45) % 360}, 92%, 68%)` : mainCol) : "#7fd8ff";
        const portalR = (50 + portalP * 46) * (p > 0.8 ? 1 + (p - 0.8) * 2.8 : 1);

        /* 輕量三層同心光暈（不逐幀分配 RadialGradient） */
        ctx.fillStyle = activeCol;
        ctx.globalAlpha = bgA * portalP * 0.16;
        ctx.beginPath(); ctx.arc(cx, cy, portalR * 1.45, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = bgA * portalP * 0.32;
        ctx.beginPath(); ctx.arc(cx, cy, portalR * 0.95, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.globalAlpha = bgA * portalP * 0.52;
        ctx.beginPath(); ctx.arc(cx, cy, portalR * 0.42, 0, Math.PI * 2); ctx.fill();

        /* 旋轉魔法陣與六芒星 */
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(p * 4.2);
        ctx.strokeStyle = activeCol; ctx.lineWidth = 2.4; ctx.globalAlpha = bgA * portalP * 0.88;
        ctx.beginPath(); ctx.arc(0, 0, portalR, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.arc(0, 0, portalR * 0.74, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath();
        for(let i = 0; i < 6; i++){
          const a1 = Math.PI * 2 * i / 6, a2 = Math.PI * 2 * ((i + 2) % 6) / 6;
          ctx.moveTo(Math.cos(a1) * portalR * 0.92, Math.sin(a1) * portalR * 0.92);
          ctx.lineTo(Math.cos(a2) * portalR * 0.92, Math.sin(a2) * portalR * 0.92);
        }
        ctx.globalAlpha = bgA * portalP * 0.65; ctx.stroke();
        ctx.restore();

        /* 6 名召喚師小人聚集並射出刻畫光束 */
        if(p < 0.84){
          const gather = 1 - Math.pow(1 - Math.min(1, p / 0.34), 3);
          const dist = 160 - gather * 40;
          ctx.strokeStyle = activeCol; ctx.lineWidth = 2;
          for(let i = 0; i < summoners.length; i++){
            const sm = summoners[i], a = sm.ang + p * 0.55;
            const sx = cx + Math.cos(a) * dist, sy = cy + Math.sin(a) * dist * 0.86;
            ctx.globalAlpha = bgA * gather * 0.68;
            ctx.beginPath(); ctx.moveTo(sx + 9, sy - 16); ctx.lineTo(cx, cy); ctx.stroke();
            ctx.globalAlpha = bgA;
            drawChibi(sx, sy, activeCol, Math.sin(p * 16 + sm.phase) * 2.4);
          }
        }

        /* 階段 2：流星雨傾瀉降落 */
        if(p > 0.3){
          if(!meteorSfx){ meteorSfx = true; SFX.tear(); }
          ctx.lineCap = "round";
          for(let i = 0; i < meteors.length; i++){
            const m = meteors[i], mp = (p - m.delay) / (0.46 / m.spd);
            if(mp <= 0 || mp >= 1.15) continue;
            const mx = m.hero ? cx + (W * 0.52) * (1 - mp) : m.x0 - mp * W * 0.85;
            const my = m.hero ? cy - (H * 0.5) * (1 - mp) : m.y0 + mp * H * 0.95;
            const dx = m.hero ? (W * 0.52) : W * 0.85, dy = m.hero ? (H * 0.5) : H * 0.95;
            const mag = Math.hypot(dx, dy) || 1, ux = dx / mag, uy = dy / mag;
            const tx = mx + ux * m.len, ty = my - uy * m.len;
            const mCol = (mp > 0.22 && best >= 2) ? (isRainbow ? `hsl(${(m.hue + now * 0.5) % 360}, 95%, 68%)` : mainCol) : "#8ad4ff";
            ctx.globalAlpha = 0.55; ctx.strokeStyle = mCol; ctx.lineWidth = m.w * 1.45;
            ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(tx, ty); ctx.stroke();
            ctx.globalAlpha = 0.95; ctx.strokeStyle = "#ffffff"; ctx.lineWidth = m.w * 0.55;
            ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(mx + ux * m.len * 0.42, my - uy * m.len * 0.42); ctx.stroke();
            ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(mx, my, m.w * 0.8, 0, Math.PI * 2); ctx.fill();
          }
        }

        /* 階段 3：傳送門爆裂與全螢幕強光閃現 */
        if(p > 0.76){
          if(!flashSfx){ flashSfx = true; SFX.reveal(rarKey); if(best >= 3) vib([40, 30, 80]); }
          const fp = (p - 0.76) / 0.24;
          const ringR = fp * Math.max(W, H) * 0.82;
          ctx.strokeStyle = glowCol; ctx.lineWidth = 7 * (1 - fp); ctx.globalAlpha = 1 - fp;
          ctx.beginPath(); ctx.arc(cx, cy, ringR, 0, Math.PI * 2); ctx.stroke();
          const flashA = fp < 0.45 ? fp / 0.45 : (1 - fp) / 0.55;
          ctx.globalAlpha = 1;
          ctx.fillStyle = best >= 3 ? `rgba(255, 248, 224, ${flashA * 0.94})` : `rgba(235, 245, 255, ${flashA * 0.88})`;
          ctx.fillRect(0, 0, W, H);
        }
        ctx.globalAlpha = 1;

        if(p < 1) cv._raf = requestAnimationFrame(step);
        else finish();
      }catch(e){ finish(); }
    };
    cv._raf = requestAnimationFrame(step);
  });
}

export async function tearOpen(){
  if(!OP || OP.stage !== 0) return; const op = OP; op.stage = 1;
  const opk = $("opk"); $("o-hint").textContent = op.best >= 3 ? "召喚師們感應到強大波動……" : op.best >= 2 ? "傳送門正在共鳴……" : "刻畫召喚法陣中……";
  SFX.charge(op.best); opk.classList.add("charge"); if(op.best >= 3) vib([30,40,30,40,60]);
  await sleep(420); if(OP !== op || op.skip) return;
  $("o-pack").querySelector(".pack").classList.add("torn"); SFX.tear();
  await sleep(180); if(OP !== op || op.skip) return;
  opk.classList.add("gone");
  await playSummonRitual(op.best, op);
  if(OP !== op || op.skip) return;
  opk.style.display = "none"; dealCards();
}

export function dealCards(){
  if(!OP) return;
  OP.stage = 2; const box = $("o-slots"), n = OP.all.length;
  box.innerHTML = "";
  const oldSum = $("o-sum"); if(oldSum) oldSum.remove();

  /* 大批量開包（超過 50 張卡，例如一次開 100~1000 包）：改用極速重點總結，避免一次建立數千張 canvas 導致手機卡死 */
  if(n > DEAL_FLIP_MAX){
    const byR = rBlank(); let newCnt = 0;
    OP.all.forEach(({ c, isNew }) => { const e = ce(c); byR[e.r]++; if(isNew) newCnt++; });
    const seenNew = new Set();
    let picks = OP.all.filter(({ c, isNew }) => {
      const e = ce(c);
      if(rIdx(e.r) >= 3) return true;
      if(isNew && !seenNew.has(e.key)){ seenNew.add(e.key); return true; }
      return false;
    }).sort((a, b) => rIdx(ce(b.c).r) - rIdx(ce(a.c).r) || info(b.c).pw - info(a.c).pw);
    if(picks.length < 12){
      const used = new Set(picks.map(x => x.c));
      const extra = OP.all.filter(x => !used.has(x.c)).sort((a, b) => rIdx(ce(b.c).r) - rIdx(ce(a.c).r) || info(b.c).pw - info(a.c).pw);
      picks = picks.concat(extra.slice(0, 12 - picks.length));
    }
    const shown = picks.slice(0, DEAL_SUMMARY_SHOW);
    const ar = OP.autoSmelted ? { n:0, dust:0 } : autoSmeltNow();
    OP.autoSmelted = true;
    const sum = document.createElement("div"); sum.id = "o-sum"; sum.className = "o-sum";
    sum.innerHTML = `<div class="o-sum-r">${ORDER.map(r => `<div><span class="rbadge ${r}">${r}</span><b>${fmt(byR[r])}</b></div>`).join("")}</div>
      <p class="o-sum-note">共獲得 <b>${fmt(n)}</b> 張卡${newCnt ? ` · 新增圖鑑 <b>${fmt(newCnt)}</b> 種` : ""}（展示前 ${shown.length} 張重點卡，其餘已收入收藏）${ar.n ? `<br>🔥 自動熔煉 <b>${fmt(ar.n)}</b> 張重複卡，獲得 <b>+${fmt(ar.dust)}</b> 碎片` : ""}</p>`;
    box.parentNode.insertBefore(sum, box);
    box.className = "slots c3";
    $("o-hint").textContent = "點擊卡片查看詳情";
    shown.forEach(({ c, isNew }) => {
      const s = document.createElement("div"); s.className = "slot flip flat"; s._busy = 1; s._c = c;
      s.appendChild(cardEl(c, { mini:1, click:false }));
      if(isNew) s.insertAdjacentHTML("afterbegin", '<span class="newtag">NEW</span>');
      s.addEventListener("click", () => showDetail(c, {}));
      box.appendChild(s);
    });
    SFX.reveal(ORDER[OP.best] || "N");
    renderOpenBtns();
    return;
  }

  box.className = "slots " + (n === 1 ? "c1" : n === 2 ? "c2" : (n <= 6 || n === 9) ? "c3" : "c5");
  $("o-hint").textContent = n > 1 ? "點擊卡片翻開" : "點擊翻開";
  OP.all.forEach(({ c, isNew }, i) => {
    const e = ce(c), s = document.createElement("div"); s.className = "slot"; s.style.animationDelay = (Math.min(i, 12) * .04) + "s";
    const inn = document.createElement("div"); inn.className = "in";
    const ft = document.createElement("div"); ft.className = "ft"; ft.appendChild(cardEl(c, { mini: n > 1 && n <= 6, tiny: n > 6, click:false }));
    if(isNew) ft.insertAdjacentHTML("afterbegin", '<span class="newtag">NEW</span>');
    const bk = document.createElement("div"); bk.className = "bk";
    if(rIdx(e.r) >= 2){ bk.classList.add("g"); bk.style.setProperty("--gc", RCOL[e.r]); }
    inn.appendChild(ft); inn.appendChild(bk); s.appendChild(inn); s._c = c;
    s.addEventListener("click", () => { if(s.classList.contains("flip")){ showDetail(c, OP && OP.fate ? fateOpts(c) : {}); return; } reveal(s); });
    box.appendChild(s); if(i < 8) SFX.deal(i);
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
  await sleep(quick ? 90 : 200); if(!OP || OP.skip) return; SFX.reveal(e.r);
  const gives = !(OP && OP.fate);
  if(rIdx(e.r) >= 3) await legend(s._c); else if(gives) expPop(e.r);
  if(!quick) renderOpenBtns();
}
export async function revealAll(){
  if(revealing || !OP) return; revealing = true;
  const op = OP;
  for(const s of [...$("o-slots").children]){
    if(OP !== op || op.skip) break;
    if(!s.classList.contains("flip")){ await reveal(s, true); await sleep(45); }
  }
  revealing = false;
  if(OP === op) renderOpenBtns();
}
export function skipOpen(){
  if(!OP) return;
  OP.skip = true; revealing = false; clearRitual();
  if(OP.stage < 2){ $("opk").style.display = "none"; dealCards(); }
  const lg = $("legend"); if(lg.classList.contains("on")) lg.click();
  [...$("o-slots").children].forEach(s => { s._busy = 1; s.classList.add("flip"); });
  SFX.reveal(ORDER[OP.best] || "N");
  renderOpenBtns();
}
export function closeOpen(silent){
  clearRitual();
  const oldSum = $("o-sum"); if(oldSum) oldSum.remove();
  if(OP && !OP.autoSmelted && !OP.fate){
    OP.autoSmelted = true;
    const ar = autoSmeltNow();
    if(ar.n) toast(`🔥 自動熔煉 ${fmt(ar.n)} 張重複卡，+${fmt(ar.dust)} 碎片`);
  }
  $("open").classList.remove("on", "fate"); OP = null; revealing = false; refresh();
  if(silent !== true) setTimeout(playLevelUps, 120);
}

/* SSR / E / L / UR / M 全螢幕演出（各稀有度獨立特效） */
export function legend(card){
  return new Promise(res => {
    const e = ce(card), lg = $("legend");
    lg.className = "legend on " + e.r; lg.style.setProperty("--lc", RCOL[e.r]);
    $("lg-card").innerHTML = ""; $("lg-card").appendChild(cardEl(card, { click:false }));
    $("lg-r").textContent = e.r;
    { const x = $("lg-xp"); if(card.fate){ x.innerHTML = ""; x.classList.remove("go"); } else { x.style.setProperty("--xc", RCOL[e.r]); x.innerHTML = `<i></i>${XP_NAME[e.r]} <b>exp +${XP[e.r]}</b>`; x.classList.remove("go"); void x.offsetWidth; x.classList.add("go"); } }
    $("lg-t").textContent = { M:"神 話 降 臨", UR:"萬 中 無 一", L:"傳 說 降 臨", E:"史 詩 降 臨" }[e.r] || (e.m.k === "boss" ? "頭 目 降 臨" : "金 光 乍 現");
    lg.querySelectorAll(".pt,.lg-ring,.m-fx").forEach(p => p.remove());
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
