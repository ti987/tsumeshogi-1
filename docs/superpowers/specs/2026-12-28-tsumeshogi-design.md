# Tsumeshogi web app: design

**Status:** approved 2026-12-28

## Intent
A web app for playing tsumeshogi (shogi mating puzzles) on phones and computers.

## What it does
- 9x9 board with kanji pieces, both hands, and a puzzle list grouped by length (1, 3, 5 moves).
- Tap a piece (board or hand) to see legal moves, tap a square to play. Ask about promotion only when optional.
- Every attacking move must be check. Illegal moves are blocked: nifu, uchifuzume, pieces with no
  further move, leaving one's own king in check.
- The app defends with the reply that holds out longest. If the player's move lets the king escape,
  it says so and offers a retry.
- Hint, undo, reset, show solution. Solved puzzles are remembered in localStorage.
- About 15 original puzzles. The solver verifies each: forced mate in exactly the stated length,
  exactly one correct first move.
- Japanese and English, with a switch.

## Rules decisions
- The defender holds every piece not on the board or in the attacker's hand (except the attacker's king).
- Futile interpositions (muda-ai) are not modelled: an interposition counts as a move. Puzzles are
  chosen so that this never matters to the stated length.
- An alternative move that also forces mate within the remaining length is accepted.

## Non-goals
Position editor, automatic generation in the app, accounts, server.

## Approaches
1. **Static TypeScript site, own rules engine and solver (chosen).** Nothing to host but files; the solver
   serves both play and puzzle verification.
2. Pre-recorded solution trees: smaller, but any unlisted player move has no reply.
3. Server with an existing engine: stronger, but needs hosting and is unnecessary for 1-5 moves.

## Addition: escapes and longer puzzles (2026-12-28)
- After a wrong check the app plays out how the king gets away: the refuting reply, then the attacker's most natural
  checks and the replies to them, at most 5 plies and never beyond the puzzle's length. Arrows trace the king's
  path and its final square is outlined. "Show escape" replays it; "Try again" returns to before the wrong move.
- Five puzzles each of 7, 9 and 11 moves, grown from shorter ones by `scripts/evolve.ts`. The last move of a puzzle
  longer than one move may have alternatives, as is conventional.
