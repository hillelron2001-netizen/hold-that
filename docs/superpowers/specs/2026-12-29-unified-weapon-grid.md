# Unified Weapon Range, Spread, and Reload Grid

*Drafted with Gemini. Status: Draft for local distance playtesting before opening a PR.*

## Goal
Move firearm range, accuracy falloff, and reload tuning onto a single shared parameter grid so all weapons operate on the same scale instead of separate ad-hoc constants (`PISTOL`, `M24`, `AMMO`, `SHOT`, and magic `m24` / `tag === 'mg'` branches in `src/sim/combat.js`).

## Unified Grid (Proposed Baseline — Tune After Local Playtest)

| Weapon | Max Range (shot stops) | Accuracy Near Max Range | Reload (keep / drop) |
|---|---|---|---|
| `shotgun` *(Part 2)* | 15 m *(shortest)* | Very wide spread cone | 4.0 s / 3.2 s *(slowest)* |
| `pistol` | 35 m | Loose / unreliable past ~20 m | 1.6 s / 1.25 s *(fastest)* |
| `gun` | 65 m | Inaccurate near 65 m (solid 30–40 m) | 2.4 s / 1.8 s |
| `m24` | 120 m *(gate-to-gate)* | Noticeably inaccurate at far end | 3.2 s / 2.6 s |

## Rules to Implement
1. **Shared spec table:** Define `maxRange`, `falloff`, `spread`, `impulse`, `reload` (`keep`/`drop`), and `hit` flags in one table in `src/sim/weapons.js` / `src/sim/constants.js` (mirroring current defaults when gated off).
2. **Hard max range:** Shots stop at `maxRange` instead of traveling across the full map.
3. **Distance-based accuracy:** Spread increases toward the end of each weapon's range so max-range shots are possible but unreliable.
4. **Determinism & replay safety:** Gate new range/falloff behavior behind a world flag (matching `handgun`, `crouch`, `brace`) so existing recordings keep identical `stateHash()`.
5. **Remove magic branches:** Replace boolean `m24` and `tag === 'mg'` checks in `src/sim/combat.js` with reads from the shared weapon spec.

## Verification
- Unit tests in `test/` covering max-range cutoff, spread falloff order, and reload speed order (`pistol < gun < m24 < shotgun`).
- `npm test` passes.
- `node tools/bot-duel.mjs` before/after if bot engagement distance changes.
- Local playtest in `mise run try` to tune the exact meter values (15 / 35 / 65 / 120 m).
