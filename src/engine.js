/*
 * Chess rules engine: legal move generation, check/mate/draw detection,
 * FEN import/export and SAN notation. Square index 0 = a8, 63 = h1.
 */
(function (root) {
  'use strict';

  const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const KNIGHT = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
  const KING = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
  const BISHOP = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
  const ROOK = [[-1, 0], [1, 0], [0, -1], [0, 1]];

  const name = (i) => 'abcdefgh'[i & 7] + (8 - (i >> 3));
  const parse = (s) => (8 - Number(s[1])) * 8 + 'abcdefgh'.indexOf(s[0]);
  const inside = (r, c) => r >= 0 && r < 8 && c >= 0 && c < 8;
  const other = (c) => (c === 'w' ? 'b' : 'w');

  class Position {
    constructor() {
      this.board = new Array(64).fill(null); // 'wP', 'bK', ...
      this.turn = 'w';
      this.castling = { wK: true, wQ: true, bK: true, bQ: true };
      this.ep = -1;
      this.halfmove = 0;
      this.fullmove = 1;
    }

    static fromFEN(fen) {
      const p = new Position();
      const [rows, turn, cast, ep, half, full] = fen.trim().split(/\s+/);
      rows.split('/').forEach((row, r) => {
        let c = 0;
        for (const ch of row) {
          if (/\d/.test(ch)) c += Number(ch);
          else {
            p.board[r * 8 + c++] = (ch === ch.toUpperCase() ? 'w' : 'b') + ch.toUpperCase();
          }
        }
      });
      p.turn = turn || 'w';
      p.castling = {
        wK: (cast || '').includes('K'), wQ: (cast || '').includes('Q'),
        bK: (cast || '').includes('k'), bQ: (cast || '').includes('q'),
      };
      p.ep = ep && ep !== '-' ? parse(ep) : -1;
      p.halfmove = Number(half) || 0;
      p.fullmove = Number(full) || 1;
      return p;
    }

    toFEN() {
      const rows = [];
      for (let r = 0; r < 8; r++) {
        let s = '', empty = 0;
        for (let c = 0; c < 8; c++) {
          const pc = this.board[r * 8 + c];
          if (!pc) { empty++; continue; }
          if (empty) { s += empty; empty = 0; }
          s += pc[0] === 'w' ? pc[1] : pc[1].toLowerCase();
        }
        rows.push(s + (empty || ''));
      }
      const c = this.castling;
      const cast = (c.wK ? 'K' : '') + (c.wQ ? 'Q' : '') + (c.bK ? 'k' : '') + (c.bQ ? 'q' : '') || '-';
      return `${rows.join('/')} ${this.turn} ${cast} ${this.ep >= 0 ? name(this.ep) : '-'} ${this.halfmove} ${this.fullmove}`;
    }

    /** Position identity for repetition detection (excludes move counters). */
    key() { return this.toFEN().split(' ').slice(0, 4).join(' '); }

    clone() {
      const p = new Position();
      p.board = this.board.slice();
      p.turn = this.turn;
      p.castling = { ...this.castling };
      p.ep = this.ep;
      p.halfmove = this.halfmove;
      p.fullmove = this.fullmove;
      return p;
    }

    kingSquare(color) { return this.board.indexOf(color + 'K'); }

    /** Is square `i` attacked by any piece of `by`? */
    attacked(i, by) {
      const b = this.board, r = i >> 3, c = i & 7;
      const pr = by === 'w' ? r + 1 : r - 1;
      for (const dc of [-1, 1]) if (inside(pr, c + dc) && b[pr * 8 + c + dc] === by + 'P') return true;
      for (const [dr, dc] of KNIGHT) if (inside(r + dr, c + dc) && b[(r + dr) * 8 + c + dc] === by + 'N') return true;
      for (const [dr, dc] of KING) if (inside(r + dr, c + dc) && b[(r + dr) * 8 + c + dc] === by + 'K') return true;
      const slide = (dirs, types) => {
        for (const [dr, dc] of dirs) {
          let rr = r + dr, cc = c + dc;
          while (inside(rr, cc)) {
            const pc = b[rr * 8 + cc];
            if (pc) { if (pc[0] === by && types.includes(pc[1])) return true; break; }
            rr += dr; cc += dc;
          }
        }
        return false;
      };
      return slide(BISHOP, 'BQ') || slide(ROOK, 'RQ');
    }

    inCheck(color = this.turn) {
      const k = this.kingSquare(color);
      return k >= 0 && this.attacked(k, other(color));
    }

    pseudoMoves() {
      const moves = [], b = this.board, us = this.turn, them = other(us);
      const add = (from, to, extra) => moves.push({ from, to, piece: b[from], captured: b[to], ...extra });
      for (let from = 0; from < 64; from++) {
        const pc = b[from];
        if (!pc || pc[0] !== us) continue;
        const r = from >> 3, c = from & 7, t = pc[1];
        if (t === 'P') {
          const dir = us === 'w' ? -1 : 1, startRow = us === 'w' ? 6 : 1, lastRow = us === 'w' ? 0 : 7;
          const push = (to, extra) => {
            if (to >> 3 === lastRow) for (const promo of 'QRBN') add(from, to, { ...extra, promo });
            else add(from, to, extra);
          };
          const one = (r + dir) * 8 + c;
          if (inside(r + dir, c) && !b[one]) {
            push(one);
            const two = (r + 2 * dir) * 8 + c;
            if (r === startRow && !b[two]) add(from, two, { flag: 'double' });
          }
          for (const dc of [-1, 1]) {
            if (!inside(r + dir, c + dc)) continue;
            const to = (r + dir) * 8 + c + dc;
            if (b[to] && b[to][0] === them) push(to);
            else if (to === this.ep) add(from, to, { flag: 'ep', captured: them + 'P' });
          }
        } else if (t === 'N' || t === 'K') {
          for (const [dr, dc] of t === 'N' ? KNIGHT : KING) {
            if (!inside(r + dr, c + dc)) continue;
            const to = (r + dr) * 8 + c + dc;
            if (!b[to] || b[to][0] === them) add(from, to);
          }
          if (t === 'K') this._castles(moves, from, us, them);
        } else {
          const dirs = t === 'B' ? BISHOP : t === 'R' ? ROOK : BISHOP.concat(ROOK);
          for (const [dr, dc] of dirs) {
            let rr = r + dr, cc = c + dc;
            while (inside(rr, cc)) {
              const to = rr * 8 + cc;
              if (b[to]) { if (b[to][0] === them) add(from, to); break; }
              add(from, to);
              rr += dr; cc += dc;
            }
          }
        }
      }
      return moves;
    }

    _castles(moves, from, us, them) {
      const row = us === 'w' ? 7 : 0, home = row * 8 + 4, b = this.board;
      if (from !== home || this.attacked(home, them)) return;
      if (this.castling[us + 'K'] && b[home + 3] === us + 'R' && !b[home + 1] && !b[home + 2] &&
          !this.attacked(home + 1, them) && !this.attacked(home + 2, them)) {
        moves.push({ from, to: home + 2, piece: b[from], captured: null, flag: 'castle' });
      }
      if (this.castling[us + 'Q'] && b[home - 4] === us + 'R' && !b[home - 1] && !b[home - 2] && !b[home - 3] &&
          !this.attacked(home - 1, them) && !this.attacked(home - 2, them)) {
        moves.push({ from, to: home - 2, piece: b[from], captured: null, flag: 'castle' });
      }
    }

    legalMoves() {
      const us = this.turn;
      return this.pseudoMoves().filter((m) => !this.apply(m).inCheck(us));
    }

    /** Returns a new Position with move `m` played. */
    apply(m) {
      const p = this.clone(), b = p.board, us = this.turn;
      b[m.to] = m.promo ? us + m.promo : m.piece;
      b[m.from] = null;
      if (m.flag === 'ep') b[m.to + (us === 'w' ? 8 : -8)] = null;
      if (m.flag === 'castle') {
        const rookFrom = m.to > m.from ? m.to + 1 : m.to - 2;
        const rookTo = m.to > m.from ? m.to - 1 : m.to + 1;
        b[rookTo] = b[rookFrom]; b[rookFrom] = null;
      }
      p.ep = m.flag === 'double' ? (m.from + m.to) / 2 : -1;
      const c = p.castling;
      if (m.piece[1] === 'K') { c[us + 'K'] = false; c[us + 'Q'] = false; }
      for (const s of [m.from, m.to]) {
        if (s === 63) c.wK = false; if (s === 56) c.wQ = false;
        if (s === 7) c.bK = false; if (s === 0) c.bQ = false;
      }
      p.halfmove = m.piece[1] === 'P' || m.captured ? 0 : this.halfmove + 1;
      if (us === 'b') p.fullmove++;
      p.turn = other(us);
      return p;
    }

    /** Standard algebraic notation for legal move `m` in this position. */
    san(m) {
      if (m.flag === 'castle') return this._suffix(m, m.to > m.from ? 'O-O' : 'O-O-O');
      const t = m.piece[1];
      let s = '';
      if (t === 'P') {
        if (m.captured) s += 'abcdefgh'[m.from & 7] + 'x';
        s += name(m.to);
        if (m.promo) s += '=' + m.promo;
      } else {
        s += t;
        const rivals = this.legalMoves().filter((o) => o.piece === m.piece && o.to === m.to && o.from !== m.from);
        if (rivals.length) {
          const sameFile = rivals.some((o) => (o.from & 7) === (m.from & 7));
          const sameRank = rivals.some((o) => (o.from >> 3) === (m.from >> 3));
          if (!sameFile) s += 'abcdefgh'[m.from & 7];
          else if (!sameRank) s += 8 - (m.from >> 3);
          else s += name(m.from);
        }
        if (m.captured) s += 'x';
        s += name(m.to);
      }
      return this._suffix(m, s);
    }

    _suffix(m, s) {
      const next = this.apply(m);
      if (!next.inCheck()) return s;
      return s + (next.legalMoves().length ? '+' : '#');
    }

    insufficientMaterial() {
      const pcs = this.board.map((p, i) => (p ? [p, i] : null)).filter(Boolean);
      const minors = pcs.filter(([p]) => p[1] !== 'K');
      if (minors.length === 0) return true;
      if (minors.length === 1 && 'BN'.includes(minors[0][0][1])) return true;
      if (minors.every(([p]) => p[1] === 'B')) {
        const shade = (i) => ((i >> 3) + (i & 7)) % 2;
        return minors.every(([, i]) => shade(i) === shade(minors[0][1]));
      }
      return false;
    }
  }

  /** A game: current position plus history, undo and result detection. */
  class Game {
    constructor(fen = START_FEN) {
      this.positions = [Position.fromFEN(fen)];
      this.moves = [];
      this.sans = [];
    }
    get pos() { return this.positions[this.positions.length - 1]; }
    legalMoves() { return this.pos.legalMoves(); }

    find(from, to, promo) {
      return this.legalMoves().find((m) => m.from === from && m.to === to && (!m.promo || m.promo === (promo || 'Q')));
    }

    play(m) {
      this.sans.push(this.pos.san(m));
      this.positions.push(this.pos.apply(m));
      this.moves.push(m);
      return m;
    }

    undo() {
      if (!this.moves.length) return null;
      this.positions.pop(); this.sans.pop();
      return this.moves.pop();
    }

    /** { over, winner, reason } */
    status() {
      const p = this.pos, hasMove = p.legalMoves().length > 0, check = p.inCheck();
      if (!hasMove) return check ? { over: true, winner: other(p.turn), reason: 'checkmate' }
        : { over: true, winner: null, reason: 'stalemate' };
      if (p.insufficientMaterial()) return { over: true, winner: null, reason: 'insufficient material' };
      if (p.halfmove >= 100) return { over: true, winner: null, reason: '50-move rule' };
      const k = p.key();
      if (this.positions.filter((q) => q.key() === k).length >= 3) return { over: true, winner: null, reason: 'threefold repetition' };
      return { over: false, check };
    }
  }

  const api = { Position, Game, START_FEN, name, parse, other };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ChessEngine = api;
})(typeof self !== 'undefined' ? self : this);
