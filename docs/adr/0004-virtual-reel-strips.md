# ADR 0004 — Virtual reel strips and integer awards

- Status: Accepted
- Date: 2026-08-19

## Context

Card frequency, per-reel restrictions, and Encounter-only frequency changes must be expressible without a general-purpose probability language. Awards must never be fractional Gold Pieces.

Independent cell-by-cell weighted draws make physical-reel reconstruction and conventional Australian strip design harder.

## Decision

Each reel in each reel-set is a virtual strip: an array of Card IDs. A spin draws one stop index per reel. The visible window is three consecutive strip positions, wrapping.

Encounter frequency changes are a different reel-set, selected by policy, not by mutating weights in the engine.

All awards, wagers, and balances are integers. RTP is computed as integer total-awarded / integer total-wagered.

RNG is used only as unbiased integer draws in `[0, n)`.

## Consequences

- Mathematics is documented as strip contents plus paytable, which is how the games will be tuned.
- Secret strips can later remain server-side; the client only needs the committed window to land the reels.
- Seeded tests replay exact stop sequences.
