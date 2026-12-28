/** Shogi rules. The attacker (side 1) moves up the board, the defender (side -1) moves down. */

export type Side = 1 | -1;

export const P = 1, L = 2, N = 3, S = 4, G = 5, B = 6, R = 7, K = 8;
/** Promoted kind = base kind + PROMOTED (gold and king never promote). */
export const PROMOTED = 8;
export const HAND_KINDS = [R, B, G, S, N, L, P];
const TOTAL = [0, 18, 4, 4, 4, 4, 2, 2, 2];

/** Squares are row * 9 + col; row 0 is rank 1, col 0 is file 9. Pieces are kind * side, 0 is empty. */
export interface Position {
  board: Int8Array;
  /** Counts by base kind: hands[0] attacker, hands[1] defender. */
  hands: [Int8Array, Int8Array];
  turn: Side;
}

export interface Move {
  /** -1 for a drop. */
  from: number;
  to: number;
  /** Kind of the piece before moving. */
  kind: number;
  promote: boolean;
}

// Directions clockwise from north; d + 4 is the opposite.
const DR = [-1, -1, 0, 1, 1, 1, 0, -1];
const DC = [0, 1, 1, 1, 0, -1, -1, -1];
const bits = (...ds: number[]) => ds.reduce((m, d) => m | (1 << d), 0);
const GOLD = bits(0, 1, 2, 4, 6, 7);
const ORTHO = bits(0, 2, 4, 6);
const DIAG = bits(1, 3, 5, 7);
const STEP = [0, bits(0), 0, 0, bits(0, 1, 3, 5, 7), GOLD, 0, 0, 255, GOLD, GOLD, GOLD, GOLD, 0, ORTHO, DIAG];
const SLIDE = [0, 0, bits(0), 0, 0, 0, DIAG, ORTHO, 0, 0, 0, 0, 0, 0, DIAG, ORTHO];

const inside = (r: number, c: number) => r >= 0 && r < 9 && c >= 0 && c < 9;
export const baseKind = (kind: number) => (kind > PROMOTED ? kind - PROMOTED : kind);
export const canPromote = (kind: number) => kind < K && kind !== G;
export const handOf = (pos: Position, side: Side) => pos.hands[side === 1 ? 0 : 1];

/** Rank counted from the far edge as `side` sees it: 0 is the last rank. */
const depth = (sq: number, side: Side) => (side === 1 ? Math.floor(sq / 9) : 8 - Math.floor(sq / 9));
/** True if an unpromoted `kind` could never move again from `to`. */
export const isDeadEnd = (kind: number, to: number, side: Side) =>
  depth(to, side) < (kind === N ? 2 : kind === P || kind === L ? 1 : 0);

const LETTERS = ' plnsgbrk';

/** Parses SFEN. The defender receives every piece not on the board or in the attacker's hand. */
export function parseSfen(sfen: string): Position {
  const [rows, turn, hand] = sfen.split(' ');
  const board = new Int8Array(81);
  const used = new Int8Array(9);
  rows.split('/').forEach((row, r) => {
    let c = 0;
    let promoted = 0;
    for (const ch of row) {
      if (ch === '+') promoted = PROMOTED;
      else if (ch >= '1' && ch <= '9') c += Number(ch);
      else {
        const kind = LETTERS.indexOf(ch.toLowerCase());
        if (kind < 1) throw new Error(`Bad SFEN: ${sfen}`);
        board[r * 9 + c++] = (kind + promoted) * (ch < 'a' ? 1 : -1);
        used[kind]++;
        promoted = 0;
      }
    }
    if (c !== 9) throw new Error(`Bad SFEN row: ${row}`);
  });
  const attacker = new Int8Array(9);
  for (const [, n, ch] of (hand === '-' ? '' : hand).matchAll(/(\d*)([PLNSGBR])/g)) {
    attacker[LETTERS.indexOf(ch.toLowerCase())] += Number(n || 1);
  }
  const defender = new Int8Array(9);
  for (const k of HAND_KINDS) {
    defender[k] = TOTAL[k] - used[k] - attacker[k];
    if (defender[k] < 0) throw new Error(`Too many pieces: ${sfen}`);
  }
  return { board, hands: [attacker, defender], turn: turn === 'b' ? 1 : -1 };
}

export function findKing(board: Int8Array, side: Side): number {
  return board.indexOf(K * side);
}

/** Squares from which `by` attacks `sq`. */
export function attackers(board: Int8Array, sq: number, by: Side): number[] {
  const out: number[] = [];
  const r = Math.floor(sq / 9), c = sq % 9;
  for (let d = 0; d < 8; d++) {
    // The attacking piece moves in the opposite direction, as seen by its own side.
    const rel = by === 1 ? (d + 4) % 8 : d;
    let rr = r + DR[d], cc = c + DC[d];
    for (let dist = 1; inside(rr, cc); dist++, rr += DR[d], cc += DC[d]) {
      const p = board[rr * 9 + cc];
      if (p === 0) continue;
      if (p * by > 0) {
        const mask = SLIDE[p * by] | (dist === 1 ? STEP[p * by] : 0);
        if (mask & (1 << rel)) out.push(rr * 9 + cc);
      }
      break;
    }
  }
  for (const dc of [-1, 1]) {
    const rr = r + 2 * by, cc = c + dc;
    if (inside(rr, cc) && board[rr * 9 + cc] === N * by) out.push(rr * 9 + cc);
  }
  return out;
}

/** Same as attackers(...).length > 0, without collecting them. */
function isAttacked(board: Int8Array, sq: number, by: Side): boolean {
  const r = Math.floor(sq / 9), c = sq % 9;
  for (let d = 0; d < 8; d++) {
    const bit = 1 << (by === 1 ? (d + 4) % 8 : d);
    let rr = r + DR[d], cc = c + DC[d];
    for (let dist = 1; inside(rr, cc); dist++, rr += DR[d], cc += DC[d]) {
      const p = board[rr * 9 + cc] * by;
      if (p === 0) continue;
      if (p > 0 && (SLIDE[p] | (dist === 1 ? STEP[p] : 0)) & bit) return true;
      break;
    }
  }
  const rr = r + 2 * by;
  return rr >= 0 && rr < 9 && ((c > 0 && board[rr * 9 + c - 1] === N * by) || (c < 8 && board[rr * 9 + c + 1] === N * by));
}

/** A side without a king (the attacker, usually) is never in check. */
export function inCheck(pos: Position, side: Side): boolean {
  const k = findKing(pos.board, side);
  return k >= 0 && isAttacked(pos.board, k, -side as Side);
}

export function applyMove(pos: Position, m: Move): Position {
  const board = pos.board.slice();
  const hands: [Int8Array, Int8Array] = [pos.hands[0].slice(), pos.hands[1].slice()];
  const own = hands[pos.turn === 1 ? 0 : 1];
  if (m.from < 0) own[m.kind]--;
  else {
    board[m.from] = 0;
    if (board[m.to]) own[baseKind(Math.abs(board[m.to]))]++;
  }
  board[m.to] = (m.kind + (m.promote ? PROMOTED : 0)) * pos.turn;
  return { board, hands, turn: -pos.turn as Side };
}

function destinations(board: Int8Array, from: number, side: Side): number[] {
  const kind = board[from] * side;
  const r = Math.floor(from / 9), c = from % 9;
  const out: number[] = [];
  if (kind === N) {
    for (const dc of [-1, 1]) {
      const rr = r - 2 * side, cc = c + dc;
      if (inside(rr, cc) && board[rr * 9 + cc] * side <= 0) out.push(rr * 9 + cc);
    }
    return out;
  }
  for (let rel = 0; rel < 8; rel++) {
    const slide = SLIDE[kind] & (1 << rel);
    if (!slide && !(STEP[kind] & (1 << rel))) continue;
    const d = side === 1 ? rel : (rel + 4) % 8;
    let rr = r + DR[d], cc = c + DC[d];
    while (inside(rr, cc)) {
      const target = board[rr * 9 + cc] * side;
      if (target > 0) break;
      out.push(rr * 9 + cc);
      if (target < 0 || !slide) break;
      rr += DR[d];
      cc += DC[d];
    }
  }
  return out;
}

export function boardMoves(pos: Position): Move[] {
  const out: Move[] = [];
  const side = pos.turn;
  for (let from = 0; from < 81; from++) {
    const kind = pos.board[from] * side;
    if (kind <= 0) continue;
    for (const to of destinations(pos.board, from, side)) {
      if (canPromote(kind) && (depth(from, side) < 3 || depth(to, side) < 3)) {
        out.push({ from, to, kind, promote: true });
      }
      if (!isDeadEnd(kind, to, side)) out.push({ from, to, kind, promote: false });
    }
  }
  const king = findKing(pos.board, side);
  if (king < 0) return out;
  const enemy = -side as Side;
  return out.filter((m) => !after(pos, m, () => isAttacked(pos.board, m.from === king ? m.to : king, enemy)));
}

/** Evaluates `test` with the move made on the board itself, then takes it back. Much cheaper than applyMove. */
function after(pos: Position, m: Move, test: () => boolean): boolean {
  const { board, turn } = pos;
  const captured = board[m.to];
  if (m.from >= 0) board[m.from] = 0;
  board[m.to] = (m.kind + (m.promote ? PROMOTED : 0)) * turn;
  const result = test();
  board[m.to] = captured;
  if (m.from >= 0) board[m.from] = m.kind * turn;
  return result;
}

/** Legal moves that give check. */
export function checkingMoves(pos: Position): Move[] {
  const { board, turn } = pos;
  const king = findKing(board, -turn as Side);
  if (king < 0) return [];
  const out = boardMoves(pos).filter((m) => after(pos, m, () => isAttacked(board, king, turn)));
  if (inCheck(pos, turn)) {
    return out.concat(dropMoves(pos).filter((m) => after(pos, m, () => isAttacked(board, king, turn))));
  }
  const hand = handOf(pos, turn);
  const kinds = HAND_KINDS.filter((k) => hand[k] > 0);
  const add = (kind: number, to: number) => {
    if (!dropError(pos, kind, to)) out.push({ from: -1, to, kind, promote: false });
  };
  const r = Math.floor(king / 9), c = king % 9;
  for (let d = 0; d < 8; d++) {
    const bit = 1 << (turn === 1 ? (d + 4) % 8 : d);
    let rr = r + DR[d], cc = c + DC[d];
    for (let dist = 1; inside(rr, cc) && !board[rr * 9 + cc]; dist++, rr += DR[d], cc += DC[d]) {
      for (const k of kinds) if ((SLIDE[k] | (dist === 1 ? STEP[k] : 0)) & bit) add(k, rr * 9 + cc);
    }
  }
  if (hand[N]) {
    for (const dc of [-1, 1]) {
      const rr = r + 2 * turn, cc = c + dc;
      if (inside(rr, cc) && !board[rr * 9 + cc]) add(N, rr * 9 + cc);
    }
  }
  return out;
}

/** Empty squares where a drop answers the current check, or every empty square if there is none. */
function dropTargets(pos: Position): number[] {
  const king = findKing(pos.board, pos.turn);
  const checkers = king < 0 ? [] : attackers(pos.board, king, -pos.turn as Side);
  const out: number[] = [];
  if (checkers.length === 0) {
    for (let sq = 0; sq < 81; sq++) if (!pos.board[sq]) out.push(sq);
  } else if (checkers.length === 1) {
    const dr = Math.floor(checkers[0] / 9) - Math.floor(king / 9), dc = (checkers[0] % 9) - (king % 9);
    if (dr === 0 || dc === 0 || Math.abs(dr) === Math.abs(dc)) {
      const step = Math.sign(dr) * 9 + Math.sign(dc);
      for (let sq = king + step; sq !== checkers[0]; sq += step) out.push(sq);
    }
  }
  return out;
}

export type DropError = 'nifu' | 'deadEnd' | 'uchifuzume';

/** Why dropping `kind` on the empty square `to` is forbidden, or null. */
export function dropError(pos: Position, kind: number, to: number): DropError | null {
  const side = pos.turn;
  if (isDeadEnd(kind, to, side)) return 'deadEnd';
  if (kind !== P) return null;
  for (let sq = to % 9; sq < 81; sq += 9) if (pos.board[sq] === P * side) return 'nifu';
  if (pos.board[to - 9 * side] === -K * side && isMate(applyMove(pos, { from: -1, to, kind, promote: false }))) {
    return 'uchifuzume';
  }
  return null;
}

export function dropMoves(pos: Position): Move[] {
  const hand = handOf(pos, pos.turn);
  const kinds = HAND_KINDS.filter((k) => hand[k] > 0);
  if (!kinds.length) return [];
  return dropTargets(pos).flatMap((to) =>
    kinds.filter((k) => !dropError(pos, k, to)).map((kind) => ({ from: -1, to, kind, promote: false })),
  );
}

export const legalMoves = (pos: Position): Move[] => [...boardMoves(pos), ...dropMoves(pos)];

export const isMate = (pos: Position): boolean =>
  inCheck(pos, pos.turn) && boardMoves(pos).length === 0 && dropMoves(pos).length === 0;

/** Square from file and rank, e.g. sq(5, 1) is 5一. */
export const sq = (file: number, rank: number) => (rank - 1) * 9 + (9 - file);
export const fileOf = (s: number) => 9 - (s % 9);
export const rankOf = (s: number) => Math.floor(s / 9) + 1;
