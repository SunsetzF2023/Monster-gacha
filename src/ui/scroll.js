/* 橫向列表在電腦上的捲動：滑鼠拖曳、滾輪、左右箭頭（.gfil 遊戲篩選、.tray 卡包托盤） */
(function(){
  const css = `
  .hs-wrap{position:relative}
  .hs-wrap .hs-btn{position:absolute;top:50%;transform:translateY(-50%);z-index:3;width:30px;height:30px;border-radius:50%;
    display:none;align-items:center;justify-content:center;font-size:18px;font-weight:900;line-height:1;cursor:pointer;
    background:var(--field,#fffdf8);color:var(--ink,#231d2e);border:1.5px solid var(--line,#e3d9c6);box-shadow:0 2px 8px rgba(0,0,0,.18)}
  .hs-wrap .hs-btn.l{left:-4px}.hs-wrap .hs-btn.r{right:-4px}
  .hs-wrap.can-l .hs-btn.l,.hs-wrap.can-r .hs-btn.r{display:flex}
  .hs-wrap .hs-fade{position:absolute;top:0;bottom:6px;width:34px;pointer-events:none;z-index:2;opacity:0;transition:opacity .2s}
  .hs-wrap .hs-fade.l{left:0;background:linear-gradient(90deg,var(--bg,#f3efe6),transparent)}
  .hs-wrap .hs-fade.r{right:0;background:linear-gradient(270deg,var(--bg,#f3efe6),transparent)}
  .hs-wrap.can-l .hs-fade.l,.hs-wrap.can-r .hs-fade.r{opacity:1}
  .hs-wrap.tray-wrap .hs-fade{display:none}
  .hs-drag{cursor:grab}
  .hs-drag.hs-dragging{cursor:grabbing;user-select:none}
  .hs-drag.hs-dragging *{pointer-events:none}
  @media (hover:none){.hs-wrap .hs-btn{display:none!important}}
  `;
  const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);

  function enhance(el){
    if(!el || el.dataset.hs) return; el.dataset.hs = "1";
    const wrap = document.createElement("div"); wrap.className = "hs-wrap" + (el.classList.contains("tray") ? " tray-wrap" : "");
    el.parentNode.insertBefore(wrap, el); wrap.appendChild(el);
    const mk = (cls, html) => { const b = document.createElement(html ? "button" : "i"); b.className = cls; if(html){ b.type = "button"; b.innerHTML = html; b.setAttribute("aria-label", cls.includes(" l") ? "向左" : "向右"); } wrap.appendChild(b); return b; };
    mk("hs-fade l"); mk("hs-fade r");
    const bl = mk("hs-btn l", "‹"), br = mk("hs-btn r", "›");
    const step = () => Math.max(120, el.clientWidth * .7);
    bl.addEventListener("click", () => el.scrollBy({ left:-step(), behavior:"smooth" }));
    br.addEventListener("click", () => el.scrollBy({ left: step(), behavior:"smooth" }));
    const update = () => {
      const max = el.scrollWidth - el.clientWidth;
      wrap.classList.toggle("can-l", el.scrollLeft > 2);
      wrap.classList.toggle("can-r", el.scrollLeft < max - 2);
    };
    el.addEventListener("scroll", update, { passive:true });
    window.addEventListener("resize", update);
    new MutationObserver(() => requestAnimationFrame(update)).observe(el, { childList:true });
    update();
    el.addEventListener("wheel", ev => {
      if(el.scrollWidth <= el.clientWidth) return;
      if(Math.abs(ev.deltaY) > Math.abs(ev.deltaX)){
        const max = el.scrollWidth - el.clientWidth;
        if((ev.deltaY < 0 && el.scrollLeft <= 0) || (ev.deltaY > 0 && el.scrollLeft >= max - 1)) return;
        ev.preventDefault(); el.scrollLeft += ev.deltaY;
      }
    }, { passive:false });
    el.classList.add("hs-drag");
    let down = false, sx = 0, sl = 0, moved = false;
    el.addEventListener("pointerdown", ev => {
      if(ev.pointerType !== "mouse" || ev.button !== 0) return;
      down = true; moved = false; sx = ev.clientX; sl = el.scrollLeft;
    });
    window.addEventListener("pointermove", ev => {
      if(!down) return;
      const dx = ev.clientX - sx;
      if(!moved && Math.abs(dx) > 5){ moved = true; el.classList.add("hs-dragging"); }
      if(moved) el.scrollLeft = sl - dx;
    });
    window.addEventListener("pointerup", () => {
      if(!down) return; down = false;
      if(moved) setTimeout(() => el.classList.remove("hs-dragging"), 0);
    });
    el.addEventListener("click", ev => { if(moved){ ev.stopPropagation(); ev.preventDefault(); moved = false; } }, true);
  }
  function run(){ document.querySelectorAll(".gfil, .tray").forEach(enhance); }
  if(document.readyState === "loading") document.addEventListener("DOMContentLoaded", run); else run();
})();
