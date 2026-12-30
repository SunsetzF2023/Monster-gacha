/* =========================================================
   人機數值平衡（v36）：讓人機在各活動的成績，和真人玩家「真的打得到」的範圍一致
   ・混沌入侵：真人每次討伐約 500~12,000 傷害、每天 5 次。人機用同樣的規則算：
       每次傷害依天梯名次（第 1 名約 6,000、第 300 名約 2,000、第 900 名約 600），
       出手次數 = 本週經過天數 × 5 × 活躍度（35%~95%）
       → 週末時，最強的人機約 20 萬；週中約 10 萬，認真打的真人追得上
   ・戰團：人機戰團的戰團戰積分、混沌傷害，也照「成員人數 × 活躍度 × 每天 5 次」算
   ・限時試煉：人機戰勝數，第 1 名期末約 20 位
   ・開包爭鋒：人機一週開包數，第 1 名約 6,000 包
   ・載入在 events.js 之後，覆蓋原本的人機數值函式；真人玩家的資料不受影響
   ========================================================= */
const BAL_DAY = 864e5;
const balProg = (k, days) => Math.min(1, Math.max(.02, (Date.now() - k * BAL_DAY * days) / (BAL_DAY * days)));
/* 某位人機本週的活躍度與每次討伐傷害 */
function balNpc(i, wk){
  const h = hnum("bal:" + wk + ":" + i), act = Math.min(.95, .35 + (i < 60 ? .4 : i < 300 ? .2 : 0) + (h % 25) / 100);
  const hit = Math.round(600 + 5400 * Math.pow(1 - Math.min(i, 999) / 999, 2.2)) + (h >>> 5) % 500;
  return { act, hit };
}
function balChaosDmg(i, wk){
  const p = balProg(wk, EV_WEEK_DAYS), n = balNpc(i, wk), hits = Math.floor(EV_WEEK_DAYS * EV_CHAOS_DAY * p * n.act + .5);
  return hits * n.hit;
}

/* 人機戰團：成員 6~20 人，活躍度 8%~30%（不是每個人每天都打） */
evNpcGuilds = function(wk){
  const p = balProg(wk, EV_WEEK_DAYS), days = EV_WEEK_DAYS * p;
  return EV_NPC_GUILD.map((n, i) => {
    const h = hnum("ng:" + wk + ":" + i), members = 6 + (h % 15), act = .08 + ((h >>> 6) % 22) / 100;
    const war = Math.floor(members * act * days * EV_GWAR_DAY * (2 + .55 * 8));               // 每次平均約 6.4 分（勝 10、敗 2，勝率約 55%）
    const chaos = Math.floor(members * act * days * EV_CHAOS_DAY * (1200 + (h >>> 3) % 1200));
    return { npc:true, name:n, badge:EV_BADGES[h % EV_BADGES.length][0], lv:2 + (hnum("ngl:" + i) % 14), members, war, chaos };
  });
};

/* 限時試煉：人機戰勝數 */
evTrialNpcRows = function(k, prog){
  return npcPick("trialb:" + k, 30, .6, 8).map(n => {
    const i = n.b.i, h = hnum("tw:" + k + ":" + n.id), maxW = 3 + Math.round(Math.max(0, 200 - i) * .07) + h % 5;
    return { npc:true, id:n.id, name:n.name, wins:Math.floor(maxW * Math.pow(prog, .9)), title:typeof npcTitle === "function" ? npcTitle(i) : "" };
  });
};

/* 開包爭鋒：人機一週開包數 */
evRaceNpcs = function(wk){
  const p = balProg(wk, EV_WEEK_DAYS);
  return npcPick("race:" + wk, 40, .3, 5).map(n => { const h = hnum("rn:" + wk + ":" + n.id);
    return { npc:true, name:n.name, opens:Math.floor((150 + Math.max(0, 300 - n.b.i) * 15 + h % 1500) * p) }; });
};

/* 混沌入侵：傷害排行（人機用上面的規則算） */
evChaosBoardSheet = async function(wk){
  openSheet(sheetHd("混沌入侵 · 傷害排行") + `<div class="seg" id="ev-cs"><button type="button" class="on" data-t="p">召喚師</button><button type="button" data-t="g">戰團</button></div><div id="ev-cl" style="margin-top:10px"><p class="muted">讀取中…</p></div>`);
  let r = null; try{ r = await evRpc("mg_chaos_board", { p_week:wk }); }catch(e){}
  const players = npcPick("chaos:" + wk, 30, .5, 8).map(n => ({ name:n.name, title:typeof npcTitle === "function" ? npcTitle(n.b.i) : "", dmg:balChaosDmg(n.b.i, wk) })).filter(x => x.dmg > 0);
  ((r && r.players) || []).forEach(x => players.push({ name:x.name, dmg:+x.dmg, me:x.me }));
  const C = evChaosState(); if(!players.some(x => x.me) && C.dmg) players.push({ name:S.name, dmg:C.dmg, me:true });
  const guilds = evNpcGuilds(wk).map(g => ({ name:g.name, badge:g.badge, dmg:g.chaos }));
  ((r && r.guilds) || []).forEach(x => guilds.push({ name:x.name, badge:x.badge, dmg:+x.dmg }));
  const draw = t => { const L = t === "p" ? players : guilds; L.sort((a, b) => b.dmg - a.dmg);
    $("ev-cl").innerHTML = L.slice(0, 40).map((x, i) => `<div class="ev-row${x.me ? " me" : ""}"><span class="ev-rk">${i + 1}</span>${t === "g" ? evBadge(x.badge) : ""}<b class="ev-nm"><b>${esc(x.name)}</b>${x.title && typeof ttlHtml === "function" ? ttlHtml(x.title) : ""}</b><span class="ev-v">${evBig(x.dmg)}</span></div>`).join(""); };
  $("ev-cs").querySelectorAll("button").forEach(x => x.addEventListener("click", () => { $("ev-cs").querySelectorAll("button").forEach(y => y.classList.toggle("on", y === x)); draw(x.dataset.t); }));
  draw("p");
};

/* 世界頭目的血條：全服人機加總，用同一套規則（大約在週末前打完 75%） */
evChaosNpcTotal = function(wk){ return Math.floor(EV_CHAOS_HP * .75 * Math.pow(balProg(wk, EV_WEEK_DAYS), .9)); };
