import { describe, expect, it } from 'vitest';
import { PUZZLES } from '../src/puzzles';
import { applyMove, inCheck, isMate, legalMoves, parseSfen } from '../src/shogi';
import { Solver } from '../src/solver';
import { verify } from '../src/verify';

describe('puzzles', () => {
  it('have unique ids and positions', () => {
    expect(new Set(PUZZLES.map((p) => p.id)).size).toBe(PUZZLES.length);
    expect(new Set(PUZZLES.map((p) => p.sfen)).size).toBe(PUZZLES.length);
  });
  it.each(PUZZLES)('$id is sound', ({ sfen, plies }) => {
    const line = verify(sfen, plies)!;
    expect(line).not.toBeNull();
    expect(line.moves).toHaveLength(plies);
    const end = line.moves.reduce(applyMove, parseSfen(sfen));
    expect(isMate(end)).toBe(true);
  }, 60_000);
  it.each(PUZZLES)('$id shows an escape from every wrong first check, quickly', ({ sfen, plies }) => {
    const pos = parseSfen(sfen);
    for (const m of new Solver().checks(pos)) {
      const solver = new Solver();
      const after = applyMove(pos, m);
      const start = performance.now();
      if (!solver.defend(after, plies - 1)) {
        const line = solver.escapeLine(after, plies - 1, m.to, 5);
        expect(line.length % 2).toBe(1);
        // Every move is legal, the attacker keeps checking, and the king is never mated.
        let p = after;
        line.forEach((move, i) => {
          expect(legalMoves(p)).toContainEqual(move);
          p = applyMove(p, move);
          expect(inCheck(p, -1)).toBe(i % 2 === 1);
          expect(isMate(p)).toBe(false);
        });
      }
      expect(performance.now() - start).toBeLessThan(3000);
    }
  }, 60_000);
});
