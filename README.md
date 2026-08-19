# QuestMachines

Browser-first fantasy spinning-reel platform: a reusable engine and a themed shell that must host multiple Quests with different rules, without Quest-specific logic leaking into the common engine.

The first prototype Quests are **ORC ATTACK** and **GOOSE WISH**.

This project is **not** gambling-certified and must not be described as such.

## Current phase

The project follows RADIO. We are in **Design Review**. Application code has not started.

Architecture and stack are approved, subject to the decisions recorded in:

- [docs/DESIGN.md](docs/DESIGN.md)
- [docs/adr/](docs/adr/)

Do not implement until implementation is explicitly approved.

## Intended layers

```
Fantasy Shell (React)
    → Presentation host (Phaser, isolated)
        → Game Service interface
            → Local Game Service (later: remote authoritative service)
                → Pure TypeScript engine + Quest policies
```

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
