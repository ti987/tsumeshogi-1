import { baseKind, canPromote, fileOf, PROMOTED, rankOf, type Move } from './shogi';

export type Lang = 'ja' | 'en';

export const KANJI = ' 歩香桂銀金角飛玉と杏圭全 馬龍';
const NAME = {
  ja: ['', '歩', '香', '桂', '銀', '金', '角', '飛', '玉', 'と', '成香', '成桂', '成銀', '', '馬', '龍'],
  en: ['', 'pawn', 'lance', 'knight', 'silver', 'gold', 'bishop', 'rook', 'king', 'promoted pawn', 'promoted lance',
    'promoted knight', 'promoted silver', '', 'horse', 'dragon'],
};
const RANKS = ' 一二三四五六七八九';

export const TEXT = {
  ja: {
    title: '詰将棋', moves: (n: number) => `${n}手詰`, puzzle: (n: number, i: number) => `${n}手詰　第${i}問`,
    solvedCount: (a: number, b: number) => `${b}問中${a}問クリア`,
    ready: '攻め方の番です。王手の連続で詰ませてください。', left: (n: number) => `正解です。あと${n}手。`,
    waiting: '玉方が考えています…', solved: '詰みました！', escaping: '不正解です。玉はこう逃げます…',
    failed: (move: string) => `不正解です。${move}以下、玉に逃げられました。`,
    showEscape: '逃げ方を見る',
    notCheck: '王手をかけてください。', nifu: '二歩です。', deadEnd: '行き所のない駒は打てません。',
    uchifuzume: '打ち歩詰めは反則です。', hintPiece: 'この駒を使います。', hintSquare: 'ここへ指します。',
    demo: '正解手順を再生中…', demoDone: '以上で詰みです。',
    hint: 'ヒント', undo: '一手戻す', reset: '最初から', solution: '正解を見る', next: '次の問題', retry: 'やり直す',
    promote: '成りますか？', yes: '成る', no: '成らない', cancel: 'やめる', done: 'クリア済み',
    defender: '玉方の持駒', attacker: '攻め方の持駒', none: 'なし', board: '将棋盤', list: '問題一覧',
    switchTo: 'English', mine: '攻め方', theirs: '玉方', empty: '空き',
    rules: '遊び方',
    rulesText: ['攻め方は毎手、王手をかけます。', '玉方は最も長く逃げる手で応じます。',
      '玉方は、盤上と攻め方の持駒以外のすべての駒を合駒に使えます。', '二歩と打ち歩詰めは反則です。'],
  },
  en: {
    title: 'Tsumeshogi', moves: (n: number) => (n === 1 ? 'Mate in 1' : `Mate in ${n}`),
    puzzle: (n: number, i: number) => `Mate in ${n}, puzzle ${i}`,
    solvedCount: (a: number, b: number) => `${a} of ${b} solved`,
    ready: 'Your move. Give check every move until it is mate.',
    left: (n: number) => (n === 1 ? 'Correct. One move left.' : `Correct. ${n} moves left.`),
    waiting: 'The defender is thinking…', solved: 'Checkmate!', escaping: 'Not this one. Watch how the king gets away…',
    failed: (move: string) => `Not this one. After ${move} the king gets away.`,
    showEscape: 'Show escape',
    notCheck: 'That move does not give check.', nifu: 'You already have a pawn on that file (nifu).',
    deadEnd: 'A piece dropped there could never move.', uchifuzume: 'Mate by pawn drop is not allowed (uchifuzume).',
    hintPiece: 'Use this piece.', hintSquare: 'Play it here.', demo: 'Showing the solution…', demoDone: 'And that is mate.',
    hint: 'Hint', undo: 'Undo', reset: 'Reset', solution: 'Show solution', next: 'Next puzzle', retry: 'Try again',
    promote: 'Promote this piece?', yes: 'Promote', no: 'Keep', cancel: 'Cancel', done: 'solved',
    defender: 'Defender’s hand', attacker: 'Your hand', none: 'empty', board: 'Shogi board', list: 'Puzzles',
    switchTo: '日本語', mine: 'your', theirs: 'defending', empty: 'empty',
    rules: 'How to play',
    rulesText: ['Every move you make must give check. “Mate in 3” counts your moves and the replies.',
      'The defender always picks the reply that lasts longest.',
      'The defender may drop any piece that is not on the board or in your hand.',
      'Two pawns on one file and mate by pawn drop are not allowed.'],
  },
};

export const pieceName = (kind: number, lang: Lang) => NAME[lang][kind];
export const squareName = (sq: number, lang: Lang) =>
  lang === 'ja' ? `${'０１２３４５６７８９'[fileOf(sq)]}${RANKS[rankOf(sq)]}` : `${fileOf(sq)}${rankOf(sq)}`;

/** Move notation: ☗２二銀打 in Japanese, S*22 (Western style, numeric squares) in English. */
export function notation(line: Move[], i: number, lang: Lang): string {
  const m = line[i];
  const couldPromote = m.from >= 0 && !m.promote && canPromote(m.kind) &&
    [m.from, m.to].some((s) => (i % 2 === 0 ? rankOf(s) <= 3 : rankOf(s) >= 7));
  const mark = i % 2 === 0 ? '☗' : '☖';
  if (lang === 'ja') {
    const to = i > 0 && line[i - 1].to === m.to ? '同' : squareName(m.to, lang);
    return mark + to + NAME.ja[m.kind] + (m.from < 0 ? '打' : m.promote ? '成' : couldPromote ? '不成' : '');
  }
  const letter = (m.kind > PROMOTED ? '+' : '') + ' PLNSGBRK'[baseKind(m.kind)];
  return `${mark}${letter}${m.from < 0 ? '*' : `${squareName(m.from, lang)}-`}${squareName(m.to, lang)}` +
    (m.promote ? '+' : couldPromote ? '=' : '');
}
