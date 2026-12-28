// Searches random positions for sound puzzles: npm run generate -- <plies> <seconds> [seed]
import { applyMove, canPromote, HAND_KINDS, isDeadEnd, K, N, P, parseSfen, PROMOTED, type Side } from '../src/shogi';
import { Solver, type Line } from '../src/solver';
import { verify } from '../src/verify';

const [n, seconds, seed0] = process.argv.slice(-3).map(Number);
let seed = seed0;
const rnd = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const int = (k: number) => Math.floor(rnd() * k);

function toSfen(board: Int8Array, hand: Int8Array): string {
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

function candidate(): { board: Int8Array; hand: Int8Array } {
  const board = new Int8Array(81), hand = new Int8Array(9);
  const kr = int(3), kc = 5 + int(4);
  board[kr * 9 + kc] = -K;
  const place = (side: Side, reach: number) => {
    const r = kr + int(2 * reach + 1) - reach, c = kc + int(2 * reach + 1) - reach;
    if (r < 0 || c < 0 || c > 8 || board[r * 9 + c]) return;
    let k = 1 + int(7);
    if (canPromote(k) && rnd() < 0.2) k += PROMOTED;
    if (isDeadEnd(k, r * 9 + c, side)) return;
    if (k === P) for (let x = c; x < 81; x += 9) if (board[x] === P * side) return;
    board[r * 9 + c] = k * side;
  };
  for (let i = 1 + int(5); i--; ) place(-1, 2);
  for (let i = 1 + int(3); i--; ) place(1, rnd() < 0.3 ? 5 : 3);
  for (let i = int(n === 1 ? 2 : 4); i--; ) hand[1 + int(7)]++;
  return { board, hand };
}

function score(sfen: string, line: Line): number {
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

const found = new Map<string, number>();
const end = Date.now() + seconds * 1000;
while (Date.now() < end) {
  const { board, hand } = candidate();
  let sfen = toSfen(board, hand);
  let line: Line | null;
  try { line = verify(sfen, n); } catch { continue; }
  if (!line) continue;
  // Remove every piece the puzzle does not need.
  for (let i = 0; i < 81; i++) {
    const x = board[i];
    if (!x || x === -K) continue;
    board[i] = 0;
    const smaller = verify(toSfen(board, hand), n);
    if (smaller) { line = smaller; sfen = toSfen(board, hand); } else board[i] = x;
  }
  if (!found.has(sfen)) found.set(sfen, score(sfen, line));
}
const text = (sfen: string) => verify(sfen, n)!.moves.map((m) =>
  `${9 - (m.to % 9)}${Math.floor(m.to / 9) + 1}${' PLNSGBRK'[m.kind % 8 || 8]}${m.kind > 8 ? "'" : ''}${m.from < 0 ? '*' : m.promote ? '+' : ''}`).join(' ');
console.log(`${found.size} found`);
// At most four per kind of first move, so the list is varied.
const shown = new Map<string, number>();
for (const [sfen, s] of [...found].sort((a, b) => b[1] - a[1])) {
  const line = text(sfen);
  const type = line.split(' ')[0].slice(2);
  shown.set(type, (shown.get(type) ?? 0) + 1);
  if (shown.get(type)! <= 4) console.log(s.toFixed(1), sfen, '|', line);
}
