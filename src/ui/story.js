import { EI, ENTRIES } from "../core/catalog.js";
import { entryCanvas } from "../core/pixel.js";
import { S, save } from "../core/state.js";
import { addPacksTo, rwText } from "../core/gacha.js";
import { $, esc, toast } from "../core/util.js";
import { openSheet, rewardRow, sheetHd } from "./components.js";
import { SFX } from "../core/audio.js";
import { refresh } from "../main.js";
import { btOpen } from "./battle.js";

/* =========================================================
   異界編年史（主線劇情模式 · 純前端存檔，無需額外 SQL）
   ・5 章完整世界觀劇情，附角色立繪、互動對話選項與首讀獎勵
   ========================================================= */
export const STORY_CHAPTERS = [
  {
    id: "ch0",
    tag: "序章",
    title: "裂隙初現：第一張召喚卡",
    sub: "異次元為什麼開始重疊？",
    icon: "dq-slime|base",
    rw: { basic: 5 },
    scenes: [
      { sp: "檔案官・史萊姆賢者", art: "dq-king|base", text: "歡迎來到「萬界中轉站」，年輕的召喚師。你手裡那包微微發燙的基礎卡包，其實是一枚被壓縮的次元座標。" },
      { sp: "檔案官・史萊姆賢者", art: "dq-king|base", text: "數百年來，來自提瓦特、泰拉瑞亞、方塊世界與星海彼端的生靈，原本各自安居在自己的宇宙裡——直到召喚師們同時開啟了上億個卡包。" },
      { sp: "小藍史萊姆", art: "dq-slime|base", text: "咕嚕！（翻譯：我本來只是在草地上發呆，突然一道金光閃過就被裝進卡包裡了！）",
        choices: [
          { label: "「放心，我會好好收藏你的！」", reply: "小藍史萊姆開心地原地彈跳了三下：「咕嚕嚕～那我要當你的主力！」" },
          { label: "「先把你派去打怪物塔試試身手！」", reply: "小藍史萊姆抖了一下，但還是鼓起勇氣：「咕嚕！別小看我的彈跳連擊！」" }
        ]
      },
      { sp: "檔案官・史萊姆賢者", art: "dq-king|base", text: "記住，每一張被喚醒的怪物都有獨一無二的靈魂種子。去收集牠們、編組隊伍，因為真正的風暴才剛開始……" }
    ]
  },
  {
    id: "ch1",
    tag: "第一章",
    title: "異變的秘密：暗影、水晶與星界",
    sub: "特殊形態從何而來？",
    icon: "ter-slime-rainbow|cosmic",
    rw: { variant: 2 },
    scenes: [
      { sp: "星界觀測者", art: "ter-eol|base", text: "你一定注意到了——同樣是一隻生靈，有時喚醒出來的卻帶著「暗影」、「水晶」或「星界」的光輝。" },
      { sp: "星界觀測者", art: "ter-eol|base", text: "當卡片穿越次元裂縫時，若恰好掠過暗影深淵或星河渦流，生靈的外殼與力量就會產生不可逆的異變。" },
      { sp: "星界史萊姆", art: "ter-slime-rainbow|cosmic", text: "我們在圖鑑裡擁有獨立的格位。集齊同一物種的不同形態，能讓你的圖鑑綻放真正的共鳴！",
        choices: [
          { label: "「我要收集全形態圖鑑！」", reply: "星界觀測者微笑點頭：「那就別錯過變異包與午夜包，那是捕捉異變生靈的捷徑。」" },
          { label: "「異變形態打架會更強嗎？」", reply: "星界觀測者：「沒錯！不同形態會賦予專屬的形態技能，善用相剋就能以弱勝強。」" }
        ]
      }
    ]
  },
  {
    id: "ch2",
    tag: "第二章",
    title: "混沌之潮：無法收服的「X」",
    sub: "多元宇宙崩毀的真相",
    icon: "ter-moonlord|base",
    rw: { lucky: 2 },
    scenes: [
      { sp: "裂隙哨兵", art: "ter-eoc|shadow", text: "警報！界壁破口擴大！有東西從崩毀的夾縫裡爬出來了——牠們的稀有度讀數全是無法解析的『X』！" },
      { sp: "檔案官・史萊姆賢者", art: "dq-king|base", text: "那就是「污染（X）」生靈。被多元宇宙碰撞的亂流徹底侵蝕後，牠們失去了原本的記憶，任何卡包都無法將牠們收服。" },
      { sp: "混沌回音", art: "ter-moonlord|base", text: "「……吞噬……重歸虛無……」",
        choices: [
          { label: "「不能退縮，立刻組隊討伐！」", reply: "裂隙哨兵敬禮：「全服召喚師每天都有 5 次免費討伐機會，現在還支援一鍵掃蕩，一起把牠打退吧！」" },
          { label: "「一個人打得過這麼多血量嗎？」", reply: "檔案官・史萊姆賢者：「放心，混沌之主由全服召喚師與各大戰團共同討伐，只要出手造成傷害就有豐厚碎片與卡包！」" }
        ]
      }
    ]
  },
  {
    id: "ch3",
    tag: "第三章",
    title: "戰團的誓約：不再孤軍奮戰",
    sub: "星海議會與召喚師戰團的誕生",
    icon: "kfp-po|base",
    rw: { gold: 1 },
    scenes: [
      { sp: "星海議會特使", art: "pk-pikachu|base", text: "單槍匹馬終究難以抵擋混沌之潮。於是各地強者立下誓約，組建了「召喚師戰團」——星海議會、裂隙守望者、萬象書院……" },
      { sp: "星海議會特使", art: "pk-pikachu|base", text: "加入戰團後，每天動動手指「建設」就能拿戰團幣，每週在戰團商店免費換取黃金包、超稀有包甚至傳說包！" },
      { sp: "功夫熊貓教頭", art: "kfp-po|base", text: "別忘了每天的「戰團戰」和全團每週任務！不管你是萌新還是大佬，只要入團就能一起領獎勵！",
        choices: [
          { label: "「現在就去看看戰團！」", reply: "教頭哈哈大笑：「太好了！等讀完這一章，右下角點一下『前往戰團』就能直接挑選心儀的戰團加入！」" },
          { label: "「我想自己當戰團長！」", reply: "教頭豎起大拇指：「有志氣！準備 20 個基礎包就能自創戰團，廣招好友一起登頂！」" }
        ]
      }
    ]
  },
  {
    id: "ch4",
    tag: "跨年特別篇",
    title: "萬怪歸一：告別 2026，迎向新紀元",
    sub: "致每一位並肩同行的內測召喚師",
    icon: "ter-gold-bunny|gold",
    rw: { gold: 1, lucky: 2 },
    scenes: [
      { sp: "黃金兔使者", art: "ter-gold-bunny|gold", text: "轉眼間，2026 年的最後一天到了。裂隙上空的煙火正代替混沌閃電，照亮整座萬怪大廳。" },
      { sp: "黃金兔使者", art: "ter-gold-bunny|gold", text: "這一路上，多虧了阿雲老師、小花老師與每一位熱心回報建議的召喚師，這座世界才變得越來越鮮活、越來越熱鬧。" },
      { sp: "黃金兔使者", art: "ter-gold-bunny|gold", text: "2027 年的新紀元裡，更多未知宇宙、神話生靈與全新冒險正在裂隙彼端等著我們。準備好迎接下一場召喚了嗎？",
        choices: [
          { label: "「2027，繼續抽爆全圖鑑！」", reply: "黃金兔使者揮舞金光：「祝福你 2027 年包出神話（M），十連雙黃不斷！」" },
          { label: "「我要衝上召喚師天梯前 30！」", reply: "黃金兔使者：「榮耀殿堂與混沌召喚師稱號正等著你！祝你連戰連勝！」" }
        ]
      }
    ]
  }
];

export function storyReadSet(){
  if(!Array.isArray(S.storyRead)) S.storyRead = [];
  return new Set(S.storyRead);
}

export function storyUnreadCount(){
  const got = storyReadSet();
  return STORY_CHAPTERS.filter(c => !got.has(c.id)).length;
}

export function showStoryList(){
  const read = storyReadSet();
  openSheet(sheetHd("異界編年史 · 劇情") + `
    <p class="muted" style="margin-bottom:10px">探索《萬怪之一》的世界觀與幕後故事。每章首次閱讀完成即可免費領取卡包獎勵！</p>
    <div id="st-list"></div>`);
  const box = $("st-list");
  STORY_CHAPTERS.forEach(ch => {
    const done = read.has(ch.id);
    const row = document.createElement("div");
    row.className = "panel";
    row.style.cssText = "padding:12px;margin-bottom:10px;display:flex;align-items:center;gap:12px";
    const av = document.createElement("div");
    av.className = "av"; av.style.cssText = "width:50px;height:50px;flex:none;display:flex;align-items:center;justify-content:center";
    const ent = EI[ch.icon] || ENTRIES[0];
    const cv = entryCanvas(ent); cv.style.width = "40px"; av.appendChild(cv);
    row.appendChild(av);
    row.insertAdjacentHTML("beforeend", `
      <div class="grow" style="min-width:0">
        <div style="display:flex;align-items:center;gap:6px;margin-bottom:3px">
          <span class="rbadge ${done ? "SR" : "SSR"}">${esc(ch.tag)}</span>
          <b style="font-size:14px">${esc(ch.title)}</b>
        </div>
        <small class="muted" style="display:block">${esc(ch.sub)}</small>
        <small style="color:var(--gold);font-weight:800">${done ? "✓ 已讀完（可重溫）" : "🎁 首讀獎勵：" + esc(rwText(ch.rw))}</small>
      </div>
      <button type="button" class="${done ? "obtn" : "pbtn gold"}" style="flex:none;white-space:nowrap">${done ? "重溫" : "閱讀"}</button>`);
    row.querySelector("button").addEventListener("click", () => { SFX.tap(); playStoryChapter(ch); });
    box.appendChild(row);
  });
}

export function playStoryChapter(ch){
  let idx = 0, pickedReply = "";
  const render = () => {
    const sc = ch.scenes[idx], last = idx >= ch.scenes.length - 1;
    const read = storyReadSet().has(ch.id);
    openSheet(sheetHd(`${ch.tag} · ${ch.title}`) + `
      <div class="panel" style="padding:16px;text-align:center;margin-bottom:12px">
        <div id="st-art" style="width:92px;height:92px;margin:0 auto 10px;display:flex;align-items:center;justify-content:center;border-radius:18px;background:rgba(120,100,200,.14);border:1.5px solid var(--line)"></div>
        <div style="font-weight:900;font-size:15px;color:var(--gold);margin-bottom:8px">${esc(sc.sp)}</div>
        <p style="font-size:14.5px;line-height:1.75;text-align:left;min-height:68px">${esc(sc.text)}</p>
        ${pickedReply ? `<div style="margin-top:10px;padding:10px 12px;border-radius:12px;background:rgba(74,135,230,.14);border-left:3px solid #4a87e6;text-align:left;font-size:13.5px;line-height:1.6">${esc(pickedReply)}</div>` : ""}
        ${sc.choices && !pickedReply ? `<small style="display:block;text-align:left;margin-top:12px;color:var(--gold);font-weight:800">👆 請先點選下方任一對話選項</small><div style="display:flex;flex-direction:column;gap:8px;margin-top:6px">${sc.choices.map((c, i) => `<button type="button" class="obtn" data-ch="${i}" style="width:100%;text-align:left;padding:10px 12px">${esc(c.label)}</button>`).join("")}</div>` : ""}
      </div>
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
        <button type="button" class="obtn" id="st-back" style="white-space:nowrap">章節列表</button>
        <small class="muted">${idx + 1} / ${ch.scenes.length}</small>
        <button type="button" class="pbtn gold" id="st-next" style="white-space:nowrap" ${sc.choices && !pickedReply ? "disabled" : ""}>${last ? (read ? "完成重溫" : "領取首讀獎勵") : "繼續 ›"}</button>
      </div>`);
    const ent = EI[sc.art] || ENTRIES[0], cv = entryCanvas(ent); cv.style.width = "74px";
    $("st-art").appendChild(cv);
    document.querySelectorAll("[data-ch]").forEach(b => b.addEventListener("click", () => {
      pickedReply = sc.choices[+b.dataset.ch].reply;
      SFX.tap();
      render();
    }));
    $("st-back").addEventListener("click", showStoryList);
    $("st-next").addEventListener("click", () => {
      SFX.tap();
      if(!last){ idx++; pickedReply = ""; render(); return; }
      const set = storyReadSet();
      if(!set.has(ch.id)){
        S.storyRead.push(ch.id);
        addPacksTo(ch.rw);
        save(); refresh(); SFX.coin();
        openSheet(sheetHd("章節完成 🎉", false) + `
          <p style="text-align:center;font-size:15px;margin:6px 0"><b>${esc(ch.tag)} · ${esc(ch.title)}</b></p>
          <p class="muted" style="text-align:center">獲得首讀獎勵，已放進卡包托盤！</p>
          <div class="rwds" id="st-rw"></div>
          <div class="acts">
            ${ch.id === "ch3" ? `<button type="button" class="obtn" id="st-goguild">前往戰團</button>` : ""}
            <button type="button" class="pbtn gold" id="st-done">繼續看下一章</button>
          </div>`);
        rewardRow($("st-rw"), ch.rw, 62);
        if($("st-goguild")) $("st-goguild").addEventListener("click", () => { $("mask").classList.remove("on"); btOpen("guild"); });
        $("st-done").addEventListener("click", showStoryList);
      } else {
        toast("已完成章節重溫");
        showStoryList();
      }
    });
  };
  render();
}
