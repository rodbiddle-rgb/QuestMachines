# QuestMachines — Design (RADIO Design phase)

**Status:** Proposed. Do not implement until this document is approved.

**Scope:** Architecture, interfaces, state machines, testing, and an ordered implementation plan for a browser-first fantasy spinning-reel platform. The first prototype must run two deliberately different Quests — **ORC ATTACK** and **GOOSE WISH** — on one generic engine.

This document uses Australian/British English. Project terms (Card, Encounter, Gold Piece / GP, Modifier, Sub-Encounter) are used as specified.

---

## How to read this

1. **Part I** validates the specification: contradictions, gaps, and recommendations that are *not* silent product decisions.
2. **Part II** is the architecture.
3. **Part III** restates the review pack requested at the end of the brief (sections A–H).

Decisions marked **RECOMMENDATION** are minor or technical and should be accepted or replaced explicitly.

Decisions marked **OPEN** are product or mathematics choices. Implementation of the affected mechanic must not invent an answer.

---

# Part I — Specification review

## 1. What the specification already settles well

The following are internally consistent and should be treated as constraints, not suggestions:

- Layered authority: Shell → Engine → Game Service interface → Local Game Service, with later replacement by a remote authoritative service.
- Browser prototype, no device lockouts, not gambling-certified.
- Deliberate Spin, no autoplay, no automatic Max Bet, no silent wager reduction.
- Outcome committed before presentation; animation cannot change it.
- Encounter is persistent, locks wager, accumulates Encounter Win, credits once at completion.
- Configuration for ordinary differences; modules for unusual mechanics.
- Versioned Quest configs; audit that can reconstruct committed play.
- Deterministic RNG behind an interface; Developer Mode through the real engine.
- Player sees current GP only. Audit, statistics, RTP, and Max Payout are not player-facing.
- Both Quests available immediately. No progression, achievements, or statistics pages.

## 2. Internal tensions (not necessarily errors)

### 2.1 RTP invariance versus line-dependent extras

The specification requires theoretical RTP to remain materially stable across wager and payline options, with bet size changing award magnitude rather than probability.

Line wins and Quest bounty (multiplier × total triggering wager) scale with the purchased wager, so those components can stay RTP-stable.

Two mechanics do **not** scale purely with “number of lines × GP per line” in an obvious way:

- **Golden Egg bonus** applies only to a five-Card **left-to-right** win whose Reel 5 position carries the Modifier. Which physical paylines are active changes how often that geometry occurs. One-line play (almost certainly the middle line) has a different Egg-bonus profile to ten-line play.
- **Caper** triggers from Egg-on-Goose, which is window-based and line-independent, then pays **every active payline in both directions**. Trigger rate stays constant while cost and Caper awards both scale with lines, so Caper RTP can be stable even if the bonus above is not.

This is an Australian-style convention colliding with a line-conditional Modifier. It is not a reason to change the rule. It **is** a reason to simulate RTP at **every** payline block, not only at maximum lines, and to treat material drift as a mathematics defect.

### 2.2 “Paying-spin frequency” is defined only at full paylines

ORC ATTACK targets about one paying spin per three to four spins **at full paylines**. Fewer purchased lines will reduce hit frequency. That is expected and must not be “fixed” by inflating one-line hit rate.

### 2.3 Navigation lock versus Encounter suspend versus crash recovery

Section 26 forbids leaving a Quest after a Spin is committed until processing completes. Section 19 requires crash-safe restoration of committed state. Encounter play may be left and suspended.

Those can coexist if the rules are:

| Situation | Player navigation | Restoration |
| --- | --- | --- |
| Base game, Ready | Questboard allowed | n/a |
| Base or Encounter, committed Spin not yet acknowledged | **Locked** (crash still restores) | Replay presentation of the **same** commit; never draw a new outcome |
| Encounter, waiting for Quest choice or next Free Spin | **Suspend allowed** | Resume at that waiting state |
| Encounter, Caper presentation in progress | **Locked** (crash still restores) | Replay remaining committed Caper steps |

**RECOMMENDATION:** Adopt the table above. Do not auto-spin on restore. Do not allow a second outcome for a committed wager.

### 2.4 Displayed GP versus committed GP

If Gold is credited at commit, the purse jumps before reels land. If Gold is credited after animation, a crash can double-credit unless acknowledgement is persisted carefully.

**RECOMMENDATION:** Ledger (authoritative balance) updates at commit. The on-screen purse shows `balanceBefore` until the presentation script reaches “Total Spin Win” or “Encounter complete”. Restoration never credits twice; acknowledgement is idempotent. This is a presentation choice, not a second set of game rules.

### 2.5 Natural Survivor versus Wild-assisted interpretations

ORC ATTACK requires, on one payline/direction, evaluating all valid interpretations and paying only the highest. Natural Survivor combinations have their own paytable. Wild-assisted ordinary combinations pay 2× the natural Card award, not stacking.

That is consistent. The engine must compare interpretations **including** the 2× on the assisted one, then pick the maximum. It must not add Survivor-of-a-kind and assisted Warchief on the same line.

## 3. Actual specification gaps (must not be filled silently)

### OPEN-1 — GOOSE WISH paytable

ORC ATTACK has a full starting paytable. GOOSE WISH does not specify awards for Rogue, Fighter, Wizard, Cleric, Ring, Tower, Feather, Apprentice, or natural Goose 3/4/5.

Implementation of GOOSE WISH mathematics cannot begin without a starting table, even if it is later simulation-tuned.

### OPEN-2 — Golden Egg bonus amount and stacking

The base-game Egg effect is “an additional Golden Egg bonus” on a qualifying five-Card L→R win. The amount is unspecified.

Also unspecified: if several active paylines each complete a five-Card L→R through the Egg cell, is the bonus paid **once per spin** or **once per qualifying payline**?

Independent paylines argue per-line. The wording “an additional bonus” is singular.

**RECOMMENDATION (needs explicit approval):** pay once per qualifying payline, scaled by GP per line, as a separate award line in the audit (not folded silently into the Card pay). Reject this if you want a single bonus cap.

### OPEN-3 — Golden Egg during Caper

Caper re-evaluates the window after each temporary Goose. The original Egg stays on the original Reel 5 Goose. The specification says each step is a fresh window evaluation **for payout purposes**, with no new Egg roll.

It does **not** say whether the Egg **bonus** can fire again on Caper steps when a five-Card L→R win completes on that Goose.

If it can, Caper expected value may be dominated by repeated Egg bonuses rather than by the advertised traversal. That would still be implementable, but it is a mathematics design choice.

**RECOMMENDATION (needs explicit approval):** Egg **Modifier remains visible** on the original Goose during Caper; Egg **bonus applies only to the original static Free Spin evaluation**, not to temporary Caper steps. Caper pays line wins from transformations only. If you prefer the literal “full evaluation”, say so — the engine can do either as a policy flag.

### OPEN-4 — Retrigger counter arithmetic

Specified example: 8 remaining → retrigger → 23 remaining (that is +15 with no decrement in between).

A conventional consume-then-add flow is: display 8, consume this Free Spin to 7, add 15 → 22. That does **not** match the example.

**RECOMMENDATION (needs explicit approval):** Follow the example literally. Remaining is the number of Free Spins still to play **after** the current one has already been consumed, *or* remaining is not consumed until after retrigger addition — the observable result is `remaining := remaining + 15` at retrigger time, with consumption defined so that 8 + 15 = 23. The implementation plan will document the exact order in the Encounter state machine once this is confirmed. See §9.3.

### OPEN-5 — Multiple suspended Encounters

The text allows playing another Quest while **one** Quest has a suspended Encounter. It does not say what happens if Quest B then enters its own Encounter.

**RECOMMENDATION (needs explicit approval):** Allow at most one suspended Encounter **per Quest**, and allow several Quests to be suspended at once. Per-Quest isolation already requires this; forbidding a second Encounter adds a global product rule the engine should not invent.

### OPEN-6 — Duplicate Adventurer names

Identity is local. Unique internal IDs are required. Whether two Adventurers on one device may share a display name is unspecified.

**RECOMMENDATION:** Allow duplicate names. Distinguish them in the Gate list by created date, not by renaming the player.

### OPEN-7 — Moneylender placement

Always accessible, including above zero, never recorded as winnings. Unspecified whether it is available **inside** a Quest during Ready / Encounter-wait.

**RECOMMENDATION:** Available from the Shell and as an overlay on Quest Ready / Encounter-wait. Not available during a locked committed presentation.

### OPEN-8 — Developer Mode entry

Required, but the enablement path is unspecified.

**RECOMMENDATION:** Enable with local flag `?dev=1` (persisted in `localStorage` for that device). Never ship a player-facing control. Treat as a prototype hazard for any later real-money build (see Part II §16).

### OPEN-9 — Audit retention

The ledger is unbounded if kept forever in IndexedDB.

**RECOMMENDATION:** Prototype keeps a full per-Adventurer ledger with no automatic deletion except Developer Reset. Document that this is not a production retention policy.

### OPEN-10 — Payline maps

“Exact line coordinates must be explicit configuration data.” They are not in the specification. A conventional 5×3 twenty-line map is proposed in §7.4 as **configuration to approve**, not as engine behaviour.

### OPEN-11 — Tie-breaks on equal interpretations

If two interpretations of one payline/direction pay the same GP, which is recorded and highlighted?

**RECOMMENDATION:** Highest award, then longest match, then stable Card order from the Quest paytable definition. Player-visible difference is only which Cards light up.

### OPEN-12 — Triggering Spin awards versus Encounter Win

**RECOMMENDATION (standard Australian behaviour; please confirm):** The Spin that triggers the Encounter is a paid base Spin. Its payline awards credit the main balance (via the usual Total Spin Win). Scatter pays nothing. Encounter Win starts at 0 when Free Spins begin. Quest bounty and Free Spin awards join Encounter Win only.

## 4. Where the specification is likely to cause pain (said explicitly)

1. **Survivor 5-oak at 5,000 × GP per line** on a medium-low volatility game, plus a 500× total-bet Quest bounty, will fight the volatility target unless those events are extremely rare. Treat the published table as analysis starting values, as the specification already says. Do not hard-code them as identity.

2. **GOOSE WISH is under-specified mathematically** relative to ORC ATTACK. Architecture can proceed; the Goose math pack cannot.

3. **Caper presentation is a first-class recoverability problem**, not a tween. If Phaser mutates the live window and re-queries the engine, interruption will desynchronise. The architecture below forbids that.

4. **A universal config language for Caper and Survivor Quest would be worse** than small TypeScript policies. The specification is right to refuse a monstrous config DSL. The risk is the opposite: leaking `if (questId === 'orc-attack')` into the engine. The policy registry exists to prevent that.

5. **Local prototype mathematics will be visible in the JavaScript bundle** unless public and secret config are split now. That split is cheap today and expensive after the client is drawing its own reel stops.

6. **Two browser tabs** can double-commit if persistence is naive. IndexedDB is not a casino wallet. An exclusive per-Adventurer lock should be in v1 of the Local Game Service.

7. **“Approximately 90.0% RTP” with integer GP** will not be an exact `90.0000%` except by luck of strips. Simulation reports must show observed RTP with interval estimates, not a hardcoded 90.

---

# Part II — Architecture

## 5. Architectural summary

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
└─────────────┬───────────────────────────────────────────┘
              │
┌─────────────▼───────────────────────────────────────────┐
│ Engine (pure TypeScript, Node-safe)                     │
│  wager, strips, window, paylines, scatter, Encounter    │
│  + registered mechanic policies from Quest definitions  │
└─────────────────────────────────────────────────────────┘
```

**Non-negotiable rule:** the client does not know how a window was chosen. It receives stops, Modifiers, evaluations, awards, Encounter patches, and a presentation plan. Phaser lands on those stops.

**Second non-negotiable rule:** ORC ATTACK and GOOSE WISH files may import the engine; the engine may not import them.

## 6. Recommended stack

Chosen for mathematics, testability, browser performance, and readability — not novelty.

| Layer | Choice | Why |
| --- | --- | --- |
| Language | **TypeScript 6**, `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes` | The specification requires strict typing; game math must not hide `undefined` behind `any`. |
| App shell | **React 19** + **Vite 8** | Fits Gate, Questboard, overlays, settings. Boring routing and forms. Fast local loop. |
| Routing | **React Router 7** (client-side) | Three real routes: Gate, Questboard, Quest. |
| Reels / theatre | **Phaser 4** (current stable Phaser line as of 2026) isolated in a host component | Spec allowed Phaser 3 *or* another appropriate WebGL framework. Phaser 3 is out of feature development. Phaser stays out of the engine so we can fall back to Phaser 3 or PixiJS if the host integration is painful. |
| Engine runtime | Same TS compiled for browser **and** Node | Headless simulation and a future server must run the identical evaluator. |
| Tests | **Vitest** (Node environment for engine; jsdom only for shell) | Fast, TypeScript-native, no parallel rules implementation. |
| Simulation | **Node CLI** (`src/sim`) importing the engine | Millions of spins; no canvas, no persistence. |
| Persistence | **IndexedDB** via a tiny typed repository (native API + small wrapper, not an ORM) | Audit ledger will outgrow `localStorage`. Device audio settings may use `localStorage`. |
| Config validation | **Zod** | Quest configs are data. Invalid strips or paytables must fail at load. |
| Linting | ESLint + typescript-eslint + **import boundaries** | Prevents client → engine evaluation imports. |
| Formatting | Prettier | Uninteresting consistency. |
| RNG production | `crypto.getRandomValues` through `Rng` | Unbiased integers; never `Math.random` in game code. |
| RNG test | Seeded 32-bit generator (PCG32 or equivalent) behind the same `Rng` | Deterministic fixtures. |
| CSS | Design tokens + CSS modules (or a single `shell.css`) | Fantasy theme is custom illustration, not utility-class soup. |

Explicitly **not** chosen:

- **XState** — useful, but a handwritten discriminated-union machine is easier to audit against the spec.
- **Redux / Zustand** — the Game Service is the store of record; React holds view state only.
- **Tailwind** — not required; tends to produce unreadable shell markup for a themed inn/questboard.
- **npm workspaces / published engine package** — premature. Enforce layers with folders and lint. Split packages when a real server exists.
- **Phaser-React bindings libraries** — a `useEffect` host that creates and destroys the game is enough.
- **Fractional number libraries** — GP is integer; RTP is a report, not a runtime type.

**Phaser 4 caveat:** it is a young major line (April 2026). If reel-stop precision, mobile context loss, or React teardown bugs appear, swap only `src/client/presentation`. That is an intended property of this design.

## 7. Repository layout

Single package. Australian/British file names and comments.

```
QuestMachines/
  README.md
  docs/
    DESIGN.md                 ← this file
    adr/                      ← architecture decision records
    math/
      orc-attack.md           ← strip notes, targets, sim commentary (later)
      goose-wish.md
  src/
    shared/                   ← types both sides may import (Gp, IDs, DTOs)
      gp.ts
      ids.ts
      wager.ts
      outcome.ts
      session.ts
      errors.ts
    engine/                   ← NO react, NO phaser, NO idb
      version.ts
      rng/
      cards/
      strips/
      window/
      paylines/
      scatter/
      wager/
      evaluation/
      encounter/
      presentation-plan/
      state-machine/
      policies/               ← interfaces only
      index.ts
    quests/                   ← configs + policies; import engine, never client
      registry.ts
      orc-attack/
        config.ts
        survivor-quest.ts
      goose-wish/
        config.ts
        golden-egg.ts
        caper.ts
    game-service/
      contract.ts             ← GameService interface
      local/
        service.ts
        locks.ts
        persistence/
        audit.ts
        developer.ts
    sim/
      cli.ts
      collect.ts
      report.ts
    client/
      main.tsx
      app/
      shell/                  ← Gate, Questboard, overlays, purse
      audio/
      quest-host/             ← Phaser bootstrap
      presentation/           ← plan player, generic reels
      quest-theatre/          ← optional per-Quest theatre (Caper playback)
      developer/
  tests/
    engine/
    quests/
    game-service/
    fixtures/
      seeds/
      expected-outcomes/
  public/
    assets/
      shell/
      orc-attack/
      goose-wish/
      audio/
```

**Import law (linted):**

| From | May import |
| --- | --- |
| `engine` | `shared` only |
| `quests` | `shared`, `engine` |
| `game-service` | `shared`, `engine`, `quests` |
| `sim` | `shared`, `engine`, `quests`, `game-service` (in-memory adapter) |
| `client` | `shared`, `game-service/contract` |

`client` must not import `engine` or `quests/*/policy` files. It may receive `PublicQuestConfig` over the service.

## 8. Game Service interface

The interface is async and transport-agnostic. Local implementation writes the commit **before** resolving the Promise.

### 8.1 Public versus secret configuration

This is the single most important migration seam.

```
PublicQuestConfig    — name, flavour, tags, layout, paylines, paytable,
                       wild/scatter rules as player-visible text inputs,
                       asset keys, audio keys, wager options.
                       Safe to ship to the browser.

SecretQuestConfig    — reel strips, Modifier probabilities, Encounter
                       strip substitutions, module constants used for
                       generation. Stays inside the Game Service.
```

The prototype Local Game Service holds both. The client animates from the **committed window**, not by walking secret strips. Prototype presentation may use a cosmetic display strip that happens to match the math strip; that is an asset choice, not an evaluation input.

### 8.2 Contract (TypeScript sketch)

Names are illustrative; the approved design is the shape, not a promise of identical identifiers.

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

  // Guarded: no-op / error unless Developer Mode is enabled on the service.
  inspect(adventurerId: AdventurerId, questId: QuestId): Promise<InspectView>;
  applyDeveloperCommand(command: DeveloperCommand): Promise<InspectView>;
}
```

`CommitSpinRequest` includes:

- `requestId` (uuid) — **idempotency key**
- `adventurerId`, `questId`
- `intent`: `baseSpin` | `freeSpin`
- expected `wager` snapshot — must match stored settings; mismatch is an error, never a silent coerce
- optional `debug` overrides, ignored unless Developer Mode is on

`CommittedPlayView` includes the full outcome DTO, `balanceBefore`, `balanceAfter` (main GP), Encounter meters, and `presentationPlan`.

`acknowledge` is how the session leaves `Presenting*` states. It does not re-evaluate. It is idempotent on `commitId`.

Insufficient GP returns a typed error. The service never reduces paylines or GP per line to make the Spin fit.

### 8.3 Why this survives a remote server

| Concern | Local now | Remote later |
| --- | --- | --- |
| Transport | Promise in-process | `fetch` / WebSocket implementing the same contract |
| Authority | Engine in the browser process | Engine on the server; client keeps the DTO |
| RNG | Local `Rng` | Server `Rng`; client never sees draws |
| Secret config | Same origin, still not used by Phaser | Never downloaded |
| Idempotency | Protects double-click and StrictMode | Protects retries |
| Persistence | IndexedDB | Server session; client may cache the last `QuestSessionView` |

The Local Game Service must not expose extra methods that the client comes to depend on. Developer commands are already flagged as prototype-only.

## 9. Core engine interfaces

### 9.1 Gold Piece

```typescript
type Gp = number & { readonly __brand: 'Gp' };
```

Runtime assertions: `Number.isInteger(n) && n >= 0` for balances and awards. Wager must be `> 0`. No division in the award path.

### 9.2 Evaluation pipeline

`engine.evaluate(input): EngineResult`

Steps, always in this order:

1. Validate session phase and wager (engine is pure; the service has already checked funds).
2. Select reel-set via `ReelSetPolicy` (default: `base`; Encounter may substitute).
3. Draw stop indices — one unbiased integer per reel, range = strip length.
4. Build visible window (3 consecutive symbols per reel, wrap).
5. Run `ModifierPolicy[]` (may consume further RNG; draw order is versioned).
6. Evaluate scatter from config (count Card ID in window).
7. Evaluate every **active** payline × every **configured** direction; per pair, keep the single highest interpretation.
8. Run `ExtraAwardPolicy[]` (Egg bonus, Wild uplift already in step 7 if expressed as wild config).
9. Update Encounter progress via `EncounterPolicy`.
10. If a `SubEncounterPolicy` triggers, **fully resolve it in the engine now**, producing ordered steps and awards. Presentation later plays those steps. The engine does not yield mid-Caper for Phaser.
11. Assemble `Outcome`, `EncounterStatePatch`, optional `PresentationPlan`.
12. Return. The service persists, then responds.

Simulation calls the same function with `includePresentationPlan: false`.

### 9.3 Wild evaluation (engine, config-driven)

Config, not Quest ID:

```typescript
interface WildConfig {
  cardId: CardId;
  substitutesFor: 'ordinaryCards';
  neverSubstitutesFor: CardId[];      // Encounter Cards, etc.
  naturalCombinationPays: boolean;
  assistedMultiplier: 1 | 2;          // 2 ORC ATTACK, 1 GOOSE WISH
  assistedMultiplierStacks: false;
  minMatch: 3;
}
```

For one payline/direction:

- Extract ordered cells.
- For each payable Card type T that is not in `neverSubstitutesFor`:
  - Count the leading run of T or substituting Wild.
  - Look up `paytable[T][count]`.
  - If any substituting Wild participated and T is not the Wild Card, multiply by `assistedMultiplier`.
- If `naturalCombinationPays`, also evaluate a leading run of Wild Cards against `paytable[wild]`.
- Choose the maximum by OPEN-11.

Scatter Cards do not pay as line Cards unless a paytable row exists (neither initial Quest provides one).

### 9.4 Scatter / Encounter trigger (engine, config-driven)

```typescript
interface ScatterConfig {
  cardId: CardId;
  evaluation: 'scatteredVisible';
  triggerAt: 3;
  extraAtFourOrFive: 'none';
  scatterPaytable: null;
  awardFreeSpins: 15;
  retrigger: { additionalFreeSpins: 15 };
  frequencyDuringEncounter: 'unchanged'; // strip choice is policy, not this flag
}
```

Trigger does not require max paylines.

### 9.5 Mechanic policy interfaces

Unusual behaviour is composed, not configured as a programming language.

```typescript
interface QuestDefinition {
  config: QuestConfig;                 // includes secret strips when held server-side
  reelSetPolicy?: ReelSetPolicy;
  modifierPolicies: ModifierPolicy[];
  extraAwardPolicies: ExtraAwardPolicy[];
  encounterPolicy?: EncounterPolicy;
  subEncounterPolicies: SubEncounterPolicy[];
}

interface ReelSetPolicy {
  select(ctx: ModeContext): ReelSetId;
}

interface ModifierPolicy {
  apply(ctx: WindowContext, rng: Rng): ModifierPlacement[];
}

interface ExtraAwardPolicy {
  evaluate(ctx: EvaluationContext): Award[];
}

interface EncounterPolicy {
  promptOnStart?(ctx: EncounterStartContext): ChoicePrompt | null;
  applyChoice?(ctx: ChoiceContext): EncounterStatePatch;
  onFreeSpinEvaluated(ctx: FreeSpinContext): EncounterStatePatch;
  completionAwards(ctx: EncounterEndContext): Award[];
}

interface SubEncounterPolicy {
  shouldTrigger(ctx: FreeSpinContext): boolean;
  resolve(ctx: FreeSpinContext, rng: Rng): SubEncounterResolution;
}
```

`SubEncounterResolution` contains ordered `steps[]` each with a **full window snapshot**, evaluations, and awards. RNG is passed only if a future Sub-Encounter needs it; **Caper must not use it**.

The engine never mentions Survivor, Hiding Place, Goose, Wish, Golden Egg, or Caper.

### 9.6 Presentation plan

A linear list of commands derived from the outcome. Fast Resolve (deferred) becomes “skip remaining commands”. Crash restore becomes “play from last acknowledged command, or replay from the start of this commit”.

Command kinds (illustrative):

- `spinReelsToWindow`
- `applyModifierVisual`
- `highlightPayline`
- `showSpinTotal`
- `showEncounterTrigger`
- `showQuestChoice` (wait — actually a session phase, not a skippable visual)
- `caperStep` (transform, evaluate visuals, restore)
- `showQuestComplete`
- `showEncounterTotal`
- `returnToReady`

Theatre-specific rendering (the Goose walking the window) lives in `client/quest-theatre/goose-wish.ts` as a **player** of `caperStep` data, not as a second Caper implementation.

## 10. Quest configuration schema

Versioned, JSON-serialisable, Zod-validated. Functions are not allowed in config.

```typescript
interface QuestConfig {
  id: QuestId;
  version: string;                 // bump when rules or math change
  metadata: {
    name: string;
    shortFlavour: string;
    mechanicTags: string[];
  };
  layout: { reelCount: 5; rowCount: 3 }; // numbers are data; these are the prototype values
  cards: CardDefinition[];
  reelSets: Record<ReelSetId, ReelStrip[]>;
  defaultReelSet: ReelSetId;
  paylines: PaylineDefinition[];   // full physical map
  paylineBlocks: number[];         // e.g. [1, 5, 10, 20] — first N lines
  payDirections: Array<'L2R' | 'R2L'>;
  wager: {
    gpPerLineOptions: [1, 2, 5, 10];
    defaultPaylineBlock: 1;
    defaultGpPerLine: 1;
  };
  paytable: Record<CardId, { 3?: Gp; 4?: Gp; 5?: Gp }>;
  wild: WildConfig;
  scatter: ScatterConfig;
  assets: AssetManifest;
  audio: Record<AudioCueId, AssetId>;
}

interface PaylineDefinition {
  id: number;                      // player-facing 1-based
  rows: number[];                  // length reelCount, 0 = top
}

type ReelStrip = CardId[];         // virtual reel; stop is an index
```

Card definition includes `kind: 'standard' | 'premium' | 'wild' | 'encounter'` for paytable grouping and substitution class. Standard filler hierarchy is data: Rogue < Fighter < Wizard < Cleric. The engine does not know those names.

### 10.1 Proposed 5×3 twenty-line map (OPEN-10)

Rows: `0` top, `1` middle, `2` bottom. This is a **conventional** map offered for approval, not claimed as the specification.

| Line | Rows |
| ---: | --- |
| 1 | 1,1,1,1,1 |
| 2 | 0,0,0,0,0 |
| 3 | 2,2,2,2,2 |
| 4 | 0,1,2,1,0 |
| 5 | 2,1,0,1,2 |
| 6 | 0,0,1,2,2 |
| 7 | 2,2,1,0,0 |
| 8 | 1,2,2,2,1 |
| 9 | 1,0,0,0,1 |
| 10 | 0,1,0,1,0 |
| 11 | 2,1,2,1,2 |
| 12 | 1,0,1,0,1 |
| 13 | 1,2,1,2,1 |
| 14 | 0,1,1,1,0 |
| 15 | 2,1,1,1,2 |
| 16 | 1,1,0,1,1 |
| 17 | 1,1,2,1,1 |
| 18 | 0,2,0,2,0 |
| 19 | 2,0,2,0,2 |
| 20 | 0,2,2,2,0 |

**ORC ATTACK:** all 20; blocks 1 / 5 / 10 / 20 mean “first N lines”, not an arbitrary subset.

**GOOSE WISH:** **RECOMMENDATION** use lines 1–10 of the same map, blocks 1 / 5 / 10, each line evaluated L→R **and** R→L. Direction is not purchased separately. Maximum base wager 10 × 10 GP = 100 GP.

If you want a different ten-line map, replace the data only.

## 11. Spin and Encounter state machines

Handwritten, exhaustive switches, tested with transition tables. Illegal transitions throw; they are never coerced.

### 11.1 Quest session (per Adventurer × Quest)

```
                    enterQuest
                         │
                         ▼
                    ┌─────────┐
         ┌──────────│  Ready  │◄──────────────────────────────┐
         │          └────┬────┘                               │
         │  setWager / leave / moneylender overlay            │
         │               │ commitSpin (base)                  │
         │               ▼                                    │
         │     SpinCommitted (persisted, funds moved)         │
         │               │                                    │
         │               ▼                                    │
         │         PresentingSpin                             │
         │               │                                    │
         │               ▼                                    │
         │        PresentingLineWins                          │
         │               │                                    │
         │               ▼                                    │
         │        PresentingTotal                             │
         │               │ acknowledge                        │
         │               ├──────── no Encounter ──────────────┘
         │               │
         │               ▼
         │        EncounterStarting
         │               │
         │               ├─ policy prompt? ─► AwaitingEncounterChoice
         │               │                         │ chooseEncounterOption
         │               ▼                         ▼
         │        EncounterReady ◄────────────────┘
         │               │
         │               │ leaveQuest = suspend (persisted)
         │               │ commitSpin (freeSpin)
         │               ▼
         │        FreeSpinCommitted
         │               ▼
         │        PresentingFreeSpin (+ optional PresentingSubEncounter)
         │               │ acknowledge
         │               ├─ remaining > 0 ──► EncounterReady
         │               └─ remaining = 0 ──► PresentingEncounterComplete
         │                                        │ acknowledge (credit Encounter Win)
         └────────────────────────────────────────┘ Ready
```

Wager changes: legal only in `Ready`. Not in `EncounterReady`.

Navigation to Questboard: legal in `Ready` and `EncounterReady` / `AwaitingEncounterChoice`. Illegal from any `*Committed` / `Presenting*` state **in the UI**. Crashes still restore those states.

### 11.2 Credit timing

**Base Spin commit** (atomic):

- `balanceAfter = balanceBefore - totalWager + baseSpinAwards`
- `baseSpinAwards` includes paylines and extra awards on that Spin, **not** future Encounter Win
- If Encounter triggers, Encounter record is created with `encounterWin = 0`, locked wager, `remainingFreeSpins = 15` (before Quest choice if any)

**Free Spin commit:**

- Main GP unchanged
- `encounterWin +=` this spin’s payline awards + extra awards + Sub-Encounter awards
- Retrigger: add 15 to remaining per OPEN-4
- Progress counters updated (Survivors), frozen at target once complete

**Encounter completion acknowledge:**

- `balanceAfter = balanceBefore + encounterWin` (main GP; encounterWin already includes bounty if completed)
- Clear Encounter record

### 11.3 Retrigger order (pending OPEN-4)

Two candidates; only one will be coded.

**Candidate A (matches 8 → 23 if remaining already excludes the current spin):**

1. On commit, `remaining -= 1` (current spin consumed).
2. Evaluate window.
3. If scatter retrigger, `remaining += 15`.

If the player saw `8` **during** the spin, that `8` must already mean “after this one, 8 left”, which is confusing UX.

**Candidate B (matches 8 → 23 if remaining includes the current spin and retrigger happens before consume):**

1. Evaluate while counter still shows 8.
2. If retrigger, `remaining += 15` → 23.
3. Then `remaining -= 1` → 22 after the spin fully resolves.

That makes the **example** (8 → 23) a mid-evaluation snapshot, not the post-spin display.

**Do not implement until OPEN-4 is answered.** Tests will lock the chosen order.

### 11.4 Caper and the Free Spin counter

Specified: Caper does not consume extra Free Spins; the current Free Spin stays active until Caper completes; original window is evaluated **before** Caper.

State inside one Free Spin commit (engine-internal, all in one `evaluate` call):

1. Consume / schedule remaining per OPEN-4.
2. Build window, apply Egg if rolled.
3. Evaluate static window (paylines, Wish retrigger, Goose wilds, Egg bonus policy).
4. If Encounter + Egg on Goose: resolve Caper steps; add all Caper awards to this spin’s contribution.
5. Return one commit containing static result + `caperSteps`.

Presentation: play static result, then theatrical Caper, then continue. Counter does not tick during Caper.

## 12. Persistence and audit

### 12.1 Stores

| Store | Key | Notes |
| --- | --- | --- |
| `adventurers` | `adventurerId` | Display name, createdAt, `gpBalance` |
| `wagerSettings` | `(adventurerId, questId)` | Payline block, GP per line; default 1×1 on first entry |
| `sessions` | `(adventurerId, questId)` | Phase, last commit, Encounter blob |
| `ledger` | auto-increment | Append-only audit |
| `deviceSettings` | singleton in `localStorage` | Music, sounds, dev flag |

`adventurerId` is a UUID. The typed name is not an identity.

Exclusive lock: `navigator.locks` (where available) plus a heartbeat in IndexedDB so a second tab cannot `commitSpin` for the same Adventurer.

### 12.2 Spin audit record

Every committed Spin (base or free) appends at least:

- `ledgerId`, `adventurerId`, `timestamp`
- `engineVersion`, `questId`, `questVersion`
- `kind`: `base_spin` | `free_spin` | `encounter_credit` | `moneylender` | `developer_adjust`
- `balanceBefore`, `balanceAfter` (main GP; for free_spin these are equal)
- `activePaylineBlock`, `gpPerLine`, `totalWager` (0 for free_spin)
- `rng`: `{ implementationId, seed?: string, drawLog or drawCount }`
- `reelStops: number[]`
- `window: CardId[][]`
- `modifiers: ModifierPlacement[]`
- `paylineResults: { paylineId, direction, interpretation, award }[]`
- `spinAward` (this commit’s award; for free_spin this is Encounter increment)
- `encounterTrigger?: { freeSpinsAwarded }`
- `encounter?: { remaining, progress snapshot, subEncounter summary }`
- `outcomeRef` / `commitId`

Moneylender: `kind: moneylender`, `amount: 1000`, **never** `kind: base_spin`. Developer GP changes: `developer_adjust`.

Historical meaning: **keep old `QuestConfig` versions in source** (`quests/orc-attack/v1.ts` …). An audit row’s `questVersion` must still load a reader for tools. Prototype may only ship v1, but the registry is version-keyed from the start.

### 12.3 Encounter blob

Enough to resume:

- `encounterId`, triggering `commitId`
- locked wager
- `remainingFreeSpins`, `spinsPlayed`
- `encounterWin`
- `phase`
- `moduleState: Record<PolicyId, JsonValue>` (Survivor target/tally, etc.)
- `pendingCommit` if presenting

Player never sees the ledger. Developer inspect may.

## 13. RNG

```typescript
interface Rng {
  nextInt(maxExclusive: number): number; // unbiased, 0 .. maxExclusive-1
}
```

Game code never calls `Math.random` or `crypto` directly.

**Production prototype:** `WebCryptoRng` using rejection sampling (no modulo bias). Not certified.

**Test / Developer / sim:** `SeededRng` (PCG32). Same `Rng` type.

**Draw sequence (part of engine version):**

1. Reel 1 stop … Reel N stop
2. Each `ModifierPolicy` in registry order
3. Sub-Encounters that require RNG (Caper: **zero** draws)

Reconstruction prefers **stored stops and Modifier placements** as source of truth. Seed plus draw count is auxiliary. RNG implementation changes must not invalidate stored outcomes.

## 14. Developer Mode and headless simulator

### 14.1 Developer Mode

Operates **only** by sending `DeveloperCommand` through `GameService`, which sets one-shot overrides on the next `evaluate` or patches persisted state. No duplicate math.

Commands:

| Command | Effect |
| --- | --- |
| `forceStops` | Exact reel stop indices (hence exact Cards) |
| `forceWindow` | Exact visible Cards (tests window-level rules without strip math) |
| `forceEncounter` | Next evaluate treats scatter trigger as true (still builds a real window unless combined with force) |
| `forceModifier` | e.g. Golden Egg row on Reel 5 |
| `forceGoldenEggGoose` | Window construction that satisfies Caper trigger |
| `setEncounterState` | Remaining, Survivor tally/target, etc. |
| `setGp` | Ledger adjust, audit `developer_adjust` |
| `inspect` | Last outcome, evaluations, phase, RNG metadata |
| `resetAdventurer` / `resetQuest` | Clears session, optional ledger |

Inspect is a panel: phase, window, interpretations, awards, Encounter meters. Not a player statistics page.

### 14.2 Headless simulation

`npm run sim -- --quest orc-attack --spins 10000000 --seed 1 --payline-block 20 --gp-per-line 1`

Uses in-memory service or direct `evaluate` loop (prefer **direct engine loop** for speed, plus a slower “service path” check at small N to prove they match).

Minimum report:

- observed RTP (awarded/wagered) with spin count
- hit frequency (spinAward > 0)
- net-positive spin frequency
- Encounter frequency, retrigger frequency
- average Encounter length
- paytable / Card contribution
- Quest completion rates by target (ORC)
- Caper frequency and Caper EV (GOOSE)
- award histogram, variance/volatility indicators
- maximum observed award

Also run **per payline block** to catch OPEN issues in §2.1.

Theoretical RTP: for strips this small, a full-cycle enumeration of stop tuples may be feasible for ORC ATTACK without Egg. GOOSE WISH Egg is an extra Bernoulli per spin — enumerate stops × Egg off/on × Egg row. Use enumeration when the state space allows; otherwise Monte Carlo with published confidence language. Do not pretend Monte Carlo is exact theoretical RTP.

## 15. Testing strategy

| Layer | What | How |
| --- | --- | --- |
| RNG | Unbiased range, seed replay | Unit |
| Wager | Blocks, totals, refuse oversize, no silent reduce | Unit |
| Paylines | L→R, R→L, shared Cards, highest interpretation only, 5-oak not 3+4+5 | Table-driven fixtures |
| Wild | Non-substitution of Encounter Card, 2× assisted, non-stacking, natural Wild | Fixtures |
| Scatter | 1–2 nothing, 3+ trigger, 4–5 no extra, Encounter retrigger | Fixtures |
| State machine | Every legal edge; every illegal edge throws | Transition tables |
| Atomicity | Double `commitSpin` same `requestId`; acknowledge twice; restore mid-presentation | Game-service tests with fake IDB |
| Policies | Survivor freeze at target; bounty = multiplier × triggering total wager; Caper skip Goose/Wish; Caper no new wager/RNG; traversal order | Quest tests |
| Presentation plan | Caper step count = non-Goose non-Wish cells; order R5→R1 | Unit, no Phaser |
| Sim vs engine | 10k spins, seed X, engine-loop totals === service-loop totals | Integration |
| Phaser | Manual / light smoke only | Not used to prove math |

No duplicated Quest logic in tests that reimplements Caper. Tests call `evaluate`.

## 16. How ORC ATTACK plugs in

**Config:** 5×3, 20 lines, L→R only, blocks 1/5/10/20, Cards as specified, starting paytable as specified, Survivor Wild with `assistedMultiplier: 2`, Hiding Place scatter 3+ → 15 Free Spins, retrigger +15, no scatter pay.

**Policies:**

1. **`SurvivorReelSetPolicy`** — `select` returns `encounter` reel-set while Encounter active (higher Survivor frequency, same scatter frequency — scatter counts on the Encounter strips must be tuned to match base scatter rate).
2. **`SurvivorQuestEncounterPolicy`** — on start, prompt `{ find_15, find_30, find_50 }` with bounty previews (`multiplier * lockedTotalWager`). Choice stored once. Each Free Spin: `survivorsFound += countVisible(Survivor)`; freeze at target; `completed` flag. On Encounter end: if completed, extra award `multiplier * lockedTotalWager`. Retrigger does not re-prompt.

No engine branch on “ORC ATTACK”. Wild 2× is generic `WildConfig`.

**Client:** generic reels + parchment paytable + Quest choice overlay + Survivor/Free Spin meters. No Caper theatre.

## 17. How GOOSE WISH plugs in

**Config:** 5×3, 10 lines, L→R **and** R→L, blocks 1/5/10, Goose Wild with `assistedMultiplier: 1`, Wish scatter as Hiding Place analogue, **same reel-set in Encounter** (Goose and Wish frequencies unchanged). Paytable: **blocked on OPEN-1**.

**Policies:**

1. **`GoldenEggModifierPolicy`** — after window built, with probability `p` (starting analysis 10%, stored as integer parts-per-10,000), place one Modifier on Reel 5, row uniform in `{0,1,2}`. Independent of Card identity. Max one per spin. Same p in base and Encounter.
2. **`GoldenEggBonusPolicy`** — extra awards per OPEN-2 and OPEN-3.
3. **`GooseCaperSubEncounterPolicy`** — trigger only if Encounter active **and** Egg attached to Goose on Reel 5. Resolve traversal:

```
R5r0, R5r1, R5r2, R4r0 … R1r2
```

For each cell: if Card is Goose or Wish, skip; else clone window, set cell to Goose, evaluate **active** paylines **both** directions, record awards, restore. Egg does not travel. Temporary Geese do not inherit Egg. No recursive Caper. No wager, no extra RNG, no Free Spin decrement, no Wish trigger, no new Egg.

Original static evaluation is already in the parent Free Spin result **before** `resolve`.

**Client:** `goose-wish` theatre plays `caperSteps` in order with visible transform → win cycle → restore. Must not skip steps for performance.

## 18. Remote authoritative migration — what would hurt

The design above is meant to make replacement of Local Game Service a transport change. The following would still hurt, and are therefore forbidden in the client:

1. Sampling stops in Phaser “for animation” then sending them to the service.
2. Re-evaluating Caper in the client because the DTO was considered too large.
3. Reading secret strips in the shell to render a physical-reel illusion that **determines** the land.
4. Extra local-only service methods.
5. Crediting GP in React from paytable lookups.
6. `Math.random` in any Quest file.
7. Storing Adventurer identity as the display name.
8. Treating IndexedDB as trusted in comments or UI (“your Gold is safe”).

Remaining genuine migration work (acceptable):

- Authentication and server-side Adventurer accounts
- Hosting the engine on Node
- Moving secret config out of the bundle
- Replacing IndexedDB with server sessions (client keeps a cache only)
- Network failure UX around `commitSpin` / `acknowledge` (idempotency is the preparation)
- Stripping Developer Mode and Moneylender

## 19. Regulated gambling — what would be problematic

Say this plainly: **this prototype cannot become regulated software by polishing the UI.** Architecture can avoid painting the project into a corner; it cannot certify it.

Issues that remain even with a clean engine:

| Topic | Prototype | Regulation |
| --- | --- | --- |
| RNG | `crypto.getRandomValues` in the browser | Certified hardware/software RNG, typically server-side, with submission artefacts |
| Authority | Client can be patched to award GP | Server authority, signed outcomes, no client-trusted ledger |
| Mathematics | Tunable in shipped JS | Frozen, submitted math files, change control, versioned hashes |
| RTP | “Approximately 90%”, Moneylender | Jurisdictional min RTP, no operator credit masquerading as play, published rules |
| Identity | Typed name | KYC, account, responsible-gambling tools |
| Audit | IndexedDB, player-inaccessible but user-writable | Tamper-evident central journal, retention law |
| Developer Mode | Force wins | Must not exist in production builds |
| Moneylender | +1,000 GP | Would be a promotion/credit with its own rules — or forbidden |
| Artwork / IP | Generic fantasy | Fine if it stays generic; still not a gambling licence |
| Recoverability | Best-effort tab locks | Formal incomplete-game procedures |
| Fairness messaging | Must not claim certification | The specification already forbids certification claims — keep that in the README and UI |
| Testing | Our Vitest + sim | Independent test house, source review, statistical tests they specify |
| Near-miss / speed | Fast Resolve deferred | Some jurisdictions regulate autoplay, speed, and misleading presentation |

If the project later aims at a licence, the **engine purity and Game Service contract** are the parts worth keeping. The Shell, Moneylender, local identity, and Developer Mode are not.

---

# Part III — Review pack (A–H)

## A. Architecture summary

A React fantasy shell and an isolated Phaser presentation host consume an async `GameService`. A Local Game Service persists Adventurers, audit, and sessions, and calls a **pure TypeScript engine**. Quests contribute versioned config plus small mechanic policies. The engine never switches on Quest ID. Outcomes, including Caper steps, are committed before any animation. Public config (rules the player may see) is separated from secret config (strips and generation probabilities) so a later server can withhold the latter.

## B. Recommended stack

TypeScript 6 strict · Vite 8 · React 19 · React Router 7 · Phaser 4 (isolated, swappable) · Vitest · Node simulation CLI · IndexedDB · Zod · ESLint import boundaries · Web Crypto RNG + seeded test RNG · CSS modules/tokens.

## C. Proposed project tree

See §7.

## D. Key interfaces / data structures

- `Gp` branded integer
- `QuestConfig` / `PublicQuestConfig` / `SecretQuestConfig`
- `QuestDefinition` + policy interfaces (§9.5)
- `GameService` contract (§8.2)
- `Outcome` + `PresentationPlan` + `EncounterState`
- `Rng`
- Ledger records (§12.2)

## E. State-machine design

Per Adventurer × Quest: `Ready` → commit → present → (optional Encounter choice) → `EncounterReady` ⇄ Free Spin present → Encounter credit → `Ready`. Wager edits only in `Ready`. Suspend only from Encounter wait states. See §11.

## F. Testing / simulation design

Engine fixtures and state-transition tables first. Policy tests for Survivor Quest and Caper. Idempotent persistence tests. Headless sim for RTP, hit rate, Encounter/Caper metrics, **all payline blocks**. Enumeration for theoretical RTP when the stop space allows. Phaser is not a math oracle.

## G. Identified risks / problems

See Part I (OPEN-1…12, tensions, pain points) and §§18–19.

Highest blocking items for a complete prototype: **GOOSE WISH paytable**, **Egg bonus amount and Caper interaction**, **retrigger counter example**, **explicit payline coordinates**.

Highest architectural risks: client-side re-evaluation of Caper; secret strips leaking into presentation; tab double-spend; Quest ID conditionals creeping into the engine during vibe-coding.

## H. Numbered implementation plan

Do not start this until Design approval. Each phase ends with tests green. Mathematics tuning is a later Operate loop, not a reason to skip the engine.

1. **Repository skeleton** — TypeScript project, strict flags, Vitest, ESLint boundaries, folder layout, README architecture section, copy accepted ADRs to Accepted.
2. **Shared types** — `Gp`, IDs, wager helpers, error types, integer assertions.
3. **RNG** — interface, WebCrypto, Seeded, unbiased `nextInt` tests.
4. **Strip window + payline evaluator** — generic layout, both directions, highest interpretation, Wild config including assisted multiplier. Fixtures using dummy Cards.
5. **Scatter + Encounter state types** — trigger/retrigger counters with the **approved** OPEN-4 order; no Quest features yet.
6. **Session state machine** — table tests; no UI.
7. **PresentationPlan builder** — generic commands; skippable list; unit tests.
8. **GameService contract + in-memory Local Game Service** — commit/acknowledge/idempotency/insufficient GP/wager lock. No IndexedDB yet.
9. **IndexedDB repositories + Adventurer Gate data** — starting 2,000 GP, Moneylender +1,000 as distinct ledger type, per-Quest wager defaults, tab lock.
10. **Quest registry + ORC ATTACK config** — 20-line map as approved; starting paytable; two reel-sets (base/Encounter).
11. **Survivor Quest policy** — choice, tally, freeze, bounty scaling, retrigger without re-choice. Engine tests with forced windows.
12. **React Fantasy Shell** — Gate, Questboard, GP purse, Rules overlay, Settings (music/sounds device-level), no stats pages.
13. **Phaser host + generic reel presentation** — land on committed window; sequential payline highlights; loss = silence + return to Ready.
14. **Wire ORC ATTACK playable** — base + Encounter + suspend/resume + interruption replay. Placeholder art/audio acceptable.
15. **GOOSE WISH config** — only after OPEN-1…3 answers; 10 lines bidirectional; Egg modifier policy; Egg bonus policy.
16. **Caper policy** — committed steps, skip rules, accumulation into Encounter Win. Golden-file of a known window’s step awards.
17. **Caper theatre playback** — must follow committed steps; restore-safe.
18. **Developer Mode panel** — all listed commands through the service; inspect evaluations.
19. **Headless sim CLI** — metrics in §14.2; compare engine loop vs service loop at 10k spins.
20. **Strip construction and tuning** — Operate/Evaluate: target ~90% RTP, volatility bands, base vs Encounter RTP split, hit frequency at max lines, RTP by payline block. Document results in `docs/math/`. **Do not** “fix” RTP by putting Quest conditionals in the engine.
21. **Polish pass** — fantasy shell visuals, audio cues, paytable parchment, mobile layout without lockouts. Still not certification.

**Out of initial prototype:** Fast Resolve control (architecture supports skip; do not add the button unless it falls out naturally), remote Game Service, authentication, progressive unlocks, player statistics.

---

## Approval checklist

Please answer explicitly:

- [ ] Accept Part II architecture and stack, or name replacements.
- [ ] Accept twenty-line map in §10.1, or supply another.
- [ ] OPEN-1 GOOSE WISH paytable starting values.
- [ ] OPEN-2 Egg bonus amount and per-line vs per-spin.
- [ ] OPEN-3 Egg bonus during Caper yes/no.
- [ ] OPEN-4 Retrigger remaining arithmetic.
- [ ] OPEN-5 Multiple suspended Encounters.
- [ ] OPEN-12 Triggering Spin credits main GP, Encounter Win starts at 0.

Until those are answered, implementation should not begin. If you approve a subset (for example architecture + ORC ATTACK only), say so — GOOSE WISH can wait on its math pack without blocking the engine or ORC ATTACK.
