import { EI, ENTRIES, ce, rIdx } from "../core/catalog.js";
import { entryCanvas } from "../core/pixel.js";
import { avatarEntry, displayNameOf, ensureFriendsLoaded, friendMetaFor, friendNoteTag, unsnap } from "./social.js";
import { info } from "../core/stats.js";
import { BT, btBody, btEnsureTeam, btHooks, btTitles, btView, btViews, teamCards } from "./battle.js";
import { cardEl, openSheet, sheetHd } from "./components.js";
import { TTL, myTitle, npcTitle, recordArRank, showTitles, snapTitle, ttlHtml } from "./titles.js";
import { $, hnum, rng, toast } from "../core/util.js";
import { cardFrom } from "../core/gacha.js";
import { S, save } from "../core/state.js";
import { Cloud } from "../core/cloud.js";
import { SFX } from "../core/audio.js";

/* =========================================================
   召喚師天梯（v31.2）：取代原本的「勝場榜」
   ・積分天梯：新玩家 0 分，排在第 1000 名左右。打「排名附近」的對手：
       勝利依我方剩餘血量加分：滿血 +50、75% 以上 +30、50%~75% +20、50% 以下 +15
       落敗依表現扣 10~30 分（把對手打得越殘，扣得越少）
   ・防刷分：戰力不到你 60% 的對手不會出現、也不給分；60%~80% 只給一半；比你強 20% 以上多給 30%；
             最近 5 場打過的對手不會再出現；兩場至少隔 3 秒；每天最多計 100 場
   ・前 30 名是「榮耀殿堂」：只能觀摩不能挑戰，並有專屬稱號
   ・最強戰力：依防守隊總戰力排名
   ・人機召喚師（999 位）由時間算出來，所有玩家看到的都一樣；每位各自每 6~72 小時重新組隊
   ・登入雲端：積分由伺服器結算（supabase/arena.sql）；沒登入或還沒執行 SQL：只記在這台裝置
   ・v31.1：不再依賴其他檔案裡細節可能不同的小工具（頭像、日期、數字格式、選形態），全部自己處理；
             畫面任何一段出錯都會直接顯示錯誤訊息，不會變成一片空白
   ・v31.2：殿堂列的 class 改叫 ar-hall（原本的 hall 和「召喚師大廳」全螢幕畫面的 .hall 撞名，每一列都變成全螢幕蓋住畫面）
   ========================================================= */
export const AR_NPC = 999, AR_TOP = 30, AR_PICK = 5, AR_RECENT = 5, AR_DAY = 100, AR_GAP = 3000, AR_FULL = .995;
export const AR_TITLES = [[1,1,"混沌召喚師","t1"],[2,2,"鴻蒙召喚師","t2"],[3,3,"太初召喚師","t3"],[4,4,"無極召喚師","t4"],[5,10,"主宰召喚師","t5"],[11,20,"至尊召喚師","t6"],[21,25,"巔峰召喚師","t7"],[26,30,"殿堂召喚師","t8"]];
/* 人機召喚師的陣容稀有度（依排名）：前 30 名以 UR / M 為主 */
export const AR_BANDS = [[30,{ UR:60, M:40 }],[100,{ L:40, UR:50, M:10 }],[250,{ E:40, L:45, UR:15 }],[450,{ SSR:40, E:45, L:15 }],[700,{ SR:35, SSR:45, E:20 }],[900,{ R:30, SR:45, SSR:25 }],[AR_NPC,{ N:25, R:45, SR:30 }]];
export let ARX = { tab:"arena", seed:1, t:0, at:0, npcs:null, bases:null, names:null, pools:{}, cache:new Map(), real:{ top:[], pow:[], near:[] }, me:null, err:"", cloudOk:true, cur:null, lastPow:-1, dirty:true, loading:null, bug:null };

/* ---------- 自帶的小工具（不依賴其他檔案的實作細節） ---------- */
export const arFmt = n => { const v = Math.round(Number(n) || 0); return v.toLocaleString("en-US"); };
export const arEsc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
export function arToday(){ const d = new Date(); return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); }
export function arMedal(n){ return n <= 3 ? `<span class="mdl m${n}">${n}</span>` : String(n); }
export function arPresence(s){
  if(s === undefined || s === null) return { on:false, text:"" };
  if(s < 100) return { on:true, text:"在線" };
  if(s < 3600) return { on:false, text:`${Math.max(1, Math.round(s / 60))} 分鐘前在線` };
  if(s < 86400) return { on:false, text:`${Math.round(s / 3600)} 小時前在線` };
  return { on:false, text:`${Math.round(s / 86400)} 天前在線` };
}
export function arAvaEl(key){
  try{ const e = (key && EI[key]) || ENTRIES[0]; return entryCanvas(e); }
  catch(err){ const s = document.createElement("span"); s.textContent = "?"; return s; }
}
export function arMyAvatarKey(){ try{ const e = avatarEntry(); if(e && e.key) return e.key; }catch(err){} const t = arMine(); return t.length ? ce(t[0]).key : null; }
export function arPw(c){ try{ return info(c).pw || 0; }catch(err){ return 0; } }
export const arTeamPow = cards => (cards || []).reduce((a, c) => a + arPw(c), 0);
export function arMine(){ try{ return (typeof btEnsureTeam === "function" ? btEnsureTeam() : teamCards()) || []; }catch(err){ return []; } }
export function arCardRow(cards, owner){
  const d = document.createElement("div"); d.className = "grid g3";
  (cards || []).forEach(c => { try{ d.appendChild(cardEl(c, { mini:1, ro:1, owner })); }catch(err){} });
  return d;
}
export function arBugBox(where, err){
  const msg = (err && err.message) || String(err), st = ((err && err.stack) || "").split("\n").slice(1, 3).join(" | ");
  return `<div class="ar-bug"><b>天梯畫面出錯（${arEsc(where)}）</b><br>${arEsc(msg)}<br><small>${arEsc(st)}</small><br><small>請截圖這個紅框給開發者</small></div>`;
}

/* ---------- 稱號 ---------- */
export function arTitle(rank){ const t = AR_TITLES.find(x => rank >= x[0] && rank <= x[1]); return t ? { n:t[2], c:t[3] } : null; }
export function arTitleHtml(rank){ const t = arTitle(rank); return t ? `<span class="ar-tt ${t.c}" data-rk="${rank}" role="button" tabindex="0">${t.n}</span>` : ""; }
/* 名字旁邊只放「一個」稱號：前 30 名的榮耀稱號是自帶的；第 31 名以後，裝配的成就稱號會取代預設的排名稱號 */
export function arBadgeFor(rank, tid){
  if(tid && typeof TTL !== "undefined" && TTL[tid] && typeof ttlHtml === "function") return ttlHtml(tid);
  return arTitleHtml(rank);
}
export function arTitleIdOf(r){
  try{
    if(r.me) return typeof myTitle === "function" ? myTitle() : "";
    if(r.npc) return typeof npcTitle === "function" ? npcTitle(r.b.i) : "";
    if(r.title) return r.title;
    const fm = friendMetaFor(r);
    return fm && fm.showcase ? snapTitle(fm.showcase) : "";
  }catch(e){ return ""; }
}

/* ---------- 人機召喚師：名字（固定 999 個，不重複） ---------- */
export const AR_NM = {
  pre:["小","阿","老","大","萌","夜","星","風","月","雲","冰","火","雷","影","墨","白","黑","紅","藍","金"],
  core:["貓","龍","熊","兔","狐","魚","狼","鷹","鯨","喵","虎","豬","鹿","羊","鴨","蛇","鼠","獅","豹","鴉"],
  suf:["","仔","君","醬","大王","本尊","不睡覺","愛抽卡","歐皇","非酋","在此","去哪了","二號","Max","吃飽了"],
  en:["Kevin","Lucy","Momo","Ken","Ivy","Leo","Chloe","Jay","Ray","Mia","Sky","Zoe","Max","Yuki","Neo","Aki","Kai","Rin","Ash","Lux"],
  ens:["","_hk","2333","88","x","Gaming","_tw","007","99","Pro","OvO","QAQ"],
  yue:["阿強","肥仔","靚仔","細佬","阿妹","阿Ben","契弟","豬扒","牛雜","菠蘿包","奶茶","叉燒"],
  meme:["一抽UR","抽卡人生","從不氪金","史萊姆之父","抽到神話再睡","今天也沒出金","歐氣滿滿","非洲酋長","單抽出奇蹟","十連保底","佛系召喚師","肝帝本帝","摸魚大師","塔頂見"],
  pin:["xiaoming","dawei","linlin","haha","chenchen","yaya","tiantian","feifei","lele","kiki","mumu","dudu"]
};
export function arNames(){
  if(ARX.names) return ARX.names;
  const r = rng(hnum("arena-names-v1")), pick = a => a[Math.floor(r() * a.length)], seen = new Set(), out = [];
  const make = () => { const k = r();
    if(k < .16) return "冒險者" + (1000 + Math.floor(r() * 9000));
    if(k < .40) return pick(AR_NM.pre) + pick(AR_NM.core) + pick(AR_NM.suf);
    if(k < .56) return pick(AR_NM.en) + pick(AR_NM.ens);
    if(k < .68) return pick(AR_NM.yue) + (r() < .5 ? "" : Math.floor(r() * 99));
    if(k < .84) return pick(AR_NM.meme) + (r() < .4 ? Math.floor(r() * 999) : "");
    return pick(AR_NM.pin) + Math.floor(r() * 9999);
  };
  while(out.length < AR_NPC){
    let n = String(make()).slice(0, 16), tries = 0;
    while(seen.has(n) && tries++ < 6) n = String(make()).slice(0, 16);
    if(seen.has(n)) n = (n + out.length).slice(-16);
    seen.add(n); out.push(n);
  }
  return ARX.names = out;
}

/* ---------- 人機召喚師：積分、陣容（由時間算出來，每個人看到的都一樣） ---------- */
export function arBase(i){
  const h = hnum("arena:" + i), f = i / (AR_NPC - 1);
  return { i, id:"npc:" + i, f, base:Math.max(3, Math.round(1200 / Math.pow(1 + i / 8, .6) - 60)) + (h % 7), period:6 + (h % 67), phase:(h >>> 8) % 72,
    lv:Math.max(1, Math.round(10 + 2400 * Math.pow(1 - f, 2.4))) };
}
export const arEpoch = (b, t) => Math.floor((t / 36e5 + b.phase) / b.period);                 // 每位人機各自的「重新組隊」週期（6~72 小時）
export function arPoints(b, t){ const r = rng(hnum(b.id + ":p:" + arEpoch(b, t))); return Math.max(1, Math.round(b.base + (r() * 2 - 1) * (.02 * b.base + 3))); }
/* 依「圖鑑格」的稀有度直接挑（形態本身就有稀有度），不經過開包流程 */
export function arPool(rar){ if(!ARX.pools[rar]) ARX.pools[rar] = ENTRIES.filter(e => e.r === rar); return ARX.pools[rar].length ? ARX.pools[rar] : ENTRIES; }
export function arTeam(n){
  const b = n.b, key = b.id + ":" + arEpoch(b, ARX.t || Date.now());
  if(ARX.cache.has(key)) return ARX.cache.get(key);
  const r = rng(hnum(key + ":team")), w = AR_BANDS.find(x => b.i < x[0])[1], tot = Object.values(w).reduce((a, v) => a + v, 0), cards = [], used = new Set();
  for(let k = 0; k < 3; k++){
    let x = r() * tot, rar = Object.keys(w)[0];
    for(const q in w){ if((x -= w[q]) < 0){ rar = q; break; } }
    const pool = arPool(rar); let e, n2 = 0;
    do{ e = pool[Math.floor(r() * pool.length)]; }while(used.has(e.m.id) && pool.length > 1 && ++n2 < 8);
    used.add(e.m.id);
    cards.push(Object.assign(cardFrom(e.m.id, e.v.id, hnum(key + ":" + k)), { u:0, f:0, t:0 }));
  }
  let best = cards[0]; cards.forEach(c => { if(rIdx(ce(c).r) > rIdx(ce(best).r)) best = c; });
  const v = { cards, power:arTeamPow(cards), avatar:ce(best).key };
  if(ARX.cache.size > 4000) ARX.cache.clear();
  ARX.cache.set(key, v); return v;
}
export function arNpcSeen(b, t){ const slot = Math.floor(t / 6e5), h = hnum(b.id + ":on:" + slot); return h % 100 < 28 ? 20 : 300 + (h >>> 7) % 172800; }

/* 每一列的共用取值（人機與真人） */
export const arPow = r => r.npc ? arTeam(r).power : (r.power || 0);
export const arCards = r => r.npc ? arTeam(r).cards : (r.cards || []);
export const arAva = r => r.npc ? arTeam(r).avatar : r.avatar;
export const arLv = r => r.npc ? r.b.lv : (r.lv || 1);
export const arSeen = r => r.me ? 0 : r.npc ? arNpcSeen(r.b, ARX.t) : r.seen_ago;

/* ---------- 本機紀錄（沒登入時的積分；登入時也用來記「最近打過誰」） ---------- */
export function arLocal(){
  const A = S.arena = (S.arena && typeof S.arena === "object") ? S.arena : { pts:0, recent:[], day:"", n:0, last:0 };
  if(!Array.isArray(A.recent)) A.recent = [];
  if(typeof A.pts !== "number") A.pts = 0;
  if(A.day !== arToday()){ A.day = arToday(); A.n = 0; }
  return A;
}
export function arRecent(){ const s = new Set(arLocal().recent.map(String)); ((ARX.me && ARX.me.recent) || []).forEach(x => s.add(String(x))); return s; }
export function arRemember(id){ const A = arLocal(); A.recent = [String(id), ...A.recent.filter(x => x !== String(id))].slice(0, AR_RECENT); save(); }
export const arUseCloud = () => Cloud.loggedIn && ARX.cloudOk;
export const arMyPts = () => arUseCloud() && ARX.me ? (ARX.me.points || 0) : arLocal().pts;
export const arMyPow = () => arTeamPow(arMine());
export const arNoSql = e => /mg_arena|PGRST202|42883|42P01|42703/i.test(((e && e.message) || "") + ((e && e.code) || ""));

/* ---------- 計分（和 supabase/arena.sql 完全同一套規則；登入時以伺服器為準） ---------- */
export function arMult(ratio){ return ratio >= 1.2 ? 1.3 : 1; }   // v34：對手比你弱不再減分；比你強 20% 以上多給 30%
export function arDelta(win, hp, ehp, ratio, rnd){
  if(win){ const base = hp >= AR_FULL ? 50 : hp >= .75 ? 30 : hp >= .5 ? 20 : 15; return Math.round(base * arMult(ratio)); }
  const perf = 1 - Math.min(1, Math.max(0, ehp)), base = 30 - Math.round(20 * perf) + Math.floor(rnd * 7) - 3;
  return -Math.min(30, Math.max(10, Math.round(base * (ratio >= 1.2 ? .7 : ratio < .8 ? 1.3 : 1))));
}
export function arGainText(myPow, oppPow){
  const ratio = oppPow / Math.max(1, myPow), m = arMult(ratio);
  const lose = ratio >= 1.2 ? "10~21" : ratio < .8 ? "13~30" : "10~30";
  const hint = ratio >= 1.2 ? "（對手比你強，多給 30%）" : "";
  return `勝 <b class="up">+${Math.round(15 * m)}~${Math.round(50 * m)}</b> · 敗 <b class="dn">-${lose}</b>${hint}`;
}

/* ---------- 讀取 ---------- */
export function arNpcList(t){
  if(!ARX.bases) ARX.bases = Array.from({ length:AR_NPC }, (_, i) => arBase(i));
  const names = arNames();
  if(!ARX.npcs) ARX.npcs = ARX.bases.map(b => ({ npc:true, id:b.id, b, name:names[b.i], points:0 }));
  ARX.npcs.forEach(n => { n.points = arPoints(n.b, t); });
  return ARX.npcs;
}
export async function arSyncPower(force){
  if(!arUseCloud()) return;
  const pw = arMyPow(); if(!force && pw === ARX.lastPow) return;
  const tc = teamCards(), cids = tc.map(c => c.cid).filter(Boolean);
  try{
    if(tc.length && cids.length === tc.length){
      try{ await Cloud.rpc("mg_arena_set_team_v2", { p_card_ids:cids, p_power:pw }); ARX.lastPow = pw; return; }
      catch(e){ if(!/PGRST202|42883/i.test((e && e.message) || "")) throw e; }
    }
    await Cloud.rpc("mg_arena_set_power", { p_power:pw }); ARX.lastPow = pw;
  }catch(e){ if(arNoSql(e)) ARX.cloudOk = false; }
}
export function arLoad(force){
  if(ARX.loading) return ARX.loading;
  if(!force && !ARX.dirty && Date.now() - ARX.at < 20000) return Promise.resolve();
  ARX.loading = (async () => {
    ARX.t = Date.now(); arNpcList(ARX.t); ARX.err = ""; ARX.real = { top:[], pow:[], near:[] };
    if(Cloud.loggedIn && ARX.cloudOk){
      try{
        await arSyncPower(true);
        ARX.me = await Cloud.rpc("mg_arena_me") || { points:0, power:0, today:0, recent:[] };
        const [top, pow, near] = await Promise.all([
          Cloud.rpc("mg_arena_list", { p_mode:"points", p_points:0 }),
          Cloud.rpc("mg_arena_list", { p_mode:"power", p_points:0 }),
          Cloud.rpc("mg_arena_list", { p_mode:"near", p_points:ARX.me.points || 0 }),
          ensureFriendsLoaded()
        ]);
        const map = x => { let cards = []; try{ cards = (x.showcase || []).map(unsnap).filter(Boolean).slice(0, 3); }catch(e){}
          return { npc:false, id:x.id, name:x.name || "召喚師", lv:x.lv || 1, avatar:x.avatar, seen_ago:x.seen_ago, points:x.points || 0, power:cards.length ? arTeamPow(cards) : (x.power || 0), cards, isMe:x.id === Cloud.user }; };
        ARX.real = { top:(top || []).map(map), pow:(pow || []).map(map), near:(near || []).map(map) };
        arLocal().pts = ARX.me.points || 0;
      }catch(e){
        if(arNoSql(e)){ ARX.cloudOk = false; ARX.me = null; ARX.err = "天梯的伺服器功能還沒啟用（需要管理員到 Supabase 執行 supabase/arena.sql），目前積分只記在這台裝置。"; }
        else ARX.err = "連線失敗，暫時只顯示離線召喚師名單：" + e.message;
      }
    } else ARX.me = null;
    ARX.at = Date.now(); ARX.dirty = false;
  })().finally(() => { ARX.loading = null; arLoadHooks.forEach(fn => { try{ fn(); }catch(e){} }); });
  return ARX.loading;
}
const arLoadHooks = [];
export function onArLoad(fn){ arLoadHooks.push(fn); }

/* ---------- 排名（人機 + 真人 + 自己合在一起排） ---------- */
export function arReals(){ const m = new Map(); [...ARX.real.top, ...ARX.real.near, ...ARX.real.pow].forEach(r => { if(!r.isMe && !m.has(r.id)) m.set(r.id, r); }); return [...m.values()]; }
export function arMe(){ const t = arMine(); return { me:true, id:"me", name:S.name || "召喚師", points:arMyPts(), power:arTeamPow(t), cards:t, avatar:arMyAvatarKey(), lv:S.lv || 1, seen_ago:0 }; }
export function arLadder(){
  const me = arMe(), all = [...(ARX.npcs || []), ...arReals(), me];
  all.sort((a, b) => b.points - a.points || (a.me ? 1 : 0) - (b.me ? 1 : 0) || (a.npc ? 0 : 1) - (b.npc ? 0 : 1) || String(a.id).localeCompare(String(b.id)));
  all.forEach((r, i) => { r.rank = i + 1; });
  return { all, me };
}
/* 挑戰名單：排名附近、不是前 30 名、不是最近 5 場打過的、戰力不低於你的 60%；
   優先找「戰力是你 80% 以上」的對手，排名範圍由近到遠慢慢放寬；每次換一批都重新抽 */
export function arCandidates(all, me){
  const myPow = me.power, recent = arRecent(), out = [], r = rng(hnum("arpick:" + ARX.seed + ":" + S.uid));
  const ok = x => !x.me && x.rank > AR_TOP && !recent.has(String(x.id)) && arCards(x).length && arPow(x) >= myPow * .6;
  const byDist = (a, b) => Math.abs(a.rank - me.rank) - Math.abs(b.rank - me.rank) || a.rank - b.rank;
  const take = list => { const near = list.slice(0, 10); while(out.length < AR_PICK && near.length) out.push(near.splice(Math.floor(r() * near.length), 1)[0]); };
  for(const W of [50, 100, 200, 400, 1000, 3000]){
    const pool = all.filter(x => Math.abs(x.rank - me.rank) <= W && ok(x)).sort(byDist);
    const good = pool.filter(x => arPow(x) >= myPow * .8);
    if(good.length < AR_PICK && W < 400) continue;
    if(pool.length < AR_PICK && W < 3000) continue;
    take(good); take(pool.filter(x => !out.includes(x)));
    break;
  }
  return out.sort((a, b) => a.rank - b.rank);
}

/* ---------- 畫面 ---------- */
export function arBoard(b){
  const run = BT.run, alive = () => BT.view === "board" && BT.run === run && $("ar-body");
  ARX.tab = "arena";
  b.innerHTML = `<div class="ar-head"><div class="seg ar-seg" id="ar-seg"><button type="button" data-t="arena" class="on">積分天梯</button></div><button class="obtn" type="button" id="ar-rule">規則</button></div>
    <div class="panel ar-me" id="ar-me"><p class="muted" style="padding:6px 0">載入中…</p></div><div id="ar-note"></div><div id="ar-body"></div>`;
  $("ar-rule").addEventListener("click", arRules);
  const draw = async () => {
    if(!alive()) return;
    try{ await arDraw(alive); }
    catch(err){ console.error("[天梯]", err); const box = $("ar-body"); if(box) box.insertAdjacentHTML("afterbegin", arBugBox("整體", err)); }
  };
  arLoad().then(draw, err => { console.error("[天梯] 讀取", err); const box = $("ar-body"); if(box) box.innerHTML = arBugBox("讀取", err); });
}
export async function arDraw(alive){
  const { all, me } = arLadder(), noTeam = !me.cards.length;
  $("ar-note").innerHTML = (ARX.err ? `<p class="muted ar-note">${arEsc(ARX.err)}</p>` : (!Cloud.loggedIn && Cloud.on ? `<p class="muted ar-note">目前沒登入：積分只記在這台裝置。登入雲端帳號後，積分由伺服器結算，其他玩家也看得到你。</p>` : ""))
    + (noTeam ? `<p class="muted ar-note ar-warn">你還沒有卡片／防守隊，可以先觀摩；開幾包並配將之後就能挑戰。</p>` : "");
  arMeCard(me.rank, me, "天梯排名");
  const box = $("ar-body"); box.innerHTML = "";
  box.insertAdjacentHTML("beforeend", `<div class="ar-h"><div><b>可挑戰的對手</b><small>排名附近 · 打完自動換一批</small></div><button class="obtn" type="button" id="ar-re">換一批</button></div>`);
  $("ar-re").addEventListener("click", () => { ARX.seed++; try{ SFX.tap(); }catch(e){} arDraw(alive).catch(err => box.insertAdjacentHTML("afterbegin", arBugBox("換一批", err))); });
  if(noTeam) box.insertAdjacentHTML("beforeend", `<div class="ar-empty">先去開包並配將，才能挑戰天梯</div>`);
  else {
    let cands = [];
    try{ cands = arCandidates(all, me); }catch(err){ box.insertAdjacentHTML("beforeend", arBugBox("挑選對手", err)); }
    if(!cands.length) box.insertAdjacentHTML("beforeend", `<div class="ar-empty">附近暫時沒有適合的對手，按「換一批」再試試</div>`);
    cands.forEach(r => arPut(box, r, { rank:r.rank, mode:"fight", gain:arGainText(me.power, arPow(r)) }));
  }
  box.insertAdjacentHTML("beforeend", `<div class="ar-h ar-hall"><div><b>榮耀殿堂 · 前 ${AR_TOP} 名</b><small>只能觀摩，不能挑戰</small></div></div>`);
  all.slice(0, AR_TOP).forEach(r => arPut(box, r, { rank:r.rank, mode:"view" }));
  box.insertAdjacentHTML("beforeend", `<p class="muted" style="text-align:center;margin:10px 0 4px">天梯共 ${arFmt(all.length)} 位召喚師</p>`);
}
/* 每一列各自保護：一列出錯只影響那一列，並把錯誤顯示出來 */
export function arPut(box, r, o){
  try{ box.appendChild(arRow(r, o)); }
  catch(err){ console.error("[天梯] 列", err); if(!ARX.bug){ ARX.bug = err; box.insertAdjacentHTML("beforeend", arBugBox("第 " + o.rank + " 名", err)); } }
}
export function arMeCard(rank, me, label, extra){
  try{ if(typeof recordArRank === "function") recordArRank(rank); }catch(e){}
  const local = !(arUseCloud() && ARX.me), n = local ? arLocal().n : (ARX.me.today || 0);
  $("ar-me").innerHTML = `<div class="ar-rk"><small>${label}</small><b>第 ${arFmt(rank)} 名</b></div><div class="grow"><b>${arEsc(me.name)}</b>${arBadgeFor(rank, arTitleIdOf(me))}${typeof showTitles === "function" ? '<button class="ar-ttl-btn" type="button" id="ar-ttl">稱號 ›</button>' : ""}
    <small class="muted">積分 <b>${arFmt(me.points)}</b> · 戰力 <b>${arFmt(me.power)}</b> · 今天計分 ${n} / ${AR_DAY}${local ? " · 本機" : ""}</small>${extra || ""}</div>`;
  const tb = $("ar-ttl"); if(tb) tb.addEventListener("click", () => showTitles());
}
export function arRow(r, o){
  const d = document.createElement("div"), tr = o.titleRank || o.rank, nm = displayNameOf(r);
  d.className = "panel ar-r" + (r.me ? " me" : "") + (o.rank <= 3 ? " ar-top" + o.rank : "") + (tr <= AR_TOP ? " ar-hall" : "");
  const pr = arPresence(arSeen(r)), cards = arCards(r), pw = arPow(r);
  const stat = o.powFirst ? `戰力 <b>${arFmt(pw)}</b> · ${arFmt(r.points)} 分` : `<b>${arFmt(r.points)}</b> 分 · 戰力 <b>${arFmt(pw)}</b>`;
  d.innerHTML = `<div class="ar-n">${arMedal(o.rank)}</div><div class="ar-av" role="button" tabindex="0" title="查看詳情" style="cursor:pointer"><i class="ar-dot ${pr.on ? "on" : ""}"></i></div>
    <div class="ar-main"><div class="ar-nm"><b role="button" tabindex="0" style="cursor:pointer">${arEsc(nm)}</b>${r.me ? '<em class="ar-me-tag">你</em>' : ""}${friendNoteTag(r)}${arBadgeFor(tr, arTitleIdOf(r))}</div>
      <small>${stat} · Lv ${arFmt(arLv(r))}${pr.text ? ` · <span class="${pr.on ? "ar-on" : ""}">${pr.text}</span>` : ""}</small>
      ${o.gain ? `<div class="ar-gain">${o.gain}</div>` : ""}<div class="ar-show"></div>
      ${r.me ? "" : `<div class="ar-acts"><button class="${o.mode === "fight" ? "pbtn gold" : "obtn"}" type="button">${o.mode === "fight" ? "挑戰" : "觀摩陣容"}</button></div>`}</div>`;
  const av = d.querySelector(".ar-av");
  av.appendChild(arAvaEl(arAva(r)));
  const openInfo = () => { try{ SFX.tap(); }catch(e){} arWatch(r, tr); };
  av.addEventListener("click", openInfo);
  d.querySelector(".ar-nm > b").addEventListener("click", openInfo);
  const show = d.querySelector(".ar-show");
  cards.forEach(c => { try{ show.appendChild(cardEl(c, { tiny:1, ro:1, owner:`${nm} 的防守隊` })); }catch(err){} });
  if(!show.children.length) show.style.display = "none";
  const btn = d.querySelector(".ar-acts button");
  if(btn) btn.addEventListener("click", () => o.mode === "fight" ? arChallenge(r) : arWatch(r, tr));
  return d;
}
export function arWatch(r, rank){
  const nm = displayNameOf(r), pr = arPresence(arSeen(r));
  const isHall = rank <= AR_TOP;
  openSheet(sheetHd("召喚師名片") + `<div style="display:flex;flex-direction:column;align-items:center;gap:4px;margin:4px 0 12px;text-align:center">
    <div class="ar-av" id="ar-wav" style="width:62px;height:62px"><i class="ar-dot ${pr.on ? "on" : ""}"></i></div>
    <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;justify-content:center;margin-top:4px"><b style="font-size:18px">${arEsc(nm)}</b>${r.me ? '<em class="ar-me-tag">你</em>' : ""}${friendNoteTag(r)}</div>
    <div>${arBadgeFor(rank, arTitleIdOf(r))}</div>
    <p class="muted" style="margin:2px 0 0">${ARX.tab === "power" ? "戰力" : "天梯"}第 ${arFmt(rank)} 名 · ${arFmt(r.points)} 分 · 戰力 ${arFmt(arPow(r))} · Lv ${arFmt(arLv(r))}${pr.text ? ` · <span class="${pr.on ? "ar-on" : ""}">${pr.text}</span>` : ""}</p></div><div id="ar-w"></div>
    <p class="muted" style="margin-top:10px;text-align:center">${isHall ? "榮耀殿堂的召喚師只能觀摩，不能直接挑戰。點卡片可以看完整資料！" : "點卡片可以查看這位召喚師防守隊每張卡的完整資料！"}</p>
    <div class="acts" style="margin-top:10px"><button class="obtn" type="button" data-x>關閉</button></div>`);
  const av = arAvaEl(arAva(r)); av.style.width = "40px"; av.style.height = "40px";
  $("ar-wav").appendChild(av);
  $("ar-w").appendChild(arCardRow(arCards(r), `${nm} 的防守隊`));
}
export function arChallenge(r){
  if(!arMine().length){ toast("你還沒有卡片，先去開包並設定防守隊"); return; }
  if(r.rank <= AR_TOP){ toast("榮耀殿堂的召喚師只能觀摩"); return; }
  if(arRecent().has(String(r.id))){ toast("最近 5 場打過這位對手，換一位吧"); return; }
  btView("pre", { kind:"arena", name:displayNameOf(r), cards:arCards(r), scale:1, label:"天梯", from:"board", arena:{ id:String(r.id), power:arPow(r), rank:r.rank, points:r.points, npc:!!r.npc, title:arTitleIdOf(r) } });
}
export function arRules(){
  openSheet(sheetHd("天梯規則") + `<div class="ar-rules">
    <p><b>起點</b>：新召喚師 0 分，排在第 1000 名左右。積分最低是 0。</p>
    <p><b>勝利加分</b>（看我方剩餘血量）：滿血 +50、75% 以上 +30、50%~75% +20、50% 以下 +15。</p>
    <p><b>落敗扣分</b>：依表現扣 10~30 分，把對手打得越殘，扣得越少。</p>
    <p><b>對手強弱</b>：對手戰力比你高 20% 以上，勝利 ×1.3、落敗扣得少；戰力不到你 60% 的對手不會出現在挑戰名單（避免刷分）。</p>
    <p><b>防刷分</b>：最近 5 場打過的對手不會再出現；兩場至少隔 3 秒；每天最多計 ${AR_DAY} 場（之後照樣可以打，只是不計分）。</p>
    <p><b>榮耀殿堂</b>：積分天梯前 ${AR_TOP} 名只能觀摩，不能直接挑戰。達成過對應排名後，即可在「稱號」中解鎖並裝配專屬段位稱號（全遊戲通用，會顯示在聊天室、好友、戰團與名片上）。</p>
    <div class="ar-tlist">${AR_TITLES.map(t => `<div><span class="ar-tt ${t[3]}">${t[2]}</span><small>${t[0] === t[1] ? `第 ${t[0]} 名` : t[1] > 99999 ? `第 ${t[0]} 名以後` : `第 ${t[0]}~${t[1]} 名`}</small></div>`).join("")}</div>
    <p class="muted">各地召喚師每 6~72 小時會調整出戰陣容，積分也會動態浮動。登入雲端帳號時，積分由伺服器結算。</p></div>`);
}

/* ---------- 戰前畫面：顯示這場的計分 ---------- */
export function arPreInfo(o){
  try{ const box = btBody(), p = box && box.querySelector(".panel"); if(!p) return;
    p.insertAdjacentHTML("beforeend", `<p class="muted ar-pre">天梯第 ${arFmt(o.arena.rank)} 名 · ${arFmt(o.arena.points)} 分<br>${arGainText(arMyPow(), o.arena.power)}</p>`); }catch(err){}
}

/* ---------- 結算 ---------- */
export function arLeft(){
  const u = BT.units || [], part = side => { const a = u.filter(x => x.side === side), mx = a.reduce((s, x) => s + (x.max || 0), 0); return mx ? a.reduce((s, x) => s + Math.max(0, x.hp || 0), 0) / mx : 0; };
  return { A:part("A"), B:part("B") };
}
export const AR_ERR = { too_fast:"兩場之間至少要隔 3 秒，這場不計分", daily_cap:`今天已經計分 ${AR_DAY} 場，這場不計分（明天再來）`, repeat:"最近 5 場打過這位對手，這場不計分",
  bad_opp:"對手資料有誤，這場不計分", not_logged_in:"登入已過期，這場不計分", no_profile:"找不到你的玩家資料，這場不計分", unknown:"結算失敗，這場不計分" };
export async function arSettle(win, left, o, myPow){
  const id = String(o.arena.id), oppPow = Math.max(1, Math.round(o.arena.power || 1)), ratio = oppPow / Math.max(1, myPow);
  const wasRecent = arRecent().has(id); ARX.dirty = true; ARX.seed++;          // 只有「真的計分」的場次才記進最近 5 場（和伺服器一致）
  if(arUseCloud()){
    try{
      const r = await Cloud.rpc("mg_arena_result", { p_win:!!win, p_hp:+left.A.toFixed(3), p_enemy_hp:+left.B.toFixed(3), p_opp:id, p_power:Math.max(1, Math.round(myPow)), p_enemy_power:oppPow });
      if(r && r.ok){ arLocal().pts = r.points; arRemember(id); return { ok:true, delta:r.delta, points:r.points, why:r.why || "" }; }
      return { ok:false, error:(r && r.error) || "unknown" };
    }catch(e){ if(!arNoSql(e)) return { ok:false, error:"net", msg:e.message }; ARX.cloudOk = false; }
  }
  const A = arLocal();
  if(wasRecent) return { ok:false, error:"repeat" };
  if(A.n >= AR_DAY) return { ok:false, error:"daily_cap" };
  if(A.last && Date.now() - A.last < AR_GAP) return { ok:false, error:"too_fast" };
  const d = arDelta(win, left.A, left.B, ratio, Math.random()), before = A.pts;
  A.pts = Math.max(0, A.pts + d); A.n++; A.last = Date.now(); arRemember(id);
  return { ok:true, delta:A.pts - before, points:A.pts, local:true, why:win && d === 0 ? "weak" : "" };
}
export async function arPatchResult(job){
  const box = $("bt-res"), line = box && box.querySelector(".bt-result p"); if(!box) return;
  if(line) line.classList.add("ar-line");
  const again = $("rs-again"); if(again){ const nb = again.cloneNode(true); nb.textContent = "下一位對手"; nb.addEventListener("click", () => btView("board")); again.replaceWith(nb); }
  let r; try{ r = await job; }catch(e){ r = { ok:false, error:"net", msg:e.message }; }
  const el = box.querySelector(".ar-line"); if(!el) return;
  if(r.ok){
    const sign = r.delta > 0 ? "+" : "";
    el.innerHTML = `天梯積分 <b class="${r.delta >= 0 ? "up" : "dn"}">${sign}${r.delta}</b> → 目前 <b>${arFmt(r.points)}</b> 分${r.why === "weak" ? "（對手太弱，不加分）" : ""}${r.local ? "（本機）" : ""}`;
    if(r.delta >= 40) try{ SFX.coin(); }catch(e){}
  } else el.textContent = r.error === "net" ? "天梯積分：連線失敗，這場沒有計分（" + (r.msg || "") + "）" : "天梯積分：" + (AR_ERR[r.error] || AR_ERR.unknown);
}

/* ---------- 接上原本的對戰系統 ---------- */
btViews.board = arBoard;
btTitles.board = "召喚師天梯";
btHooks.onView.push((view, arg) => {
  if(view === "hub"){ const m3 = $("bt-m3"); if(m3) m3.innerHTML = `<b>召喚師天梯</b><small>積分天梯 · 前 ${AR_TOP} 名殿堂 · 匹配排名附近的對手</small>`; arSyncPower(); }
  if(view === "pre" && arg && arg.kind === "arena"){ ARX.cur = arg; arPreInfo(arg); }
});
btHooks.onReward.push((kind, win, floor, txt) => {
  if(kind !== "arena") return;
  const o = ARX.cur;
  if(!o || !o.arena) return;
  const job = arSettle(win, arLeft(), o, arMyPow());
  txt.unshift("天梯積分結算中…");
  setTimeout(() => arPatchResult(job), 0);
});
setTimeout(() => {
  if(Cloud && Cloud.diagnose){ const _dg = Cloud.diagnose; Cloud.diagnose = async function(){ const out = await _dg.apply(this, arguments);
    try{ await this.rpc("mg_arena_me"); out.push(["召喚師天梯", true, "已啟用"]); }
    catch(e){ const ok = /JWT|401|not_logged/i.test(e.message); out.push(["召喚師天梯", ok, ok ? "需要登入才能檢查" : "請執行 supabase/arena.sql（" + e.message + "）"]); }
    return out; }; }
  if(Cloud && Cloud.upload){ const _up = Cloud.upload; Cloud.upload = async function(){ const r = await _up.apply(this, arguments); arSyncPower(); return r; }; }
}, 0);

/* ---------- 樣式（全部用 ar- 開頭，不沿用其他畫面的樣式，避免互相影響） ---------- */
(function(){
  const css = `
  .ar-head{display:flex;gap:8px;align-items:center;margin-bottom:10px}
  .ar-head .seg{flex:1;display:flex}.ar-head .seg button{flex:1}
  .ar-me{display:flex;gap:12px;align-items:center;padding:12px 14px;margin-bottom:8px;border-color:#f1c45b}
  .ar-me .grow{flex:1;min-width:0}.ar-me .grow>b{font-size:16px;font-weight:900;margin-right:6px}.ar-me small{display:block;margin-top:3px}
  .ar-me small b,.ar-r small b{color:var(--ink)}
  .ar-rk{min-width:86px}.ar-rk small{display:block;font-size:11px;color:var(--sub);font-weight:800}.ar-rk b{font-size:20px;font-weight:900;color:var(--gold);white-space:nowrap}
  .ar-note{margin:6px 2px;line-height:1.6}.ar-warn{color:#d08a2e}
  .ar-empty{text-align:center;color:var(--sub);padding:16px 0;font-size:14px}
  .ar-bug{margin:8px 0;padding:10px 12px;border-radius:12px;border:2px solid #d0453a;background:rgba(208,69,58,.12);color:var(--ink);font-size:12px;line-height:1.5;word-break:break-all}
  .ar-h{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:14px 2px 8px}
  .ar-h b{display:block;font-size:17px;font-weight:900}.ar-h small{color:var(--sub);font-size:12px;font-weight:700}
  .ar-h.ar-hall b{background:linear-gradient(90deg,#c98a1a,#ff6b9d,#7a5cff);-webkit-background-clip:text;background-clip:text;color:transparent}
  .ar-r{display:flex;gap:10px;align-items:flex-start;padding:12px;margin-bottom:10px}
  .ar-r.me{border-color:#4a87e6}
  .ar-r.ar-hall{border-color:#e7c46a}
  .ar-n{width:30px;flex:none;text-align:center;font-size:18px;font-weight:900;color:var(--sub);line-height:44px}
  .ar-n .mdl{display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:50%;font-size:15px;font-weight:900;color:#fff;margin-top:8px}
  .ar-n .mdl.m1{background:linear-gradient(180deg,#ffe08a,#c98a1a);color:#4a2c00}.ar-n .mdl.m2{background:linear-gradient(180deg,#e6ebf2,#98a3b3);color:#33404f}.ar-n .mdl.m3{background:linear-gradient(180deg,#f0b88a,#b0693a)}
  .ar-av{position:relative;flex:none;width:44px;height:44px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:var(--field);border:1.5px solid var(--line)}
  .ar-av canvas{width:28px;height:28px;image-rendering:pixelated}
  .ar-dot{position:absolute;right:-2px;bottom:-2px;width:11px;height:11px;border-radius:50%;background:#b9b1c0;border:2px solid var(--p1,#fff)}.ar-dot.on{background:#3fcf6b}
  .ar-main{flex:1;min-width:0}
  .ar-nm{display:flex;flex-wrap:wrap;align-items:center;gap:4px 6px}.ar-nm .ttl,.ar-me .ttl,.ar-nm .fr-note{margin-left:0}
  .ar-ttl-btn{display:inline-block;vertical-align:2px;margin-left:6px;font-size:11px;font-weight:800;color:var(--sub);padding:1px 8px;border:1px solid var(--line);border-radius:999px}.ar-nm>b{font-size:15px;font-weight:900;color:var(--ink);word-break:break-all}
  .ar-main>small{display:block;font-size:12px;color:var(--sub);margin-top:3px;line-height:1.5}
  .ar-on{color:#2f9d58;font-weight:800}
  .ar-me-tag{font-style:normal;font-size:10px;font-weight:800;padding:1px 6px;border-radius:999px;background:#4a87e6;color:#fff}
  .ar-show{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin-top:8px}
  .ar-acts{display:flex;margin-top:8px}.ar-acts button{flex:1;padding:7px 10px}
  .ar-gain{font-size:12px;font-weight:700;color:var(--sub);margin-top:4px;line-height:1.5}
  .ar-gain b.up,.ar-line b.up{color:#2f9a5e}.ar-gain b.dn,.ar-line b.dn{color:#d0453a}
  .ar-pre{margin-top:8px;line-height:1.7}
  .ar-tt{display:inline-block;font-size:11px;font-weight:900;letter-spacing:1px;padding:1px 10px;border-radius:999px;color:#fff;white-space:nowrap;
    text-shadow:0 1px 1px rgba(0,0,0,.4);box-shadow:inset 0 1px 0 rgba(255,255,255,.35),0 1px 3px rgba(0,0,0,.2)}
  .ar-tt.t1{background:linear-gradient(90deg,#2a0f3a,#ff4f8b,#ffd25a,#5cc8ff,#b07cff,#2a0f3a);background-size:300% 100%;animation:ar-holo 4s linear infinite;box-shadow:0 0 0 1.5px #ffe08a,0 0 12px rgba(255,200,90,.85)}
  .ar-tt.t2{background:linear-gradient(90deg,#4a1f8a,#b07cff,#ffe08a,#b07cff,#4a1f8a);background-size:300% 100%;animation:ar-holo 5s linear infinite;box-shadow:0 0 0 1.5px #d9b8ff,0 0 10px rgba(176,124,255,.7)}
  .ar-tt.t3{background:linear-gradient(90deg,#6a0f0a,#e0331f,#ffd25a,#e0331f,#6a0f0a);background-size:300% 100%;animation:ar-holo 5s linear infinite;box-shadow:0 0 0 1.5px #ffb070,0 0 10px rgba(255,90,40,.7)}
  .ar-tt.t4{background:linear-gradient(90deg,#2a5a8a,#bfe9ff,#ffffff,#bfe9ff,#2a5a8a);background-size:300% 100%;animation:ar-holo 6s linear infinite;color:#12324f;text-shadow:none;box-shadow:0 0 0 1.5px #bfe9ff,0 0 8px rgba(150,210,255,.7)}
  .ar-tt.t5{background:linear-gradient(180deg,#ffe08a,#c98a1a);color:#4a2c00;text-shadow:none}
  .ar-tt.t6{background:linear-gradient(180deg,#c39af5,#7d3fd6)}
  .ar-tt.t7{background:linear-gradient(180deg,#ff8a6a,#c0261c)}
  .ar-tt.t8{background:linear-gradient(180deg,#8fb7e8,#3d6a96)}
  @keyframes ar-holo{to{background-position:300% 0}}
  @media (prefers-reduced-motion:reduce){.ar-tt{animation:none!important}}
  .ar-rules p{font-size:13px;line-height:1.7;margin:6px 0}
  .ar-tlist{display:grid;grid-template-columns:1fr 1fr;gap:6px 10px;margin:8px 0}
  .ar-tlist div{display:flex;align-items:center;gap:6px}.ar-tlist small{color:var(--sub);font-size:11px;font-weight:700}`;
  const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
})();
