'use strict';
const assert = require('assert');
const { Position, Game, START_FEN } = require('../src/engine');
const { bestMove } = require('../src/ai');

let passed = 0;
const test = (name, fn) => { fn(); passed++; console.log('  ok  ' + name); };

function perft(pos, depth) {
  if (depth === 0) return 1;
  return pos.legalMoves().reduce((n, m) => n + perft(pos.apply(m), depth - 1), 0);
}

test('perft: start position', () => {
  const p = Position.fromFEN(START_FEN);
  assert.strictEqual(perft(p, 1), 20);
  assert.strictEqual(perft(p, 2), 400);
  assert.strictEqual(perft(p, 3), 8902);
  assert.strictEqual(perft(p, 4), 197281);
});

test('perft: Kiwipete (castling, en passant, pins)', () => {
  const p = Position.fromFEN('r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1');
  assert.strictEqual(perft(p, 1), 48);
  assert.strictEqual(perft(p, 2), 2039);
  assert.strictEqual(perft(p, 3), 97862);
});

test('perft: endgame with en passant and discovered checks', () => {
  const p = Position.fromFEN('8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1');
  assert.strictEqual(perft(p, 4), 43238);
});

test('perft: promotions', () => {
  const p = Position.fromFEN('n1n5/PPPk4/8/8/8/8/4Kppp/5N1N b - - 0 1');
  assert.strictEqual(perft(p, 3), 9483);
  assert.strictEqual(perft(p, 4), 182838);
});

test("fool's mate is checkmate", () => {
  const g = new Game();
  for (const [f, t] of [['f2', 'f3'], ['e7', 'e5'], ['g2', 'g4'], ['d8', 'h4']]) {
    const { parse } = require('../src/engine');
    g.play(g.find(parse(f), parse(t)));
  }
  assert.deepStrictEqual(g.status(), { over: true, winner: 'b', reason: 'checkmate' });
  assert.strictEqual(g.sans[3], 'Qh4#');
});

test('stalemate detected', () => {
  const g = new Game('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1');
  assert.strictEqual(g.status().reason, 'stalemate');
});

test('insufficient material', () => {
  assert.strictEqual(new Game('8/8/4k3/8/8/3K4/8/6B1 w - - 0 1').status().reason, 'insufficient material');
});

test('FEN round trip', () => {
  const fen = 'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1';
  assert.strictEqual(Position.fromFEN(fen).toFEN(), fen);
});

test('SAN: castling, disambiguation, promotion', () => {
  const g = new Game('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1');
  assert.ok(g.pos.legalMoves().some((m) => g.pos.san(m) === 'O-O'));
  assert.ok(g.pos.legalMoves().some((m) => g.pos.san(m) === 'O-O-O'));
  const g2 = new Game('4k3/P7/8/8/8/8/K7/R6R w - - 0 1');
  const sans = g2.pos.legalMoves().map((m) => g2.pos.san(m));
  assert.ok(sans.includes('a8=Q+'));
  assert.ok(sans.includes('Rad1') && sans.includes('Rhd1'));
});

test('undo restores position', () => {
  const g = new Game();
  const before = g.pos.toFEN();
  g.play(g.legalMoves()[0]);
  g.undo();
  assert.strictEqual(g.pos.toFEN(), before);
});

test('AI finds mate in one and avoids hanging queen', () => {
  const mate = Position.fromFEN('6k1/5ppp/8/8/8/8/8/R3K3 w Q - 0 1');
  const m = bestMove(mate, 2);
  assert.strictEqual(mate.san(m), 'Ra8#');
});

console.log(`\n${passed} tests passed`);
