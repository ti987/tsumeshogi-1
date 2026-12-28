// Grows long puzzles out of short ones: npm run evolve -- <seconds> <seed> <longest>
// Each step edits a known sound puzzle, usually by undoing a defender move, and keeps the result if it is sound.
import { readFileSync } from 'node:fs';
import { PUZZLES } from '../src/puzzles';
import { canPromote, isDeadEnd, K, P, parseSfen, PROMOTED, type Side } from '../src/shogi';
import { Solver, type Line } from '../src/solver';
import { verify } from '../src/verify';
import { describe, randomInt, score, toSfen } from './common';

const [seconds, seed, longest] = process.argv.slice(-3).map(Number);
const int = randomInt(seed);
// Most candidates are hopeless, so the first look is short; promising ones get a full check.
const QUICK_LIMIT = 2000;
const LIMIT = 15000;
const KEEP = 150;

const pool = new Map<number, Map<string, number>>();
const seen = new Set<string>();
const keep = (sfen: string, n: number, line: Line) => {
  const bucket = pool.get(n) ?? new Map<string, number>();
  pool.set(n, bucket.set(sfen, score(sfen, line)));
  if (bucket.size > KEEP) bucket.delete([...bucket].reduce((a, b) => (b[1] < a[1] ? b : a))[0]);
};

function legal(board: Int8Array): boolean {
  for (let c = 0; c < 9; c++) {
    let mine = 0, theirs = 0;
    for (let s = c; s < 81; s += 9) { if (board[s] === P) mine++; if (board[s] === -P) theirs++; }
    if (mine > 1 || theirs > 1) return false;
  }
  return board.every((x, s) => !x || !isDeadEnd(Math.abs(x), s, Math.sign(x) as Side));
}

function edit(board: Int8Array, hand: Int8Array): void {
  const near = (s: number, reach: number) => {
    const r = Math.floor(s / 9) + int(2 * reach + 1) - reach, c = (s % 9) + int(2 * reach + 1) - reach;
    return r >= 0 && r < 9 && c >= 0 && c < 9 ? r * 9 + c : s;
  };
  const king = board.indexOf(-K);
  const kind = () => { const k = 1 + int(7); return canPromote(k) && int(5) === 0 ? k + PROMOTED : k; };
  const pieces = [...board.keys()].filter((s) => board[s] && s !== king);
  const some = pieces[int(pieces.length)] ?? king;
  switch (int(8)) {
    case 0: case 1: case 2: { // The king stepped here, perhaps capturing a sacrifice.
      const to = near(king, 1);
      if (board[to]) return;
      board[king] = 0;
      board[to] = -K;
      const what = int(4);
      if (what === 0) hand[1 + int(7)]++;
      else if (what === 1) board[king] = kind(); // the sacrifice came from the board later
      break;
    }
    case 3: { // An attacking piece was dropped where it stands.
      if (board[some] > 0 && board[some] < K) { hand[board[some]]++; board[some] = 0; }
      break;
    }
    case 4: { // A piece stood elsewhere.
      const to = near(some, 2);
      if (some !== king && !board[to]) { board[to] = board[some]; board[some] = 0; }
      break;
    }
    case 5: { const to = near(king, 2); if (!board[to]) board[to] = kind() * (int(3) ? -1 : 1); break; }
    case 6: { if (some !== king) board[some] = int(2) ? 0 : kind() * Math.sign(board[some]); break; }
    case 7: { const k = 1 + int(7); if (hand[k]) hand[k]--; hand[1 + int(7)]++; break; }
  }
}

function consider(board: Int8Array, hand: Int8Array): void {
  if (!legal(board) || hand.reduce((a, b) => a + b, 0) > 6) return;
  const start = toSfen(board, hand);
  if (seen.has(start)) return;
  seen.add(start);
  try {
    const quick = new Solver(false);
    quick.limit = QUICK_LIMIT;
    const n = quick.distance(parseSfen(start), longest);
    if (n < 3 || n === Infinity) return;
    let line = verify(start, n, LIMIT);
    if (!line) return;
    for (let s = 0; s < 81; s++) {
      const x = board[s];
      if (!x || x === -K) continue;
      board[s] = 0;
      const smaller = verify(toSfen(board, hand), n, LIMIT);
      if (smaller) line = smaller; else board[s] = x;
    }
    if (board.filter(Boolean).length <= 10) keep(toSfen(board, hand), n, line);
  } catch { /* too many pieces, or too expensive to be worth it */ }
}

// SFENs piped in (one per line, as printed below) continue an earlier run.
const earlier = process.stdin.isTTY ? '' : readFileSync(0, 'utf8');
for (const [, sfen] of earlier.matchAll(/^\S+ (\S+ b \S+ 1) \|/gm)) {
  const n = new Solver(false).distance(parseSfen(sfen), longest);
  const line = n === Infinity ? null : verify(sfen, n);
  if (line) keep(sfen, n, line);
}
for (const p of PUZZLES) keep(p.sfen, p.plies, verify(p.sfen, p.plies)!);
const end = Date.now() + seconds * 1000;
while (Date.now() < end) {
  const lengths = [...pool.keys()].sort((a, b) => a - b);
  // The longer of two random lengths, so effort goes to the frontier without starving the rest.
  const bucket = [...pool.get(lengths[Math.max(int(lengths.length), int(lengths.length))])!.keys()];
  const pos = parseSfen(bucket[int(bucket.length)]);
  for (let i = 1 + int(3); i--; ) edit(pos.board, pos.hands[0]);
  consider(pos.board, pos.hands[0]);
}
for (const [n, bucket] of [...pool].sort((a, b) => a[0] - b[0])) {
  if (n < 7) continue;
  console.log(`# ${n}: ${bucket.size}`);
  for (const [sfen, s] of [...bucket].sort((a, b) => b[1] - a[1]).slice(0, 40)) {
    console.log(s.toFixed(1), sfen, '|', describe(verify(sfen, n)!));
  }
}
