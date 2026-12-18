// Simple Beginner-Friendly ChessBot: Level 1 = 300 Elo, Level 2 = 700 Elo, Level 3 = 1000 Elo
const PIECE_VALUES = {
  pawn: 100,
  knight: 320,
  bishop: 330,
  rook: 500,
  queen: 900,
  king: 20000,
};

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
        for (const [tr, tc] of game.getLegalMoves(r, c)) {
          moves.push({ fromRow: r, fromCol: c, toRow: tr, toCol: tc });
        }
      }
    }
    return moves;
  }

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
        if (p.type !== "king" && r >= 2 && r <= 5 && c >= 2 && c <= 5) {
          val += 20;
        }
        if (p.type === "pawn") {
          val += p.color === "black" ? r * 10 : (7 - r) * 10;
        }
        if (p.hasShield) {
          val += p.type === "king" ? 180 : 80;
        }
        score += p.color === "black" ? val : -val;
      }
    }

    score += (game.blackPowerUps.length - game.whitePowerUps.length) * 40;
    if (game.isKingInCheck("white")) score += 35;
    if (game.isKingInCheck("black")) score -= 35;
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
    if (effortLevel === 2 && Math.random() > 0.5) return -1;

    for (let i = 0; i < list.length; i++) {
      const type = list[i];
      if (type === "shield") {
        const king = game.findKing("black");
        if (king && !king.hasShield) return i;
      } else if (type === "break_shield" && !game.breakShieldActive) {
        const whiteKing = game.findKing("white");
        if (whiteKing && whiteKing.hasShield) return i;
      } else if (type === "move_twice" && !game.moveTwiceActive) {
        return i;
      } else if (type === "extra_move" && !game.extraMoveActive) {
        return i;
      }
    }
    return -1;
  }

  static chooseMove(game, effortLevel) {
    const moves = ChessBot.getAllLegalMoves(game, "black");
    if (moves.length === 0) return null;

    for (let i = moves.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [moves[i], moves[j]] = [moves[j], moves[i]];
    }

    // Level 1 (300 Elo): mostly random moves, sometimes takes free captures or power-ups
    if (effortLevel === 1) {
      if (Math.random() < 0.45) {
        const good = moves.filter((m) => game.board[m.toRow][m.toCol] !== null || game.boardPowerUps[m.toRow][m.toCol] !== null);
        if (good.length > 0) return good[0];
      }
      return moves[0];
    }

    // Level 2 (700 Elo): 1-ply tactical lookahead + avoids hanging moved piece
    if (effortLevel === 2) {
      let bestMove = moves[0];
      let bestScore = -Infinity;
      for (const move of moves) {
        const sim = ChessBot.simulateMove(game, move);
        let score = ChessBot.evaluateBoard(sim);
        if (game.boardPowerUps[move.toRow][move.toCol] !== null) score += 60;
        if (sim.isSquareAttacked(move.toRow, move.toCol, "white")) {
          const moved = sim.board[move.toRow][move.toCol];
          if (moved) score -= (PIECE_VALUES[moved.type] || 0) / 2;
        }
        score += (Math.random() - 0.5) * 35;
        if (score > bestScore) {
          bestScore = score;
          bestMove = move;
        }
      }
      return bestMove;
    }

    // Level 3 (1000 Elo): 2-ply Minimax with Alpha-Beta pruning
    let bestMove = moves[0];
    let bestScore = -Infinity;
    let alpha = -Infinity;

    moves.sort((a, b) => {
      const capA = game.board[a.toRow][a.toCol] ? PIECE_VALUES[game.board[a.toRow][a.toCol].type] : 0;
      const capB = game.board[b.toRow][b.toCol] ? PIECE_VALUES[game.board[b.toRow][b.toCol].type] : 0;
      return capB - capA;
    });

    for (const move of moves) {
      const afterBlack = ChessBot.simulateMove(game, move);
      let moveScore;

      if (afterBlack.gameOver || afterBlack.currentTurn === "black") {
        moveScore = ChessBot.evaluateBoard(afterBlack);
      } else {
        const whiteMoves = ChessBot.getAllLegalMoves(afterBlack, "white");
        if (whiteMoves.length === 0) {
          moveScore = ChessBot.evaluateBoard(afterBlack);
        } else {
          let worstForBlack = Infinity;
          for (const wm of whiteMoves) {
            const val = ChessBot.evaluateBoard(ChessBot.simulateMove(afterBlack, wm));
            if (val < worstForBlack) worstForBlack = val;
            if (worstForBlack <= alpha) break;
          }
          moveScore = worstForBlack;
        }
      }

      if (game.boardPowerUps[move.toRow][move.toCol] !== null) moveScore += 50;
      if (moveScore > bestScore) {
        bestScore = moveScore;
        bestMove = move;
      }
      if (bestScore > alpha) alpha = bestScore;
    }

    return bestMove;
  }
}

window.ChessBot = ChessBot;
