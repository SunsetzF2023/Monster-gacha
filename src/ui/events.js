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
const EV_TRIAL_DAYS = 3, EV_WEEK_DAYS = 7, EV_TRIAL_COST = 3, EV_CHAOS_COST = 10, EV_CHAOS_DAY = 5, EV_GWAR_DAY = 5;
const EV_RACE_MS = [[300, { lucky:1 }], [600, { gold:1 }], [1000, { gold:2 }], [1500, { legend:1 }], [2000, { legend:1, gold:2 }]];
const EV_ROLE = { leader:"戰團長", elite:"戰團尖兵", member:"戰團士卒" };
const EV_BADGES = [["g1","#e0533c","⚔"],["g2","#4a87e6","🛡"],["g3","#2f9a5e","🌿"],["g4","#9a5ce6","🔮"],["g5","#e0a630","👑"],["g6","#ff6b9d","🌸"],["g7","#3ec6d6","❄"],["g8","#f07a2a","🔥"],["g9","#5a5a7a","🌙"],["g10","#8a4ae0","⚡"],["g11","#c0392b","🐉"],["g12","#16a085","🌀"]];
let EV = { team:null, chaos:false, root:null, gtab:"home", cache:{}, ok:true, gwarLeft:null };

/* ---------- 小工具 ---------- */
const evNow = () => Date.now();
const evSeason = days => Math.floor(evNow() / (86400000 * days));
const evEnd = days => (evSeason(days) + 1) * 86400000 * days;
const evLeft = days => { const ms = evEnd(days) - evNow(), d = Math.floor(ms / 864e5), h = Math.floor(ms % 864e5 / 36e5), m = Math.floor(ms % 36e5 / 6e4); return d ? `${d} 天 ${h} 小時` : h ? `${h} 小時 ${m} 分` : `${m} 分鐘`; };
const evNoSql = e => /mg_trial|mg_guild|mg_gwar|mg_chaos|mg_race|mg_season|PGRST202|42883|42P01/i.test(((e && e.message) || "") + ((e && e.code) || ""));
const evBig = n => { n = Math.round(n || 0); return n >= 1e8 ? (n / 1e8).toFixed(2) + " 億" : n >= 1e4 ? (n / 1e4).toFixed(1) + " 萬" : fmt(n); };
function evS(){ const e = S.ev = S.ev && typeof S.ev === "object" ? S.ev : {}; e.gcoin = e.gcoin || 0; e.stat = e.stat || {}; return e; }
async function evRpc(fn, args){ if(!Cloud.loggedIn || !EV.ok) return null; try{ return await Cloud.rpc(fn, args || {}); }catch(e){ if(evNoSql(e)){ EV.ok = false; return null; } throw e; } }
function evNames(){ try{ return arNames(); }catch(e){ return Array.from({ length:999 }, (_, i) => "召喚師" + (1000 + i)); } }
function evAva(i){ const e = ENTRIES[hnum("ev-ava:" + i) % ENTRIES.length]; return e.key; }
function evSet(id, html){ const el = $(id); if(el) el.innerHTML = html; }

/* 卡包＝體力：優先扣基礎包，不夠再扣數量最多的卡包（特殊卡包：轉世、前世、傳說不扣） */
const EV_NOPAY = new Set(["rebirth", "past", "legend"]);
function evCanPay(n){ return Object.keys(S.packs).reduce((a, k) => a + (PACKS[k] && !EV_NOPAY.has(k) ? S.packs[k] : 0), 0) >= n; }
function evPay(n){
  if(!evCanPay(n)) return null; const used = {};
  const take = (k, q) => { const t = Math.min(q, S.packs[k] || 0); if(t){ S.packs[k] -= t; used[k] = (used[k] || 0) + t; } return t; };
  n -= take("basic", n);
  while(n > 0){ const k = Object.keys(S.packs).filter(x => PACKS[x] && !EV_NOPAY.has(x) && S.packs[x] > 0).sort((a, b) => S.packs[b] - S.packs[a])[0]; if(!k) break; n -= take(k, n); }
  save(); return used;
}
const evPackLeft = () => Object.keys(S.packs).reduce((a, k) => a + (PACKS[k] && !EV_NOPAY.has(k) ? S.packs[k] : 0), 0);

/* =========================================================
   污染（X）：多元宇宙崩毀產生的混沌生靈。不在稀有度表裡，玩家抽不到
   ========================================================= */
const X_NAME = "污染", X_EN = "eXtinction";
function xCard(e, seed){ return Object.assign(cardFrom(e.m.id, e.v.id, seed >>> 0), { u:0, f:0, t:0, x:1 }); }

/* =========================================================
   1. 限時試煉大賽
   ========================================================= */
function evGameList(){ if(EV.games) return EV.games; const n = {}; M.forEach(m => { n[m.g] = (n[m.g] || 0) + 1; }); return EV.games = Object.keys(n).filter(g => n[g] >= 18).sort(); }
const EV_TRAITS = ["貪吃", "膽小", "群居", "嗜睡", "好奇", "黏人", "噴火", "飛行", "夜行", "劇毒", "鑽地", "吸血"];
const EV_FORMS = [["shadow", "暗影"], ["mini", "迷你"], ["giant", "巨型"], ["crystal", "水晶"], ["gold", "黃金"], ["fire", "烈焰"], ["frost", "冰霜"], ["ancient", "遠古"]];
/* 規則：s = 靜態條件（看圖鑑格就知道），c = 卡片條件（要看這張卡的個別資料） */
function evRule(k){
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
function evOk(rule, c){ try{ const e = ce(c); if(rule.s && !rule.s(e)) return false; if(rule.c && !rule.c(info(c))) return false; return true; }catch(err){ return false; } }
function evEligible(rule){ return S.cards.filter(c => evOk(rule, c)).sort((a, b) => info(b).pw - info(a).pw); }
function evTrial(){
  const k = evSeason(EV_TRIAL_DAYS), E = evS();
  if(!E.trial || E.trial.season !== k){ const old = E.trial; E.trial = { season:k, best:0, team:[] }; if(old && old.best) (E.trialHist = E.trialHist || {})[old.season] = old.best; save(); }
  return { k, rule:evRule(k), st:E.trial };
}
function evTrialTeam(T){
  const ok = evEligible(T.rule), ids = new Set(ok.map(c => c.u));
  let team = (T.st.team || []).filter(u => ids.has(u)).slice(0, 3);
  if(team.length < 3) for(const c of ok){ if(team.length >= 3) break; if(!team.includes(c.u)) team.push(c.u); }
  return team.map(u => S.cards.find(c => c.u === u)).filter(Boolean);
}
/* 第 n 層的敵人：同樣遵守本期規則，越高層越強 */
function evTrialFoe(T, n){
  const r = rng(hnum("trial-foe:" + T.k + ":" + n)), maxR = Math.min(7, 1 + Math.floor(n / 4));
  let pool = ENTRIES.filter(e => (!T.rule.s || T.rule.s(e)) && rIdx(e.r) <= maxR);
  if(!pool.length) pool = ENTRIES.filter(e => !T.rule.s || T.rule.s(e));
  if(!pool.length) pool = ENTRIES;
  pool.sort((a, b) => rIdx(b.r) - rIdx(a.r)); pool = pool.slice(0, Math.max(12, Math.ceil(pool.length * .5)));
  const cards = [];
  for(let i = 0; i < 3; i++){
    let c = null;
    for(let t = 0; t < 40; t++){ const e = pool[Math.floor(r() * pool.length)], x = Object.assign(cardFrom(e.m.id, e.v.id, hnum("tf:" + T.k + ":" + n + ":" + i + ":" + t)), { u:0, f:0, t:0 }); if(!c) c = x; if(evOk(T.rule, x)){ c = x; break; } }
    cards.push(c);
  }
  return { cards, scale:.72 + n * .045, name:`試煉第 ${n} 層` };
}
const evTrialReward = n => n % 10 === 0 ? { gold:1, basic:2 } : n % 5 === 0 ? { lucky:1, basic:1 } : { basic:1 };
/* 人機選手：最佳層數隨賽季時間成長 */
function evTrialNpcs(k){
  const names = evNames(), prog = Math.min(1, Math.max(.05, (evNow() - k * 864e5 * EV_TRIAL_DAYS) / (864e5 * EV_TRIAL_DAYS)));
  return Array.from({ length:40 }, (_, i) => { const h = hnum("tn:" + k + ":" + i), top = 6 + (h % 55) * (i < 5 ? 1.3 : 1);
    return { npc:true, id:"npc:" + i, name:names[(h >>> 4) % names.length], stage:Math.max(1, Math.floor(top * Math.sqrt(prog))), avatar:evAva(h) }; });
}
async function evTrialBoard(k){
  const rows = evTrialNpcs(k); let real = [];
  try{ real = (await evRpc("mg_trial_board", { p_season:k })) || []; }catch(e){}
  real.forEach(x => rows.push({ id:x.id, name:x.name, stage:x.stage, avatar:x.avatar, me:x.me }));
  const E = evS(), mine = k === evSeason(EV_TRIAL_DAYS) ? E.trial.best : (E.trialHist || {})[k] || 0;
  if(!rows.some(x => x.me) && mine) rows.push({ me:true, id:"me", name:S.name, stage:mine, avatar:(avatarEntry() || ENTRIES[0]).key });
  rows.sort((a, b) => b.stage - a.stage || (a.me ? -1 : 0) || (b.me ? 1 : 0));
  rows.forEach((x, i) => { x.rank = i + 1; });
  return rows;
}
/* 上一期結束：依名次給獎勵與稱號進度 */
async function evTrialSettle(){
  const E = evS(), k = evSeason(EV_TRIAL_DAYS) - 1, best = (E.trialHist || {})[k]; E.trialPaid = E.trialPaid || {};
  if(!best || E.trialPaid[k]) return;
  const rows = await evTrialBoard(k), me = rows.find(x => x.me); if(!me) return;
  const pct = me.rank / rows.length, rw = me.rank <= 3 ? { legend:1, gold:3 } : pct <= .1 ? { gold:3, lucky:2 } : pct <= .5 ? { gold:1, lucky:1 } : { lucky:1 };
  E.trialPaid[k] = 1; addPacksTo(rw); if(me.rank <= 3) E.stat.trialTop3 = (E.stat.trialTop3 || 0) + 1; if(pct <= .1) E.stat.trialTop10 = (E.stat.trialTop10 || 0) + 1; save(); refresh();
  openSheet(sheetHd("上一期試煉結算") + `<p style="text-align:center;font-size:15px">你在上一期打到第 <b>${best}</b> 層，排名第 <b>${me.rank}</b> 名（共 ${rows.length} 人）</p><div class="rwds" id="ev-rw"></div><div class="acts"><button class="pbtn gold" type="button" data-x>收下</button></div>`);
  rewardRow($("ev-rw"), rw, 60);
}
function evTrialView(b){
  const T = evTrial(), team = evTrialTeam(T), elig = evEligible(T.rule).length, next = T.st.best + 1, foe = evTrialFoe(T, next);
  b.innerHTML = `<div class="panel ev-hero trial"><div class="ev-kick">限時試煉 · 第 ${T.k % 1000} 期 · 剩 ${evLeft(EV_TRIAL_DAYS)}</div><h3>${esc(T.rule.n)}</h3><p>${esc(T.rule.d)}</p>
      <div class="ev-chips"><span>我的最高：第 <b>${T.st.best}</b> 層</span><span>可用的卡：<b>${elig}</b> 張</span><span>體力：卡包 <b>${evPackLeft()}</b></span></div></div>
    <div class="panel"><div class="goal">試煉隊伍<span>戰力 ${teamPower(team)}</span></div><div id="ev-tt"></div>
      <div class="acts"><button class="obtn" type="button" id="ev-tpick">換隊伍</button><button class="obtn" type="button" id="ev-tboard">排行榜</button></div></div>
    <div class="panel"><div class="goal">第 ${next} 層<span>敵方戰力約 ${Math.round(teamPower(foe.cards) * foe.scale)}</span></div><div id="ev-tf"></div>
      <p class="muted">首次通關獎勵：${rwText(evTrialReward(next))} · 每次挑戰消耗 ${EV_TRIAL_COST} 個卡包</p>
      <div class="acts"><button class="pbtn gold" type="button" id="ev-tgo">挑戰第 ${next} 層</button></div></div>
    <p class="muted" style="text-align:center">每期 ${EV_TRIAL_DAYS} 天，結束後依排名發獎勵：前 3 名「試煉霸主」、前 10%「試煉精英」稱號進度</p>`;
  $("ev-tt").appendChild(team.length ? btCardRow(team) : Object.assign(document.createElement("p"), { className:"muted", textContent:"你沒有符合本期規則的卡。多開幾包，下一期會換新規則！" }));
  $("ev-tf").appendChild(btCardRow(foe.cards));
  $("ev-tpick").addEventListener("click", () => evPickTeam(T));
  $("ev-tboard").addEventListener("click", () => evBoardSheet("試煉排行榜 · " + T.rule.n, evTrialBoard(T.k), x => `第 ${x.stage} 層`));
  $("ev-tgo").addEventListener("click", () => {
    if(team.length < 1){ toast("你沒有符合本期規則的卡"); return; }
    if(!evCanPay(EV_TRIAL_COST)){ toast(`卡包不夠（需要 ${EV_TRIAL_COST} 個），去開包或市場領取吧`); return; }
    btView("pre", { kind:"trial", name:foe.name, cards:foe.cards, scale:foe.scale, label:"試煉", from:"trial", stage:next, season:T.k, team:team.map(c => c.u) });
  });
  evTrialSettle();
}
function evPickTeam(T){
  const ok = evEligible(T.rule).slice(0, 60), sel = new Set(evTrialTeam(T).map(c => c.u));
  openSheet(sheetHd("選擇試煉隊伍") + `<p class="muted">${esc(T.rule.d)} · 最多 3 張（依戰力排序，顯示前 60 張）</p><div class="grid g3" id="ev-pk" style="margin-top:8px"></div><div class="acts"><button class="pbtn gold" type="button" id="ev-pk-ok">確定</button></div>`);
  ok.forEach(c => { const el = cardEl(c, { mini:1, click:false }); el.classList.toggle("ev-sel", sel.has(c.u));
    el.addEventListener("click", () => { if(sel.has(c.u)) sel.delete(c.u); else if(sel.size < 3) sel.add(c.u); else { toast("最多 3 張"); return; } el.classList.toggle("ev-sel", sel.has(c.u)); }); $("ev-pk").appendChild(el); });
  $("ev-pk-ok").addEventListener("click", () => { T.st.team = [...sel]; save(); closeSheet(); btView("trial"); });
}

/* =========================================================
   2. 混沌入侵
   ========================================================= */
const EV_CHAOS_HP = 30000000;
function evChaosBoss(wk){
  const r = rng(hnum("chaos:" + wk)), pool = ENTRIES.filter(e => e.r === "M" || e.r === "UR"), names = ["深淵", "虛無", "終焉", "崩毀", "裂隙", "侵蝕", "噬界", "亂流"];
  const cards = [0, 1, 2].map(i => xCard(pool[Math.floor(r() * pool.length)], hnum("cx:" + wk + ":" + i)));
  return { cards, scale:2.3, name:`混沌之主「${names[wk % names.length]}」` };
}
function evChaosState(){ const E = evS(), wk = evSeason(EV_WEEK_DAYS); if(!E.chaos || E.chaos.week !== wk) E.chaos = { week:wk, dmg:0, day:"", dayHits:0, paid:0 }; if(E.chaos.day !== today()){ E.chaos.day = today(); E.chaos.dayHits = 0; } return E.chaos; }
/* 人機戰團與散人一起出手：全服總傷害隨時間成長 */
function evChaosNpcTotal(wk){ const p = Math.min(1, (evNow() - wk * 864e5 * EV_WEEK_DAYS) / (864e5 * EV_WEEK_DAYS)); return Math.floor(EV_CHAOS_HP * .78 * Math.pow(p, .85)); }
async function evChaosView(b){
  const C = evChaosState(), wk = C.week, boss = evChaosBoss(wk);
  b.innerHTML = `<div class="panel ev-hero chaos"><div class="ev-kick">混沌入侵 · 本週剩 ${evLeft(EV_WEEK_DAYS)}</div><h3>${esc(boss.name)}</h3>
      <p>召喚師召喚了太多異次元生靈，多元宇宙互相碰撞崩毀，裂縫中湧出被<b class="xr-word">污染（X）</b>的混沌生靈。所有召喚師與戰團一起討伐它！</p>
      <div class="ev-hp"><i id="ev-chp" style="width:100%"></i><span id="ev-chpt">讀取中…</span></div>
      <div class="ev-chips"><span>我本週傷害：<b id="ev-cmy">${evBig(C.dmg)}</b></span><span>今天剩餘：<b>${EV_CHAOS_DAY - C.dayHits}</b> / ${EV_CHAOS_DAY} 次</span><span>體力：卡包 <b>${evPackLeft()}</b></span></div></div>
    <div class="panel"><div class="goal">混沌生靈<span class="xr-pill">X 污染</span></div><div id="ev-cb"></div>
      <p class="muted">每次討伐消耗 ${EV_CHAOS_COST} 個卡包；不論勝負，依造成的傷害給碎片和卡包。污染（X）是被多元宇宙侵蝕的生靈，玩家無法收服。</p>
      <div class="acts"><button class="obtn" type="button" id="ev-cbd">傷害排行</button><button class="pbtn gold xr-btn" type="button" id="ev-cgo">討伐</button></div></div>`;
  $("ev-cb").appendChild(btCardRow(boss.cards, { click:false }));
  $("ev-cbd").addEventListener("click", () => evChaosBoardSheet(wk));
  $("ev-cgo").addEventListener("click", () => {
    if(!btEnsureTeam().length){ toast("你還沒有防守隊"); return; }
    if(C.dayHits >= EV_CHAOS_DAY){ toast("今天的討伐次數用完了，明天再來"); return; }
    if(!evCanPay(EV_CHAOS_COST)){ toast(`卡包不夠（需要 ${EV_CHAOS_COST} 個）`); return; }
    btView("pre", { kind:"chaos", name:boss.name, cards:boss.cards, scale:boss.scale, label:"混沌入侵", from:"chaos" });
  });
  let real = 0; try{ const r = await evRpc("mg_chaos_board", { p_week:wk }); if(r) real = +r.total || 0; }catch(e){}
  const total = Math.min(EV_CHAOS_HP, evChaosNpcTotal(wk) + Math.max(real, C.dmg)), left = EV_CHAOS_HP - total;
  if($("ev-chp")){ $("ev-chp").style.width = (left / EV_CHAOS_HP * 100).toFixed(1) + "%"; $("ev-chpt").textContent = left > 0 ? `剩餘 ${evBig(left)} / ${evBig(EV_CHAOS_HP)}` : "已擊退！本週參與者可在結算時獲得額外獎勵"; }
}
async function evChaosBoardSheet(wk){
  openSheet(sheetHd("混沌入侵 · 傷害排行") + `<div class="seg" id="ev-cs"><button type="button" class="on" data-t="p">召喚師</button><button type="button" data-t="g">戰團</button></div><div id="ev-cl" style="margin-top:10px"><p class="muted">讀取中…</p></div>`);
  let r = null; try{ r = await evRpc("mg_chaos_board", { p_week:wk }); }catch(e){}
  const names = evNames(), p = Math.min(1, (evNow() - wk * 864e5 * EV_WEEK_DAYS) / (864e5 * EV_WEEK_DAYS));
  const players = Array.from({ length:25 }, (_, i) => { const h = hnum("cn:" + wk + ":" + i); return { name:names[h % names.length], dmg:Math.floor((40000 + h % 900000) * Math.pow(p, .9)), avatar:evAva(h) }; });
  ((r && r.players) || []).forEach(x => players.push({ name:x.name, dmg:+x.dmg, avatar:x.avatar, me:x.me }));
  const C = evChaosState(); if(!players.some(x => x.me) && C.dmg) players.push({ name:S.name, dmg:C.dmg, me:true, avatar:(avatarEntry() || ENTRIES[0]).key });
  const guilds = evNpcGuilds(wk).map(g => ({ name:g.name, badge:g.badge, dmg:g.chaos })); ((r && r.guilds) || []).forEach(x => guilds.push({ name:x.name, badge:x.badge, dmg:+x.dmg, real:1 }));
  const draw = t => { const L = t === "p" ? players : guilds; L.sort((a, b) => b.dmg - a.dmg);
    $("ev-cl").innerHTML = L.slice(0, 40).map((x, i) => `<div class="ev-row${x.me ? " me" : ""}"><span class="ev-rk">${i + 1}</span>${t === "g" ? evBadge(x.badge) : ""}<b>${esc(x.name)}</b><span class="ev-v">${evBig(x.dmg)}</span></div>`).join(""); };
  $("ev-cs").querySelectorAll("button").forEach(x => x.addEventListener("click", () => { $("ev-cs").querySelectorAll("button").forEach(y => y.classList.toggle("on", y === x)); draw(x.dataset.t); }));
  draw("p");
}

/* =========================================================
   3. 開包爭鋒
   ========================================================= */
function evRace(){ const E = evS(), wk = evSeason(EV_WEEK_DAYS); if(!E.race || E.race.week !== wk){ const old = E.race; E.race = { week:wk, opens:0, day:today(), dayOpens:0, claimed:[] }; if(old && old.opens) (E.raceHist = E.raceHist || {})[old.week] = old.opens; } if(E.race.day !== today()){ E.race.day = today(); E.race.dayOpens = 0; E.race.claimed = []; } return E.race; }
let EV_RACE_Q = 0, EV_RACE_T = null;
function evRaceCount(n){
  if(!n) return; const R = evRace(); R.opens += n; R.dayOpens += n; E_best(R.opens);
  if(Cloud.loggedIn && EV.ok){ EV_RACE_Q += n; if(!EV_RACE_T) EV_RACE_T = setTimeout(evRaceFlush, 4000); }
}
function E_best(n){ const E = evS(); E.stat.raceBest = Math.max(E.stat.raceBest || 0, n); }
async function evRaceFlush(){
  EV_RACE_T = null; if(!EV_RACE_Q) return; const n = Math.min(1000, EV_RACE_Q); EV_RACE_Q -= n;
  try{ const r = await evRpc("mg_race_add", { p_n:n }); if(!r || !r.ok){ if(r && r.error === "too_fast") EV_RACE_Q += n; } }catch(e){ EV_RACE_Q += n; }
  if(EV_RACE_Q && !EV_RACE_T) EV_RACE_T = setTimeout(evRaceFlush, 4000);
}
function evRaceNpcs(wk){
  const names = evNames(), p = Math.min(1, (evNow() - wk * 864e5 * EV_WEEK_DAYS) / (864e5 * EV_WEEK_DAYS));
  return Array.from({ length:40 }, (_, i) => { const h = hnum("rn:" + wk + ":" + i); return { npc:true, name:names[(h >>> 3) % names.length], opens:Math.floor((200 + h % (i < 4 ? 26000 : 9000)) * p), avatar:evAva(h) }; });
}
async function evRaceBoard(wk){
  const rows = evRaceNpcs(wk); let r = null; try{ r = await evRpc("mg_race_board", { p_week:wk }); }catch(e){}
  ((r && r.players) || []).forEach(x => rows.push({ name:x.name, opens:+x.opens, avatar:x.avatar, me:x.me }));
  const E = evS(), mine = wk === evSeason(EV_WEEK_DAYS) ? evRace().opens : (E.raceHist || {})[wk] || 0;
  const me = rows.find(x => x.me); if(me) me.opens = Math.max(me.opens, mine); else if(mine) rows.push({ me:true, name:S.name, opens:mine, avatar:(avatarEntry() || ENTRIES[0]).key });
  rows.sort((a, b) => b.opens - a.opens); rows.forEach((x, i) => { x.rank = i + 1; }); return rows;
}
async function evRaceSettle(){
  const E = evS(), wk = evSeason(EV_WEEK_DAYS) - 1, n = (E.raceHist || {})[wk]; E.racePaid = E.racePaid || {};
  if(!n || E.racePaid[wk]) return;
  const rows = await evRaceBoard(wk), me = rows.find(x => x.me); if(!me) return;
  const rw = me.rank === 1 ? { legend:2, gold:5 } : me.rank <= 3 ? { legend:1, gold:3 } : me.rank <= 10 ? { gold:3 } : { gold:1 };
  E.racePaid[wk] = 1; if(me.rank === 1) E.stat.raceKing = (E.stat.raceKing || 0) + 1; addPacksTo(rw); save(); refresh();
  openSheet(sheetHd("上週開包爭鋒結算") + `<p style="text-align:center;font-size:15px">上週開了 <b>${fmt(n)}</b> 包，排名第 <b>${me.rank}</b> 名</p><div class="rwds" id="ev-rw"></div><div class="acts"><button class="pbtn gold" type="button" data-x>收下</button></div>`);
  rewardRow($("ev-rw"), rw, 60);
}
function evRaceView(b){
  const R = evRace(), done = EV_RACE_MS.filter(m => R.claimed.includes(m[0]));
  b.innerHTML = `<div class="panel ev-hero race"><div class="ev-kick">開包爭鋒 · 本週剩 ${evLeft(EV_WEEK_DAYS)}</div><h3>誰是開包之王</h3><p>本週開越多卡包，排名越前面；每天開到指定數量還有階段獎勵。開包就是你的體力，全力衝刺吧！</p>
      <div class="ev-chips"><span>本週：<b>${fmt(R.opens)}</b> 包</span><span>今天：<b>${fmt(R.dayOpens)}</b> 包</span></div></div>
    <div class="panel"><div class="goal">今日階段獎勵<span>${done.length} / ${EV_RACE_MS.length}</span></div><div class="ev-ms" id="ev-ms"></div>
      <div class="ev-bar"><i style="width:${Math.min(100, R.dayOpens / 2000 * 100)}%"></i></div></div>
    <div class="acts"><button class="obtn" type="button" id="ev-rb">本週排行</button><button class="pbtn gold" type="button" id="ev-ropen">去開包</button></div>
    <p class="muted" style="text-align:center;margin-top:8px">每週結束依排名發獎：第 1 名「開包之王」稱號進度、傳說包 ×2</p>`;
  EV_RACE_MS.forEach(([n, rw]) => {
    const got = R.claimed.includes(n), can = R.dayOpens >= n && !got, el = document.createElement("button"); el.type = "button";
    el.className = "ev-m" + (got ? " got" : can ? " can" : ""); el.innerHTML = `<b>${n}</b><small>${rwText(rw)}</small><em>${got ? "已領取" : can ? "領取" : "未達成"}</em>`;
    el.addEventListener("click", () => { if(!can) return; R.claimed.push(n); addPacksTo(rw); save(); SFX.coin(); toast("獲得 " + rwText(rw)); refresh(); btView("race"); });
    $("ev-ms").appendChild(el);
  });
  $("ev-rb").addEventListener("click", () => evBoardSheet("開包爭鋒 · 本週排行", evRaceBoard(R.week), x => `${fmt(x.opens)} 包`));
  $("ev-ropen").addEventListener("click", () => { btClose(); go("home"); });
  evRaceSettle();
}

/* =========================================================
   4. 戰團
   ========================================================= */
function evBadge(id){ const b = EV_BADGES.find(x => x[0] === id) || EV_BADGES[0]; return `<span class="ev-badge" style="--bc:${b[1]}">${b[2]}</span>`; }
const EV_NPC_GUILD = ["星海議會", "裂隙守望者", "萬象書院", "混沌獵人", "黃昏騎士團", "異界旅團", "龍脈結社", "月影商會", "鐵壁同盟", "流星劍閣", "深淵觀測所", "翡翠之森", "破曉之刃", "時空裁判所", "七彩虹橋", "霜火教團", "雷鳴部落", "古神遺民", "史萊姆之家", "歐皇俱樂部"];
function evNpcGuilds(wk){
  const p = Math.min(1, (evNow() - wk * 864e5 * EV_WEEK_DAYS) / (864e5 * EV_WEEK_DAYS));
  return EV_NPC_GUILD.map((n, i) => { const h = hnum("ng:" + wk + ":" + i); return { npc:true, name:n, badge:EV_BADGES[h % EV_BADGES.length][0], lv:3 + (hnum("ngl:" + i) % 22), members:12 + (h % 30), war:Math.floor((300 + h % 3200) * p), chaos:Math.floor((200000 + h % 2600000) * Math.pow(p, .9)) }; });
}
async function evGuildView(b){
  if(!Cloud.loggedIn){ b.innerHTML = `<div class="panel ev-hero guild"><h3>戰團</h3><p>召喚師們結成戰團，一起建設、討伐混沌、和其他戰團一較高下。</p></div><div class="empty">登入雲端帳號後才能加入戰團<br><br><button class="pbtn gold" type="button" id="ev-glog">登入／註冊</button></div>`; $("ev-glog").addEventListener("click", () => { btClose(); showAccount("login"); }); return; }
  b.innerHTML = `<p class="muted" style="text-align:center;padding:30px 0">讀取戰團資料…</p>`;
  let me; try{ me = await evRpc("mg_guild_me"); }catch(e){ b.innerHTML = `<div class="empty">讀取失敗：${esc(e.message)}</div>`; return; }
  if(BT.view !== "guild") return;
  if(!EV.ok || !me){ b.innerHTML = `<div class="empty">戰團功能還沒啟用（需要管理員到 Supabase 執行 supabase/events.sql）</div>`; return; }
  EV.g = me;
  if(!me.guild){ evGuildJoinView(b); return; }
  const g = me.guild, my = me.my, w = me.week_stat, lvExp = l => 150 * Math.pow(l - 1, 2), cur = g.exp - lvExp(g.lv), need = lvExp(g.lv + 1) - lvExp(g.lv);
  b.innerHTML = `<div class="panel ev-ghead"><div class="ev-gtop">${evBadge(g.badge)}<div class="grow"><b>${esc(g.name)}</b><small>Lv ${g.lv} · ${me.members.length} / ${g.cap} 人 · 我是 <span class="ev-role ${my.role}">${EV_ROLE[my.role]}</span></small></div></div>
      <div class="ev-bar" title="經驗"><i style="width:${g.lv >= 30 ? 100 : Math.min(100, cur / need * 100)}%"></i></div><small class="muted">經驗 ${fmt(g.exp)}${g.lv >= 30 ? "（已滿級）" : ` · 升級還差 ${fmt(Math.max(0, lvExp(g.lv + 1) - g.exp))}`}</small>
      <div class="ev-notice">📢 ${g.notice ? esc(g.notice) : '<span class="muted">暫無公告</span>'}${my.role !== "member" ? ' <button class="ev-link" type="button" id="ev-gnote">編輯</button>' : ""}</div>
      <div class="ev-chips"><span>本週戰團戰 <b>${fmt(w.war_pts)}</b> 分</span><span>混沌傷害 <b>${evBig(w.chaos_dmg)}</b></span><span>建設 <b>${w.builds}</b> 次</span><span>戰團幣 <b>${fmt(evS().gcoin)}</b></span></div></div>
    <div class="ev-gtabs">${[["home","建設"],["mem","議事廳"],["task","任務"],["shop","商店"],["war","戰團戰"],["rank","排名"]].map(([k, n]) => `<button type="button" data-t="${k}" class="${EV.gtab === k ? "on" : ""}">${n}</button>`).join("")}</div><div id="ev-gb"></div>`;
  b.querySelectorAll(".ev-gtabs button").forEach(x => x.addEventListener("click", () => { EV.gtab = x.dataset.t; b.querySelectorAll(".ev-gtabs button").forEach(y => y.classList.toggle("on", y === x)); evGuildTab(); }));
  const nt = $("ev-gnote"); if(nt) nt.addEventListener("click", async () => { const v = prompt("戰團公告（最多 120 字）", g.notice || ""); if(v === null) return; const r = await evRpc("mg_guild_manage", { p_action:"notice", p_target:null, p_text:v }); toast(r && r.ok ? "已更新公告" : "沒有權限"); btView("guild"); });
  evGuildTab();
}
function evGuildTab(){
  const box = $("ev-gb"), me = EV.g; if(!box || !me) return; const t = EV.gtab;
  if(t === "home") return evGuildBuild(box, me);
  if(t === "mem") return evGuildMembers(box, me);
  if(t === "task") return evGuildTasks(box, me);
  if(t === "shop") return evGuildShop(box, me);
  if(t === "war") return evGuildWar(box, me);
  if(t === "rank") return evGuildRank(box, me);
}
function evGuildBuild(box, me){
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
function evGuildMembers(box, me){
  const my = me.my.role;
  box.innerHTML = `<div class="ev-mhead"><span>成員</span><span>本週／累計貢獻</span></div>` + me.members.map(m => {
    const pr = presence({ seen_ago:m.seen_ago }), self = m.id === Cloud.user, acts = [];
    if(!self && my === "leader"){ acts.push(m.role === "member" ? ["elite", "升為尖兵"] : m.role === "elite" ? ["member", "降為士卒"] : null, ["leader", "轉讓戰團長"], ["kick", "踢出"]); }
    else if(!self && my === "elite" && m.role === "member") acts.push(["kick", "踢出"]);
    return `<div class="panel ev-mem"><div class="grow"><b>${esc(m.name)}</b> <span class="ev-role ${m.role}">${EV_ROLE[m.role]}</span>${self ? ' <em class="ar-me-tag">你</em>' : ""}
      <small>Lv ${fmt(m.lv)} · 戰力 ${fmt(m.power)}${pr.text ? ` · <span class="${pr.on ? "pon" : ""}">${pr.text}</span>` : ""}</small>
      ${acts.filter(Boolean).length ? `<div class="ev-macts">${acts.filter(Boolean).map(a => `<button class="obtn" type="button" data-a="${a[0]}" data-u="${m.id}" data-n="${esc(m.name)}">${a[1]}</button>`).join("")}</div>` : ""}</div>
      <div class="ev-mc"><b>${fmt(m.week)}</b><small>${fmt(m.contrib)}</small></div></div>`; }).join("")
    + `<div class="acts"><button class="obtn" type="button" id="ev-gleave" style="color:#c0392b">${my === "leader" && me.members.length > 1 ? "轉讓後才能退出" : "退出戰團"}</button></div>`;
  box.querySelectorAll("button[data-a]").forEach(bt => bt.addEventListener("click", async () => {
    const a = bt.dataset.a, n = bt.dataset.n, txt = { elite:`把 ${n} 升為戰團尖兵？`, member:`把 ${n} 降為戰團士卒？`, leader:`把戰團長轉讓給 ${n}？你會變成戰團尖兵。`, kick:`把 ${n} 踢出戰團？` }[a];
    if(!confirm(txt)) return; const r = await evRpc("mg_guild_manage", { p_action:a, p_target:bt.dataset.u, p_text:null });
    toast(r && r.ok ? "已完成" : { no_right:"沒有權限", elite_full:"戰團尖兵最多 5 位", bad_target:"找不到這位成員" }[r && r.error] || "操作失敗"); btView("guild");
  }));
  $("ev-gleave").addEventListener("click", async () => {
    if(my === "leader" && me.members.length > 1){ toast("請先把戰團長轉讓給其他成員"); return; }
    if(!confirm(me.members.length <= 1 ? "你是最後一位成員，退出後戰團會解散。確定？" : "確定退出戰團？")) return;
    const r = await evRpc("mg_guild_leave"); toast(r && r.ok ? (r.dissolved ? "戰團已解散" : "已退出戰團") : "退出失敗"); EV.gtab = "home"; btView("guild");
  });
}
const EV_GTASKS = [["builds", "全團建設 20 次", 20, { gold:1, basic:3 }], ["war", "戰團戰累積 200 分", 200, { gold:2 }], ["chaos", "混沌傷害累積 30 萬", 300000, { lucky:2, gold:1 }], ["chaos2", "混沌傷害累積 150 萬", 1500000, { legend:1 }]];
function evGuildTasks(box, me){
  const E = evS(), w = me.week_stat, key = me.guild.id + ":" + me.week; E.gtask = E.gtask && E.gtask.k === key ? E.gtask : { k:key, got:[] };
  const val = id => id === "builds" ? w.builds : id === "war" ? w.war_pts : +w.chaos_dmg;
  box.innerHTML = `<p class="muted" style="margin:4px 2px 8px">每週全團一起完成，每位成員各自領一次獎勵。</p>` + EV_GTASKS.map(([id, n, goal, rw]) => { const v = val(id), ok = v >= goal, got = E.gtask.got.includes(id);
    return `<div class="panel ev-build"><div class="grow"><b>${n}</b><small>${evBig(Math.min(v, goal))} / ${evBig(goal)} · 獎勵：${rwText(rw)}</small><div class="ev-bar"><i style="width:${Math.min(100, v / goal * 100)}%"></i></div></div>
      <button class="${ok && !got ? "pbtn gold" : "obtn"}" type="button" data-t="${id}" ${ok && !got ? "" : "disabled"}>${got ? "已領取" : ok ? "領取" : "進行中"}</button></div>`; }).join("");
  box.querySelectorAll("button[data-t]").forEach(bt => bt.addEventListener("click", () => { const t = EV_GTASKS.find(x => x[0] === bt.dataset.t); E.gtask.got.push(t[0]); addPacksTo(t[3]); save(); SFX.coin(); toast("獲得 " + rwText(t[3])); refresh(); evGuildTab(); }));
}
const EV_SHOP = [["basic", 30, 10], ["lucky", 80, 4], ["variant", 60, 4], ["gold", 150, 2], ["super", 220, 2], ["legend", 600, 1]];
function evGuildShop(box){
  const E = evS(), wk = evSeason(EV_WEEK_DAYS); E.gshop = E.gshop && E.gshop.week === wk ? E.gshop : { week:wk, n:{} };
  box.innerHTML = `<p class="muted" style="margin:4px 2px 8px">戰團幣 <b>${fmt(E.gcoin)}</b>（建設、戰團戰、討伐混沌可以獲得）· 每週限購</p><div class="ev-shop" id="ev-shop"></div>`;
  EV_SHOP.filter(x => PACKS[x[0]]).forEach(([k, price, lim]) => { const n = E.gshop.n[k] || 0, el = document.createElement("div"); el.className = "panel ev-item";
    el.appendChild(packEl(k, 60)); el.insertAdjacentHTML("beforeend", `<b>${PACKS[k].n}</b><small>本週 ${n} / ${lim}</small><button class="pbtn gold" type="button" ${n >= lim || E.gcoin < price ? "disabled" : ""}>${price} 幣</button>`);
    el.querySelector("button").addEventListener("click", () => { if(E.gcoin < price || (E.gshop.n[k] || 0) >= lim) return; E.gcoin -= price; E.gshop.n[k] = (E.gshop.n[k] || 0) + 1; addPacksTo({ [k]:1 }); save(); SFX.coin(); toast(`獲得 ${PACKS[k].n}`); refresh(); evGuildShop(box); });
    $("ev-shop").appendChild(el); });
}
async function evGuildWar(box, me){
  box.innerHTML = `<p class="muted" style="margin:4px 2px 8px">挑戰其他戰團的成員：勝 +10、敗 +2 戰團戰積分。每天 ${EV_GWAR_DAY} 次，同一位對手每天一次。本週戰團排名依戰團戰積分。</p><p class="muted">今天剩餘 <b>${EV_GWAR_DAY - (me.my.war_hits || 0)}</b> 次</p><div id="ev-gw"><p class="muted">尋找對手…</p></div>`;
  let list = []; try{ list = (await evRpc("mg_gwar_targets")) || []; }catch(e){}
  const L = $("ev-gw"); if(!L) return;
  if(!list.length){ L.innerHTML = `<div class="empty" style="padding:20px 0">目前還沒有其他戰團的成員可以挑戰。邀請朋友建立戰團吧！</div>`; return; }
  L.innerHTML = "";
  list.forEach(t => { const cards = (t.showcase || []).map(unsnap).filter(Boolean).slice(0, 3), d = document.createElement("div"); d.className = "panel ev-mem";
    d.innerHTML = `<div class="grow"><b>${esc(t.name)}</b><small>${evBadge(t.badge)} ${esc(t.guild)} · 戰力 ${fmt(t.power)}</small><div class="ev-gwc"></div></div><button class="pbtn gold" type="button">挑戰</button>`;
    d.querySelector(".ev-gwc").appendChild(btCardRow(cards));
    d.querySelector("button").addEventListener("click", () => { if((me.my.war_hits || 0) >= EV_GWAR_DAY){ toast("今天的戰團戰次數用完了"); return; } if(!cards.length){ toast("對手沒有防守隊"); return; }
      btView("pre", { kind:"gwar", name:t.name, cards, scale:1, label:"戰團戰", from:"guild", target:t.id }); });
    L.appendChild(d); });
}
async function evGuildRank(box, me){
  box.innerHTML = `<p class="muted">讀取中…</p>`;
  let real = []; try{ real = (await evRpc("mg_guild_list", { p_q:"" })) || []; }catch(e){}
  const rows = evNpcGuilds(me ? me.week : evSeason(EV_WEEK_DAYS)).map(g => ({ name:g.name, badge:g.badge, lv:g.lv, members:g.members, war:g.war }));
  real.forEach(g => rows.push({ id:g.id, name:g.name, badge:g.badge, lv:g.lv, members:g.members, war:g.war_pts, mine:me && me.guild && me.guild.id === g.id }));
  rows.sort((a, b) => b.war - a.war);
  box.innerHTML = `<p class="muted" style="margin:4px 2px 8px">本週戰團戰積分排名</p>` + rows.slice(0, 40).map((g, i) => `<div class="ev-row${g.mine ? " me" : ""}"><span class="ev-rk">${i + 1}</span>${evBadge(g.badge)}<b>${esc(g.name)}<small> Lv ${g.lv} · ${g.members} 人</small></b><span class="ev-v">${fmt(g.war)} 分</span></div>`).join("");
}
async function evGuildJoinView(b){
  b.innerHTML = `<div class="panel ev-hero guild"><div class="ev-kick">戰團</div><h3>加入或建立戰團</h3><p>和其他召喚師一起建設戰團、完成每週任務、討伐混沌、在戰團戰中一較高下。</p></div>
    <div class="panel"><div class="goal">建立戰團<span>消耗 20 個基礎包</span></div><input class="io" id="ev-gn" maxlength="12" placeholder="戰團名稱（2~12 字）"><div class="ev-badges" id="ev-gbs"></div>
      <div class="acts"><button class="pbtn gold" type="button" id="ev-gc">建立</button></div></div>
    <div class="panel"><div class="goal">搜尋戰團</div><input class="io" id="ev-gq" placeholder="輸入戰團名稱，留空列出全部"><div id="ev-gl"><p class="muted">讀取中…</p></div></div>`;
  let badge = "g1"; const B = $("ev-gbs");
  EV_BADGES.forEach(x => { const bt = document.createElement("button"); bt.type = "button"; bt.className = "ev-bpick" + (x[0] === badge ? " on" : ""); bt.innerHTML = evBadge(x[0]); bt.addEventListener("click", () => { badge = x[0]; B.querySelectorAll(".ev-bpick").forEach(y => y.classList.toggle("on", y === bt)); }); B.appendChild(bt); });
  $("ev-gc").addEventListener("click", async () => {
    const n = $("ev-gn").value.trim(); if(n.length < 2){ toast("名稱至少 2 個字"); return; } if((S.packs.basic || 0) < 20){ toast("基礎包不夠（需要 20 個）"); return; }
    const r = await evRpc("mg_guild_create", { p_name:n, p_badge:badge });
    if(r && r.ok){ S.packs.basic -= 20; save(); refresh(); SFX.coin(); toast(`戰團「${n}」建立成功！`); btView("guild"); }
    else toast({ name_taken:"這個名稱已經有人用了", in_guild:"你已經在戰團裡了", bad_name:"名稱要 2~12 字" }[r && r.error] || "建立失敗");
  });
  const load = async () => { let list = []; try{ list = (await evRpc("mg_guild_list", { p_q:$("ev-gq").value.trim() })) || []; }catch(e){}
    const L = $("ev-gl"); if(!L) return;
    L.innerHTML = list.length ? "" : `<p class="muted" style="padding:10px 0">還沒有符合的戰團，自己建立一個吧！</p>`;
    list.forEach(g => { const d = document.createElement("div"); d.className = "ev-row"; d.innerHTML = `${evBadge(g.badge)}<b>${esc(g.name)}<small> Lv ${g.lv} · ${g.members} / ${g.cap} 人${g.notice ? " · " + esc(g.notice.slice(0, 20)) : ""}</small></b><button class="pbtn gold" type="button" ${g.members >= g.cap ? "disabled" : ""}>${g.members >= g.cap ? "已滿" : "加入"}</button>`;
      d.querySelector("button").addEventListener("click", async () => { const r = await evRpc("mg_guild_join", { p_gid:g.id }); if(r && r.ok){ SFX.coin(); toast(`已加入「${g.name}」`); btView("guild"); } else toast({ full:"戰團已滿", in_guild:"你已經在戰團裡了" }[r && r.error] || "加入失敗"); });
      L.appendChild(d); }); };
  let tm = null; $("ev-gq").addEventListener("input", () => { clearTimeout(tm); tm = setTimeout(load, 400); });
  load();
}

/* =========================================================
   活動大廳
   ========================================================= */
function evHub(b){
  const T = evTrial(), C = evChaosState(), R = evRace();
  b.innerHTML = `<div class="ev-lore"><b>多元宇宙告急</b><p>召喚師們召喚了太多異次元生靈，世界之間開始互相碰撞崩毀。限時試煉、混沌討伐、開包爭鋒，證明你是最強的召喚師！</p></div>
    <button class="ev-card trial" type="button" data-v="trial"><div><small>限時試煉 · 剩 ${evLeft(EV_TRIAL_DAYS)}</small><b>${esc(T.rule.n)}</b><p>${esc(T.rule.d)}</p></div><em>最高 ${T.st.best} 層</em></button>
    <button class="ev-card chaos" type="button" data-v="chaos"><div><small>混沌入侵 · 剩 ${evLeft(EV_WEEK_DAYS)}</small><b>${esc(evChaosBoss(C.week).name)}</b><p>全服討伐<span class="xr-word">污染（X）</span>生靈</p></div><em>今天 ${EV_CHAOS_DAY - C.dayHits} 次</em></button>
    <button class="ev-card race" type="button" data-v="race"><div><small>開包爭鋒 · 剩 ${evLeft(EV_WEEK_DAYS)}</small><b>誰是開包之王</b><p>開越多包排名越前，每日階段獎勵</p></div><em>今天 ${fmt(R.dayOpens)} 包</em></button>
    <button class="ev-card guild" type="button" data-v="guild"><div><small>戰團</small><b>召喚師戰團</b><p>建設、任務、商店、戰團戰</p></div><em>›</em></button>`;
  b.querySelectorAll(".ev-card").forEach(x => x.addEventListener("click", () => btView(x.dataset.v)));
}
async function evBoardSheet(title, rowsP, val){
  openSheet(sheetHd(esc(title)) + `<div id="ev-bl"><p class="muted">讀取中…</p></div>`);
  const rows = await rowsP, L = $("ev-bl"); if(!L) return;
  const me = rows.find(x => x.me);
  L.innerHTML = (me ? `<div class="ev-row me"><span class="ev-rk">${me.rank}</span><b>${esc(me.name)}<small> 我的名次</small></b><span class="ev-v">${val(me)}</span></div>` : "")
    + rows.slice(0, 50).map(x => `<div class="ev-row${x.me ? " me" : ""}"><span class="ev-rk">${x.rank}</span><b>${esc(x.name)}</b><span class="ev-v">${val(x)}</span></div>`).join("");
}

/* =========================================================
   接上原本的程式
   ========================================================= */
const EV_VIEWS = { events:[evHub, "活動"], trial:[evTrialView, "限時試煉"], chaos:[evChaosView, "混沌入侵"], race:[evRaceView, "開包爭鋒"], guild:[evGuildView, "戰團"] };
(function(){
  /* ① 新畫面 */
  const _view = btView;
  btView = function(view, arg){
    if(view !== "pre"){ EV.team = null; EV.chaos = false; }
    if(EV_VIEWS[view]){
      BT.view = view; BT.run++; const b = btBody(); b.innerHTML = ""; b.scrollTop = 0; $("bt-rec").style.display = "none";
      $("bt-title").textContent = EV_VIEWS[view][1];
      try{ const p = EV_VIEWS[view][0](b, arg); if(p && p.catch) p.catch(e => { console.error(e); b.insertAdjacentHTML("afterbegin", `<p class="muted" style="color:#d0453a">${esc(e.message)}</p>`); }); }
      catch(e){ console.error(e); b.innerHTML = `<p class="muted" style="color:#d0453a">畫面出錯：${esc(e.message)}</p>`; }
      return;
    }
    if(view === "pre" && arg){ EV.team = arg.kind === "trial" ? arg.team : null; EV.chaos = arg.kind === "chaos"; }
    return _view.apply(this, arguments);
  };
  const _close = btClose; btClose = function(){ EV.team = null; EV.chaos = false; EV.root = null; return _close.apply(this, arguments); };
  /* 返回鍵：活動子畫面回活動大廳；從側邊按鈕打開的，回到最上層就關閉 */
  $("bt-back").addEventListener("click", ev => {
    if(["trial", "chaos", "race"].includes(BT.view)){ ev.stopImmediatePropagation(); btView(EV.root === "guild" ? "hub" : "events"); }
    else if((BT.view === "events" || BT.view === "guild") && EV.root === BT.view){ ev.stopImmediatePropagation(); btClose(); }
    else if(BT.view === "guild"){ ev.stopImmediatePropagation(); btView("events"); }
  }, true);

  /* ② 試煉用自己的隊伍 */
  const _tc = teamCards; teamCards = function(){ return EV.team ? EV.team.map(u => S.cards.find(c => c.u === u)).filter(Boolean) : _tc.apply(this, arguments); };

  /* ③ 結算 */
  const _rw = btReward;
  btReward = function(kind, win, floor){
    if(!["trial", "chaos", "gwar"].includes(kind)) return _rw.apply(this, arguments);
    const o = EV.cur || {}, txt = [], E = evS();
    try{ if(typeof ttlAfterBattle === "function") ttlAfterBattle(win); }catch(e){}
    if(kind === "trial"){
      const T = evTrial(), n = o.stage || 1;
      if(win && n === T.st.best + 1){ T.st.best = n; E.stat.trialBest = Math.max(E.stat.trialBest || 0, n); const rw = evTrialReward(n); addPacksTo(rw); txt.push(`通關第 ${n} 層！獲得 ${rwText(rw)}`); evRpc("mg_trial_submit", { p_stage:n, p_power:teamPower(teamCards()) }).catch(() => {}); }
      else if(win) txt.push("這層已經通關過了");
      else txt.push("挑戰失敗，調整隊伍再來！");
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
      evRpc("mg_gwar_hit", { p_target:o.target, p_win:!!win }).then(r => { const p = [...document.querySelectorAll("#bt-res .bt-result p")].find(x => /戰團戰積分/.test(x.textContent));
        if(r && r.ok){ if(win) E.gcoin += 10; save(); if(p) p.textContent = `戰團戰積分 +${r.pts}${win ? " · 戰團幣 +10" : ""} · 今天還剩 ${r.left} 次`; }
        else if(p) p.textContent = "戰團戰：" + ({ daily_cap:"今天的次數用完了", repeat:"今天已經打過這位對手", no_guild:"你不在戰團裡", bad_target:"對手已經不在戰團了" }[r && r.error] || "沒有計分"); }).catch(() => {});
    }
    save();
    try{ if(typeof ttlCheckNew === "function") ttlCheckNew(); }catch(e){}
    setTimeout(() => { const a = $("rs-again"); if(!a) return; const nb = a.cloneNode(true);
      nb.textContent = kind === "trial" ? (win ? "下一層" : "再試一次") : kind === "chaos" ? "再次討伐" : "下一位對手";
      nb.addEventListener("click", () => btView(kind === "gwar" ? "guild" : kind)); a.replaceWith(nb); }, 0);
    return txt;
  };
  /* 開戰時扣體力（卡包），並記下這場的資料 */
  const _pre = btPre;
  btPre = function(b, o){
    _pre.apply(this, arguments); EV.cur = o;
    if(o && (o.kind === "trial" || o.kind === "chaos")){
      const cost = o.kind === "trial" ? EV_TRIAL_COST : EV_CHAOS_COST, go = $("pr-go"); if(!go) return;
      go.textContent = `開戰！（消耗 ${cost} 包）`;
      go.addEventListener("click", ev => { if(!evPay(cost)){ ev.stopImmediatePropagation(); toast("卡包不夠"); } else refresh(); }, true);
    }
    if(o && o.kind === "chaos"){ const p = b.querySelector(".panel"); if(p) p.classList.add("xr-panel"); }
  };

  /* ④ 開包爭鋒：統計開了幾包 */
  const _op = openPacks; openPacks = function(){ const r = _op.apply(this, arguments); try{ evRaceCount(r.length); }catch(e){} return r; };

  /* ⑤ 污染（X）卡的外觀 */
  const _ce = cardEl; cardEl = function(c, o){
    const d = _ce.apply(this, arguments);
    if(c && c.x){ d.classList.add("xr"); const p = d.querySelector(".pill"); if(p){ p.className = "pill X"; p.textContent = "X " + info(c).pw; } d.querySelector(".art") && d.querySelector(".art").insertAdjacentHTML("beforeend", '<i class="xr-bolt"></i><i class="xr-bolt b2"></i>'); }
    return d;
  };
  const _ue = btUnitEl; btUnitEl = function(u, side){
    const d = _ue.apply(this, arguments);
    if(EV.chaos && side === "foe"){ d.classList.add("xr-u"); const r = d.querySelector(".rbadge"); if(r){ r.className = "rbadge X"; r.textContent = "X"; } }
    return d;
  };

  /* ⑥ 新稱號 */
  if(typeof TITLES !== "undefined" && typeof TTL !== "undefined"){
    [["trialking", "試煉霸主", 4, "限時試煉大賽獲得前 3 名", () => [evS().stat.trialTop3 || 0, 1]],
     ["trialelite", "試煉精英", 3, "限時試煉大賽進入前 10%", () => [evS().stat.trialTop10 || 0, 1]],
     ["trial30", "試煉攀登者", 2, "限時試煉打到第 30 層", () => [evS().stat.trialBest || 0, 30]],
     ["chaos", "混沌討伐者", 3, "對混沌生靈累積造成 10 萬傷害", () => [evS().stat.chaosDmg || 0, 100000]],
     ["chaos2", "滅世者", 4, "對混沌生靈累積造成 100 萬傷害", () => [evS().stat.chaosDmg || 0, 1000000]],
     ["guildsoul", "戰團之魂", 2, "累積完成 30 次戰團建設", () => [evS().stat.builds || 0, 30]],
     ["packking", "開包之王", 4, "開包爭鋒獲得週冠軍", () => [evS().stat.raceKing || 0, 1]]
    ].forEach(t => { if(!TTL[t[0]]){ TITLES.push(t); TTL[t[0]] = { id:t[0], n:t[1], tier:t[2], d:t[3], p:t[4] }; } });
  }
  /* ⑦ 新獎盃 */
  if(typeof trophies === "function"){ const _tr = trophies; trophies = function(){ const a = _tr.apply(this, arguments), st = evS().stat; const i = a.findIndex(x => x.hid);
    a.splice(i < 0 ? a.length : i, 0,
      { n:"試煉之路", d:v => `限時試煉打到第 ${v} 層`, v:st.trialBest || 0, t:[5, 15, 30, 60] },
      { n:"混沌獵人", d:v => `累積造成 ${fmt(v)} 點混沌傷害`, v:st.chaosDmg || 0, t:[10000, 100000, 500000, 2000000] },
      { n:"戰團基石", d:v => `完成 ${v} 次戰團建設`, v:st.builds || 0, t:[5, 30, 100, 300] },
      { n:"爭鋒者", d:v => `一週內開啟 ${fmt(v)} 包`, v:st.raceBest || 0, t:[300, 1000, 3000, 10000] });
    return a; }; }

  /* ⑧ 側邊按鈕：活動、戰團 */
  const side = $("side");
  if(side){
    side.insertAdjacentHTML("beforeend", `<button class="sbtn ev-sb" type="button" id="sd-ev" aria-label="活動"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 15.6 6.6 18.5l1.2-6L3.3 8.3l6.1-.7z"/></svg><i class="badge" id="b-ev"></i></button><small>活動</small>
      <button class="sbtn" type="button" id="sd-guild" aria-label="戰團"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 3v18M5 4h12l-2.5 4L17 12H5"/></svg></button><small>戰團</small>`);
    $("sd-ev").addEventListener("click", () => { EV.root = "events"; btOpen("events"); });
    $("sd-guild").addEventListener("click", () => { EV.root = "guild"; btOpen("guild"); });
  }
  setInterval(() => { try{ const R = evRace(), can = EV_RACE_MS.some(m => R.dayOpens >= m[0] && !R.claimed.includes(m[0])), b = $("b-ev"); if(b){ b.textContent = can ? "!" : ""; b.classList.toggle("on", can); } }catch(e){} }, 2000);   // 爭鋒有獎勵可領時，「活動」按鈕亮紅點
  if(Cloud.diagnose){ const _dg = Cloud.diagnose; Cloud.diagnose = async function(){ const out = await _dg.apply(this, arguments);
    try{ await this.rpc("mg_guild_me"); out.push(["活動與戰團", true, "已啟用"]); }
    catch(e){ const ok = /JWT|401|not_logged/i.test(e.message); out.push(["活動與戰團", ok, ok ? "需要登入才能檢查" : "請執行 supabase/events.sql（" + e.message + "）"]); }
    return out; }; }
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
  .ev-mem{display:flex;align-items:flex-start;gap:10px;padding:10px 12px;margin-bottom:8px}.ev-mem .grow{flex:1;min-width:0}.ev-mem small{display:block;font-size:12px;color:var(--sub);margin-top:3px}
  .ev-mc{flex:none;text-align:right}.ev-mc b{display:block;font-size:16px;font-weight:900;color:var(--gold)}.ev-mc small{font-size:11px}
  .ev-macts{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}.ev-macts button{padding:4px 10px;font-size:11px}
  .ev-gwc{margin-top:6px}.ev-mem>button{flex:none;align-self:center;padding:8px 14px}
  .ev-shop{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}.ev-item{display:flex;flex-direction:column;align-items:center;gap:4px;padding:10px 6px;text-align:center}
  .ev-item b{font-size:13px}.ev-item small{font-size:11px;color:var(--sub)}.ev-item button{padding:6px 10px;font-size:12px;width:100%}
  .ev-badges{display:grid;grid-template-columns:repeat(6,1fr);gap:6px;margin:4px 0}.ev-bpick{padding:4px;border-radius:12px;border:2px solid transparent}.ev-bpick.on{border-color:#e0a630}
  .ev-sel{outline:3px solid #e0a630;outline-offset:2px;border-radius:12px}
  .ev-sb{box-shadow:0 0 0 2px rgba(160,80,255,.35),0 2px 8px rgba(140,80,255,.4)}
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
