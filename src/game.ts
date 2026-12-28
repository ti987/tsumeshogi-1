import {
  applyMove, boardMoves, dropError, dropMoves, handOf, inCheck, isMate, parseSfen,
  type DropError, type Move, type Position,
} from './shogi';
import type { Puzzle } from './puzzles';
import { Solver } from './solver';

/**
 * waiting: the defender is about to reply. escaping: the last move was wrong and the king's escape is being
 * shown, one step() at a time. failed: the escape has been shown. demo: the solution is being shown.
 */
export type Status = 'playing' | 'waiting' | 'solved' | 'escaping' | 'failed' | 'demo';
/** A board square, or a kind of piece in the attacker's hand. */
export type Source = { from: number } | { drop: number };

/** Longest escape to show, in plies. */
const ESCAPE_PLIES = 5;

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
  /** After a wrong move: how the king gets away. */
  escape: Move[] = [];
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

  /** The defender's answer: the longest defence or, if the last move let the king go, the start of its escape. */
  reply(): void {
    if (this.status !== 'waiting') return;
    const defence = this.solver.defend(this.pos, this.remaining);
    if (defence) {
      this.advance(defence.moves[0]);
      this.remaining--;
      this.status = 'playing';
    } else {
      this.escape = this.solver.escapeLine(this.pos, this.remaining, this.line.at(-1)!.to, ESCAPE_PLIES);
      this.status = 'escaping';
      this.step();
    }
  }

  /** How many moves of the escape are on the board. */
  get escaped(): number {
    return this.status === 'escaping' || this.status === 'failed' ? this.line.length - this.wrongAt : 0;
  }

  /** Plays the next move of the escape. */
  step(): void {
    if (this.status !== 'escaping') return;
    this.advance(this.escape[this.escaped]);
    if (this.escaped === this.escape.length) this.status = 'failed';
  }

  /** Goes back to just after the wrong move, to show the escape again. */
  replayEscape(): void {
    if (this.status !== 'failed') return;
    const { pos, line } = this.history.at(-1)!;
    const wrong = this.line[line.length];
    this.pos = applyMove(pos, wrong);
    this.line = [...line, wrong];
    this.status = 'escaping';
  }

  /** Length of the line up to and including the wrong move. */
  private get wrongAt(): number {
    return this.history.at(-1)!.line.length + 1;
  }

  private advance(move: Move): void {
    this.pos = applyMove(this.pos, move);
    this.line = [...this.line, move];
  }

  get canUndo(): boolean {
    return this.history.length > 0;
  }

  /** Takes back the player's last move and everything after it. */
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
    this.advance(move);
  }
}
