import { SFX } from "../core/audio.js";
import { maybeAutoNotice } from "./notice.js";

/* =========================================================
   封面（v33）：每次打開遊戲先看到封面與世界觀，點「開始召喚」進入
   ・同一個分頁內只顯示一次（重新整理才會再出現）
   ・從好友、禮物、對戰等連結（網址 # 後面有內容）打開時不顯示，直接處理連結
   ・點按鈕順便解鎖手機的音效（iPhone 一定要使用者點一下才能播放聲音）
   ========================================================= */
(function(){
  let shown = false; try{ shown = sessionStorage.getItem("mg-cover") === "1"; }catch(e){}
  if(shown || (location.hash && location.hash.length > 2)) return;
  const el = document.createElement("div"); el.className = "cv"; el.id = "cover";
  el.innerHTML = `<div class="cv-bg"></div><div class="cv-top"><h1 class="cv-t">萬怪之一</h1><p class="cv-s">MONSTER GACHA</p></div>
    <div class="cv-bot"><p class="cv-lore">召喚師們從異次元召喚了太多生靈，<br>多元宇宙開始互相碰撞、崩毀……<br>裂縫之中，<b>污染</b>正在蔓延。</p>
      <button class="cv-go" type="button" id="cv-go">開始召喚</button><small class="cv-v">點擊任意處進入</small></div>`;
  document.body.appendChild(el); document.body.classList.add("noscroll");
  const enter = () => {
    if(el.classList.contains("out")) return;
    try{ sessionStorage.setItem("mg-cover", "1"); }catch(e){}
    try{ SFX.init(); SFX.coin(); }catch(e){}
    el.classList.add("out"); document.body.classList.remove("noscroll"); setTimeout(() => { el.remove(); maybeAutoNotice(); }, 600);
  };
  el.addEventListener("click", enter);
  document.addEventListener("keydown", function k(ev){ if(ev.key === "Enter" || ev.key === " "){ document.removeEventListener("keydown", k); enter(); } });
  const css = `
  .cv{position:fixed;inset:0;z-index:200;overflow:hidden;background:#0b0f2a;color:#fff;cursor:pointer;display:flex;flex-direction:column;justify-content:space-between;transition:opacity .55s,transform .55s}
  .cv.out{opacity:0;transform:scale(1.06);pointer-events:none}
  .cv-bg{position:absolute;inset:0;background:url(assets/img/cover.jpg) center/cover no-repeat;image-rendering:auto;animation:cv-zoom 18s ease-in-out infinite alternate}
  .cv-bg::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(8,10,35,.55) 0%,transparent 26%,transparent 62%,rgba(8,6,25,.88) 100%)}
  @keyframes cv-zoom{to{transform:scale(1.07)}}
  .cv-top,.cv-bot{position:relative;z-index:1;text-align:center;padding:0 22px}
  .cv-top{padding-top:calc(54px + env(safe-area-inset-top))}
  .cv-t{font-size:clamp(40px,12vw,64px);font-weight:900;letter-spacing:10px;margin:0;
    background:linear-gradient(180deg,#fff6c8,#f1c45b 55%,#b8791a);-webkit-background-clip:text;background-clip:text;color:transparent;
    filter:drop-shadow(0 3px 0 #3a2400) drop-shadow(0 0 18px rgba(255,200,90,.55));animation:cv-in 1s cubic-bezier(.2,1.4,.4,1) both}
  .cv-s{margin-top:4px;font-size:12px;font-weight:900;letter-spacing:8px;color:#bfe9ff;text-shadow:0 0 10px rgba(120,200,255,.8);animation:cv-in 1s .2s both}
  .cv-bot{padding-bottom:calc(34px + env(safe-area-inset-bottom))}
  .cv-lore{font-size:14px;line-height:1.8;color:#e9e2ff;text-shadow:0 1px 3px #000;margin:0 0 18px;animation:cv-in 1s .5s both}
  .cv-lore b{color:#d9a8ff;text-shadow:0 0 8px #b060ff}
  .cv-go{font-size:19px;font-weight:900;letter-spacing:6px;padding:14px 46px;border-radius:999px;color:#3a2600;border:none;cursor:pointer;
    background:linear-gradient(180deg,#fff0a6,#f1c45b 50%,#d79d2e);box-shadow:0 0 0 2px rgba(255,255,255,.5),0 0 24px rgba(255,200,90,.8),0 6px 0 #8a5a12;
    animation:cv-in 1s .8s both,cv-glow 2.2s 1.8s ease-in-out infinite}
  .cv-v{display:block;margin-top:14px;font-size:11px;color:#b9aed0;animation:cv-in 1s 1.2s both}
  @keyframes cv-in{from{opacity:0;transform:translateY(18px)}to{opacity:1;transform:none}}
  @keyframes cv-glow{50%{box-shadow:0 0 0 2px rgba(255,255,255,.7),0 0 40px rgba(255,210,110,1),0 6px 0 #8a5a12}}
  @media (prefers-reduced-motion:reduce){.cv-bg,.cv-go,.cv-t,.cv-s,.cv-lore,.cv-v{animation:none!important}}`;
  const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
})();
