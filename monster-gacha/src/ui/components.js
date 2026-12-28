/* =========================================================
   共用介面元件：圖示、小卡、卡包、底部彈窗
   ========================================================= */
const IC = {
  heart:'<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 21s-7.5-4.6-9.5-9.2C1 8.3 3.3 5 6.6 5c2 0 3.4 1.1 4.4 2.5C12 6.1 13.4 5 15.4 5 18.7 5 21 8.3 19.5 11.8 17.5 16.4 12 21 12 21z"/></svg>',
  snd:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 9h4l5-4v14l-5-4H4zM16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/></svg>',
  mute:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 9h4l5-4v14l-5-4H4zM17 9l5 6M22 9l-5 6"/></svg>',
  moon:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/></svg>',
  sun:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>'
};

/* 小卡 */
function cardEl(card, o = {}){
  const e = ce(card), m = e.m, sil = o.sil;
  const d = document.createElement("div"); d.className = "mc " + (sil ? "lock" : e.r) + (o.mini ? " mini" : "") + (o.tiny ? " tiny" : "");
  const art = document.createElement("div"); art.className = "art"; art.appendChild(scene(card, sil));
  const fm = e.v.id !== "base" ? `<span class="fm ${e.v.id}">${e.v.label}</span>` : "";
  art.insertAdjacentHTML("beforeend", sil ? `<span class="pill ${e.r}">${e.r}</span>${fm}`
    : `<span class="no">NO. ${card.no}</span><span class="pill ${e.r}">${e.r} ${info(card).pw}</span>${fm}` + (rIdx(e.r) >= 2 ? '<i class="holo"></i>' : ""));
  d.appendChild(art);
  const inf = document.createElement("div"); inf.className = "info";
  inf.innerHTML = sil ? `<b>？？？</b><small>${esc(m.g)} · ${esc(place(m))}</small>`
    : `<b>${esc(entryName(e))}</b><small>${o.count ? ("×" + o.count + " · ") : ""}${esc(m.g)} · ${esc(place(m))}</small>`
      + (o.heart ? `<button type="button" class="heart${card.f ? " on" : ""}" aria-label="收藏">${IC.heart}</button>` : "");
  d.appendChild(inf);
  const h = inf.querySelector(".heart");
  if(h) h.addEventListener("click", ev => { ev.stopPropagation(); toggleFav(card); h.classList.toggle("on", !!card.f); });
  if(o.onClick) d.addEventListener("click", o.onClick);
  else if(!sil && o.click !== false) d.addEventListener("click", () => showDetail(card, o.ro ? { ro:1, owner:o.owner } : {}));
  return d;
}
/* 某個圖鑑條目的剪影卡（還沒收集到） */
function ghostCard(e){ return { m:e.m.id, v:e.v.id, sd:hnum(e.key), no:"" }; }

/* 卡包 */
function rsList(def){ const r = rateTable(def, 1); return ORDER.filter(k => r[k] > 0); }
function packEl(key, w, qtyTxt){
  const P = PACKS[key], d = document.createElement("div");
  d.className = "pack" + (P.look ? " " + P.look : ""); d.style.cssText = `--w:${w}px;--c1:${P.c[0]};--c2:${P.c[1]}`;
  d.innerHTML = `<div class="cr t"></div><div class="bd"><i class="pat"></i><div class="emb"></div><div class="lab">${P.n}</div><div class="qty">${qtyTxt || cardsText(P).replace(" ", "")}</div><div class="rs">${rsList(P).map(k => `<i class="${k}">${k}</i>`).join("")}</div><i class="sheen"></i><i class="shade"></i></div><div class="cr b"></div>`;
  const e = EI[(P.ic || "dq-slime") + "|" + (P.icv || "base")] || ENTRIES[0];
  d.querySelector(".emb").appendChild(entryCanvas(e));
  return d;
}
function rewardRow(box, rw, w = 60){
  for(const k in rw){ const d = document.createElement("div"); d.appendChild(packEl(k, w, "×" + rw[k])); d.insertAdjacentHTML("beforeend", `<div style="margin-top:4px">${PACKS[k].n} ×${rw[k]}</div>`); box.appendChild(d); }
}

/* 底部彈窗 */
function openSheet(html){ const sh = $("sheet"); sh.innerHTML = html; $("mask").classList.add("on"); sh.scrollTop = 0; wireClose(sh); return sh; }
function closeSheet(){ $("mask").classList.remove("on"); }
function sheetHd(t, close = true){ return `<div class="hd"><h2>${t}</h2>${close ? '<button class="obtn" type="button" data-x style="margin-left:auto;order:2;padding:6px 14px">關閉</button>' : ""}</div>`; }
function wireClose(sh){ sh.querySelectorAll("[data-x]").forEach(b => b.addEventListener("click", closeSheet)); }
$("mask").addEventListener("click", e => { if(e.target.id === "mask") closeSheet(); });

function toggleFav(card){ card.f = card.f ? 0 : 1; if(card.f) dAdd("fav", 1); SFX.tap(); save(); refreshLite(); }
