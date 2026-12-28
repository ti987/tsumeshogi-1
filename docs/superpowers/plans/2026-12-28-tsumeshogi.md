# Tsumeshogi Implementation Plan

**Goal:** A static web app for playing verified 1, 3 and 5 move tsumeshogi.

**Architecture:** Pure rules engine -> pure solver -> pure game session -> thin DOM UI. Puzzles are data (SFEN),
found by a dev-only search script and re-verified by the test suite.

**Tech Stack:** TypeScript, Vite, Vitest. No runtime dependencies.

**Spec:** `docs/superpowers/specs/2026-12-28-tsumeshogi-design.md`

## Review Focus
- Pawn drop mate is refused, but a pawn *push* mate is allowed.
- Optional vs forced promotion (pawn/lance on last rank, knight on last two).
- A stray futile interposition must not change a puzzle's length.
- Corrupt or unavailable localStorage must not break the app.
- Input during the defender's delayed reply, or after switching puzzle, must not corrupt the game.

## Tasks
- [x] **1. Rules** `src/shogi.ts`, `tests/shogi.test.ts`: `parseSfen`, `legalMoves(pos)`, `applyMove(pos, move)`,
      `inCheck(pos, side)`, `isMate(pos)`, `dropError(pos, kind, to)`.
- [x] **2. Solver** `src/solver.ts`, `tests/solver.test.ts`: `class Solver { canMate(pos, n); distance(pos, max);
      winningMoves(pos, n); solve(pos, max); defend(pos, n) }`.
- [x] **3. Puzzles** `scripts/generate.ts`, `src/puzzles.ts`, `tests/puzzles.test.ts`: every puzzle has exact length, a unique
      first move even when longer mates are allowed, no piece left in hand, and the same length without interpositions.
- [x] **4. Game session** `src/game.ts`, `tests/game.test.ts`: `play`, `undo`, `reset`, `hint`; states playing/solved/failed.
- [x] **5. UI** `index.html`, `src/main.ts`, `src/i18n.ts`, `src/style.css`: checked in a real browser, phone and desktop.
