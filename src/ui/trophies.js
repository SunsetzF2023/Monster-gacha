/* =========================================================
   獎盃：每項有多個階段，達成越多階段獎盃顏色越高級
   ========================================================= */
function trophies(){
  const ownS = ownedSpecies(), ownE = ownedEntries(), rset = new Set(S.cards.map(c => ce(c).r)), tset = new Set();
  S.cards.forEach(c => info(c).traits.forEach(t => { if(rIdx(t.r) >= 2) tset.add(t.t); }));
  const cnt = f => M.filter(m => ownS.has(m.id) && f(m)).length;
  const fullSp = M.filter(m => m.forms.every(f => ownE.has(f.key))).length;
  const grp = GROUPS.filter(g => groupDone(g, ownS, ownE)).length;
  const forms = v => ENTRIES.filter(e => e.v.id === v && ownE.has(e.key)).length;
  return [
    { n:"收藏",       d:v => `擁有 ${v} 張卡`, v:S.cards.length, t:[10,50,150,400,1000] },
    { n:"開箱手",     d:v => `開啟 ${v} 包`, v:S.opened, t:[10,50,200,500,1000] },
    { n:"等級",       d:v => `升到 ${v} 級`, v:S.lv, t:[5,10,20,40,80] },
    { n:"歐氣",       d:v => `連續 ${v} 包都開出 R 以上`, v:S.best, t:[3,5,8,12,20] },
    { n:"全家福",     d:v => `集齊 ${v} 種稀有度`, v:rset.size, t:[5] },
    { n:"圖鑑",       d:v => `收集 ${v} 個圖鑑格`, v:ownE.size, t:[50,200,500,900,ENTRIES.length] },
    { n:"物種",       d:v => `收集 ${v} 個不同物種`, v:ownS.size, t:[10,40,80,120,M.length] },
    { n:"七十二變",   d:v => `${v} 隻怪物集齊全部形態`, v:fullSp, t:[1,5,15,40,M.length] },
    { n:"組合大師",   d:v => `完成 ${v} 個怪物組合`, v:grp, t:[1,5,15,30,GROUPS.length] },
    { n:"星空觀測者", d:v => `收集 ${v} 種星空形態`, v:forms("cosmic"), t:[1,5,15,40,M.length] },
    { n:"博學",       d:v => `收集 ${v} 種 SR 以上的特性`, v:tset.size, t:[5,15,25,TRAIT_SRPLUS_N] },
    { n:"小動物之友", d:v => `收集 ${v} 種小動物`, v:cnt(m => m.k === "critter"), t:[3,6,9,M.filter(m => m.k === "critter").length] },
    { n:"屠龍者",     d:v => `收集 ${v} 種頭目`, v:cnt(m => m.k === "boss"), t:[1,5,10,M.filter(m => m.k === "boss").length] },
    { n:"天選之人",   d:v => `擁有 ${v} 張 UR`, v:S.cards.filter(c => ce(c).r === "UR").length, t:[1,3,5,10,20] },
    { n:"煉金師",     d:v => `熔煉 ${v} 張卡`, v:S.smelted, t:[10,50,200,500,1000] },
    { n:"社交達人",   d:v => `擁有 ${v} 位好友`, v:S.friends.length, t:[1,3,5,10] },
    { n:"慷慨",       d:v => `送出 ${v} 份禮物`, v:S.sent, t:[1,5,20] }
  ];
}
const TCOL = ["#d8cfbf","#b9875a","#a8b4c4","#e0a630","#7fd3e8","#ff6b9d"];
function renderTro(){
  const L = trophies(); let got = 0, tot = 0;
  $("t-list").innerHTML = L.map(t => {
    const lv = t.t.filter(x => t.v >= x).length; got += lv; tot += t.t.length;
    const next = t.t[Math.min(lv, t.t.length - 1)], v = Math.min(t.v, next);
    return `<div class="panel tro"><svg viewBox="0 0 24 24" fill="${TCOL[lv]}"><path d="M7 3h10v6a5 5 0 0 1-10 0zM5 5H3v2a4 4 0 0 0 4 4V9a2 2 0 0 1-2-2zM19 5h2v2a4 4 0 0 1-4 4V9a2 2 0 0 0 2-2zM11 14h2v4h3v3H8v-3h3z"/></svg>
      <div class="grow"><div class="nm">${t.n}<span class="dots">${t.t.map((_, i) => `<i class="${i < lv ? "on" : ""}"></i>`).join("")}</span></div>
      <div class="ds">${t.d(next)}${lv >= t.t.length ? " ✓" : ""}</div><div class="bar"><i style="width:${v / next * 100}%"></i></div></div><div class="val">${v}/${next}</div></div>`;
  }).join("");
  $("t-ct").innerHTML = `${got} <small>/ ${tot}</small>`;
}
