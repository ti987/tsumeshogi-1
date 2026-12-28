import { describe, expect, it } from 'vitest';
import { applyMove, G, isMate, parseSfen, sq } from '../src/shogi';
import { Solver } from '../src/solver';

const E6 = '9/9/9/9/9/9';

describe('Solver', () => {
  it('finds the head-gold mate and only that', () => {
    const pos = parseSfen(`4k4/9/4P4/${E6} b G 1`);
    const s = new Solver();
    expect(s.distance(pos, 5)).toBe(1);
    expect(s.winningMoves(pos, 1)).toEqual([{ from: -1, to: sq(5, 2), kind: G, promote: false }]);
  });
  it('reports no mate when there is none', () => {
    const pos = parseSfen(`4k4/9/9/${E6} b G 1`);
    expect(new Solver().distance(pos, 5)).toBe(Infinity);
    expect(new Solver().solve(pos, 5)).toBeNull();
  });
  it('returns a line that ends in mate, against the longest defence', () => {
    const pos = parseSfen(`4k4/9/3S1S3/${E6} b G 1`);
    const s = new Solver();
    const line = s.solve(pos, 5)!;
    expect(line.moves.length % 2).toBe(1);
    expect(line.moves.length).toBe(s.distance(pos, 5));
    expect(isMate(line.moves.reduce(applyMove, pos))).toBe(true);
  });
  it('offers an escape after a wrong check', () => {
    const pos = parseSfen(`4k4/9/4P4/${E6} b G 1`);
    const wrong = { from: -1, to: sq(4, 1), kind: G, promote: false };
    const s = new Solver();
    const after = applyMove(pos, wrong);
    expect(s.defend(after, 0)).toBeNull();
    expect(s.escape(after, 0, wrong.to)!.to).toBe(sq(4, 1));
  });
});
