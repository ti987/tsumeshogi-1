import { afterEach, describe, expect, it, vi } from 'vitest';
import { Game } from '../src/game';
import { notation } from '../src/i18n';
import { PUZZLES, type Puzzle } from '../src/puzzles';
import { G, P, S, sq, type Move } from '../src/shogi';
import { Solver } from '../src/solver';
import { loadLang, loadSolved, saveSolved } from '../src/storage';

const drop = (kind: number, to: number): Move => ({ from: -1, to, kind, promote: false });
const headGold: Puzzle = { id: 't', plies: 1, sfen: '4k4/9/4P4/9/9/9/9/9/9 b G 1' };

const finish = (g: Game) => { while (g.status === 'escaping') g.step(); };

describe('Game', () => {
  it.each(PUZZLES)('$id can be solved by following the hints', (p) => {
    const g = new Game(p);
    for (let i = 0; i < p.plies && g.status === 'playing'; i++) {
      expect(g.play(g.hint()!)).toBe(true);
      g.reply();
    }
    expect(g.status).toBe('solved');
    expect(g.line).toHaveLength(p.plies);
  });
  it('refuses a move that is not check', () => {
    const g = new Game(headGold);
    expect(g.play(drop(G, sq(9, 9)))).toBe(false);
    expect(g.status).toBe('playing');
    expect(g.canUndo).toBe(false);
  });
  it('fails on a wrong check, then undo restores the start', () => {
    const g = new Game(headGold);
    const before = g.pos;
    g.play(drop(G, sq(4, 1)));
    expect(g.status).toBe('waiting');
    g.reply();
    expect(g.status).toBe('failed');
    expect(g.moves({ drop: G })).toEqual([]);
    g.undo();
    expect(g).toMatchObject({ status: 'playing', remaining: 1, line: [] });
    expect(g.pos).toBe(before);
  });
  it('shows the escape step by step, can replay it, and undo returns to before the wrong move', () => {
    const g = new Game(PUZZLES.find((p) => p.id === '5-2')!);
    const before = g.pos;
    const right = g.hint()!;
    const wrong = new Solver().checks(g.pos).find((m) => m.from < 0 && m.to !== right.to)!;
    expect(g.play(wrong)).toBe(true);
    g.reply();
    expect(g.escaped).toBe(1);
    finish(g);
    expect(g.status).toBe('failed');
    expect(g.escaped).toBe(g.escape.length);
    const end = g.line;
    g.replayEscape();
    expect(g).toMatchObject({ status: 'escaping', escaped: 0, line: [wrong] });
    finish(g);
    expect(g.line).toEqual(end);
    g.undo();
    expect(g).toMatchObject({ status: 'playing', remaining: 5, line: [], escaped: 0 });
    expect(g.pos).toBe(before);
  });
  it('ignores input while the defender is to reply, and a reply after undo', () => {
    const g = new Game(headGold);
    g.play(drop(G, sq(4, 1)));
    expect(g.play(drop(G, sq(5, 2)))).toBe(false);
    g.undo();
    g.reply();
    expect(g.line).toEqual([]);
  });
  it('explains forbidden pawn drops', () => {
    const g = new Game({ id: 't', plies: 1, sfen: '7nk/9/7G1/9/9/9/9/9/9 b P 1' });
    expect(g.whyNoDrop(P, sq(1, 2))).toBe('uchifuzume');
    expect(g.whyNoDrop(P, sq(9, 1))).toBe('deadEnd');
    expect(g.whyNoDrop(S, sq(1, 2))).toBeNull();
  });
});

describe('notation', () => {
  it('writes both styles', () => {
    const line = [drop(S, sq(2, 2)), { from: sq(3, 3), to: sq(2, 2), kind: S, promote: false },
      { from: sq(3, 4), to: sq(2, 2), kind: S, promote: true }, drop(G, sq(5, 5)),
      { from: sq(1, 3), to: sq(1, 2), kind: S, promote: false }];
    expect(line.map((_, i) => notation(line, i, 'ja'))).toEqual(['☗２二銀打', '☖同銀', '☗同銀成', '☖５五金打', '☗１二銀不成']);
    expect(line.map((_, i) => notation(line, i, 'en'))).toEqual(['☗S*22', '☖S33-22', '☗S34-22+', '☖G*55', '☗S13-12=']);
  });
});

describe('storage', () => {
  afterEach(() => vi.unstubAllGlobals());
  const stub = (getItem: () => string | null, setItem = () => {}) => {
    vi.stubGlobal('localStorage', { getItem, setItem });
    vi.stubGlobal('navigator', { language: 'ja-JP' });
  };
  it('survives blocked or corrupt storage', () => {
    stub(() => { throw new Error('blocked'); }, () => { throw new Error('full'); });
    expect(loadSolved().size).toBe(0);
    expect(() => saveSolved(new Set(['1-1']))).not.toThrow();
    stub(() => '{not json');
    expect(loadSolved().size).toBe(0);
    expect(loadLang()).toBe('ja');
    stub(() => '[1,"1-1"]');
    expect([...loadSolved()]).toEqual(['1-1']);
  });
});
