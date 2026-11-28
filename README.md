<div align="center">

# ♞ Chess

**A complete, dependency-free chess game for the browser — with a built-in computer opponent.**

![Tests](https://github.com/Gm786h/chess/actions/workflows/test.yml/badge.svg)
![License](https://img.shields.io/badge/license-MIT-blue.svg)
![Dependencies](https://img.shields.io/badge/dependencies-0-brightgreen.svg)

<img src="docs/screenshot.png" alt="Chess game screenshot" width="720">

</div>

## Features

- **Full rules of chess** — castling (both sides), en passant, pawn promotion (with piece picker), check, checkmate and stalemate.
- **Draw detection** — threefold repetition, 50-move rule and insufficient material.
- **Play vs. Computer** at three difficulty levels, or **two players** on one screen.
- **Choose your colour**, flip the board, and **undo** moves.
- **Move highlighting** — legal-move hints, last move, and king-in-check indicator.
- **Move list** in standard algebraic notation (SAN) and captured-piece tracker.
- **Responsive** layout that works on desktop and mobile.
- **Zero dependencies** — plain HTML, CSS and JavaScript.
- **Verified engine** — move generation is checked against published [perft](https://www.chessprogramming.org/Perft_Results) node counts.

## Quick start

No build step is needed. Either open `index.html` directly in a browser, or serve it locally:

```bash
git clone https://github.com/Gm786h/chess.git
cd chess
npm start        # serves on http://localhost:8080
```

Any static server works (`python3 -m http.server`, etc.). To host it online, enable **GitHub Pages** for the repository root.

## How to play

1. Click one of your pieces to select it — legal destinations are highlighted.
2. Click a highlighted square to move. Pawns reaching the last rank open a promotion picker.
3. Use **Level** to set the computer's strength, **Undo** to take back a move, and **Flip board** to change perspective.

## Project structure

```
├── index.html          # App shell
├── src/
│   ├── engine.js       # Rules: move generation, check/mate/draw, FEN, SAN
│   ├── ai.js           # Computer opponent (negamax + alpha-beta)
│   ├── app.js          # Browser UI and input handling
│   └── style.css
├── test/engine.test.js # Perft and rules tests (Node, no framework)
└── .github/workflows   # CI
```

## How it works

**Engine (`src/engine.js`).** The board is a 64-element array (index 0 = a8). Pseudo-legal moves are generated per piece, then filtered by rejecting any move that leaves the mover's own king attacked. Positions are immutable: `apply(move)` returns a new `Position`, which keeps undo and search simple. The engine reads and writes [FEN](https://www.chessprogramming.org/Forsyth-Edwards_Notation) and produces SAN with disambiguation and `+`/`#` suffixes.

**AI (`src/ai.js`).** Negamax search with alpha-beta pruning and capture-first move ordering. Positions are scored by material plus piece-square tables. Level 1 / 2 / 3 search 1 / 2 / 3 plies deep; ties are broken randomly so games vary.

## Testing

```bash
npm test
```

The suite runs perft on the start position (depth 4), *Kiwipete* (castling, en passant, pins), and positions stressing promotions and discovered checks, plus checkmate, stalemate, insufficient material, FEN round-trip, SAN and AI tests. Requires Node 14+.

## Roadmap

- Quiescence search and iterative deepening for a stronger AI
- Run the AI in a Web Worker to keep the UI responsive at higher depths
- PGN export / import and FEN setup
- Clocks and online play

## Contributing

Issues and pull requests are welcome. Please run `npm test` before submitting and add tests for any rule changes.

## License

Released under the [MIT License](LICENSE).
