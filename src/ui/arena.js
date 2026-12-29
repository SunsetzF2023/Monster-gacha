/* =========================================================
   召喚師天梯（v31）：取代原本的「勝場榜」
   ・積分天梯：新玩家 0 分，排在第 1000 名左右。打「排名附近」的對手：
       勝利依我方剩餘血量加分：滿血 +50、75% 以上 +30、50%~75% +20、50% 以下 +15
       落敗依表現扣 10~30 分（打得越接近，扣得越少）
   ・防刷分：戰力不到你 60% 的對手不會出現、也不給分；60%~80% 只給一半；比你強 20% 以上多給 30%；
             最近 5 場打過的對手不會再出現；兩場至少隔 8 秒；每天最多計 100 場
   ・前 30 名是「榮耀殿堂」：只能觀摩不能挑戰，並有專屬稱號
   ・最強戰力：依防守隊總戰力排名
   ・人機召喚師（999 位）由時間算出來，所有玩家看到的都一樣；每位各自每 6~72 小時重新組隊，積分也會小幅浮動
   ・登入雲端：積分由伺服器結算（supabase/arena.sql），玩家改不了；沒登入：只記在這台裝置
   ・不修改 board.js / battle.js：用「包裝」的方式接上 btView、btReward，原本的好友挑戰、怪物塔完全不受影響
   ========================================================= */
const AR_NPC = 999, AR_TOP = 30, AR_PICK = 5, AR_RECENT = 5, AR_DAY = 100, AR_GAP = 8000, AR_FULL = .995;
const AR_TITLES = [[1,1,"混沌召喚師","t1"],[2,2,"鴻蒙召喚師","t2"],[3,3,"太初召喚師","t3"],[4,4,"無極召喚師","t4"],[5,10,"主宰召喚師","t5"],[11,20,"至尊召喚師","t6"],[21,25,"巔峰召喚師","t7"],[26,30,"殿堂召喚師","t8"]];
/* 人機召喚師的陣容稀有度（依排名）：前 30 名以 UR / M 為主 */
const AR_BANDS = [[30,{ UR:60, M:40 }],[100,{ L:40, UR:50, M:10 }],[250,{ E:40, L:45, UR:15 }],[450,{ SSR:40, E:45, L:15 }],[700,{ SR:35, SSR:45, E:20 }],[900,{ R:30, SR:45, SSR:25 }],[AR_NPC,{ N:25, R:45, SR:30 }]];
let ARX = { tab:"arena", seed:1, t:0, at:0, npcs:null, bases:null, names:null, pools:{}, cache:new Map(), real:{ top:[], pow:[], near:[] }, me:null, err:"", cloudOk:true, cur:null, lastPow:-1, dirty:true, loading:null };

/* ---------- 稱號 ---------- */
function arTitle(rank){ const t = AR_TITLES.find(x => rank >= x[0] && rank <= x[1]); return t ? { n:t[2], c:t[3] } : null; }
function arTitleHtml(rank){ const t = arTitle(rank); return t ? `<span class="ar-tt ${t.c}">${t.n}</span>` : ""; }

/* ---------- 人機召喚師：名字（固定 999 個，不重複） ---------- */
const AR_NM = {
  pre:["小","阿","老","大","萌","夜","星","風","月","雲","冰","火","雷","影","墨","白","黑","紅","藍","金"],
  core:["貓","龍","熊","兔","狐","魚","狼","鷹","鯨","喵","虎","豬","鹿","羊","鴨","蛇","鼠","獅","豹","鴉"],
  suf:["","仔","君","醬","大王","本尊","不睡覺","愛抽卡","歐皇","非酋","在此","去哪了","二號","Max","吃飽了"],
  en:["Kevin","Lucy","Momo","Ken","Ivy","Leo","Chloe","Jay","Ray","Mia","Sky","Zoe","Max","Yuki","Neo","Aki","Kai","Rin","Ash","Lux"],
  ens:["","_hk","2333","88","x","Gaming","_tw","007","99","Pro","OvO","QAQ"],
  yue:["阿強","肥仔","靚仔","細佬","阿妹","阿Ben","契弟","豬扒","牛雜","菠蘿包","奶茶","叉燒"],
  meme:["一抽UR","抽卡人生","從不氪金","史萊姆之父","抽到神話再睡","今天也沒出金","歐氣滿滿","非洲酋長","單抽出奇蹟","十連保底","佛系召喚師","肝帝本帝","摸魚大師","塔頂見"],
  pin:["xiaoming","dawei","linlin","haha","chenchen","yaya","tiantian","feifei","lele","kiki","mumu","dudu"]
};
function arNames(){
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
function arBase(i){
  const h = hnum("arena:" + i), f = i / (AR_NPC - 1);
  return { i, id:"npc:" + i, f, base:Math.max(3, Math.round(3000 * Math.pow(1 - f, 1.7))) + (h % 7), period:6 + (h % 67), phase:(h >>> 8) % 72,
    lv:Math.max(1, Math.round(10 + 2400 * Math.pow(1 - f, 2.4))) };
}
const arEpoch = (b, t) => Math.floor((t / 36e5 + b.phase) / b.period);                 // 每位人機各自的「重新組隊」週期（6~72 小時）
function arPoints(b, t){ const r = rng(hnum(b.id + ":p:" + arEpoch(b, t))); return Math.max(1, Math.round(b.base + (r() * 2 - 1) * (.03 * b.base + 6))); }
function arPool(rar){ return ARX.pools[rar] || (ARX.pools[rar] = M.filter(m => m.r === rar)); }
function arTeam(n){
  const b = n.b, key = b.id + ":" + arEpoch(b, ARX.t || Date.now());
  if(ARX.cache.has(key)) return ARX.cache.get(key);
  const r = rng(hnum(key + ":team")), w = AR_BANDS.find(x => b.i < x[0])[1], tot = Object.values(w).reduce((a, v) => a + v, 0), cards = [], used = new Set();
  for(let k = 0; k < 3; k++){
    let x = r() * tot, rar = Object.keys(w)[0];
    for(const q in w){ if((x -= w[q]) < 0){ rar = q; break; } }
    let pool = arPool(rar); if(!pool.length) pool = M;
    let m, n2 = 0; do{ m = pool[Math.floor(r() * pool.length)]; }while(used.has(m.id) && pool.length > 1 && ++n2 < 8);
    used.add(m.id);
    const e = pickForm(PACKS.basic, m, r);
    cards.push(Object.assign(cardFrom(e.m.id, e.v.id, hnum(key + ":" + k)), { u:0, f:0, t:0 }));
  }
  const best = cards.reduce((a, c) => rIdx(ce(c).r) > rIdx(ce(a).r) ? c : a);
  const v = { cards, power:teamPower(cards), avatar:ce(best).key };
  if(ARX.cache.size > 4000) ARX.cache.clear();
  ARX.cache.set(key, v); return v;
}
function arNpcSeen(b, t){ const slot = Math.floor(t / 6e5), h = hnum(b.id + ":on:" + slot); return h % 100 < 28 ? 20 : 300 + (h >>> 7) % 172800; }

/* 每一列的共用取值（人機與真人） */
const arPow = r => r.npc ? arTeam(r).power : (r.power || 0);
const arCards = r => r.npc ? arTeam(r).cards : (r.cards || []);
const arAva = r => r.npc ? arTeam(r).avatar : r.avatar;
const arLv = r => r.npc ? r.b.lv : (r.lv || 1);
const arSeen = r => r.me ? 0 : r.npc ? arNpcSeen(r.b, ARX.t) : r.seen_ago;

/* ---------- 本機紀錄（沒登入時的積分；登入時也用來記「最近打過誰」） ---------- */
function arLocal(){
  const A = S.arena = S.arena || { pts:0, recent:[], day:"", n:0, last:0 };
  if(!Array.isArray(A.recent)) A.recent = [];
  if(A.day !== today()){ A.day = today(); A.n = 0; }
  return A;
}
function arRecent(){ const s = new Set(arLocal().recent.map(String)); ((ARX.me && ARX.me.recent) || []).forEach(x => s.add(String(x))); return s; }
function arRemember(id){ const A = arLocal(); A.recent = [String(id), ...A.recent.filter(x => x !== String(id))].slice(0, AR_RECENT); save(); }
const arUseCloud = () => Cloud.loggedIn && ARX.cloudOk;
const arMyPts = () => arUseCloud() && ARX.me ? (ARX.me.points || 0) : arLocal().pts;
const arMyPow = () => teamPower(btEnsureTeam());
const arNoSql = e => /mg_arena|PGRST202|42883|42P01|42703/i.test(((e && e.message) || "") + ((e && e.code) || ""));

/* ---------- 計分（和 supabase/arena.sql 完全同一套規則；登入時以伺服器為準） ---------- */
function arMult(ratio){ return ratio < .6 ? 0 : ratio < .8 ? .5 : ratio >= 1.2 ? 1.3 : 1; }
function arDelta(win, hp, ehp, ratio, rnd){
  if(win){ const base = hp >= AR_FULL ? 50 : hp >= .75 ? 30 : hp >= .5 ? 20 : 15; return Math.round(base * arMult(ratio)); }
  const perf = 1 - Math.min(1, Math.max(0, ehp)), base = 30 - Math.round(20 * perf) + Math.floor(rnd * 7) - 3;
  return -Math.min(30, Math.max(10, Math.round(base * (ratio >= 1.2 ? .7 : ratio < .8 ? 1.3 : 1))));
}
function arGainText(myPow, oppPow){
  const ratio = oppPow / Math.max(1, myPow), m = arMult(ratio);
  const lose = ratio >= 1.2 ? "10~21" : ratio < .8 ? "13~30" : "10~30";
  const hint = ratio >= 1.2 ? "（對手比你強，多給 30%）" : ratio < .8 ? "（對手比你弱，只給一半）" : "";
  return `勝 <b class="up">+${Math.round(15 * m)}~${Math.round(50 * m)}</b> · 敗 <b class="dn">-${lose}</b>${hint}`;
}

/* ---------- 讀取 ---------- */
function arNpcList(t){
  if(!ARX.bases) ARX.bases = Array.from({ length:AR_NPC }, (_, i) => arBase(i));
  const names = arNames();
  if(!ARX.npcs) ARX.npcs = ARX.bases.map(b => ({ npc:true, id:b.id, b, name:names[b.i], points:0 }));
  ARX.npcs.forEach(n => { n.points = arPoints(n.b, t); });
  return ARX.npcs;
}
async function arSyncPower(force){
  if(!arUseCloud()) return;
  const pw = arMyPow(); if(!force && pw === ARX.lastPow) return;
  try{ await Cloud.rpc("mg_arena_set_power", { p_power:pw }); ARX.lastPow = pw; }catch(e){ if(arNoSql(e)) ARX.cloudOk = false; }
}
function arLoad(force){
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
          Cloud.rpc("mg_arena_list", { p_mode:"near", p_points:ARX.me.points || 0 })
        ]);
        const map = x => { const cards = (x.showcase || []).map(unsnap).filter(Boolean).slice(0, 3);
          return { npc:false, id:x.id, name:x.name || "召喚師", lv:x.lv || 1, avatar:x.avatar, seen_ago:x.seen_ago, points:x.points || 0, power:cards.length ? teamPower(cards) : (x.power || 0), cards, isMe:x.id === Cloud.user }; };
        ARX.real = { top:(top || []).map(map), pow:(pow || []).map(map), near:(near || []).map(map) };
        arLocal().pts = ARX.me.points || 0;
      }catch(e){
        if(arNoSql(e)){ ARX.cloudOk = false; ARX.me = null; ARX.err = "天梯的伺服器功能還沒啟用（需要管理員到 Supabase 執行 supabase/arena.sql），目前積分只記在這台裝置。"; }
        else ARX.err = "連線失敗，暫時只顯示人機召喚師：" + e.message;
      }
    } else ARX.me = null;
    ARX.at = Date.now(); ARX.dirty = false;
  })().finally(() => { ARX.loading = null; });
  return ARX.loading;
}

/* ---------- 排名（人機 + 真人 + 自己合在一起排） ---------- */
function arReals(){ const m = new Map(); [...ARX.real.top, ...ARX.real.near, ...ARX.real.pow].forEach(r => { if(!r.isMe && !m.has(r.id)) m.set(r.id, r); }); return [...m.values()]; }
function arMe(){ const t = teamCards(); return { me:true, id:"me", name:S.name, points:arMyPts(), power:arMyPow(), cards:t, avatar:avatarEntry().key, lv:S.lv, seen_ago:0 }; }
function arLadder(){
  const me = arMe(), all = [...ARX.npcs, ...arReals(), me];
  all.sort((a, b) => b.points - a.points || (a.me ? 1 : 0) - (b.me ? 1 : 0) || (a.npc ? 0 : 1) - (b.npc ? 0 : 1) || String(a.id).localeCompare(String(b.id)));
  all.forEach((r, i) => { r.rank = i + 1; });
  return { all, me };
}
/* 挑戰名單：排名附近、不是前 30 名、不是最近 5 場打過的、戰力不低於你的 60%；
   優先找「戰力是你 80% 以上」的對手（打得有意義、分數完整），排名範圍由近到遠慢慢放寬；每次換一批都重新抽 */
function arCandidates(all, me){
  const myPow = me.power, recent = arRecent(), out = [], r = rng(hnum("arpick:" + ARX.seed + ":" + S.uid));
  const ok = x => !x.me && x.rank > AR_TOP && !recent.has(String(x.id)) && arCards(x).length && arPow(x) >= myPow * .6;
  const byDist = (a, b) => Math.abs(a.rank - me.rank) - Math.abs(b.rank - me.rank) || a.rank - b.rank;
  const take = (list, n) => { const near = list.slice(0, 10); while(out.length < n && near.length) out.push(near.splice(Math.floor(r() * near.length), 1)[0]); };
  for(const W of [50, 100, 200, 400, 1000, 3000]){
    const pool = all.filter(x => Math.abs(x.rank - me.rank) <= W && ok(x)).sort(byDist);
    const good = pool.filter(x => arPow(x) >= myPow * .8);
    if(good.length < AR_PICK && W < 400) continue;                       // 400 名以內先找戰力相當的
    if(pool.length < AR_PICK && W < 3000) continue;
    take(good, AR_PICK);
    take(pool.filter(x => !out.includes(x)), AR_PICK);                   // 不夠的話，用稍弱一點（60%~80%）的補滿
    break;
  }
  return out.sort((a, b) => a.rank - b.rank);
}

/* ---------- 畫面 ---------- */
function arBoard(b){
  const run = BT.run, alive = () => BT.view === "board" && BT.run === run && $("ar-body");
  b.innerHTML = `<div class="ar-head"><div class="seg ar-seg" id="ar-seg"><button type="button" data-t="arena">積分天梯</button><button type="button" data-t="power">最強戰力</button></div><button class="obtn" type="button" id="ar-rule">規則</button></div>
    <div class="panel ar-me" id="ar-me"><p class="muted" style="padding:6px 0">載入中…</p></div><div id="ar-note"></div><div id="ar-body"></div>`;
  const tabs = () => $("ar-seg").querySelectorAll("button").forEach(x => x.classList.toggle("on", x.dataset.t === ARX.tab));
  $("ar-seg").querySelectorAll("button").forEach(x => x.addEventListener("click", () => { ARX.tab = x.dataset.t; tabs(); SFX.tap(); draw(); }));
  $("ar-rule").addEventListener("click", arRules);
  tabs();
  const draw = async () => {
    if(!alive()) return;
    const { all, me } = arLadder();
    $("ar-note").innerHTML = ARX.err ? `<p class="muted ar-note">${esc(ARX.err)}</p>` : (!Cloud.loggedIn && Cloud.on ? `<p class="muted ar-note">目前沒登入：積分只記在這台裝置。登入雲端帳號後，積分由伺服器結算，真人玩家也看得到你。</p>` : "");
    if(ARX.tab === "power"){ await arDrawPower(all, me, alive); return; }
    arMeCard(me.rank, me, "天梯排名");
    const box = $("ar-body"); box.innerHTML = "";
    const cands = arCandidates(all, me), myPow = me.power, hasTeam = teamCards().length > 0;
    box.insertAdjacentHTML("beforeend", `<div class="ar-h"><div><b>可挑戰的對手</b><small>排名附近 · 打完自動換一批</small></div><button class="obtn" type="button" id="ar-re">換一批</button></div>`);
    if(!hasTeam) box.insertAdjacentHTML("beforeend", `<div class="empty" style="padding:18px 0">你還沒有防守隊，先去開包並配將吧</div>`);
    else if(!cands.length) box.insertAdjacentHTML("beforeend", `<div class="empty" style="padding:18px 0">附近暫時沒有適合的對手，按「換一批」再試試</div>`);
    else cands.forEach(r => box.appendChild(arRow(r, { rank:r.rank, mode:"fight", gain:arGainText(myPow, arPow(r)) })));
    $("ar-re").addEventListener("click", () => { ARX.seed++; SFX.tap(); draw(); });
    box.insertAdjacentHTML("beforeend", `<div class="ar-h hall"><div><b>榮耀殿堂 · 前 ${AR_TOP} 名</b><small>只能觀摩，不能挑戰</small></div></div>`);
    all.slice(0, AR_TOP).forEach(r => box.appendChild(arRow(r, { rank:r.rank, mode:"view" })));
    box.insertAdjacentHTML("beforeend", `<p class="muted" style="text-align:center;margin:10px 0 4px">天梯共 ${fmt(all.length)} 位召喚師</p>`);
  };
  arLoad().then(draw);
}
function arMeCard(rank, me, label, extra){
  const local = !(arUseCloud() && ARX.me), n = local ? arLocal().n : (ARX.me.today || 0);
  $("ar-me").innerHTML = `<div class="ar-rk"><small>${label}</small><b>第 ${fmt(rank)} 名</b></div><div class="grow"><b>${esc(S.name)}</b>${arTitleHtml(me.rank)}
    <small class="muted">積分 <b style="color:var(--ink)">${fmt(me.points)}</b> · 戰力 <b style="color:var(--ink)">${fmt(me.power)}</b> · 今天計分 ${n} / ${AR_DAY}${local ? " · 本機" : ""}</small>${extra || ""}</div>`;
}
async function arDrawPower(all, me, alive){
  const box = $("ar-body"); box.innerHTML = `<p class="muted" style="text-align:center;padding:24px 0">計算戰力中…</p>`;
  for(let i = 0; i < ARX.npcs.length; i += 150){ ARX.npcs.slice(i, i + 150).forEach(n => arTeam(n)); await new Promise(r => setTimeout(r, 0)); if(!alive() || ARX.tab !== "power") return; }
  const list = [...all].sort((a, b) => arPow(b) - arPow(a) || b.points - a.points || (a.me ? 1 : 0) - (b.me ? 1 : 0));
  const myIdx = list.findIndex(r => r.me) + 1;
  arMeCard(myIdx, me, "戰力排名", `<small class="muted">天梯排名第 ${fmt(me.rank)} 名</small>`);
  box.innerHTML = `<div class="ar-h hall"><div><b>最強戰力 · 前 ${AR_TOP} 名</b><small>依防守隊總戰力排名，只能觀摩</small></div></div>`;
  list.slice(0, AR_TOP).forEach((r, i) => box.appendChild(arRow(r, { rank:i + 1, mode:"view", titleRank:r.rank, powFirst:true })));
}
function arRow(r, o){
  const d = document.createElement("div"), tr = o.titleRank || o.rank;
  d.className = "panel frow bd-r ar-r" + (r.me ? " me" : "") + (o.rank <= 3 ? " top" + o.rank : "") + (tr <= AR_TOP ? " hall" : ""); d.style.alignItems = "flex-start";
  const pr = presence({ seen_ago:arSeen(r) }), cards = arCards(r), pw = arPow(r);
  const stat = o.powFirst ? `戰力 <b style="color:var(--ink)">${fmt(pw)}</b> · ${fmt(r.points)} 分` : `<b style="color:var(--ink)">${fmt(r.points)}</b> 分 · 戰力 <b style="color:var(--ink)">${fmt(pw)}</b>`;
  d.innerHTML = `<div class="bd-n">${bdMedal(o.rank)}</div><div class="av"><i class="pdot ${pr.on ? "on" : ""}"></i></div>
    <div class="grow"><b>${esc(r.name)}${r.me ? '<em class="me-tag">你</em>' : ""}</b>${arTitleHtml(tr)}
      <small>${stat} · Lv ${fmt(arLv(r))}${pr.text ? ` · <span class="${pr.on ? "pon" : ""}">${pr.text}</span>` : ""}</small>
      ${o.gain ? `<div class="ar-gain">${o.gain}</div>` : ""}<div class="show"></div>
      ${r.me ? "" : `<div class="acts" style="margin-top:6px"><button class="${o.mode === "fight" ? "pbtn gold" : "obtn"}" type="button" style="padding:6px">${o.mode === "fight" ? "挑戰" : "觀摩陣容"}</button></div>`}</div>`;
  d.querySelector(".av").appendChild(entryCanvas(friendAva({ avatar:arAva(r) })));
  const show = d.querySelector(".show"); cards.forEach(c => show.appendChild(cardEl(c, { tiny:1, ro:1, owner:`${r.name} 的防守隊` })));
  if(!cards.length) show.style.display = "none";
  const btn = d.querySelector(".acts button");
  if(btn) btn.addEventListener("click", () => o.mode === "fight" ? arChallenge(r) : arWatch(r, tr));
  return d;
}
function arWatch(r, rank){
  const cards = arCards(r);
  openSheet(sheetHd("觀摩陣容") + `<div style="text-align:center;margin:4px 0 10px"><b style="font-size:18px">${esc(r.name)}</b><div>${arTitleHtml(rank)}</div>
    <p class="muted">天梯第 ${fmt(rank)} 名 · ${fmt(r.points)} 分 · 戰力 ${fmt(arPow(r))} · Lv ${fmt(arLv(r))}</p></div><div id="ar-w"></div>
    <p class="muted" style="margin-top:10px">榮耀殿堂的召喚師只能觀摩，不能直接挑戰。想和他們交手，就靠積分爬上來吧！點卡片可以看完整資料。</p>`);
  $("ar-w").appendChild(btCardRow(cards, { owner:`${r.name} 的防守隊` }));
}
function arChallenge(r){
  if(!btEnsureTeam().length){ toast("你還沒有卡片，先去開包並設定防守隊"); return; }
  if(r.rank <= AR_TOP){ toast("榮耀殿堂的召喚師只能觀摩"); return; }
  if(arRecent().has(String(r.id))){ toast("最近 5 場打過這位對手，換一位吧"); return; }
  btView("pre", { kind:"arena", name:r.name, cards:arCards(r), scale:1, label:"天梯", from:"board", arena:{ id:String(r.id), power:arPow(r), rank:r.rank, points:r.points, npc:!!r.npc } });
}
function arRules(){
  openSheet(sheetHd("天梯規則") + `<div class="ar-rules">
    <p><b>起點</b>：新召喚師 0 分，排在第 1000 名左右。積分最低是 0。</p>
    <p><b>勝利加分</b>（看我方剩餘血量）：滿血 +50、75% 以上 +30、50%~75% +20、50% 以下 +15。</p>
    <p><b>落敗扣分</b>：依表現扣 10~30 分，把對手打得越殘，扣得越少。</p>
    <p><b>對手強弱</b>：對手戰力比你高 20% 以上，勝利 ×1.3、落敗扣得少；只有你的 60%~80%，勝利只給一半、落敗多扣；不到 60% 的對手不會出現，也不給分。</p>
    <p><b>防刷分</b>：最近 5 場打過的對手不會再出現；兩場至少隔 8 秒；每天最多計 ${AR_DAY} 場（之後照樣可以打，只是不計分）。</p>
    <p><b>榮耀殿堂</b>：前 ${AR_TOP} 名只能觀摩，不能直接挑戰，並有專屬稱號：</p>
    <div class="ar-tlist">${AR_TITLES.map(t => `<div><span class="ar-tt ${t[3]}">${t[2]}</span><small>${t[0] === t[1] ? `第 ${t[0]} 名` : `第 ${t[0]}~${t[1]} 名`}</small></div>`).join("")}</div>
    <p class="muted">人機召喚師每 6~72 小時會各自重新組隊，積分也會小幅浮動。登入雲端帳號時，積分由伺服器結算。</p></div>`);
}

/* ---------- 戰前畫面：顯示這場的計分 ---------- */
function arPreInfo(o){
  const box = btBody(), p = box && box.querySelector(".panel"); if(!p) return;
  const myPow = arMyPow(), oppPow = o.arena.power;
  p.insertAdjacentHTML("beforeend", `<p class="muted ar-pre">天梯第 ${fmt(o.arena.rank)} 名 · ${fmt(o.arena.points)} 分<br>${arGainText(myPow, oppPow)}</p>`);
}

/* ---------- 結算 ---------- */
function arLeft(){
  const u = BT.units || [], part = side => { const a = u.filter(x => x.side === side), mx = a.reduce((s, x) => s + (x.max || 0), 0); return mx ? a.reduce((s, x) => s + Math.max(0, x.hp || 0), 0) / mx : 0; };
  return { A:part("A"), B:part("B") };
}
const AR_ERR = { too_fast:"兩場之間至少要隔 8 秒，這場不計分", daily_cap:`今天已經計分 ${AR_DAY} 場，這場不計分（明天再來）`, repeat:"最近 5 場打過這位對手，這場不計分",
  bad_opp:"對手資料有誤，這場不計分", not_logged_in:"登入已過期，這場不計分", no_profile:"找不到你的玩家資料，這場不計分", unknown:"結算失敗，這場不計分" };
async function arSettle(win, left, o, myPow){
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
async function arPatchResult(job, left){
  const box = $("bt-res"), line = box && box.querySelector(".bt-result p"); if(!box) return;
  if(line) line.classList.add("ar-line");
  const again = $("rs-again"); if(again){ const nb = again.cloneNode(true); nb.textContent = "下一位對手"; nb.addEventListener("click", () => btView("board")); again.replaceWith(nb); }
  const r = await job, el = box.querySelector(".ar-line"); if(!el) return;
  if(r.ok){
    const sign = r.delta > 0 ? "+" : "";
    el.innerHTML = `天梯積分 <b class="${r.delta >= 0 ? "up" : "dn"}">${sign}${r.delta}</b> → 目前 <b>${fmt(r.points)}</b> 分${r.why === "weak" ? "（對手太弱，不加分）" : ""}${r.local ? "（本機）" : ""}`;
    if(r.delta >= 40) SFX.coin();
  } else el.textContent = r.error === "net" ? "天梯積分：連線失敗，這場沒有計分（" + (r.msg || "") + "）" : "天梯積分：" + (AR_ERR[r.error] || AR_ERR.unknown);
}

/* ---------- 接上原本的對戰系統（包裝，不改原檔） ---------- */
const AR_PENDING = "天梯積分結算中…";
(function(){
  const _view = btView, _reward = btReward;
  btBoard = arBoard;                                     // 「勝場榜」畫面換成天梯
  btView = function(view, arg){
    _view(view, arg);
    if(view === "board") $("bt-title").textContent = "召喚師天梯";
    if(view === "hub"){ const m3 = $("bt-m3"); if(m3) m3.innerHTML = `<b>召喚師天梯</b><small>積分天梯 · 前 ${AR_TOP} 名殿堂 · 匹配排名附近的對手</small>`; arSyncPower(); }
    if(view === "pre" && arg && arg.kind === "arena"){ ARX.cur = arg; arPreInfo(arg); }
  };
  btReward = function(kind, win, floor){
    if(kind !== "arena") return _reward(kind, win, floor);
    const txt = _reward("friend", win, floor), o = ARX.cur;               // 每日對戰獎勵和好友挑戰共用
    if(!o || !o.arena) return txt;
    const left = arLeft(), job = arSettle(win, left, o, teamPower(teamCards()));
    txt.unshift(AR_PENDING);
    setTimeout(() => arPatchResult(job, left), 0);                        // 等結果畫面畫好，再填入積分、把「再打一次」換成「下一位對手」
    return txt;
  };
  if(Cloud.diagnose){ const _dg = Cloud.diagnose; Cloud.diagnose = async function(){ const out = await _dg.apply(this, arguments);
    try{ await this.rpc("mg_arena_me"); out.push(["召喚師天梯", true, "已啟用"]); }
    catch(e){ const ok = /JWT|401|not_logged/i.test(e.message); out.push(["召喚師天梯", ok, ok ? "需要登入才能檢查" : "請執行 supabase/arena.sql（" + e.message + "）"]); }
    return out; }; }
  if(Cloud.upload){ const _up = Cloud.upload; Cloud.upload = async function(){ const r = await _up.apply(this, arguments); arSyncPower(); return r; }; }   // 換防守隊後，同步戰力到伺服器
})();

/* ---------- 樣式 ---------- */
(function(){
  const css = `
  .ar-head{display:flex;gap:8px;align-items:center;margin-bottom:10px}
  .ar-head .seg{flex:1}.ar-head .seg button{flex:1}
  .ar-me{display:flex;gap:12px;align-items:center;padding:12px 14px;margin-bottom:8px;border-color:#f1c45b}
  .ar-me .grow{flex:1;min-width:0}.ar-me .grow>b{font-size:16px;font-weight:900;margin-right:6px}.ar-me small{display:block;margin-top:3px}
  .ar-rk{min-width:86px}.ar-rk small{display:block;font-size:11px;color:var(--sub);font-weight:800}.ar-rk b{font-size:20px;font-weight:900;color:var(--gold);white-space:nowrap}
  .ar-note{margin:6px 2px;line-height:1.6}
  .ar-h{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:14px 2px 8px}
  .ar-h b{display:block;font-size:17px;font-weight:900}.ar-h small{color:var(--sub);font-size:12px;font-weight:700}
  .ar-h.hall b{background:linear-gradient(90deg,#c98a1a,#ff6b9d,#7a5cff);-webkit-background-clip:text;background-clip:text;color:transparent}
  .ar-r .grow>b{margin-right:4px}
  .ar-r.hall{border-color:#e7c46a;background:linear-gradient(180deg,rgba(255,224,138,.16),var(--p2))}
  .ar-gain{font-size:12px;font-weight:700;color:var(--sub);margin-top:4px;line-height:1.5}
  .ar-gain b.up,.ar-line b.up{color:#2f9a5e}.ar-gain b.dn,.ar-line b.dn{color:#d0453a}
  .ar-pre{margin-top:8px;line-height:1.7}
  .ar-tt{display:inline-block;vertical-align:2px;margin:2px 0 1px;font-size:11px;font-weight:900;letter-spacing:1px;padding:1px 10px;border-radius:999px;color:#fff;white-space:nowrap;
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
