// Searches random positions for sound puzzles: npm run generate -- <plies> <seconds> [seed]
import { canPromote, isDeadEnd, K, P, PROMOTED, type Side } from '../src/shogi';
import type { Line } from '../src/solver';
import { verify } from '../src/verify';
import { describe, randomInt, score, toSfen } from './common';

const [n, seconds, seed0] = process.argv.slice(-3).map(Number);
const int = randomInt(seed0);
const rnd = () => int(1e6) / 1e6;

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
console.log(`${found.size} found`);
// At most four per kind of first move, so the list is varied.
const shown = new Map<string, number>();
for (const [sfen, s] of [...found].sort((a, b) => b[1] - a[1])) {
  const line = describe(verify(sfen, n)!);
  const type = line.split(' ')[0].slice(2);
  shown.set(type, (shown.get(type) ?? 0) + 1);
  if (shown.get(type)! <= 4) console.log(s.toFixed(1), sfen, '|', line);
}
