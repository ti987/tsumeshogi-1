import './style.css';
import { Game, type Source } from './game';
import { KANJI, notation, pieceName, squareName, TEXT } from './i18n';
import { PUZZLES } from './puzzles';
import { handOf, HAND_KINDS, PROMOTED, type Move, type Side } from './shogi';
import { loadLang, loadSolved, saveLang, saveSolved } from './storage';

const REPLY_DELAY = 500;
const DEMO_DELAY = 1100;
const FILES = '９８７６５４３２１';
const RANKS = '一二三四五六七八九';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
function el(tag: string, className = '', text = ''): HTMLElement {
  const e = document.createElement(tag);
  e.className = className;
  e.textContent = text;
  return e;
}

let lang = loadLang();
const solved = loadSolved();
let game = new Game(PUZZLES.find((p) => !solved.has(p.id)) ?? PUZZLES[0]);
let source: Source | null = null;
let hint: { move: Move; level: 1 | 2 } | null = null;
let notice: 'notCheck' | 'nifu' | 'deadEnd' | 'uchifuzume' | null = null;
let timer = 0;

const t = () => TEXT[lang];
const indexIn = (id: string) => Number(id.split('-')[1]);

/** Every action goes through here, so a pending reply never outlives the state it belonged to. */
function act(change: () => void) {
  clearTimeout(timer);
  source = null;
  hint = null;
  notice = null;
  change();
  render();
}

/** On a phone the list and buttons sit below the board, so bring the board back into view. */
const showBoard = () => $('table').scrollIntoView({ block: 'nearest' });

function open(g: Game) {
  act(() => { game = g; });
  showBoard();
}

function play(move: Move) {
  act(() => {
    if (!game.play(move)) {
      notice = 'notCheck';
    } else if (game.status === 'solved') {
      solved.add(game.puzzle.id);
      saveSolved(solved);
    } else {
      timer = window.setTimeout(() => act(() => game.reply()), REPLY_DELAY);
    }
  });
}

function choose(moves: Move[]) {
  if (moves.length === 1) return play(moves[0]);
  const dialog = $<HTMLDialogElement>('promote');
  $('choices').replaceChildren(...moves.map((m) => {
    const b = el('button', 'choice') as HTMLButtonElement;
    b.type = 'button';
    b.append(piece(m.kind + (m.promote ? PROMOTED : 0), 1), el('span', '', m.promote ? t().yes : t().no));
    b.onclick = () => { dialog.close(); play(m); };
    return b;
  }));
  dialog.showModal();
}

function clickSquare(s: number) {
  if (game.status !== 'playing') return;
  const targets = source ? game.moves(source).filter((m) => m.to === s) : [];
  if (targets.length) return choose(targets);
  const reselect = game.pos.board[s] > 0 && !(source && 'from' in source && source.from === s);
  const why = source && 'drop' in source ? game.whyNoDrop(source.drop, s) : null;
  source = reselect ? { from: s } : why ? source : null;
  notice = why;
  render();
}

function clickHand(kind: number) {
  if (game.status !== 'playing') return;
  source = source && 'drop' in source && source.drop === kind ? null : { drop: kind };
  notice = null;
  render();
}

function showHint() {
  const move = hint?.move ?? game.hint();
  if (!move) return;
  const level = hint ? 2 : 1;
  act(() => { hint = { move, level }; });
}

function showSolution() {
  const demo = new Game(game.puzzle);
  const moves = demo.solution();
  const step = () => act(() => {
    demo.show(moves[demo.line.length]);
    if (demo.line.length < moves.length) timer = window.setTimeout(step, DEMO_DELAY);
  });
  act(() => {
    game = demo;
    demo.status = 'demo';
    timer = window.setTimeout(step, DEMO_DELAY / 2);
  });
  showBoard();
}

// ---- Drawing ----

function piece(kind: number, side: Side): HTMLElement {
  const e = el('span', `piece k${kind}${kind > PROMOTED ? ' promoted' : ''}${side < 0 ? ' theirs' : ''}`);
  e.append(el('span', '', KANJI[kind]));
  return e;
}

const squares = Array.from({ length: 81 }, (_, s) => {
  const b = el('button', 'sq') as HTMLButtonElement;
  b.type = 'button';
  b.onclick = () => clickSquare(s);
  b.onkeydown = (e) => {
    const step = { ArrowUp: -9, ArrowDown: 9, ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const to = s + step;
    if (to < 0 || to > 80 || (Math.abs(step) === 1 && Math.floor(to / 9) !== Math.floor(s / 9))) return;
    squares[s].tabIndex = -1;
    squares[to].tabIndex = 0;
    squares[to].focus();
  };
  // One tab stop for the whole board; arrow keys move within it.
  b.tabIndex = s === 40 ? 0 : -1;
  return b;
});
$('board').append(...squares);
$('files').append(...[...FILES].map((c) => el('span', '', c)));
$('ranks').append(...[...RANKS].map((c) => el('span', '', c)));

function renderBoard() {
  const targets = new Set(source ? game.moves(source).map((m) => m.to) : []);
  const last = game.line.at(-1);
  squares.forEach((b, s) => {
    const x = game.pos.board[s];
    const cls = ['sq'];
    if (source && 'from' in source && source.from === s) cls.push('selected');
    if (targets.has(s)) cls.push('target');
    if (last?.to === s) cls.push('last');
    if (hint && (hint.move.from === s || (hint.level === 2 && hint.move.to === s))) cls.push('hint');
    b.className = cls.join(' ');
    b.replaceChildren(...(x ? [piece(Math.abs(x), x > 0 ? 1 : -1)] : []));
    b.ariaLabel = `${squareName(s, lang)} ${x ? `${x > 0 ? t().mine : t().theirs} ${pieceName(Math.abs(x), lang)}` : t().empty}`;
  });
}

function renderHand(side: Side) {
  const box = $(side > 0 ? 'hand-mine' : 'hand-theirs');
  const hand = handOf(game.pos, side);
  const focused = (document.activeElement as HTMLElement | null)?.dataset?.kind;
  const items = HAND_KINDS.filter((k) => hand[k]).map((k) => {
    const item = el(side > 0 ? 'button' : 'span', 'held');
    item.append(piece(k, side));
    if (hand[k] > 1) item.append(el('b', '', String(hand[k])));
    if (side > 0) {
      item.dataset.kind = String(k);
      item.ariaLabel = `${pieceName(k, lang)} × ${hand[k]}`;
      item.ariaPressed = String(!!source && 'drop' in source && source.drop === k);
      if (hint && hint.move.from < 0 && hint.move.kind === k) item.classList.add('hint');
      item.onclick = () => clickHand(k);
    } else {
      item.role = 'img';
      item.ariaLabel = `${pieceName(k, lang)} × ${hand[k]}`;
    }
    return item;
  });
  box.replaceChildren(el('span', 'label', side > 0 ? t().attacker : t().defender),
    ...(items.length ? items : [el('span', 'none', t().none)]));
  if (side > 0 && focused) box.querySelector<HTMLElement>(`[data-kind="${focused}"]`)?.focus();
}

function message(): string {
  if (notice) return t()[notice];
  if (hint) return hint.level === 1 ? t().hintPiece : t().hintSquare;
  switch (game.status) {
    case 'playing': return game.line.length ? t().left(game.remaining) : t().ready;
    case 'waiting': return t().waiting;
    case 'solved': return t().solved;
    case 'failed': return t().failed;
    case 'demo': return game.line.length < game.puzzle.plies ? t().demo : t().demoDone;
  }
}

function button(id: string, label: string, onclick: () => void, enabled = true, primary = false) {
  const b = el('button', primary ? 'primary' : '', label) as HTMLButtonElement;
  b.type = 'button';
  b.id = id;
  b.disabled = !enabled;
  b.onclick = onclick;
  return b;
}

function renderControls() {
  const { status } = game;
  const focused = document.activeElement?.id;
  const next = PUZZLES[(PUZZLES.indexOf(game.puzzle) + 1) % PUZZLES.length];
  $('controls').replaceChildren(
    status === 'failed' ? button('undo', t().retry, () => act(() => game.undo()), true, true)
      : button('undo', t().undo, () => act(() => game.undo()), game.canUndo),
    button('hint', t().hint, showHint, status === 'playing' && hint?.level !== 2),
    button('reset', t().reset, () => open(new Game(game.puzzle)), game.line.length > 0 || status === 'demo'),
    button('solution', t().solution, showSolution, status !== 'demo' || game.line.length === game.puzzle.plies),
    button('next', t().next, () => open(new Game(next)), true, status === 'solved'),
  );
  if (focused) $('controls').querySelector<HTMLElement>(`#${CSS.escape(focused)}`)?.focus();
}

function renderList() {
  const focused = (document.activeElement as HTMLElement | null)?.dataset?.puzzle;
  $('list').ariaLabel = t().list;
  $('list').replaceChildren(...[1, 3, 5].map((n) => {
    const row = el('div', 'group');
    const items = PUZZLES.filter((p) => p.plies === n).map((p) => {
      const i = indexIn(p.id);
      const done = solved.has(p.id);
      const b = button(`p-${p.id}`, String(i), () => open(new Game(p)));
      b.className = done ? 'done' : '';
      b.dataset.puzzle = p.id;
      b.ariaLabel = t().puzzle(n, i) + (done ? ` (${t().done})` : '');
      if (p === game.puzzle) b.setAttribute('aria-current', 'true');
      return b;
    });
    row.append(el('h3', '', t().moves(n)), ...items);
    return row;
  }));
  if (focused) $(`p-${focused}`)?.focus();
}

function render() {
  document.documentElement.lang = lang;
  $('title').textContent = t().title;
  $('count').textContent = t().solvedCount(PUZZLES.filter((p) => solved.has(p.id)).length, PUZZLES.length);
  $('lang').textContent = t().switchTo;
  $('lang').lang = lang === 'ja' ? 'en' : 'ja';
  $('name').textContent = t().puzzle(game.puzzle.plies, indexIn(game.puzzle.id));
  $('board').ariaLabel = t().board;
  $('message').textContent = message();
  $('message').className = notice ? 'warn' : game.status;
  $('line').replaceChildren(...game.line.map((_, i) => el('li', '', notation(game.line, i, lang))));
  $('promote-title').textContent = t().promote;
  $('promote-cancel').textContent = t().cancel;
  $('rules').querySelector('summary')!.textContent = t().rules;
  $('rules').querySelector('ul')!.replaceChildren(...t().rulesText.map((r) => el('li', '', r)));
  renderBoard();
  renderHand(-1);
  renderHand(1);
  renderControls();
  renderList();
}

$('lang').onclick = () => {
  lang = lang === 'ja' ? 'en' : 'ja';
  saveLang(lang);
  render();
};
$('promote-cancel').onclick = () => $<HTMLDialogElement>('promote').close();
render();
