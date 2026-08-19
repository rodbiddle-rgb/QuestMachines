import type { AdventurerId, QuestId } from '../shared/ids.ts';
import type { AdventurerSummary, CommittedPlay, DeviceSettings, QuestSessionView, WagerSettings } from '../shared/types.ts';
import { DEFAULT_DEVICE_SETTINGS } from '../shared/types.ts';
import type { LedgerRecord, Persistence } from './persistence.ts';
import type { DebugOverrides } from '../shared/types.ts';

const DB_NAME = 'questmachines';
const DB_VERSION = 1;

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains('kv')) {
        db.createObjectStore('kv');
      }
    };
    request.onsuccess = () => {
      resolve(request.result);
    };
    request.onerror = () => {
      reject(request.error ?? new Error('IndexedDB open failed'));
    };
  });
}

function req<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => {
      resolve(request.result);
    };
    request.onerror = () => {
      reject(request.error ?? new Error('IndexedDB request failed'));
    };
  });
}

/**
 * Browser persistence. Not a trusted wallet — a prototype ledger only.
 */
export class IdbPersistence implements Persistence {
  private dbPromise = openDb();

  private async getKv<T>(key: string): Promise<T | undefined> {
    const db = await this.dbPromise;
    const value: unknown = await req(db.transaction('kv').objectStore('kv').get(key));
    return value as T | undefined;
  }

  private async setKv(key: string, value: unknown): Promise<void> {
    const db = await this.dbPromise;
    await req(db.transaction('kv', 'readwrite').objectStore('kv').put(value, key));
  }

  async listAdventurers(): Promise<AdventurerSummary[]> {
    return (await this.getKv<AdventurerSummary[]>('adventurers')) ?? [];
  }

  async getAdventurer(id: AdventurerId): Promise<AdventurerSummary | undefined> {
    return (await this.listAdventurers()).find((row) => row.id === id);
  }

  async putAdventurer(row: AdventurerSummary): Promise<void> {
    const list = await this.listAdventurers();
    const idx = list.findIndex((item) => item.id === row.id);
    if (idx >= 0) {
      list[idx] = row;
    } else {
      list.push(row);
    }
    await this.setKv('adventurers', list);
  }

  async getWager(adventurerId: AdventurerId, questId: QuestId): Promise<WagerSettings | undefined> {
    return this.getKv(`wager:${adventurerId}:${questId}`);
  }

  async putWager(adventurerId: AdventurerId, questId: QuestId, wager: WagerSettings): Promise<void> {
    await this.setKv(`wager:${adventurerId}:${questId}`, wager);
  }

  async getSession(adventurerId: AdventurerId, questId: QuestId): Promise<QuestSessionView | undefined> {
    return this.getKv(`session:${adventurerId}:${questId}`);
  }

  async putSession(session: QuestSessionView): Promise<void> {
    await this.setKv(`session:${session.adventurerId}:${session.questId}`, session);
  }

  async getCommitByRequestId(adventurerId: AdventurerId, requestId: string): Promise<CommittedPlay | undefined> {
    return this.getKv(`commit:${adventurerId}:${requestId}`);
  }

  async putCommit(play: CommittedPlay): Promise<void> {
    await this.setKv(`commit:${play.adventurerId}:${play.requestId}`, play);
  }

  async appendLedger(row: LedgerRecord): Promise<void> {
    const list = (await this.getKv<LedgerRecord[]>('ledger')) ?? [];
    list.push(row);
    await this.setKv('ledger', list);
  }

  async findLedgerByRequestId(adventurerId: AdventurerId, requestId: string): Promise<LedgerRecord | undefined> {
    const list = (await this.getKv<LedgerRecord[]>('ledger')) ?? [];
    return list.find((row) => row.adventurerId === adventurerId && row.requestId === requestId);
  }

  async getDeviceSettings(): Promise<DeviceSettings> {
    return (
      (await this.getKv<DeviceSettings>('device')) ?? { ...DEFAULT_DEVICE_SETTINGS }
    );
  }

  async putDeviceSettings(settings: DeviceSettings): Promise<void> {
    await this.setKv('device', settings);
  }

  async getDebugArm(adventurerId: AdventurerId, questId: QuestId): Promise<DebugOverrides | undefined> {
    return this.getKv(`debug:${adventurerId}:${questId}`);
  }

  async putDebugArm(
    adventurerId: AdventurerId,
    questId: QuestId,
    debug: DebugOverrides | undefined,
  ): Promise<void> {
    if (!debug) {
      const db = await this.dbPromise;
      await req(db.transaction('kv', 'readwrite').objectStore('kv').delete(`debug:${adventurerId}:${questId}`));
      return;
    }
    await this.setKv(`debug:${adventurerId}:${questId}`, debug);
  }
}
