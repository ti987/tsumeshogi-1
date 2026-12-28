export interface Puzzle {
  /** Stable: solved puzzles are remembered by id. */
  id: string;
  /** Length in plies. */
  plies: 1 | 3 | 5 | 7 | 9 | 11;
  sfen: string;
}

/** Found by scripts/generate.ts and scripts/evolve.ts; tests/puzzles.test.ts re-verifies every one. */
export const PUZZLES: Puzzle[] = [
  { id: '1-1', plies: 1, sfen: '7k1/9/7S1/9/9/9/9/9/9 b S 1' },
  { id: '1-2', plies: 1, sfen: '7nk/9/7+L1/9/9/9/9/9/9 b L 1' },
  { id: '1-3', plies: 1, sfen: '8k/9/8S/8L/9/9/9/9/9 b - 1' },
  { id: '1-4', plies: 1, sfen: '6s1k/9/8S/4+B4/9/9/9/9/9 b N 1' },
  { id: '1-5', plies: 1, sfen: '9/1R7/6k2/9/9/8+B/9/9/9 b G 1' },
  { id: '1-6', plies: 1, sfen: '9/6R2/5k3/3G5/9/9/9/9/9 b R 1' },
  { id: '3-1', plies: 3, sfen: '8k/9/7P1/9/9/9/9/9/9 b RS 1' },
  { id: '3-2', plies: 3, sfen: '9/8k/8B/7l1/9/9/9/9/9 b RG 1' },
  { id: '3-3', plies: 3, sfen: '6s1k/9/6+L2/9/9/9/9/9/9 b RN 1' },
  { id: '3-4', plies: 3, sfen: '6n2/7k1/8R/9/9/9/9/9/9 b RS 1' },
  { id: '3-5', plies: 3, sfen: '6k1b/9/5S3/9/9/9/9/9/9 b RN 1' },
  { id: '5-1', plies: 5, sfen: '9/7P1/6k2/9/6S2/9/9/9/9 b 2GS 1' },
  { id: '5-2', plies: 5, sfen: '9/8k/9/6N2/5B3/9/9/9/9 b 2G 1' },
  { id: '5-3', plies: 5, sfen: '5B3/6B1k/9/9/9/9/9/9/9 b P 1' },
  { id: '5-4', plies: 5, sfen: '5B3/8k/8n/9/9/9/9/9/9 b BL 1' },
  { id: '5-5', plies: 5, sfen: '7g1/4lk3/9/9/7B1/9/9/9/9 b B2G 1' },
  { id: '5-6', plies: 5, sfen: '6k2/8R/9/9/9/9/9/9/9 b SN 1' },
  { id: '7-1', plies: 7, sfen: '5B2k/6S2/9/9/9/9/9/9/9 b 2P 1' },
  { id: '7-2', plies: 7, sfen: '9/7k1/9/6P2/5B3/9/9/9/9 b 3G 1' },
  { id: '7-3', plies: 7, sfen: '9/9/7k1/9/7B1/9/9/9/9 b B2G 1' },
  { id: '7-4', plies: 7, sfen: '9/8k/5S3/9/9/9/9/9/9 b 2G2S 1' },
  { id: '7-5', plies: 7, sfen: '7k1/9/7g1/6N2/5B3/9/9/9/9 b 2G 1' },
  { id: '9-1', plies: 9, sfen: '5B2k/9/9/9/9/9/9/9/9 b 3S 1' },
  { id: '9-2', plies: 9, sfen: '8k/9/9/7R1/9/9/9/9/9 b SP 1' },
  { id: '9-3', plies: 9, sfen: '5+B2k/9/9/9/9/9/9/9/9 b GSN 1' },
  { id: '9-4', plies: 9, sfen: '8k/6S2/6P2/9/9/9/9/9/9 b GP 1' },
  { id: '9-5', plies: 9, sfen: '5Bbk1/9/9/9/9/9/9/9/9 b 2G2P 1' },
  { id: '11-1', plies: 11, sfen: '5B2k/9/9/9/9/9/9/9/9 b 2SP 1' },
  { id: '11-2', plies: 11, sfen: '5B1k1/9/9/9/9/9/9/9/9 b G2P 1' },
  { id: '11-3', plies: 11, sfen: '5S1k1/9/6L2/9/9/9/9/9/9 b GP 1' },
  { id: '11-4', plies: 11, sfen: '5B2k/8B/9/9/9/9/9/9/9 b S2P 1' },
  { id: '11-5', plies: 11, sfen: '9/5B1G1/8k/6P1g/9/9/9/9/9 b SP 1' },
];
