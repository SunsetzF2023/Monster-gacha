/* =========================================================
   收集進度：總進度、各稀有度、怪物組合（集齊領獎）
   ========================================================= */
let cFil = "all", cSort = "def";

function groupState(g, ownS, ownE){ const n = groupProgress(g, ownS, ownE); return { n, done: n === g.mem.length, claimed: S.claimedG.includes(g.id) }; }

function renderCol(){
  const ownE = ownedEntries(), ownS = ownedSpecies(), tot = ENTRIES.length, got = ENTRIES.filter(e => ownE.has(e.key)).length;
  const per = r => [ENTRIES.filter(e => e.r === r && ownE.has(e.key)).length, ENTRIES.filter(e => e.r === r).length];
  const fullSp = M.filter(m => m.forms.every(f => ownE.has(f.key))).length;
  const gDone = GROUPS.filter(g => groupState(g, ownS, ownE).done).length;
  $("c-stat").innerHTML = `<div class="top"><b>全部形態</b><span class="pct">${(got / tot * 100).toFixed(2)}%</span></div>
    <div class="bar"><i style="width:${got / tot * 100}%"></i></div>
    <div class="lr"><span>已收集<b>${got}</b></span><span>待收集<b>${tot - got}</b></span></div>
    <div class="rcols">${ORDER.map(r => { const [a, b] = per(r); return `<div><span class="rbadge ${r}">${r}</span><b>${a}<small> / ${b}</small></b></div>`; }).join("")}</div>`;
  $("c-mini").innerHTML = `<div class="panel"><small>物種</small><b>${ownS.size}</b><small>/ ${M.length}</small></div><div class="panel"><small>全形態集齊</small><b>${fullSp}</b><small>/ ${M.length}</small></div>`;
  $("c-gct").textContent = `${gDone} / ${GROUPS.length}`;

  let list = GROUPS.map((g, i) => ({ g, i, st:groupState(g, ownS, ownE) }));
  if(cFil === "done") list = list.filter(x => x.st.done);
  if(cFil === "doing") list = list.filter(x => !x.st.done && x.st.n > 0);
  if(cFil === "none") list = list.filter(x => x.st.n === 0);
  if(cSort === "prog") list.sort((a, b) => (b.st.done && !b.st.claimed) - (a.st.done && !a.st.claimed) || b.st.n / b.g.mem.length - a.st.n / a.g.mem.length || a.i - b.i);
  const box = $("c-list"); box.innerHTML = "";
  if(!list.length) box.innerHTML = `<div class="empty">沒有符合的組合</div>`;
  list.forEach(({ g, st }) => {
    const d = document.createElement("div"); d.className = "banner" + (st.done ? " done" : "") + (st.claimed ? " claimed" : "");
    d.appendChild(groupBanner(g, st.done));
    d.insertAdjacentHTML("beforeend", `<div class="bt">${esc(g.n)}</div><div class="bc">${st.n} / ${g.mem.length}</div>`);
    memberPos(g.mem.length).forEach((p, i) => {
      const mb = g.mem[i], has = memberHas(mb, ownS, ownE), q = document.createElement("span");
      q.className = "q" + (has ? " ok" : "") + (mb.f && !has ? " fm" : ""); q.textContent = has ? memberName(mb) : (mb.f ? VI[mb.f].label + "?" : "?");
      q.style.left = (p.x / 128 * 100) + "%"; q.style.top = ((p.y + 2) / 80 * 100) + "%"; d.appendChild(q);
    });
    if(st.done && !st.claimed){
      const b = document.createElement("button"); b.type = "button"; b.className = "pbtn gold claim"; b.textContent = "領取獎勵";
      b.addEventListener("click", () => { S.claimedG.push(g.id); addPacksTo(g.reward); save(); SFX.reveal("SSR"); toast("獲得 " + rwText(g.reward)); refresh(); });
      d.appendChild(b);
    }
    d.insertAdjacentHTML("beforeend", `<div class="rw">${st.claimed ? "✓ 已領取" : "集齊獎勵：" + rwText(g.reward)}</div>`);
    box.appendChild(d);
  });
}

$("c-back").addEventListener("click", () => go("dex"));
$("c-seg").querySelectorAll("button").forEach(b => b.addEventListener("click", () => { cFil = b.dataset.v; $("c-seg").querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b)); renderCol(); }));
$("c-sort").addEventListener("change", e => { cSort = e.target.value; renderCol(); });
