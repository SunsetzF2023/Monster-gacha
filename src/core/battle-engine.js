import { info } from "./stats.js";
import { ce, entryName } from "./catalog.js";
import { TRAITS } from "../data/flavor.js";
import { skillsOf } from "../data/skills.js";
import { rng } from "./util.js";

/* =========================================================
   戰鬥引擎（純邏輯，不碰畫面）
   ・每張卡 4 個技能（見 data/skills.js），有使用次數限制
   ・雙方輪流出手，速度快的先動；輪到誰就由「AI」或「玩家」選一個技能
   ・同樣的隊伍 + 同樣的 seed + 同樣的選擇，結果永遠一樣
   ・btBattle() 是「一步一步」的版本：輪到玩家時會暫停，等外面傳回選擇（手動模式用）
   ・btSimulate() 是「一次打完」的版本：雙方都交給 AI
   ========================================================= */
export const BT_MAX_ROUNDS = 30;      // 超過這個回合數就比剩餘血量
export const BT_AP_START = 3, BT_AP_MAX = 6, BT_AP_REGEN = 1, BT_AP_BASIC = 1;   // 開場 AP、上限、每回合回復、普攻額外回復
export const BT_STYLE = { atk:{ n:"力", c:"#e0533c" }, spd:{ n:"敏", c:"#3fae6a" }, mag:{ n:"智", c:"#9a5ce6" } };
export const BT_BEATS = { atk:"spd", spd:"mag", mag:"atk" };      // 力克敏、敏克智、智克力（傷害 ×1.2，被克 ×0.85）
export const BT_STAT_NAME = { atk:"攻擊", def:"防禦", mag:"魔力", spd:"速度", luck:"運氣", dodge:"迴避" };

/* 這個技能現在能不能用：還活著、還有次數（必殺一場一次）、AP 夠 */
export const canUse = (u, e) => u.alive && e.left > 0 && u.ap >= e.sk.cost;

export function btStyle(st){ const a = st[1], s = st[5], m = st[3]; return a >= s && a >= m ? "atk" : s >= m ? "spd" : "mag"; }
export function btUnit(card, side, i, scale){
  const I = info(card), e = ce(card), names = new Set(I.traits.map(t => TRAITS[t.t][0]));
  const kw = new Set((I.hs && I.hs.keywords) || []);
  const mult = (1 + I.talent / 255 * .35) * (scale || 1), g = names.has("創世") ? 1.1 : 1, st = I.st.map(v => v * g);
  const hp = Math.round((120 + st[0] * 2.5) * mult);
  return { id:side + i, side, i, card, e, name:entryName(e), r:e.r, style:btStyle(st), hp, max:hp,
    atk:st[1] * mult, def:st[2], mag:st[3] * mult, luck:st[4], spd:st[5] * (kw.has("突襲") ? 1.25 : 1), n:names, pw:I.pw, hs:I.hs, kw,
    taunt:kw.has("嘲諷"), divine:kw.has("聖盾"), rush:kw.has("突襲"), drDone:false,
    skills:skillsOf(card).map(sk => ({ sk, left:sk.uses })), ap:BT_AP_START,
    alive:true, stun:0, dots:[], buffs:[], shield:0, sr:0, dodge:names.has("隱身") ? 1 : 0, revived:false };
}

/* ---------- 一場戰鬥 ---------- */
export function btBattle(cardsA, cardsB, seed, opt = {}){
  const R = rng((seed >>> 0) || 1), A = cardsA.map((c, i) => btUnit(c, "A", i, opt.scaleA)), Bs = cardsB.map((c, i) => btUnit(c, "B", i, opt.scaleB));
  const all = [...A, ...Bs], ev = [], alive = s => all.filter(u => u.alive && u.side === s);
  const foesOf = u => alive(u.side === "A" ? "B" : "A"), alliesOf = u => alive(u.side);
  let round = 0;
  [A, Bs].forEach(side => { if(side.some(u => u.n.has("群體指揮"))) side.forEach(u => { u.atk *= 1.08; u.mag *= 1.08; }); });   // 光環
  const init = all.map(u => ({ id:u.id, side:u.side, name:u.name, e:u.e, r:u.r, style:u.style, hp:u.hp, max:u.max, pw:u.pw, hs:u.hs,
    ap:u.ap, sk:u.skills.map(x => ({ id:x.sk.id, n:x.sk.n, cost:x.sk.cost, ult:x.sk.ult ? 1 : 0 })) }));

  /* 屬性（含增益／減益） */
  const stat = (u, s) => u[s] * (1 + Math.max(-.6, u.buffs.filter(b => b.s === s && s !== "luck").reduce((a, b) => a + b.p, 0))) + (s === "luck" ? u.buffs.filter(b => b.s === "luck").reduce((a, b) => a + b.p, 0) : 0);
  const rage = u => u.n.has("狂暴") && u.hp < u.max * .5 ? 1.3 : 1;
  const advOf = (u, t) => BT_BEATS[u.style] === t.style ? 1 : BT_BEATS[t.style] === u.style ? -1 : 0;

  function kill(t){
    if(t.n.has("不死") && !t.revived){ t.revived = true; t.hp = Math.round(t.max * .35); ev.push({ k:"revive", t:t.id, hp:t.hp }); return; }
    t.alive = false; t.shield = 0; t.divine = false; ev.push({ k:"dead", t:t.id });
    if(t.kw.has("亡語") && !t.drDone){
      t.drDone = true;
      const foes = foesOf(t);
      if(foes.length){
        const ft = foes[Math.floor(R() * foes.length)];
        ev.push({ k:"use", u:t.id, id:"sp_mag", n:"亡語衝擊", ult:0, basic:0, cost:0, ap:t.ap, left:0 });
        hit(t, ft, { k:"dmg", p:.85, st:"mag" }, true);
      }
    }
  }
  function addBuff(t, s, p, r){
    t.buffs = t.buffs.filter(b => !(b.s === s && Math.sign(b.p) === Math.sign(p)));   // 同種效果不疊加，只刷新
    t.buffs.push({ s, p, r }); ev.push({ k:"buff", t:t.id, s, up:p > 0 ? 1 : 0 });
  }
  function addDot(t, type, p, left){
    t.dots = t.dots.filter(d => d.t !== type); t.dots.push({ t:type, left, d:Math.max(1, Math.round(t.max * p)) });
    ev.push({ k:"status", t:t.id, s:type });
  }
  function heal(t, p){ const h = Math.min(t.max - t.hp, Math.round(t.max * p)); if(h <= 0) return; t.hp += h; ev.push({ k:"heal", t:t.id, h, hp:t.hp }); }

  /* 造成傷害：fx 是技能裡的一個「傷害」效果（普攻就是倍率 1 的傷害） */
  function hit(u, t, fx, fromSkill){
    if(t.dodge > 0){ t.dodge--; ev.push({ k:"hit", u:u.id, t:t.id, dodge:1 }); return; }
    const dodgeP = Math.min(.45, stat(t, "luck") / 1200 + (t.n.has("瞬移") ? .15 : 0) + (t.n.has("飛行") ? .08 : 0));
    if(R() < dodgeP){ ev.push({ k:"hit", u:u.id, t:t.id, dodge:1 }); return; }
    if(t.divine){ t.divine = false; ev.push({ k:"hit", u:u.id, t:t.id, d:0, ab:1, divine:1, hp:t.hp }); return; }
    const phys = (fx.st || "atk") === "atk", adv = advOf(u, t);
    const crit = fx.crit || R() < Math.min(.45, .05 + stat(u, "luck") / 700 + (u.n.has("億中無一") ? .15 : 0));
    const dfac = 100 / (100 + stat(t, "def") * (phys ? .7 : .35) * (1 - (fx.pierce || 0)));
    const rushMul = u.rush ? (u.rush = false, 1.2) : 1;
    let d = stat(u, phys ? "atk" : "mag") * fx.p * rushMul * rage(u) * (!phys && u.n.has("元素操控") ? 1.2 : 1) * dfac * (adv > 0 ? 1.2 : adv < 0 ? .85 : 1) * (crit ? 1.6 : 1) * (t.n.has("鋼鐵皮膚") ? .85 : 1) * (.92 + R() * .16);
    d = Math.max(1, Math.round(d));
    let ab = 0; if(t.shield > 0){ ab = Math.min(t.shield, d); t.shield -= ab; d -= ab; }
    t.hp = Math.max(0, t.hp - d);
    ev.push({ k:"hit", u:u.id, t:t.id, d, ab, crit:crit ? 1 : 0, skill:fromSkill ? 1 : 0, adv, hp:t.hp });
    const dr = (fx.drain || 0) + (u.n.has("吸血") ? .2 : 0) + (u.kw.has("吸血") ? .15 : 0);
    if(dr && d > 0){ const h = Math.min(u.max - u.hp, Math.round(d * dr)); if(h > 0){ u.hp += h; ev.push({ k:"heal", t:u.id, h, hp:u.hp }); } }
    if(t.hp > 0){
      if(u.n.has("冰凍吐息") && R() < .25){ t.stun = Math.max(t.stun, 1); ev.push({ k:"status", t:t.id, s:"stun" }); }
      if(u.n.has("劇毒") || u.kw.has("劇毒")) addDot(t, "poison", .04, 3);
    } else kill(t);
  }

  /* 一個技能的目標 */
  function targetsOf(u, sk, pick){
    const foes = foesOf(u), allies = alliesOf(u), taunts = foes.filter(f => f.taunt), pool = taunts.length ? taunts : foes;
    switch(sk.tgt){
      case "foes": return foes;
      case "self": return [u];
      case "allies": return allies;
      case "ally": return [allies.slice().sort((a, b) => a.hp / a.max - b.hp / b.max)[0]];
      case "foeLow": return [pick && pool.includes(pick) ? pick : pool.slice().sort((a, b) => a.hp / a.max - b.hp / b.max)[0]];
      default: return [pick && pool.includes(pick) ? pick : pool[0]];
    }
  }
  function perform(u, ent, pick){
    const sk = ent.sk; if(sk.uses !== Infinity) ent.left--;
    u.ap -= sk.cost; if(sk.basic) u.ap = Math.min(BT_AP_MAX, u.ap + BT_AP_BASIC);
    ev.push({ k:"use", u:u.id, id:sk.id, n:sk.n, ult:sk.ult ? 1 : 0, basic:sk.basic ? 1 : 0, cost:sk.cost, ap:u.ap, left:ent.left });
    const tg = targetsOf(u, sk, pick);
    for(const fx of sk.fx){
      const tl = fx.on === "self" ? [u] : fx.on === "allies" ? alliesOf(u) : tg;
      for(const t of tl){
        if(!t || (!t.alive && fx.k !== "heal")) continue;
        switch(fx.k){
          case "dmg": for(let h = 0; h < (fx.hits || 1) && t.alive; h++) hit(u, t, fx, !sk.basic); break;
          case "heal": if(t.alive) heal(t, fx.p); break;
          case "shield": t.shield += Math.round(t.max * fx.p); t.sr = Math.max(t.sr, fx.r || 3); ev.push({ k:"shield", t:t.id, v:Math.round(t.max * fx.p) }); break;
          case "buff": addBuff(t, fx.s, fx.p, fx.r); break;
          case "debuff": addBuff(t, fx.s, -fx.p, fx.r); break;
          case "stun": if(t.alive && R() < (fx.c || 1)){ t.stun = Math.max(t.stun, fx.r || 1); ev.push({ k:"status", t:t.id, s:"stun" }); } break;
          case "dot": if(t.alive) addDot(t, fx.t, fx.p, fx.r); break;
          case "dodge": t.dodge += fx.n; ev.push({ k:"buff", t:t.id, s:"dodge", up:1 }); break;
          case "selfhit": { const d = Math.min(t.hp - 1, Math.round(t.max * fx.p)); if(d > 0){ t.hp -= d; ev.push({ k:"dot", t:t.id, d, hp:t.hp, s:"self" }); } break; }
        }
      }
    }
    if(sk.basic && u.alive && u.kw.has("風怒") && tg[0] && tg[0].alive) hit(u, tg[0], { k:"dmg", p:.65 }, false);
  }

  /* ---------- AI：自動選技能 ---------- */
  const est = (u, t, fx) => { const phys = (fx.st || "atk") === "atk", adv = advOf(u, t);
    return stat(u, phys ? "atk" : "mag") * fx.p * (fx.hits || 1) * rage(u) * 100 / (100 + stat(t, "def") * (phys ? .7 : .35) * (1 - (fx.pierce || 0))) * (adv > 0 ? 1.2 : adv < 0 ? .85 : 1) * (t.n.has("鋼鐵皮膚") ? .85 : 1); };
  function aiPick(u){
    const foes = foesOf(u), allies = alliesOf(u); if(!foes.length) return null;
    const hpPct = u.hp / u.max, basic = u.skills[0];
    const front = foes[0], base = est(u, front, basic.sk.fx[0]);
    let best = { sc:base * 1.05, ent:basic, pick:front };           // 技能要比普攻明顯更划算才會用
    for(const ent of u.skills){
      const sk = ent.sk; if(ent === basic || !canUse(u, ent)) continue;
      let pick = null, sc = 0, kills = false;
      if(sk.tgt === "foe"){   // 挑最合適的目標：若有嘲諷則優先打嘲諷
        const dm = sk.fx.find(f => f.k === "dmg"), taunts = foes.filter(f => f.taunt), pool = taunts.length ? taunts : foes;
        pick = pool.slice().sort((a, b) => { const ka = dm && est(u, a, dm) >= a.hp + a.shield ? 0 : 1, kb = dm && est(u, b, dm) >= b.hp + b.shield ? 0 : 1; return ka - kb || a.hp / a.max - b.hp / b.max; })[0];
      }
      const tg = targetsOf(u, sk, pick);
      for(const fx of sk.fx){
        const tl = fx.on === "self" ? [u] : fx.on === "allies" ? allies : tg;
        for(const t of tl){ if(!t) continue;
          switch(fx.k){
            case "dmg": { const e = est(u, t, fx), room = t.hp + t.shield; sc += Math.min(e, room); if(e >= room){ sc += t.max * .5; kills = true; } break; }
            case "heal": { const miss = t.max - t.hp, v = Math.min(miss, t.max * fx.p); sc += t.hp / t.max < .55 ? v * 1.5 : v * .2; break; }
            case "shield": if(t.shield <= 0) sc += t.max * fx.p * (round <= 2 ? .7 : t.hp / t.max < .6 ? .9 : .3); break;
            case "buff": if(!t.buffs.some(b => b.s === fx.s && b.p > 0)) sc += fx.s === "atk" || fx.s === "mag" ? stat(t, fx.s) * fx.p * 2.4 : fx.s === "def" ? t.max * fx.p * .3 : t.max * .08; break;
            case "debuff": if(!t.buffs.some(b => b.s === fx.s && b.p < 0)) sc += stat(t, "atk") * fx.p * fx.r * .6; break;
            case "stun": if(t.stun <= 0) sc += (fx.c || 1) * stat(t, "atk") * (fx.r || 1) * 1.1; break;
            case "dot": if(!t.dots.some(d => d.t === fx.t)) sc += t.max * fx.p * fx.r * .8; break;
            case "dodge": sc += u.max * (hpPct < .6 ? .1 : .04) * fx.n; break;
            case "selfhit": if(u.hp / u.max < .35) sc -= u.max; break;
          }
        }
      }
      if(sk.ult && !(round >= 2 || hpPct < .55 || kills)) sc = 0;      // 必殺只有一次：第 1 回合不亂放，除非能直接擊殺
      if(!sk.ult){
        const ult = u.skills.find(x => x.sk.ult && x.left > 0);
        const afterAp = u.ap - sk.cost, wantUlt = ult && afterAp < ult.sk.cost && !kills && hpPct > .3;
        if(wantUlt){ const gap = ult.sk.cost - u.ap; sc *= gap <= 0 ? .35 : gap === 1 ? .5 : .75; }   // 想留 AP 放必殺：離必殺越近，普通技能越不划算（但血量太低就別省了）
        if(u.ap >= BT_AP_MAX - 1) sc *= 1.25;                    // AP 快滿了，不花就浪費
      }
      if(sc > best.sc) best = { sc, ent, pick };
    }
    return best;
  }

  /* 給介面用：AI 現在會選哪個技能、打誰（只是建議，不會執行） */
  const suggest = u => { const c = aiPick(u); return c ? { ent:c.ent, pick:c.pick } : null; };

  /* 給介面用：預估這個技能打這個目標大概多少傷害、打不打得死（不含暴擊與隨機） */
  function preview(u, sk, t){
    const dm = sk.fx.filter(f => f.k === "dmg"); if(!dm.length) return null;
    let tot = 0; dm.forEach(f => { tot += est(u, t, f); });
    const room = t.hp + t.shield; return { dmg:Math.round(tot), kill:tot >= room, adv:advOf(u, t) };
  }

  /* ---------- 回合流程（輪到玩家時會暫停） ---------- */
  function* run(){
    all.forEach(u => {
      if(u.divine) ev.push({ k:"shield", t:u.id, v:1 });
      if(u.kw.has("戰吼") && u.alive){
        const foes = foesOf(u);
        if(foes.length){
          const ft = foes[Math.floor(R() * foes.length)];
          ev.push({ k:"use", u:u.id, id:"sp_mag", n:"戰吼衝擊", ult:0, basic:0, cost:0, ap:u.ap, left:0 });
          hit(u, ft, { k:"dmg", p:.65, st:"mag" }, true);
        }
      }
    });
    while(round < BT_MAX_ROUNDS && alive("A").length && alive("B").length){
      round++; ev.push({ k:"round", n:round });
      const order = all.filter(u => u.alive).sort((x, y) => (y.n.has("時間感知") - x.n.has("時間感知")) || (stat(y, "spd") + R() * 6) - (stat(x, "spd") + R() * 6));
      for(const u of order){
        if(!u.alive) continue; if(!alive("A").length || !alive("B").length) break;
        if(u.stun > 0){ u.stun--; ev.push({ k:"skip", u:u.id }); continue; }
        let ch = null;
        if(opt.manual && u.side === "A"){   // opt.manual 可以隨時被 setManual 改掉，所以每次輪到都重新判斷
          const reply = yield { need:"choose", unit:u, options:u.skills.filter(e => canUse(u, e)), all:u.skills, foes:foesOf(u), round };
          if(reply && reply.ent && u.skills.includes(reply.ent) && canUse(u, reply.ent)) ch = { ent:reply.ent, pick:reply.pick };
        }
        if(!ch) ch = aiPick(u);
        if(ch) perform(u, ch.ent, ch.pick);
      }
      all.forEach(u => {   // 回合結束：持續傷害、再生、效果倒數
        if(!u.alive) return;
        u.dots = u.dots.filter(d => d.left-- > 0);
        u.dots.forEach(d => { if(u.alive){ u.hp = Math.max(0, u.hp - d.d); ev.push({ k:"dot", t:u.id, d:d.d, hp:u.hp, s:d.t }); if(u.hp <= 0) kill(u); } });
        if(u.alive && u.n.has("再生")) heal(u, .06);
        u.ap = Math.min(BT_AP_MAX, u.ap + BT_AP_REGEN);
        u.buffs = u.buffs.filter(b => --b.r > 0);
        if(u.sr > 0 && --u.sr === 0) u.shield = 0;
      });
    }
    const a = alive("A"), b = alive("B"), left = s => all.filter(u => u.side === s).reduce((x, u) => x + (u.alive ? u.hp : 0), 0) / all.filter(u => u.side === s).reduce((x, u) => x + u.max, 0);
    const win = a.length && !b.length ? "A" : b.length && !a.length ? "B" : left("A") > left("B") ? "A" : "B";   // 平手算守方贏
    return { win, ev, init, rounds:round, left:{ A:left("A"), B:left("B") } };
  }
  return { it:run(), ev, init, units:all, preview, suggest, setManual(v){ opt.manual = !!v; } };
}

/* 一次打完（雙方都交給 AI） */
export function btSimulate(cardsA, cardsB, seed, opt = {}){
  const bt = btBattle(cardsA, cardsB, seed, Object.assign({}, opt, { manual:false }));
  let r = bt.it.next(); while(!r.done) r = bt.it.next(); return r.value;
}
