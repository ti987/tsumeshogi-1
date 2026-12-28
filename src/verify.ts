import { applyMove, inCheck, parseSfen } from './shogi';
import { Solver, type Line } from './solver';

/**
 * Checks that a position is a sound puzzle of exactly n plies and returns its main line, else null.
 *
 * Everything is checked with the defender both allowed and forbidden to drop pieces in the way.
 * Agreement between the two means futile interpositions cannot affect the length or the answer.
 * Throws once a search visits more than `limit` positions.
 */
export function verify(sfen: string, n: number, limit = Infinity): Line | null {
  const pos = parseSfen(sfen);
  if (inCheck(pos, -1)) return null;
  const strict = new Solver();
  const lenient = new Solver(false);
  strict.limit = lenient.limit = limit;
  if (lenient.distance(pos, n) !== n || !strict.canMate(pos, n)) return null;
  const line = strict.solve(pos, n)!;
  if (line.left > 0) return null;
  // Every attacking move of the main line is the only one that mates in time. By convention the last move
  // of a longer puzzle may have alternatives.
  let p = pos;
  for (let i = 0; i < Math.max(1, n - 1); i++) {
    if (i % 2 === 0 && lenient.winningMoves(p, n - i).length !== 1) return null;
    p = applyMove(p, line.moves[i]);
  }
  // No other first move mates even two plies later.
  return lenient.winningMoves(pos, n + 2).length === 1 ? line : null;
}
