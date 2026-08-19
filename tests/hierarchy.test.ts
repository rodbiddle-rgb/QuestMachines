import { describe, expect, it } from 'vitest';
import { assertPaytableHierarchy, listQuestDefinitions } from '../src/quests/registry.ts';

describe('Quest paytable hierarchy', () => {
  it('holds for every registered Quest', () => {
    for (const quest of listQuestDefinitions()) {
      expect(() => {
        assertPaytableHierarchy(quest);
      }).not.toThrow();
    }
  });
});
