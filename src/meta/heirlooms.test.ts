// The two heirloom gifts this ticket wires into the sim: Linden Shields and the Scop's Harp.
import { describe, expect, it } from 'vitest';
import { FOLK } from '../content/economy';
import { HEIRLOOM_RULES } from '../content/heirlooms';
import { calendarModule } from '../game/calendar';
import { folkModule } from '../game/folk';
import { createGame } from '../game/game';
import { damageBuilding } from '../sim/combat';
import type { HeirloomId } from '../sim/types';
import { createWorld, placeBuilding } from '../sim/world';

describe('Linden Shields', () => {
  it('buildings take a fifth less harm', () => {
    const plain = createWorld();
    const shielded = createWorld({ heirlooms: ['linden'] });
    const a = placeBuilding(plain, 'cot', 0, 8);
    const b = placeBuilding(shielded, 'cot', 0, 8);
    const hp = a.hp;
    damageBuilding(plain, a, 10);
    damageBuilding(shielded, b, 10);
    expect(a.hp).toBeCloseTo(hp - 10);
    expect(b.hp).toBeCloseTo(hp - 10 * HEIRLOOM_RULES.lindenMul);
    expect(HEIRLOOM_RULES.lindenMul).toBe(0.8);
  });

  it('a blow that would have felled a building leaves it standing', () => {
    const w = createWorld({ heirlooms: ['linden'] });
    const cot = placeBuilding(w, 'cot', 0, 8);
    const fallen: number[] = [];
    w.events.on('buildingDestroyed', (e) => fallen.push(e.id));
    damageBuilding(w, cot, cot.hp);
    expect(cot.hp).toBeGreaterThan(0);
    expect(fallen).toEqual([]);
    damageBuilding(w, cot, cot.hp / HEIRLOOM_RULES.lindenMul + 1);
    expect(fallen).toEqual([cot.id]);
  });
});

describe("The Scop's Harp", () => {
  /** Days until the first newcomer, with the folk module alone on the calendar. */
  function firstArrival(heirlooms: HeirloomId[], mood: number): number {
    const game = createGame({ seed: 'harp', modules: [calendarModule, folkModule], heirlooms });
    const w = game.world;
    w.town.folk = 4;
    let arrived = false;
    w.events.on('folkArrived', () => {
      arrived = true;
    });
    for (let day = 1; day <= 10; day++) {
      const was = w.cal.dayCount;
      // Held, so the wait is read at one mood whatever the town does to it.
      while (w.cal.dayCount === was) {
        w.town.mood = mood;
        game.step(1 / 60);
      }
      if (arrived) return day;
    }
    return Infinity;
  }

  it('newcomers arrive a day sooner', () => {
    // A little above each threshold: the day's drift comes before the count.
    const calm = (FOLK.arriveMood + FOLK.eagerMood) / 2;
    expect(firstArrival([], calm)).toBe(FOLK.arriveDays);
    expect(firstArrival(['harp'], calm)).toBe(FOLK.arriveDays - HEIRLOOM_RULES.harpDays);
    const eager = 100;
    expect(firstArrival([], eager)).toBe(FOLK.eagerDays);
    expect(firstArrival(['harp'], eager)).toBe(
      Math.max(1, FOLK.eagerDays - HEIRLOOM_RULES.harpDays),
    );
  });

  it('never waits less than a day', () => {
    expect(Math.max(1, FOLK.eagerDays - HEIRLOOM_RULES.harpDays)).toBeGreaterThanOrEqual(1);
    expect(firstArrival(['harp'], 100)).toBeGreaterThanOrEqual(1);
  });
});
