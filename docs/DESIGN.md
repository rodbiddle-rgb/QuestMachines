# QuestMachines — Design Review

**Status:** Design approved. Prototype implementation is in the repository. Mathematics remain provisional (see `docs/math/initial-simulation.md`).

**Scope:** Architecture, interfaces, state machines, testing, and an ordered implementation plan for a browser-first fantasy spinning-reel platform. The first prototype must run two deliberately different Quests — **ORC ATTACK** and **GOOSE WISH** — on one generic engine.

This document uses Australian/British English. Project terms (Card, Encounter, Gold Piece / GP, Modifier, Sub-Encounter) are used as specified.

**Implementation of the application has begun; this document remains the approved design.**

---

## How to read this

1. **Part I** — specification review, with owner decisions recorded.
2. **Part II** — architecture (approved, with corrections in this revision).
3. **Part III** — review pack A–H.

Paytable amounts, strip weights, Quest-bounty multipliers, Survivor Encounter frequency, Golden Egg appearance rate, and the Golden Egg multiplier are **mathematics tuning parameters**. They live in versioned Quest configuration and are adjusted through the headless simulator. They are not owner decisions at Design time unless a rule (not a number) is missing.

---

# Part I — Specification review

## 1. What remains settled

- Layered authority: Shell → presentation host → Game Service interface → Local Game Service, later replaceable by a remote authoritative service.
- Browser prototype, no device lockouts, not gambling-certified.
- Deliberate Spin, no autoplay, no automatic Max Bet, no silent wager reduction.
- Outcome committed before presentation; animation cannot change it.
- Encounter is persistent, locks wager, accumulates Encounter Win, credits once when the Encounter economically completes.
- Configuration for ordinary differences; policies for unusual mechanics.
- Versioned Quest configs; audit that can reconstruct committed play.
- Deterministic RNG behind an interface; Developer Mode through the real engine.
- Player sees current GP only. Audit, statistics, RTP, and Max Payout are not player-facing.
- Both Quests available immediately. No progression, achievements, or statistics pages.

## 2. Internal tensions (not errors)

### 2.1 RTP invariance versus line-dependent extras

Theoretical RTP must remain materially stable across wager and payline options. Bet size changes award magnitude, not probability.

Line wins, Caper line wins, and Quest bounty (multiplier × total triggering wager) scale with purchased stake, so those components can stay RTP-stable.

**Golden Egg enhancement** applies per qualifying **left-to-right** five-Card payline whose Reel 5 cell carries the Egg. Which physical lines are active changes how often that geometry occurs. One-line play uses only the middle line, so Eggs on the top or bottom Reel 5 cells never enhance that stake. That is a consequence of the approved rule, not a reason to change it.

Simulation must report RTP at **every** payline block and treat material drift as a mathematics defect to be tuned in config (strips, Egg rate, Egg multiplier), not by engine special cases.

### 2.2 Paying-spin frequency is defined only at full paylines

ORC ATTACK targets about one paying spin per three to four spins **at full paylines**. Fewer purchased lines will reduce hit frequency. That is expected.

### 2.3 Navigation lock versus Encounter suspend versus crash recovery

| Situation | Player navigation | Restoration |
| --- | --- | --- |
| Base game, Ready | Questboard allowed | n/a |
| Base or Encounter, committed result not yet acknowledged | **Locked** | Replay presentation of the **same** commit; never draw a new outcome; never re-credit |
| Encounter, waiting for Quest choice or next Free Spin | **Suspend allowed** | Resume that Quest’s suspended state |
| Encounter, Caper presentation in progress | **Locked** | Replay remaining committed Caper steps |

Do not auto-spin on restore.

Each Adventurer may hold **one independent suspended session per Quest**. ORC ATTACK and GOOSE WISH may both be suspended at once. Entering a Quest resumes that Quest only.

### 2.4 Natural Survivor versus Wild-assisted interpretations

On one payline/direction, evaluate all valid interpretations and pay only the highest. Natural Survivor combinations use the Survivor paytable. Wild-assisted ordinary combinations pay `assistedMultiplier` × the natural Card award (ORC ATTACK starting value 2; does not stack). Do not add Survivor-of-a-kind and an assisted premium on the same line.

## 3. Owner decisions (this review)

### OPEN-1 — GOOSE WISH paytable — decided

Do **not** freeze a final GOOSE WISH paytable in Design.

Required hierarchy (strictly increasing awards at each of 3 / 4 / 5, preserving player expectation):

`Rogue < Fighter < Wizard < Cleric < Ring < Tower < Feather < Apprentice < Goose`

The paytable is **Quest configuration**. Implementation may load a starting analysis table that respects this hierarchy. Final values are developed and tuned in the headless simulator during Implement/Operate. Changing those numbers must not require engine changes.

GOOSE WISH targets remain:

- approximately 90% theoretical RTP
- high volatility
- meaningful ordinary base-game wins
- high variance caused primarily by Caper, not by a barren base game

### OPEN-2 — Golden Egg bonus — decided

Applies **per qualifying payline**, not once per spin.

A payline qualifies when:

- it is active
- it is evaluated **left-to-right**
- it has a five-Card winning interpretation
- the Reel 5 Card on that payline carries the Golden Egg Modifier

Each such payline receives its own enhancement.

Starting analysis value: **Golden Egg qualifying payline award = 2 × that payline’s normal award** (the award already selected as the highest valid interpretation, already scaled by GP per line). This is a **multiplier**, not a fixed GP prize. It is configurable and simulation-tunable.

Right-to-left wins do **not** receive Golden Egg enhancement merely because they originate on Reel 5.

Record Egg enhancement as its own award component in the audit, not silently folded into the Card pay so that simulation can attribute it.

### OPEN-3 — Golden Egg during Caper — decided

Golden Egg enhancement does **not** re-trigger during Caper temporary evaluations.

The original static Free Spin window receives all applicable Golden Egg awards **before** Caper begins.

Caper evaluations calculate **ordinary payline awards only**.

Temporary Goose substitutions must not generate new Golden Egg awards.

The Golden Egg Modifier **remains attached** to the original triggering Goose for presentation and state reconstruction. It does not travel. Temporary Geese do not inherit it.

### OPEN-4 — Free Spin retrigger arithmetic — decided

Use the requirement literally.

If the game displays **8 Free Spins Remaining** when a retrigger resolves:

`8 + 15 = 23` Free Spins Remaining.

The active Free Spin must not be deducted twice. Exact counter semantics: §11.3.

### OPEN-5 — Suspended Encounters — decided

Yes. One independently suspended state **per Quest** per Adventurer. Both initial Quests may hold suspended Encounters simultaneously. Entering a Quest with suspended state resumes that state.

### OPEN-10 — 20-line map — decided

The conventional 5×3 twenty-payline map in §10.1 is approved, provided:

- every line is explicit configuration data
- paylines are not hard-coded in the engine
- 1-line selection is the primary line (middle straight)
- the first 5 lines are a sensible 5-line subset
- the first 10 lines are a sensible 10-line subset
- 20 activates the complete map

GOOSE WISH uses the first 10 lines of the **same** map, evaluated in both directions. Direction is not purchased separately.

### OPEN-12 — Triggering Spin — decided

A Spin that triggers an Encounter is still a normal paid base Spin.

Sequence:

1. Wager committed.
2. Base Spin outcome generated.
3. Base paylines evaluated (plus applicable extra awards on that base window).
4. Base Spin award economically settled/credited to **main GP**.
5. Encounter trigger recognised.
6. Encounter initialised with **Encounter Win = 0**.
7. Triggering wager configuration inherited and locked.
8. Encounter proceeds (Quest choice if required, then Free Spins).

The base Spin award is **not** included in Encounter Win.

### Settlement versus presentation acknowledgement — decided

See [ADR 0006](adr/0006-settlement-vs-acknowledgement.md) and §8.4.

Economic settlement must never depend on presentation completing. `acknowledge()` only allows the state machine to leave a presenting phase.

### Caper evaluation — decided

The original Free Spin window is economically evaluated **once** (ordinary paylines, scatter/retrigger, Golden Egg awards if any).

Then every eligible Caper transformation creates a **separate payout evaluation** of the temporary window. Repeated winning paylines across separate Caper steps intentionally pay repeatedly. Those awards accumulate into Encounter Win.

Caper temporary evaluations must **not** trigger:

- Wish retriggers
- another Encounter
- another Caper
- Golden Egg awards
- RNG calls
- wagers
- Free Spin consumption

## 4. Minor design defaults (not blocking)

These were unspecified. They do not change Quest rules. They are recorded so implementation does not invent them later; they may be overridden without redesigning the engine.

| Topic | Default |
| --- | --- |
| Duplicate Adventurer display names | Allowed; identity is `adventurerId` |
| Moneylender | Shell and Quest overlay in Ready / Encounter-wait; not during locked presentation |
| Developer Mode entry | `?dev=1`, persisted on the device; not a player-facing control |
| Audit retention | Full per-Adventurer ledger in the prototype; Developer Reset may clear; not a production policy |
| Equal payline interpretations | Highest award, then longest match, then stable Card order from the Quest paytable |

## 5. Where the specification will still cause work (not contradictions)

1. ORC ATTACK’s starting Survivor 5-oak (5,000 × GP per line) and large Quest bounties will fight medium-low volatility unless those events are rare. Tune in config.
2. Caper recoverability is a committed-step playback problem. Phaser must not re-query the engine.
3. Secret strips in a browser bundle are a later-server problem. Public vs secret config split is mandatory now.
4. Two tabs can double-commit without an exclusive Adventurer lock. Lock in Local Game Service v1.
5. “Approximately 90.0% RTP” with integer GP will not be an exact `90.0000%`. Reports use observed ratios and intervals.

---

# Part II — Architecture

## 6. Architectural summary

```
┌─────────────────────────────────────────────────────────┐
│ Fantasy Shell (React)                                   │
│  Adventurer Gate, Questboard, overlays, GP purse,       │
│  device audio toggles, Developer panel (gated)          │
└─────────────┬───────────────────────────────────────────┘
              │ Quest play surface only
┌─────────────▼───────────────────────────────────────────┐
│ Presentation host (Phaser, isolated canvas)             │
│  Plays a committed PresentationPlan. No RNG. No rules.  │
└─────────────┬───────────────────────────────────────────┘
              │ async DTO, never engine imports
┌─────────────▼───────────────────────────────────────────┐
│ GameService interface                                   │
│  commitSpin, acknowledge, chooseEncounter, treasury…    │
└─────────────┬───────────────────────────────────────────┘
              │ local today — HTTP later
┌─────────────▼───────────────────────────────────────────┐
│ Local Game Service                                      │
│  persistence, locks, audit, Developer commands          │
│  calls engine.evaluate()                                │
│  persists economic commits BEFORE resolving             │
└─────────────┬───────────────────────────────────────────┘
              │
┌─────────────▼───────────────────────────────────────────┐
│ Engine (pure TypeScript, Node-safe)                     │
│  wager, strips, window, paylines, scatter, Encounter    │
│  + registered mechanic policies from Quest definitions  │
└─────────────────────────────────────────────────────────┘
```

**Non-negotiable:** the client does not choose windows. It receives stops, Modifiers, evaluations, awards, Encounter patches, and a presentation plan.

**Non-negotiable:** ORC ATTACK and GOOSE WISH files may import the engine; the engine may not import them and may not switch on Quest ID.

**Non-negotiable:** money moves at commit, not at acknowledgement.

## 7. Recommended stack (approved)

Chosen for mathematics, testability, browser performance, and readability.

At **implementation time**, use the current supported stable **patch/minor** of TypeScript 6, React 19, Vite 8, and Phaser 4. Design prose must not be treated as a pin of a specific `x.y.z`.

| Layer | Choice | Why |
| --- | --- | --- |
| Language | **TypeScript 6**, `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes` | Game math must not hide `undefined`. |
| App shell | **React 19** + **Vite 8** | Gate, Questboard, overlays, settings. |
| Routing | **React Router 7** (client-side) | Gate, Questboard, Quest. |
| Reels / theatre | **Phaser 4** isolated in a host component | Current stable Phaser line. Engine does not depend on it. |
| Engine runtime | Same TS compiled for browser **and** Node | Play, tests, sim, future server. |
| Tests | **Vitest** (Node for engine; jsdom only for shell) | No parallel rules implementation. |
| Simulation | **Node CLI** (`src/sim`) | Millions of spins; no canvas. |
| Persistence | **IndexedDB** via a tiny typed repository | Audit outgrows `localStorage`. Device audio may use `localStorage`. |
| Config validation | **Zod** | Invalid strips or paytables fail at load. |
| Linting | ESLint + typescript-eslint + **import boundaries** | Prevents client → engine evaluation imports. |
| Formatting | Prettier | Uninteresting consistency. |
| RNG production | `crypto.getRandomValues` through `Rng` | Unbiased integers; never `Math.random` in game code. |
| RNG test | Seeded 32-bit generator (PCG32 or equivalent) | Deterministic fixtures. |
| CSS | Design tokens + CSS modules | Custom fantasy theme. |

Explicitly **not** chosen: XState, Redux/Zustand, Tailwind, npm workspaces, Phaser-React binding libraries, fractional-money libraries.

**Phaser 4 caveat:** young major line. If host integration fails, swap only `src/client/presentation`.

## 8. Repository layout

Single package. Australian/British file names and comments.

```
QuestMachines/
  README.md
  docs/
    DESIGN.md
    adr/
    math/                     ← sim commentary during Operate
  src/
    shared/
    engine/                   ← NO react, NO phaser, NO idb
    quests/
      registry.ts
      orc-attack/
      goose-wish/
    game-service/
      contract.ts
      local/
    sim/
    client/
  tests/
  public/assets/
```

**Import law (linted):**

| From | May import |
| --- | --- |
| `engine` | `shared` only |
| `quests` | `shared`, `engine` |
| `game-service` | `shared`, `engine`, `quests` |
| `sim` | `shared`, `engine`, `quests`, `game-service` (in-memory adapter) |
| `client` | `shared`, `game-service/contract` |

## 9. Game Service interface

Async and transport-agnostic. Local implementation persists an **economic** commit **before** resolving the Promise.

### 9.1 Public versus secret configuration

```
PublicQuestConfig    — name, flavour, tags, layout, paylines, paytable,
                       wild/scatter rules as player-visible text,
                       asset keys, audio keys, wager options.

SecretQuestConfig    — reel strips, Modifier probabilities, Encounter
                       strip substitutions, generation constants.
```

The client animates from the **committed window**. Cosmetic display strips must not determine stops.

Paytables are public configuration so Rules/Paytable overlays can render them. Changing a paytable value is a Quest version bump, not an engine change. GOOSE WISH hierarchy is validated against config, not hard-coded in evaluation.

### 9.2 Contract (shape, not frozen identifiers)

```typescript
interface GameService {
  listQuestSummaries(): Promise<QuestSummary[]>;
  getPublicQuestConfig(questId: QuestId): Promise<PublicQuestConfig>;

  listAdventurers(): Promise<AdventurerSummary[]>;
  createAdventurer(name: string): Promise<AdventurerSummary>;

  getDeviceSettings(): Promise<DeviceSettings>;
  setDeviceSettings(settings: DeviceSettings): Promise<void>;

  getTreasury(adventurerId: AdventurerId): Promise<TreasuryView>;
  advanceFromMoneylender(adventurerId: AdventurerId): Promise<TreasuryView>;

  getWager(adventurerId: AdventurerId, questId: QuestId): Promise<WagerSettings>;
  setWager(
    adventurerId: AdventurerId,
    questId: QuestId,
    wager: WagerSettings,
  ): Promise<WagerSettings>;

  enterQuest(adventurerId: AdventurerId, questId: QuestId): Promise<QuestSessionView>;
  leaveQuest(adventurerId: AdventurerId, questId: QuestId): Promise<void>;

  commitSpin(request: CommitSpinRequest): Promise<CommittedPlayView>;
  chooseEncounterOption(request: ChoiceRequest): Promise<QuestSessionView>;
  acknowledge(request: AcknowledgeRequest): Promise<QuestSessionView>;

  inspect(adventurerId: AdventurerId, questId: QuestId): Promise<InspectView>;
  applyDeveloperCommand(command: DeveloperCommand): Promise<InspectView>;
}
```

`CommitSpinRequest` includes `requestId` (economic idempotency), `intent: 'baseSpin' | 'freeSpin'`, and the expected wager snapshot. Mismatch is an error, never a silent coerce.

Insufficient GP returns a typed error. The service never reduces paylines or GP per line to make the Spin fit.

`chooseEncounterOption` persists the locked Quest target. It does not pay Gold.

### 9.3 Three kinds of session data

| Kind | What it is | Who mutates it | Survives crash |
| --- | --- | --- | --- |
| **Authoritative economic state** | Main GP, Encounter Win, Free Spin counters, locked wager, committed outcomes, ledger rows | `commitSpin`, Moneylender, Developer adjust, Encounter choice (target only) | Yes, as soon as the commit Promise has resolved |
| **Presentation state** | Active `commitId`, index into `PresentationPlan`, on-screen purse lag | Client playing the plan | Reconstructible from the committed DTO; cursor may reset to the start of that commit |
| **Presentation acknowledgement** | “This commit has been shown” | `acknowledge(commitId)` | Yes, as a phase flag only |

### 9.4 `acknowledge()` is not a cashier

`acknowledge(commitId)` means only:

> The client has finished presenting this already-committed result, so the session may leave the current `Presenting*` phase.

It must **never**:

- evaluate paylines
- call RNG
- change awards
- credit main GP
- add to Encounter Win
- consume or grant Free Spins
- apply Quest bounty

If `acknowledge` is never called, the ledger is still correct. The session remains in a presenting phase until ack or restore. Restore replays the same `CommittedPlayView`. Replaying cannot re-credit because credit already happened at commit.

**Idempotency:**

- `commitSpin(requestId)` — second call with the same id returns the original economic commit; it does not spin again.
- `acknowledge(commitId)` — second call is a no-op on money; returns the current session view.
- Presentation replay — read-only against the commit DTO.

### 9.5 When money actually moves

**Base Spin commit** (atomic persist, then resolve):

1. Deduct total wager from main GP.
2. Generate outcome.
3. Evaluate base window.
4. `mainGp += baseSpinAwards`.
5. If Encounter triggered: create Encounter with `encounterWin = 0`, lock wager, set Free Spin counters (§11.3). Do **not** add `baseSpinAwards` to Encounter Win.
6. Persist ledger + session, including presentation plan. `balanceAfter` is the post-credit main GP.

**Free Spin commit** (atomic persist, then resolve):

1. Consume one remaining Free Spin (§11.3) — once.
2. Generate outcome (Encounter reel-set if policy says so).
3. Evaluate **static** window: ordinary paylines, scatter retrigger, extra awards (including Golden Egg).
4. If Caper triggers: resolve all Caper steps with ordinary paylines only; add Caper awards.
5. `encounterWin +=` static awards + Caper awards. Main GP unchanged.
6. Apply Encounter progress (Survivor tally, freeze at target).
7. If scatter retrigger: `remaining += 15` (literal; see §11.3).
8. If `remaining === 0` after retrigger handling: this commit **ends the Encounter economically**:
   - add Quest bounty to `encounterWin` if the Quest completed
   - `mainGp += encounterWin`
   - mark Encounter closed on the session
   - ledger records the Encounter credit as part of this same atomic persist (distinct from Moneylender; not mixed into the triggering base Spin)
9. Persist. Presentation of totals happens after this.

**On-screen purse:** may continue to show `balanceBefore` until the presentation script reaches Total Spin Win or Encounter complete. That is display lag, not delayed settlement.

## 10. Core engine interfaces

### 10.1 Gold Piece

```typescript
type Gp = number & { readonly __brand: 'Gp' };
```

Runtime assertions: `Number.isInteger(n) && n >= 0` for balances and awards. Wager must be `> 0`. No division in the award path.

### 10.2 Evaluation pipeline

`engine.evaluate(input): EngineResult`

Always in this order:

1. Validate phase and wager (pure; service already checked funds).
2. Select reel-set via `ReelSetPolicy`.
3. Draw stop indices — one unbiased integer per reel.
4. Build visible window (three consecutive symbols per reel, wrap).
5. Run `ModifierPolicy[]` (further RNG; draw order is versioned).
6. Evaluate scatter **only if** `EvaluationMode` allows encounter side-effects (static windows: yes; Caper steps: no).
7. Evaluate every **active** payline × every **configured** direction; per pair, keep the single highest interpretation.
8. Run extra awards **only if** mode allows (Golden Egg on static windows; never on Caper steps).
9. Update Encounter progress via `EncounterPolicy` (static Free Spin only).
10. If a Sub-Encounter policy triggers on the **static** result, fully resolve it now. Each Caper step calls the payline evaluator with `EvaluationMode.caperTemporary`.
11. Assemble `Outcome`, economic `EncounterStatePatch`, optional `PresentationPlan`.
12. Return. The service persists economic effects, then responds.

```typescript
type EvaluationMode =
  | 'baseStatic'
  | 'freeSpinStatic'
  | 'caperTemporary';
```

| Mode | Paylines | Scatter / retrigger / new Encounter / new Caper | Golden Egg awards | RNG | Wager | Free Spin consume |
| --- | --- | --- | --- | --- | --- | --- |
| `baseStatic` | yes | yes (may start Encounter) | yes | already drawn for this spin | already committed | no |
| `freeSpinStatic` | yes | retrigger only (no nested Encounter) | yes | already drawn | no | already consumed once at commit start |
| `caperTemporary` | yes (ordinary awards only) | **no** | **no** | **no** | **no** | **no** |

Simulation uses `includePresentationPlan: false`.

### 10.3 Wild evaluation (config-driven)

```typescript
interface WildConfig {
  cardId: CardId;
  substitutesFor: 'ordinaryCards';
  neverSubstitutesFor: CardId[];
  naturalCombinationPays: boolean;
  assistedMultiplier: number;       // ORC ATTACK starting 2; GOOSE WISH 1
  assistedMultiplierStacks: false;
  minMatch: 3;
}
```

`assistedMultiplier` is a tuning parameter in config, not a Quest ID branch.

### 10.4 Scatter (config-driven)

```typescript
interface ScatterConfig {
  cardId: CardId;
  evaluation: 'scatteredVisible';
  triggerAt: 3;
  extraAtFourOrFive: 'none';
  scatterPaytable: null;
  awardFreeSpins: 15;
  retrigger: { additionalFreeSpins: 15 };
}
```

Trigger does not require max paylines.

### 10.5 Mechanic policies

```typescript
interface QuestDefinition {
  config: QuestConfig;
  reelSetPolicy?: ReelSetPolicy;
  modifierPolicies: ModifierPolicy[];
  extraAwardPolicies: ExtraAwardPolicy[];
  encounterPolicy?: EncounterPolicy;
  subEncounterPolicies: SubEncounterPolicy[];
}

interface ExtraAwardPolicy {
  evaluate(ctx: EvaluationContext): Award[];
}

interface SubEncounterPolicy {
  shouldTrigger(ctx: FreeSpinStaticContext): boolean;
  resolve(ctx: FreeSpinStaticContext): SubEncounterResolution;
}
```

`SubEncounterResolution.steps[]` each contain a full window snapshot, ordinary payline evaluations, and awards. **Caper `resolve` must not accept or call `Rng`.**

Golden Egg *placement* is a `ModifierPolicy` (uses RNG once on the static spin). Golden Egg *enhancement* is an `ExtraAwardPolicy` that no-ops unless `EvaluationMode` is static and the line qualifies (OPEN-2). The multiplier is read from config.

The engine never mentions Survivor, Hiding Place, Goose, Wish, Golden Egg, or Caper by those names.

### 10.6 Presentation plan

Linear commands derived from the already-committed outcome. Fast Resolve (deferred) is “skip remaining commands”. Crash restore replays from the start of the commit (or from a stored cursor if one is persisted). Replay is not a new evaluate.

Command kinds (illustrative): `spinReelsToWindow`, `applyModifierVisual`, `highlightPayline`, `showSpinTotal`, `showEncounterTrigger`, `caperStep`, `showQuestComplete`, `showEncounterTotal`.

Quest choice is a **session phase** (`AwaitingEncounterChoice`), not a skippable visual command that could be mistaken for settlement.

Caper theatre in `client/quest-theatre/` **plays** `caperStep` data. It does not implement Caper.

## 11. Quest configuration schema

Versioned, JSON-serialisable, Zod-validated. Functions are not allowed in config. Mathematics knobs are fields, not engine constants.

```typescript
interface QuestConfig {
  id: QuestId;
  version: string;
  metadata: {
    name: string;
    shortFlavour: string;
    mechanicTags: string[];
  };
  layout: { reelCount: number; rowCount: number };
  cards: CardDefinition[];
  paytableHierarchy?: CardId[];    // validation: strictly increasing awards
  reelSets: Record<ReelSetId, ReelStrip[]>;
  defaultReelSet: ReelSetId;
  paylines: PaylineDefinition[];
  paylineBlocks: number[];         // first N lines of paylines[]
  payDirections: Array<'L2R' | 'R2L'>;
  wager: {
    gpPerLineOptions: Gp[];
    defaultPaylineBlock: number;
    defaultGpPerLine: Gp;
  };
  paytable: Record<CardId, { 3?: Gp; 4?: Gp; 5?: Gp }>;
  wild: WildConfig;
  scatter: ScatterConfig;
  modifiers?: ModifierConfig[];    // includes Golden Egg multiplier
  assets: AssetManifest;
  audio: Record<AudioCueId, AssetId>;
}

interface PaylineDefinition {
  id: number;                      // player-facing 1-based
  rows: number[];                  // length reelCount, 0 = top
}

interface GoldenEggModifierConfig {
  id: 'golden_egg';
  reelIndex: 4;                    // Reel 5, 0-based
  maxPerSpin: 1;
  probabilityPerTenThousand: number; // starting analysis 1000 = 10%
  rowSelection: 'uniformVisible';
  qualifyingPaylineMultiplier: number; // starting analysis 2
  qualifyingDirections: ['L2R'];
  qualifyingMinMatch: 5;
  appliesTo: 'staticWindowOnly';
}
```

GOOSE WISH `paytableHierarchy`:

`['rogue','fighter','wizard','cleric','ring','tower','feather','apprentice','goose']`

A starting analysis paytable is **config data created at implementation**, not designed here. Tests assert the hierarchy. The simulator tunes the numbers and any bump is a Quest version, not an engine change.

### 11.1 Approved 5×3 twenty-line map

Rows: `0` top, `1` middle, `2` bottom. Entire table is Quest configuration.

| Line | Rows | Notes |
| ---: | --- | --- |
| 1 | 1,1,1,1,1 | Primary line: middle straight |
| 2 | 0,0,0,0,0 | Top straight |
| 3 | 2,2,2,2,2 | Bottom straight |
| 4 | 0,1,2,1,0 | V |
| 5 | 2,1,0,1,2 | Inverted V |
| 6 | 0,0,1,2,2 | |
| 7 | 2,2,1,0,0 | |
| 8 | 1,2,2,2,1 | |
| 9 | 1,0,0,0,1 | |
| 10 | 0,1,0,1,0 | |
| 11 | 2,1,2,1,2 | |
| 12 | 1,0,1,0,1 | |
| 13 | 1,2,1,2,1 | |
| 14 | 0,1,1,1,0 | |
| 15 | 2,1,1,1,2 | |
| 16 | 1,1,0,1,1 | |
| 17 | 1,1,2,1,1 | |
| 18 | 0,2,0,2,0 | |
| 19 | 2,0,2,0,2 | |
| 20 | 0,2,2,2,0 | |

**Why the blocks are sensible:**

- **1 line** — line 1 only: the conventional middle payline. A player buying one line is buying the most readable path, not an edge zigzag.
- **5 lines** — lines 1–5: three horizontals plus both diagonals (V and inverted V). That is the standard short map covering the whole window without clutter.
- **10 lines** — lines 1–10: the 5-line set plus the usual additional bends. GOOSE WISH’s complete physical map.
- **20 lines** — the full table. ORC ATTACK’s complete physical map.

Blocks mean “the first N entries of `paylines[]`”, never an arbitrary subset and never engine-hard-coded indices.

ORC ATTACK: 20 lines, L→R only, blocks `[1, 5, 10, 20]`.

GOOSE WISH: lines 1–10 of this same table, L→R **and** R→L, blocks `[1, 5, 10]`. Maximum base wager 10 × 10 GP = 100 GP.

## 12. Spin and Encounter state machines

Handwritten, exhaustive switches, tested with transition tables. Illegal transitions throw.

### 12.1 Quest session (per Adventurer × Quest)

Independent sessions: suspending GOOSE WISH does not affect ORC ATTACK.

```
                    enterQuest
                         │
                         ▼
                    ┌─────────┐
         ┌──────────│  Ready  │◄──────────────────────────────┐
         │          └────┬────┘                               │
         │  setWager / leave / moneylender overlay            │
         │               │ commitSpin (base)                  │
         │               │ ECONOMIC: wager + base awards      │
         │               ▼                                    │
         │         PresentingSpin                             │
         │               │                                    │
         │               ▼                                    │
         │        PresentingLineWins                          │
         │               │                                    │
         │               ▼                                    │
         │        PresentingTotal                             │
         │               │ acknowledge (presentation only)    │
         │               ├──────── no Encounter ──────────────┘
         │               │
         │               ▼
         │        EncounterStarting  (Encounter Win already 0)
         │               │
         │               ├─ policy prompt? ─► AwaitingEncounterChoice
         │               │                         │ chooseEncounterOption
         │               │                         │ (locks target, no GP)
         │               ▼                         ▼
         │        EncounterReady ◄────────────────┘
         │               │
         │               │ leaveQuest = suspend this Quest only
         │               │ commitSpin (freeSpin)
         │               │ ECONOMIC: consume remaining once;
         │               │ awards → Encounter Win;
         │               │ if remaining 0 after retrigger:
         │               │   bounty if due; credit Encounter Win to main GP
         │               ▼
         │        PresentingFreeSpin (+ optional PresentingSubEncounter
         │         then PresentingEncounterComplete if this commit ended it)
         │               │ acknowledge (presentation only)
         │               ├─ Encounter still open ──► EncounterReady
         │               └─ Encounter already credited ──► Ready
```

Wager changes: legal only in `Ready`.

Navigation: legal in `Ready`, `EncounterReady`, `AwaitingEncounterChoice`. UI-locked during `Presenting*`. Crashes restore presenting or wait states without a new outcome.

### 12.2 Free Spin counter semantics (OPEN-4)

Three integers plus one optional active commit. Names are illustrative; the meanings are not.

| Field | Meaning |
| --- | --- |
| `remaining` | Free Spins **not yet started**. This is the player-facing **Free Spins Remaining**. |
| `completed` | Free Spins whose outcomes have been **economically committed**. |
| `awarded` | Total Free Spins granted this Encounter (15 at start, plus 15 per retrigger). Informational. |
| `activeCommitId` | If presenting, the in-progress committed Free Spin. Not a second decrement source. |

**Invariant:** a Free Spin is deducted from `remaining` **exactly once**, at the start of its `commitSpin`. Acknowledgement must not decrement. Retrigger must not decrement. Caper must not decrement.

**Encounter initialisation (after triggering base Spin is settled):**

- `awarded = 15`
- `remaining = 15`
- `completed = 0`
- `encounterWin = 0`
- `activeCommitId = null`

Player-facing at EncounterReady: **15 Free Spins Remaining**.

**Starting a Free Spin (`commitSpin` intent `freeSpin`):**

1. Require `remaining > 0` and no conflicting un-committed work.
2. `remaining -= 1`  ← the only consumption of this spin.
3. Draw, evaluate static window, maybe Caper, maybe retrigger, maybe end Encounter.
4. `completed += 1`.
5. If retrigger on this static window: `remaining += 15` and `awarded += 15`.
6. Persist. Do **not** subtract 1 again.

**Literal retrigger example:**

- Before this spin started, `remaining` was 9 (nine not yet started).
- Commit begins: `remaining = 8`. This spin is now the active spin. Player-facing Remaining during resolution is **8**.
- Retrigger resolves: `remaining = 8 + 15 = 23`.
- There is no further decrement for this spin. After acknowledgement, EncounterReady shows **23 Remaining**.

If consumption were repeated at the end, the player would see 22. That is forbidden.

**Display rules (so the UI cannot invent a fourth counter):**

- **Remaining** = `remaining` (not yet started). During an active spin, that already excludes the spin in progress.
- **In progress** = `activeCommitId !== null` (presentation only).
- **Completed** = `completed`.
- Never derive Remaining as `awarded - completed` after a retrigger without also accounting for the in-progress spin; use the stored `remaining` field as the source of truth.

**Encounter end:** after retrigger handling, if `remaining === 0`, the same commit credits Encounter Win to main GP. Presentation may still show the last Free Spin, Caper, Quest complete, and Encounter total. Acknowledgement then returns to `Ready`.

Caper does not change `remaining`, `completed`, or `awarded`.

### 12.3 Caper inside one Free Spin commit

All of this is one `evaluate` / one economic commit:

1. Consume `remaining` once (§12.2).
2. Build window; maybe place Golden Egg (RNG).
3. Evaluate static window (`freeSpinStatic`): ordinary paylines, Wish retrigger, Goose wilds, Golden Egg awards.
4. If Encounter is active and Egg is on a Goose on Reel 5: for each traversal cell, if the Card is Goose or Wish skip; else clone window, substitute Goose, evaluate `caperTemporary`, record step, restore.
5. Sum Caper step awards into this commit’s contribution to Encounter Win.
6. Return static result + `caperSteps`.

Traversal order:

```
R5r0, R5r1, R5r2, R4r0, R4r1, R4r2, R3r0, R3r1, R3r2,
R2r0, R2r1, R2r2, R1r0, R1r1, R1r2
```

(Reels numbered 1–5 left to right; rows 0 top.)

## 13. Persistence and audit

### 13.1 Stores

| Store | Key | Notes |
| --- | --- | --- |
| `adventurers` | `adventurerId` | Display name, createdAt, `gpBalance` (authoritative) |
| `wagerSettings` | `(adventurerId, questId)` | Default 1×1 on first entry |
| `sessions` | `(adventurerId, questId)` | Independent; both Quests may be non-Ready |
| `ledger` | auto-increment | Append-only |
| `deviceSettings` | `localStorage` | Music, sounds, dev flag |

Exclusive lock per Adventurer so a second tab cannot `commitSpin`.

### 13.2 Ledger kinds

`base_spin` | `free_spin` | `encounter_credit` | `moneylender` | `developer_adjust`

`encounter_credit` may be written in the same atomic persist as the last `free_spin`. It is still a distinct kind so Moneylender and Encounter completion cannot be confused.

A Spin row includes at least: Adventurer, timestamp, engine version, Quest id/version, balances, wager, RNG metadata, stops, window, modifiers, payline interpretations, spin award, Encounter trigger flag, Encounter snapshot (remaining / completed / awarded / encounterWin), `commitId`.

Keep old `QuestConfig` versions in source, keyed by `questVersion`.

### 13.3 Encounter blob

`encounterId`, triggering `commitId`, locked wager, `remaining` / `completed` / `awarded`, `encounterWin`, phase, `moduleState`, current committed play DTO if presenting.

Player never sees the ledger.

## 14. RNG

```typescript
interface Rng {
  nextInt(maxExclusive: number): number;
}
```

Game code never calls `Math.random` or `crypto` directly.

Production prototype: `WebCryptoRng` with rejection sampling. Not certified.

Test / Developer / sim: `SeededRng`.

**Draw sequence (part of engine version):** Reel 1 stop … Reel N stop, then each `ModifierPolicy` in registry order. Caper: **zero** draws.

Stored stops and Modifier placements are the reconstruction source of truth.

## 15. Developer Mode and headless simulator

Developer commands go through `GameService` into the real engine.

Commands: force stops/window, force Encounter, force Modifier, force Golden-Egg Goose, set Encounter counters, set GP (`developer_adjust`), inspect, reset Adventurer/Quest.

Inspect is not a player statistics page.

### Simulator

`npm run sim -- --quest orc-attack --spins 10000000 --seed 1 --payline-block 20 --gp-per-line 1`

Prefer a direct engine loop for speed, plus a small-N check that the service path matches.

Report at least: observed RTP, hit frequency, net-positive spin frequency, Encounter frequency, retrigger frequency, average Encounter length, paytable/Card contribution, Quest completion rates, Caper frequency, Caper EV, award distribution, variance indicators, maximum observed award. Run **every payline block**.

GOOSE WISH paytable and Egg multiplier are inputs to this loop, not engine forks.

Theoretical RTP: enumerate when the stop space allows; otherwise Monte Carlo with honest intervals.

## 16. Testing strategy

| Layer | What |
| --- | --- |
| RNG, wager | Unbiased range; refuse oversize; no silent reduce |
| Paylines | L→R, R→L, shared Cards, highest interpretation only |
| Wild | Non-substitution of Encounter Card; assisted multiplier; natural Wild |
| Scatter | 1–2 nothing; 3+ trigger; 4–5 no extra |
| Counters | Retrigger 8 + 15 = 23; no double consume; ack does not decrement |
| Settlement | GP changes on commit; ack twice does not pay twice; restore does not pay twice |
| Policies | Survivor freeze; bounty on Encounter **credit commit**; Caper skip/order; Caper forbids scatter/Egg/RNG/wager/consume |
| Golden Egg | Per qualifying L→R 5-oak; no R→L; none on Caper steps; multiplier from config |
| Presentation plan | Caper step count = non-Goose non-Wish cells |
| Sim vs engine | Seeded totals match |

No second Caper implementation in tests. Tests call `evaluate`. Phaser is not a math oracle.

## 17. How ORC ATTACK plugs in

**Config:** 5×3, 20-line map §11.1, L→R, blocks 1/5/10/20, specified Cards and **starting** paytable, Survivor `assistedMultiplier` starting at 2, Hiding Place scatter 3+ → 15 Free Spins, retrigger +15, no scatter pay.

**Policies:**

1. `SurvivorReelSetPolicy` — Encounter reel-set with more Survivors; Hiding Place rate tuned to remain unchanged.
2. `SurvivorQuestEncounterPolicy` — choose 15/30/50 once; visible Survivors add to tally; freeze at target; bounty = configurable multiplier × locked **total triggering wager**, applied on the Encounter **credit commit**, not when the tally first hits the target, not on `acknowledge`. Retrigger does not re-prompt.

## 18. How GOOSE WISH plugs in

**Config:** 5×3, first 10 lines of §11.1, L→R and R→L, blocks 1/5/10, Goose `assistedMultiplier` 1, Wish scatter analogue, **same reel-set** in Encounter. Paytable: starting analysis table in config honouring OPEN-1 hierarchy; then simulator-tuned. Golden Egg: probability and `qualifyingPaylineMultiplier` in config (starting 10% and 2×).

**Policies:**

1. `GoldenEggModifierPolicy` — at most one Egg, Reel 5, uniform row, independent of Card identity, same rate base and Encounter.
2. `GoldenEggBonusPolicy` — static windows only; per qualifying L→R five-Card payline; multiplier from config.
3. `GooseCaperSubEncounterPolicy` — Encounter + Egg on Goose on Reel 5; traversal as specified; `caperTemporary` evaluations only.

**Client:** theatre plays committed `caperSteps`. Must not skip steps for performance.

## 19. Remote migration — what would hurt

Forbidden in the client: sampling stops in Phaser; re-evaluating Caper; using secret strips to choose a land; extra local-only methods; crediting GP from paytable lookups in React; `Math.random` in Quest files; treating the display name as identity; treating IndexedDB as a trusted wallet.

Acceptable later work: accounts, engine on Node, secret config withheld, server sessions, stripping Developer Mode and Moneylender.

Do not make `acknowledge` a server “collect win” call that is the actual credit. If a future protocol has a collect message, it is presentation-complete, not a cashier.

## 20. Regulated gambling

This prototype cannot become regulated software by polishing the UI. Keep engine purity, the Game Service contract, and commit-time settlement. Client RNG, typed-name identity, Moneylender, Developer Mode, and a user-writable ledger are disqualifying in a real-money setting. Do not claim certification.

---

# Part III — Review pack (A–H)

## A. Architecture summary

A React fantasy shell and an isolated Phaser host consume an async `GameService`. A Local Game Service persists Adventurers, audit, and **per-Quest** sessions, and calls a pure TypeScript engine. Quests contribute versioned config plus policies. Outcomes, including Caper steps, are economically committed before animation. `acknowledge()` only ends presentation. Public vs secret config is split for a later server.

## B. Recommended stack

TypeScript 6 strict · Vite 8 · React 19 · React Router 7 · Phaser 4 (isolated) · Vitest · Node simulation CLI · IndexedDB · Zod · ESLint import boundaries · Web Crypto RNG + seeded test RNG · CSS modules/tokens.

Use current supported stable patch/minor versions at implementation time.

## C. Proposed project tree

See §8.

## D. Key interfaces / data structures

- `Gp` branded integer
- `QuestConfig` / public vs secret split / paytable as data / `GoldenEggModifierConfig.qualifyingPaylineMultiplier`
- `QuestDefinition` + policies
- `EvaluationMode` (`baseStatic` | `freeSpinStatic` | `caperTemporary`)
- `GameService` with commit-time settlement
- `remaining` / `completed` / `awarded` Free Spin counters
- `Outcome` + `PresentationPlan` + ledger kinds

## E. State-machine design

Per Adventurer × Quest, independently suspendable. Money on `commitSpin`. `acknowledge` only advances presentation phase. Retrigger: displayed Remaining + 15, no double consume. Encounter credit on the commit that leaves `remaining === 0`. See §12.

## F. Testing / simulation design

Engine fixtures, counter tests for 8+15=23, settlement tests that ack cannot pay, Egg per-line and Caper-suppression tests, hierarchy validation for GOOSE WISH paytables, sim across all payline blocks. Phaser is not a math oracle.

## G. Identified risks / problems

§2 tensions (Egg RTP by lines) remain as mathematics work. §5 implementation hazards remain. No blocking product-rule gaps remain for the two Quests’ mechanics.

## H. Numbered implementation plan

Do not start until implementation is explicitly approved.

1. Repository skeleton, current stable patch/minors of the approved stack, Vitest, import boundaries.
2. Shared types (`Gp`, IDs, wager).
3. RNG.
4. Strip window + generic payline/wild evaluator.
5. Scatter + Free Spin counters with §12.2 semantics.
6. Session state machine, including per-Quest suspend.
7. Presentation-plan builder.
8. In-memory `GameService`: commit-time settlement, ack presentation-only, idempotency, insufficient GP.
9. IndexedDB, Adventurers, 2,000 GP, Moneylender ledger kind, tab lock.
10. Quest registry + ORC ATTACK config (approved 20-line map, starting paytable).
11. Survivor Quest policy (bounty on Encounter credit commit).
12. React Fantasy Shell.
13. Phaser generic reels; lagged purse display.
14. ORC ATTACK playable, suspend/resume, interruption replay without re-credit.
15. GOOSE WISH config: hierarchy-valid **starting analysis** paytable as data; Egg modifier + 2× extra-award policy; bidirectional 10-line map.
16. Caper policy + golden-file step awards (`caperTemporary`).
17. Caper theatre playback.
18. Developer Mode through the service.
19. Headless sim CLI.
20. Operate: tune strips, GOOSE WISH paytable, Egg rate/multiplier, Survivor Encounter frequency, Quest bounty multipliers. Version the Quest config. Do not fork the engine.
21. Visual/audio polish. Still not certification.

**Out of initial prototype:** Fast Resolve button, remote Game Service, authentication, unlocks, player statistics.

---

## Design Review status

Architecture, stack, OPEN-1 through OPEN-5, OPEN-10, OPEN-12, Caper evaluation limits, and commit-versus-acknowledge are incorporated above.

**Prototype implementation is present.** Further Operate-phase math tuning is outstanding.

Approve this Design Review explicitly before coding.
