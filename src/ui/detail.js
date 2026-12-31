import { S } from "../core/state.js";
import { RCOL, ce, entryName, kindOf, ownedEntries, place, rIdx } from "../core/catalog.js";
import { FRAC, HS_KW_META, POPTXT, TRAIT_TL, fmtAge, fmtLeft, fmtSize, info, rankFrom, statTier, topLog } from "../core/stats.js";
import { $, esc, fmt, toast } from "../core/util.js";
import { IC, openSheet, sheetHd, smeltCards, toggleFav, vanishCards } from "./components.js";
import { fateBanner, fateSheet, shareFate } from "./fate.js";
import { DUST, speciesSheet } from "./dex.js";
import { scene } from "../core/pixel.js";
import { skillDesc, skillsOf } from "../data/skills.js";
import { refresh } from "../main.js";
import { addFriend, giftPick, shareCard } from "./social.js";
import { SFX } from "../core/audio.js";
import { closeOpen } from "./opening.js";
import { STATS, TRAITS } from "../data/flavor.js";

/* =========================================================
   卡片詳情頁：大卡、雷達圖、排名、特性、形態
   ========================================================= */
const showDetailHooks = [];
export function onShowDetail(fn){ showDetailHooks.push(fn); }
export function showDetail(card, o = {}){
  /* 這張卡已經被熔煉或送出了：只能看，不能再操作（防止重複熔煉、重複贈送） */
  if(!o.ro && !o.fate && card.u && !S.cards.some(c => c.u === card.u)) o = Object.assign({}, o, { ro:1, owner:"這張卡已經不在你的圖鑑裡了" });
  const e = ce(card), m = e.m, v = e.v, I = info(card), dt = $("detail");
  const own = ownedEntries(), got = m.forms.filter(f => own.has(f.key)).length;
  dt.innerHTML = `<div class="dtop"><button class="back" type="button" id="dt-back">← 返回</button>${o.ro ? "" : `<button class="hbtn${card.f ? " on" : ""}" type="button" id="dt-fav" aria-label="收藏">${IC.heart}</button>`}</div>
  ${o.owner ? `<div class="rohint">${esc(o.owner)}</div>` : ""}
  ${card.fate ? `<div class="dwrap" style="margin-bottom:12px">${fateBanner(card)}</div>` : ""}
  <div class="dwrap"><div class="halo ${e.r}"></div><div class="dcard ${e.r}" id="dcard"><i class="glare"></i>
    <div class="dart" id="dt-art"></div>
    <div class="dbody">
      <div class="dname"><span class="rbadge ${e.r}">${e.r}</span><b>${esc(entryName(e))}</b><em class="pw">${I.pw}</em></div>
      <div class="hs-bar">
        <span class="hs-pill cost">💎 ${I.hs.cost} 費</span>
        <span class="hs-pill atk">⚔️ ${I.hs.atk} 攻</span>
        <span class="hs-pill hp">❤️ ${I.hs.hp} 血</span>
        ${(I.hs.keywords || []).map(k => `<span class="hs-pill kw" title="${esc((HS_KW_META[k] && HS_KW_META[k].desc) || "")}">${(HS_KW_META[k] && HS_KW_META[k].ic) || ""} ${esc(k)}</span>`).join("")}
      </div>
      <div class="dmeta">戰力構成：物種基礎 ${I.breakdown.base} ${I.breakdown.variant >= 0 ? "+" : ""}${I.breakdown.variant} 形態 ${I.breakdown.iv >= 0 ? "+" : ""}${I.breakdown.iv} 個體值(IV) + ${I.breakdown.talent} 天賦</div>
      <div class="dmeta">《${esc(m.g)}》· 出沒於${esc(place(m))} · ${kindOf(m)} · ${v.label}形態<br>${I.sex} · 性格${I.pers} · 身長 ${fmtSize(I.size)}</div>
      ${o.ro ? "" : `<button class="formbtn" type="button" id="dt-forms">形態收集 ${got} / ${m.forms.length} ›</button>`}
      <div class="cells"><div><small>抽到時</small><b>${fmtAge(I.age)}</b></div><div><small>還能活</small><b>${fmtLeft(I.life - I.age)}</b></div><div><small>一生壽命</small><b>${fmtAge(I.life)}</b></div></div>
      <div class="lifebar"><i style="width:${I.age / I.life * 100}%;--p:${I.age / I.life * 100}%"></i></div>
      <p class="dmeta" style="margin-top:6px">${esc(m.d)}</p>
      <div class="wish"><small>自我介紹</small><p>${esc(I.intro)}</p></div>
      <div class="wish"><small>此刻的心聲</small><p>「${esc(I.quote)}」</p></div>
      <div class="radar" id="dt-radar"></div>
      <div class="trs"><small>特性</small><div class="tgrid" id="dt-tr"></div></div>
      <div class="trs"><small>戰鬥技能</small><div class="skl" id="dt-sk"></div></div>
      ${card.from ? `<div class="from">🎁 來自 ${esc(card.from)} 的禮物</div>` : ""}
    </div></div></div>
  ${o.fate ? `<div class="dacts"><button class="pbtn gold" type="button" id="dt-fs">分享命運</button><button class="obtn" type="button" id="dt-fa">換個名字</button></div>`
    : o.ro ? (o.add ? `<div class="dacts"><button class="pbtn gold" type="button" id="dt-add">加為好友</button></div>` : "")
    : `<div class="dacts"><button class="obtn" type="button" id="dt-share">分享</button><button class="obtn" type="button" id="dt-gift">贈送好友</button><button class="obtn" type="button" id="dt-smelt">熔煉 +${DUST[e.r]}</button></div>`}`;
  const art = $("dt-art"); art.appendChild(scene(card));
  art.insertAdjacentHTML("beforeend", `<span class="no">NO. ${card.no}</span>` + (rIdx(e.r) >= 2 ? '<i class="holo"></i>' : ""));
  radar($("dt-radar"), I.st, card);
  /* 戰鬥技能：普攻、物種技、形態技、必殺（說明由效果自動產生） */
  $("dt-sk").innerHTML = skillsOf(card).map(k => `<div class="sk${k.ult ? " ult" : ""}"><div class="sn"><b>${esc(k.n)}</b><span>${k.basic ? "0 AP · 回 +1" : k.ult ? k.cost + " AP · 一場 1 次" : k.cost + " AP"}</span></div><p>${esc(skillDesc(k))}</p></div>`).join("");
  const tr = $("dt-tr"); I.traits.slice(0, 3).forEach(t => tr.appendChild(traitChip(t)));
  if(I.traits.length > 3){ const b = document.createElement("button"); b.type = "button"; b.className = "tchip more"; b.innerHTML = `查看更多 <i>${I.traits.length}</i>`; b.addEventListener("click", () => traitsSheet(card)); tr.appendChild(b); }
  dt.classList.add("on"); dt.scrollTop = 0;
  showDetailHooks.forEach(fn => { try{ fn(card, o); }catch(e){} });

  $("dt-back").addEventListener("click", () => { dt.classList.remove("on"); refresh(); });
  const fv = $("dt-fav"); if(fv) fv.addEventListener("click", () => { toggleFav(card); fv.classList.toggle("on", !!card.f); });
  const fb = $("dt-forms"); if(fb) fb.addEventListener("click", () => speciesSheet(m));
  const sh = $("dt-share"); if(sh) sh.addEventListener("click", () => shareCard(card));
  const gf = $("dt-gift"); if(gf) gf.addEventListener("click", () => giftPick(card));
  const sm = $("dt-smelt"); if(sm) sm.addEventListener("click", () => {
    if(sm.disabled) return;
    const live = S.cards.find(c => c.u === card.u);
    if(!live){ toast("這張卡已經不在了"); dt.classList.remove("on"); refresh(); return; }
    if(live.f){ toast("已收藏的卡不能熔煉"); return; }
    if(!confirm(`熔煉「${entryName(e)}」得到 ${DUST[e.r]} 碎片？`)) return;
    sm.disabled = true;
    const r = smeltCards([live]);                       // 只有真的從圖鑑移除了，才會給碎片
    if(!r.n){ toast("這張卡已經不在了"); return; }
    SFX.melt(); dt.classList.remove("on"); toast("+" + r.dust + " 碎片");
    setTimeout(() => vanishCards(r.ids), 160);          // 翻牌頁面裡的那張卡化成光點消失
    refresh();
  });
  const fs = $("dt-fs"); if(fs) fs.addEventListener("click", () => shareFate(card));
  const fa = $("dt-fa"); if(fa) fa.addEventListener("click", () => { dt.classList.remove("on"); if($("open").classList.contains("on")) closeOpen(true); fateSheet(card.fate.mode, ""); });
  const ad = $("dt-add"); if(ad) ad.addEventListener("click", () => { addFriend(o.add); dt.classList.remove("on"); });

  /* 手指移動時卡片傾斜 */
  const dc = $("dcard");
  dc.addEventListener("pointermove", ev => { const b = dc.getBoundingClientRect(), px = (ev.clientX - b.left) / b.width, py = (ev.clientY - b.top) / b.height; if(px < 0 || px > 1 || py < 0 || py > 1) return;
    dc.style.setProperty("--ry", ((px - .5) * 14) + "deg"); dc.style.setProperty("--rx", ((.5 - py) * 10) + "deg"); dc.style.setProperty("--mx", px * 100 + "%"); dc.style.setProperty("--my", py * 100 + "%"); });
  dc.addEventListener("pointerleave", () => { dc.style.setProperty("--rx", "0deg"); dc.style.setProperty("--ry", "0deg"); });
}

export function radar(box, st, card){
  const C = 100, Rr = 78, pt = (i, v) => { const a = -Math.PI / 2 + i * Math.PI / 3, k = Math.min(v, 200) / 200; return [C + Math.cos(a) * Rr * k, C + Math.sin(a) * Rr * k]; };
  let svg = `<svg viewBox="0 0 200 200">`;
  [.25,.5,.75,1].forEach(f => { svg += `<polygon points="${[0,1,2,3,4,5].map(i => pt(i, 200 * f).join(",")).join(" ")}" fill="${f === 1 ? "rgba(120,90,40,.06)" : "none"}" stroke="#c9b48a" stroke-width="${f === 1 ? 1.2 : .7}" opacity=".8"/>`; });
  [0,1,2,3,4,5].forEach(i => { const [a, b] = pt(i, 200); svg += `<line x1="${C}" y1="${C}" x2="${a}" y2="${b}" stroke="#c9b48a" stroke-width=".6" opacity=".7"/>`; });
  svg += `<polygon points="${st.map((v, i) => pt(i, v).join(",")).join(" ")}" fill="rgba(122,82,30,.18)" stroke="#7a521e" stroke-width="2" stroke-linejoin="round"/>`;
  st.forEach((v, i) => { const [a, b] = pt(i, v), t = statTier(v); svg += `<circle cx="${a}" cy="${b}" r="${t === "N" ? 3.5 : 5}" fill="${t === "N" ? "#7a521e" : RCOL[t]}" stroke="#fff" stroke-width="1.2"/>`; });
  box.innerHTML = svg + "</svg>";
  const pos = [[50,4],[88,24],[88,76],[50,96],[12,76],[12,24]];
  st.forEach((v, i) => {
    const t = statTier(v), b = document.createElement("button"); b.type = "button"; b.className = "rl " + t; b.style.left = pos[i][0] + "%"; b.style.top = pos[i][1] + "%";
    b.innerHTML = `<small>${STATS[i]}</small><b>${v}${t !== "N" ? `<span class="rbadge ${t}">${t}</span>` : ""}</b>`;
    b.addEventListener("click", () => statSheet(STATS[i], v, card.sd + i * 7919)); box.appendChild(b);
  });
}
export function statSheet(name, v, seed){
  const t = statTier(v), tl = topLog(v), rank = rankFrom(tl, seed), beat = (1 - Math.pow(10, tl)) * 100;
  openSheet(sheetHd(name) + `<div class="rankbox ${t}">${t !== "N" ? `<div class="rt"><span class="rbadge ${t}">${t}</span>全怪物排名前${FRAC[t]}分之一</div>` : `<div class="rt">普通水準</div>`}
    <div class="big">${v} 分</div><small>第 ${fmt(rank)} 名 / ${POPTXT} 隻</small></div><p class="muted" style="font-size:14px">超越了 ${beat >= 99.995 ? beat.toFixed(4) : beat.toFixed(2)}% 的怪物。</p>`);
  SFX.tap();
}
export function traitChip(t){ const b = document.createElement("button"); b.type = "button"; b.className = "tchip " + t.r; b.innerHTML = `<span class="fxd"></span><span class="rbadge">${t.r}</span>${TRAITS[t.t][0]}`; b.addEventListener("click", () => traitSheet(t)); return b; }
export function traitSheet(t){
  const T = TRAITS[t.t], tl = (TRAIT_TL[rIdx(t.r)] ?? TRAIT_TL[TRAIT_TL.length - 1]), rank = rankFrom(tl, t.s);
  openSheet(sheetHd(T[0]) + `<div class="rankbox ${t.r}"><div class="rt"><span class="rbadge ${t.r}">${t.r}</span>${t.r === "N" ? "常見特性" : `全怪物排名前${FRAC[t.r]}分之一`}</div>
    <div class="big">第 ${fmt(rank)} 名</div><small>${POPTXT} 隻</small></div><p style="font-size:14px">${T[1]}</p><div class="kv"><b>可體現於</b><span>${T[2]}</span></div>`);
  SFX.tap();
}
export function traitsSheet(card){ openSheet(sheetHd("特性") + `<div class="tgrid" id="ts-g"></div>`); info(card).traits.forEach(t => $("ts-g").appendChild(traitChip(t))); }
