// Pure-JavaScript ChessBot supporting Effort Levels 1 (200 Elo), 2 (500 Elo), and 3 (1000 Elo)
const PIECE_VALUES = {
  pawn: 100,
  knight: 320,
  bishop: 330,
  rook: 500,
  queen: 900,
  king: 20000,
};

const CENTER_BONUS = [
  [0, 0, 0, 0, 0, 0, 0, 0],
  [0, 5, 5, 5, 5, 5, 5, 0],
  [0, 5, 15, 20, 20, 15, 5, 0],
  [0, 5, 20, 30, 30, 20, 5, 0],
  [0, 5, 20, 30, 30, 20, 5, 0],
  [0, 5, 15, 20, 20, 15, 5, 0],
  [0, 5, 5, 5, 5, 5, 5, 0],
  [0, 0, 0, 0, 0, 0, 0, 0],
];

class ChessBot {
  static cloneGame(game) {
    const copy = Object.create(Object.getPrototypeOf(game));
    copy.board = game.board.map((row) =>
      row.map((p) => {
        if (!p) return null;
        const np = new Piece(p.type, p.color);
        np.hasMoved = p.hasMoved;
        np.hasShield = p.hasShield;
        return np;
      })
    );
    copy.boardPowerUps = game.boardPowerUps.map((row) => row.slice());
    copy.whitePowerUps = game.whitePowerUps.slice();
    copy.blackPowerUps = game.blackPowerUps.slice();
    copy.currentTurn = game.currentTurn;
    copy.gameOver = game.gameOver;
    copy.winner = game.winner;
    copy.enPassantTargetRow = game.enPassantTargetRow;
    copy.enPassantTargetColumn = game.enPassantTargetColumn;
    copy.waitingForPromotion = game.waitingForPromotion;
    copy.promotionRow = game.promotionRow;
    copy.promotionColumn = game.promotionColumn;
    copy.extraMoveActive = game.extraMoveActive;
    copy.moveTwiceActive = game.moveTwiceActive;
    copy.moveTwicePieceRow = game.moveTwicePieceRow;
    copy.moveTwicePieceColumn = game.moveTwicePieceColumn;
    copy.breakShieldActive = game.breakShieldActive;
    copy.turnsUntilNextPowerUp = game.turnsUntilNextPowerUp;
    return copy;
  }

  static getAllLegalMoves(game, color) {
    const moves = [];
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const piece = game.board[r][c];
        if (!piece || piece.color !== color) continue;
        const targets = game.getLegalMoves(r, c);
        for (const [tr, tc] of targets) {
          moves.push({ fromRow: r, fromCol: c, toRow: tr, toCol: tc });
        }
      }
    }
    return moves;
  }

  // Positive score = good for Black (bot), negative = good for White (player)
  static evaluateBoard(game) {
    if (game.gameOver) {
      if (game.winner === "black") return 99999;
      if (game.winner === "white") return -99999;
      return 0;
    }

    let score = 0;
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = game.board[r][c];
        if (!p) continue;
        let val = PIECE_VALUES[p.type] || 0;
        if (p.type !== "king") {
          val += CENTER_BONUS[r][c];
        }
        if (p.type === "pawn") {
          // Encourage pawn advancement
          val += p.color === "black" ? r * 12 : (7 - r) * 12;
        }
        if (p.hasShield) {
          val += p.type === "king" ? 180 : 90;
        }
        score += p.color === "black" ? val : -val;
      }
    }

    score += (game.blackPowerUps.length - game.whitePowerUps.length) * 45;
    if (game.isKingInCheck("white")) score += 40;
    if (game.isKingInCheck("black")) score -= 40;
    return score;
  }

  static simulateMove(game, move) {
    const sim = ChessBot.cloneGame(game);
    sim.makeMove(move.fromRow, move.fromCol, move.toRow, move.toCol);
    if (sim.waitingForPromotion) {
      sim.promotePawn("queen");
    }
    return sim;
  }

  static pickPowerUpIndex(game, effortLevel) {
    if (effortLevel < 2 || game.currentTurn !== "black" || game.moveTwicePieceRow !== -1) return -1;
    const list = game.blackPowerUps;
    if (list.length === 0) return -1;

    // Level 2 uses power-ups sometimes, Level 3 uses them smartly
    if (effortLevel === 2 && Math.random() > 0.45) return -1;

    for (let i = 0; i < list.length; i++) {
      const type = list[i];
      if (type === "shield") {
        const king = game.findKing("black");
        if (king && !king.hasShield) return i;
      }
      if (type === "break_shield" && !game.breakShieldActive) {
        const whiteKing = game.findKing("white");
        if (whiteKing && whiteKing.hasShield) return i;
      }
      if (type === "move_twice" && !game.moveTwiceActive && Math.random() < (effortLevel === 3 ? 0.5 : 0.25)) {
        return i;
      }
      if (type === "extra_move" && !game.extraMoveActive && Math.random() < 0.35) {
        return i;
      }
    }
    return -1;
  }

  static chooseMove(game, effortLevel) {
    const moves = ChessBot.getAllLegalMoves(game, "black");
    if (moves.length === 0) return null;

    // Shuffle slightly so ties feel natural and varied
    for (let i = moves.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [moves[i], moves[j]] = [moves[j], moves[i]];
    }

    // LEVEL 1 (~200 ELO): mostly random beginner moves, occasionally spots a capture
    if (effortLevel === 1) {
      if (Math.random() < 0.35) {
        const captures = moves.filter((m) => game.board[m.toRow][m.toCol] !== null || game.boardPowerUps[m.toRow][m.toCol] !== null);
        if (captures.length > 0) {
          return captures[Math.floor(Math.random() * captures.length)];
        }
      }
      return moves[0];
    }

    // LEVEL 2 (~500 ELO): 1-ply greedy tactical evaluation with slight human noise
    if (effortLevel === 2) {
      const scored = moves.map((move) => {
        const sim = ChessBot.simulateMove(game, move);
        let score = ChessBot.evaluateBoard(sim);
        if (game.boardPowerUps[move.toRow][move.toCol] !== null) score += 65;
        score += (Math.random() - 0.5) * 45;
        return { move, score };
      });
      scored.sort((a, b) => b.score - a.score);
      const topChoices = scored.slice(0, Math.min(2, scored.length));
      return topChoices[Math.floor(Math.random() * topChoices.length)].move;
    }

    // LEVEL 3 (~1000 ELO): 2-ply Minimax with Alpha-Beta pruning
    let bestMove = moves[0];
    let bestScore = -Infinity;

    // Order captures first for faster alpha-beta cutoffs
    moves.sort((a, b) => {
      const capA = game.board[a.toRow][a.toCol] ? PIECE_VALUES[game.board[a.toRow][a.toCol].type] : 0;
      const capB = game.board[b.toRow][b.toCol] ? PIECE_VALUES[game.board[b.toRow][b.toCol].type] : 0;
      return capB - capA;
    });

    let alpha = -Infinity;
    const beta = Infinity;

    for (const move of moves) {
      const afterBlack = ChessBot.simulateMove(game, move);
      let moveScore;

      if (afterBlack.gameOver || afterBlack.currentTurn === "black") {
        // Immediate checkmate or move-twice continuation
        moveScore = ChessBot.evaluateBoard(afterBlack);
      } else {
        // White's best reply (minimizing Black's score)
        const whiteMoves = ChessBot.getAllLegalMoves(afterBlack, "white");
        if (whiteMoves.length === 0) {
          moveScore = ChessBot.evaluateBoard(afterBlack);
        } else {
          let worstForBlack = Infinity;
          for (const wm of whiteMoves) {
            const afterWhite = ChessBot.simulateMove(afterBlack, wm);
            const val = ChessBot.evaluateBoard(afterWhite);
            if (val < worstForBlack) {
              worstForBlack = val;
            }
            if (worstForBlack <= alpha) {
              break; // Alpha-beta cutoff
            }
          }
          moveScore = worstForBlack;
        }
      }

      if (game.boardPowerUps[move.toRow][move.toCol] !== null) {
        moveScore += 55;
      }

      if (moveScore > bestScore) {
        bestScore = moveScore;
        bestMove = move;
      }
      if (bestScore > alpha) {
        alpha = bestScore;
      }
    }

    return bestMove;
  }
}

window.ChessBot = ChessBot;
