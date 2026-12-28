import { describe, expect, it } from 'vitest';
import { PUZZLES } from '../src/puzzles';
import { applyMove, inCheck, isMate, parseSfen } from '../src/shogi';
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
  it.each(PUZZLES)('$id answers any first check quickly', ({ sfen, plies }) => {
    const pos = parseSfen(sfen);
    for (const m of new Solver().checks(pos)) {
      const solver = new Solver();
      const after = applyMove(pos, m);
      expect(inCheck(after, -1)).toBe(true);
      const start = performance.now();
      if (!solver.defend(after, plies - 1)) expect(solver.escape(after, plies - 1, m.to)).not.toBeNull();
      expect(performance.now() - start).toBeLessThan(3000);
    }
  }, 60_000);
});
