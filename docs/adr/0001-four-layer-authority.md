# ADR 0001 — Four-layer authority split

- Status: Proposed
- Date: 2026-08-19

## Context

The prototype runs entirely in the browser, but the product must later accept a remote authoritative Game Service without rewriting Quest logic or presentation.

If the client generates outcomes, evaluates paylines, or credits Gold internally, a later server cannot become authoritative without a rewrite.

## Decision

Every play request crosses a `GameService` interface. The client never samples RNG, never evaluates paylines, and never mutates Gold except by applying a service response.

Layers, top to bottom:

1. **Fantasy Shell** — React application chrome, routing, overlays, audio toggles.
2. **Game presentation** — Phaser host that plays a committed presentation plan.
3. **Game Service interface** — async, idempotent, DTO-based.
4. **Local Game Service** — persistence, audit, calls the engine. Replaceable by a remote service.

The engine sits *behind* the Game Service, not behind the Shell.

## Consequences

- All service methods return `Promise` even when local.
- Spin requests carry a client `requestId` so retries cannot commit twice.
- The committed outcome DTO is the source of truth for presentation and restoration.
- Local Game Service is a prototype stand-in, not an architecture the client may special-case.
