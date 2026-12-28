import { applyMove, boardMoves, dropMoves, inCheck, type Move, type Position, type Side } from './shogi';

export interface Line {
  moves: Move[];
  /** Pieces left in the attacker's hand at the end. */
  left: number;
}

const keyOf = (pos: Position) => String.fromCharCode(...pos.board.map((x) => x + 20) , ...pos.hands[0]);
const handCount = (pos: Position) => pos.hands[0].reduce((a, b) => a + b, 0);

/** Exhaustive mate search: the attacker must check every move, the defender may do anything legal. */
export class Solver {
  /** Per position: mate proven within `yes` plies, disproven within `no` plies. */
  private memo = new Map<string, { yes: number; no: number }>();

  /** With `interpose` false the defender may not drop pieces, which bounds the effect of futile interpositions. */
  constructor(private interpose = true) {}

  checks(pos: Position): Move[] {
    const enemy = -pos.turn as Side;
    return [...boardMoves(pos), ...dropMoves(pos)].filter((m) => inCheck(applyMove(pos, m), enemy));
  }

  replies(pos: Position): Move[] {
    return this.interpose ? [...boardMoves(pos), ...dropMoves(pos)] : boardMoves(pos);
  }

  /** Attacker to move: is there a forced mate within n plies (n odd)? */
  canMate(pos: Position, n: number): boolean {
    if (n < 1) return false;
    const key = keyOf(pos);
    let e = this.memo.get(key);
    if (!e) this.memo.set(key, (e = { yes: Infinity, no: 0 }));
    if (n >= e.yes) return true;
    if (n <= e.no) return false;
    const ok = this.checks(pos).some((m) => this.mates(applyMove(pos, m), n - 1));
    if (ok) e.yes = Math.min(e.yes, n);
    else e.no = Math.max(e.no, n);
    return ok;
  }

  /** Defender to move and in check: does every reply lose within n plies (n even)? */
  mates(pos: Position, n: number): boolean {
    const replies = this.replies(pos);
    return replies.length === 0 || (n >= 2 && replies.every((r) => this.canMate(applyMove(pos, r), n - 1)));
  }

  distance(pos: Position, max: number): number {
    for (let n = 1; n <= max; n += 2) if (this.canMate(pos, n)) return n;
    return Infinity;
  }

  winningMoves(pos: Position, n: number): Move[] {
    return this.checks(pos).filter((m) => this.mates(applyMove(pos, m), n - 1));
  }

  /** Attacker to move: the shortest mate against the longest defence, or null if none within max. */
  solve(pos: Position, max: number): Line | null {
    const n = this.distance(pos, max);
    if (n === Infinity) return null;
    let best: Line | null = null;
    for (const m of this.winningMoves(pos, n)) {
      const rest = this.defend(applyMove(pos, m), n - 1)!;
      if (!best || rest.left < best.left) best = { moves: [m, ...rest.moves], left: rest.left };
    }
    return best;
  }

  /**
   * Defender to move in a lost position: the reply that lasts longest. Among equals it prefers the
   * line that leaves the attacker no spare pieces, then moving a piece over dropping one.
   * Null if some reply survives n plies.
   */
  defend(pos: Position, n: number): Line | null {
    if (!this.mates(pos, n)) return null;
    let best: Line | null = null;
    for (const r of this.replies(pos)) {
      const rest = this.solve(applyMove(pos, r), n - 1)!;
      const len = rest.moves.length + 1;
      if (!best || len > best.moves.length || (len === best.moves.length && rest.left < best.left)) {
        best = { moves: [r, ...rest.moves], left: rest.left };
      }
    }
    return best ?? { moves: [], left: handCount(pos) };
  }

  /** A reply that is not mated within n plies, preferring to capture the piece that just moved. */
  escape(pos: Position, n: number, lastTo: number): Move | null {
    const free = this.replies(pos).filter((r) => !this.canMate(applyMove(pos, r), n - 1));
    return free.find((r) => r.to === lastTo) ?? free[0] ?? null;
  }
}
