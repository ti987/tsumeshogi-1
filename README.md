# 詰将棋 Tsumeshogi

Shogi mating puzzles in the browser: 32 puzzles (mate in 1 to 11), an app that defends with the longest
resistance and shows how the king gets away after a wrong move, hints, undo and solutions. Japanese and English. No server, no accounts.

Play: https://ti987.github.io/tsumeshogi-1/ (rebuilt from `main` by `.github/workflows/pages.yml`)

```bash
npm install
npm run dev      # play locally
npm test         # rules, solver, game, and a full re-check of every puzzle
npm run build    # static site in dist/, works on any static host
```

## Adding puzzles

`npm run generate -- <plies> <seconds> <seed>` searches random positions for sound puzzles and prints them as SFEN,
best first. It works well up to 5 plies. For longer ones, `npm run evolve -- <seconds> <seed> <longest> < earlier.txt`
grows puzzles out of known ones; feed its output back in to continue (use `< /dev/null` to start fresh). Add the ones you like to `src/puzzles.ts` with a new id. The tests reject any puzzle that does not have
exactly the stated length, a unique solution (the last move of a longer puzzle may have alternatives), and no pieces
left over.

## Rules used

- The defender may drop any piece that is not on the board or in the attacker's hand.
- Futile interpositions (無駄合い) count as moves in play. Every puzzle is checked to have the same length and
  answer with or without them.

The code is `src/shogi.ts` (rules), `src/solver.ts`, `src/game.ts` (one attempt at a puzzle) and `src/main.ts` (UI).
