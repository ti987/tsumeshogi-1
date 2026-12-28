import { describe, expect, it } from 'vitest';
import { applyMove, B, dropError, G, inCheck, isMate, K, legalMoves, N, P, parseSfen, R, S, sq } from '../src/shogi';

const at = (sfen: string) => parseSfen(sfen);
const from = (sfen: string, s: number) => legalMoves(at(sfen)).filter((m) => m.from === s);
const E6 = '9/9/9/9/9/9';

describe('parseSfen', () => {
  it('gives the defender every unused piece', () => {
    const p = at(`4k4/9/4+P4/${E6} b G2P 1`);
    expect(p.board[sq(5, 1)]).toBe(-K);
    expect(p.board[sq(5, 3)]).toBe(P + 8);
    expect(p.hands[0][P]).toBe(2);
    expect(p.hands[1][P]).toBe(15);
    expect(p.hands[1][G]).toBe(3);
  });
  it('rejects malformed input', () => {
    expect(() => at('4k3/9/9/9/9/9/9/9/9 b - 1')).toThrow();
    expect(() => at('4k4/9/9/9/9/9/9/9/9 b 3R 1')).toThrow();
  });
});

describe('piece movement on an open board', () => {
  const open = (piece: string, n: number) =>
    it(`${piece} reaches ${n} squares`, () => {
      const targets = new Set(from(`9/9/9/9/4${piece}4/9/9/9/9 b - 1`, sq(5, 5)).map((m) => m.to));
      expect(targets.size).toBe(n);
    });
  open('P', 1); open('L', 4); open('N', 2); open('S', 5); open('G', 6); open('B', 16); open('R', 16); open('K', 8);
  open('+P', 6); open('+L', 6); open('+N', 6); open('+S', 6); open('+B', 20); open('+R', 20);
  it('mirrors for the defender', () => {
    const t = from('9/9/9/9/4n4/9/9/9/9 w - 1', sq(5, 5)).map((m) => m.to);
    expect(new Set(t)).toEqual(new Set([sq(6, 7), sq(4, 7)]));
  });
});

describe('promotion', () => {
  const promos = (sfen: string, s: number, to: number) =>
    from(sfen, s).filter((m) => m.to === to).map((m) => m.promote);
  it('is optional entering or leaving the zone', () => {
    expect(promos('9/9/9/4S4/9/9/9/9/9 b - 1', sq(5, 4), sq(5, 3))).toEqual([true, false]);
    expect(promos('9/9/4S4/9/9/9/9/9/9 b - 1', sq(5, 3), sq(4, 4))).toEqual([true, false]);
  });
  it('is forced when the piece could never move again', () => {
    expect(promos('9/4P4/9/9/9/9/9/9/9 b - 1', sq(5, 2), sq(5, 1))).toEqual([true]);
    expect(promos('9/9/9/4N4/9/9/9/9/9 b - 1', sq(5, 4), sq(4, 2))).toEqual([true]);
  });
  it('never applies to gold', () => {
    expect(promos('9/9/4G4/9/9/9/9/9/9 b - 1', sq(5, 3), sq(5, 2))).toEqual([false]);
  });
});

describe('captures and drops', () => {
  it('demotes captured pieces', () => {
    const p = applyMove(at('9/9/9/4+s4/4G4/9/9/9/9 b - 1'), { from: sq(5, 5), to: sq(5, 4), kind: G, promote: false });
    expect(p.hands[0][S]).toBe(1);
  });
  it('forbids nifu, but a promoted pawn does not count', () => {
    expect(dropError(at('9/9/9/9/4P4/9/9/9/9 b P 1'), P, sq(5, 7))).toBe('nifu');
    expect(dropError(at('9/9/9/9/4+P4/9/9/9/9 b P 1'), P, sq(5, 7))).toBeNull();
  });
  it('forbids drops with no further move', () => {
    const p = at('9/9/9/9/9/9/9/9/9 b PN 1');
    expect(dropError(p, P, sq(5, 1))).toBe('deadEnd');
    expect(dropError(p, N, sq(5, 2))).toBe('deadEnd');
    expect(dropError(p, N, sq(5, 3))).toBeNull();
  });
  // King 1一 boxed in by its own lance, knight and pieces; a gold on 2三 guards 1二 and 2二.
  it('forbids mate by pawn drop, but allows mate by pawn push', () => {
    const drop = at('7nk/9/7G1/9/9/9/9/9/9 b P 1');
    expect(dropError(drop, P, sq(1, 2))).toBe('uchifuzume');
    const push = at('7nk/9/6S1P/7N1/9/9/9/9/9 b - 1');
    const after = applyMove(push, { from: sq(1, 3), to: sq(1, 2), kind: P, promote: false });
    expect(inCheck(after, -1)).toBe(true);
    expect(isMate(after)).toBe(true);
    expect(legalMoves(push).some((m) => m.from === sq(1, 3) && !m.promote)).toBe(true);
  });
  it('allows a pawn drop check the king can escape', () => {
    expect(dropError(at('8k/9/7G1/9/9/9/9/9/9 b P 1'), P, sq(1, 2))).toBeNull();
  });
});

describe('check', () => {
  it('may not expose the own king', () => {
    // The gold on 5二 is pinned by the rook on 5五.
    const files = from('4k4/4g4/9/9/4R4/9/9/9/9 w - 1', sq(5, 2)).map((m) => 9 - (m.to % 9));
    expect(new Set(files)).toEqual(new Set([5]));
  });
  it('only allows drops between the king and a distant checker', () => {
    const drops = legalMoves(at('4k4/9/9/4R4/9/9/9/9/9 w - 1')).filter((m) => m.from < 0);
    expect(new Set(drops.map((m) => m.to))).toEqual(new Set([sq(5, 2), sq(5, 3)]));
    expect(drops.some((m) => m.kind === R) && drops.some((m) => m.kind === B)).toBe(true);
  });
  it('cannot be blocked against a knight', () => {
    expect(legalMoves(at('4k4/9/3N5/9/9/9/9/9/9 w - 1')).every((m) => m.from >= 0)).toBe(true);
  });
  it('recognises the head-gold mate', () => {
    expect(isMate(at('4k4/4G4/4P4/9/9/9/9/9/9 w - 1'))).toBe(true);
    expect(isMate(at('4k4/4G4/9/9/9/9/9/9/9 w - 1'))).toBe(false);
  });
});
