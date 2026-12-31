import { $, esc, fmt, hnum, rng, toast, today } from "../core/util.js";
import { S, save } from "../core/state.js";
import { Cloud } from "../core/cloud.js";
import { ARX, AR_BANDS, arBadgeFor, arNames, arNpcList, arNpcSeen, arPoints, arTeam } from "./arena.js";
import { EI, ENTRIES, M, ORDER, ce, rIdx } from "../core/catalog.js";
import { entryCanvas } from "../core/pixel.js";
import { addPacksTo, cardFrom, onOpenPacks, rwText } from "../core/gacha.js";
import { TITLES, TTL, myTitle, npcTitle, snapTitle, ttlAfterBattle, ttlCheckNew, ttlHtml } from "./titles.js";
import { btSimulate, btStyle } from "../core/battle-engine.js";
import { TRAITS } from "../data/flavor.js";
import { info } from "../core/stats.js";
import { BT, btBody, btCardRow, btClose, btEnsureTeam, btHooks, btOpen, btTitles, btView, btViews, teamCards, teamPower } from "./battle.js";
import { avatarEntry, displayNameOf, ensureFriendsLoaded, friendMetaFor, friendNoteTag, presence, unsnap } from "./social.js";
import { go, refresh } from "../main.js";
import { cardEl, closeSheet, onCardEl, openSheet, packEl, rewardRow, sheetHd } from "./components.js";
import { SFX } from "../core/audio.js";
import { onShowDetail } from "./detail.js";
import { onTrophies } from "./trophies.js";
import { showAccount } from "./account.js";
import { PACKS } from "../data/registry.js";
import { showDetail } from "./detail.js";
import { trophies } from "./trophies.js";
import { showStoryList, storyUnreadCount } from "./story.js";

/* =========================================================
   活動與戰團（v33）
   ・限時試煉大賽：每 3 天換一條怪規則（只能用某款遊戲、某種稀有度、壽命、屬性、天賦、形態……），
     一層一層往上打，比誰打得高；每次挑戰消耗卡包（卡包＝體力）
   ・混沌入侵：多元宇宙崩毀產生的「污染（X）」生靈，全服一起打，每週累計傷害；X 卡玩家抽不到
   ・開包爭鋒：每週比誰開的卡包多，每天開到 300／600／1000／1500／2000 包有階段獎勵
   ・戰團：建立／加入、戰團長／戰團尖兵／戰團士卒、每日建設、議事廳、戰團商店、每週任務、戰團戰、戰團排名
   ・排行榜都會混入人機召喚師與人機戰團，人少時也熱鬧
   ・需要 supabase/events.sql；沒登入或還沒執行時，試煉、混沌、爭鋒照樣能玩（只記在這台裝置），戰團需要登入
   ・不修改原檔：用包裝的方式接上 btView、btReward、teamCards、openPacks、cardEl
   ========================================================= */
export const EV_TRIAL_DAYS = 3, EV_WEEK_DAYS = 7, EV_CHAOS_DAY = 5, EV_GWAR_DAY = 5, EV_RACE_DAY_CAP = 5000;   // v34：所有活動都不消耗卡包
export const EV_RACE_MS = [[300, { lucky:1 }], [600, { gold:1 }], [1000, { gold:2 }], [1500, { legend:1 }], [2000, { legend:1, gold:2 }]];
export const EV_ROLE = { leader:"戰團長", elite:"戰團尖兵", member:"戰團士卒" };
export const EV_BADGES = [["g1","#e0533c","⚔"],["g2","#4a87e6","🛡"],["g3","#2f9a5e","🌿"],["g4","#9a5ce6","🔮"],["g5","#e0a630","👑"],["g6","#ff6b9d","🌸"],["g7","#3ec6d6","❄"],["g8","#f07a2a","🔥"],["g9","#5a5a7a","🌙"],["g10","#8a4ae0","⚡"],["g11","#c0392b","🐉"],["g12","#16a085","🌀"]];
export let EV = { team:null, chaos:false, root:null, gtab:"home", cache:{}, ok:true, gwarLeft:null };

/* ---------- 小工具 ---------- */
export const evNow = () => Date.now();
export const evSeason = days => Math.floor(evNow() / (86400000 * days));
export const evEnd = days => (evSeason(days) + 1) * 86400000 * days;
export const evLeft = days => { const ms = evEnd(days) - evNow(), d = Math.floor(ms / 864e5), h = Math.floor(ms % 864e5 / 36e5), m = Math.floor(ms % 36e5 / 6e4); return d ? `${d} 天 ${h} 小時` : h ? `${h} 小時 ${m} 分` : `${m} 分鐘`; };
export const evNoSql = e => /mg_trial|mg_guild|mg_gwar|mg_chaos|mg_race|mg_season|PGRST202|42883|42P01/i.test(((e && e.message) || "") + ((e && e.code) || ""));
export const evBig = n => { n = Math.round(n || 0); return n >= 1e8 ? (n / 1e8).toFixed(2) + " 億" : n >= 1e4 ? (n / 1e4).toFixed(1) + " 萬" : fmt(n); };
export function evS(){ const e = S.ev = S.ev && typeof S.ev === "object" ? S.ev : {}; e.gcoin = e.gcoin || 0; e.stat = e.stat || {}; return e; }
export async function evRpc(fn, args){ if(!Cloud.loggedIn || !EV.ok) return null; try{ return await Cloud.rpc(fn, args || {}); }catch(e){ if(evNoSql(e)){ EV.ok = false; return null; } throw e; } }
export function evNames(){ try{ return arNames(); }catch(e){ return Array.from({ length:999 }, (_, i) => "召喚師" + (1000 + i)); } }
export function evAva(i){ const e = ENTRIES[hnum("ev-ava:" + i) % ENTRIES.length]; return e.key; }
export function evAvaEl(key){
  try{ const e = (key && EI[key]) || ENTRIES[0]; return entryCanvas(e); }
  catch(err){ const s = document.createElement("span"); s.textContent = "?"; return s; }
}
export function showSummonerSheet(who){
  if(!who) return;
  try{ SFX.tap(); }catch(e){}
  const isMe = !!(who.me || who.isMe || (Cloud.user && who.id && String(who.id) === String(Cloud.user)));
  const isNpc = !isMe && (!!who.npc || /^npc:/.test(String(who.id || "")));
  let nm = displayNameOf({ ...who, me:isMe }) || who.name || "召喚師";
  let realNick = "", avatar = who.avatar || "", lv = who.lv || 0, power = who.power || 0;
  let title = "", guild = who.guild || "", rank = who.rank || 0, points = who.points || 0;
  let seenAgo = who.seen_ago, cards = Array.isArray(who.cards) ? who.cards : [];

  if(isNpc){
    const L = npcList();
    const n = L.find(x => who.id && String(x.id) === String(who.id)) || L.find(x => x.name === who.name);
    if(n){
      const t = arTeam(n);
      nm = n.name;
      avatar = avatar || t.avatar;
      lv = lv || n.b.lv;
      rank = n.b.i + 1;
      points = points || arPoints(n.b, evNow());
      guild = guild || npcGuild(n.b.i);
      title = who.title || (typeof npcTitle === "function" ? npcTitle(n.b.i) : "");
      if(seenAgo === undefined) seenAgo = arNpcSeen(n.b, evNow());
      if(!cards.length) cards = t.cards || [];
      power = power || t.power || teamPower(cards);
    }
  } else if(isMe){
    nm = S.name || "召喚師";
    avatar = (avatarEntry() || ENTRIES[0]).key;
    lv = S.lv || 1;
    cards = cards.length ? cards : teamCards();
    power = teamPower(cards);
    title = typeof myTitle === "function" ? myTitle() : "";
    guild = guild || (EV.g && EV.g.guild && EV.g.guild.name) || "";
    seenAgo = 0;
  } else {
    const fm = friendMetaFor(who);
    if(fm && fm.note && who.name && fm.note !== who.name) realNick = who.name;
    avatar = avatar || (fm && fm.friend && fm.friend.avatar) || evAva(who.id || who.name || "0");
    lv = lv || (fm && fm.friend && fm.friend.lv) || 0;
    if(!cards.length){
      const raw = who.team || who.showcase || (fm && fm.showcase) || [];
      cards = raw.map(unsnap).filter(Boolean).slice(0, 3);
    }
    power = power || (cards.length ? teamPower(cards) : 0);
    title = evTitleOf(who);
    if(seenAgo === undefined && fm && fm.friend) seenAgo = fm.friend.seen_ago;
  }

  const pr = seenAgo !== undefined && seenAgo !== null ? presence({ seen_ago:seenAgo }) : { on:false, text:"" };
  const roleHtml = who.role && EV_ROLE[who.role] ? `<span class="ev-role ${who.role}">${EV_ROLE[who.role]}</span>` : "";
  const badgeHtml = rank && typeof arBadgeFor === "function" ? arBadgeFor(rank, title) : (title && typeof ttlHtml === "function" ? ttlHtml(title) : "");
  const stats = [
    ["等級", lv ? `Lv ${fmt(lv)}` : "—"],
    ["防守戰力", power ? fmt(power) : "—"],
    ["所屬戰團", guild || "自由召喚師"],
    who.week !== undefined ? ["本週／累計貢獻", `${fmt(who.week)} / ${fmt(who.contrib || 0)}`]
      : rank ? ["天梯排名", `第 ${fmt(rank)} 名${points ? `（${fmt(points)} 分）` : ""}`]
      : ["狀態", pr.text || "活躍召喚師"]
  ];

  openSheet(sheetHd("召喚師名片") + `
    <div class="ev-prof-hd">
      <div class="ev-prof-av" id="ev-prof-av">${pr.text ? `<i class="pdot ${pr.on ? "on" : ""}"></i>` : ""}</div>
      <div class="ev-prof-meta">
        <div class="ev-prof-nm"><b>${esc(nm)}</b>${isMe ? '<em class="ar-me-tag">你</em>' : ""}${friendNoteTag({ ...who, me:isMe })}${roleHtml}</div>
        ${realNick ? `<small class="muted">原暱稱：${esc(realNick)}</small>` : ""}
        ${badgeHtml ? `<div style="margin-top:4px">${badgeHtml}</div>` : ""}
        ${pr.text ? `<small class="muted" style="margin-top:3px"><span class="${pr.on ? "pon" : ""}">${pr.text}</span></small>` : ""}
      </div>
    </div>
    <div class="ev-prof-grid">${stats.map(([k, v]) => `<div><small>${k}</small><b>${esc(v)}</b></div>`).join("")}</div>
    <div class="ev-h" style="margin:10px 2px 6px"><b>出戰陣容</b><small class="muted">${cards.length ? "點擊卡片查看詳情" : ""}</small></div>
    <div id="ev-prof-team">${cards.length ? "" : '<p class="muted" style="text-align:center;padding:12px 0">暫未公開陣容</p>'}</div>
    <div class="acts" style="margin-top:12px"><button class="obtn" type="button" data-x>關閉</button></div>`);
  const avBox = $("ev-prof-av"); if(avBox) avBox.appendChild(evAvaEl(avatar));
  if(cards.length && $("ev-prof-team")) $("ev-prof-team").appendChild(btCardRow(cards, { owner:`${nm} 的陣容` }));
}
export function evSet(id, html){ const el = $(id); if(el) el.innerHTML = html; }

/* =========================================================
   污染（X）：多元宇宙崩毀產生的混沌生靈。不在稀有度表裡，玩家抽不到
   ========================================================= */
export const X_NAME = "污染", X_EN = "eXtinction";
export function xCard(e, seed){ return Object.assign(cardFrom(e.m.id, e.v.id, seed >>> 0), { u:0, f:0, t:0, x:1 }); }

/* =========================================================
   人機名冊：天梯那 999 位人機，就是所有活動共用的「召喚師」
   ・每位有固定的 id（npc:編號）、不重複的名字、頭像、陣容、稱號、所屬戰團
   ・天梯有名有姓的強者會在試煉、混沌、爭鋒、戰團戰、大廳頻繁露臉
   ・ctrl 欄位以後改成 "ai"，就能交給 AI 操作（目前由系統控制）
   ========================================================= */
export const NPC_CTRL = "system";
export function npcList(){ if(!ARX.t) ARX.t = Date.now(); return arNpcList(ARX.t); }
export function npcGuild(i){ return i < 420 ? EV_NPC_GUILD[hnum("npc-guild:" + i) % EV_NPC_GUILD.length] : ""; }
export function npcInfo(n){ const t = arTeam(n); return { npc:true, ctrl:NPC_CTRL, id:n.id, i:n.b.i, name:n.name, avatar:t.avatar, power:t.power, cards:t.cards, lv:n.b.lv, guild:npcGuild(n.b.i), title:typeof npcTitle === "function" ? npcTitle(n.b.i) : "" }; }
/* 每期／每週從名冊挑出「不重複」的人機；topShare 比例一定從天梯前 60 名挑 */
export function npcPick(seed, count, topShare, force){
  const L = npcList(), r = rng(hnum("npc-pick:" + seed)), used = new Set(), out = [];
  for(let i = 0; i < Math.min(force || 0, count); i++){ used.add(i); out.push(L[i]); }       // 天梯最強的幾位一定出場
  const take = (lo, hi) => { for(let t = 0; t < 60; t++){ const i = lo + Math.floor(r() * (hi - lo)); if(!used.has(i)){ used.add(i); out.push(L[i]); return; } } };
  const top = Math.round(count * (topShare ?? .4));
  while(out.length < top) take(0, 60);
  while(out.length < count) take(0, Math.min(L.length, 600));
  return out;
}

/* =========================================================
   1. 限時試煉大賽（v34）：沒有體力，和真人玩家、人機召喚師對戰，比本期戰勝幾位對手
   ========================================================= */
export function evGameList(){ if(EV.games) return EV.games; const n = {}; M.forEach(m => { n[m.g] = (n[m.g] || 0) + 1; }); return EV.games = Object.keys(n).filter(g => n[g] >= 18).sort(); }
export const EV_TRAITS = ["貪吃", "膽小", "群居", "嗜睡", "好奇", "黏人", "噴火", "飛行", "夜行", "劇毒", "鑽地", "吸血"];
export const EV_FORMS = [["shadow", "暗影"], ["mini", "迷你"], ["giant", "巨型"], ["crystal", "水晶"], ["gold", "黃金"], ["fire", "烈焰"], ["frost", "冰霜"], ["ancient", "遠古"]];
export const EV_TRIAL_WIN = { basic:2 }, EV_TRIAL_DUST = 30;
/* 規則：s = 靜態條件（看圖鑑格就知道），c = 卡片條件（要看這張卡的個別資料） */
export function evRule(k){
  const r = rng(hnum("trial-rule:" + k)), pick = a => a[Math.floor(r() * a.length)], type = Math.floor(r() * 8);
  if(type === 0){ const g = pick(evGameList()); return { id:"game", n:"異世界專場", d:`只能使用《${g}》的卡`, s:e => e.m.g === g }; }
  if(type === 1){ const cap = pick([["R", "平民之戰", "只能使用 N、R 卡"], ["SR", "草根逆襲", "只能使用 SR 以下的卡"], ["SSR", "中堅試煉", "只能使用 SSR 以下的卡"]]); return { id:"rar", n:cap[1], d:cap[2], s:e => rIdx(e.r) <= rIdx(cap[0]) }; }
  if(type === 2){ const lo = r() < .5; return lo ? { id:"life", n:"朝生暮死", d:"只能使用壽命 60 年以下的卡", c:I => I.life <= 60 } : { id:"life", n:"長壽者大會", d:"只能使用壽命 300 年以上的卡", c:I => I.life >= 300 }; }
  if(type === 3){ const st = pick([["atk", "力", "蠻力試煉"], ["spd", "敏", "疾風試煉"], ["mag", "智", "智者試煉"]]); return { id:"style", n:st[2], d:`只能使用「${st[1]}」系的卡`, c:I => btStyle(I.st) === st[0] }; }
  if(type === 4){ const t = pick(EV_TRAITS); return { id:"trait", n:"天賦覺醒", d:`只能使用擁有「${t}」天賦的卡`, c:I => I.traits.some(x => TRAITS[x.t] && TRAITS[x.t][0] === t) }; }
  if(type === 5){ const f = pick(EV_FORMS); return { id:"form", n:`${f[1]}祭典`, d:`只能使用「${f[1]}」形態的卡`, s:e => e.v.id === f[0] }; }
  if(type === 6) return { id:"critter", n:"小動物運動會", d:"只能使用小動物（非頭目）的卡", s:e => e.m.k === "critter" };
  return { id:"boss", n:"頭目狂歡夜", d:"只能使用頭目的卡", s:e => e.m.k === "boss" };
}
export function evOk(rule, c){ try{ const e = ce(c); if(rule.s && !rule.s(e)) return false; if(rule.c && !rule.c(info(c))) return false; return true; }catch(err){ return false; } }
export function evEligible(rule){ return S.cards.filter(c => evOk(rule, c)).sort((a, b) => info(b).pw - info(a).pw); }
export function evTrial(){
  const k = evSeason(EV_TRIAL_DAYS), E = evS();
  if(!E.trial || E.trial.season !== k || E.trial.v !== 2){
    const old = E.trial;
    if(old && old.v === 2 && old.wins) (E.trialHist = E.trialHist || {})[old.season] = old.wins;
    E.trial = { v:2, season:k, wins:0, beaten:[], team:old && old.season === k ? (old.team || []) : [] }; save();
  }
  return { k, rule:evRule(k), st:E.trial };
}
export function evTrialTeam(T){
  const ok = evEligible(T.rule), ids = new Set(ok.map(c => c.u));
  let team = (T.st.team || []).filter(u => ids.has(u)).slice(0, 3);
  if(team.length < 3) for(const c of ok){ if(team.length >= 3) break; if(!team.includes(c.u)) team.push(c.u); }
  return team.map(u => S.cards.find(c => c.u === u)).filter(Boolean);
}
/* 本期合規的圖鑑格（依稀有度分好），每期算一次 */
export function evLegal(T){
  if(EV.legal && EV.legal.k === T.k) return EV.legal.by;
  const by = {}; ORDER.forEach(r => { by[r] = []; });
  ENTRIES.forEach(e => { if(!T.rule.s || T.rule.s(e)) by[e.r].push(e); });
  EV.legal = { k:T.k, by }; return by;
}
/* 人機的試煉隊伍：遵守本期規則，稀有度依他在天梯的排名 */
export function evNpcTrialTeam(T, n){
  const key = "tt:" + T.k + ":" + n.id; if(EV.cache[key]) return EV.cache[key];
  const i = n.b.i, band = AR_BANDS.find(x => i < x[0])[1], by = evLegal(T), r = rng(hnum(key)), cards = [], used = new Set();
  const tot = Object.values(band).reduce((a, v) => a + v, 0);
  for(let k = 0; k < 3; k++){
    let x = r() * tot, rar = Object.keys(band)[0];
    for(const q in band){ if((x -= band[q]) < 0){ rar = q; break; } }
    let c = null;
    for(let ri = rIdx(rar); ri >= 0 && !c; ri--){
      const pool = by[ORDER[ri]]; if(!pool.length) continue;
      for(let t = 0; t < 25; t++){
        const e = pool[Math.floor(r() * pool.length)]; if(used.has(e.m.id) && pool.length > 3) continue;
        const cc = Object.assign(cardFrom(e.m.id, e.v.id, hnum(key + ":" + k + ":" + t)), { u:0, f:0, t:0 });
        if(evOk(T.rule, cc)){ c = cc; used.add(e.m.id); break; }
      }
    }
    if(c) cards.push(c);
  }
  return EV.cache[key] = { cards, power:teamPower(cards) };
}
/* 挑戰名單：4 位戰力相近 + 2 位天梯前 60 名的強者 + 真人玩家；打贏過的不會再出現；每打完一場換一批 */
export function evTrialCands(T, myPow, real){
  const beaten = new Set(T.st.beaten.map(String)), r = rng(hnum("tc:" + T.k + ":" + (EV.tseed || 0) + ":" + T.st.wins + ":" + S.uid)), out = [];
  const L = npcList().slice(0, 900).filter(n => !beaten.has(n.id));
  const near = L.map(n => ({ n, d:Math.abs(arTeam(n).power * .8 - myPow) })).sort((a, b) => a.d - b.d).slice(0, 24).map(x => x.n);
  const pickFrom = (list, k) => { list = list.filter(n => !out.some(o => o.id === n.id)); while(k-- > 0 && list.length) out.push(list.splice(Math.floor(r() * list.length), 1)[0]); };
  pickFrom(near, 4); pickFrom(L.filter(n => n.b.i < 60), 2);
  const rows = out.map(n => { const t = evNpcTrialTeam(T, n), I = npcInfo(n); return { ...I, cards:t.cards, power:t.power }; }).filter(x => x.cards.length);
  (real || []).filter(x => !x.me && x.team && !beaten.has(String(x.id))).slice(0, 3).forEach(x => {
    const cards = (x.team || []).map(unsnap).filter(Boolean).slice(0, 3); if(!cards.length) return;
    rows.push({ id:String(x.id), name:x.name || "召喚師", avatar:x.avatar, cards, power:teamPower(cards), title:evTitleOf(x), real:true });
  });
  return rows.sort((a, b) => a.power - b.power);
}
export const snapTitleSafe = list => { try{ return typeof snapTitle === "function" ? snapTitle(list) : ""; }catch(e){ return ""; } };
export function evTitleOf(x){
  if(!x) return "";
  if(x.me || x.isMe || (Cloud.user && x.id && String(x.id) === String(Cloud.user))) return typeof myTitle === "function" ? myTitle() : "";
  if(x.title) return x.title;
  if(x.team){ const t = snapTitleSafe(x.team); if(t) return t; }
  const fm = friendMetaFor(x);
  if(fm && fm.showcase){ const t = snapTitleSafe(fm.showcase); if(t) return t; }
  if(x.id && ARX.rawShow && ARX.rawShow[x.id]) return ARX.rawShow[x.id];
  return "";
}
/* 排行榜：人機的戰勝數隨賽季時間成長；只顯示前 10 名，加上自己的名次 */
export const evBal = {};
export function evTrialNpcRows(k, prog){
  if(evBal.trialNpcRows) return evBal.trialNpcRows(k, prog);
  return npcPick("trialb:" + k, 30, .6, 8).map(n => { const i = n.b.i, h = hnum("tw:" + k + ":" + n.id), maxW = Math.round(4 + Math.max(0, 120 - i) * .22 + h % 9);
    return { npc:true, id:n.id, name:n.name, avatar:arTeam(n).avatar, wins:Math.floor(maxW * Math.pow(prog, .75)), title:typeof npcTitle === "function" ? npcTitle(i) : "" }; });
}
export async function evTrialRows(k){
  const prog = Math.min(1, Math.max(.03, (evNow() - k * 864e5 * EV_TRIAL_DAYS) / (864e5 * EV_TRIAL_DAYS)));
  const rows = evTrialNpcRows(k, prog); let real = [];
  try{ [real] = await Promise.all([evRpc("mg_trial_board", { p_season:k }).then(x => x || []), ensureFriendsLoaded()]); }catch(e){}
  real.forEach(x => {
    const isMe = !!(x.me || (Cloud.user && x.id === Cloud.user));
    rows.push({ id:x.id, name:x.name, lv:x.lv, wins:+x.wins || 0, team:x.team, avatar:x.avatar, me:isMe, title:evTitleOf({ ...x, me:isMe }) });
  });
  const E = evS(), mine = k === evSeason(EV_TRIAL_DAYS) ? evTrial().st.wins : (E.trialHist || {})[k] || 0;
  const me = rows.find(x => x.me); if(me){ me.wins = Math.max(me.wins, mine); me.title = evTitleOf(me); } else rows.push({ me:true, id:"me", name:S.name, lv:S.lv, avatar:(avatarEntry() || ENTRIES[0]).key, wins:mine, title:evTitleOf({ me:true }) });
  rows.sort((a, b) => b.wins - a.wins || (a.me ? 1 : 0) - (b.me ? 1 : 0)); rows.forEach((x, i) => { x.rank = i + 1; });
  return { rows, real };
}
/* 上一期結束：依名次發獎（只發一次） */
export async function evTrialSettle(){
  const E = evS(), k = evSeason(EV_TRIAL_DAYS) - 1, wins = (E.trialHist || {})[k]; E.trialPaid = E.trialPaid || {};
  if(!wins || E.trialPaid[k]) return;
  const { rows } = await evTrialRows(k), me = rows.find(x => x.me); if(!me) return;
  const rw = me.rank <= 3 ? { legend:1, gold:3 } : me.rank <= 10 ? { gold:3, lucky:2 } : { lucky:1, basic:5 };
  E.trialPaid[k] = 1; addPacksTo(rw); if(me.rank <= 3) E.stat.trialTop3 = (E.stat.trialTop3 || 0) + 1; if(me.rank <= 10) E.stat.trialTop10 = (E.stat.trialTop10 || 0) + 1; save(); refresh();
  openSheet(sheetHd("上一期試煉結算") + `<p style="text-align:center;font-size:15px">你在上一期戰勝了 <b>${wins}</b> 位對手，排名第 <b>${me.rank}</b> 名</p><div class="rwds" id="ev-rw"></div><div class="acts"><button class="pbtn gold" type="button" data-x>收下</button></div>`);
  rewardRow($("ev-rw"), rw, 60);
}
/* 把我的試煉隊伍交給伺服器，讓其他玩家也能挑戰我（每次換隊伍、打開試煉時） */
export function evTrialPush(team){
  if(!Cloud.loggedIn || !EV.ok || !team.length) return;
  const snap = team.map(c => ({ m:c.m, v:c.v || "base", s:c.sd, n:c.no })), key = JSON.stringify(snap);
  if(EV.pushed === key) return; EV.pushed = key;
  evRpc("mg_trial_team", { p_team:snap, p_power:teamPower(team) }).catch(() => {});
}
export function evTrialRowEl(x, rank, extra){
  const nm = esc(displayNameOf(x)), tag = friendNoteTag(x), ttl = x.title && typeof ttlHtml === "function" ? ttlHtml(x.title) : "";
  const row = document.createElement("div");
  row.className = "ev-row" + (x.me ? " me" : "");
  row.innerHTML = `<span class="ev-rk">${rank}</span><span class="ev-av" role="button" tabindex="0" title="查看名片"></span><b class="ev-nm"><b class="ev-pclk" role="button" tabindex="0">${nm}</b>${tag}${ttl}</b><span class="ev-v">${extra}</span>`;
  const av = row.querySelector(".ev-av");
  av.appendChild(evAvaEl(x.avatar || (x.me ? (avatarEntry() || ENTRIES[0]).key : evAva(x.id || x.name))));
  av.addEventListener("click", () => showSummonerSheet(x));
  row.querySelector(".ev-pclk").addEventListener("click", () => showSummonerSheet(x));
  return row;
}
export function evTrialRow(x, rank, extra){
  const nm = `<b>${esc(displayNameOf(x))}</b>${friendNoteTag(x)}${x.title && typeof ttlHtml === "function" ? ttlHtml(x.title) : ""}`;
  return `<div class="ev-row${x.me ? " me" : ""}"><span class="ev-rk">${rank}</span><b class="ev-nm">${nm}</b><span class="ev-v">${extra}</span></div>`;
}
export async function evTrialView(b){
  const T = evTrial(), team = evTrialTeam(T), elig = evEligible(T.rule).length, myPow = teamPower(team), run = BT.run;
  b.innerHTML = `<div class="panel ev-hero trial"><div class="ev-kick">限時試煉 · 第 ${T.k % 1000} 期 · 剩 ${evLeft(EV_TRIAL_DAYS)}</div><h3>${esc(T.rule.n)}</h3><p>${esc(T.rule.d)}。和其他召喚師用同一條規則對戰，本期戰勝越多位，排名越前面！</p>
      <div class="ev-chips"><span>本期戰勝：<b>${T.st.wins}</b> 位</span><span>可用的卡：<b>${elig}</b> 張</span><span>不消耗卡包</span></div></div>
    <div class="panel"><div class="goal">試煉隊伍<span>戰力 ${myPow}</span></div><div id="ev-tt"></div>
      <div class="acts"><button class="obtn" type="button" id="ev-tpick">換隊伍</button><button class="obtn" type="button" id="ev-tboard">完整排行</button></div></div>
    <div class="ev-h"><b>本期戰勝最多 · 前 10 名</b></div><div id="ev-top"><p class="muted">讀取中…</p></div>
    <div class="ev-h"><b>挑戰對手</b><button class="obtn" type="button" id="ev-tre">換一批</button></div><div id="ev-tc"><p class="muted">尋找對手…</p></div>
    <p class="muted" style="text-align:center;margin-top:8px">每戰勝一位：+${EV_TRIAL_DUST} 碎片、${rwText(EV_TRIAL_WIN)}；同一位對手每期只算一次。<br>期末前 3 名「試煉霸主」、前 10 名「試煉精英」。</p>`;
  $("ev-tt").appendChild(team.length ? btCardRow(team) : Object.assign(document.createElement("p"), { className:"muted", textContent:"你沒有符合本期規則的卡。多開幾包，下一期會換新規則！" }));
  $("ev-tpick").addEventListener("click", () => evPickTeam(T));
  $("ev-tre").addEventListener("click", () => { EV.tseed = (EV.tseed || 0) + 1; SFX.tap(); btView("trial"); });
  evTrialPush(team);
  const { rows, real } = await evTrialRows(T.k); if(BT.view !== "trial" || BT.run !== run) return;
  const me = rows.find(x => x.me), topBox = $("ev-top");
  topBox.innerHTML = "";
  rows.slice(0, 10).forEach(x => topBox.appendChild(evTrialRowEl(x, x.rank, `${x.wins} 勝`)));
  if(me && me.rank > 10) topBox.appendChild(evTrialRowEl(me, me.rank, `${me.wins} 勝`));
  $("ev-tboard").addEventListener("click", () => evBoardSheet("試煉排行 · " + T.rule.n, Promise.resolve(rows), x => `${x.wins} 勝`));
  const box = $("ev-tc"), cands = team.length ? evTrialCands(T, myPow, real) : [];
  if(!team.length){ box.innerHTML = `<div class="empty" style="padding:16px 0">先湊齊符合規則的卡，才能挑戰</div>`; }
  else if(!cands.length){ box.innerHTML = `<div class="empty" style="padding:16px 0">本期的對手你都打贏了，太強了！</div>`; }
  else { box.innerHTML = ""; cands.forEach(x => {
    const nm = displayNameOf(x), avaKey = x.avatar || evAva(x.id || x.name);
    const d = document.createElement("div"); d.className = "panel ev-opp";
    d.innerHTML = `<div class="ev-mav" role="button" tabindex="0" title="查看詳情"></div><div class="grow"><div class="ev-onm"><b class="ev-pclk" role="button" tabindex="0">${esc(nm)}</b>${friendNoteTag(x)}${x.title && typeof ttlHtml === "function" ? ttlHtml(x.title) : ""}</div>
      <small>試煉戰力 ${fmt(x.power)}${x.guild ? " · " + esc(x.guild) : ""}${x.i !== undefined && x.i < 60 ? ` · <span class="ev-strong">天梯強者</span>` : ""}</small><div class="ev-oc"></div></div><button class="pbtn gold" type="button">挑戰</button>`;
    const av = d.querySelector(".ev-mav");
    av.appendChild(evAvaEl(avaKey));
    const openProf = () => showSummonerSheet({ ...x, avatar:avaKey });
    av.addEventListener("click", openProf);
    d.querySelector(".ev-pclk").addEventListener("click", openProf);
    d.querySelector(".ev-oc").appendChild(btCardRow(x.cards, { owner:`${nm} 的試煉隊伍` }));
    d.querySelector(":scope > button").addEventListener("click", () => btView("pre", { kind:"trial", name:nm, cards:x.cards, scale:1, label:"試煉", from:"trial", opp:String(x.id), title:x.title || "", team:team.map(c => c.u) }));
    box.appendChild(d); }); }
  evTrialSettle();
}
export function evPickTeam(T){
  const ok = evEligible(T.rule).slice(0, 60), sel = new Set(evTrialTeam(T).map(c => c.u));
  openSheet(sheetHd("選擇試煉隊伍") + `<p class="muted">${esc(T.rule.d)} · 最多 3 張（依戰力排序，顯示前 60 張）</p><div class="grid g3" id="ev-pk" style="margin-top:8px"></div><div class="acts"><button class="pbtn gold" type="button" id="ev-pk-ok">確定</button></div>`);
  ok.forEach(c => { const el = cardEl(c, { mini:1, click:false }); el.classList.toggle("ev-sel", sel.has(c.u));
    el.addEventListener("click", () => { if(sel.has(c.u)) sel.delete(c.u); else if(sel.size < 3) sel.add(c.u); else { toast("最多 3 張"); return; } el.classList.toggle("ev-sel", sel.has(c.u)); }); $("ev-pk").appendChild(el); });
  $("ev-pk-ok").addEventListener("click", () => { T.st.team = [...sel]; save(); closeSheet(); btView("trial"); });
}

/* =========================================================
   2. 混沌入侵
   ========================================================= */
export const EV_CHAOS_HP = 30000000;
export function evChaosBoss(wk){
  const r = rng(hnum("chaos:" + wk)), pool = ENTRIES.filter(e => e.r === "M" || e.r === "UR"), names = ["深淵", "虛無", "終焉", "崩毀", "裂隙", "侵蝕", "噬界", "亂流"];
  const cards = [0, 1, 2].map(i => xCard(pool[Math.floor(r() * pool.length)], hnum("cx:" + wk + ":" + i)));
  return { cards, scale:2.3, name:`混沌之主「${names[wk % names.length]}」` };
}
export function evChaosState(){ const E = evS(), wk = evSeason(EV_WEEK_DAYS); if(!E.chaos || E.chaos.week !== wk) E.chaos = { week:wk, dmg:0, day:"", dayHits:0, paid:0 }; if(E.chaos.day !== today()){ E.chaos.day = today(); E.chaos.dayHits = 0; } return E.chaos; }
/* 人機戰團與散人一起出手：全服總傷害隨時間成長 */
export function evChaosNpcTotal(wk){ if(evBal.chaosNpcTotal) return evBal.chaosNpcTotal(wk); const p = Math.min(1, (evNow() - wk * 864e5 * EV_WEEK_DAYS) / (864e5 * EV_WEEK_DAYS)); return Math.floor(EV_CHAOS_HP * .78 * Math.pow(p, .85)); }
export async function evChaosView(b){
  const C = evChaosState(), wk = C.week, boss = evChaosBoss(wk), leftHits = Math.max(0, EV_CHAOS_DAY - C.dayHits);
  b.innerHTML = `<div class="panel ev-hero chaos"><div class="ev-kick">混沌入侵 · 本週剩 ${evLeft(EV_WEEK_DAYS)}</div><h3>${esc(boss.name)}</h3>
      <p>召喚師召喚了太多異次元生靈，多元宇宙互相碰撞崩毀，裂縫中湧出被<b class="xr-word">污染（X）</b>的混沌生靈。所有召喚師與戰團一起討伐它！</p>
      <div class="ev-hp"><i id="ev-chp" style="width:100%"></i><span id="ev-chpt">讀取中…</span></div>
      <div class="ev-chips"><span>我本週傷害：<b id="ev-cmy">${evBig(C.dmg)}</b></span><span>今天剩餘：<b>${leftHits}</b> / ${EV_CHAOS_DAY} 次（免費）</span></div></div>
    <div class="panel"><div class="goal">混沌生靈<span class="xr-pill">X 污染</span></div><div id="ev-cb"></div>
      <p class="muted">每天 ${EV_CHAOS_DAY} 次免費討伐；不論勝負，依造成的傷害給碎片和卡包。不想慢慢看動畫可直接「一鍵掃蕩」，系統會用你的防守隊模擬剩餘次數並直接發獎。</p>
      <div class="acts"><button class="obtn" type="button" id="ev-cbd">傷害排行</button><button class="obtn" type="button" id="ev-csweep" ${leftHits <= 0 ? "disabled" : ""}>⚡ 一鍵掃蕩（${leftHits}）</button><button class="pbtn gold xr-btn" type="button" id="ev-cgo" ${leftHits <= 0 ? "disabled" : ""}>討伐</button></div></div>`;
  $("ev-cb").appendChild(btCardRow(boss.cards, { owner:"混沌生靈 · 污染（X）" }));
  $("ev-cbd").addEventListener("click", () => evChaosBoardSheet(wk));
  $("ev-cgo").addEventListener("click", () => {
    if(!btEnsureTeam().length){ toast("你還沒有防守隊"); return; }
    if(C.dayHits >= EV_CHAOS_DAY){ toast("今天的討伐次數用完了，明天再來"); return; }
    btView("pre", { kind:"chaos", name:boss.name, cards:boss.cards, scale:boss.scale, label:"混沌入侵", from:"chaos" });
  });
  $("ev-csweep").addEventListener("click", () => {
    const mine = btEnsureTeam();
    if(!mine.length){ toast("你還沒有防守隊，先去開包並配將吧"); return; }
    const rem = EV_CHAOS_DAY - C.dayHits;
    if(rem <= 0){ toast("今天的討伐次數用完了，明天再來"); return; }
    const E = evS(), totRw = {};
    let totDmg = 0, totDust = 0;
    for(let i = 0; i < rem; i++){
      const sim = btSimulate(mine, boss.cards, hnum("chaos-sweep:" + wk + ":" + today() + ":" + C.dayHits + ":" + i), { scaleB:boss.scale });
      const bMax = sim.init.filter(u => u.side === "B").reduce((a, u) => a + u.max, 0);
      const dmg = Math.round(bMax * (1 - sim.left.B) * 10);
      C.dmg += dmg; C.dayHits++; E.stat.chaosDmg = (E.stat.chaosDmg || 0) + dmg; E.gcoin += 5;
      const dust = Math.min(300, Math.round(dmg / 60));
      const rw = dmg >= 12000 ? { gold:1, basic:2 } : dmg >= 6000 ? { lucky:1, basic:1 } : { basic:1 };
      S.dust += dust; addPacksTo(rw);
      totDmg += dmg; totDust += dust;
      for(const k in rw) totRw[k] = (totRw[k] || 0) + rw[k];
      evRpc("mg_chaos_hit", { p_dmg:dmg }).catch(() => {});
    }
    save(); refresh(); SFX.coin();
    openSheet(sheetHd("混沌一鍵掃蕩完成 ⚡", false) + `
      <p style="text-align:center;font-size:15px;margin:6px 0">完成 <b>${rem}</b> 次討伐 · 共造成 <b style="color:var(--gold)">${fmt(totDmg)}</b> 點混沌傷害</p>
      <p class="muted" style="text-align:center">獲得 <b>+${fmt(totDust)}</b> 碎片、戰團幣 <b>+${rem * 5}</b> 與以下卡包：</p>
      <div class="rwds" id="ev-swrw"></div>
      <div class="acts"><button class="pbtn gold" type="button" data-x>收下獎勵</button></div>`);
    rewardRow($("ev-swrw"), totRw, 60);
    btView("chaos");
  });
  let real = 0; try{ const r = await evRpc("mg_chaos_board", { p_week:wk }); if(r) real = +r.total || 0; }catch(e){}
  const total = Math.min(EV_CHAOS_HP, evChaosNpcTotal(wk) + Math.max(real, C.dmg)), left = EV_CHAOS_HP - total;
  if($("ev-chp")){ $("ev-chp").style.width = (left / EV_CHAOS_HP * 100).toFixed(1) + "%"; $("ev-chpt").textContent = left > 0 ? `剩餘 ${evBig(left)} / ${evBig(EV_CHAOS_HP)}` : "已擊退！本週參與者可在結算時獲得額外獎勵"; }
}
export async function evChaosBoardSheet(wk){
  if(evBal.chaosBoardSheet) return evBal.chaosBoardSheet(wk);
  openSheet(sheetHd("混沌入侵 · 傷害排行") + `<div class="seg" id="ev-cs"><button type="button" class="on" data-t="p">召喚師</button><button type="button" data-t="g">戰團</button></div><div id="ev-cl" style="margin-top:10px"><p class="muted">讀取中…</p></div>`);
  let r = null; try{ [r] = await Promise.all([evRpc("mg_chaos_board", { p_week:wk }), ensureFriendsLoaded()]); }catch(e){}
  const p = Math.min(1, (evNow() - wk * 864e5 * EV_WEEK_DAYS) / (864e5 * EV_WEEK_DAYS));
  const players = npcPick("chaos:" + wk, 30, .5, 8).map(n => { const i = n.b.i, h = hnum("cn:" + wk + ":" + n.id); return { npc:true, id:n.id, name:n.name, avatar:arTeam(n).avatar, title:typeof npcTitle === "function" ? npcTitle(i) : "", dmg:Math.floor((60000 + Math.max(0, 600 - i) * 1800 + h % 90000) * Math.pow(p, .9)) }; });
  ((r && r.players) || []).forEach(x => {
    const isMe = !!(x.me || (Cloud.user && x.id === Cloud.user));
    players.push({ id:x.id, uid:x.uid, name:x.name, lv:x.lv, dmg:+x.dmg, avatar:x.avatar, me:isMe, title:evTitleOf({ ...x, me:isMe }) });
  });
  const C = evChaosState(); if(!players.some(x => x.me) && C.dmg) players.push({ name:S.name, lv:S.lv, dmg:C.dmg, me:true, avatar:(avatarEntry() || ENTRIES[0]).key, title:evTitleOf({ me:true }) });
  const guilds = evNpcGuilds(wk).map(g => ({ name:g.name, badge:g.badge, dmg:g.chaos })); ((r && r.guilds) || []).forEach(x => guilds.push({ name:x.name, badge:x.badge, dmg:+x.dmg, real:1 }));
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
        av.appendChild(evAvaEl(x.avatar || (x.me ? (avatarEntry() || ENTRIES[0]).key : evAva(x.id || x.name))));
        av.addEventListener("click", () => showSummonerSheet(x));
        row.querySelector(".ev-pclk").addEventListener("click", () => showSummonerSheet(x));
      }
      box.appendChild(row);
    });
  };
  $("ev-cs").querySelectorAll("button").forEach(x => x.addEventListener("click", () => { $("ev-cs").querySelectorAll("button").forEach(y => y.classList.toggle("on", y === x)); draw(x.dataset.t); }));
  draw("p");
}

/* =========================================================
   3. 開包爭鋒
   ========================================================= */
export function evRace(){ const E = evS(), wk = evSeason(EV_WEEK_DAYS); if(!E.race || E.race.week !== wk){ const old = E.race; E.race = { week:wk, opens:0, day:today(), dayOpens:0, claimed:[] }; if(old && old.opens) (E.raceHist = E.raceHist || {})[old.week] = old.opens; } if(E.race.day !== today()){ E.race.day = today(); E.race.dayOpens = 0; E.race.claimed = []; } return E.race; }
export let EV_RACE_Q = 0, EV_RACE_T = null;
export function evRaceCount(n){
  if(!n) return; const R = evRace();
  const prevCapped = Math.min(EV_RACE_DAY_CAP, R.dayOpens || 0);
  R.dayOpens += n;
  const nextCapped = Math.min(EV_RACE_DAY_CAP, R.dayOpens);
  const delta = Math.max(0, nextCapped - prevCapped);
  if(delta > 0){
    R.opens += delta; E_best(R.opens);
    if(Cloud.loggedIn && EV.ok){ EV_RACE_Q += delta; if(!EV_RACE_T) EV_RACE_T = setTimeout(evRaceFlush, 4000); }
  }
}
export function E_best(n){ const E = evS(); E.stat.raceBest = Math.max(E.stat.raceBest || 0, n); }
export async function evRaceFlush(){
  if(EV_RACE_T){ clearTimeout(EV_RACE_T); EV_RACE_T = null; }
  if(!EV_RACE_Q || !Cloud.loggedIn || !EV.ok) return;
  const n = Math.min(1000, EV_RACE_Q); EV_RACE_Q -= n;
  try{
    const r = await evRpc("mg_race_add", { p_n:n });
    if(r && r.ok){
      const R = evRace();
      if(r.opens !== undefined) R.opens = Math.max(R.opens, +r.opens || 0);
      if(r.today !== undefined) R.dayOpens = Math.max(R.dayOpens, +r.today || 0);
    } else if(r && r.error === "too_fast"){ EV_RACE_Q += n; }
  }catch(e){ EV_RACE_Q += n; }
  if(EV_RACE_Q && !EV_RACE_T) EV_RACE_T = setTimeout(evRaceFlush, 4000);
}
if(!import.meta.env.VITEST && typeof window !== "undefined"){
  window.addEventListener("pagehide", () => { if(EV_RACE_Q > 0) evRaceFlush(); });
  document.addEventListener("visibilitychange", () => { if(document.visibilityState === "hidden" && EV_RACE_Q > 0) evRaceFlush(); });
}
export function evRaceNpcs(wk){
  if(evBal.raceNpcs) return evBal.raceNpcs(wk);
  const p = Math.min(1, (evNow() - wk * 864e5 * EV_WEEK_DAYS) / (864e5 * EV_WEEK_DAYS));
  return npcPick("race:" + wk, 40, .3, 5).map(n => { const h = hnum("rn:" + wk + ":" + n.id); return { npc:true, id:n.id, name:n.name, avatar:arTeam(n).avatar, opens:Math.floor((300 + Math.max(0, 300 - n.b.i) * 40 + h % 6000) * p), title:typeof npcTitle === "function" ? npcTitle(n.b.i) : "" }; });
}
export async function evRaceBoard(wk){
  const rows = evRaceNpcs(wk); let r = null;
  try{ [r] = await Promise.all([evRpc("mg_race_board", { p_week:wk }), ensureFriendsLoaded()]); }catch(e){}
  ((r && r.players) || []).forEach(x => {
    const isMe = !!(x.me || (Cloud.user && x.id === Cloud.user));
    rows.push({ id:x.id, uid:x.uid, name:x.name, lv:x.lv, opens:+x.opens, avatar:x.avatar, me:isMe, title:evTitleOf({ ...x, me:isMe }) });
  });
  const E = evS(), mine = wk === evSeason(EV_WEEK_DAYS) ? evRace().opens : (E.raceHist || {})[wk] || 0;
  const me = rows.find(x => x.me); if(me){ me.opens = Math.max(me.opens, mine); me.title = evTitleOf(me); } else if(mine) rows.push({ me:true, name:S.name, lv:S.lv, opens:mine, avatar:(avatarEntry() || ENTRIES[0]).key, title:evTitleOf({ me:true }) });
  rows.sort((a, b) => b.opens - a.opens); rows.forEach((x, i) => { x.rank = i + 1; }); return rows;
}
export async function evRaceSettle(){
  const E = evS(), wk = evSeason(EV_WEEK_DAYS) - 1, n = (E.raceHist || {})[wk]; E.racePaid = E.racePaid || {};
  if(!n || E.racePaid[wk]) return;
  const rows = await evRaceBoard(wk), me = rows.find(x => x.me); if(!me) return;
  const rw = me.rank === 1 ? { legend:2, gold:5 } : me.rank <= 3 ? { legend:1, gold:3 } : me.rank <= 10 ? { gold:3 } : { gold:1 };
  E.racePaid[wk] = 1; if(me.rank === 1) E.stat.raceKing = (E.stat.raceKing || 0) + 1; addPacksTo(rw); save(); refresh();
  openSheet(sheetHd("上週開包爭鋒結算") + `<p style="text-align:center;font-size:15px">上週開了 <b>${fmt(n)}</b> 包，排名第 <b>${me.rank}</b> 名</p><div class="rwds" id="ev-rw"></div><div class="acts"><button class="pbtn gold" type="button" data-x>收下</button></div>`);
  rewardRow($("ev-rw"), rw, 60);
}
export function evRaceView(b){
  const R = evRace(), done = EV_RACE_MS.filter(m => R.claimed.includes(m[0]));
  const claimable = EV_RACE_MS.filter(([n]) => R.dayOpens >= n && !R.claimed.includes(n));
  const capped = Math.min(EV_RACE_DAY_CAP, R.dayOpens);
  b.innerHTML = `<div class="panel ev-hero race"><div class="ev-kick">開包爭鋒 · 本週剩 ${evLeft(EV_WEEK_DAYS)}</div><h3>誰是開包之王</h3><p>本週開越多卡包，排名越前面；每天開到指定數量還有階段獎勵（每日計入本週排行上限 ${fmt(EV_RACE_DAY_CAP)} 包，跨日重置）。</p>
      <div class="ev-chips"><span>本週計分：<b>${fmt(R.opens)}</b> 包</span><span>今日計分：<b>${fmt(capped)}</b> / ${fmt(EV_RACE_DAY_CAP)} 包</span></div></div>
    <div class="panel"><div class="goal">今日階段獎勵<span>${done.length} / ${EV_RACE_MS.length}</span></div><div class="ev-ms" id="ev-ms"></div>
      <div class="ev-bar"><i style="width:${Math.min(100, R.dayOpens / 2000 * 100)}%"></i></div>
      ${R.dayOpens >= EV_RACE_DAY_CAP ? `<p class="muted" style="margin:6px 0 0;font-size:11.5px;text-align:center">今日已達 ${fmt(EV_RACE_DAY_CAP)} 包計分上限，明天 00:00 重置後可繼續衝榜！</p>` : ""}</div>
    <div class="acts">${claimable.length > 1 ? `<button class="pbtn gold" type="button" id="ev-rall">⚡ 一鍵領取（${claimable.length}）</button>` : ""}<button class="obtn" type="button" id="ev-rb">本週排行</button><button class="pbtn gold" type="button" id="ev-ropen">去開包</button></div>
    <p class="muted" style="text-align:center;margin-top:8px">每週結束依排名發獎：第 1 名「開包之王」稱號進度、傳說包 ×2</p>`;
  EV_RACE_MS.forEach(([n, rw]) => {
    const got = R.claimed.includes(n), can = R.dayOpens >= n && !got, el = document.createElement("button"); el.type = "button";
    el.className = "ev-m" + (got ? " got" : can ? " can" : ""); el.innerHTML = `<b>${n}</b><small>${rwText(rw)}</small><em>${got ? "已領取" : can ? "領取" : "未達成"}</em>`;
    el.addEventListener("click", () => { if(!can) return; R.claimed.push(n); addPacksTo(rw); save(); SFX.coin(); toast("獲得 " + rwText(rw)); refresh(); btView("race"); });
    $("ev-ms").appendChild(el);
  });
  const rall = $("ev-rall");
  if(rall) rall.addEventListener("click", () => {
    const tot = {};
    claimable.forEach(([n, rw]) => { R.claimed.push(n); for(const k in rw) tot[k] = (tot[k] || 0) + rw[k]; });
    addPacksTo(tot); save(); SFX.coin(); toast("一鍵領取：" + rwText(tot)); refresh(); btView("race");
  });
  $("ev-rb").addEventListener("click", () => evBoardSheet("開包爭鋒 · 本週排行", evRaceBoard(R.week), x => `${fmt(x.opens)} 包`));
  $("ev-ropen").addEventListener("click", () => { btClose(); go("home"); });
  evRaceSettle();
}

/* =========================================================
   4. 戰團
   ========================================================= */
export function evBadge(id){ const b = EV_BADGES.find(x => x[0] === id) || EV_BADGES[0]; return `<span class="ev-badge" style="--bc:${b[1]}">${b[2]}</span>`; }
export const EV_NPC_GUILD = ["星海議會", "裂隙守望者", "萬象書院", "混沌獵人", "黃昏騎士團", "異界旅團", "龍脈結社", "月影商會", "鐵壁同盟", "流星劍閣", "深淵觀測所", "翡翠之森", "破曉之刃", "時空裁判所", "七彩虹橋", "霜火教團", "雷鳴部落", "古神遺民", "史萊姆之家", "歐皇俱樂部"];
export const EV_WORLD_NOTICES = {
  "星海議會":"仰望星海，共抗混沌！歡迎每日建設與討伐的召喚師",
  "裂隙守望者":"守望多元裂隙，有空建設和打混沌就好，輕鬆不內捲",
  "萬象書院":"圖鑑收集控與陣容研究者的據點，歡迎一起切磋交流",
  "混沌獵人":"專攻混沌入侵與戰團戰！每天記得打滿討伐拿傳說包",
  "黃昏騎士團":"騎士誓約，不離不棄，歡迎萌新與老手同行",
  "異界旅團":"穿梭萬界收集奇珍異獸，佛系開包天天建設",
  "龍脈結社":"尋找神話血脈與稀有變體，歡迎一起衝刺每週任務",
  "月影商會":"資源互助、穩紮穩打，戰團商店每週搬空傳說包",
  "鐵壁同盟":"固若金湯的防守陣線，歡迎高戰力與熱血召喚師",
  "流星劍閣":"出招如流星，戰團戰衝榜必爭！",
  "深淵觀測所":"記錄每隻污染生靈的弱點，齊心擊退混沌之主",
  "翡翠之森":"溫馨休閒戰團，每天簽到建設拿戰團幣即可",
  "破曉之刃":"衝破混沌長夜，每週任務全團合力達標！",
  "時空裁判所":"維護次元秩序，天梯強者與試煉高手雲集",
  "七彩虹橋":"祝各位召喚師抽卡七彩閃光、歐氣滿滿！",
  "霜火教團":"冰與火的極致對決，歡迎熱愛對戰的夥伴",
  "雷鳴部落":"雷厲風行，建設速度第一名！",
  "古神遺民":"追尋遠古形態與神話傳說，歡迎志同道合者",
  "史萊姆之家":"誰說史萊姆不能當主角？萌物愛好者大本營",
  "歐皇俱樂部":"進團吸歐氣，祝你下一包直接雙黃神話！"
};
export function evWorldNotice(name, raw){
  const clean = raw && !/NPC/i.test(raw) ? raw : "";
  return clean || EV_WORLD_NOTICES[name] || "歡迎活躍召喚師加入，一起建設與討伐混沌！";
}
export function evNpcGuilds(wk){
  if(evBal.npcGuilds) return evBal.npcGuilds(wk);
  const p = Math.min(1, (evNow() - wk * 864e5 * EV_WEEK_DAYS) / (864e5 * EV_WEEK_DAYS));
  return EV_NPC_GUILD.map((n, i) => { const h = hnum("ng:" + wk + ":" + i); return { npc:true, name:n, badge:EV_BADGES[h % EV_BADGES.length][0], lv:3 + (hnum("ngl:" + i) % 22), members:12 + (h % 30), war:Math.floor((300 + h % 3200) * p), chaos:Math.floor((200000 + h % 2600000) * Math.pow(p, .9)) }; });
}
export function evWorldGuild(name, wk){
  if(!name || !EV_NPC_GUILD.includes(name)) return null;
  const w = wk ?? evSeason(EV_WEEK_DAYS);
  const wg = evNpcGuilds(w).find(x => x.name === name);
  if(!wg) return null;
  const npcCount = Math.min(28, Math.max(8, wg.members || 12));
  const cap = Math.max(30, 20 + (wg.lv || 1));
  const prog = Math.min(1, Math.max(.08, (evNow() - w * 864e5 * EV_WEEK_DAYS) / (864e5 * EV_WEEK_DAYS)));
  const act = .35 + (hnum("gbld:" + w + ":" + name) % 30) / 100;
  const builds = Math.max(2, Math.floor(npcCount * act * EV_WEEK_DAYS * prog * .65));
  return { ...wg, npcCount, cap, builds, notice:evWorldNotice(name, "") };
}
export function evWorldGuildMembers(name, wk, count, realHasLeader){
  const L = npcList(), used = new Set(), picked = [];
  L.forEach(n => { if(npcGuild(n.b.i) === name && !used.has(n.id)){ used.add(n.id); picked.push(n); } });
  if(picked.length < count){
    const r = rng(hnum("gm-fill:" + name));
    for(let tries = 0; picked.length < count && tries < 400; tries++){
      const n = L[Math.floor(r() * Math.min(L.length, 600))];
      if(n && !used.has(n.id)){ used.add(n.id); picked.push(n); }
    }
  }
  picked.sort((a, b) => a.b.i - b.b.i);
  const prog = Math.min(1, Math.max(.08, (evNow() - wk * 864e5 * EV_WEEK_DAYS) / (864e5 * EV_WEEK_DAYS)));
  const now = evNow(), eliteCap = realHasLeader ? 4 : 5;
  return picked.slice(0, count).map((n, idx) => {
    const t = arTeam(n), h = hnum("gmc:" + wk + ":" + n.id);
    const role = !realHasLeader && idx === 0 ? "leader" : idx < eliteCap ? "elite" : "member";
    const week = Math.floor((14 + (h % 66) + (role === "leader" ? 28 : role === "elite" ? 14 : 0)) * prog);
    const contrib = week + 120 + ((h >>> 6) % 1400) + (role === "leader" ? 600 : role === "elite" ? 260 : 0);
    return {
      npc:true, id:n.id, name:n.name, role, lv:n.b.lv, power:t.power, avatar:t.avatar, cards:t.cards, guild:name, rank:n.b.i + 1,
      title:typeof npcTitle === "function" ? npcTitle(n.b.i) : "",
      seen_ago:arNpcSeen(n.b, now), week, contrib
    };
  });
}
export function evGuildMerged(me){
  const wk = me.week || evSeason(EV_WEEK_DAYS), wg = evWorldGuild(me.guild && me.guild.name, wk);
  const realMembers = me.members || [];
  if(!wg) return { g:me.guild, w:me.week_stat, members:realMembers, realCount:realMembers.length, world:false };
  const lv = Math.max(me.guild.lv || 1, wg.lv || 1);
  const cap = Math.max(me.guild.cap || 20, wg.cap, 20 + lv);
  const lvExp = l => 150 * Math.pow(l - 1, 2);
  const baseExp = lv >= 30 ? lvExp(30) : lvExp(lv) + Math.floor((lvExp(lv + 1) - lvExp(lv)) * ((hnum("gexp:" + wk + ":" + me.guild.name) % 66 + 16) / 100));
  const exp = Math.max(me.guild.exp || 0, baseExp + (me.guild.exp || 0));
  const notice = evWorldNotice(me.guild.name, me.guild.notice);
  const realHasLeader = realMembers.some(m => m.role === "leader");
  const npcCount = Math.max(0, Math.min(wg.npcCount, cap - realMembers.length));
  const npcMems = evWorldGuildMembers(me.guild.name, wk, npcCount, realHasLeader);
  const roleRank = { leader:0, elite:1, member:2 };
  const members = [...realMembers, ...npcMems].sort((a, b) => (roleRank[a.role] ?? 2) - (roleRank[b.role] ?? 2) || (b.week || 0) - (a.week || 0) || (b.contrib || 0) - (a.contrib || 0));
  const w0 = me.week_stat || { war_pts:0, chaos_dmg:0, builds:0 };
  const w = { war_pts:(w0.war_pts || 0) + (wg.war || 0), chaos_dmg:(+w0.chaos_dmg || 0) + (wg.chaos || 0), builds:(w0.builds || 0) + (wg.builds || 0) };
  return { g:{ ...me.guild, lv, cap, exp, notice }, w, members, realCount:realMembers.length, world:true };
}
export async function evGuildView(b){
  if(!Cloud.loggedIn){ b.innerHTML = `<div class="panel ev-hero guild"><h3>戰團</h3><p>召喚師們結成戰團，一起建設、討伐混沌、和其他戰團一較高下。</p></div><div class="empty">登入雲端帳號後才能加入戰團<br><br><button class="pbtn gold" type="button" id="ev-glog">登入／註冊</button></div>`; $("ev-glog").addEventListener("click", () => { btClose(); showAccount("login"); }); return; }
  b.innerHTML = `<p class="muted" style="text-align:center;padding:30px 0">讀取戰團資料…</p>`;
  let me; try{ [me] = await Promise.all([evRpc("mg_guild_me"), ensureFriendsLoaded()]); }catch(e){ b.innerHTML = `<div class="empty">讀取失敗：${esc(e.message)}</div>`; return; }
  if(BT.view !== "guild") return;
  if(!EV.ok || !me){ b.innerHTML = `<div class="empty">戰團功能還沒啟用（需要管理員到 Supabase 執行 supabase/events.sql）</div>`; return; }
  EV.g = me;
  if(!me.guild){ evGuildJoinView(b); return; }
  const M = evGuildMerged(me), g = M.g, my = me.my, w = M.w, lvExp = l => 150 * Math.pow(l - 1, 2), cur = g.exp - lvExp(g.lv), need = Math.max(1, lvExp(g.lv + 1) - lvExp(g.lv));
  b.innerHTML = `<div class="panel ev-ghead"><div class="ev-gtop">${evBadge(g.badge)}<div class="grow"><b>${esc(g.name)}</b><small>Lv ${g.lv} · ${M.members.length} / ${g.cap} 人 · 我是 <span class="ev-role ${my.role}">${EV_ROLE[my.role]}</span></small></div></div>
      <div class="ev-bar" title="經驗"><i style="width:${g.lv >= 30 ? 100 : Math.min(100, Math.max(0, cur / need * 100))}%"></i></div><small class="muted">經驗 ${fmt(g.exp)}${g.lv >= 30 ? "（已滿級）" : ` · 升級還差 ${fmt(Math.max(0, lvExp(g.lv + 1) - g.exp))}`}</small>
      <div class="ev-notice">📢 ${g.notice ? esc(g.notice) : '<span class="muted">暫無公告</span>'}${my.role !== "member" ? ' <button class="ev-link" type="button" id="ev-gnote">編輯</button>' : ""}</div>
      <div class="ev-chips"><span>本週戰團戰 <b>${fmt(w.war_pts)}</b> 分</span><span>混沌傷害 <b>${evBig(w.chaos_dmg)}</b></span><span>建設 <b>${w.builds}</b> 次</span><span>戰團幣 <b>${fmt(evS().gcoin)}</b></span></div></div>
    <div class="ev-gtabs">${[["home","建設"],["mem","議事廳"],["task","任務"],["shop","商店"],["war","戰團戰"],["rank","排名"]].map(([k, n]) => `<button type="button" data-t="${k}" class="${EV.gtab === k ? "on" : ""}">${n}</button>`).join("")}</div><div id="ev-gb"></div>`;
  b.querySelectorAll(".ev-gtabs button").forEach(x => x.addEventListener("click", () => { EV.gtab = x.dataset.t; b.querySelectorAll(".ev-gtabs button").forEach(y => y.classList.toggle("on", y === x)); evGuildTab(); }));
  const nt = $("ev-gnote"); if(nt) nt.addEventListener("click", async () => { const v = prompt("戰團公告（最多 120 字）", g.notice || ""); if(v === null) return; const r = await evRpc("mg_guild_manage", { p_action:"notice", p_target:null, p_text:v }); toast(r && r.ok ? "已更新公告" : "沒有權限"); btView("guild"); });
  evGuildTab();
}
export function evGuildTab(){
  const box = $("ev-gb"), me = EV.g; if(!box || !me) return; const t = EV.gtab;
  if(t === "home") return evGuildBuild(box, me);
  if(t === "mem") return evGuildMembers(box, me);
  if(t === "task") return evGuildTasks(box, me);
  if(t === "shop") return evGuildShop(box, me);
  if(t === "war") return evGuildWar(box, me);
  if(t === "rank") return evGuildRank(box, me);
}
export function evGuildBuild(box, me){
  const done = me.my.builds || [], rows = [["dust", "碎片建設", "捐出 100 碎片", "經驗 +100 · 貢獻 +10 · 戰團幣 +20", () => S.dust >= 100, () => { S.dust -= 100; }],
    ["pack", "卡包建設", "捐出 5 個基礎包", "經驗 +80 · 貢獻 +8 · 戰團幣 +16", () => (S.packs.basic || 0) >= 5, () => { S.packs.basic -= 5; }]];
  box.innerHTML = `<p class="muted" style="margin:4px 2px 8px">每天每種建設各一次，提升戰團等級（人數上限 +1／級），也能賺戰團幣到商店換卡包。</p>` + rows.map(r => `<div class="panel ev-build"><div class="grow"><b>${r[1]}</b><small>${r[2]}</small><small class="ev-gain">${r[3]}</small></div><button class="${done.includes(r[0]) ? "obtn" : "pbtn gold"}" type="button" data-k="${r[0]}" ${done.includes(r[0]) ? "disabled" : ""}>${done.includes(r[0]) ? "今天已建設" : "建設"}</button></div>`).join("");
  box.querySelectorAll("button[data-k]").forEach(bt => bt.addEventListener("click", async () => {
    const r = rows.find(x => x[0] === bt.dataset.k); if(!r[4]()){ toast(r[0] === "dust" ? "碎片不夠（需要 100）" : "基礎包不夠（需要 5 個）"); return; }
    bt.disabled = true; const res = await evRpc("mg_guild_build", { p_kind:r[0] }).catch(e => ({ ok:false, error:e.message }));
    if(res && res.ok){ r[5](); const E = evS(); E.gcoin += r[0] === "dust" ? 20 : 16; E.stat.builds = (E.stat.builds || 0) + 1; save(); SFX.coin(); toast(`建設成功！經驗 +${res.exp}、貢獻 +${res.contrib}`); refresh(); btView("guild"); }
    else { toast(res && res.error === "done_today" ? "今天已經建設過了" : "建設失敗：" + ((res && res.error) || "")); bt.disabled = false; }
  }));
}
export function evGuildMembers(box, me){
  const my = me.my.role, M = evGuildMerged(me), list = M.members;
  const online = list.filter(m => m.id === Cloud.user || presence({ seen_ago:m.seen_ago }).on).length;
  box.innerHTML = `<div class="ev-mhead"><span>成員（${list.length} 人 · ${online} 人在線 · 點頭像看名片）</span><span>本週／累計貢獻</span></div>`;
  list.forEach(m => {
    const self = m.id === Cloud.user, pr = presence({ seen_ago:self ? 0 : m.seen_ago }), acts = [];
    const nm = displayNameOf({ ...m, me:self }), ttl = evTitleOf({ ...m, me:self });
    const avaKey = self ? (avatarEntry() || ENTRIES[0]).key : (m.avatar || evAva(m.id || m.name));
    if(!self && !m.npc && my === "leader"){ acts.push(m.role === "member" ? ["elite", "升為尖兵"] : m.role === "elite" ? ["member", "降為士卒"] : null, ["leader", "轉讓戰團長"], ["kick", "踢出"]); }
    else if(!self && !m.npc && my === "elite" && m.role === "member") acts.push(["kick", "踢出"]);
    const d = document.createElement("div");
    d.className = "panel ev-mem" + (self ? " me" : "");
    d.innerHTML = `<div class="ev-mav" role="button" tabindex="0" title="查看詳情"><i class="pdot ${pr.on ? "on" : ""}"></i></div>
      <div class="grow"><b class="ev-pclk" role="button" tabindex="0">${esc(nm)}</b>${friendNoteTag({ ...m, me:self })} <span class="ev-role ${m.role}">${EV_ROLE[m.role]}</span>${self ? ' <em class="ar-me-tag">你</em>' : ""}${ttl && typeof ttlHtml === "function" ? ttlHtml(ttl) : ""}
      <small>Lv ${fmt(m.lv)} · 戰力 ${fmt(m.power)}${pr.text ? ` · <span class="${pr.on ? "pon" : ""}">${pr.text}</span>` : ""}</small>
      ${acts.filter(Boolean).length ? `<div class="ev-macts">${acts.filter(Boolean).map(a => `<button class="obtn" type="button" data-a="${a[0]}" data-u="${m.id}" data-n="${esc(nm)}">${a[1]}</button>`).join("")}</div>` : ""}</div>
      <div class="ev-mc"><b>${fmt(m.week)}</b><small>${fmt(m.contrib)}</small></div>`;
    const av = d.querySelector(".ev-mav");
    av.appendChild(evAvaEl(avaKey));
    const openProf = () => showSummonerSheet({ ...m, me:self, avatar:avaKey, guild:M.g.name });
    av.addEventListener("click", openProf);
    d.querySelector(".ev-pclk").addEventListener("click", openProf);
    box.appendChild(d);
  });
  box.insertAdjacentHTML("beforeend", `<div class="acts"><button class="obtn" type="button" id="ev-gleave" style="color:#c0392b">${my === "leader" && M.realCount > 1 ? "轉讓後才能退出" : "退出戰團"}</button></div>`);
  box.querySelectorAll("button[data-a]").forEach(bt => bt.addEventListener("click", async () => {
    const a = bt.dataset.a, n = bt.dataset.n, txt = { elite:`把 ${n} 升為戰團尖兵？`, member:`把 ${n} 降為戰團士卒？`, leader:`把戰團長轉讓給 ${n}？你會變成戰團尖兵。`, kick:`把 ${n} 踢出戰團？` }[a];
    if(!confirm(txt)) return; const r = await evRpc("mg_guild_manage", { p_action:a, p_target:bt.dataset.u, p_text:null });
    toast(r && r.ok ? "已完成" : { no_right:"沒有權限", elite_full:"戰團尖兵最多 5 位", bad_target:"找不到這位成員" }[r && r.error] || "操作失敗"); btView("guild");
  }));
  $("ev-gleave").addEventListener("click", async () => {
    if(my === "leader" && M.realCount > 1){ toast("請先把戰團長轉讓給其他成員"); return; }
    if(!confirm(my === "leader" && M.realCount <= 1 && !M.world ? "你是最後一位成員，退出後戰團會解散。確定？" : "確定退出戰團？")) return;
    const r = await evRpc("mg_guild_leave"); toast(r && r.ok ? (r.dissolved ? "戰團已解散" : "已退出戰團") : "退出失敗"); EV.gtab = "home"; btView("guild");
  });
}
export const EV_GTASKS = [["builds", "全團建設 20 次", 20, { gold:1, basic:3 }], ["war", "戰團戰累積 200 分", 200, { gold:2 }], ["chaos", "混沌傷害累積 30 萬", 300000, { lucky:2, gold:1 }], ["chaos2", "混沌傷害累積 150 萬", 1500000, { legend:1 }]];
export function evGuildTasks(box, me){
  const E = evS(), w = evGuildMerged(me).w, key = me.guild.id + ":" + me.week; E.gtask = E.gtask && E.gtask.k === key ? E.gtask : { k:key, got:[] };
  const val = id => id === "builds" ? w.builds : id === "war" ? w.war_pts : +w.chaos_dmg;
  box.innerHTML = `<p class="muted" style="margin:4px 2px 8px">每週全團一起完成，每位成員各自領一次獎勵。</p>` + EV_GTASKS.map(([id, n, goal, rw]) => { const v = val(id), ok = v >= goal, got = E.gtask.got.includes(id);
    return `<div class="panel ev-build"><div class="grow"><b>${n}</b><small>${evBig(Math.min(v, goal))} / ${evBig(goal)} · 獎勵：${rwText(rw)}</small><div class="ev-bar"><i style="width:${Math.min(100, v / goal * 100)}%"></i></div></div>
      <button class="${ok && !got ? "pbtn gold" : "obtn"}" type="button" data-t="${id}" ${ok && !got ? "" : "disabled"}>${got ? "已領取" : ok ? "領取" : "進行中"}</button></div>`; }).join("");
  box.querySelectorAll("button[data-t]").forEach(bt => bt.addEventListener("click", () => { const t = EV_GTASKS.find(x => x[0] === bt.dataset.t); E.gtask.got.push(t[0]); addPacksTo(t[3]); save(); SFX.coin(); toast("獲得 " + rwText(t[3])); refresh(); evGuildTab(); }));
}
export const EV_SHOP = [["basic", 30, 10], ["lucky", 80, 4], ["variant", 60, 4], ["gold", 150, 2], ["super", 220, 2], ["legend", 600, 1]];
export function evGuildShop(box){
  const E = evS(), wk = evSeason(EV_WEEK_DAYS); E.gshop = E.gshop && E.gshop.week === wk ? E.gshop : { week:wk, n:{} };
  box.innerHTML = `<p class="muted" style="margin:4px 2px 8px">戰團幣 <b>${fmt(E.gcoin)}</b>（建設、戰團戰、討伐混沌可以獲得）· 每週限購</p><div class="ev-shop" id="ev-shop"></div>`;
  EV_SHOP.filter(x => PACKS[x[0]]).forEach(([k, price, lim]) => { const n = E.gshop.n[k] || 0, el = document.createElement("div"); el.className = "panel ev-item";
    el.appendChild(packEl(k, 60)); el.insertAdjacentHTML("beforeend", `<b>${PACKS[k].n}</b><small>本週 ${n} / ${lim}</small><button class="pbtn gold" type="button" ${n >= lim || E.gcoin < price ? "disabled" : ""}>${price} 幣</button>`);
    el.querySelector("button").addEventListener("click", () => { if(E.gcoin < price || (E.gshop.n[k] || 0) >= lim) return; E.gcoin -= price; E.gshop.n[k] = (E.gshop.n[k] || 0) + 1; addPacksTo({ [k]:1 }); save(); SFX.coin(); toast(`獲得 ${PACKS[k].n}`); refresh(); evGuildShop(box); });
    $("ev-shop").appendChild(el); });
}
export async function evGuildWar(box, me){
  box.innerHTML = `<p class="muted" style="margin:4px 2px 8px">挑戰其他戰團的守護者：勝 +10、敗 +2 戰團戰積分。每天 ${EV_GWAR_DAY} 次，同一位對手每天一次。本週戰團排名依戰團戰積分。</p><p class="muted">今天剩餘 <b>${Math.max(0, EV_GWAR_DAY - (me.my.war_hits || 0))}</b> 次</p><div id="ev-gw"></div>`;
  const L = $("ev-gw"); if(!L) return;
  const E = evS(); E.gwarHit = E.gwarHit && E.gwarHit.day === today() ? E.gwarHit : { day:today(), ids:[] };
  const mkRow = t => {
    const nm = displayNameOf(t), avaKey = t.avatar || evAva(t.id || t.name);
    const d = document.createElement("div"); d.className = "panel ev-mem";
    d.innerHTML = `<div class="ev-mav" role="button" tabindex="0" title="查看詳情"></div><div class="grow"><div class="ev-onm"><b class="ev-pclk" role="button" tabindex="0">${esc(nm)}</b>${friendNoteTag(t)}${t.title && typeof ttlHtml === "function" ? ttlHtml(t.title) : ""}</div><small>${evBadge(t.badge)} ${esc(t.guild)} · 戰力 ${fmt(t.power)}</small><div class="ev-gwc"></div></div><button class="pbtn gold" type="button">挑戰</button>`;
    const av = d.querySelector(".ev-mav");
    av.appendChild(evAvaEl(avaKey));
    const openProf = () => showSummonerSheet({ ...t, avatar:avaKey });
    av.addEventListener("click", openProf);
    d.querySelector(".ev-pclk").addEventListener("click", openProf);
    d.querySelector(".ev-gwc").appendChild(btCardRow(t.cards, { owner:`${nm} 的防守隊` }));
    d.querySelector(":scope > button").addEventListener("click", () => { if((me.my.war_hits || 0) >= EV_GWAR_DAY){ toast("今天的戰團戰次數用完了"); return; } if(!t.cards.length){ toast("對手沒有防守隊"); return; }
      btView("pre", { kind:"gwar", name:nm, cards:t.cards, scale:1, label:"戰團戰", from:"guild", target:String(t.id), title:t.title || "" }); });
    return d;
  };
  const instant = [];
  npcPick("gwar:" + today() + ":" + me.guild.id, 18, .4).filter(n => { const gn = npcGuild(n.b.i); return gn && gn !== me.guild.name; }).slice(0, 6).forEach(n => { const I = npcInfo(n);
    instant.push({ npc:true, id:I.id, name:I.name, avatar:I.avatar, lv:I.lv, guild:I.guild, badge:EV_BADGES[hnum("ngb:" + I.guild) % EV_BADGES.length][0], power:I.power, cards:I.cards, title:I.title }); });
  instant.filter(x => !E.gwarHit.ids.includes(String(x.id))).forEach(t => L.appendChild(mkRow(t)));
  if(!L.children.length) L.innerHTML = `<div class="empty" style="padding:20px 0">今天的對手都打過了，明天再來！</div>`;

  if(Cloud.loggedIn && EV.ok){
    try{
      const [list] = await Promise.all([Cloud.req("/rest/v1/rpc/mg_gwar_targets", { method:"POST", body:{}, timeoutMs:3500 }).then(x => x || []), ensureFriendsLoaded()]);
      if(!$("ev-gw")) return;
      const realRows = list.map(t => ({ id:t.id, name:t.name, avatar:t.avatar, lv:t.lv, guild:t.guild, badge:t.badge, power:t.power, cards:(t.showcase || []).map(unsnap).filter(Boolean).slice(0, 3), title:evTitleOf({ ...t, title:snapTitleSafe(t.showcase) }), real:true }))
        .filter(x => x.cards.length && !E.gwarHit.ids.includes(String(x.id)));
      if(realRows.length){
        const emp = L.querySelector(".empty"); if(emp) emp.remove();
        realRows.reverse().forEach(t => L.prepend(mkRow(t)));
      }
    }catch(e){}
  }
}
export async function evGuildRank(box, me){
  box.innerHTML = `<p class="muted">讀取中…</p>`;
  let real = []; try{ real = (await evRpc("mg_guild_list", { p_q:"" })) || []; }catch(e){}
  const wk = evSeason(EV_WEEK_DAYS), rows = [];
  real.filter(g => g.members > 0 || (me && me.guild && me.guild.id === g.id))
    .forEach(g => {
      const wg = evWorldGuild(g.name, wk);
      const lv = wg ? Math.max(g.lv || 1, wg.lv) : g.lv;
      const cap = wg ? Math.max(g.cap || 20, wg.cap, 20 + lv) : (g.cap || 20 + lv);
      const members = wg ? Math.min(cap, Math.max(1, g.members) + wg.npcCount) : Math.max(1, g.members);
      const war = (g.war_pts || 0) + (wg ? (wg.war || 0) : 0);
      rows.push({ id:g.id, name:g.name, badge:g.badge, lv, members, war, mine:me && me.guild && me.guild.id === g.id });
    });
  const seen = new Set(rows.map(r => r.name));
  evNpcGuilds(wk).forEach(g => {
    if(!seen.has(g.name)){
      const wg = evWorldGuild(g.name, wk);
      rows.push({ ...g, members:wg ? wg.npcCount : g.members });
    }
  });
  rows.sort((a, b) => b.war - a.war);
  box.innerHTML = `<p class="muted" style="margin:4px 2px 8px">本週戰團戰積分排名</p>` + rows.slice(0, 40).map((g, i) => `<div class="ev-row${g.mine ? " me" : ""}"><span class="ev-rk">${i + 1}</span>${evBadge(g.badge)}<b>${esc(g.name)}<small> Lv ${g.lv} · ${g.members} 人</small></b><span class="ev-v">${fmt(g.war)} 分</span></div>`).join("");
}
export async function evGuildJoinView(b){
  b.innerHTML = `<div class="panel ev-hero guild"><div class="ev-kick">戰團 · 新手引導</div><h3>加入或建立戰團</h3>
      <p>還沒加入戰團？三步帶你輕鬆上手，每週免費白嫖黃金包與傳說包！</p>
      <div style="text-align:left;font-size:12.5px;line-height:1.65;margin-top:8px;padding:10px 12px;border-radius:12px;background:rgba(0,0,0,.22)">
        <div><b>① 免費加入戰團</b>：點下方任意戰團的「加入」，或按一鍵推薦入團（也可花 20 基礎包自建）。</div>
        <div><b>② 每日建設 & 戰團戰</b>：進團後每天點 2 下建設 + 打戰團戰，輕鬆賺戰團幣與全團週任務獎勵。</div>
        <div><b>③ 戰團商店換豪禮</b>：用戰團幣每週免費兌換幸運包、黃金包、超稀有包與傳說包！</div>
      </div>
      <div class="acts" style="margin-top:10px"><button class="pbtn gold" type="button" id="ev-gquick">⚡ 一鍵加入推薦戰團</button></div>
    </div>
    <div class="panel"><div class="goal">建立戰團<span>消耗 20 個基礎包</span></div><input class="io" id="ev-gn" maxlength="12" placeholder="戰團名稱（2~12 字）"><div class="ev-badges" id="ev-gbs"></div>
      <div class="acts"><button class="pbtn gold" type="button" id="ev-gc">建立</button></div></div>
    <div class="panel"><div class="goal">搜尋戰團</div><input class="io" id="ev-gq" placeholder="輸入戰團名稱，留空列出全部"><div id="ev-gl"><p class="muted">讀取中…</p></div></div>`;
  let badge = "g1", curList = []; const B = $("ev-gbs");
  EV_BADGES.forEach(x => { const bt = document.createElement("button"); bt.type = "button"; bt.className = "ev-bpick" + (x[0] === badge ? " on" : ""); bt.innerHTML = evBadge(x[0]); bt.addEventListener("click", () => { badge = x[0]; B.querySelectorAll(".ev-bpick").forEach(y => y.classList.toggle("on", y === bt)); }); B.appendChild(bt); });
  const joinGuild = async g => {
    if(g.world){
      let r = await evRpc("mg_guild_create", { p_name:g.name, p_badge:g.badge });
      if(r && r.error === "name_taken"){
        const found = ((await evRpc("mg_guild_list", { p_q:g.name })) || []).find(x => x.name === g.name);
        if(found) r = await evRpc("mg_guild_join", { p_gid:found.id });
      }
      if(r && r.ok){ SFX.coin(); toast(`歡迎加入「${g.name}」！去「建設」領今天的戰團幣吧`); btView("guild"); }
      else toast({ full:"戰團已滿", in_guild:"你已經在戰團裡了" }[r && r.error] || "加入失敗");
      return;
    }
    const r = await evRpc("mg_guild_join", { p_gid:g.id });
    if(r && r.ok){ SFX.coin(); toast(`歡迎加入「${g.name}」！去「建設」領今天的戰團幣吧`); btView("guild"); }
    else toast({ full:"戰團已滿", in_guild:"你已經在戰團裡了" }[r && r.error] || "加入失敗");
  };
  $("ev-gquick").addEventListener("click", async () => {
    const pick = curList.find(g => g.members < g.cap);
    if(!pick){ toast("正在載入推薦戰團，請稍候再按一次"); return; }
    await joinGuild(pick);
  });
  $("ev-gc").addEventListener("click", async () => {
    const n = $("ev-gn").value.trim(); if(n.length < 2){ toast("名稱至少 2 個字"); return; } if((S.packs.basic || 0) < 20){ toast("基礎包不夠（需要 20 個）"); return; }
    const r = await evRpc("mg_guild_create", { p_name:n, p_badge:badge });
    if(r && r.ok){ S.packs.basic -= 20; save(); refresh(); SFX.coin(); toast(`戰團「${n}」建立成功！`); btView("guild"); }
    else toast({ name_taken:"這個名稱已經有人用了", in_guild:"你已經在戰團裡了", bad_name:"名稱要 2~12 字" }[r && r.error] || "建立失敗");
  });
  const load = async () => {
    const q = $("ev-gq").value.trim(), wk = evSeason(EV_WEEK_DAYS);
    let real = []; try{ real = (await evRpc("mg_guild_list", { p_q:q })) || []; }catch(e){}
    real = real.filter(g => g.members > 0).map(g => {
      const wg = evWorldGuild(g.name, wk);
      if(!wg) return g;
      const lv = Math.max(g.lv || 1, wg.lv), cap = Math.max(g.cap || 20, wg.cap, 20 + lv);
      return { ...g, lv, cap, members:Math.min(cap, g.members + wg.npcCount), notice:evWorldNotice(g.name, g.notice) };
    });
    const seen = new Set(real.map(g => g.name));
    const world = evNpcGuilds(wk)
      .filter(g => !seen.has(g.name) && (!q || g.name.includes(q)))
      .map(g => {
        const wg = evWorldGuild(g.name, wk);
        return { ...g, cap:wg ? wg.cap : 30, members:wg ? wg.npcCount : Math.min(28, Math.max(8, g.members)), notice:evWorldNotice(g.name, ""), world:true };
      });
    const list = [...real, ...world];
    curList = list;
    const L = $("ev-gl"); if(!L) return;
    L.innerHTML = list.length ? "" : `<p class="muted" style="padding:10px 0">還沒有符合的戰團，自己建立一個吧！</p>`;
    list.forEach(g => { const d = document.createElement("div"); d.className = "ev-row"; d.innerHTML = `${evBadge(g.badge)}<b>${esc(g.name)}<small> Lv ${g.lv} · ${g.members} / ${g.cap} 人${g.notice ? " · " + esc(g.notice.slice(0, 20)) : ""}</small></b><button class="pbtn gold" type="button" ${g.members >= g.cap ? "disabled" : ""}>${g.members >= g.cap ? "已滿" : "加入"}</button>`;
      d.querySelector("button").addEventListener("click", () => joinGuild(g));
      L.appendChild(d); });
  };
  let tm = null; $("ev-gq").addEventListener("input", () => { clearTimeout(tm); tm = setTimeout(load, 400); });
  load();
}

/* 戰團戰結算：新版 mg_gwar_hit2 可以打人機；伺服器還沒更新時，真人對手退回舊版 */
export async function evGwarHit(target, win){
  try{ return await Cloud.rpc("mg_gwar_hit2", { p_target:String(target), p_win:win }); }
  catch(e){ if(!/mg_gwar_hit2|PGRST202|42883/i.test(e.message + (e.code || ""))) throw e;
    if(/^npc:/.test(target)) return { ok:false, error:"need_sql" };
    return await evRpc("mg_gwar_hit", { p_target:target, p_win:win }); }
}

/* =========================================================
   活動大廳
   ========================================================= */
export function evHub(b){
  const T = evTrial(), C = evChaosState(), R = evRace(), unread = storyUnreadCount();
  b.innerHTML = `<div class="ev-lore"><b>多元宇宙告急</b><p>召喚師們召喚了太多異次元生靈，世界之間開始互相碰撞崩毀。限時試煉、混沌討伐、開包爭鋒，證明你是最強的召喚師！所有活動都不消耗卡包。</p></div>
    <button class="ev-card race" type="button" id="ev-story"><div><small>新劇情 · 異界編年史</small><b>📖 主線劇情（5 章）</b><p>探索裂隙起源、混沌之潮與戰團秘辛，首讀送卡包</p></div><em>${unread ? `未讀 ${unread} 章` : "重溫劇情"}</em></button>
    <button class="ev-card trial" type="button" data-v="trial"><div><small>限時試煉 · 剩 ${evLeft(EV_TRIAL_DAYS)}</small><b>${esc(T.rule.n)}</b><p>${esc(T.rule.d)}</p></div><em>已勝 ${T.st.wins} 位</em></button>
    <button class="ev-card chaos" type="button" data-v="chaos"><div><small>混沌入侵 · 剩 ${evLeft(EV_WEEK_DAYS)}</small><b>${esc(evChaosBoss(C.week).name)}</b><p>全服討伐<span class="xr-word">污染（X）</span>生靈 · 支援一鍵掃蕩</p></div><em>今天 ${EV_CHAOS_DAY - C.dayHits} 次</em></button>
    <button class="ev-card race" type="button" data-v="race"><div><small>開包爭鋒 · 剩 ${evLeft(EV_WEEK_DAYS)}</small><b>誰是開包之王</b><p>開越多包排名越前，每日階段獎勵</p></div><em>今天 ${fmt(R.dayOpens)} 包</em></button>
    <button class="ev-card guild" type="button" data-v="guild"><div><small>戰團 · 新手引導</small><b>召喚師戰團</b><p>一鍵加入活躍戰團 · 每日建設換黃金／傳說包</p></div><em>›</em></button>`;
  $("ev-story").addEventListener("click", () => { SFX.tap(); showStoryList(); });
  b.querySelectorAll(".ev-card[data-v]").forEach(x => x.addEventListener("click", () => btView(x.dataset.v)));
}
export async function evBoardSheet(title, rowsP, val){
  openSheet(sheetHd(esc(title)) + `<div id="ev-bl"><p class="muted">讀取中…</p></div>`);
  const rows = await rowsP, L = $("ev-bl"); if(!L) return;
  const me = rows.find(x => x.me);
  L.innerHTML = "";
  const appendRow = (x, mineLabel) => {
    const nm = esc(displayNameOf(x)), tag = friendNoteTag(x), ttl = x.title && typeof ttlHtml === "function" ? ttlHtml(x.title) : "";
    const row = document.createElement("div");
    row.className = "ev-row" + (x.me ? " me" : "");
    row.innerHTML = `<span class="ev-rk">${x.rank}</span><span class="ev-av" role="button" tabindex="0" title="查看名片"></span><b class="ev-nm"><b class="ev-pclk" role="button" tabindex="0">${nm}</b>${tag}${ttl}${mineLabel ? "<small> 我的名次</small>" : ""}</b><span class="ev-v">${val(x)}</span>`;
    const av = row.querySelector(".ev-av");
    av.appendChild(evAvaEl(x.avatar || (x.me ? (avatarEntry() || ENTRIES[0]).key : evAva(x.id || x.name))));
    av.addEventListener("click", () => showSummonerSheet(x));
    row.querySelector(".ev-pclk").addEventListener("click", () => showSummonerSheet(x));
    L.appendChild(row);
  };
  if(me) appendRow(me, true);
  rows.slice(0, 50).forEach(x => appendRow(x, false));
}

/* =========================================================
   接上原本的程式
   ========================================================= */
export const EV_VIEWS = { events:[evHub, "活動"], trial:[evTrialView, "限時試煉"], chaos:[evChaosView, "混沌入侵"], race:[evRaceView, "開包爭鋒"], guild:[evGuildView, "戰團"] };
(function(){
  /* ① 新畫面 */
  for(const [k, [fn, title]] of Object.entries(EV_VIEWS)){
    btViews[k] = (b, arg) => {
      $("bt-rec").style.display = "none";
      try{ const p = fn(b, arg); if(p && p.catch) p.catch(e => { console.error(e); b.insertAdjacentHTML("afterbegin", `<p class="muted" style="color:#d0453a">${esc(e.message)}</p>`); }); }
      catch(e){ console.error(e); b.innerHTML = `<p class="muted" style="color:#d0453a">畫面出錯：${esc(e.message)}</p>`; }
    };
    btTitles[k] = title;
  }
  btHooks.onView.push((view, arg) => {
    if(view !== "pre"){ EV.team = null; EV.chaos = false; }
    if(view === "pre" && arg){ EV.team = arg.kind === "trial" ? arg.team : null; EV.chaos = arg.kind === "chaos"; }
  });
  btHooks.onClose.push(() => { EV.team = null; EV.chaos = false; EV.root = null; });
  /* 返回鍵：活動子畫面回活動大廳；從側邊按鈕打開的，回到最上層就關閉 */
  $("bt-back").addEventListener("click", ev => {
    if(["trial", "chaos", "race"].includes(BT.view)){ ev.stopImmediatePropagation(); btView(EV.root === "guild" ? "hub" : "events"); }
    else if((BT.view === "events" || BT.view === "guild") && EV.root === BT.view){ ev.stopImmediatePropagation(); btClose(); }
    else if(BT.view === "guild"){ ev.stopImmediatePropagation(); btView("events"); }
  }, true);

  /* ② 試煉用自己的隊伍 */
  btHooks.teamOverride = () => EV.team ? EV.team.map(u => S.cards.find(c => c.u === u)).filter(Boolean) : null;

  /* ③ 結算 */
  btHooks.onReward.push((kind, win, floor, txt) => {
    if(!["trial", "chaos", "gwar"].includes(kind)) return;
    const o = EV.cur || {}, E = evS();
    try{ if(typeof ttlAfterBattle === "function") ttlAfterBattle(win); }catch(e){}
    if(kind === "trial"){
      const T = evTrial(), id = String(o.opp || "");
      if(win && id && !T.st.beaten.includes(id)){
        T.st.beaten.push(id); T.st.wins++; E.stat.trialBest = Math.max(E.stat.trialBest || 0, T.st.wins);
        S.dust += EV_TRIAL_DUST; addPacksTo(EV_TRIAL_WIN);
        txt.push(`戰勝 ${o.name}！本期已戰勝 ${T.st.wins} 位`, `+${EV_TRIAL_DUST} 碎片、${rwText(EV_TRIAL_WIN)}`);
        const team = teamCards(); evRpc("mg_trial_win", { p_opp:id, p_team:team.map(c => ({ m:c.m, v:c.v || "base", s:c.sd, n:c.no })), p_power:teamPower(team) }).catch(() => {});
      }
      else if(win) txt.push("這位對手本期已經贏過了，不重複計算");
      else txt.push("落敗了，換個隊伍再挑戰（不會扣任何東西）");
      EV.tseed = (EV.tseed || 0) + 1;
    }
    if(kind === "chaos"){
      const u = BT.units || [], dmg = Math.round(u.filter(x => x.side === "B").reduce((a, x) => a + (x.max - Math.max(0, x.hp)), 0) * 10), C = evChaosState();
      C.dmg += dmg; C.dayHits++; E.stat.chaosDmg = (E.stat.chaosDmg || 0) + dmg; E.gcoin += 5;
      const dust = Math.min(300, Math.round(dmg / 60)), rw = dmg >= 12000 ? { gold:1, basic:2 } : dmg >= 6000 ? { lucky:1, basic:1 } : { basic:1 };
      S.dust += dust; addPacksTo(rw); txt.push(`造成 ${fmt(dmg)} 點混沌傷害`, `+${dust} 碎片、${rwText(rw)}、戰團幣 +5`);
      evRpc("mg_chaos_hit", { p_dmg:dmg }).catch(() => {});
    }
    if(kind === "gwar"){
      txt.push("戰團戰積分結算中…");
      evGwarHit(o.target, !!win).then(r => { if(r && r.ok){ const E2 = evS(); E2.gwarHit = E2.gwarHit && E2.gwarHit.day === today() ? E2.gwarHit : { day:today(), ids:[] }; E2.gwarHit.ids.push(String(o.target)); } const p = [...document.querySelectorAll("#bt-res .bt-result p")].find(x => /戰團戰積分/.test(x.textContent));
        if(r && r.ok){ if(win) E.gcoin += 10; save(); if(p) p.textContent = `戰團戰積分 +${r.pts}${win ? " · 戰團幣 +10" : ""} · 今天還剩 ${r.left} 次`; }
        else if(p) p.textContent = "戰團戰：" + ({ daily_cap:"今天的次數用完了", repeat:"今天已經打過這位對手", no_guild:"你不在戰團裡", bad_target:"對手已經不在戰團了", need_sql:"要打人機戰團，請管理員執行 v34 的 SQL" }[r && r.error] || "沒有計分"); }).catch(() => {});
    }
    save();
    try{ if(typeof ttlCheckNew === "function") ttlCheckNew(); }catch(e){}
    setTimeout(() => { const a = $("rs-again"); if(!a) return; const nb = a.cloneNode(true);
      nb.textContent = kind === "trial" ? "下一位對手" : kind === "chaos" ? "再次討伐" : "下一位對手";
      nb.addEventListener("click", () => btView(kind === "gwar" ? "guild" : kind)); a.replaceWith(nb); }, 0);
  });
  /* 記下這場的資料（v34：所有活動都不消耗卡包） */
  btHooks.onPre.push((b, o) => {
    EV.cur = o;
    if(o && o.kind === "chaos"){ const p = b.querySelector(".panel"); if(p) p.classList.add("xr-panel"); }
  });

  /* ④ 開包爭鋒：統計開了幾包 */
  onOpenPacks(r => { try{ evRaceCount(r.length); }catch(e){} });

  /* ⑤ 污染（X）卡：點開看資料時，最上面加一條說明 */
  onShowDetail(card => {
    try{ const d = $("detail"); d.classList.toggle("xr-detail", !!(card && card.x)); const old = d.querySelector(".xr-note"); if(old) old.remove();
      if(card && card.x){ const art = $("dt-art"); if(art) art.insertAdjacentHTML("beforebegin", `<div class="xr-note"><b class="xr-pill">X 污染</b> 多元宇宙崩毀時誕生的混沌生靈，被侵蝕的力量遠超原本的稀有度。<b>無法收服</b>，只能討伐。</div>`); } }catch(e){}
  });
  /* ⑤ 污染（X）卡的外觀 */
  onCardEl((d, c) => {
    if(c && c.x){ d.classList.add("xr"); const p = d.querySelector(".pill"); if(p){ p.className = "pill X"; p.textContent = "X " + info(c).pw; } d.querySelector(".art") && d.querySelector(".art").insertAdjacentHTML("beforeend", '<i class="xr-bolt"></i><i class="xr-bolt b2"></i>'); }
  });
  const _ue = btHooks.unitEl;
  btHooks.unitEl = function(u, side, orig){
    const d = _ue ? _ue(u, side, orig) : orig(u, side);
    if(EV.chaos && side === "foe"){ d.classList.add("xr-u"); const r = d.querySelector(".rbadge"); if(r){ r.className = "rbadge X"; r.textContent = "X"; } }
    return d;
  };

  /* ⑥ 新稱號 */
  if(typeof TITLES !== "undefined" && typeof TTL !== "undefined"){
    [["trialking", "試煉霸主", 4, "限時試煉大賽獲得前 3 名", () => [evS().stat.trialTop3 || 0, 1]],
     ["trialelite", "試煉精英", 3, "限時試煉大賽進入前 10 名", () => [evS().stat.trialTop10 || 0, 1]],
     ["trial30", "試煉挑戰者", 2, "單期限時試煉戰勝 20 位對手", () => [evS().stat.trialBest || 0, 20]],
     ["chaos", "混沌討伐者", 3, "對混沌生靈累積造成 10 萬傷害", () => [evS().stat.chaosDmg || 0, 100000]],
     ["chaos2", "滅世者", 4, "對混沌生靈累積造成 100 萬傷害", () => [evS().stat.chaosDmg || 0, 1000000]],
     ["guildsoul", "戰團之魂", 2, "累積完成 30 次戰團建設", () => [evS().stat.builds || 0, 30]],
     ["packking", "開包之王", 4, "開包爭鋒獲得週冠軍", () => [evS().stat.raceKing || 0, 1]]
    ].forEach(t => { if(!TTL[t[0]]){ TITLES.push(t); TTL[t[0]] = { id:t[0], n:t[1], tier:t[2], d:t[3], p:t[4] }; } });
  }
  /* ⑦ 新獎盃 */
  onTrophies(a => {
    const st = evS().stat, i = a.findIndex(x => x.hid);
    a.splice(i < 0 ? a.length : i, 0,
      { n:"試煉之路", d:v => `單期限時試煉戰勝 ${v} 位對手`, v:st.trialBest || 0, t:[3, 10, 20, 40] },
      { n:"混沌獵人", d:v => `累積造成 ${fmt(v)} 點混沌傷害`, v:st.chaosDmg || 0, t:[10000, 100000, 500000, 2000000] },
      { n:"戰團基石", d:v => `完成 ${v} 次戰團建設`, v:st.builds || 0, t:[5, 30, 100, 300] },
      { n:"爭鋒者", d:v => `一週內開啟 ${fmt(v)} 包`, v:st.raceBest || 0, t:[300, 1000, 3000, 10000] });
  });

  /* ⑧ 右側按鈕欄：轉世台、活動、戰團（左側放不下了） */
  const side = $("side");
  if(side){
    const R = document.createElement("aside"); R.className = "side side-r"; R.id = "side-r"; side.after(R);
    const fate = $("sd-fate"); if(fate){ const lab = fate.nextElementSibling && fate.nextElementSibling.tagName === "SMALL" ? fate.nextElementSibling : null; R.appendChild(fate); if(lab) R.appendChild(lab); }
    R.insertAdjacentHTML("beforeend", `<button class="sbtn ev-sb" type="button" id="sd-ev" aria-label="活動"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 15.6 6.6 18.5l1.2-6L3.3 8.3l6.1-.7z"/></svg><i class="badge" id="b-ev"></i></button><small>活動</small>
      <button class="sbtn" type="button" id="sd-guild" aria-label="戰團"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 3v18M5 4h12l-2.5 4L17 12H5"/></svg></button><small>戰團</small>`);
    $("sd-ev").addEventListener("click", () => { EV.root = "events"; btOpen("events"); });
    $("sd-guild").addEventListener("click", () => { EV.root = "guild"; btOpen("guild"); });
    const syncR = () => { R.style.display = side.style.display; };
    new MutationObserver(syncR).observe(side, { attributes:true, attributeFilter:["style"] }); syncR();
  }
  setInterval(() => { try{ const R = evRace(), can = EV_RACE_MS.some(m => R.dayOpens >= m[0] && !R.claimed.includes(m[0])), b = $("b-ev"); if(b){ b.textContent = can ? "!" : ""; b.classList.toggle("on", can); } }catch(e){} }, 2000);   // 爭鋒有獎勵可領時，「活動」按鈕亮紅點
  setTimeout(() => {
    if(Cloud && Cloud.diagnose){ const _dg = Cloud.diagnose; Cloud.diagnose = async function(){ const out = await _dg.apply(this, arguments);
      try{ await this.rpc("mg_guild_me"); out.push(["活動與戰團", true, "已啟用"]); }
      catch(e){ const ok = /JWT|401|not_logged/i.test(e.message); out.push(["活動與戰團", ok, ok ? "需要登入才能檢查" : "請執行 supabase/events.sql（" + e.message + "）"]); }
      return out; }; }
  }, 0);
})();

/* ---------- 樣式 ---------- */
(function(){
  const css = `
  .ev-lore{margin:2px 0 12px;padding:12px 14px;border-radius:16px;color:#e9e2ff;background:linear-gradient(135deg,#1c1336,#3a1a5a 60%,#1c1336);border:1.5px solid #6a3ab0;box-shadow:0 0 14px rgba(140,80,255,.35)}
  .ev-lore b{font-size:15px;color:#d9b8ff}.ev-lore p{font-size:12.5px;line-height:1.6;margin-top:4px;color:#cfc4ea}
  .ev-card{width:100%;display:flex;align-items:center;gap:10px;text-align:left;padding:14px 16px;margin-bottom:10px;border-radius:18px;color:#fff;box-shadow:0 4px 12px rgba(0,0,0,.2)}
  .ev-card div{flex:1;min-width:0}.ev-card small{font-size:11px;font-weight:800;opacity:.85}.ev-card b{display:block;font-size:18px;font-weight:900;margin:2px 0}.ev-card p{font-size:12.5px;opacity:.9}
  .ev-card em{flex:none;font-style:normal;font-size:12px;font-weight:900;background:rgba(0,0,0,.25);padding:4px 10px;border-radius:999px}
  .ev-card.trial{background:linear-gradient(135deg,#2f6ad8,#7a4ae0)}.ev-card.chaos{background:linear-gradient(135deg,#2a0f3a,#6a1a8a 55%,#2a0f3a);box-shadow:0 0 16px rgba(160,80,255,.45)}
  .ev-card.race{background:linear-gradient(135deg,#e0802a,#e0533c)}.ev-card.guild{background:linear-gradient(135deg,#2f9a5e,#1d6a8a)}
  .ev-hero{color:#fff;border:none;margin-bottom:12px}.ev-hero h3{font-size:22px;font-weight:900;margin:4px 0}.ev-hero p{font-size:13px;line-height:1.6;opacity:.92}
  .ev-hero.trial{background:linear-gradient(135deg,#2f6ad8,#7a4ae0)}.ev-hero.race{background:linear-gradient(135deg,#e0802a,#e0533c)}.ev-hero.guild{background:linear-gradient(135deg,#2f9a5e,#1d6a8a)}
  .ev-hero.chaos{background:linear-gradient(135deg,#1a0a2a,#4a1470 55%,#1a0a2a);box-shadow:0 0 18px rgba(160,80,255,.5)}
  .ev-kick{font-size:11px;font-weight:900;letter-spacing:1px;opacity:.85}
  .ev-chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}.ev-chips span{font-size:12px;font-weight:700;background:rgba(0,0,0,.22);padding:4px 10px;border-radius:999px}
  .panel .ev-chips span{background:var(--field);border:1px solid var(--line)}
  .ev-hp{position:relative;height:22px;margin-top:10px;border-radius:11px;background:rgba(0,0,0,.4);overflow:hidden;border:1px solid rgba(200,150,255,.5)}
  .ev-hp i{display:block;height:100%;background:linear-gradient(90deg,#5a0f8a,#b040ff,#ff4fd8);box-shadow:0 0 10px #b040ff;transition:width .8s}
  .ev-hp span{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:900;text-shadow:0 1px 2px #000}
  .ev-bar{height:8px;border-radius:5px;background:var(--line);overflow:hidden;margin:8px 0 4px}.ev-bar i{display:block;height:100%;background:linear-gradient(90deg,#f7d57a,#d79d2e)}
  .ev-ms{display:grid;grid-template-columns:repeat(5,1fr);gap:6px;margin-top:8px}
  .ev-m{display:flex;flex-direction:column;align-items:center;gap:2px;padding:8px 2px;border-radius:12px;background:var(--field);border:1.5px solid var(--line);color:var(--ink)}
  .ev-m b{font-size:15px;font-weight:900}.ev-m small{font-size:9px;color:var(--sub);text-align:center;line-height:1.3}.ev-m em{font-style:normal;font-size:10px;font-weight:900;color:var(--sub)}
  .ev-m.can{border-color:#e0a630;background:linear-gradient(180deg,rgba(255,224,138,.4),var(--field));animation:ev-glow 1.4s ease-in-out infinite}.ev-m.can em{color:#c98a1a}
  .ev-m.got{opacity:.55}
  @keyframes ev-glow{50%{box-shadow:0 0 12px rgba(224,166,48,.8)}}
  .ev-row{display:flex;align-items:center;gap:8px;padding:9px 10px;margin-bottom:6px;border-radius:12px;background:linear-gradient(180deg,var(--p1),var(--p2));border:1.5px solid var(--line)}
  .ev-row.me{border-color:#4a87e6;box-shadow:0 0 0 2px rgba(74,135,230,.2)}
  .ev-row b{flex:1;min-width:0;font-size:14px;font-weight:900;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.ev-row b small{font-size:11px;font-weight:700;color:var(--sub)}
  .ev-row button{flex:none;padding:6px 14px;font-size:13px}
  .ev-rk{width:26px;flex:none;text-align:center;font-weight:900;color:var(--sub)}.ev-v{flex:none;font-weight:900;color:var(--gold);font-size:13px}
  .ev-badge{display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;flex:none;border-radius:8px;font-size:15px;background:linear-gradient(180deg,color-mix(in srgb,var(--bc) 70%,#fff),var(--bc));box-shadow:inset 0 1px 0 rgba(255,255,255,.4),0 2px 4px rgba(0,0,0,.2)}
  .ev-ghead .ev-gtop{display:flex;align-items:center;gap:12px}.ev-ghead .ev-badge{width:52px;height:52px;font-size:28px;border-radius:14px}
  .ev-ghead .grow{flex:1;min-width:0}.ev-ghead .grow>b{font-size:20px;font-weight:900}.ev-ghead small{display:block}
  .ev-notice{margin-top:8px;padding:8px 10px;border-radius:10px;background:var(--field);border:1px solid var(--line);font-size:13px;line-height:1.5}
  .ev-link{font-size:12px;font-weight:800;color:#4a87e6;margin-left:4px}
  .ev-role{font-size:10px;font-weight:900;padding:1px 7px;border-radius:999px;color:#fff;vertical-align:1px}.ev-role.leader{background:#e0a630;color:#3a2600}.ev-role.elite{background:#7a4ae0}.ev-role.member{background:#8a93a0}
  .ev-gtabs{display:grid;grid-template-columns:repeat(6,1fr);gap:4px;margin:12px 0 10px}
  .ev-gtabs button{padding:8px 0;border-radius:10px;font-size:12px;font-weight:800;background:var(--field);border:1.5px solid var(--line);color:var(--sub)}.ev-gtabs button.on{background:var(--on-bg);color:var(--on-tx);border-color:transparent}
  .ev-build{display:flex;align-items:center;gap:10px;padding:12px;margin-bottom:8px}.ev-build .grow{flex:1;min-width:0}.ev-build b{font-size:15px}.ev-build small{display:block;font-size:12px;color:var(--sub);margin-top:2px}.ev-build .ev-gain{color:#2f9a5e;font-weight:700}
  .ev-build button{flex:none;padding:8px 14px}
  .ev-mhead{display:flex;justify-content:space-between;font-size:11px;font-weight:800;color:var(--sub);padding:0 6px 6px}
  .ev-mem{display:flex;align-items:flex-start;gap:10px;padding:10px 12px;margin-bottom:8px}.ev-mem.me{border-color:#4a87e6;box-shadow:0 0 0 2px rgba(74,135,230,.2)}.ev-mem .grow{flex:1;min-width:0}.ev-mem small{display:block;font-size:12px;color:var(--sub);margin-top:3px}
  .ev-mav{position:relative;flex:none;width:42px;height:42px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:var(--field);border:1.5px solid var(--line);cursor:pointer}
  .ev-mav canvas{width:28px;height:28px;image-rendering:pixelated}
  .ev-mav .pdot{position:absolute;right:-2px;bottom:-2px;width:11px;height:11px;border-radius:50%;background:#b9b1c0;border:2px solid var(--p1,#fff)}.ev-mav .pdot.on{background:#3fcf6b}
  .ev-av{flex:none;width:28px;height:28px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;background:var(--field);border:1.5px solid var(--line);cursor:pointer;overflow:hidden}
  .ev-av canvas{width:20px;height:20px;image-rendering:pixelated}
  .ev-pclk{cursor:pointer}
  .ev-prof-hd{display:flex;align-items:center;gap:12px;padding:10px 12px;border-radius:14px;background:var(--field);border:1.5px solid var(--line);margin-bottom:10px}
  .ev-prof-av{position:relative;flex:none;width:62px;height:62px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:var(--p1);border:2px solid var(--line)}
  .ev-prof-av canvas{width:42px;height:42px;image-rendering:pixelated}
  .ev-prof-av .pdot{position:absolute;right:0;bottom:0;width:13px;height:13px;border-radius:50%;background:#b9b1c0;border:2px solid var(--p1,#fff)}.ev-prof-av .pdot.on{background:#3fcf6b}
  .ev-prof-meta{flex:1;min-width:0}
  .ev-prof-nm{display:flex;align-items:center;gap:5px;flex-wrap:wrap}.ev-prof-nm b{font-size:17px;font-weight:900}
  .ev-prof-grid{display:grid;grid-template-columns:repeat(2,1fr);gap:8px;margin-bottom:6px}
  .ev-prof-grid>div{padding:8px 10px;border-radius:12px;background:linear-gradient(180deg,var(--p1),var(--p2));border:1.5px solid var(--line)}
  .ev-prof-grid small{display:block;font-size:11px;color:var(--sub)}.ev-prof-grid b{display:block;font-size:14px;font-weight:900;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .ev-mc{flex:none;text-align:right}.ev-mc b{display:block;font-size:16px;font-weight:900;color:var(--gold)}.ev-mc small{font-size:11px}
  .ev-macts{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}.ev-macts button{padding:4px 10px;font-size:11px}
  .ev-gwc{margin-top:6px}.ev-mem>button{flex:none;align-self:center;padding:8px 14px}
  .ev-shop{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}.ev-item{display:flex;flex-direction:column;align-items:center;gap:4px;padding:10px 6px;text-align:center}
  .ev-item b{font-size:13px}.ev-item small{font-size:11px;color:var(--sub)}.ev-item button{padding:6px 10px;font-size:12px;width:100%}
  .ev-badges{display:grid;grid-template-columns:repeat(6,1fr);gap:6px;margin:4px 0}.ev-bpick{padding:4px;border-radius:12px;border:2px solid transparent}.ev-bpick.on{border-color:#e0a630}
  .ev-sel{outline:3px solid #e0a630;outline-offset:2px;border-radius:12px}
  .ev-sb{box-shadow:0 0 0 2px rgba(160,80,255,.35),0 2px 8px rgba(140,80,255,.4)}
  .side.side-r{left:auto;right:8px;top:178px}
  .ev-h{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:14px 2px 8px}.ev-h b{font-size:16px;font-weight:900}.ev-h button{padding:5px 12px;font-size:12px}
  .ev-row .ev-nm{display:flex;align-items:center;gap:5px;flex-wrap:nowrap;overflow:hidden}.ev-row .ev-nm > b{flex:0 1 auto;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}.ev-nm .ttl,.ev-nm .fr-note,.ev-onm .fr-note{margin-left:0;flex:none}
  .ev-row .ttl,.ev-onm .ttl,.ev-row .ar-tt{margin:0!important}
  .ev-real{flex:none;font-style:normal;font-size:9.5px;font-weight:900;padding:1px 6px;border-radius:999px;background:#4a87e6;color:#fff}
  .ev-opp{display:flex;align-items:flex-start;gap:10px;padding:10px 12px;margin-bottom:8px}.ev-opp .grow{flex:1;min-width:0}.ev-opp small{display:block;font-size:12px;color:var(--sub);margin-top:3px}
  .ev-opp > button{flex:none;align-self:center;padding:8px 14px}.ev-oc{margin-top:6px}
  .ev-onm{display:flex;align-items:center;gap:5px;flex-wrap:wrap}.ev-onm b{font-size:15px;font-weight:900}.ev-onm .ttl{margin-left:0}
  .ev-strong{color:#e0533c;font-weight:800}
  .xr-note{margin:0 0 10px;padding:9px 12px;border-radius:12px;font-size:12.5px;line-height:1.6;color:#e6c8ff;background:linear-gradient(135deg,#160626,#3a0f5a);box-shadow:0 0 0 1.5px #8a3aff,0 0 12px rgba(160,80,255,.5)}
  .xr-note .xr-pill{margin-right:4px}
  .xr-detail #dt-art{box-shadow:0 0 0 3px #8a3aff,0 0 22px rgba(170,90,255,.8)}
  /* ---------- 污染（X）稀有度：紫黑底、紫色雷霆 ---------- */
  .rbadge.X,.pill.X{background:linear-gradient(135deg,#0d0418,#3a0f5a 45%,#7a1ab0 55%,#0d0418)!important;background-size:240% 100%!important;color:#e6c8ff!important;
    animation:x-flow 2.4s linear infinite;box-shadow:0 0 0 1px #b060ff,0 0 10px rgba(176,96,255,.85)!important;text-shadow:0 0 4px #c080ff}
  @keyframes x-flow{to{background-position:240% 0}}
  .xr-word{font-weight:900;color:#d9a8ff;text-shadow:0 0 6px rgba(176,96,255,.9)}
  .xr-pill{font-size:12px;font-weight:900;color:#e6c8ff;background:linear-gradient(135deg,#0d0418,#5a1a8a);padding:2px 10px;border-radius:999px;box-shadow:0 0 8px rgba(176,96,255,.8)}
  .mc.xr{background:linear-gradient(160deg,#160626,#3a0f5a)!important;box-shadow:0 0 0 2px #8a3aff,0 0 14px rgba(160,80,255,.75)!important;animation:x-pulse 1.8s ease-in-out infinite}
  .mc.xr .art{border-color:#0a0212!important;position:relative;overflow:hidden}
  .mc.xr .art canvas{filter:saturate(.6) hue-rotate(250deg) brightness(.8) contrast(1.25)}
  .mc.xr .info{background:linear-gradient(180deg,#22103a,#140a24)!important;color:#e6c8ff}.mc.xr .info small{color:#b09ad0!important}
  @keyframes x-pulse{50%{box-shadow:0 0 0 2px #c080ff,0 0 22px rgba(190,110,255,1)}}
  .xr-bolt{position:absolute;inset:0;pointer-events:none;z-index:3;opacity:0;background:
    linear-gradient(115deg,transparent 46%,#f2dcff 47%,#b060ff 48.5%,transparent 50%) 30% 0/60% 60% no-repeat,
    linear-gradient(65deg,transparent 46%,#f2dcff 47%,#b060ff 48.5%,transparent 50%) 55% 45%/50% 55% no-repeat;
    filter:drop-shadow(0 0 4px #c080ff);animation:x-bolt 2.6s steps(1) infinite}
  .xr-bolt.b2{transform:scaleX(-1);animation-delay:1.3s}
  @keyframes x-bolt{0%,72%{opacity:0}74%{opacity:1}77%{opacity:.2}80%{opacity:1}84%,100%{opacity:0}}
  .xr-panel{border-color:#8a3aff!important;box-shadow:0 0 14px rgba(140,60,255,.45)!important}
  .xr-btn{background:linear-gradient(180deg,#b060ff,#5a1a8a)!important;color:#fff!important}
  .bt-u.xr-u .bt-spr canvas{filter:saturate(.6) hue-rotate(250deg) brightness(.85) contrast(1.3) drop-shadow(0 0 8px #b060ff)!important}
  .bt-u.xr-u .fx-base.foe{background:radial-gradient(ellipse,rgba(176,96,255,.85),rgba(90,20,150,.35) 55%,transparent 72%)!important}
  @media (prefers-reduced-motion:reduce){.mc.xr,.xr-bolt,.rbadge.X,.pill.X,.ev-m.can{animation:none!important}}`;
  const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
})();
