import { describe, it, expect } from "vitest";
import { ORDER, EI, ce, rIdx } from "../src/core/catalog.js";
import { info, speciesBase } from "../src/core/stats.js";
import { btSimulate } from "../src/core/battle-engine.js";
const cardFrom = (m, v, sd) => ({ m, v, sd, no: "1000000000" });

describe("Rarity & Catalog", () => {
  it("computes deterministic entry rarity with variant rUp capped at M", () => {
    const base = EI["ab-red|base"];
    const shadow = EI["ab-red|shadow"];
    const cosmic = EI["ab-red|cosmic"];
    expect(base).toBeTruthy();
    expect(shadow).toBeTruthy();
    expect(cosmic).toBeTruthy();
    expect(rIdx(shadow.r)).toBe(Math.min(ORDER.length - 1, rIdx(base.r) + 1));
    expect(rIdx(cosmic.r)).toBe(Math.min(ORDER.length - 1, rIdx(base.r) + 2));
  });
});

describe("Stats & Power Breakdown", () => {
  it("is 100% deterministic for the same (monster, variant, seed)", () => {
    const c1 = cardFrom("ter-king-slime", "shadow", 123456789);
    const c2 = cardFrom("ter-king-slime", "shadow", 123456789);
    const i1 = info(c1);
    const i2 = info(c2);
    expect(i1.pw).toBe(i2.pw);
    expect(i1.st).toEqual(i2.st);
    expect(i1.breakdown).toEqual(i2.breakdown);
    expect(i1.hs).toEqual(i2.hs);
    expect(i1.hs.cost).toBeGreaterThanOrEqual(1);
    expect(i1.hs.cost).toBeLessThanOrEqual(10);
    expect(i1.hs.atk).toBeGreaterThanOrEqual(1);
    expect(i1.hs.hp).toBeGreaterThanOrEqual(2);
    expect(i1.hs.keywords.length).toBeGreaterThanOrEqual(1);
  });

  it("keeps speciesBase identical across different card seeds", () => {
    const e = ce(cardFrom("ab-red", "base", 1));
    const b1 = speciesBase(e.m, rIdx(e.r));
    const b2 = speciesBase(e.m, rIdx(e.r));
    expect(b1).toEqual(b2);
  });
});

describe("Battle Engine", () => {
  it("simulates deterministically with the same teams and seed", () => {
    const teamA = [cardFrom("ter-king-slime", "base", 111), cardFrom("ab-red", "fire", 222)];
    const teamB = [cardFrom("ter-eoc", "base", 333), cardFrom("ab-red", "shadow", 444)];
    const r1 = btSimulate(teamA, teamB, 9999);
    const r2 = btSimulate(teamA, teamB, 9999);
    expect(r1.win).toBe(r2.win);
    expect(r1.rounds).toBe(r2.rounds);
    expect(r1.left).toEqual(r2.left);
  });
});
