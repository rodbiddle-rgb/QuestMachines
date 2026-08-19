import type {
  AdventurerId,
  CommittedPlay,
  DebugOverrides,
  DeveloperCommand,
  DeviceSettings,
  InspectView,
  PublicQuestConfig,
  QuestId,
  QuestSessionView,
  QuestSummary,
  RequestId,
  AdventurerSummary,
  TreasuryView,
  WagerSettings,
} from '../shared/types.ts';
import type { WagerSettings as Wager } from '../shared/wager.ts';

export type { Wager };

export interface CommitSpinRequest {
  requestId: RequestId;
  adventurerId: AdventurerId;
  questId: QuestId;
  intent: 'baseSpin' | 'freeSpin';
  wager: WagerSettings;
}

export interface ChoiceRequest {
  adventurerId: AdventurerId;
  questId: QuestId;
  choiceId: string;
}

export interface AcknowledgeRequest {
  adventurerId: AdventurerId;
  questId: QuestId;
  commitId: string;
}

export interface GameService {
  listQuestSummaries(adventurerId: AdventurerId | null): Promise<QuestSummary[]>;
  getPublicQuestConfig(questId: QuestId): Promise<PublicQuestConfig>;

  listAdventurers(): Promise<AdventurerSummary[]>;
  createAdventurer(name: string): Promise<AdventurerSummary>;

  getDeviceSettings(): Promise<DeviceSettings>;
  setDeviceSettings(settings: DeviceSettings): Promise<void>;

  getTreasury(adventurerId: AdventurerId): Promise<TreasuryView>;
  advanceFromMoneylender(adventurerId: AdventurerId, requestId: RequestId): Promise<TreasuryView>;

  getWager(adventurerId: AdventurerId, questId: QuestId): Promise<WagerSettings>;
  setWager(adventurerId: AdventurerId, questId: QuestId, wager: WagerSettings): Promise<WagerSettings>;

  enterQuest(adventurerId: AdventurerId, questId: QuestId): Promise<QuestSessionView>;
  leaveQuest(adventurerId: AdventurerId, questId: QuestId): Promise<void>;

  commitSpin(request: CommitSpinRequest): Promise<CommittedPlay>;
  chooseEncounterOption(request: ChoiceRequest): Promise<QuestSessionView>;
  beginEncounterPlay(adventurerId: AdventurerId, questId: QuestId): Promise<QuestSessionView>;
  acknowledge(request: AcknowledgeRequest): Promise<QuestSessionView>;

  inspect(adventurerId: AdventurerId, questId: QuestId): Promise<InspectView>;
  applyDeveloperCommand(
    adventurerId: AdventurerId,
    questId: QuestId,
    command: DeveloperCommand,
  ): Promise<InspectView>;
}

export type { DebugOverrides };
