import {
  applyMove, boardMoves, dropError, dropMoves, handOf, inCheck, isMate, parseSfen,
  type DropError, type Move, type Position,
} from './shogi';
import type { Puzzle } from './puzzles';
import { Solver } from './solver';

/** waiting: the defender is about to reply. failed: the king got away. demo: the solution is being shown. */
export type Status = 'playing' | 'waiting' | 'solved' | 'failed' | 'demo';
/** A board square, or a kind of piece in the attacker's hand. */
export type Source = { from: number } | { drop: number };

interface Snapshot {
  pos: Position;
  remaining: number;
  line: Move[];
}

/** One attempt at a puzzle. The player is always the attacker. */
export class Game {
  pos: Position;
  status: Status = 'playing';
  /** Plies left, counting the player's next move. */
  remaining: number;
  /** Moves played so far, both sides. */
  line: Move[] = [];
  private history: Snapshot[] = [];
  private solver = new Solver();

  constructor(readonly puzzle: Puzzle) {
    this.pos = parseSfen(puzzle.sfen);
    this.remaining = puzzle.plies;
  }

  /** Legal moves from a source, whether or not they give check. */
  moves(source: Source): Move[] {
    if (this.status !== 'playing') return [];
    return 'from' in source
      ? boardMoves(this.pos).filter((m) => m.from === source.from)
      : dropMoves(this.pos).filter((m) => m.kind === source.drop);
  }

  whyNoDrop(kind: number, to: number): DropError | null {
    if (this.status !== 'playing' || this.pos.board[to] || !handOf(this.pos, 1)[kind]) return null;
    return dropError(this.pos, kind, to);
  }

  /** Plays a legal move. Returns false, changing nothing, if it does not give check. */
  play(move: Move): boolean {
    if (this.status !== 'playing') return false;
    const next = applyMove(this.pos, move);
    if (!inCheck(next, -1)) return false;
    this.history.push({ pos: this.pos, remaining: this.remaining, line: this.line });
    this.pos = next;
    this.line = [...this.line, move];
    this.remaining--;
    this.status = isMate(next) ? 'solved' : 'waiting';
    return true;
  }

  /** The defender's answer: the longest defence, or an escape if the last move let the king go. */
  reply(): void {
    if (this.status !== 'waiting') return;
    const defence = this.solver.defend(this.pos, this.remaining);
    const move = defence?.moves[0] ?? this.solver.escape(this.pos, this.remaining, this.line.at(-1)!.to)!;
    this.pos = applyMove(this.pos, move);
    this.line = [...this.line, move];
    this.remaining--;
    this.status = defence ? 'playing' : 'failed';
  }

  get canUndo(): boolean {
    return this.history.length > 0;
  }

  /** Takes back the player's last move and any reply to it. */
  undo(): void {
    const last = this.history.pop();
    if (last) Object.assign(this, last, { status: 'playing' });
  }

  hint(): Move | null {
    return this.status === 'playing' ? this.solver.solve(this.pos, this.remaining)!.moves[0] : null;
  }

  solution(): Move[] {
    return this.solver.solve(parseSfen(this.puzzle.sfen), this.puzzle.plies)!.moves;
  }

  /** Applies a move of the solution without judging it. */
  show(move: Move): void {
    this.status = 'demo';
    this.pos = applyMove(this.pos, move);
    this.line = [...this.line, move];
  }
}
