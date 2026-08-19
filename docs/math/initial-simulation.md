# Initial simulation (provisional)

These figures come from the headless simulator on the **starting analysis** configuration. They are **not** final mathematics and are **not** certified RTP.

Command:

```
npx tsx src/sim/cli.ts --quest orc-attack --spins 25000 --seed 1 --gp-per-line 1
npx tsx src/sim/cli.ts --quest goose-wish --spins 25000 --seed 1 --gp-per-line 1
```

## Finding

Observed RTP is **materially above** the ~90% target on both Quests with the first strip/paytable starting values. This was **not** quietly tuned away. The engine and policies are believed mechanically correct; the weights are too generous (especially Encounter length, Survivor frequency during ORC ATTACK Encounter, and scatter rate).

Tuning must happen in Quest config only.

## ORC ATTACK (25,000 paid spins, seed 1, 1 GP/line, auto Quest target 15)

| Lines | RTP | Base RTP | Encounter RTP | Hit freq | Net+ | Encounter freq | Retriggers/Enc | Avg FS | Quest 15 completes | Max award |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 576.68% | 162.10% | 414.58% | 9.37% (1 in 10.67) | 9.37% | 2.628% | 0.693 | 25.39 | 656 | 3030 |
| 5 | 607.08% | 166.68% | 440.40% | 28.83% (1 in 3.47) | 24.64% | 2.752% | 0.709 | 25.64 | 688 | 10550 |
| 10 | 627.44% | 173.66% | 453.77% | 45.31% (1 in 2.21) | 32.82% | 2.724% | 0.722 | 25.84 | 680 | 21010 |
| 20 | 570.47% | 169.46% | 401.01% | 60.30% (1 in 1.66) | 39.79% | 2.616% | 0.606 | 24.08 | 654 | 22460 |

Notes:

- Full-payline hit frequency target was ~1 in 3–4. Observed 1 in 1.66 (too hot).
- Almost every Encounter completes the 15-Survivor Quest under the starting Encounter strips, so the 30× bounty fires far more often than the analysis 63% rate.
- 30 and 50 targets were not the auto-sim default (`--quest-choice 15`).

## GOOSE WISH (25,000 paid spins, seed 1, 1 GP/line)

| Lines | RTP | Base RTP | Encounter RTP | Hit freq | Net+ | Encounter freq | Caper freq | Caper EV/spin | Max award |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 312.42% | 176.62% | 135.80% | 14.99% (1 in 6.67) | 14.99% | 2.696% | 0.332% | 0.155 | 2000 |
| 5 | 319.47% | 177.57% | 141.90% | 46.95% (1 in 2.13) | 36.12% | 2.780% | 0.304% | 0.995 | 8000 |
| 10 | 320.87% | 180.45% | 140.42% | 66.96% (1 in 1.49) | 47.69% | 2.744% | 0.344% | 1.894 | 9160 |

Notes:

- Paytable is a hierarchy-valid starting analysis table, not a final table.
- Caper occurs and pays; EV is modest versus the overheated base/Encounter line RTP.
- Bidirectional 10-line hit frequency is very high.

## How to retune

Edit `src/quests/*/config.ts` strip weights, paytable values, `probabilityPerTenThousand`, `qualifyingPaylineMultiplier`, and `encounterBountyMultipliers`. Re-run `npm run sim`. Do not add Quest-ID branches to the engine.
