import { ART, ART_SZ, SCACHE, SPR, loadArt, scene } from "../core/pixel.js";
import { I18N } from "../core/i18n.js";
import { Cloud } from "../core/cloud.js";
import { $, esc, toast } from "../core/util.js";
import { openSheet, sheetHd } from "./components.js";
import { M, MI } from "../core/catalog.js";
import { refresh } from "../main.js";
import { SFX } from "../core/audio.js";

/* =========================================================
   開發者立繪工具
   ・把 AI 生成的角色圖（透明背景、洋紅 #FF00FF 背景、白底都可以）轉成遊戲用的 48×48 立繪
   ・處理方式是我用公子和月亮領主實測過最好的一種：去背 → 裁切 → Lanczos 縮小（不限色、不補描邊，
     因為那兩個會把藍眼睛、發光的青色這些最有價值的細節弄丟）
   ・預覽 24 個形態，確認沒問題按「發布」：圖片直接上傳到 Supabase 儲存桶並登記，所有玩家下次開遊戲就會看到，不用推 GitHub
   ・只有資料庫認定的管理員（mg_admins 名單，見 supabase/admin.sql）才看得到入口；身分不存在存檔裡，改存檔無法偽造
   ========================================================= */
export const AD = { id:null, src:null, out:null, st:{ key:"auto", tol:70, outline:false, colors:0, pad:2 } };

/* ---------- 影像處理 ---------- */
export function adBg(im){   // 判斷背景：已經透明 / 洋紅 / 白
  const c = document.createElement("canvas"); c.width = c.height = 32; const x = c.getContext("2d"); x.drawImage(im, 0, 0, 32, 32); const d = x.getImageData(0, 0, 32, 32).data;
  let tr = 0, mg = 0, wh = 0, n = 0; for(const [px, py] of [[1,1],[30,1],[1,30],[30,30],[15,0],[0,15],[31,15],[15,31]]){ const i = (py * 32 + px) * 4; n++; if(d[i + 3] < 40) tr++; else if(d[i] > 200 && d[i + 1] < 90 && d[i + 2] > 200) mg++; else if(d[i] > 235 && d[i + 1] > 235 && d[i + 2] > 235) wh++; }
  return tr >= n / 2 ? "alpha" : mg >= n / 2 ? "magenta" : wh >= n / 2 ? "white" : "none";
}
export function adKeyOut(img, mode, tol){
  const w = img.naturalWidth, h = img.naturalHeight, c = document.createElement("canvas"); c.width = w; c.height = h; const x = c.getContext("2d", { willReadFrequently:true }); x.drawImage(img, 0, 0);
  if(mode === "alpha" || mode === "none") return c;
  const im = x.getImageData(0, 0, w, h), d = im.data, key = mode === "magenta" ? [255, 0, 255] : [255, 255, 255];
  for(let i = 0; i < d.length; i += 4){
    const dist = Math.hypot(d[i] - key[0], d[i + 1] - key[1], d[i + 2] - key[2]), a = Math.max(0, Math.min(1, (dist - tol * .6) / (tol * .8)));
    if(a < 1 && mode === "magenta" && a > 0){ const g = d[i + 1] * 1.15 + 30; d[i] = Math.min(d[i], g); d[i + 2] = Math.min(d[i + 2], g); }   // 邊緣去掉洋紅色溢色
    d[i + 3] = d[i + 3] * a;
  }
  x.putImageData(im, 0, 0); return c;
}
export function adBBox(c){
  const x = c.getContext("2d", { willReadFrequently:true }), d = x.getImageData(0, 0, c.width, c.height).data; let x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
  for(let y = 0; y < c.height; y++) for(let i = 0; i < c.width; i++) if(d[(y * c.width + i) * 4 + 3] > 24){ if(i < x0) x0 = i; if(i > x1) x1 = i; if(y < y0) y0 = y; if(y > y1) y1 = y; }
  return x1 < 0 ? null : [x0, y0, x1 + 1, y1 + 1];
}
/* 縮小：用「分段減半」逼近 Lanczos（瀏覽器的 drawImage 一次縮太多會很粗糙），最後一步用 high 品質；像素風：邊緣的 alpha 非黑即白 */
export function adShrink(src, tw, th){
  let cur = src;
  while(cur.width / 2 > tw * 1.5 && cur.height / 2 > th * 1.5){ const n = document.createElement("canvas"); n.width = Math.round(cur.width / 2); n.height = Math.round(cur.height / 2); const g = n.getContext("2d"); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high"; g.drawImage(cur, 0, 0, n.width, n.height); cur = n; }
  const o = document.createElement("canvas"); o.width = tw; o.height = th; const g = o.getContext("2d", { willReadFrequently:true }); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high"; g.drawImage(cur, 0, 0, tw, th); return o;
}
export function adProcess(img, st){
  const mode = st.key === "auto" ? adBg(img) : st.key, keyed = adKeyOut(img, mode, st.tol), bb = adBBox(keyed);
  if(!bb) return { error:"找不到角色（整張圖都被當成背景）。請換成透明、洋紅或白色背景的圖，或調整去背容許值", mode };
  const cw = bb[2] - bb[0], ch = bb[3] - bb[1], S = ART_SZ, box = S - st.pad * 2, sc = Math.min(box / cw, box / ch), nw = Math.max(1, Math.round(cw * sc)), nh = Math.max(1, Math.round(ch * sc));
  const crop = document.createElement("canvas"); crop.width = cw; crop.height = ch; crop.getContext("2d").drawImage(keyed, bb[0], bb[1], cw, ch, 0, 0, cw, ch);
  const small = adShrink(crop, nw, nh), sx = small.getContext("2d", { willReadFrequently:true }), id = sx.getImageData(0, 0, nw, nh), d = id.data;
  for(let i = 0; i < d.length; i += 4){ const a = d[i + 3] / 255; if(a > .5){ if(a < 1){ d[i] = Math.min(255, d[i] / a); d[i + 1] = Math.min(255, d[i + 1] / a); d[i + 2] = Math.min(255, d[i + 2] / a); } d[i + 3] = 255; } else d[i + 3] = 0; }   // 還原預乘，邊緣不要半透明
  if(st.colors > 0) adQuant(d, st.colors);
  sx.putImageData(id, 0, 0);
  const out = document.createElement("canvas"); out.width = out.height = S; const g = out.getContext("2d", { willReadFrequently:true }); g.imageSmoothingEnabled = false;
  g.drawImage(small, Math.floor((S - nw) / 2), S - st.pad - nh);
  if(st.outline) adOutline(out);
  return { canvas:out, mode, box:[nw, nh] };
}
export function adQuant(d, n){   // 簡單的中位切割限色（預設關閉；開了會丟失藍眼睛這類小面積的顏色）
  const px = []; for(let i = 0; i < d.length; i += 4) if(d[i + 3]) px.push([d[i], d[i + 1], d[i + 2], i]);
  const boxes = [px]; while(boxes.length < n){ boxes.sort((a, b) => b.length - a.length); const bx = boxes.shift(); if(bx.length < 2){ boxes.push(bx); break; }
    const rg = [0, 1, 2].map(c => Math.max(...bx.map(p => p[c])) - Math.min(...bx.map(p => p[c]))), ch = rg.indexOf(Math.max(...rg)); bx.sort((a, b) => a[ch] - b[ch]); const m = bx.length >> 1; boxes.push(bx.slice(0, m), bx.slice(m)); }
  boxes.forEach(bx => { if(!bx.length) return; const avg = [0, 1, 2].map(c => Math.round(bx.reduce((a, p) => a + p[c], 0) / bx.length)); bx.forEach(p => { d[p[3]] = avg[0]; d[p[3] + 1] = avg[1]; d[p[3] + 2] = avg[2]; }); });
}
export function adOutline(c){   // 在角色外圍補一圈深色輪廓（預設關閉；原圖已經有輪廓的不需要）
  const g = c.getContext("2d", { willReadFrequently:true }), w = c.width, im = g.getImageData(0, 0, w, w), d = im.data, solid = (x, y) => x >= 0 && y >= 0 && x < w && y < w && d[(y * w + x) * 4 + 3] > 0, add = [];
  for(let y = 0; y < w; y++) for(let x = 0; x < w; x++){ if(solid(x, y)) continue; let r = 0, gg = 0, b = 0, n = 0; for(const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) if(solid(x + dx, y + dy)){ const i = ((y + dy) * w + x + dx) * 4; r += d[i]; gg += d[i + 1]; b += d[i + 2]; n++; } if(n) add.push([x, y, r / n * .38 + 3, gg / n * .38 + 2, b / n * .38 + 7]); }
  add.forEach(([x, y, r, gg, b]) => { const i = (y * w + x) * 4; d[i] = r; d[i + 1] = gg; d[i + 2] = b; d[i + 3] = 255; }); g.putImageData(im, 0, 0);
}

/* ---------- 面板 ---------- */
export async function adOpen(){
  if(!(await Cloud.checkAdmin())){ toast("你沒有開發者權限"); return; }   // 開啟的當下再問一次資料庫，不信任畫面上的狀態
  openSheet(sheetHd("立繪工具（開發者）") + `<p class="muted" style="line-height:1.6">選一個怪物、上傳 AI 生成的角色圖。工具會自動去背、裁切、縮成 48×48，並預覽所有形態。確認後按<b>「發布」</b>，所有玩家下次開遊戲就會看到，<b>不用再推 GitHub</b>。</p>
    <p class="muted" id="ad-warn" style="color:#d0453a;display:none"></p>
    <input class="io" id="ad-q" placeholder="搜尋怪物（名字或 id，例如 公子、ter-moonlord）" autocomplete="off" style="margin:8px 0 6px">
    <div id="ad-list" class="ad-list"></div>
    <div id="ad-work" style="display:none"></div>
    <div class="hd" style="margin-top:14px"><h2 style="font-size:17px">已有立繪（<span id="ad-n">0</span>）</h2></div><div id="ad-has" class="ad-has"></div>`);
  if(!Cloud.artOk){ const w = $("ad-warn"); w.style.display = ""; w.textContent = "立繪發布功能還沒啟用：請到 Supabase 執行 supabase/art.sql"; }
  $("ad-q").addEventListener("input", adList); adList(); adHas();
}
export function adList(){
  const q = I18N.norm(($("ad-q").value || "").trim().toLowerCase()), L = $("ad-list"); L.innerHTML = "";
  const list = (q ? M.filter(m => I18N.norm((m.n + m.id + m.g).toLowerCase()).includes(q)) : M.filter(m => m.k === "boss").slice(0, 12)).slice(0, 24);
  if(!list.length){ L.innerHTML = `<p class="muted" style="padding:6px 2px">找不到符合的怪物</p>`; return; }
  list.forEach(m => { const b = document.createElement("button"); b.type = "button"; b.className = "ad-it" + (AD.id === m.id ? " on" : ""); b.innerHTML = `<span class="rbadge ${m.r}">${m.r}</span><b>${esc(m.n)}</b><small>${esc(m.g)} · ${esc(m.id)}</small>${ART[m.id] ? `<i>${ART[m.id].from === "cloud" ? "雲端" : "已有"}</i>` : ""}`; b.addEventListener("click", () => adPick(m.id)); L.appendChild(b); });
}
export function adHas(){
  const ids = Object.keys(ART), box = $("ad-has"); $("ad-n").textContent = ids.length;
  box.innerHTML = ids.map(id => `<span class="ad-tag${ART[id].from === "cloud" ? " cloud" : ""}">${esc((MI[id] || {}).n || id)}${ART[id].from === "cloud" ? `<button type="button" data-id="${esc(id)}" aria-label="還原成原本的像素圖" title="還原成原本的像素圖">×</button>` : `<em title="這張放在專案的 assets/art/ 裡。重新發布一張就會改用雲端版本">檔案</em>`}</span>`).join("") || `<span class="muted">還沒有</span>`;
  box.querySelectorAll("button").forEach(b => b.addEventListener("click", () => adRestore(b.dataset.id)));
}
export async function adRestore(id){
  const nm = (MI[id] || {}).n || id; if(!confirm(`把「${nm}」還原成原本的像素圖？\n所有玩家下次開遊戲就會看到原本的樣子。`)) return;
  try{
    const r = await Cloud.artRemove(id);
    if(!r.ok){ toast(r.error === "not_admin" ? "你沒有開發者權限" : "還原失敗，請再試一次"); return; }
    delete ART[id]; SPR.clear(); SCACHE.clear(); adHas(); adList(); refresh(); toast(`已還原「${nm}」`);
    if(Cloud.artOk) loadArt();   // 如果專案的 art.json 裡還有同一隻，會自動改回去用檔案版
  }catch(e){ Cloud.noArt(e); toast("還原失敗：" + e.message); }
}
export function adPick(id){
  AD.id = id; adList(); const m = MI[id], w = $("ad-work"); w.style.display = "";
  w.innerHTML = `<div class="hd" style="margin-top:10px"><h2 style="font-size:17px">${esc(m.n)}</h2></div>
    <label class="ad-up"><input type="file" id="ad-file" accept="image/png,image/jpeg,image/webp" hidden><span>選擇圖片（PNG / JPG / WebP）</span></label>
    <div id="ad-opts" style="display:none"><div class="ad-row"><span>背景</span><select id="ad-key" class="sort"><option value="auto">自動偵測</option><option value="alpha">已經透明</option><option value="magenta">洋紅 #FF00FF</option><option value="white">白色</option></select></div>
      <div class="ad-row"><span>去背容許值 <b id="ad-tolv">70</b></span><input type="range" id="ad-tol" min="20" max="140" value="70"></div>
      <div class="ad-row"><label><input type="checkbox" id="ad-ol"> 補深色描邊</label><label><input type="checkbox" id="ad-q24"> 限 24 色</label></div>
      <p class="muted" style="font-size:12px">預設關閉描邊和限色：我實測這兩項會弄丟藍眼睛、發光的青色這類小面積的重要顏色。</p></div>
    <div id="ad-prev"></div>`;
  $("ad-file").addEventListener("change", ev => { const f = ev.target.files[0]; if(!f) return; if(f.size > 12e6){ toast("圖片太大（超過 12 MB）"); return; } const im = new Image(); im.onload = () => { AD.src = im; $("ad-opts").style.display = ""; adRun(); }; im.onerror = () => toast("讀不到這張圖，請換 PNG 或 JPG"); im.src = URL.createObjectURL(f); });
  const upd = () => { AD.st.key = $("ad-key").value; AD.st.tol = +$("ad-tol").value; AD.st.outline = $("ad-ol").checked; AD.st.colors = $("ad-q24").checked ? 24 : 0; $("ad-tolv").textContent = AD.st.tol; adRun(); };
  ["ad-key", "ad-tol", "ad-ol", "ad-q24"].forEach(i => $(i).addEventListener("input", upd));
}
export function adRun(){
  const p = $("ad-prev"); if(!AD.src) return; const r = adProcess(AD.src, AD.st);
  if(r.error){ p.innerHTML = `<p class="muted" style="color:#d0453a">${esc(r.error)}</p>`; AD.out = null; return; }
  AD.out = r.canvas; const m = MI[AD.id];
  p.innerHTML = `<p class="muted" style="margin:8px 0 4px">處理結果（48×48，背景判斷：${{ alpha:"已透明", magenta:"洋紅", white:"白色", none:"不處理" }[r.mode]}，角色 ${r.box[0]}×${r.box[1]}）</p>
    <div class="ad-cmp"><canvas id="ad-a" width="48" height="48"></canvas><canvas id="ad-b" width="48" height="48"></canvas><canvas id="ad-c" width="48" height="48"></canvas></div>
    <p class="muted" style="font-size:11px;margin:2px 0 8px">深色底 · 淺色底 · 遊戲裡的實際大小（約 100 像素）</p>
    <div class="hd" style="margin-top:8px"><h2 style="font-size:15px">卡面與形態預覽</h2></div><div id="ad-forms" class="ad-forms"></div>
    <div class="acts"><button class="pbtn gold" type="button" id="ad-save">發布「${esc(m.n)}」</button></div><p class="muted" id="ad-st" style="text-align:center;min-height:20px" aria-live="polite"></p>`;
  const draw = (id, bg) => { const c = $(id), g = c.getContext("2d"); g.fillStyle = bg; g.fillRect(0, 0, 48, 48); g.drawImage(AD.out, 0, 0); };
  draw("ad-a", "#2a2433"); draw("ad-b", "#f3efe6"); draw("ad-c", "#8fd3ff");
  // 卡面與形態：暫時把這張圖當成該怪物的立繪，用遊戲自己的畫法預覽
  const prev = ART[m.id], tmp = new Image(); tmp.onload = () => {
    ART[m.id] = { src:tmp.src, img:tmp }; SPR.clear(); SCACHE.clear(); const box = $("ad-forms"); if(!box) return; box.innerHTML = "";
    m.forms.forEach(f => { const w = document.createElement("div"); w.className = "ad-f"; const cv = scene({ m:m.id, v:f.v.id, sd:77, no:"1" }, false); w.appendChild(cv); w.insertAdjacentHTML("beforeend", `<small>${esc(f.v.label)}</small>`); box.appendChild(w); });
    if(prev) ART[m.id] = prev; else delete ART[m.id]; SPR.clear(); SCACHE.clear();   // 預覽完就還原，沒下載發布之前不影響遊戲
  };
  tmp.src = AD.out.toDataURL("image/png");
  $("ad-save").addEventListener("click", () => adSave(m));
}
/* 發布：① 上傳 PNG 到儲存桶 ② 登記到清單 ③ 立刻在自己這邊生效。每一步失敗都有明確提示，不會留下半套 */
export let AD_BUSY = false;
export async function adSave(m){
  if(!AD.out || AD_BUSY) return; AD_BUSY = true; const btn = $("ad-save"), st = $("ad-st"); btn.disabled = true;
  const say = t => { if($("ad-st")) $("ad-st").textContent = t; };
  try{
    if(!(await Cloud.checkAdmin())) throw new Error("你沒有開發者權限");
    if(!Cloud.artOk) throw new Error("立繪發布功能還沒啟用，請先執行 supabase/art.sql");
    const blob = await new Promise(res => AD.out.toBlob(res, "image/png")); if(!blob) throw new Error("產生圖片失敗");
    if(blob.size > 61440) throw new Error(`圖片 ${Math.round(blob.size / 1024)} KB，超過上限 60 KB`);
    const file = m.id + ".png";
    say("上傳中…"); await Cloud.artUpload(file, blob);
    say("發布中…"); const r = await Cloud.artPublish(m.id, file);
    if(!r.ok) throw new Error({ not_admin:"你沒有開發者權限", no_file:"圖片沒有上傳成功，請再試一次", bad_id:"怪物 id 不正確", bad_file:"檔名不正確" }[r.error] || "發布失敗");
    ART[m.id] = { src:Cloud.artUrl(file, r.ver), from:"cloud" }; SPR.clear(); SCACHE.clear();
    SFX.coin(); toast(`已發布「${m.n}」（第 ${r.ver} 版），玩家下次開遊戲就會看到`); say(`✓ 已發布（第 ${r.ver} 版）`); adHas(); adList(); refresh();
  }catch(e){ Cloud.noArt(e); say("✗ " + e.message); toast("發布失敗：" + e.message); }
  AD_BUSY = false; if($("ad-save")) $("ad-save").disabled = false;
}
export function adDownload(name, blob){ const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); }
