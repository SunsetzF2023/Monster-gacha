import { info } from "../core/stats.js";
import { ce } from "../core/catalog.js";
import { TRAITS } from "./flavor.js";

/* =========================================================
   戰鬥技能資料
   每張卡有 4 個技能：
     ① 普攻        所有怪物都有，不限次數
     ② 物種技      由怪物的「外形」決定（史萊姆彈跳、龍噴火、鳥俯衝……）
     ③ 形態技      由卡片的「形態」決定（暗影暗襲、水晶護盾、巨型重壓……）；普通形態用屬性系的基礎技
     ④ 必殺        由卡片最強的「天賦」決定，一場戰鬥只能用 1 次
   戰鬥用「AP（能量點）」：每張卡開場 3 點、上限 6 點，每回合回 1 點；普攻不花點數還會多回 1 點。
   物種技花 1 點、形態技花 2 點、必殺花 4 點，而且必殺一場只能用 1 次。
   想新增或修改技能：照下面的格式加一行就行，說明文字會自動從效果產生，不用手寫。
   ========================================================= */

/* 對外公開的表（其餘的簡寫都包在下面的封閉區塊裡，不會和別的檔案撞名） */
export const SKILLS = {}, SPECIES_SKILL = {}, ULT_BY_TALENT = {};
(function(){
/* ---------- 效果的簡寫 ----------
   D(倍率, 選項)      傷害。選項：st 'atk'物理(預設)/'mag'魔法、hits 連擊數、pierce 無視防禦比例、drain 吸血比例、crit 必定暴擊
   H(比例)            回復（最大血量的比例）
   SH(比例, 回合)     護盾（最大血量的比例）
   B(屬性, 比例, 回合) 增益；DB 是減益。屬性：atk 攻擊 / def 防禦 / mag 魔力 / spd 速度 / luck 運氣
   ST(機率, 回合)     暈眩（無法行動）
   DOT(種類, 比例, 回合) 持續傷害：burn 灼燒 / poison 中毒（每回合損失最大血量的比例）
   DG(次數)           迴避接下來的 N 次攻擊
   SELF(比例)         自損（最大血量的比例，不會致死）
   選項 on:'self'     這個效果作用在自己身上（不管技能的目標是誰） */
const D = (p, o) => Object.assign({ k:"dmg", p }, o);
const H = (p, o) => Object.assign({ k:"heal", p }, o);
const SH = (p, r = 3, o) => Object.assign({ k:"shield", p, r }, o);
const B = (s, p, r = 3, o) => Object.assign({ k:"buff", s, p, r }, o);
const DB = (s, p, r = 3, o) => Object.assign({ k:"debuff", s, p, r }, o);
const ST = (c, r = 1, o) => Object.assign({ k:"stun", c, r }, o);
const DOT = (t, p, r = 3, o) => Object.assign({ k:"dot", t, p, r }, o);
const DG = (n, o) => Object.assign({ k:"dodge", n }, o);
const SELF = p => ({ k:"selfhit", p });
const SELFON = { on:"self" };

/* 目標：foe 單一敵人（AI 會挑最合適的）/ foeLow 血最少的敵人 / foes 全體敵人 / self 自己 / ally 血最少的隊友 / allies 全體隊友 */
/* 技能的 AP 消耗：預設依分類決定（在下面加 cat 欄位），也可以在個別技能的選項裡寫 cost 覆蓋 */
const AP_COST = { basic:0, species:1, variant:2, ult:4 };
let SK_CAT = "species";
function sk(id, n, _oldUses, tgt, fx, o){
  const s = Object.assign({ id, n, tgt, fx, cat:SK_CAT }, o);
  if(s.cost === undefined) s.cost = AP_COST[s.basic ? "basic" : s.ult ? "ult" : s.cat];
  s.uses = s.ult ? 1 : Infinity;      // 只有必殺有「一場一次」的限制
  SKILLS[id] = s;
}

/* ---------- ① 普攻 ---------- */
sk("basic", "普攻", Infinity, "foe", [D(1)], { basic:1, cat:"basic" });

/* ---------- ② 物種技（依外形） ---------- */
sk("bounce", "彈跳連擊", 3, "foe", [D(.9, { hits:2 })]);
sk("royal",  "王者重壓", 3, "foe", [D(1.6), ST(.3)]);
sk("charge", "蠻牛衝撞", 3, "foe", [D(1.8)]);
sk("dive",   "俯衝",     3, "foe", [D(1.6, { pierce:.3 }), DG(1, SELFON)]);
sk("bite",   "啃咬",     3, "foe", [D(1.4, { drain:.35 })]);
sk("stomp",  "大地踐踏", 2, "foes", [D(1), DB("def", .25, 3)]);
sk("blast",  "自爆衝擊", 2, "foes", [D(1.3, { st:"mag" }), SELF(.25)]);
sk("flame",  "噴火",     3, "foe", [D(1.5, { st:"mag" }), DOT("burn", .05, 3)]);
sk("shoot",  "精準射擊", 4, "foe", [D(1.5, { pierce:.5 })]);
sk("sneak",  "偷襲",     3, "foeLow", [D(1.6)]);
sk("bone",   "骨刺",     3, "foe", [D(1.6, { pierce:.5 })]);
sk("flurry", "連環拳",   3, "foe", [D(.6, { hits:3 })]);
sk("sweep",  "橫掃",     3, "foes", [D(.85)]);
sk("haunt",  "幽魂纏繞", 3, "foe", [D(1.1, { st:"mag" }), DB("atk", .25, 3)]);
sk("sting",  "毒刺",     3, "foe", [D(.9), DOT("poison", .05, 4)]);
sk("roar",   "咆哮",     3, "foe", [D(1), B("atk", .3, 3, SELFON)]);
sk("shell",  "縮殼防禦", 3, "self", [SH(.3, 3), B("def", .3, 3)]);
sk("spark",  "電擊",     3, "foe", [D(1.5, { st:"mag" }), ST(.3)]);
sk("feast",  "狼吞虎嚥", 2, "self", [H(.25)]);
sk("trick",  "幻惑舞",   3, "foe", [D(1, { st:"mag" }), DB("def", .25, 3), DB("atk", .15, 3)]);
sk("sp_atk", "蠻力猛擊", 3, "foe", [D(1.7)]);
sk("sp_spd", "疾走連擊", 3, "foe", [D(.8, { hits:2, pierce:.2 })]);
sk("sp_mag", "靈能彈",   3, "foe", [D(1.7, { st:"mag" })]);

/* 外形 → 物種技（找不到就依屬性系：力 sp_atk / 敏 sp_spd / 智 sp_mag） */
Object.assign(SPECIES_SKILL, {
  blob:"bounce", kingblob:"royal", pig:"charge", bird:"dive", zombie:"bite", big:"stomp", creeper:"blast", dragon:"flame",
  marine:"shoot", goblin:"sneak", crew:"sneak", skel:"bone", monkey:"flurry", bunny:"bounce", fish:"sweep", eye:"haunt",
  bat:"bite", bee:"sting", worm:"sweep", ghost:"haunt", frog:"bounce", butterfly:"trick", lord:"royal", plant:"feast",
  mimic:"bite", hood:"haunt", chest:"shell", cat:"flurry", tallcat:"sweep", legcat:"charge", panda:"roar", tiger:"roar",
  pika:"spark", belly:"feast", robot:"shoot", spider:"sting", ghast:"haunt", chicken:"dive", quad:"charge", turtle:"shell",
  mantis:"bone", peacock:"trick", hili:"sneak", human:"sp_atk", serpent:"sting", tall:"haunt", cube:"bounce", wither:"haunt"
});

/* ---------- ③ 形態技（依形態）；普通形態用「屬性系基礎技」 ---------- */
SK_CAT = "variant";
sk("st_atk", "重擊",     3, "foe", [D(1.5)]);
sk("st_spd", "疾襲",     3, "foe", [D(.7, { hits:2 }), DG(1, SELFON)]);
sk("st_mag", "魔彈",     3, "foe", [D(1.5, { st:"mag" })]);
sk("v_mini",    "靈巧閃避", 2, "self", [DG(2), B("spd", .2, 3)]);
sk("v_giant",   "巨力重壓", 2, "foe", [D(1.8), ST(.25)]);
sk("v_shiny",   "幸運閃光", 2, "self", [B("atk", .2, 3), B("luck", 80, 3)]);
sk("v_shadow",  "暗襲",     2, "foe", [D(1.7, { pierce:.5 }), DG(1, SELFON)]);
sk("v_ancient", "遠古威壓", 2, "foes", [D(.9), DB("atk", .25, 3), DB("def", .2, 3)]);
sk("v_crystal", "水晶護盾", 2, "self", [SH(.3, 3)]);
sk("v_gold",    "黃金護體", 2, "self", [SH(.25, 3), B("def", .25, 3)]);
sk("v_cosmic",  "星辰墜落", 2, "foes", [D(1.4, { st:"mag" })]);
sk("v_red",     "怒火",     2, "self", [B("atk", .3, 3)]);
sk("v_blue",    "寧靜",     2, "self", [B("mag", .3, 3)]);
sk("v_green",   "回春",     2, "self", [H(.25)]);
sk("v_amber",   "堅韌",     2, "self", [B("def", .4, 3)]);
sk("v_violet",  "幻惑",     2, "foe", [ST(.5, 1), DB("atk", .2, 3)]);
sk("v_pink",    "魅惑",     2, "foe", [DB("atk", .3, 3)]);
sk("v_orange",  "熱情",     2, "self", [B("spd", .4, 3), B("atk", .15, 3)]);
sk("v_cyan",    "疾風",     2, "self", [DG(2), B("spd", .3, 3)]);
sk("v_white",   "聖光",     2, "ally", [H(.3)]);
sk("v_black",   "暗影",     2, "foe", [D(1.5, { st:"mag", pierce:.5 })]);
sk("v_fire",    "烈焰",     2, "foe", [D(1.4, { st:"mag" }), DOT("burn", .06, 3)]);
sk("v_frost",   "寒霜",     2, "foe", [D(1.2, { st:"mag" }), ST(.4)]);
sk("v_thunder", "雷擊",     2, "foe", [D(1.6, { st:"mag", pierce:.3 }), ST(.25)]);
sk("v_toxic",   "毒霧",     2, "foes", [DOT("poison", .04, 3)]);
sk("v_metal",   "鋼化",     2, "self", [SH(.25, 3), B("def", .4, 3)]);

/* ---------- ④ 必殺（依最強的天賦）：一場只能用 1 次 ---------- */
SK_CAT = "ult";
function ult(id, n, tgt, fx){ sk(id, n, 1, tgt, fx, { ult:1 }); }
ult("u_atk",   "全力一擊",   "foe",  [D(2.8, { pierce:.3 })]);
ult("u_spd",   "疾風連斬",   "foe",  [D(1, { hits:3 }), DG(1, SELFON)]);
ult("u_mag",   "奧術爆發",   "foe",  [D(2.8, { st:"mag" })]);
Object.assign(ULT_BY_TALENT, {
  "吸血":"u_vamp", "噴火":"u_fire", "冰凍吐息":"u_ice", "劇毒":"u_poison", "再生":"u_regen", "不死":"u_undead", "瞬移":"u_blink",
  "劇烈爆炸":"u_boom", "狂暴":"u_rage", "鋼鐵皮膚":"u_steel", "群體指揮":"u_command", "召喚":"u_summon", "精神控制":"u_mind",
  "元素操控":"u_element", "時間感知":"u_time", "天災":"u_disaster", "億中無一":"u_one", "吞噬星辰":"u_devour", "命運改寫":"u_fate",
  "創世":"u_create", "金光閃閃":"u_gold", "龍威":"u_dragon", "幻影分身":"u_phantom", "時空裂隙":"u_rift", "萬物共鳴":"u_resonate",
  "星河奔流":"u_galaxy", "輪迴":"u_samsara", "終焉":"u_end", "開天闢地":"u_genesis", "飛行":"u_sky", "尖叫":"u_scream",
  "隱身":"u_assassin", "分裂":"u_split", "鐵頭":"u_ironhead", "囤積":"u_hoard", "偽裝":"u_ambush",
  "心靈感應":"u_telepathy", "彈跳":"u_stomp", "鑽地":"u_burrow", "夜視":"u_insight", "群居":"u_pack", "膽小":"u_flee", "黏人":"u_cling", "貪吃":"u_gorge", "夜行":"u_night"
});
ult("u_vamp",     "血之盛宴",   "foe",    [D(2.2, { drain:.6 })]);
ult("u_fire",     "烈焰吐息",   "foes",   [D(1.5, { st:"mag" }), DOT("burn", .06, 3)]);
ult("u_ice",      "絕對零度",   "foes",   [D(1.2, { st:"mag" }), ST(.6)]);
ult("u_poison",   "劇毒風暴",   "foes",   [D(1), DOT("poison", .08, 4)]);
ult("u_regen",    "生命綻放",   "self",   [H(.5), B("def", .3, 3)]);
ult("u_undead",   "不屈意志",   "self",   [SH(.4, 4), H(.25)]);
ult("u_blink",    "背後一擊",   "foeLow", [D(2.6, { pierce:.6 })]);
ult("u_boom",     "玉石俱焚",   "foes",   [D(2.4, { st:"mag" }), SELF(.4)]);
ult("u_rage",     "狂化",       "foe",    [D(1.5), B("atk", .6, 4, SELFON)]);
ult("u_steel",    "不破之盾",   "self",   [SH(.45, 4)]);
ult("u_command",  "全軍突擊",   "allies", [B("atk", .25, 3), B("mag", .25, 3)]);
ult("u_summon",   "召喚援軍",   "allies", [H(.2)]);
ult("u_mind",     "精神支配",   "foe",    [ST(1, 2), DB("atk", .3, 3)]);
ult("u_element",  "元素風暴",   "foes",   [D(1.8, { st:"mag" })]);
ult("u_time",     "時間凍結",   "foes",   [ST(1, 1), B("spd", .3, 3, SELFON)]);
ult("u_disaster", "天災降臨",   "foes",   [D(2, { st:"mag" })]);
ult("u_one",      "億中之一",   "foe",    [D(3, { crit:1 })]);
ult("u_devour",   "吞噬",       "foe",    [D(2.4, { st:"mag", drain:.5 })]);
ult("u_fate",     "命運逆轉",   "self",   [H(.4), DG(2), B("atk", .3, 3)]);
ult("u_create",   "創世之光",   "foes",   [D(1.5, { st:"mag" }), H(.35, { on:"allies" })]);
ult("u_gold",     "耀眼金光",   "foes",   [DB("atk", .3, 3), SH(.2, 3, SELFON)]);
ult("u_dragon",   "龍威震懾",   "foes",   [D(1.2, { st:"mag" }), DB("atk", .3, 3), DB("def", .2, 3)]);
ult("u_phantom",  "幻影亂舞",   "foe",    [D(2), DG(3, SELFON)]);
ult("u_rift",     "時空斬",     "foe",    [D(2.8, { st:"mag", pierce:1 })]);
ult("u_resonate", "萬物共鳴",   "allies", [H(.25), B("mag", .25, 3)]);
ult("u_galaxy",   "星河傾瀉",   "foes",   [D(2.2, { st:"mag" })]);
ult("u_samsara",  "輪迴",       "self",   [H(.6)]);
ult("u_end",      "終焉一擊",   "foeLow", [D(4, { st:"mag", pierce:.5 })]);
ult("u_genesis",  "開天闢地",   "foes",   [D(1.7), D(1.7, { st:"mag" })]);
ult("u_sky",      "雲端俯衝",   "foe",    [D(2.2, { pierce:.3 }), DG(1, SELFON)]);
ult("u_scream",   "刺耳尖叫",   "foes",   [D(1), ST(.5)]);
ult("u_assassin", "暗殺",       "foeLow", [D(2.4, { pierce:.5 })]);
ult("u_split",    "分身亂擊",   "foe",    [D(.9, { hits:3 })]);
ult("u_ironhead", "鐵頭功",     "foe",    [D(2.4), ST(.4)]);
ult("u_hoard",    "財寶之力",   "self",   [SH(.3, 4), B("def", .3, 3)]);
ult("u_ambush",   "出其不意",   "foe",    [D(2.2), DG(1, SELFON)]);
ult("u_telepathy","心靈同步",   "allies", [B("atk", .2, 3), DG(1)]);
ult("u_stomp",    "彈跳踩踏",   "foe",    [D(2), ST(.3)]);
ult("u_burrow",   "地底突襲",   "foeLow", [D(2.1, { pierce:.4 }), DG(1, SELFON)]);
ult("u_insight",  "洞察弱點",   "foe",    [D(1.9, { crit:1 })]);
ult("u_pack",     "群起而攻",   "foe",    [D(1.4), B("atk", .2, 3, { on:"allies" })]);
ult("u_flee",     "落荒而逃",   "self",   [DG(2), B("spd", .4, 3)]);
ult("u_cling",    "糾纏不休",   "foe",    [D(1.2), DB("spd", .3, 3), DB("atk", .15, 3)]);
ult("u_gorge",    "暴飲暴食",   "self",   [H(.35)]);
ult("u_night",    "夜襲",       "foe",    [D(2.1, { pierce:.3 })]);

})();

/* ---------- 取得一張卡的 4 個技能 ---------- */
export function skillsOf(card){
  const I = info(card), e = ce(card), m = e.m, v = e.v;
  const a = I.st[1], s = I.st[5], g = I.st[3], style = a >= s && a >= g ? "atk" : s >= g ? "spd" : "mag";
  const sp = SKILLS[SPECIES_SKILL[m.t]] || SKILLS["sp_" + style];
  const vs = (v.id !== "base" && SKILLS["v_" + v.id]) || SKILLS["st_" + style];
  let u = null; for(const t of I.traits){ const id = ULT_BY_TALENT[TRAITS[t.t][0]]; if(id){ u = SKILLS[id]; break; } }   // 天賦已依稀有度由高到低排好
  return [SKILLS.basic, sp, vs, u || SKILLS["u_" + style]];
}

/* ---------- 自動產生技能說明 ---------- */
export const SK_STAT = { atk:"攻擊", def:"防禦", mag:"魔力", spd:"速度", luck:"運氣" };
export function skillDesc(s){
  const tg = { foe:"單體", foeLow:"血最少的敵人", foes:"全體敵人", self:"自己", ally:"血最少的隊友", allies:"全體隊友" }[s.tgt];
  const out = [];
  s.fx.forEach(f => {
    const who = f.on === "self" ? "自己" : f.on === "allies" ? "全體隊友" : tg;
    switch(f.k){
      case "dmg": out.push(`對${f.on ? who : tg}造成 ${f.p}倍${f.st === "mag" ? "魔法" : "物理"}傷害${f.hits > 1 ? "×" + f.hits + "段" : ""}${f.pierce ? `（無視 ${Math.round(f.pierce * 100)}% 防禦）` : ""}${f.drain ? `，吸血 ${Math.round(f.drain * 100)}%` : ""}${f.crit ? "，必定暴擊" : ""}`); break;
      case "heal": out.push(`${who}回復 ${Math.round(f.p * 100)}% 血量`); break;
      case "shield": out.push(`${who}獲得 ${Math.round(f.p * 100)}% 血量的護盾`); break;
      case "buff": out.push(`${who}的${SK_STAT[f.s]}${f.s === "luck" ? "+" + f.p : "提升 " + Math.round(f.p * 100) + "%"}，${f.r} 回合`); break;
      case "debuff": out.push(`${who}的${SK_STAT[f.s]}降低 ${Math.round(f.p * 100)}%，${f.r} 回合`); break;
      case "stun": out.push(`${f.c < 1 ? Math.round(f.c * 100) + "% 機率" : ""}${who}暈眩 ${f.r} 回合`); break;
      case "dot": out.push(`${who}${f.t === "burn" ? "灼燒" : "中毒"}：每回合 ${Math.round(f.p * 100)}% 血量，${f.r} 回合`); break;
      case "dodge": out.push(`${who}迴避接下來的 ${f.n} 次攻擊`); break;
      case "selfhit": out.push(`自己損失 ${Math.round(f.p * 100)}% 血量`); break;
    }
  });
  return out.join("；");
}
