/*
 * Computer opponent: negamax with alpha-beta pruning, capture-first move
 * ordering, material + piece-square evaluation. `depth` sets the strength.
 */
(function (root) {
  'use strict';

  const VALUE = { P: 100, N: 320, B: 330, R: 500, Q: 900, K: 0 };

  // Piece-square bonuses from White's point of view (index 0 = a8).
  const PST = {
    P: [0, 0, 0, 0, 0, 0, 0, 0, 50, 50, 50, 50, 50, 50, 50, 50, 10, 10, 20, 30, 30, 20, 10, 10,
      5, 5, 10, 25, 25, 10, 5, 5, 0, 0, 0, 20, 20, 0, 0, 0, 5, -5, -10, 0, 0, -10, -5, 5,
      5, 10, 10, -20, -20, 10, 10, 5, 0, 0, 0, 0, 0, 0, 0, 0],
    N: [-50, -40, -30, -30, -30, -30, -40, -50, -40, -20, 0, 0, 0, 0, -20, -40, -30, 0, 10, 15, 15, 10, 0, -30,
      -30, 5, 15, 20, 20, 15, 5, -30, -30, 0, 15, 20, 20, 15, 0, -30, -30, 5, 10, 15, 15, 10, 5, -30,
      -40, -20, 0, 5, 5, 0, -20, -40, -50, -40, -30, -30, -30, -30, -40, -50],
    B: [-20, -10, -10, -10, -10, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 10, 10, 5, 0, -10,
      -10, 5, 5, 10, 10, 5, 5, -10, -10, 0, 10, 10, 10, 10, 0, -10, -10, 10, 10, 10, 10, 10, 10, -10,
      -10, 5, 0, 0, 0, 0, 5, -10, -20, -10, -10, -10, -10, -10, -10, -20],
    R: [0, 0, 0, 0, 0, 0, 0, 0, 5, 10, 10, 10, 10, 10, 10, 5, -5, 0, 0, 0, 0, 0, 0, -5,
      -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5,
      -5, 0, 0, 0, 0, 0, 0, -5, 0, 0, 0, 5, 5, 0, 0, 0],
    Q: [-20, -10, -10, -5, -5, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 5, 5, 5, 0, -10,
      -5, 0, 5, 5, 5, 5, 0, -5, 0, 0, 5, 5, 5, 5, 0, -5, -10, 5, 5, 5, 5, 5, 0, -10,
      -10, 0, 5, 0, 0, 0, 0, -10, -20, -10, -10, -5, -5, -10, -10, -20],
    K: [-30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30,
      -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30,
      -20, -30, -30, -40, -40, -30, -30, -20, -10, -20, -20, -20, -20, -20, -20, -10,
      20, 20, 0, 0, 0, 0, 20, 20, 20, 30, 10, 0, 0, 10, 30, 20],
  };

  /** Static evaluation in centipawns from the side-to-move's perspective. */
  function evaluate(pos) {
    let score = 0;
    for (let i = 0; i < 64; i++) {
      const pc = pos.board[i];
      if (!pc) continue;
      const t = pc[1];
      if (pc[0] === 'w') score += VALUE[t] + PST[t][i];
      else score -= VALUE[t] + PST[t][(7 - (i >> 3)) * 8 + (i & 7)];
    }
    return pos.turn === 'w' ? score : -score;
  }

  function order(moves) {
    return moves.sort((a, b) => score(b) - score(a));
    function score(m) {
      return (m.captured ? 10 * VALUE[m.captured[1]] - VALUE[m.piece[1]] : 0) + (m.promo ? 800 : 0);
    }
  }

  function negamax(pos, depth, alpha, beta, ply) {
    const moves = pos.legalMoves();
    if (!moves.length) return pos.inCheck() ? -100000 + ply : 0;
    if (pos.halfmove >= 100 || pos.insufficientMaterial()) return 0;
    if (depth === 0) return evaluate(pos);
    for (const m of order(moves)) {
      const s = -negamax(pos.apply(m), depth - 1, -beta, -alpha, ply + 1);
      if (s >= beta) return beta;
      if (s > alpha) alpha = s;
    }
    return alpha;
  }

  /** Pick a move for the side to move. Slight randomness among equal moves. */
  function bestMove(pos, depth = 2) {
    const moves = order(pos.legalMoves());
    if (!moves.length) return null;
    let best = [], bestScore = -Infinity;
    for (const m of moves) {
      const s = -negamax(pos.apply(m), depth - 1, -Infinity, Infinity, 1);
      if (s > bestScore) { bestScore = s; best = [m]; } else if (s === bestScore) best.push(m);
    }
    return best[Math.floor(Math.random() * best.length)];
  }

  const api = { bestMove, evaluate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ChessAI = api;
})(typeof self !== 'undefined' ? self : this);
