/* Browser UI: renders the board and wires user input to the engine and AI. */
(function () {
  'use strict';
  const { Game, name } = ChessEngine;

  const GLYPH = { K: '♚', Q: '♛', R: '♜', B: '♝', N: '♞', P: '♟' };
  const ORDER = { Q: 0, R: 1, B: 2, N: 3, P: 4 };
  const $ = (id) => document.getElementById(id);
  const els = { board: $('board'), status: $('status'), moves: $('moves'), promo: $('promo'), mode: $('mode'),
    side: $('side'), level: $('level') };

  let game, selected = null, flipped = false, thinking = false, token = 0;

  const humanColor = () => (els.mode.value === 'ai' ? els.side.value : null);
  const aiTurn = () => els.mode.value === 'ai' && game.pos.turn !== els.side.value;

  function newGame() {
    token++; thinking = false; selected = null; game = new Game();
    flipped = els.mode.value === 'ai' && els.side.value === 'b';
    render();
    maybeAI();
  }

  function render() {
    const pos = game.pos, st = game.status(), legal = game.legalMoves();
    const last = game.moves[game.moves.length - 1];
    const targets = selected === null ? [] : legal.filter((m) => m.from === selected);
    const kingSq = pos.inCheck() ? pos.kingSquare(pos.turn) : -1;

    els.board.innerHTML = '';
    for (let n = 0; n < 64; n++) {
      const i = flipped ? 63 - n : n, r = i >> 3, c = i & 7, pc = pos.board[i];
      const sq = document.createElement('div');
      sq.className = 'sq ' + ((r + c) % 2 ? 'd' : 'l');
      sq.dataset.i = i; sq.setAttribute('role', 'gridcell');
      sq.setAttribute('aria-label', name(i) + (pc ? ' ' + pc : ''));
      if (last && (last.from === i || last.to === i)) sq.classList.add('last');
      if (selected === i) sq.classList.add('sel');
      if (i === kingSq) sq.classList.add('chk');
      if (targets.some((m) => m.to === i)) sq.classList.add('hint', ...(pc || targets.find((m) => m.to === i).flag === 'ep' ? ['cap'] : []));
      if (pc) { const s = document.createElement('span'); s.className = 'piece ' + pc[0]; s.textContent = GLYPH[pc[1]]; sq.appendChild(s); }
      if (n % 8 === 0) sq.insertAdjacentHTML('beforeend', `<span class="coord r">${8 - (i >> 3)}</span>`);
      if (n >= 56) sq.insertAdjacentHTML('beforeend', `<span class="coord f">${'abcdefgh'[i & 7]}</span>`);
      sq.addEventListener('click', () => onSquare(i));
      els.board.appendChild(sq);
    }

    // Status line
    const who = pos.turn === 'w' ? 'White' : 'Black';
    els.status.textContent = st.over
      ? (st.winner ? `Checkmate — ${st.winner === 'w' ? 'White' : 'Black'} wins` : `Draw by ${st.reason}`)
      : thinking ? 'Computer is thinking…' : `${who} to move${st.check ? ' — check!' : ''}`;

    // Move list
    els.moves.innerHTML = '';
    for (let k = 0; k < game.sans.length; k += 2) {
      const li = document.createElement('li');
      li.innerHTML = `<span>${game.sans[k]}</span><span>${game.sans[k + 1] || ''}</span>`;
      els.moves.appendChild(li);
    }
    els.moves.scrollTop = els.moves.scrollHeight;

    // Captured pieces and player names
    const lost = { w: [], b: [] };
    game.moves.forEach((m) => { if (m.captured) lost[m.captured[0]].push(m.captured[1]); });
    const caps = (color) => lost[color].sort((a, b) => ORDER[a] - ORDER[b]).map((t) => GLYPH[t]).join('');
    const bottom = flipped ? 'b' : 'w', top = flipped ? 'w' : 'b';
    const label = (c) => (c === 'w' ? 'White' : 'Black') + (humanColor() && humanColor() !== c ? ' (Computer)' : '');
    $('name-bottom').textContent = label(bottom); $('name-top').textContent = label(top);
    $('cap-bottom').textContent = caps(top); $('cap-top').textContent = caps(bottom);

    $('side-label').style.display = $('level-label').style.display = els.mode.value === 'ai' ? '' : 'none';
  }

  function onSquare(i) {
    if (thinking || game.status().over || aiTurn()) return;
    const pos = game.pos, pc = pos.board[i];
    if (selected !== null) {
      const cands = game.legalMoves().filter((m) => m.from === selected && m.to === i);
      if (cands.length) {
        if (cands[0].promo) return askPromotion(pos.turn, (p) => commit(game.find(selected, i, p)));
        return commit(cands[0]);
      }
    }
    selected = pc && pc[0] === pos.turn ? (selected === i ? null : i) : null;
    render();
  }

  function askPromotion(color, cb) {
    const box = els.promo.firstElementChild;
    box.innerHTML = '';
    for (const t of 'QRBN') {
      const b = document.createElement('button');
      b.textContent = GLYPH[t]; b.title = t; b.className = 'piece ' + color;
      b.onclick = () => { els.promo.hidden = true; cb(t); };
      box.appendChild(b);
    }
    els.promo.hidden = false;
  }

  function commit(m) {
    selected = null;
    game.play(m);
    render();
    maybeAI();
  }

  function maybeAI() {
    if (!aiTurn() || game.status().over) return;
    thinking = true; render();
    const my = token, depth = Number(els.level.value);
    setTimeout(() => {
      if (my !== token) return;
      const m = ChessAI.bestMove(game.pos, depth);
      thinking = false;
      if (m) commit(m); else render();
    }, 50);
  }

  $('new').onclick = newGame;
  $('flip').onclick = () => { flipped = !flipped; render(); };
  $('undo').onclick = () => {
    token++; thinking = false; selected = null;
    game.undo();
    // Against the computer, keep undoing until it is the human's turn again.
    while (els.mode.value === 'ai' && game.moves.length && game.pos.turn !== els.side.value) game.undo();
    render(); maybeAI();
  };
  els.mode.onchange = els.side.onchange = newGame;

  newGame();
})();
