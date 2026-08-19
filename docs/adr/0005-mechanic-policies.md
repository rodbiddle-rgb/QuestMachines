# ADR 0005 — Mechanic policies instead of Quest conditionals

- Status: Proposed
- Date: 2026-08-19

## Context

ORC ATTACK and GOOSE WISH exist specifically to prove that unusual mechanics can share an engine. Quest-named `if` statements in the engine would fail that proof even if both games ran.

A single universal configuration language for Survivor Quests and Caper traversal would become unreadable.

## Decision

Normal differences live in versioned `QuestConfig` data (layout, strips, paylines, directions, wild policy, scatter, paytable, audio keys, assets).

Unusual mechanics are TypeScript policy objects registered on a `QuestDefinition`:

- reel-set selection
- modifier generation
- extra awards
- Encounter progress / player choice
- Sub-Encounter resolution

The engine invokes policies through those interfaces. It never switches on Quest ID.

## Consequences

- New Quests should not edit engine files.
- Policies persist their own state as versioned JSON on the Encounter record.
- Client presentation may have parallel theme/theatre modules, but those modules play committed data; they do not decide awards.
