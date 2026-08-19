# ADR 0003 — Technology stack

- Status: Accepted
- Date: 2026-08-19

## Context

The specification prefers TypeScript, React for the shell, Phaser 3 or another HTML5/WebGL framework for reels, strict typing, local persistence, unit tests, and fast headless simulation.

Fashionable choices that do not serve mathematics, testability, or readability are rejected.

## Decision

See [DESIGN.md — Recommended stack](../DESIGN.md#b-recommended-stack) for the exact list and justification.

Summary:

- TypeScript 6, strict
- Vite 8 + React 19 for the shell
- Phaser 4 isolated behind a canvas host (current stable Phaser; engine does not depend on it)
- Vitest for unit tests
- Node CLI for large simulations
- IndexedDB for Adventurer data and audit
- Zod for Quest config validation
- No state-management framework, no CSS-utility framework required

Do **not** treat minor/patch numbers mentioned in design prose as pins. At implementation time, take the current supported stable patch/minor of TypeScript 6, React 19, Vite 8, and Phaser 4.

## Consequences

- Phaser can be replaced without touching rules.
- Vite/Node share the engine via TypeScript path aliases, not a premature multi-package monorepo.
- Config errors fail at load, not mid-spin.
- Dependency upgrades within those major lines do not require a design rewrite.
