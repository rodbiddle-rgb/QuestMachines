import { gp, type Gp } from '../shared/gp.ts';
import { newId, type AdventurerId, type QuestId } from '../shared/ids.ts';
import type {
  AdventurerSummary,
  CommittedPlay,
  DeviceSettings,
  LedgerKind,
  QuestSessionView,
  WagerSettings,
} from '../shared/types.ts';
import { DEFAULT_DEVICE_SETTINGS, STARTING_GP } from '../shared/types.ts';

export interface LedgerRecord {
  id: string;
  kind: LedgerKind;
  adventurerId: AdventurerId;
  questId?: QuestId;
  commitId?: string;
  requestId?: string;
  amount: Gp;
  balanceBefore: Gp;
  balanceAfter: Gp;
  timestamp: string;
  detail: Record<string, unknown>;
}

export interface Persistence {
  listAdventurers(): Promise<AdventurerSummary[]>;
  getAdventurer(id: AdventurerId): Promise<AdventurerSummary | undefined>;
  putAdventurer(row: AdventurerSummary): Promise<void>;

  getWager(adventurerId: AdventurerId, questId: QuestId): Promise<WagerSettings | undefined>;
  putWager(adventurerId: AdventurerId, questId: QuestId, wager: WagerSettings): Promise<void>;

  getSession(adventurerId: AdventurerId, questId: QuestId): Promise<QuestSessionView | undefined>;
  putSession(session: QuestSessionView): Promise<void>;

  getCommitByRequestId(adventurerId: AdventurerId, requestId: string): Promise<CommittedPlay | undefined>;
  putCommit(play: CommittedPlay): Promise<void>;

  appendLedger(row: LedgerRecord): Promise<void>;
  findLedgerByRequestId(adventurerId: AdventurerId, requestId: string): Promise<LedgerRecord | undefined>;

  getDeviceSettings(): Promise<DeviceSettings>;
  putDeviceSettings(settings: DeviceSettings): Promise<void>;

  getDebugArm(adventurerId: AdventurerId, questId: QuestId): Promise<import('../shared/types.ts').DebugOverrides | undefined>;
  putDebugArm(
    adventurerId: AdventurerId,
    questId: QuestId,
    debug: import('../shared/types.ts').DebugOverrides | undefined,
  ): Promise<void>;
}

export class MemoryPersistence implements Persistence {
  private adventurers = new Map<AdventurerId, AdventurerSummary>();
  private wagers = new Map<string, WagerSettings>();
  private sessions = new Map<string, QuestSessionView>();
  private commits = new Map<string, CommittedPlay>();
  private ledger: LedgerRecord[] = [];
  private device: DeviceSettings = { ...DEFAULT_DEVICE_SETTINGS };
  private debug = new Map<string, import('../shared/types.ts').DebugOverrides>();

  async listAdventurers(): Promise<AdventurerSummary[]> {
    return [...this.adventurers.values()].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }

  async getAdventurer(id: AdventurerId): Promise<AdventurerSummary | undefined> {
    return this.adventurers.get(id);
  }

  async putAdventurer(row: AdventurerSummary): Promise<void> {
    this.adventurers.set(row.id, row);
  }

  async getWager(adventurerId: AdventurerId, questId: QuestId): Promise<WagerSettings | undefined> {
    return this.wagers.get(`${adventurerId}:${questId}`);
  }

  async putWager(adventurerId: AdventurerId, questId: QuestId, wager: WagerSettings): Promise<void> {
    this.wagers.set(`${adventurerId}:${questId}`, wager);
  }

  async getSession(adventurerId: AdventurerId, questId: QuestId): Promise<QuestSessionView | undefined> {
    return this.sessions.get(`${adventurerId}:${questId}`);
  }

  async putSession(session: QuestSessionView): Promise<void> {
    this.sessions.set(`${session.adventurerId}:${session.questId}`, session);
  }

  async getCommitByRequestId(adventurerId: AdventurerId, requestId: string): Promise<CommittedPlay | undefined> {
    return this.commits.get(`${adventurerId}:${requestId}`);
  }

  async putCommit(play: CommittedPlay): Promise<void> {
    this.commits.set(`${play.adventurerId}:${play.requestId}`, play);
  }

  async appendLedger(row: LedgerRecord): Promise<void> {
    this.ledger.push(row);
  }

  async findLedgerByRequestId(adventurerId: AdventurerId, requestId: string): Promise<LedgerRecord | undefined> {
    return this.ledger.find((row) => row.adventurerId === adventurerId && row.requestId === requestId);
  }

  async getDeviceSettings(): Promise<DeviceSettings> {
    return { ...this.device };
  }

  async putDeviceSettings(settings: DeviceSettings): Promise<void> {
    this.device = { ...settings };
  }

  async getDebugArm(adventurerId: AdventurerId, questId: QuestId) {
    return this.debug.get(`${adventurerId}:${questId}`);
  }

  async putDebugArm(
    adventurerId: AdventurerId,
    questId: QuestId,
    debug: import('../shared/types.ts').DebugOverrides | undefined,
  ) {
    const key = `${adventurerId}:${questId}`;
    if (!debug) {
      this.debug.delete(key);
    } else {
      this.debug.set(key, debug);
    }
  }
}

export function newAdventurer(name: string): AdventurerSummary {
  const trimmed = name.trim();
  if (!trimmed) {
    throw new Error('Adventurer name is required');
  }
  return {
    id: newId('adv'),
    name: trimmed,
    createdAt: new Date().toISOString(),
    gpBalance: STARTING_GP,
  };
}

export function ledgerRow(partial: Omit<LedgerRecord, 'id' | 'timestamp'>): LedgerRecord {
  return {
    ...partial,
    id: newId('led'),
    timestamp: new Date().toISOString(),
    amount: partial.amount,
    balanceBefore: partial.balanceBefore,
    balanceAfter: partial.balanceAfter,
  };
}

export function asGpBalance(n: number): Gp {
  return gp(n);
}
