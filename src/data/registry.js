/* =========================================================
   資料登記處
   其他資料檔都透過這裡的函式把內容「登記」進遊戲
   ========================================================= */
export const GAMES = {};      // 遊戲：名稱 → { s 場景, p 地點 }
export const TPL = {};        // 像素模板
export const ACC = {};        // 配件（皇冠、路障、翅膀……）
export const MONSTERS = [];   // 全部怪物（物種）
export const VARIANTS = [];   // 形態
export const PACKS = {};      // 卡包
export const GROUPS = [];     // 怪物組合

export function addSprites(obj){ Object.assign(TPL, obj); }
export function addAccessories(obj){ Object.assign(ACC, obj); }
export function addVariants(list){ VARIANTS.push(...list); }
export function addPacks(obj){ Object.assign(PACKS, obj); }
export function addGroups(list){ GROUPS.push(...list); }
/* 替「已經存在的遊戲」再加一批怪物（不會動到遊戲本身的設定） */
export function addMonsters(game, list){ list.forEach(m => { m.g = game; MONSTERS.push(m); }); }

/* 新增一款遊戲（連同它的怪物和組合）
   addGame("遊戲名稱", { scene:"場景", place:"預設地點", monsters:[...], groups:[...] }) */
export function addGame(name, cfg){
  GAMES[name] = { s: cfg.scene || "field", p: cfg.place || "" };
  (cfg.monsters || []).forEach(m => { m.g = name; MONSTERS.push(m); });
  (cfg.groups || []).forEach(g => GROUPS.push(g));
}
