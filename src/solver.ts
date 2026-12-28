import { applyMove, baseKind, boardMoves, checkingMoves, dropMoves, HAND_KINDS, type Move, type Position } from './shogi';

export interface Line {
  moves: Move[];
  /** Pieces left in the attacker's hand at the end. */
  left: number;
}

/** For one board and attacker's hand: mate proven within `yes` plies, disproven within `no` plies. */
interface Entry {
  hand: number;
  yes: number;
  no: number;
}

// Zobrist hashing: two random 32-bit words per square and piece, joined into one exact 53-bit number.
let seed = 20261228;
const random32 = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return t ^ (t >>> 14);
};
const Z1 = Int32Array.from({ length: 81 * 32 }, random32);
const Z2 = Int32Array.from({ length: 81 * 32 }, random32);
function hashBoard(board: Int8Array): number {
  let a = 0, b = 0;
  for (let s = 0; s < 81; s++) {
    const x = board[s];
    if (x) {
      a ^= Z1[s * 32 + x + 16];
      b ^= Z2[s * 32 + x + 16];
    }
  }
  return (a >>> 0) * 0x200000 + (b >>> 11);
}

// A hand packed into one integer with a spare guard bit above each count, so that
// "at least as many of every kind" is a single subtraction.
const SHIFT = [0, 0, 6, 10, 14, 18, 22, 25]; // indexed by kind, pawn first
const GUARDS = (1 << 5) | (1 << 9) | (1 << 13) | (1 << 17) | (1 << 21) | (1 << 24) | (1 << 27);
function packHand(hand: Int8Array): number {
  let h = 0;
  for (const k of HAND_KINDS) h |= hand[k] << SHIFT[k];
  return h;
}
const covers = (a: number, b: number) => (((a | GUARDS) - b) & GUARDS) === GUARDS;

const handCount = (pos: Position) => pos.hands[0].reduce((a, b) => a + b, 0);

/** Exhaustive mate search: the attacker must check every move, the defender may do anything legal. */
export class Solver {
  private memo = new Map<number, Entry[]>();
  private lines = new Map<string, Line>();
  /** Positions searched so far. Exceeding `limit` throws, for callers that would rather give up. */
  nodes = 0;
  limit = Infinity;

  /** With `interpose` false the defender may not drop pieces, which bounds the effect of futile interpositions. */
  constructor(private interpose = true) {}

  checks(pos: Position): Move[] {
    return checkingMoves(pos);
  }

  replies(pos: Position): Move[] {
    return this.interpose ? [...boardMoves(pos), ...dropMoves(pos)] : boardMoves(pos);
  }

  /** Attacker to move: is there a forced mate within n plies (n odd)? */
  canMate(pos: Position, n: number): boolean {
    if (n < 1) return false;
    const key = hashBoard(pos.board);
    const hand = packHand(pos.hands[0]);
    let entries = this.memo.get(key);
    if (!entries) this.memo.set(key, (entries = []));
    let own: Entry | undefined;
    // A bigger hand never hurts the attacker, so results carry over between hands.
    for (const e of entries) {
      if (n >= e.yes && covers(hand, e.hand)) return true;
      if (n <= e.no && covers(e.hand, hand)) return false;
      if (e.hand === hand) own = e;
    }
    // Shorter mates first: cheap, and most positions are settled there.
    if (n > 1 && this.canMate(pos, n - 2)) return true;
    if (++this.nodes > this.limit) throw new Error('Search limit reached');

    const ok = this.search(pos, n);
    own ??= entries.find((e) => e.hand === hand);
    if (!own) entries.push((own = { hand, yes: Infinity, no: 0 }));
    if (ok) own.yes = Math.min(own.yes, n);
    else own.no = Math.max(own.no, n);
    return ok;
  }

  private search(pos: Position, n: number): boolean {
    const options: { next: Position; replies: Move[] }[] = [];
    for (const m of this.checks(pos)) {
      const next = applyMove(pos, m);
      const replies = this.replies(next);
      if (!replies.length) return true;
      if (n > 1) options.push({ next, replies });
    }
    // Most forcing checks first.
    options.sort((a, b) => a.replies.length - b.replies.length);
    return options.some(({ next, replies }) => replies.every((r) => this.canMate(applyMove(next, r), n - 2)));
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
    const key = `${hashBoard(pos.board)},${packHand(pos.hands[0])}`;
    let best = this.lines.get(key) ?? null;
    if (best) return best;
    for (const m of this.winningMoves(pos, n)) {
      const rest = this.defend(applyMove(pos, m), n - 1)!;
      if (!best || rest.left < best.left) best = { moves: [m, ...rest.moves], left: rest.left };
    }
    this.lines.set(key, best!);
    return best;
  }

  /**
   * Defender to move in a lost position: the reply that lasts longest. Among equals it prefers the
   * line that leaves the attacker no spare pieces, then moving a piece over dropping one.
   * Null if some reply survives n plies.
   */
  defend(pos: Position, n: number): Line | null {
    if (!this.mates(pos, n)) return null;
    const replies = this.replies(pos).map((move) => {
      const next = applyMove(pos, move);
      return { move, next, length: this.distance(next, n - 1) };
    });
    const longest = Math.max(0, ...replies.map((r) => r.length));
    let best: Line | null = null;
    for (const { move, next, length } of replies) {
      if (length < longest) continue;
      const rest = this.solve(next, n - 1)!;
      if (!best || rest.left < best.left) best = { moves: [move, ...rest.moves], left: rest.left };
    }
    return best ?? { moves: [], left: handCount(pos) };
  }

  /** A reply that is not mated within n plies: capturing the piece that just moved, else moving the king, else any. */
  escape(pos: Position, n: number, lastTo: number): Move | null {
    const rank = (m: Move) => (m.to === lastTo ? 0 : baseKind(m.kind) === 8 ? 1 : 2);
    return this.replies(pos)
      .sort((a, b) => rank(a) - rank(b))
      .find((r) => !this.canMate(applyMove(pos, r), n - 1)) ?? null;
  }

  /**
   * How the king gets away after a check that does not mate: the defender's reply, then the attacker's
   * most natural checks and the replies to them. Ends when the n plies are used up, there is no check left to give,
   * or `plies` moves have been shown.
   */
  escapeLine(pos: Position, n: number, lastTo: number, plies: number): Move[] {
    const line: Move[] = [];
    while (true) {
      const reply = this.escape(pos, n, lastTo);
      if (!reply) return line;
      line.push(reply);
      pos = applyMove(pos, reply);
      n -= 2;
      if (n < 0 || line.length + 2 > plies) return line;
      // A natural chase: rather a check that cannot simply be captured, then the one with the fewest answers.
      const checks = this.checks(pos).map((move) => {
        const replies = this.replies(applyMove(pos, move));
        return { move, cost: replies.length + (replies.some((r) => r.to === move.to) ? 1000 : 0) };
      });
      if (!checks.length) return line;
      const { move } = checks.reduce((a, b) => (b.cost < a.cost ? b : a));
      line.push(move);
      pos = applyMove(pos, move);
      lastTo = move.to;
    }
  }
}
