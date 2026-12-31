import { S, save } from "../core/state.js";
import { $, rng, toast, today } from "../core/util.js";
import { THEMES } from "../core/gacha.js";
import { openSheet, sheetHd } from "./components.js";
import { PACKS } from "../data/registry.js";
import { SFX } from "../core/audio.js";
import { refresh } from "../main.js";

/* =========================================================
   每日任務：每天 00:00 換一批，每項可刷新兩次
   rw:["T",1] 代表送一個主題包（每天輪流）
   ⚠ 新任務請加在最後面
   ========================================================= */
export const TASKS = [
  { k:"open",    n:3,  d:"開啟 3 包",            lv:"e", rw:["basic",1] },
  { k:"market",  n:1,  d:"在市場領取 1 次",      lv:"e", rw:["basic",1] },
  { k:"fav",     n:1,  d:"收藏 1 張卡",          lv:"e", rw:["basic",1] },
  { k:"smelt",   n:5,  d:"熔煉 5 張卡",          lv:"e", rw:["basic",2] },
  { k:"open",    n:8,  d:"開啟 8 包",            lv:"m", rw:["T",1] },
  { k:"theme",   n:2,  d:"開啟 2 個主題包",      lv:"m", rw:["lucky",1] },
  { k:"critter", n:3,  d:"抽到 3 隻小動物",      lv:"m", rw:["critter",1] },
  { k:"sr",      n:2,  d:"開出 2 張 SR 以上",    lv:"m", rw:["T",1] },
  { k:"share",   n:1,  d:"分享 1 張卡或名片",    lv:"m", rw:["lucky",1] },
  { k:"open",    n:14, d:"開啟 14 包",           lv:"h", rw:["lucky",1] },
  { k:"ssr",     n:1,  d:"開出 1 張 SSR 以上",   lv:"h", rw:["lucky",1] },
  { k:"boss",    n:2,  d:"抽到 2 隻頭目",        lv:"h", rw:["boss",1] },
  { k:"form",    n:3,  d:"抽到 3 張特殊形態",    lv:"m", rw:["variant",1] },
  { k:"fate",    n:1,  d:"在命運之輪測 1 個名字", lv:"e", rw:["twin",1] },
  { k:"duel",    n:2,  d:"完成 2 場對戰",        lv:"e", rw:["basic",2] },
  { k:"duelwin", n:2,  d:"對戰勝利 2 場",        lv:"m", rw:["lucky",1] }
];
export function daily(){
  if(!S.daily || S.daily.date !== today()){
    const r = rng(+today().replace(/-/g, "") ^ +S.uid);
    const pick = (lv, n) => { const p = TASKS.map((t, i) => i).filter(i => TASKS[i].lv === lv), out = []; while(out.length < n && p.length) out.push(p.splice(Math.floor(r() * p.length), 1)[0]); return out; };
    S.daily = { date:today(), p:{}, list:[...pick("e",2), ...pick("m",2), ...pick("h",1)].map(i => ({ i, done:0, rf:2 })) };
  }
  return S.daily;
}
export function dAdd(k, n){ const d = daily(); d.p[k] = (d.p[k] || 0) + n; S.tot = S.tot || {}; S.tot[k] = (S.tot[k] || 0) + n; }   // 每日進度 + 累計（獎盃用）
export function taskReady(x){ const t = TASKS[x.i]; return !x.done && (daily().p[t.k] || 0) >= t.n; }
export function rwKey(t, salt){ return t.rw[0] === "T" ? THEMES[(salt + S.lv) % THEMES.length] : t.rw[0]; }

export function showDaily(){
  const d = daily();
  openSheet(sheetHd("每日任務") + `<p class="muted" style="margin-bottom:12px">${d.date} · 00:00 更新 · 每項可刷新兩次</p><div id="dl"></div>`);
  d.list.forEach((x, i) => {
    const t = TASKS[x.i], v = Math.min(d.p[t.k] || 0, t.n), ready = taskReady(x), rk = rwKey(t, i);
    const el = document.createElement("div"); el.className = "task";
    el.innerHTML = `<div class="grow"><span class="tag ${t.lv}">${{ e:"簡單", m:"普通", h:"困難" }[t.lv]}</span><div class="goal">${t.d}<span>${v} / ${t.n}</span></div><div class="bar"><i style="width:${v / t.n * 100}%"></i></div><div class="rw">${PACKS[rk].n}（${PACKS[rk].cards || 3} 張裝）×${t.rw[1]}</div></div>
      <div class="btns"><button class="pbtn ${ready ? "gold" : ""}" type="button" data-c ${ready ? "" : "disabled"}>${x.done ? "已領" : "領獎"}</button><button class="obtn" type="button" data-r ${x.done || x.rf <= 0 ? "disabled" : ""}>刷新（${x.rf}）</button></div>`;
    el.querySelector("[data-c]").addEventListener("click", () => { if(!taskReady(x)) return; x.done = 1; S.tot.dclaim = (S.tot.dclaim || 0) + 1; S.packs[rk] = (S.packs[rk] || 0) + t.rw[1]; save(); SFX.coin(); toast(`獲得 ${PACKS[rk].n} ×${t.rw[1]}`); refresh(); showDaily(); });
    el.querySelector("[data-r]").addEventListener("click", () => {
      if(x.done || x.rf <= 0) return; const used = new Set(d.list.map(y => y.i));
      const pool = TASKS.map((tt, j) => j).filter(j => TASKS[j].lv === t.lv && !used.has(j));
      if(!pool.length){ toast("沒有其他同難度的任務了"); return; }
      x.i = pool[Math.floor(Math.random() * pool.length)]; x.rf--; save(); SFX.tap(); showDaily();
    });
    $("dl").appendChild(el);
  });
}
$("sd-daily").addEventListener("click", showDaily);
