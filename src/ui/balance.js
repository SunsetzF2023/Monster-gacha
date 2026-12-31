import { $, esc, hnum } from "../core/util.js";
import { EV_BADGES, EV_CHAOS_DAY, EV_CHAOS_HP, EV_GWAR_DAY, EV_NPC_GUILD, EV_WEEK_DAYS, evAva, evAvaEl, evBal, evBadge, evBig, evChaosState, evRpc, npcPick, showSummonerSheet } from "./events.js";
import { myTitle, npcTitle, snapTitle, ttlHtml } from "./titles.js";
import { avatarEntry, displayNameOf, ensureFriendsLoaded, friendMetaFor, friendNoteTag } from "./social.js";
import { ARX, arTeam } from "./arena.js";
import { Cloud } from "../core/cloud.js";
import { openSheet, sheetHd } from "./components.js";
import { S } from "../core/state.js";

/* =========================================================
   人機數值平衡（v36）：讓人機在各活動的成績，和真人玩家「真的打得到」的範圍一致
   ========================================================= */
export const BAL_DAY = 864e5;
export const balProg = (k, days) => Math.min(1, Math.max(.02, (Date.now() - k * BAL_DAY * days) / (BAL_DAY * days)));
/* 某位人機本週的活躍度與每次討伐傷害 */
export function balNpc(i, wk){
  const h = hnum("bal:" + wk + ":" + i), act = Math.min(.95, .35 + (i < 60 ? .4 : i < 300 ? .2 : 0) + (h % 25) / 100);
  const hit = Math.round(600 + 5400 * Math.pow(1 - Math.min(i, 999) / 999, 2.2)) + (h >>> 5) % 500;
  return { act, hit };
}
export function balChaosDmg(i, wk){
  const p = balProg(wk, EV_WEEK_DAYS), n = balNpc(i, wk), hits = Math.floor(EV_WEEK_DAYS * EV_CHAOS_DAY * p * n.act + .5);
  return hits * n.hit;
}

/* 人機戰團：成員 6~20 人，活躍度 8%~30%（不是每個人每天都打） */
evBal.npcGuilds = function(wk){
  const p = balProg(wk, EV_WEEK_DAYS), days = EV_WEEK_DAYS * p;
  return EV_NPC_GUILD.map((n, i) => {
    const h = hnum("ng:" + wk + ":" + i), members = 6 + (h % 15), act = .08 + ((h >>> 6) % 22) / 100;
    const war = Math.floor(members * act * days * EV_GWAR_DAY * (2 + .55 * 8));
    const chaos = Math.floor(members * act * days * EV_CHAOS_DAY * (1200 + (h >>> 3) % 1200));
    return { npc:true, name:n, badge:EV_BADGES[h % EV_BADGES.length][0], lv:2 + (hnum("ngl:" + i) % 14), members, war, chaos };
  });
};

/* 限時試煉：人機戰勝數 */
evBal.trialNpcRows = function(k, prog){
  return npcPick("trialb:" + k, 30, .6, 8).map(n => {
    const i = n.b.i, h = hnum("tw:" + k + ":" + n.id), maxW = 3 + Math.round(Math.max(0, 200 - i) * .07) + h % 5;
    return { npc:true, id:n.id, name:n.name, avatar:arTeam(n).avatar, wins:Math.floor(maxW * Math.pow(prog, .9)), title:typeof npcTitle === "function" ? npcTitle(i) : "" };
  });
};

/* 開包爭鋒：人機一週開包數 */
evBal.raceNpcs = function(wk){
  const p = balProg(wk, EV_WEEK_DAYS);
  return npcPick("race:" + wk, 40, .3, 5).map(n => { const h = hnum("rn:" + wk + ":" + n.id);
    return { npc:true, id:n.id, name:n.name, avatar:arTeam(n).avatar, opens:Math.floor((150 + Math.max(0, 300 - n.b.i) * 15 + h % 1500) * p), title:typeof npcTitle === "function" ? npcTitle(n.b.i) : "" }; });
};

/* 混沌入侵：傷害排行（人機用上面的規則算） */
evBal.chaosBoardSheet = async function(wk){
  openSheet(sheetHd("混沌入侵 · 傷害排行") + `<div class="seg" id="ev-cs"><button type="button" class="on" data-t="p">召喚師</button><button type="button" data-t="g">戰團</button></div><div id="ev-cl" style="margin-top:10px"><p class="muted">讀取中…</p></div>`);
  let r = null;
  try{ [r] = await Promise.all([evRpc("mg_chaos_board", { p_week:wk }), ensureFriendsLoaded()]); }catch(e){}
  const resolveTitle = x => {
    if(x.me || (Cloud.user && x.id === Cloud.user)) return typeof myTitle === "function" ? myTitle() : "";
    if(x.title) return x.title;
    const fm = friendMetaFor(x);
    if(fm && fm.showcase){ const t = snapTitle(fm.showcase); if(t) return t; }
    if(x.id && ARX.rawShow && ARX.rawShow[x.id]) return ARX.rawShow[x.id];
    return "";
  };
  const players = npcPick("chaos:" + wk, 30, .5, 8).map(n => ({ npc:true, id:n.id, name:n.name, avatar:arTeam(n).avatar, title:typeof npcTitle === "function" ? npcTitle(n.b.i) : "", dmg:balChaosDmg(n.b.i, wk) })).filter(x => x.dmg > 0);
  ((r && r.players) || []).forEach(x => {
    const isMe = !!(x.me || (Cloud.user && x.id === Cloud.user));
    players.push({ id:x.id, uid:x.uid, name:x.name, lv:x.lv, avatar:x.avatar || (isMe ? (avatarEntry() || {}).key : evAva(x.id || x.name)), dmg:+x.dmg, me:isMe, title:resolveTitle({ ...x, me:isMe }) });
  });
  const C = evChaosState(); if(!players.some(x => x.me) && C.dmg) players.push({ name:S.name, lv:S.lv, avatar:(avatarEntry() || {}).key, dmg:C.dmg, me:true, title:typeof myTitle === "function" ? myTitle() : "" });
  const gmap = new Map();
  evBal.npcGuilds(wk).forEach(g => { if(g.chaos > 0) gmap.set(g.name, { name:g.name, badge:g.badge, dmg:g.chaos }); });
  ((r && r.guilds) || []).forEach(x => {
    const prev = gmap.get(x.name);
    gmap.set(x.name, { name:x.name, badge:x.badge || (prev && prev.badge), dmg:(prev ? prev.dmg : 0) + (+x.dmg || 0) });
  });
  const guilds = [...gmap.values()];
  const draw = t => {
    const L = t === "p" ? players : guilds, box = $("ev-cl"); if(!box) return;
    L.sort((a, b) => b.dmg - a.dmg);
    box.innerHTML = "";
    L.slice(0, 40).forEach((x, i) => {
      const nm = t === "p" ? esc(displayNameOf(x)) : esc(x.name);
      const tag = t === "p" ? friendNoteTag(x) : "";
      const ttl = t === "p" && x.title && typeof ttlHtml === "function" ? ttlHtml(x.title) : "";
      const row = document.createElement("div");
      row.className = "ev-row" + (x.me ? " me" : "");
      row.innerHTML = `<span class="ev-rk">${i + 1}</span>${t === "g" ? evBadge(x.badge) : '<span class="ev-av" role="button" tabindex="0" title="查看名片"></span>'}<b class="ev-nm"><b${t === "p" ? ' class="ev-pclk" role="button" tabindex="0"' : ""}>${nm}</b>${tag}${ttl}</b><span class="ev-v">${evBig(x.dmg)}</span>`;
      if(t === "p"){
        const av = row.querySelector(".ev-av");
        av.appendChild(evAvaEl(x.avatar));
        av.addEventListener("click", () => showSummonerSheet(x));
        row.querySelector(".ev-pclk").addEventListener("click", () => showSummonerSheet(x));
      }
      box.appendChild(row);
    });
  };
  $("ev-cs").querySelectorAll("button").forEach(x => x.addEventListener("click", () => { $("ev-cs").querySelectorAll("button").forEach(y => y.classList.toggle("on", y === x)); draw(x.dataset.t); }));
  draw("p");
};

/* 世界頭目的血條：全服人機加總，用同一套規則（大約在週末前打完 75%） */
evBal.chaosNpcTotal = function(wk){ return Math.floor(EV_CHAOS_HP * .75 * Math.pow(balProg(wk, EV_WEEK_DAYS), .9)); };
