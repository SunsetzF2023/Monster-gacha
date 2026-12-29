/* =========================================================
   大廳的人機召喚師（v34）
   ・人機名冊（天梯那 999 位）會在大廳上架卡片，每 4 小時換一批，用流星碎片就能買，買到直接放進收藏
   ・大廳上方的「大廳動態」：人機們聊天、喊收卡、恭喜別人出金、抱怨混沌之主……
   ・目前台詞是預先寫好的；以後把名冊的 ctrl 改成 "ai"，就能換成 AI 即時發言（不用改這裡的畫面）
   ・購買需要 v34 的 SQL（mg_buy_npc），伺服器負責扣流星碎片、避免同一件商品買兩次
   ========================================================= */
const HN_MS = 4 * 3600e3, HN_N = 24;
const HN_RAR = [["N", 22], ["R", 26], ["SR", 22], ["SSR", 16], ["E", 8], ["L", 4], ["UR", 1.6], ["M", .4]];
const HN_PRICE = { N:[1, 20], R:[10, 100], SR:[50, 500], SSR:[300, 3000], E:[1000, 10000], L:[5000, 50000], UR:[20000, 200000], M:[100000, 600000] };
const hnPeriod = () => Math.floor(Date.now() / HN_MS);
function hnBought(P){ S.hallNpc = S.hallNpc && typeof S.hallNpc === "object" ? S.hallNpc : {}; Object.keys(S.hallNpc).forEach(k => { if(+k < P - 2) delete S.hallNpc[k]; }); return S.hallNpc[P] = S.hallNpc[P] || []; }
function hnListings(){
  const P = hnPeriod(), r = rng(hnum("hall-npc:" + P)), sellers = npcPick("hall:" + P, 18, .5), bought = new Set(hnBought(P)), out = [];
  const tot = HN_RAR.reduce((a, x) => a + x[1], 0), byR = {}; ENTRIES.forEach(e => { (byR[e.r] = byR[e.r] || []).push(e); });
  for(let k = 0; k < HN_N; k++){
    let x = r() * tot, rar = "N"; for(const [q, w] of HN_RAR){ if((x -= w) < 0){ rar = q; break; } }
    const pool = byR[rar] || ENTRIES, e = pool[Math.floor(r() * pool.length)], seller = sellers[k % sellers.length];
    const key = `npc-${P}-${k}`, [lo, hi] = HN_PRICE[rar], price = Math.round(lo * Math.pow(hi / lo, r()));
    const card = { m:e.m.id, v:e.v.id, s:hnum(key) >>> 0 };
    if(bought.has(key)) continue;
    const c = Object.assign(cardFrom(card.m, card.v, card.s), { u:0, f:0, t:0 });
    out.push({ id:-1 - k, npc:1, key, seller_id:"npc", seller_npc:seller.id, seller_name:seller.name, card, price, tags:cardTags(c),
      created_at:new Date(P * HN_MS + k * 60000).toISOString(), expires_at:new Date((P + 1) * HN_MS).toISOString() });
  }
  return out;
}

/* ---------- 大廳動態（人機聊天） ---------- */
const HN_LINES = [
  "有人收 {rar} 嗎？價格好商量", "剛上架了「{card}」，先到先得", "今天的試煉規則好難，誰有《{game}》的卡？", "混沌之主也太硬了吧，打了五次都打不贏",
  "{b} 你的「{card}」賣不賣？", "恭喜 {b} 抽到「{card}」！", "{guild} 招人中，每天建設就好，歡迎加入", "天梯又掉分了……", "一鍵開包開到手軟",
  "求組隊討伐混沌，傷害排行衝一下", "有沒有人跟我換「{card}」", "這期開包爭鋒好卷，前幾名都開了好幾千包", "{b} 是不是又上天梯前十了？", "流星碎片不夠用啊",
  "新來的朋友可以先玩試煉，不用花卡包", "我的「{card}」終於練好了", "誰知道「{card}」是哪個遊戲的？", "{guild} 本週戰團戰衝第一！", "今天運氣好，十連出了兩張 {rar}",
  "大廳的 {rar} 怎麼都這麼貴", "收 SSR 以上，私聊", "{b} 剛剛那場打得好漂亮", "有人知道污染（X）的卡能不能收服嗎", "等混沌之主的血條打到一半再衝傷害", "賣卡賣卡，便宜出清"
];
function hnLine(slot){
  const r = rng(hnum("hall-chat:" + slot)), ppl = npcPick("chat:" + Math.floor(slot / 12), 24, .5), a = ppl[Math.floor(r() * ppl.length)], b = ppl[Math.floor(r() * ppl.length)];
  const e = ENTRIES[Math.floor(r() * ENTRIES.length)], games = typeof evGameList === "function" ? evGameList() : ["泰拉瑞亞"];
  const txt = HN_LINES[Math.floor(r() * HN_LINES.length)].replace("{rar}", ["SSR", "E", "L", "UR"][Math.floor(r() * 4)]).replace("{card}", entryName(e)).replace("{game}", games[Math.floor(r() * games.length)])
    .replace("{b}", b === a ? "大家" : "@" + b.name).replace("{guild}", (typeof npcGuild === "function" && npcGuild(a.b.i)) || "星海議會");
  return { who:a.name, title:typeof npcTitle === "function" ? npcTitle(a.b.i) : "", txt, slot };
}
function hnFeed(){
  const box = $("hn-feed"); if(!box) return;
  const now = Math.floor(Date.now() / 20000), lines = [now - 2, now - 1, now].map(hnLine);
  box.innerHTML = `<div class="hn-hd"><b>大廳動態</b><small>召喚師們正在聊天</small></div>` + lines.map(x => { const ago = Math.round((now - x.slot) * 20 / 60);
    return `<div class="hn-l"><b>${esc(x.who)}</b>${x.title && typeof ttlHtml === "function" ? ttlHtml(x.title) : ""}<span class="hn-t">${esc(x.txt)}</span><small>${ago ? ago + " 分鐘前" : "剛剛"}</small></div>`; }).join("");
}

/* ---------- 買人機的商品 ---------- */
function hnDetail(it, c){
  const e = ce(c), P = hnPeriod();
  openSheet(sheetHd(esc(entryName(e))) + `<div id="hd-card" style="max-width:220px;margin:6px auto 10px"></div>
    <div class="panel" style="padding:12px 14px"><div class="goal">價格<span style="font-size:18px;color:var(--gold)">${fmtStars(it.price)}</span></div>
      <div class="goal">賣家<span style="color:var(--ink)">${esc(it.seller_name)}</span></div>
      <div class="goal">剩餘時間<span style="color:var(--ink)">${hallLeft(it.expires_at)}</span></div>
      <div class="goal">戰力<span style="color:var(--ink)">${info(c).pw}</span></div></div>
    <p class="muted" style="margin-top:8px">買到的卡會直接放進你的收藏。</p>
    <div class="acts"><button class="obtn" type="button" id="hd-view">看完整資料</button><button class="pbtn gold" type="button" id="hd-buy">用 ${fmtStars(it.price)} 購買</button></div>`);
  $("hd-card").appendChild(cardEl(c, { click:false }));
  $("hd-view").addEventListener("click", () => { closeSheet(); showDetail(c, { ro:1, owner:`大廳商品 · ${it.seller_name}` }); });
  $("hd-buy").addEventListener("click", async () => {
    if(HALL.busy) return; if(!confirm(`用 ${fmtStars(it.price)} 購買「${entryName(e)}」？`)) return;
    HALL.busy = true; $("hd-buy").disabled = true;
    try{
      const r = await Cloud.rpc("mg_buy_npc", { p_key:it.key, p_price:it.price }) || { ok:false };
      if(r.ok){
        hnBought(P).push(it.key); S.cards.push(Object.assign(cardFrom(it.card.m, it.card.v, it.card.s), { u:++S.cid, f:0, t:Date.now(), from:String(it.seller_name).slice(0, 16) }));
        save(); SFX.coin(); toast(`購買成功！「${entryName(e)}」已放進收藏`); closeSheet(); await hallStars(); await hallLoad(); refresh();
      } else {
        if(r.error === "gone"){ hnBought(P).push(it.key); save(); }
        toast({ gone:"這件商品已經被買走了", poor:`流星碎片不夠（需要 ${fmt(r.need || it.price)}，你有 ${fmt(r.have || 0)}）`, not_logged_in:"登入已過期，請重新登入" }[r.error] || "購買失敗，請再試一次");
        if(r.error === "gone"){ closeSheet(); await hallLoad(); }
      }
    }catch(err){ toast(/mg_buy_npc|PGRST202|42883/i.test(err.message + (err.code || "")) ? "要買人機的商品，請管理員先執行 v34 的 SQL" : err.message); }
    HALL.busy = false; if($("hd-buy")) $("hd-buy").disabled = false;
  });
}

/* ---------- 接上大廳（包裝，不改 hall.js） ---------- */
(function(){
  if(typeof hallDetail !== "function" || !Cloud.browseListings) return;
  const _br = Cloud.browseListings; Cloud.browseListings = async function(){ const real = await _br.apply(this, arguments) || []; let npc = []; try{ npc = hnListings(); }catch(e){ console.error(e); } return [...real, ...npc]; };
  const _hd = hallDetail; hallDetail = function(it, c){ return it && it.npc ? hnDetail(it, c) : _hd.apply(this, arguments); };
  const _lc = listingCard; listingCard = function(it){ const w = _lc.apply(this, arguments); if(w && it.npc) w.classList.add("hn-ls"); return w; };
  const _bw = hallBrowse; hallBrowse = function(){ const r = _bw.apply(this, arguments); const b = $("hall-body"); if(b && !$("hn-feed")){ b.insertAdjacentHTML("afterbegin", '<div class="hn-feed" id="hn-feed"></div>'); hnFeed(); } return r; };
  setInterval(() => { if($("hall") && $("hall").classList.contains("on")) hnFeed(); }, 20000);
  const css = `
  .hn-feed{margin:0 0 10px;padding:10px 12px;border-radius:14px;background:linear-gradient(180deg,var(--p1),var(--p2));border:1.5px solid var(--line)}
  .hn-hd{display:flex;align-items:baseline;gap:8px;margin-bottom:6px}.hn-hd b{font-size:14px;font-weight:900}.hn-hd small{font-size:11px;color:var(--sub)}
  .hn-l{display:flex;flex-wrap:wrap;align-items:center;gap:4px 6px;padding:5px 0;border-top:1px dashed var(--line);font-size:12.5px;line-height:1.5}
  .hn-l:first-of-type{border-top:0}.hn-l > b{font-weight:900;color:#4a87e6}.hn-l .ttl{margin:0!important}.hn-l .hn-t{flex:1 1 100%}.hn-l small{flex:1 1 100%;font-size:10.5px;color:var(--sub);margin-top:-3px}`;
  const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
})();
