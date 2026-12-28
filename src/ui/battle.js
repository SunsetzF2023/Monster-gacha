/* =========================================================
   放置對決（異步對戰）
   ・配將：選 3 張卡組成「防守隊」。登入雲端後，好友挑戰你時打的就是這支隊伍，你不用在線
   ・好友挑戰：自動對打，播放戰鬥過程，贏了拿獎勵
   ・怪物塔：單機 50 層，首次通關有獎勵
   數值來源：每張卡自己的六項屬性 + 天賦（天賦越好，整體越強）
   ========================================================= */

/* ---------- 規則 ---------- */
const BT_MAX_ROUNDS = 30;      // 超過這個回合數就比剩餘血量
const BT_SKILL_EVERY = 3;      // 每出手 3 次，第 3 次是必殺技
const BT_TOWER_MAX = 50;
const BT_STYLE = { atk:{ n:"力", c:"#e0533c" }, spd:{ n:"敏", c:"#3fae6a" }, mag:{ n:"智", c:"#9a5ce6" } };
const BT_BEATS = { atk:"spd", spd:"mag", mag:"atk" };      // 力克敏、敏克智、智克力（傷害 ×1.2，被克 ×0.85）
const BT_DAILY_REWARD = 5;     // 每天前幾場有獎勵
/* 怪物塔：每層的敵人強度。f 是層數 */
const btScale = f => .8 + f * .006;      // 第 1 層 ×0.8，第 50 層 ×1.1
/* 敵人的稀有度會隨層數平順上升：第 1 層是 N，第 50 層是 UR（t 介於 0~6） */
/* 首次通關獎勵 */
function btFloorReward(f){
  if(f === BT_TOWER_MAX) return { gold:1, legend:1 };
  if(f % 10 === 0) return { super:1, lucky:1 };
  if(f % 5 === 0) return { lucky:1 };
  return { basic:1 };
}

/* ---------- 戰鬥單位 ---------- */
function btStyle(st){ const a = st[1], s = st[5], m = st[3]; return a >= s && a >= m ? "atk" : s >= m ? "spd" : "mag"; }
function btUnit(card, side, i, scale){
  const I = info(card), e = ce(card), names = new Set(I.traits.map(t => TRAITS[t.t][0]));
  const mult = (1 + I.talent / 255 * .35) * (scale || 1), g = names.has("創世") ? 1.1 : 1, st = I.st.map(v => v * g);
  const hp = Math.round((120 + st[0] * 2.5) * mult);
  return { id:side + i, side, i, card, e, name:entryName(e), r:e.r, style:btStyle(st), hp, max:hp,
    atk:st[1] * mult, def:st[2], mag:st[3] * mult, luck:st[4], spd:st[5], n:names,
    acts:0, alive:true, stun:0, poison:[], revived:false, hidden:names.has("隱身"), pw:I.pw };
}

/* ---------- 模擬一場戰鬥（同樣的隊伍 + 同樣的 seed，結果永遠一樣） ---------- */
function btSimulate(cardsA, cardsB, seed, opt = {}){
  const R = rng((seed >>> 0) || 1), A = cardsA.map((c, i) => btUnit(c, "A", i, opt.scaleA)), B = cardsB.map((c, i) => btUnit(c, "B", i, opt.scaleB));
  const all = [...A, ...B], ev = [], alive = s => all.filter(u => u.alive && u.side === s);
  [A, B].forEach(side => { if(side.some(u => u.n.has("群體指揮"))) side.forEach(u => { u.atk *= 1.08; u.mag *= 1.08; }); });   // 光環
  const init = all.map(u => ({ id:u.id, side:u.side, name:u.name, e:u.e, r:u.r, style:u.style, hp:u.hp, max:u.max, pw:u.pw }));

  function kill(t){
    if(t.n.has("不死") && !t.revived){ t.revived = true; t.hp = Math.round(t.max * .35); ev.push({ k:"revive", t:t.id, hp:t.hp }); }
    else { t.alive = false; ev.push({ k:"dead", t:t.id }); }
  }
  function hit(u, t, raw, skill){
    const dodgeP = t.hidden ? 1 : Math.min(.45, t.luck / 1200 + (t.n.has("瞬移") ? .15 : 0) + (t.n.has("飛行") ? .08 : 0));
    t.hidden = false;
    if(R() < dodgeP){ ev.push({ k:"hit", u:u.id, t:t.id, dodge:1, skill }); return; }
    const crit = R() < Math.min(.45, .05 + u.luck / 700 + (u.n.has("億中無一") ? .15 : 0)), adv = BT_BEATS[u.style] === t.style ? 1 : BT_BEATS[t.style] === u.style ? -1 : 0;
    let d = raw * (adv > 0 ? 1.2 : adv < 0 ? .85 : 1) * (crit ? 1.6 : 1) * (t.n.has("鋼鐵皮膚") ? .85 : 1) * (.92 + R() * .16);
    d = Math.max(1, Math.round(d)); t.hp = Math.max(0, t.hp - d);
    ev.push({ k:"hit", u:u.id, t:t.id, d, crit, skill, adv, hp:t.hp });
    if(u.n.has("吸血")){ const h = Math.round(d * .2); u.hp = Math.min(u.max, u.hp + h); ev.push({ k:"heal", t:u.id, h, hp:u.hp }); }
    if(t.hp > 0){
      if(u.n.has("冰凍吐息") && R() < .25) t.stun = 1;
      if(u.n.has("劇毒")) t.poison.push({ left:3, d:Math.max(1, Math.round(t.max * .04)) });
    } else kill(t);
  }
  function act(u){
    const foes = alive(u.side === "A" ? "B" : "A"); if(!foes.length) return;
    const skill = ++u.acts % BT_SKILL_EVERY === 0, rage = u.n.has("狂暴") && u.hp < u.max * .5 ? 1.3 : 1;
    if(skill){
      const base = (u.mag * 1.6 + u.atk * .6) * rage * (u.n.has("元素操控") ? 1.25 : 1) * (u.n.has("噴火") ? 1.2 : 1);
      const ts = u.n.has("天災") ? foes : [foes.slice().sort((a, b) => a.hp / a.max - b.hp / b.max)[0]];
      ev.push({ k:"skill", u:u.id });
      ts.forEach(t => { if(t.alive) hit(u, t, base * (100 / (100 + t.def * .35)) * (ts.length > 1 ? .6 : 1), 1); });
    } else {
      const t = foes[0]; hit(u, t, u.atk * rage * (100 / (100 + t.def * .7)), 0);
    }
  }

  let round = 0;
  while(round < BT_MAX_ROUNDS && alive("A").length && alive("B").length){
    round++; ev.push({ k:"round", n:round });
    const order = all.filter(u => u.alive).sort((x, y) => (y.n.has("時間感知") - x.n.has("時間感知")) || (y.spd + R() * 6) - (x.spd + R() * 6));
    for(const u of order){
      if(!u.alive) continue; if(!alive("A").length || !alive("B").length) break;
      if(u.stun > 0){ u.stun--; ev.push({ k:"skip", u:u.id }); continue; }
      act(u);
    }
    all.forEach(u => {   // 回合結束：中毒、再生
      if(!u.alive) return;
      u.poison = u.poison.filter(p => p.left-- > 0);
      u.poison.forEach(p => { if(u.alive){ u.hp = Math.max(0, u.hp - p.d); ev.push({ k:"dot", t:u.id, d:p.d, hp:u.hp }); if(u.hp <= 0) kill(u); } });
      if(u.alive && u.n.has("再生") && u.hp < u.max){ const h = Math.round(u.max * .06); u.hp = Math.min(u.max, u.hp + h); ev.push({ k:"heal", t:u.id, h, hp:u.hp }); }
    });
  }
  const a = alive("A"), b = alive("B"), left = s => all.filter(u => u.side === s).reduce((x, u) => x + (u.alive ? u.hp : 0), 0) / all.filter(u => u.side === s).reduce((x, u) => x + u.max, 0);
  const win = a.length && !b.length ? "A" : b.length && !a.length ? "B" : left("A") > left("B") ? "A" : "B";   // 平手算守方贏
  return { win, ev, init, rounds:round, left:{ A:left("A"), B:left("B") } };
}

/* ---------- 隊伍 ---------- */
function teamCards(){ return (S.team || []).map(u => S.cards.find(c => c.u === u)).filter(Boolean); }
function teamPower(cards){ return cards.reduce((a, c) => a + info(c).pw, 0); }
function bestTeam(){ return [...S.cards].sort((a, b) => info(b).pw - info(a).pw).slice(0, 3); }
function btEnsureTeam(){ let t = teamCards(); if(!t.length && S.cards.length){ S.team = bestTeam().map(c => c.u); save(); t = teamCards(); } return t; }

/* 怪物塔每層的敵人（固定） */
function btTowerTeam(f){
  const r = rng(hnum("tower:" + f)), t = (f - 1) / (BT_TOWER_MAX - 1) * 6, lo = Math.floor(t), used = new Set(), cards = [];
  for(let i = 0; i < 3; i++){
    let tier = f === BT_TOWER_MAX ? 6 : Math.min(6, lo + (r() < t - lo ? 1 : 0));
    if(f % 10 === 0 && i === 0) tier = Math.min(6, tier + 1);                      // 守關頭目比同層的小兵高一級
    let pool = M.filter(m => m.r === ORDER[tier] && (f % 10 !== 0 || i !== 0 || m.k === "boss"));
    for(let d = 1; !pool.length && d < 8; d++) pool = M.filter(m => rIdx(m.r) === tier - d || rIdx(m.r) === tier + d);
    let m, n = 0; do{ m = pool[Math.floor(r() * pool.length)]; }while(used.has(m.id) && pool.length > 1 && ++n < 8);
    used.add(m.id); cards.push(cardFrom(m.id, "base", hnum("tower:" + f + ":" + i)));
  }
  return { cards, scale:btScale(f), name:f % 10 === 0 ? `第 ${f} 層 · 守關頭目` : `第 ${f} 層` };
}

/* ---------- 戰績與獎勵 ---------- */
function btDay(){ if(!S.btDay || S.btDay.date !== today()) S.btDay = { date:today(), duels:0, wins:0 }; return S.btDay; }
function btRecord(win, who){
  const B = S.battle = S.battle || { w:0, l:0, streak:0, best:0, hist:[] };
  if(win){ B.w++; B.streak++; B.best = Math.max(B.best, B.streak); } else { B.l++; B.streak = 0; }
  B.hist = [{ t:Date.now(), who, win:win ? 1 : 0 }, ...(B.hist || [])].slice(0, 20);
  dAdd("duel", 1); if(win) dAdd("duelwin", 1);
}
function btReward(kind, win, floor){
  const rw = {}, txt = [];
  if(kind === "tower"){
    if(win && floor === (S.tower || 0) + 1){ S.tower = floor; const p = btFloorReward(floor); addPacksTo(p); txt.push("首次通關：" + rwText(p)); }
    else if(win) txt.push("這層已經通關過了");
  } else {
    const d = btDay(); d.duels++;
    if(d.duels <= 10){ const dust = win ? 15 : 5; S.dust += dust; txt.push(`+${dust} 碎片`); }
    if(win){ d.wins++; if(d.wins <= BT_DAILY_REWARD){ addPacksTo({ basic:1 }); txt.push("基礎包 ×1"); } }
    if(d.duels > 10) txt.push("今天的對戰獎勵已經領完了");
  }
  save(); return txt;
}

/* =========================================================
   畫面
   ========================================================= */
let BT = { view:"hub", speed:1, skip:false, run:0 };
function btBody(){ return $("bt-body"); }
function btOpen(view = "hub", arg){ $("btl").classList.add("on"); btView(view, arg); }
function btClose(){ BT.run++; $("btl").classList.remove("on"); refresh(); }
function btView(view, arg){
  BT.view = view; BT.run++; const b = btBody(); b.innerHTML = ""; b.scrollTop = 0; $("bt-rec").style.display = view === "hub" ? "" : "none";
  ({ hub:btHub, team:btTeamView, friends:btFriends, tower:btTower, pre:btPre, rec:btRecView })[view](b, arg);
  $("bt-title").textContent = { hub:"放置對決", team:"配將", friends:"好友挑戰", tower:"怪物塔", pre:"戰前", rec:"戰績" }[view] || "放置對決";
}
const btCardRow = (cards, o = {}) => { const d = document.createElement("div"); d.className = "grid g3"; cards.forEach(c => d.appendChild(cardEl(c, { mini:1, click:false, ...o }))); return d; };

/* ---------- 主畫面 ---------- */
function btHub(b){
  const t = btEnsureTeam(), B = S.battle || {}, d = btDay(), left = Math.max(0, BT_DAILY_REWARD - d.wins);
  b.innerHTML = `<div class="panel bt-hero"><div class="bt-h1"><div><b>我的防守隊</b><small class="muted" id="bt-pw"></small></div><button class="obtn" type="button" id="bt-team">配將</button></div><div id="bt-myteam"></div></div>
    <div class="bt-modes">
      <button class="bt-mode friend" type="button" id="bt-m1"><b>好友挑戰</b><small>挑戰好友的防守隊<br>對方不用在線</small></button>
      <button class="bt-mode tower" type="button" id="bt-m2"><b>怪物塔</b><small>單機 ${BT_TOWER_MAX} 層<br>已登上第 ${S.tower || 0} 層</small></button>
    </div>
    <div class="bt-stats"><div><b>${B.w || 0}</b><small>勝</small></div><div><b>${B.l || 0}</b><small>敗</small></div><div><b>${B.streak || 0}</b><small>連勝</small></div><div><b>${S.tower || 0}</b><small>塔層</small></div></div>
    <p class="muted" style="text-align:center;margin-top:10px">今天對戰獎勵：還能再贏 <b>${left}</b> 場拿基礎包</p>
    <div class="panel bt-how"><b>怎麼打</b><p class="muted">雙方 3 張卡自動輪流出手，速度快的先動；每出手 3 次放一次必殺。<br>屬性相剋：<span style="color:#e0533c">力</span>克<span style="color:#3fae6a">敏</span>、<span style="color:#3fae6a">敏</span>克<span style="color:#9a5ce6">智</span>、<span style="color:#9a5ce6">智</span>克<span style="color:#e0533c">力</span>。卡片是哪一系，看它最高的是攻擊、速度還是魔力。<br>天賦越好，整張卡都會更強；吸血、再生、不死、劇毒、瞬移……這些天賦也會真的生效。</p></div>`;
  const box = $("bt-myteam");
  if(!t.length) box.innerHTML = `<p class="muted" style="padding:14px 0;text-align:center">你還沒有卡片，先去開幾包再來吧</p>`;
  else { box.appendChild(btCardRow(t)); $("bt-pw").textContent = ` · 戰力 ${teamPower(t)}`; }
  $("bt-team").addEventListener("click", () => btView("team"));
  $("bt-m1").addEventListener("click", () => btView("friends"));
  $("bt-m2").addEventListener("click", () => btView("tower"));
}

/* ---------- 配將 ---------- */
function btTeamView(b){
  let sel = teamCards().map(c => c.u), sort = "pow", lim = 60;
  b.innerHTML = `<p class="muted">選 1~3 張卡。這支隊伍就是你的「防守隊」，好友挑戰你時打的就是它。</p>
    <div class="panel" style="margin:10px 0"><div id="tm-slots" class="grid g3"></div><div class="goal" style="margin-top:10px">隊伍戰力<span id="tm-pw" style="color:var(--gold);font-size:16px"></span></div>
      <div class="acts"><button class="obtn" type="button" id="tm-auto">一鍵最強</button><button class="pbtn gold" type="button" id="tm-save">儲存</button></div></div>
    <div class="seg" id="tm-seg" style="margin-bottom:10px"><button type="button" data-v="pow" class="on">戰力</button><button type="button" data-v="rar">稀有度</button><button type="button" data-v="new">最新</button></div>
    <div class="grid g3" id="tm-list"></div><button class="obtn more" type="button" id="tm-more">載入更多</button>`;
  const draw = () => {
    const cards = sel.map(u => S.cards.find(c => c.u === u)).filter(Boolean);
    $("tm-slots").innerHTML = ""; cards.forEach(c => $("tm-slots").appendChild(cardEl(c, { mini:1, onClick:() => { sel = sel.filter(x => x !== c.u); draw(); } })));
    for(let i = cards.length; i < 3; i++) $("tm-slots").insertAdjacentHTML("beforeend", `<div class="bt-empty">空位</div>`);
    $("tm-pw").textContent = teamPower(cards);
    const list = [...S.cards].sort(sort === "rar" ? (a, c) => rIdx(ce(c).r) - rIdx(ce(a).r) || info(c).pw - info(a).pw : sort === "new" ? (a, c) => c.u - a.u : (a, c) => info(c).pw - info(a).pw);
    $("tm-list").innerHTML = ""; list.slice(0, lim).forEach(c => { const el = cardEl(c, { mini:1, onClick:() => { if(sel.includes(c.u)) sel = sel.filter(x => x !== c.u); else if(sel.length < 3) sel.push(c.u); else toast("最多 3 張，先點上面的卡取消一張"); draw(); } }); if(sel.includes(c.u)) el.classList.add("picked"); $("tm-list").appendChild(el); });
    $("tm-more").style.display = list.length > lim ? "block" : "none";
    if(!S.cards.length) $("tm-list").innerHTML = `<div class="empty">還沒有卡片</div>`;
  };
  $("tm-auto").addEventListener("click", () => { sel = bestTeam().map(c => c.u); draw(); });
  $("tm-save").addEventListener("click", () => { if(!sel.length){ toast("至少要選 1 張卡"); return; } S.team = sel.slice(0, 3); save(); SFX.coin(); toast("防守隊已儲存"); btView("hub"); });
  $("tm-more").addEventListener("click", () => { lim += 60; draw(); });
  $("tm-seg").querySelectorAll("button").forEach(x => x.addEventListener("click", () => { sort = x.dataset.v; $("tm-seg").querySelectorAll("button").forEach(y => y.classList.toggle("on", y === x)); draw(); }));
  draw();
}

/* ---------- 好友挑戰 ---------- */
async function btFriends(b){
  b.innerHTML = `<p class="muted">挑戰好友設定好的防守隊。對方不用在線，結果也不會影響對方。<br>登入雲端帳號的好友，才看得到他最新的防守隊。</p><div id="bf-list"><p class="muted" style="padding:14px 0">載入中…</p></div>`;
  const list = await allFriends(), box = $("bf-list"); if(!box || BT.view !== "friends") return;
  box.innerHTML = "";
  if(!list.length){ box.innerHTML = `<div class="empty" style="padding:30px 0">還沒有好友，先去加幾個吧</div><div class="acts"><button class="pbtn dark" type="button" id="bf-add">好友列表</button></div>`; $("bf-add").addEventListener("click", showFriends); return; }
  list.forEach(f => {
    const cards = ((f.id ? f.showcase : f.w) || []).map(unsnap).filter(Boolean).slice(0, 3), pw = teamPower(cards);
    const d = document.createElement("div"); d.className = "panel frow"; d.style.alignItems = "flex-start";
    d.innerHTML = `<div class="av"></div><div class="grow"><b>${f.id ? "☁ " : ""}${esc(f.name || defaultName(f.uid))}</b><small>UID ${esc(f.uid)}${f.lv ? " · Lv " + f.lv : ""}${cards.length ? " · 戰力 " + pw : ""}</small><div class="show"></div>
      <div class="acts" style="margin-top:8px"><button class="pbtn gold" type="button" ${cards.length ? "" : "disabled"}>${cards.length ? "挑戰" : "沒有防守隊"}</button></div></div>`;
    d.querySelector(".av").appendChild(entryCanvas(friendAva(f)));
    const show = d.querySelector(".show"); cards.forEach(c => show.appendChild(cardEl(c, { tiny:1, click:false })));
    if(!cards.length) show.style.display = "none";
    d.querySelector("button").addEventListener("click", () => btView("pre", { kind:"friend", name:f.name || defaultName(f.uid), cards, scale:1, label:"好友" }));
    box.appendChild(d);
  });
}

/* ---------- 怪物塔 ---------- */
function btTower(b){
  const cur = Math.min(BT_TOWER_MAX, (S.tower || 0) + 1), done = (S.tower || 0) >= BT_TOWER_MAX, tm = btTowerTeam(cur), mine = btEnsureTeam();
  b.innerHTML = `<div class="panel bt-hero"><div class="bt-h1"><div><b>${done ? "已登頂" : tm.name}</b><small class="muted"> · 已通關 ${S.tower || 0} / ${BT_TOWER_MAX}</small></div></div><div id="bt-foe"></div>
    <div class="goal" style="margin-top:10px">敵方戰力<span style="color:var(--gold);font-size:16px">約 ${Math.round(teamPower(tm.cards) * tm.scale)}</span></div>
    <div class="goal">我的戰力<span style="font-size:16px;color:var(--ink)">${mine.length ? teamPower(mine) : "—"}</span></div>
    <p class="muted">首次通關獎勵：${rwText(btFloorReward(cur))}</p>
    <div class="acts"><button class="obtn" type="button" id="bt-t-team">換隊伍</button><button class="pbtn gold" type="button" id="bt-t-go">${done ? "再打一次" : "挑戰第 " + cur + " 層"}</button></div></div>
    <div class="hd" style="margin-top:14px"><h2 style="font-size:18px">之後的獎勵</h2></div><div id="bt-nx" class="plist"></div>`;
  $("bt-foe").appendChild(btCardRow(tm.cards));
  for(let f = cur; f < Math.min(BT_TOWER_MAX, cur + 12); f++) if(f % 5 === 0 || f === cur) $("bt-nx").insertAdjacentHTML("beforeend", `<div class="row"><div class="bt-fl-n">${f}</div><div><b>第 ${f} 層${f % 10 === 0 ? " · 守關頭目" : ""}</b><p>${rwText(btFloorReward(f))}</p></div></div>`);
  $("bt-t-team").addEventListener("click", () => btView("team"));
  $("bt-t-go").addEventListener("click", () => { if(!mine.length){ toast("你還沒有卡片"); return; } btView("pre", { kind:"tower", floor:done ? BT_TOWER_MAX : cur, name:tm.name, cards:tm.cards, scale:tm.scale, label:"怪物塔" }); });
}

/* ---------- 戰績 ---------- */
function btRecView(b){
  const B = S.battle || {}, h = B.hist || [];
  b.innerHTML = `<div class="bt-stats"><div><b>${B.w || 0}</b><small>勝</small></div><div><b>${B.l || 0}</b><small>敗</small></div><div><b>${B.best || 0}</b><small>最高連勝</small></div><div><b>${S.tower || 0}</b><small>塔層</small></div></div>
    <div class="hd" style="margin-top:16px"><h2 style="font-size:18px">最近 20 場</h2></div><div id="bt-hist"></div>`;
  if(!h.length) $("bt-hist").innerHTML = `<div class="empty" style="padding:20px 0">還沒有對戰紀錄</div>`;
  h.forEach(x => { const d = new Date(x.t); $("bt-hist").insertAdjacentHTML("beforeend", `<div class="setrow"><div><b>${x.win ? "勝" : "敗"} · ${esc(x.who)}</b><small>${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}</small></div><span class="rbadge ${x.win ? "SSR" : "N"}">${x.win ? "WIN" : "LOSE"}</span></div>`); });
}

/* ---------- 戰前 ---------- */
function btPre(b, o){
  BT.from = o.kind === "tower" ? "tower" : "friends";
  const mine = btEnsureTeam(); if(!mine.length){ toast("你還沒有卡片"); btView("hub"); return; }
  b.innerHTML = `<div class="panel"><div class="goal">${esc(o.name)}<span>戰力 ${Math.round(teamPower(o.cards) * (o.scale || 1))}</span></div><div id="pr-foe"></div></div>
    <div class="bt-vs">VS</div>
    <div class="panel"><div class="goal">我的隊伍<span>戰力 ${teamPower(mine)}</span></div><div id="pr-me"></div><div class="acts"><button class="obtn" type="button" id="pr-team">換隊伍</button></div></div>
    <div class="acts"><button class="obtn" type="button" id="pr-back">返回</button><button class="pbtn gold" type="button" id="pr-go">開戰！</button></div>`;
  $("pr-foe").appendChild(btCardRow(o.cards)); $("pr-me").appendChild(btCardRow(mine));
  $("pr-team").addEventListener("click", () => btView("team")); $("pr-back").addEventListener("click", () => btView(o.kind === "tower" ? "tower" : "friends"));
  $("pr-go").addEventListener("click", () => btFight(o));
}

/* ---------- 戰鬥回放 ---------- */
function btUnitEl(u, side){
  const d = document.createElement("div"); d.className = "bt-u " + side; d.dataset.id = u.id;
  d.innerHTML = `<div class="bt-fl"></div><div class="bt-spr"></div><div class="bt-nm">${esc(u.name)}</div><div class="bt-hpb"><i></i></div><div class="bt-tags"><span class="rbadge ${u.r}">${u.r}</span><span class="sty" style="background:${BT_STYLE[u.style].c}">${BT_STYLE[u.style].n}</span></div>`;
  const cv = entryCanvas(u.e); d.querySelector(".bt-spr").appendChild(cv); return d;
}
const btEl = id => document.querySelector(`.bt-u[data-id="${id}"]`);
function btFloat(id, text, cls){ const u = btEl(id); if(!u) return; const f = document.createElement("i"); f.className = "bt-num " + (cls || ""); f.textContent = text; u.querySelector(".bt-fl").appendChild(f); setTimeout(() => f.remove(), 1000); }
function btSetHp(id, hp){ const u = btEl(id); if(!u) return; const max = +u.dataset.max, p = Math.max(0, hp / max * 100); const i = u.querySelector(".bt-hpb i"); i.style.width = p + "%"; i.style.background = p > 50 ? "linear-gradient(90deg,#4cd37b,#9be07b)" : p > 25 ? "linear-gradient(90deg,#f0b43a,#ffe08a)" : "linear-gradient(90deg,#e0533c,#ff8a6a)"; }
const btWait = ms => new Promise(r => setTimeout(r, BT.skip ? 0 : ms / BT.speed));

async function btFight(o){
  const mine = teamCards(), seed = (Math.random() * 4294967296) >>> 0;
  const res = btSimulate(mine, o.cards, seed, { scaleB:o.scale });
  const run = ++BT.run; BT.skip = false; BT.speed = BT.speed || 1; BT.view = "fight"; BT.from = o.kind === "tower" ? "tower" : "friends";
  const b = btBody(); $("bt-title").textContent = o.name; $("bt-rec").style.display = "none";
  b.innerHTML = `<div class="bt-arena" id="bt-arena"><canvas class="bt-bg" id="bt-bg" width="64" height="40"></canvas><div class="bt-row" id="bt-foes"></div><div class="bt-mid"><b id="bt-round">準備</b><span id="bt-line"></span></div><div class="bt-row" id="bt-mine"></div></div>
    <div class="acts bt-ctl"><button class="obtn" type="button" id="bt-spd">速度 ×${BT.speed}</button><button class="obtn" type="button" id="bt-skip">跳過</button></div><div id="bt-res"></div>`;
  const mon = o.cards[0] ? MI[o.cards[0].m] : null; drawBg($("bt-bg").getContext("2d"), mon ? sceneOf(mon) : "field", rng(seed));
  res.init.forEach(u => { const el = btUnitEl(u, u.side === "A" ? "me" : "foe"); el.dataset.max = u.max; $(u.side === "A" ? "bt-mine" : "bt-foes").appendChild(el); btSetHp(u.id, u.hp); });
  $("bt-spd").addEventListener("click", () => { BT.speed = BT.speed === 1 ? 2 : 1; $("bt-spd").textContent = "速度 ×" + BT.speed; });
  $("bt-skip").addEventListener("click", () => { BT.skip = true; });
  const alive = () => run === BT.run && $("btl").classList.contains("on");
  await btWait(600);
  for(const e of res.ev){
    if(!alive()) return;
    if(e.k === "round"){ $("bt-round").textContent = `第 ${e.n} 回合`; $("bt-line").textContent = ""; await btWait(280); }
    else if(e.k === "skill"){ const el = btEl(e.u); if(el){ el.classList.add("glow"); setTimeout(() => el.classList.remove("glow"), 600 / BT.speed); } $("bt-line").textContent = `${res.init.find(x => x.id === e.u).name} 發動必殺！`; SFX.charge(2); await btWait(420); }
    else if(e.k === "hit"){
      const a = btEl(e.u), t = btEl(e.t), dir = res.init.find(x => x.id === e.u).side === "A" ? -1 : 1;
      if(a && !BT.skip) a.animate([{ transform:"translateY(0)" }, { transform:`translateY(${dir * 34}px)` }, { transform:"translateY(0)" }], { duration:300 / BT.speed, easing:"ease-out" });
      await btWait(150);
      if(e.dodge){ btFloat(e.t, "閃避", "dodge"); SFX.tap(); }
      else {
        if(t && !BT.skip) t.animate([{ transform:"translateX(0)" }, { transform:"translateX(-7px)" }, { transform:"translateX(7px)" }, { transform:"translateX(0)" }], { duration:240 / BT.speed });
        btFloat(e.t, (e.crit ? "暴擊 " : "") + "-" + e.d, (e.crit ? "crit " : "") + (e.skill ? "skill " : "") + (e.adv > 0 ? "adv" : e.adv < 0 ? "weak" : "")); btSetHp(e.t, e.hp); e.crit ? SFX.crit() : SFX.hit();
      }
      await btWait(300);
    }
    else if(e.k === "heal"){ btFloat(e.t, "+" + e.h, "heal"); btSetHp(e.t, e.hp); await btWait(260); }
    else if(e.k === "dot"){ btFloat(e.t, "-" + e.d, "dot"); btSetHp(e.t, e.hp); await btWait(200); }
    else if(e.k === "skip"){ btFloat(e.u, "凍結", "dodge"); await btWait(260); }
    else if(e.k === "revive"){ btFloat(e.t, "不死！", "heal"); btSetHp(e.t, e.hp); btEl(e.t)?.classList.remove("dead"); await btWait(500); }
    else if(e.k === "dead"){ btEl(e.t)?.classList.add("dead"); await btWait(420); }
  }
  if(!alive()) return;
  const win = res.win === "A"; btRecord(win, o.name); const rw = btReward(o.kind, win, o.floor); refresh();
  win ? SFX.win() : SFX.lose(); if(win) vib([60, 40, 120]);
  $("bt-res").innerHTML = `<div class="bt-result ${win ? "win" : "lose"}"><b>${win ? "勝利！" : "敗北"}</b><small>${res.rounds} 回合 · 我方剩餘血量 ${Math.round(res.left.A * 100)}%</small>${rw.map(t => `<p>${esc(t)}</p>`).join("")}
    <div class="acts"><button class="obtn" type="button" id="rs-back">返回</button><button class="pbtn gold" type="button" id="rs-again">${win && o.kind === "tower" && o.floor < BT_TOWER_MAX ? "下一層" : "再打一次"}</button></div></div>`;
  $("bt-res").scrollIntoView({ behavior:"smooth", block:"end" });
  $("rs-back").addEventListener("click", () => btView(o.kind === "tower" ? "tower" : "friends"));
  $("rs-again").addEventListener("click", () => {
    if(o.kind === "tower"){ const n = win && o.floor === S.tower && o.floor < BT_TOWER_MAX ? o.floor + 1 : o.floor, tm = btTowerTeam(n); btView("pre", { kind:"tower", floor:n, name:tm.name, cards:tm.cards, scale:tm.scale, label:"怪物塔" }); }
    else btView("pre", o);
  });
}

/* ---------- 啟動 ---------- */
$("sd-battle").addEventListener("click", () => btOpen("hub"));
$("bt-back").addEventListener("click", () => { if(BT.view === "hub") btClose(); else if(BT.view === "pre" || BT.view === "fight") btView(BT.from || "hub"); else btView("hub"); });
$("bt-rec").addEventListener("click", () => btView("rec"));
