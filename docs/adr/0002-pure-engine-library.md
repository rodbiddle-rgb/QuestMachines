# ADR 0002 — Engine is a pure, headless TypeScript library

- Status: Accepted
- Date: 2026-08-19

## Context

The same game mathematics must serve:

- the local Game Service
- a future remote Game Service
- unit tests
- headless million-spin simulation
- Developer Mode (through the real engine)

A Phaser or React dependency inside the engine would make simulation and a future Node service impractical.

## Decision

`src/engine` is a pure TypeScript library:

- no DOM, no IndexedDB, no Phaser, no React
- deterministic given `(config, module policies, rng, input state)`
- integer Gold Piece awards only
- optional presentation-plan generation, skipped during simulation

Import boundaries are linted. The client may not import evaluation code.

## Consequences

- Developer Mode cannot cheat by using a second rules implementation.
- Simulation speed depends on keeping the engine allocation-light, not on skipping rules.
- Visual Caper theatrics are playback of committed steps, not live re-evaluation in Phaser.
