import { addGp, gp, subGp } from '../../shared/gp.ts';
import { newId, type AdventurerId, type QuestId } from '../../shared/ids.ts';
import type {
  AdventurerSummary,
  CommittedPlay,
  DebugOverrides,
  DeveloperCommand,
  DeviceSettings,
  InspectView,
  PublicQuestConfig,
  QuestSessionView,
  QuestSummary,
  RequestId,
  TreasuryView,
} from '../../shared/types.ts';
import { GameServiceError, MONEYLENDER_ADVANCE, STARTING_GP } from '../../shared/types.ts';
import { wagerEquals, type WagerSettings } from '../../shared/wager.ts';
import { evaluate } from '../../engine/evaluate.ts';
import { buildPresentationPlan, withQuestCompleteCounts } from '../../engine/presentation-plan.ts';
import type { Rng } from '../../engine/rng.ts';
import { SeededRng, WebCryptoRng } from '../../engine/rng.ts';
import {
  canAcknowledge,
  canBeginEncounterPlay,
  canChangeWager,
  canChooseEncounter,
  canCommitBase,
  canCommitFree,
  canLeaveQuest,
  phaseAfterAcknowledge,
} from '../../engine/state-machine.ts';
import { beginEncounter } from '../../engine/encounter-start.ts';
import { assertFunds, assertWager, defaultWager, spinCost } from '../../engine/wager.ts';
import { getQuestDefinition, listQuestDefinitions, toPublicQuestConfig, toQuestSummary } from '../../quests/registry.ts';
import { questModifierIds } from '../../engine/policies.ts';
import type { AcknowledgeRequest, ChoiceRequest, CommitSpinRequest, GameService } from '../contract.ts';
import { ledgerRow, newAdventurer, type Persistence } from '../persistence.ts';

export interface LocalGameServiceOptions {
  persistence: Persistence;
  rngFactory?: () => Rng;
  developerMode?: boolean;
  /** When set, every evaluate uses this seeded RNG clone-from-seed pattern via factory. */
  seededSeed?: number;
}

export class LocalGameService implements GameService {
  private readonly persistence: Persistence;
  private readonly rngFactory: () => Rng;
  private developerMode: boolean;

  constructor(options: LocalGameServiceOptions) {
    this.persistence = options.persistence;
    this.developerMode = options.developerMode === true;
    if (options.rngFactory) {
      this.rngFactory = options.rngFactory;
    } else if (options.seededSeed !== undefined) {
      const seed = options.seededSeed;
      this.rngFactory = () => new SeededRng(seed);
    } else {
      this.rngFactory = () => new WebCryptoRng();
    }
  }

  setDeveloperMode(enabled: boolean): void {
    this.developerMode = enabled;
  }

  async listQuestSummaries(adventurerId: AdventurerId | null): Promise<QuestSummary[]> {
    const summaries: QuestSummary[] = [];
    for (const definition of listQuestDefinitions()) {
      let suspended = false;
      if (adventurerId) {
        const session = await this.persistence.getSession(adventurerId, definition.config.id);
        suspended = Boolean(session && session.encounter && session.phase !== 'ready');
      }
      summaries.push(toQuestSummary(definition, suspended));
    }
    return summaries;
  }

  async getPublicQuestConfig(questId: QuestId): Promise<PublicQuestConfig> {
    return toPublicQuestConfig(getQuestDefinition(questId));
  }

  async listAdventurers(): Promise<AdventurerSummary[]> {
    return this.persistence.listAdventurers();
  }

  async createAdventurer(name: string): Promise<AdventurerSummary> {
    const row = newAdventurer(name);
    await this.persistence.putAdventurer(row);
    return row;
  }

  async getDeviceSettings(): Promise<DeviceSettings> {
    const stored = await this.persistence.getDeviceSettings();
    return { music: stored.music, sounds: stored.sounds, developerMode: this.developerMode };
  }

  async setDeviceSettings(settings: DeviceSettings): Promise<void> {
    await this.persistence.putDeviceSettings({
      music: settings.music,
      sounds: settings.sounds,
      developerMode: false,
    });
  }

  async getTreasury(adventurerId: AdventurerId): Promise<TreasuryView> {
    const adventurer = await this.requireAdventurer(adventurerId);
    return { gpBalance: adventurer.gpBalance };
  }

  async advanceFromMoneylender(adventurerId: AdventurerId, requestId: RequestId): Promise<TreasuryView> {
    const existing = await this.persistence.findLedgerByRequestId(adventurerId, requestId);
    const adventurer = await this.requireAdventurer(adventurerId);
    if (existing) {
      return { gpBalance: adventurer.gpBalance };
    }
    const before = adventurer.gpBalance;
    const after = addGp(before, MONEYLENDER_ADVANCE);
    adventurer.gpBalance = after;
    await this.persistence.putAdventurer(adventurer);
    await this.persistence.appendLedger(
      ledgerRow({
        kind: 'moneylender',
        adventurerId,
        requestId,
        amount: MONEYLENDER_ADVANCE,
        balanceBefore: before,
        balanceAfter: after,
        detail: { note: 'Shady Moneylender advance — not game winnings' },
      }),
    );
    return { gpBalance: after };
  }

  async getWager(adventurerId: AdventurerId, questId: QuestId): Promise<WagerSettings> {
    const definition = getQuestDefinition(questId);
    const stored = await this.persistence.getWager(adventurerId, questId);
    return stored ?? defaultWager(definition.config);
  }

  async setWager(adventurerId: AdventurerId, questId: QuestId, wager: WagerSettings): Promise<WagerSettings> {
    const definition = getQuestDefinition(questId);
    assertWager(definition.config, wager);
    const session = await this.ensureSession(adventurerId, questId);
    if (!canChangeWager(session.phase)) {
      throw new GameServiceError('wager_locked', 'Wager may only be changed in the Ready state');
    }
    await this.persistence.putWager(adventurerId, questId, wager);
    session.wager = wager;
    await this.persistence.putSession(session);
    return wager;
  }

  async enterQuest(adventurerId: AdventurerId, questId: QuestId): Promise<QuestSessionView> {
    return this.ensureSession(adventurerId, questId);
  }

  async leaveQuest(adventurerId: AdventurerId, questId: QuestId): Promise<void> {
    const session = await this.ensureSession(adventurerId, questId);
    if (!canLeaveQuest(session.phase)) {
      throw new GameServiceError('navigation_locked', 'Cannot leave while a committed result is presenting');
    }
  }

  async commitSpin(request: CommitSpinRequest): Promise<CommittedPlay> {
    const replay = await this.persistence.getCommitByRequestId(request.adventurerId, request.requestId);
    if (replay) {
      return replay;
    }

    const definition = getQuestDefinition(request.questId);
    const session = await this.ensureSession(request.adventurerId, request.questId);
    const adventurer = await this.requireAdventurer(request.adventurerId);

    if (request.intent === 'baseSpin' && !canCommitBase(session.phase)) {
      throw new GameServiceError('illegal_phase', `Cannot base-spin from ${session.phase}`);
    }
    if (request.intent === 'freeSpin' && !canCommitFree(session.phase)) {
      throw new GameServiceError('illegal_phase', `Cannot free-spin from ${session.phase}`);
    }
    if (!wagerEquals(request.wager, session.wager) && request.intent === 'baseSpin') {
      throw new GameServiceError('wager_mismatch', 'Wager snapshot does not match stored settings');
    }

    const lockedWager = request.intent === 'freeSpin' && session.encounter
      ? session.encounter.lockedWager
      : session.wager;
    assertWager(definition.config, lockedWager);

    const cost = request.intent === 'baseSpin' ? spinCost(definition.config, lockedWager) : gp(0);
    if (request.intent === 'baseSpin') {
      try {
        assertFunds(adventurer.gpBalance, cost);
      } catch {
        throw new GameServiceError('insufficient_gp', 'Insufficient Gold Pieces for this wager');
      }
    }

    const debug = this.developerMode
      ? await this.persistence.getDebugArm(request.adventurerId, request.questId)
      : undefined;

    const rng = this.rngFactory();
    const evaluated = evaluate({
      definition,
      wager: lockedWager,
      intent: request.intent,
      encounter: session.encounter,
      rng,
      ...(debug ? { debug } : {}),
    });

    if (debug) {
      await this.persistence.putDebugArm(request.adventurerId, request.questId, undefined);
    }

    const commitId = newId('cmt');
    const balanceBefore = adventurer.gpBalance;
    let balanceAfter = balanceBefore;
    let encounter = evaluated.encounter;
    const encounterWinBefore = session.encounter?.encounterWin ?? gp(0);

    if (request.intent === 'baseSpin') {
      balanceAfter = addGp(subGp(balanceBefore, cost), evaluated.outcome.spinAward);
      if (evaluated.outcome.encounterTriggered) {
        encounter = beginEncounter(definition.config, definition.encounterPolicy, commitId, lockedWager, cost);
      } else {
        encounter = null;
      }
    } else if (encounter) {
      if (evaluated.outcome.encounterEnded) {
        balanceAfter = addGp(balanceBefore, encounter.encounterWin);
      }
    }

    adventurer.gpBalance = balanceAfter;
    await this.persistence.putAdventurer(adventurer);

    let plan = buildPresentationPlan(evaluated.outcome, encounter?.encounterWin);
    const found = encounter?.moduleState['questFound'];
    const target = encounter?.moduleState['questTarget'];
    if (evaluated.outcome.questCompletedThisSpin && typeof found === 'number' && typeof target === 'number') {
      plan = withQuestCompleteCounts(plan, found, target);
    }

    const committed: CommittedPlay = {
      commitId,
      requestId: request.requestId,
      intent: request.intent,
      adventurerId: request.adventurerId,
      questId: request.questId,
      wager: lockedWager,
      totalWager: cost,
      balanceBefore,
      balanceAfter,
      encounterWinBefore,
      encounterWinAfter: encounter?.encounterWin ?? gp(0),
      outcome: evaluated.outcome,
      presentationPlan: plan,
      encounter,
      timestamp: new Date().toISOString(),
    };

    session.gpBalance = balanceAfter;
    session.phase = 'presenting';
    session.pendingCommit = committed;
    session.encounter = encounter;
    session.lastOutcome = evaluated.outcome;
    await this.persistence.putSession(session);
    await this.persistence.putCommit(committed);

    await this.persistence.appendLedger(
      ledgerRow({
        kind: request.intent === 'baseSpin' ? 'base_spin' : 'free_spin',
        adventurerId: request.adventurerId,
        questId: request.questId,
        commitId,
        requestId: request.requestId,
        amount: evaluated.outcome.spinAward,
        balanceBefore,
        balanceAfter,
        detail: { outcome: evaluated.outcome, wager: lockedWager },
      }),
    );

    if (request.intent === 'freeSpin' && evaluated.outcome.encounterEnded) {
      await this.persistence.appendLedger(
        ledgerRow({
          kind: 'encounter_credit',
          adventurerId: request.adventurerId,
          questId: request.questId,
          commitId,
          requestId: request.requestId,
          amount: committed.encounterWinAfter,
          balanceBefore,
          balanceAfter,
          detail: { encounterWin: committed.encounterWinAfter },
        }),
      );
    }

    return committed;
  }

  async chooseEncounterOption(request: ChoiceRequest): Promise<QuestSessionView> {
    const session = await this.ensureSession(request.adventurerId, request.questId);
    if (!canChooseEncounter(session.phase) || !session.encounter) {
      throw new GameServiceError('illegal_phase', 'No Encounter choice is pending');
    }
    const definition = getQuestDefinition(request.questId);
    if (!definition.encounterPolicy?.applyChoice) {
      throw new GameServiceError('no_choice', 'This Quest has no Encounter choice');
    }
    const lockedTotal = gp(session.encounter.lockedWager.paylineBlock * session.encounter.lockedWager.gpPerLine);
    session.encounter = definition.encounterPolicy.applyChoice(
      session.encounter,
      request.choiceId,
      definition.config,
      lockedTotal,
    );
    session.phase = 'awaitingEncounterStart';
    await this.persistence.putSession(session);
    return session;
  }

  async beginEncounterPlay(adventurerId: AdventurerId, questId: QuestId): Promise<QuestSessionView> {
    const session = await this.ensureSession(adventurerId, questId);
    if (!canBeginEncounterPlay(session.phase) || !session.encounter) {
      throw new GameServiceError('illegal_phase', 'Encounter play cannot begin yet');
    }
    if (session.encounter.pendingChoice) {
      throw new GameServiceError('choice_required', 'Choose a Quest before beginning the Encounter');
    }
    session.phase = 'encounterReady';
    await this.persistence.putSession(session);
    return session;
  }

  async acknowledge(request: AcknowledgeRequest): Promise<QuestSessionView> {
    const session = await this.ensureSession(request.adventurerId, request.questId);
    if (!canAcknowledge(session.phase) || !session.pendingCommit) {
      // Idempotent: already acknowledged.
      return session;
    }
    if (session.pendingCommit.commitId !== request.commitId) {
      throw new GameServiceError('commit_mismatch', 'Acknowledgement does not match the pending commit');
    }
    const pending = session.pendingCommit;
    const needsChoice = Boolean(session.encounter?.pendingChoice);
    session.phase = phaseAfterAcknowledge({
      intent: pending.intent,
      encounterTriggered: pending.outcome.encounterTriggered,
      needsChoice,
      encounterEnded: pending.outcome.encounterEnded,
    });
    if (pending.outcome.encounterEnded) {
      session.encounter = null;
    }
    session.pendingCommit = null;
    const adventurer = await this.requireAdventurer(request.adventurerId);
    session.gpBalance = adventurer.gpBalance;
    await this.persistence.putSession(session);
    return session;
  }

  async inspect(adventurerId: AdventurerId, questId: QuestId): Promise<InspectView> {
    this.requireDeveloper();
    const session = await this.ensureSession(adventurerId, questId);
    return {
      session,
      lastOutcome: session.pendingCommit?.outcome ?? session.lastOutcome,
      encounter: session.encounter,
      rngImplementation: this.rngFactory().implementationId,
      armedDebug: (await this.persistence.getDebugArm(adventurerId, questId)) ?? null,
    };
  }

  async applyDeveloperCommand(
    adventurerId: AdventurerId,
    questId: QuestId,
    command: DeveloperCommand,
  ): Promise<InspectView> {
    this.requireDeveloper();
    const session = await this.ensureSession(adventurerId, questId);
    switch (command.type) {
      case 'forceStops':
        await this.persistence.putDebugArm(adventurerId, questId, { forceStops: command.stops });
        break;
      case 'forceWindow':
        await this.persistence.putDebugArm(adventurerId, questId, { forceWindow: command.window });
        break;
      case 'forceEncounter':
        await this.persistence.putDebugArm(adventurerId, questId, { forceEncounter: true });
        break;
      case 'forceModifier': {
        const allowed = questModifierIds(getQuestDefinition(questId));
        if (!allowed.has(command.placement.id)) {
          throw new GameServiceError('unsupported_modifier', 'This Quest has no such Card Modifier');
        }
        await this.persistence.putDebugArm(adventurerId, questId, { forceModifier: command.placement });
        break;
      }
      case 'forceGoldenEggGoose': {
        const allowed = questModifierIds(getQuestDefinition(questId));
        if (!allowed.has('golden_egg')) {
          throw new GameServiceError('unsupported_modifier', 'This Quest has no Golden Egg Modifier');
        }
        await this.persistence.putDebugArm(adventurerId, questId, { forceGoldenEggGoose: true });
        break;
      }
      case 'setEncounterState': {
        if (session.encounter) {
          session.encounter = {
            ...session.encounter,
            ...(command.remaining !== undefined ? { remaining: command.remaining } : {}),
            moduleState: { ...session.encounter.moduleState, ...command.moduleState },
          };
          await this.persistence.putSession(session);
        }
        break;
      }
      case 'setGp': {
        const adventurer = await this.requireAdventurer(adventurerId);
        const before = adventurer.gpBalance;
        adventurer.gpBalance = command.amount;
        await this.persistence.putAdventurer(adventurer);
        session.gpBalance = command.amount;
        await this.persistence.putSession(session);
        await this.persistence.appendLedger(
          ledgerRow({
            kind: 'developer_adjust',
            adventurerId,
            questId,
            amount: command.amount,
            balanceBefore: before,
            balanceAfter: command.amount,
            detail: { reason: 'developer setGp' },
          }),
        );
        break;
      }
      case 'resetQuest': {
        session.phase = 'ready';
        session.encounter = null;
        session.pendingCommit = null;
        session.lastOutcome = null;
        const definition = getQuestDefinition(questId);
        session.wager = defaultWager(definition.config);
        await this.persistence.putWager(adventurerId, questId, session.wager);
        await this.persistence.putSession(session);
        await this.persistence.putDebugArm(adventurerId, questId, undefined);
        break;
      }
      case 'resetAdventurer': {
        const adventurer = await this.requireAdventurer(adventurerId);
        adventurer.gpBalance = STARTING_GP;
        await this.persistence.putAdventurer(adventurer);
        for (const definition of listQuestDefinitions()) {
          const reset = await this.ensureSession(adventurerId, definition.config.id);
          reset.phase = 'ready';
          reset.encounter = null;
          reset.pendingCommit = null;
          reset.lastOutcome = null;
          reset.gpBalance = STARTING_GP;
          reset.wager = defaultWager(definition.config);
          await this.persistence.putWager(adventurerId, definition.config.id, reset.wager);
          await this.persistence.putSession(reset);
          await this.persistence.putDebugArm(adventurerId, definition.config.id, undefined);
        }
        break;
      }
      default: {
        const _never: never = command;
        return _never;
      }
    }
    return this.inspect(adventurerId, questId);
  }

  private requireDeveloper(): void {
    if (!this.developerMode) {
      throw new GameServiceError('forbidden', 'Developer Mode is not enabled');
    }
  }

  private async requireAdventurer(id: AdventurerId): Promise<AdventurerSummary> {
    const row = await this.persistence.getAdventurer(id);
    if (!row) {
      throw new GameServiceError('not_found', 'Adventurer not found');
    }
    return row;
  }

  private async ensureSession(adventurerId: AdventurerId, questId: QuestId): Promise<QuestSessionView> {
    const existing = await this.persistence.getSession(adventurerId, questId);
    if (existing) {
      const adventurer = await this.requireAdventurer(adventurerId);
      existing.gpBalance = adventurer.gpBalance;
      existing.lastOutcome = existing.lastOutcome ?? null;
      return existing;
    }
    const adventurer = await this.requireAdventurer(adventurerId);
    const definition = getQuestDefinition(questId);
    const wager = (await this.persistence.getWager(adventurerId, questId)) ?? defaultWager(definition.config);
    const session: QuestSessionView = {
      adventurerId,
      questId,
      phase: 'ready',
      wager,
      gpBalance: adventurer.gpBalance,
      encounter: null,
      pendingCommit: null,
      lastOutcome: null,
    };
    await this.persistence.putWager(adventurerId, questId, wager);
    await this.persistence.putSession(session);
    return session;
  }
}

export function mergeDebug(base: DebugOverrides | undefined, extra: DebugOverrides): DebugOverrides {
  return { ...base, ...extra };
}
