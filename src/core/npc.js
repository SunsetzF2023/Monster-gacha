import { LV_CAP, XP, baseRates, cardFrom, pickForm, poolOf, xpNeed } from "./gacha.js";
import { ORDER, ce, rIdx } from "./catalog.js";
import { hnum, rng } from "./util.js";
import { PACKS } from "../data/registry.js";
import { info } from "./stats.js";

/* =========================================================
   人機召喚師（NPC）
   讓榜單和對戰不會冷清。NPC 沒有存在資料庫裡，全部由「現在的時間」算出來：
   ・每個 NPC 有固定的出生時間和個性，等級、勝場、陣容都是時間的函數 → 每個人看到的都一樣，不用同步
   ・成長速度比認真玩的真人慢（看最下面的 NPC_PACE），真人可以超車
   ・陣容是用「開了多少包」照真實機率算出來的，所以 Lv100 的 NPC 打起來就像 Lv100 的玩家
   ・NPC 在榜單上會標示「人機」，不會冒充真人
   ========================================================= */
export const NPC_COUNT = 40;
export const NPC_EPOCH = Date.UTC(2026, 11, 28, 16, 0, 0);      // 基準時間（上線當天）：所有 NPC 的年齡都從這裡算起
export const NPC_PACE = 1;                           // 成長速度倍率：想讓 NPC 練得更快／更慢，改這個（0.5 = 慢一半）
export const NPC_SHOW_TAG = false;                   // 要不要在榜單上顯示「人機」小標籤：false = 不顯示（預設，維持沉浸感）；想標示時改成 true
export const NPC_TAG = "人機";

/* ---------- 名字：模仿真人網名（預設名、拼音、英文、廣東話、迷因、火星文……） ---------- */
export const NPC_NAMES = (function(){
  const P = (r, a) => a[Math.floor(r() * a.length)];
  const digits = (r, n) => { let s = ""; for(let i = 0; i < n; i++) s += Math.floor(r() * 10); return s; };
  const year = r => P(r, ["98","99","00","01","02","03","04","05","1998","1999","2000","2001","2002","2003"]);

  const meme = ["八級大狂風","路過的大叔","今晚吃雞","下雨天的貓","隔壁的阿強","月下孤狼","暗夜之王","終極幻影","愛吃辣條的小明","沒有名字","昨天的我","打工人","社畜一枚","熬夜冠軍","退堂鼓表演家","一隻魚","大魔王的小跟班","我不是藥神","寶可夢訓練家","吃貨本貨","鹹魚翻身","菜雞互啄","快樂小狗","啃老族","夜貓子","南極企鵝","地鐵小王子","廢物點心","路邊一條","摸魚達人","放學別走","咖啡續命","宇宙第一帥","電量不足","正在輸入中","別問我是誰","佛系玩家","歐皇附體","非酋本酋","肝帝","氪金戰士","純路人","不愛說話的哥們","風中凌亂","冷酷無情的我","笑看風雲","半夢半醒","還沒睡醒","午夜場","小透明","陌路人","打醬油的","香港仔","旺角街頭","深水埗少年","元朗老友","九龍城之王","茶餐廳常客","凍檸茶走甜","奶茶不加糖","豬扒包","菠蘿油","雞蛋仔","港式奶茶","阿婆的雞","食飯未","唔該晒","邊個叫我","咩事呀","得閒飲茶","瞓覺先","收工喇","大佬","細路","老豆","爛gag王","聽日再玩","一定要贏","只想贏你","手滑了","差一點就贏","擺爛中","躺平","不想努力了","努力就會輸","別惹我","求放過","救命啊","我先走一步","最後一把","再來一局","哈哈哈哈哈","嗯嗯","。","…","？？？","Orz","QAQ","0v0","owo","XD"];
  const adj = ["快樂的","憂鬱的","孤獨的","暴躁的","佛系的","無敵的","路過的","迷路的","愛睡覺的","愛吃辣的","不想上班的","熬夜的","失眠的","傲嬌的","呆萌的","冷酷的","普通的","有點帥的","超強的","弱小的","無聊的","隱形的","認真的","偷懶的"];
  const noun = ["小貓","小狗","企鵝","熊貓","兔子","狐狸","老虎","史萊姆","苦力怕","小怪獸","大叔","少年","旅人","廚子","學生","騎士","法師","劍客","路人","咸魚","章魚","海豚","烏龜","麻雀","白菜","饅頭","布丁","薯條","汽水","泡麵"];
  const food = ["辣條","薯片","珍珠奶茶","燒賣","叉燒包","雞蛋仔","魚蛋","咖喱魚蛋","西多士","菠蘿包","烤腸","炸雞","火鍋","壽司","漢堡","泡麵","布丁","芒果","榴槤"];
  const pin = ["xiaoming","laowang","dage","afei","achan","ahlam","kaka","bobo","mimi","lele","tiantian","haha","dudu","momo","yoyo","kiki","coco","nono","tintin","wawa","siu","chun","hei","ming","long","fung","chi","wai","kit","kam","sam","ken","jay","joe","tom","ben","ray","max","leo","tim","sky","moon","star","wind","fire","ice","dark","cool","pro","noob","king","boss"];
  const eng = ["Kevin","Jason","Terry","Eric","Peter","Jacky","Andy","Ivan","Alex","Ryan","Sam","Tony","Cindy","Mandy","Winnie","Sandy","Vivian","Joey","Kelly","Amy","Jimmy","Danny","Chris","Ben","Leo","Max","Zoe","Ella","Nick","Ken","Kit","Fiona","Candy","Emily","Gary"];
  const hk = ["肥仔","阿Ben","阿Ken","阿杰","阿俊","阿欣","阿芳","阿山","阿龍","阿強","阿輝","阿蘭","阿珍","細佬","大衛","小薇","港仔","波仔","蛋撻","飛仔","豬仔","狗仔","貓仔","熊仔"];
  const suffix = ["仔","哥","姐","叔","嬸","君","醬","桑","兄","弟","妹","姨"];
  const sym = [["★","★"],["☆","☆"],["♥","♥"],["~","~"],["゛",""],["ζ","ζ"],["〆",""],["≈","≈"],["✿","✿"],["♪",""],["ღ","ღ"],["彡",""]];
  const lone = ["qwer","asdf","zxcv","abcd","test","user","admin2","player","gamer","noob","pro","god","lol","wtf","omg","ggwp","yolo","zzz","fff","aaa","hhh","666","888","1234","0000"];
  const xx = ["DarkLord","ShadowKing","NightWolf","IceDragon","FireStorm","MoonLight","StarDust","BlueSky","RedFox","BlackCat","WhiteTiger","LoneWolf","ProGamer","NoobMaster","PixelHero","SleepyCat","CoolBoy","LazyPanda","MrBean"];

  const styles = [
    [14, r => "玩家" + digits(r, 4)],                                   // 預設名
    [4,  r => "冒險者" + digits(r, 4)],                                 // 遊戲預設名
    [12, r => P(r, meme) + (r() < .3 ? digits(r, P(r, [1, 2, 2, 3])) : "")],      // 迷因
    [6,  r => P(r, meme) + (r() < .7 ? P(r, ["_", "", "丶", "~"]) + digits(r, P(r, [2, 2, 3, 4])) : "")],
    [7,  r => P(r, pin) + (r() < .5 ? "_" : "") + (r() < .6 ? digits(r, P(r, [2, 3, 4])) : year(r))],
    [7,  r => P(r, eng) + (r() < .5 ? "_" : "") + (r() < .5 ? P(r, eng).slice(0, 3).toLowerCase() : digits(r, P(r, [2, 4])))],
    [4,  r => P(r, eng).toLowerCase() + digits(r, P(r, [2, 3, 4, 6]))],
    [6,  r => P(r, hk) + (r() < .55 ? digits(r, P(r, [1, 2, 2, 3, 4])) : "")],
    [4,  r => P(r, ["阿","小","老","大"]) + P(r, ["明","華","強","偉","芳","麗","傑","俊","欣","鳳","龍","輝","仔","豪"]) + (r() < .35 ? P(r, suffix) : r() < .4 ? digits(r, P(r, [2, 3])) : "")],
    [6,  r => P(r, adj) + P(r, noun)],
    [4,  r => "愛吃" + P(r, food) + "的" + P(r, noun)],
    [3,  r => P(r, ["我是","我愛","我不是","別叫我","叫我"]) + P(r, ["大佬","大神","路人","廢物","菜鳥","高手","歐皇","非酋","咸魚","小明","阿水"])],
    [4,  r => { const s = P(r, sym), t = P(r, [...noun, ...adj.map(a => a.slice(0, -1)), "小豬", "喵喵", "汪汪", "寶貝", "天使", "惡魔", "孤獨", "憂傷", "殺手", "王者"]); return s[0] + t + s[1]; }],
    [3,  r => P(r, lone) + (r() < .6 ? digits(r, P(r, [2, 3, 4])) : "")],
    [4,  r => "xX_" + P(r, xx) + "_Xx"],
    [3,  r => P(r, xx) + (r() < .5 ? digits(r, 2) : "")],
    [3,  r => P(r, noun) + "の" + P(r, ["憂傷","日常","夢想","煩惱","寶藏","秘密","故事"])],
    [2,  r => P(r, ["Mr.","Miss ","小","大","Dr."]) + P(r, eng)],
    [2,  r => digits(r, P(r, [5, 6, 8, 9])) ]                           // 純數字（像 QQ 號）
  ];
  const total = styles.reduce((a, s) => a + s[0], 0);
  return function(r){
    let x = r() * total; for(const [w, f] of styles){ if((x -= w) < 0) return f(r).slice(0, 16); }
    return "玩家" + digits(r, 4);
  };
})();

/* ---------- 個性：決定成長速度、作息、玩法 ---------- */
export const NPC_TYPES = [
  // n 名稱 | pk 每個活躍小時開幾包 | act 平均上線比例 | duel 每個活躍小時打幾場 | wr 基礎勝率 | peak 最活躍的香港時間 | week 週末加成（0~1）
  { n:"肝帝",   pk:16, act:.55, duel:6, wr:.62, peak:23, week:.1 },
  { n:"上班族", pk:9,  act:.30, duel:3, wr:.55, peak:22, week:.2 },
  { n:"學生",   pk:10, act:.38, duel:4, wr:.54, peak:20, week:.6 },
  { n:"夜貓",   pk:11, act:.42, duel:4, wr:.56, peak:2,  week:.3 },
  { n:"佛系",   pk:5,  act:.22, duel:2, wr:.48, peak:21, week:.3 },
  { n:"週末戰士", pk:12, act:.20, duel:5, wr:.58, peak:15, week:.95 },
  { n:"新手",   pk:6,  act:.30, duel:2, wr:.45, peak:19, week:.4 }
];
export const NPC_TYPE_W = [10, 22, 22, 14, 16, 8, 8];

/* ---------- 工具：可重現的亂數與等級換算 ---------- */
export const npcSlot = () => Math.floor(Date.now() / 300000);        // 每 5 分鐘一格（榜單刷新的節奏）
export let LVP = null;   // LVP[l] = 升到 l 級總共大約要開幾包
export function lvPacks(){
  if(LVP) return LVP;
  LVP = [0, 0]; let acc = 0;
  for(let l = 1; l < LV_CAP; l++){
    const r = baseRates(l); let per = 0; for(const k of ORDER) per += (r[k] || 0) / 100 * XP[k]; per *= 3;
    const need = xpNeed(l), reward = 1.7;                      // 升級平均會送約 1.7 包
    acc += Math.max(.15, need / per - reward); LVP.push(acc);
  }
  return LVP;
}
export function lvFromPacks(p){ const t = lvPacks(); let lo = 1, hi = t.length - 1; while(lo < hi){ const m = (lo + hi + 1) >> 1; if(t[m] <= p) lo = m; else hi = m - 1; } return lo; }
export function packsFromLv(l){ return lvPacks()[Math.max(1, Math.min(l, LV_CAP))] || 0; }

/* 40 個 NPC 的名字依序產生，遇到重複就換一個（真人榜單上不太會有兩個一模一樣的名字） */
export let NPC_NAME_LIST = null;
export function npcNameList(){
  if(NPC_NAME_LIST) return NPC_NAME_LIST;
  const used = new Set(), out = [];
  for(let i = 0; i < NPC_COUNT; i++){ let nm, k = 0; do{ nm = NPC_NAMES(rng(hnum("npc-name-" + i + "-" + k++))); }while(used.has(nm.toLowerCase()) && k < 30); used.add(nm.toLowerCase()); out.push(nm); }
  return NPC_NAME_LIST = out;
}

/* ---------- 一個 NPC 的資料（只和 id 有關，固定不變） ---------- */
export const NPC_CACHE = {};
export function npcBase(i){
  if(NPC_CACHE[i]) return NPC_CACHE[i];
  const seed = hnum("npc-v1-" + i), r = rng(seed);
  let x = r() * NPC_TYPE_W.reduce((a, b) => a + b, 0), ti = 0; for(; ti < NPC_TYPES.length - 1; ti++){ if((x -= NPC_TYPE_W[ti]) < 0) break; }
  const T = NPC_TYPES[ti], age0 = 3 + r() * 117;                // 基準時間（上線當天）時，已經玩了 3 ~ 120 小時
  const nm = npcNameList()[i], skill = .85 + r() * .3;
  return NPC_CACHE[i] = { i, seed, T, name:nm, age0, skill, phase:r() * 6.28, born:NPC_EPOCH - age0 * 3600000 };
}
/* 累計「活躍小時數」：有日夜節奏（香港時間的高峰時段成長比較快）和週末加成；導數永遠為正，所以只增不減 */
export function npcActiveHours(n, t = Date.now()){
  const D = 6.2832 / 24, W = 6.2832 / 168, T = n.T, x = t / 3600000, x0 = n.born / 3600000;
  const day = x => Math.sin(D * (x + 8 - T.peak)), week = x => Math.sin(W * (x - 55));   // 55 = 星期六香港時間下午 3 點（距 1970 年 1 月 1 日的小時數 mod 168）
  return Math.max(0, T.act * ((x - x0) + 2 * (day(x) - day(x0)) + T.week * 8 * (week(x) - week(x0))));
}
export function npcState(i, t = Date.now()){
  const n = npcBase(i), H = npcActiveHours(n, t), T = n.T;
  const packs = H * T.pk * n.skill * NPC_PACE, lv = Math.min(LV_CAP, lvFromPacks(packs));
  const duels = H * T.duel * NPC_PACE, wr = Math.min(.8, Math.max(.3, T.wr * n.skill - .05 + Math.min(.12, lv / 1500)));
  const wins = Math.floor(duels * wr * .9), losses = Math.floor(duels * (1 - wr) * .9);
  return { n, lv, packs, wins, losses };
}

/* ---------- 陣容：用「開了多少包」照真實機率算，之後不隨時間亂跳 ---------- */
export const NPC_TEAM = {};
export function npcRates(lv){ return baseRates(lv); }
export function drawR(rates, u){ let x = u * ORDER.reduce((a, k) => a + rates[k], 0); for(const k of ORDER){ if((x -= rates[k]) < 0) return k; } return "N"; }
export function npcTeam(i, lv){
  const key = i + ":" + lv; if(NPC_TEAM[key]) return NPC_TEAM[key];
  const n = npcBase(i), packs = Math.max(2, Math.round(packsFromLv(lv) + 2)), total = Math.min(900, packs * 3), start = Math.max(0, packs * 3 - total);
  const cache = {}, cand = [];
  for(let j = 0; j < total; j++){
    const idx = start + j, lvj = Math.min(lv, lvFromPacks(idx / 3));
    const rates = cache[lvj] || (cache[lvj] = npcRates(lvj)), rr = rng(hnum(n.seed + ":c" + idx)); rr(); rr(); rr();   // 丟掉前幾個輸出：相鄰種子的頭幾個值彼此有關聯，會讓稀有度偏差
    cand.push({ idx, rar:drawR(rates, rr()), rr });
  }
  cand.sort((a, b) => rIdx(b.rar) - rIdx(a.rar) || b.idx - a.idx);
  const out = cand.slice(0, 14).map(c => {
    const pool = poolOf("basic"); let t = rIdx(c.rar), list = pool[ORDER[t]];
    for(let d = 1; !list.length && d < 8; d++) list = pool[ORDER[t - d]] || pool[ORDER[t + d]] || [];
    const m = list[Math.floor(c.rr() * list.length)], e = pickForm(PACKS.basic, m, c.rr);
    return cardFrom(m.id, e.v.id, hnum(n.seed + ":s" + c.idx));
  }).sort((a, b) => info(b).pw - info(a).pw);
  const team = out.slice(0, 3);
  if(Object.keys(NPC_TEAM).length > 400) for(const k in NPC_TEAM) delete NPC_TEAM[k];
  return NPC_TEAM[key] = team;
}

/* ---------- 在線作息：用 5 分鐘一格的偽隨機判斷，高峰時段比較容易在線 ---------- */
export function npcOnlineAt(n, slot){
  const t = slot * 300000, hk = ((new Date(t).getUTCHours() + 8) % 24) + new Date(t).getUTCMinutes() / 60, d = Math.min(Math.abs(hk - n.T.peak), 24 - Math.abs(hk - n.T.peak));
  const wk = [0, 6].includes(new Date(t + 8 * 3600000).getUTCDay()) ? 1 + n.T.week * .8 : 1;
  const p = Math.min(.92, Math.max(.03, (.62 * Math.exp(-d * d / 24) + .05) * (n.T.act / .35) * wk));
  return rng(hnum(n.seed + ":o" + slot))() < p;
}
export function npcSeenAgo(n){
  const slot = npcSlot();
  if(npcOnlineAt(n, slot)) return 5 + Math.floor(rng(hnum(n.seed + ":x" + slot))() * 80);
  for(let k = 1; k <= 288; k++){ if(npcOnlineAt(n, slot - k)) return k * 300 + Math.floor(rng(hnum(n.seed + ":y" + slot))() * 120); }
  return 86400 * 2;
}

/* ---------- 給介面用：現在所有 NPC 的榜單資料 ---------- */
export function npcRoster(){
  const out = [];
  for(let i = 0; i < NPC_COUNT; i++){
    const s = npcState(i), team = npcTeam(i, s.lv), best = team.length ? ce(team.reduce((a, c) => info(c).pw > info(a).pw ? c : a)) : null;
    out.push({ npc:true, id:"npc" + i, name:s.n.name, lv:s.lv, wins:s.wins, losses:s.losses, seen_ago:npcSeenAgo(s.n), team, avatar:best ? best.key : "dq-slime|base", type:s.n.T.n });
  }
  return out;
}
