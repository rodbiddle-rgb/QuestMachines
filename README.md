# QuestMachines

Browser-first fantasy spinning-reel platform: a reusable engine and a themed shell hosting multiple Quests without Quest-specific logic in the common engine.

First prototype Quests: **ORC ATTACK** and **GOOSE WISH**.

This project is **not** gambling-certified and must not be described as such.

## Architecture

```
Fantasy Shell (React)
    → Presentation host (Phaser, isolated)
        → Game Service interface
            → Local Game Service (IndexedDB)
                → Pure TypeScript engine + Quest policies
```

See [docs/DESIGN.md](docs/DESIGN.md) and [docs/adr/](docs/adr/).

## Run the prototype

```bash
npm install
npm run dev
```

Open the printed local URL (Vite default `http://localhost:5173`).

1. Enter an Adventurer name at the Guild Register.
2. Choose a Quest from the Questboard.
3. Set lines / GP per line (Ready state only), then Spin.

Starting purse: 2,000 GP. The Moneylender advances 1,000 GP (not recorded as winnings).

## Developer Mode

Append `?dev=1` to the URL, for example `http://localhost:5173/?dev=1`.

The flag persists on the device. The Developer panel on a Quest screen arms **real** GameService/engine overrides (Encounter, Golden-Egg Goose, GP, remaining Free Spins, inspect). Arm a force, then press Spin.

## Tests, types, lint, build, simulation

```bash
npm test
npm run typecheck
npm run lint
npm run build
npm run sim -- --quest orc-attack --spins 25000 --seed 1
npm run sim -- --quest goose-wish --spins 25000 --seed 1
```

Simulation reports every payline block. Starting math is **provisional**; see [docs/math/initial-simulation.md](docs/math/initial-simulation.md). Observed RTP currently **misses** the ~90% target on the first strip/paytable values (too high). Tune config, not the engine.

## Terminology

| Project term | Industry analogue |
| --- | --- |
| Card | Symbol |
| Wild Card | Wild |
| Encounter | Feature / bonus |
| Encounter Card | Scatter / feature symbol |
| Modifier | Property on a Card that does not replace its identity |
| Sub-Encounter | Mechanic inside an Encounter |
| Gold Piece / GP | Integer credit unit (never fractional) |
