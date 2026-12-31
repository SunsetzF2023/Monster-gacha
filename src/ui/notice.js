import { $, esc } from "../core/util.js";
import { openSheet, closeSheet, sheetHd } from "./components.js";
import { showCodes } from "./codes.js";
import { btOpen } from "./battle.js";
import { showStoryList } from "./story.js";
import { SFX } from "../core/audio.js";

/* =========================================================
   活動與更新公告彈窗（支援「下次登入不提醒」與版本更新日誌）
   ========================================================= */
export const NOTICE_VER = "2026.12.31-3";
const NOTICE_KEY = "wanguai-notice-skip";

export const CHANGELOG = [
  {
    ver: "2026.12.31",
    title: "抽卡儀式大升級、軟硬保底與新劇情上線",
    items: [
      "全新抽卡召喚儀式：6 位召喚師小人聚集刻畫魔法傳送門 → 無數流星傾瀉變色 → 強光閃現出卡（支援隨時跳過）",
      "平衡抽卡爆率：調降高等級膨脹的高稀有度機率，讓 SSR / L / UR / M 回歸真正珍稀體驗",
      "實裝三段式軟硬保底：10 抽必出 SR+、74 抽起軟保底 UP / 90 抽必出 SSR+、150 抽起軟保底 UP / 180 抽必出傳說 L+",
      "全新主線劇情「異界編年史」（5 章互動劇情）上線，首次閱讀每章皆送卡包獎勵",
      "討伐混沌新增「⚡ 一鍵掃蕩」，戰團新增三步驟新手引導與「一鍵加入推薦戰團」",
      "卡包稀有度徽章完整顯示、修復一鍵開包與手機排版重疊、新增「意見反饋」"
    ]
  },
  {
    ver: "2026.12.30",
    title: "特效升級、天梯稱號互通與公平系統",
    items: [
      "全面升級卡牌全息特效與對戰打擊特效（突進撞擊、施法符文陣、暴擊閃光、擊倒碎裂）",
      "召喚師天梯改為純積分天梯，解鎖的天梯段位稱號可於全遊戲裝配展示",
      "實裝確定性戰力構成透明顯示，確保排名與對戰公平"
    ]
  }
];

export const ACTIVE_EVENTS = [
  {
    tag: "全新劇情",
    color: "#9a5ce6",
    title: "📖 異界編年史（5 章主線劇情開放）",
    desc: "揭開異次元裂隙、暗影異變、混沌「X」污染與古戰團的秘密！含互動選項，每章首讀免費領基礎包、變異包、幸運包與黃金包。",
    btn: "立即閱讀",
    act: () => { closeSheet(); showStoryList(); }
  },
  {
    tag: "跨年限定",
    color: "#e0533c",
    title: "2026 年末感謝 · 9 組豪禮兌換碼",
    desc: "感謝阿雲老師、小花老師與所有內測玩家的支持！可於「設定 → 兌換碼」輸入：BYE2026、HELLO2027、NEWYEAR10000、AYUN2026、XIAOHUA2026 等。",
    btn: "前往兌換",
    act: () => { closeSheet(); showCodes(); }
  },
  {
    tag: "常駐活動",
    color: "#4a87e6",
    title: "討伐混沌一鍵掃蕩 · 戰團新手引導",
    desc: "混沌入侵現已支援一鍵掃蕩！還沒入團的召喚師可前往戰團一鍵加入活躍戰團，每週免費換傳說包。",
    btn: "前往活動",
    act: () => { closeSheet(); btOpen("events"); }
  }
];

export function shouldAutoNotice(){
  try{
    if(localStorage.getItem(NOTICE_KEY) === NOTICE_VER) return false;
  }catch(e){}
  if($("mask") && $("mask").classList.contains("on")) return false;
  if($("open") && $("open").classList.contains("on")) return false;
  if($("bulk") && $("bulk").classList.contains("on")) return false;
  if($("cover") && !$("cover").classList.contains("out")) return false;
  if(location.hash && location.hash.length > 2) return false;
  return true;
}

export function showNotice(auto = false){
  let tab = "events";
  const skipChecked = (() => { try{ return localStorage.getItem(NOTICE_KEY) === NOTICE_VER; }catch(e){ return false; } })();

  openSheet(sheetHd("活動與更新公告") + `
    <div class="seg" id="nt-seg" style="margin-bottom:12px">
      <button type="button" data-t="events" class="on">🎉 熱門活動</button>
      <button type="button" data-t="log">📋 更新日誌</button>
    </div>
    <div id="nt-body"></div>
    <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:14px;padding-top:10px;border-top:1px solid var(--line)">
      <label style="display:flex;align-items:center;gap:6px;font-size:12.5px;color:var(--sub);cursor:pointer">
        <input type="checkbox" id="nt-skip" ${skipChecked ? "checked" : ""}> 本次版本下次登入不再自動提醒
      </label>
      <button type="button" class="pbtn gold" id="nt-ok">知道了</button>
    </div>`);

  const draw = () => {
    const box = $("nt-body"); if(!box) return;
    if(tab === "events"){
      box.innerHTML = ACTIVE_EVENTS.map((ev, i) => `
        <div class="panel" style="padding:12px;margin-bottom:10px">
          <div style="display:flex;align-items:center;gap:8px;margin-bottom:6px">
            <span class="rbadge SSR" style="background:${ev.color};color:#fff;white-space:nowrap;flex:none">${esc(ev.tag)}</span>
            <b style="font-size:14.5px">${esc(ev.title)}</b>
          </div>
          <p style="font-size:13px;line-height:1.55;color:var(--sub);margin-bottom:8px">${esc(ev.desc)}</p>
          ${ev.btn ? `<button type="button" class="obtn" data-ev="${i}">${esc(ev.btn)}</button>` : ""}
        </div>`).join("");
      box.querySelectorAll("[data-ev]").forEach(b => b.addEventListener("click", () => {
        const ev = ACTIVE_EVENTS[+b.dataset.ev]; if(ev && ev.act) ev.act();
      }));
    } else {
      box.innerHTML = CHANGELOG.map(c => `
        <div class="panel" style="padding:12px;margin-bottom:10px">
          <div style="display:flex;align-items:center;gap:8px;margin-bottom:6px">
            <span class="rbadge E">v${esc(c.ver)}</span>
            <b style="font-size:14px">${esc(c.title)}</b>
          </div>
          <ul style="margin:0;padding-left:18px;font-size:13px;line-height:1.6;color:var(--sub)">
            ${c.items.map(x => `<li>${esc(x)}</li>`).join("")}
          </ul>
        </div>`).join("");
    }
  };

  $("nt-seg").querySelectorAll("button").forEach(b => b.addEventListener("click", () => {
    tab = b.dataset.t;
    $("nt-seg").querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b));
    SFX.tap();
    draw();
  }));

  const saveSkip = () => {
    try{
      if($("nt-skip") && $("nt-skip").checked) localStorage.setItem(NOTICE_KEY, NOTICE_VER);
      else localStorage.removeItem(NOTICE_KEY);
    }catch(e){}
  };
  $("nt-skip").addEventListener("change", saveSkip);
  $("nt-ok").addEventListener("click", () => { saveSkip(); closeSheet(); });
  draw();
}

export function maybeAutoNotice(){
  if(shouldAutoNotice()) showNotice(true);
}
