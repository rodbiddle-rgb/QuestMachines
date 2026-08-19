# ADR 0006 — Economic settlement is independent of presentation acknowledgement

- Status: Accepted (owner-directed, Design Review)
- Date: 2026-08-19

## Context

A Spin must be atomic from the player's perspective: once an outcome is committed, refresh or crash must never produce a new outcome or a second credit for that wager.

An earlier design draft used `acknowledge()` both to finish presentation *and* to credit Encounter Win to the main GP balance. That would make money depend on the client finishing a tween.

## Decision

Three distinct states exist:

1. **Authoritative economic state** — balances, Encounter Win, Free Spin counters, locked wager, committed outcomes. Mutated only by Game Service commit operations (`commitSpin`, Moneylender, Developer adjust, Encounter choice that locks a Quest target). Persisted *before* the service Promise resolves.
2. **Presentation state** — which committed result is on screen, and how far through its `PresentationPlan` the client has played. Cosmetic.
3. **Presentation acknowledgement** — `acknowledge(commitId)` means only: the client has finished presenting an already-committed result, so the session may leave a `Presenting*` phase.

`acknowledge()` must never determine, earn, scale, or credit a payout.

The commit that ends an Encounter credits Encounter Win to main GP as part of that same atomic persist. Presentation of the Encounter total happens afterwards and cannot change the amount.

## Consequences

- Replaying presentation after a crash cannot re-credit.
- A client that never calls `acknowledge()` still has the correct ledger; it is only stuck in a presenting phase until ack or restore.
- Idempotency keys apply to economic commits (`requestId`) and separately to acks (`commitId`).
- The on-screen purse may lag the ledger until the presentation script reaches the total; that lag is display-only.
