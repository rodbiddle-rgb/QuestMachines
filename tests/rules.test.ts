import { describe, expect, it } from 'vitest';
import { toPublicQuestConfig } from '../src/quests/registry.ts';
import { orcAttackQuest } from '../src/quests/orc-attack/index.ts';
import { playerFacingRuleLines } from '../src/client/shell/rules-copy.ts';

describe('ORC ATTACK player-facing Rules', () => {
  it('covers the required mechanics and omits developer language', () => {
    const config = toPublicQuestConfig(orcAttackQuest);
    expect('mathNotes' in config).toBe(false);
    const text = playerFacingRuleLines(config).join('\n');
    expect(text).not.toMatch(/Provisional/i);
    expect(text).not.toMatch(/Starting analysis/i);
    expect(text).not.toMatch(/not final/i);
    expect(text).toMatch(/5 reels × 3 rows/);
    expect(text).toMatch(/20 paylines/);
    expect(text).toMatch(/1 \/ 5 \/ 10 \/ 20/);
    expect(text).toMatch(/left to right only/);
    expect(text).toMatch(/1 \/ 2 \/ 5 \/ 10/);
    expect(text).toMatch(/Survivor is Wild/);
    expect(text).toMatch(/ordinary Cards only/);
    expect(text).toMatch(/Hiding Place/);
    expect(text).toMatch(/2× uplift/);
    expect(text).toMatch(/Natural 3 \/ 4 \/ 5 Survivor/);
    expect(text).toMatch(/Hiding Place is scattered/);
    expect(text).toMatch(/15 Free Spins/);
    expect(text).toMatch(/Survivor frequency increases/);
    expect(text).toMatch(/\+1 to the Quest tally/);
    expect(text).toMatch(/15, 30, or 50 Survivors/);
    expect(text).toMatch(/only once per Encounter/);
    expect(text).toMatch(/Retriggered Free Spins do not grant a new Quest/);
    expect(text).toMatch(/Quest bounty is awarded only if/);
    expect(text).toMatch(/Encounter Win is all Encounter payline awards plus the Quest bounty/);
  });
});
