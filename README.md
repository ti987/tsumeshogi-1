# 詰将棋 Tsumeshogi

Shogi mating puzzles in the browser: 17 puzzles (mate in 1, 3 and 5), an app that defends with the longest
resistance, hints, undo and solutions. Japanese and English. No server, no accounts.

```bash
npm install
npm run dev      # play locally
npm test         # rules, solver, game, and a full re-check of every puzzle
npm run build    # static site in dist/, works on any static host
```

## Adding puzzles

`npm run generate -- <plies> <seconds> <seed>` searches random positions for sound puzzles and prints them as SFEN,
best first. Add the ones you like to `src/puzzles.ts` with a new id. The tests reject any puzzle that does not have
exactly the stated length, a unique solution, and no pieces left over.

## Rules used

- The defender may drop any piece that is not on the board or in the attacker's hand.
- Futile interpositions (無駄合い) count as moves in play. Every puzzle is checked to have the same length and
  answer with or without them.

The code is `src/shogi.ts` (rules), `src/solver.ts`, `src/game.ts` (one attempt at a puzzle) and `src/main.ts` (UI).
