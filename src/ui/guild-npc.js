(function(){
  let selectedGuildId = null;

  function ensurePanel(){
    if(document.getElementById("guild-npc-panel")) return;
    const host = document.getElementById("pg-tro") || document.body;
    const sec = document.createElement("section");
    sec.id = "guild-npc-panel";
    sec.className = "panel";
    sec.style.marginTop = "16px";
    host.appendChild(sec);
    render();
  }

  function roleLabel(role){
    if(role === "leader") return "團長";
    if(role === "vanguard") return "先鋒";
    return "成員";
  }

  function render(){
    const el = document.getElementById("guild-npc-panel");
    if(!el || typeof GuildNPC === "undefined") return;
    const guilds = GuildNPC.tick(false);
    const avatars = GuildNPC.unlockedAvatars();
    const activeAch = (typeof S !== "undefined" && S.achievementAvatar) || "";
    const activeGuild = guilds.find(g => g.id === selectedGuildId) || null;

    const membersHtml = activeGuild ? `
      <div class="panel" style="margin:12px 0;padding:12px;border-color:var(--accent)">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px">
          <div>
            <b style="font-size:15px">${activeGuild.name}</b>
            <small style="display:block;color:var(--sub)">${activeGuild.members.length} / 15 人 · 戰團積分 ${activeGuild.points}</small>
          </div>
          <button class="obtn" type="button" id="gnpc-close-detail">返回列表</button>
        </div>
        <div style="display:flex;flex-direction:column;gap:6px">
          ${activeGuild.members.map(m => `
            <div class="frow" style="padding:8px 10px;background:rgba(255,255,255,.03);border-radius:8px;align-items:center;justify-content:space-between">
              <div class="grow">
                <b style="font-size:13px">${m.name}</b>
                <small style="margin-left:6px;color:var(--sub)">${roleLabel(m.role)}</small>
                <small style="display:block;font-size:11px;color:var(--sub)">Lv.${m.lv} · 本週貢獻 ${m.contrib}</small>
              </div>
              <span style="font-size:11px;color:${(m.lv + m.contrib) % 3 === 0 ? "var(--accent)" : "var(--sub)"}">
                ${(m.lv + m.contrib) % 3 === 0 ? "在線" : "離線"}
              </span>
            </div>
          `).join("")}
        </div>
      </div>
    ` : "";

    el.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px">
        <b>戰團排行與動態</b>
        <button class="obtn" type="button" id="gnpc-tick">刷新</button>
      </div>
      ${membersHtml}
      <div style="display:flex;flex-direction:column;gap:8px;margin-bottom:14px">
        ${guilds.slice(0, 6).map((g, i) => `
          <div class="frow panel" data-gid="${g.id}" style="margin:0;padding:10px;cursor:pointer;border-color:${selectedGuildId === g.id ? "var(--accent)" : "var(--line)"}">
            <div class="bd-n">#${i + 1}</div>
            <div class="grow">
              <b>${g.name}</b>
              <small style="display:block;color:var(--sub)">團長：${g.leaderName} · ${g.members.length} 人 · 積分 ${g.points}</small>
              <small style="display:block;font-size:11px;color:var(--sub)">${g.lastAction}</small>
            </div>
            <span style="font-size:12px;color:var(--accent)">查看</span>
          </div>
        `).join("")}
      </div>
      <div style="margin-bottom:8px"><b>成就限定頭像</b></div>
      <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px">
        ${avatars.map(a => `
          <button type="button" class="panel" data-ach="${a.id}" style="padding:10px;text-align:left;opacity:${a.unlocked ? 1 : .55};border-color:${activeAch === a.id ? "var(--gold)" : "var(--line)"}">
            <b style="display:block;font-size:13px">${a.name}</b>
            <small style="display:block;font-size:11px;color:var(--sub)">${a.desc}</small>
            <small style="display:block;font-size:11px;margin-top:4px;color:${a.unlocked ? "var(--accent)" : "var(--sub)"}">${activeAch === a.id ? "使用中" : (a.unlocked ? "點擊裝備" : "未解鎖")}</small>
          </button>
        `).join("")}
      </div>
    `;

    el.querySelector("#gnpc-tick")?.addEventListener("click", () => {
      GuildNPC.tick(true);
      render();
    });
    el.querySelector("#gnpc-close-detail")?.addEventListener("click", () => {
      selectedGuildId = null;
      render();
    });
    el.querySelectorAll("[data-gid]").forEach(row => {
      row.addEventListener("click", () => {
        selectedGuildId = row.getAttribute("data-gid");
        render();
      });
    });
    el.querySelectorAll("[data-ach]").forEach(btn => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-ach");
        if(GuildNPC.equipAchievementAvatar(id)) render();
      });
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    ensurePanel();
    setInterval(() => {
      if(typeof GuildNPC !== "undefined") GuildNPC.tick(false);
    }, 60000);
  });
})();
