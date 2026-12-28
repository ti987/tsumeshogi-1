// Shared by the puzzle search scripts.
import { applyMove, canPromote, HAND_KINDS, N, parseSfen, PROMOTED } from '../src/shogi';
import { Solver, type Line } from '../src/solver';

/** Seeded random integers below k. */
export function randomInt(seed: number): (k: number) => number {
  return (k) => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return Math.floor((((t ^ (t >>> 14)) >>> 0) / 4294967296) * k);
  };
}

export function toSfen(board: Int8Array, hand: Int8Array): string {
  const rows: string[] = [];
  for (let r = 0; r < 9; r++) {
    let row = '';
    let gap = 0;
    for (let c = 0; c < 9; c++) {
      const x = board[r * 9 + c];
      if (!x) { gap++; continue; }
      if (gap) row += gap;
      gap = 0;
      const k = Math.abs(x);
      const ch = ' plnsgbrk'[k > PROMOTED ? k - PROMOTED : k];
      row += (k > PROMOTED ? '+' : '') + (x > 0 ? ch.toUpperCase() : ch);
    }
    rows.push(row + (gap || ''));
  }
  const h = HAND_KINDS.filter((k) => hand[k]).map((k) => (hand[k] > 1 ? hand[k] : '') + ' PLNSGBR'[k]).join('');
  return `${rows.join('/')} b ${h || '-'} 1`;
}

/** Rough interest: sacrifices, quiet promotions and choice of checks are good, captures and clutter are not. */
export function score(sfen: string, line: Line): number {
  let pos = parseSfen(sfen);
  let s = new Solver().checks(pos).length * 0.25;
  line.moves.forEach((m, i) => {
    if (i % 2 === 0) {
      if (line.moves[i + 1]?.to === m.to) s += (i === 0 ? 4 : 2) + ((m.kind + (m.promote ? 1 : 0)) > 4 ? 1 : 0);
      if (pos.board[m.to]) s -= i === 0 ? 3 : 1;
      if (!m.promote && m.from >= 0 && canPromote(m.kind) && m.to < 27) s += 1.5;
      if (m.kind === N) s += 0.5;
    }
    pos = applyMove(pos, m);
  });
  const start = parseSfen(sfen);
  return s - start.board.filter(Boolean).length * 0.4;
}

export const describe = (line: Line) => line.moves.map((m) =>
  `${9 - (m.to % 9)}${Math.floor(m.to / 9) + 1}${' PLNSGBRK'[m.kind % 8 || 8]}${m.kind > 8 ? "'" : ''}${m.from < 0 ? '*' : m.promote ? '+' : ''}`).join(' ');
