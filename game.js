const WINDOW_WIDTH = 1080;
const WINDOW_HEIGHT = 720;
const BOARD_START_X = 320;
const BOARD_START_Y = 132;
const TILE_SIZE = 56;

const POWERUP_TYPES = ["extra_move", "shield", "break_shield", "move_twice"];

const stage = document.getElementById("stage");
let effortLevel = 2;
let vsBot = true;
let activeKeyHandler = null;
let endScreenTimeout = null;
let botTurnTimeout = null;

function fitStageToViewport() {
  const scale = Math.min(window.innerWidth / WINDOW_WIDTH, window.innerHeight / WINDOW_HEIGHT);
  stage.style.transform = `scale(${scale})`;
}
window.addEventListener("resize", fitStageToViewport);
fitStageToViewport();

function setKeyHandler(handler) {
  if (activeKeyHandler) {
    window.removeEventListener("keydown", activeKeyHandler);
  }
  activeKeyHandler = handler;
  if (handler) {
    window.addEventListener("keydown", handler);
  }
}

function clearTimers() {
  if (endScreenTimeout !== null) {
    clearTimeout(endScreenTimeout);
    endScreenTimeout = null;
  }
  if (botTurnTimeout !== null) {
    clearTimeout(botTurnTimeout);
    botTurnTimeout = null;
  }
}

function createBackground(assetPath) {
  const img = document.createElement("img");
  img.src = `assets/${assetPath}`;
  img.className = "bg-image";
  img.alt = "";
  return img;
}

function createImageButton(assetPath, width, height, onClick) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "img-button";
  button.style.width = `${width}px`;
  button.style.height = `${height}px`;

  const img = document.createElement("img");
  img.src = `assets/${assetPath}`;
  img.alt = "";
  button.appendChild(img);
  button.addEventListener("click", onClick);
  return button;
}

class Piece {
  constructor(type, color) {
    this.type = type;
    this.color = color;
    this.hasMoved = false;
    this.hasShield = false;
  }

  getImagePath() {
    return `assets/figures/${this.color}_${this.type}.png`;
  }
}

class ChessGame {
  constructor() {
    this.reset();
  }

  reset() {
    this.board = Array.from({ length: 8 }, () => Array(8).fill(null));
    this.boardPowerUps = Array.from({ length: 8 }, () => Array(8).fill(null));
    this.whitePowerUps = [];
    this.blackPowerUps = [];

    const backRowPieceTypes = ["rook", "knight", "bishop", "queen", "king", "bishop", "knight", "rook"];
    for (let column = 0; column < 8; column++) {
      this.board[0][column] = new Piece(backRowPieceTypes[column], "black");
      this.board[1][column] = new Piece("pawn", "black");
      this.board[6][column] = new Piece("pawn", "white");
      this.board[7][column] = new Piece(backRowPieceTypes[column], "white");
    }

    this.currentTurn = "white";
    this.gameOver = false;
    this.winner = "";
    this.enPassantTargetRow = -1;
    this.enPassantTargetColumn = -1;
    this.waitingForPromotion = false;
    this.promotionRow = -1;
    this.promotionColumn = -1;

    this.extraMoveActive = false;
    this.moveTwiceActive = false;
    this.moveTwicePieceRow = -1;
    this.moveTwicePieceColumn = -1;
    this.breakShieldActive = false;
    this.turnsUntilNextPowerUp = 5 + Math.floor(Math.random() * 4);
    this.lastMoveType = "move";
  }

  opposite(color) {
    return color === "white" ? "black" : "white";
  }

  isInside(row, column) {
    return row >= 0 && row < 8 && column >= 0 && column < 8;
  }

  findKing(color) {
    for (let row = 0; row < 8; row++) {
      for (let column = 0; column < 8; column++) {
        const piece = this.board[row][column];
        if (piece && piece.type === "king" && piece.color === color) {
          return piece;
        }
      }
    }
    return null;
  }

  getPowerUps(color) {
    return color === "white" ? this.whitePowerUps : this.blackPowerUps;
  }

  isPathClear(fromRow, fromColumn, toRow, toColumn) {
    const rowStep = Math.sign(toRow - fromRow);
    const columnStep = Math.sign(toColumn - fromColumn);
    let currentRow = fromRow + rowStep;
    let currentColumn = fromColumn + columnStep;

    while (currentRow !== toRow || currentColumn !== toColumn) {
      if (this.board[currentRow][currentColumn] !== null) {
        return false;
      }
      currentRow += rowStep;
      currentColumn += columnStep;
    }
    return true;
  }

  canReach(fromRow, fromColumn, toRow, toColumn, allowExtraPawnStep) {
    const piece = this.board[fromRow][fromColumn];
    if (!piece || (fromRow === toRow && fromColumn === toColumn)) {
      return false;
    }

    const targetPiece = this.board[toRow][toColumn];
    if (targetPiece && targetPiece.color === piece.color) {
      return false;
    }

    const rowDifference = toRow - fromRow;
    const columnDifference = toColumn - fromColumn;
    const rowDistance = Math.abs(rowDifference);
    const columnDistance = Math.abs(columnDifference);

    if (piece.type === "pawn") {
      const forwardDirection = piece.color === "white" ? -1 : 1;
      const pawnStartRow = piece.color === "white" ? 6 : 1;

      if (columnDifference === 0 && targetPiece === null) {
        let maxSteps = fromRow === pawnStartRow ? 2 : 1;
        if (allowExtraPawnStep) {
          maxSteps += 1;
        }
        const forwardSteps = rowDifference * forwardDirection;
        if (forwardSteps >= 1 && forwardSteps <= maxSteps) {
          for (let step = 1; step <= forwardSteps; step++) {
            if (this.board[fromRow + step * forwardDirection][fromColumn] !== null) {
              return false;
            }
          }
          return true;
        }
      }
      if (columnDistance === 1 && rowDifference === forwardDirection) {
        if (targetPiece !== null) {
          return true;
        }
        if (toRow === this.enPassantTargetRow && toColumn === this.enPassantTargetColumn) {
          return true;
        }
      }
      return false;
    }

    if (piece.type === "rook") {
      return (fromRow === toRow || fromColumn === toColumn) && this.isPathClear(fromRow, fromColumn, toRow, toColumn);
    }
    if (piece.type === "knight") {
      return (rowDistance === 2 && columnDistance === 1) || (rowDistance === 1 && columnDistance === 2);
    }
    if (piece.type === "bishop") {
      return rowDistance === columnDistance && this.isPathClear(fromRow, fromColumn, toRow, toColumn);
    }
    if (piece.type === "queen") {
      return (
        (fromRow === toRow || fromColumn === toColumn || rowDistance === columnDistance) &&
        this.isPathClear(fromRow, fromColumn, toRow, toColumn)
      );
    }
    if (piece.type === "king") {
      return rowDistance <= 1 && columnDistance <= 1;
    }
    return false;
  }

  canCastle(fromRow, fromColumn, toRow, toColumn) {
    const king = this.board[fromRow][fromColumn];
    if (!king || king.type !== "king" || king.hasMoved) {
      return false;
    }
    if (fromRow !== toRow || Math.abs(toColumn - fromColumn) !== 2 || this.isKingInCheck(king.color)) {
      return false;
    }

    const enemyColor = this.opposite(king.color);
    if (toColumn === 6) {
      const rook = this.board[fromRow][7];
      return (
        rook !== null &&
        rook.type === "rook" &&
        rook.color === king.color &&
        !rook.hasMoved &&
        this.board[fromRow][5] === null &&
        this.board[fromRow][6] === null &&
        !this.isSquareAttacked(fromRow, 5, enemyColor) &&
        !this.isSquareAttacked(fromRow, 6, enemyColor)
      );
    }
    if (toColumn === 2) {
      const rook = this.board[fromRow][0];
      return (
        rook !== null &&
        rook.type === "rook" &&
        rook.color === king.color &&
        !rook.hasMoved &&
        this.board[fromRow][1] === null &&
        this.board[fromRow][2] === null &&
        this.board[fromRow][3] === null &&
        !this.isSquareAttacked(fromRow, 3, enemyColor) &&
        !this.isSquareAttacked(fromRow, 2, enemyColor)
      );
    }
    return false;
  }

  isSquareAttacked(targetRow, targetColumn, attackerColor) {
    for (let row = 0; row < 8; row++) {
      for (let column = 0; column < 8; column++) {
        const piece = this.board[row][column];
        if (!piece || piece.color !== attackerColor) {
          continue;
        }
        if (piece.type === "pawn") {
          const forwardDirection = piece.color === "white" ? -1 : 1;
          if (row + forwardDirection === targetRow && Math.abs(column - targetColumn) === 1) {
            return true;
          }
        } else if (this.canReach(row, column, targetRow, targetColumn, false)) {
          return true;
        }
      }
    }
    return false;
  }

  isKingInCheck(color) {
    for (let row = 0; row < 8; row++) {
      for (let column = 0; column < 8; column++) {
        const piece = this.board[row][column];
        if (piece && piece.type === "king" && piece.color === color) {
          return this.isSquareAttacked(row, column, this.opposite(color));
        }
      }
    }
    return false;
  }

  isInsufficientMaterial() {
    const nonKings = [];
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = this.board[r][c];
        if (p && p.type !== "king") {
          nonKings.push(p.type);
        }
      }
    }
    if (nonKings.length === 0) return true;
    return nonKings.length === 1 && (nonKings[0] === "bishop" || nonKings[0] === "knight");
  }

  isLegalMove(fromRow, fromColumn, toRow, toColumn) {
    if (this.gameOver || this.waitingForPromotion || !this.isInside(fromRow, fromColumn) || !this.isInside(toRow, toColumn)) {
      return false;
    }

    const piece = this.board[fromRow][fromColumn];
    if (!piece || piece.color !== this.currentTurn) {
      return false;
    }
    if (this.moveTwicePieceRow !== -1 && (fromRow !== this.moveTwicePieceRow || fromColumn !== this.moveTwicePieceColumn)) {
      return false;
    }
    if (!this.canReach(fromRow, fromColumn, toRow, toColumn, this.extraMoveActive) && !this.canCastle(fromRow, fromColumn, toRow, toColumn)) {
      return false;
    }

    const targetPiece = this.board[toRow][toColumn];
    if (targetPiece && targetPiece.type === "king" && (!targetPiece.hasShield || this.breakShieldActive)) {
      return true;
    }

    const ownKing = this.findKing(this.currentTurn);
    if (ownKing && ownKing.hasShield) {
      return true;
    }

    if (targetPiece && targetPiece.hasShield && !this.breakShieldActive) {
      return !this.isKingInCheck(this.currentTurn);
    }

    const isEnPassant =
      piece.type === "pawn" &&
      targetPiece === null &&
      toRow === this.enPassantTargetRow &&
      toColumn === this.enPassantTargetColumn &&
      fromColumn !== toColumn;
    const capturedEnPassantPawn = isEnPassant ? this.board[fromRow][toColumn] : null;

    this.board[toRow][toColumn] = piece;
    this.board[fromRow][fromColumn] = null;
    if (isEnPassant) {
      this.board[fromRow][toColumn] = null;
    }

    const leavesKingInCheck = this.isKingInCheck(this.currentTurn);

    this.board[fromRow][fromColumn] = piece;
    this.board[toRow][toColumn] = targetPiece;
    if (isEnPassant) {
      this.board[fromRow][toColumn] = capturedEnPassantPawn;
    }

    return !leavesKingInCheck;
  }

  getLegalMoves(fromRow, fromColumn) {
    const moves = [];
    for (let targetRow = 0; targetRow < 8; targetRow++) {
      for (let targetColumn = 0; targetColumn < 8; targetColumn++) {
        if (this.isLegalMove(fromRow, fromColumn, targetRow, targetColumn)) {
          moves.push([targetRow, targetColumn]);
        }
      }
    }
    return moves;
  }

  hasLegalMoves(color) {
    const originalTurn = this.currentTurn;
    this.currentTurn = color;
    for (let row = 0; row < 8; row++) {
      for (let column = 0; column < 8; column++) {
        const piece = this.board[row][column];
        if (piece && piece.color === color && this.getLegalMoves(row, column).length > 0) {
          this.currentTurn = originalTurn;
          return true;
        }
      }
    }
    this.currentTurn = originalTurn;
    return false;
  }

  makeMove(fromRow, fromColumn, toRow, toColumn) {
    if (!this.isLegalMove(fromRow, fromColumn, toRow, toColumn)) {
      return false;
    }

    const movingPiece = this.board[fromRow][fromColumn];
    const targetPiece = this.board[toRow][toColumn];
    this.lastMoveType = targetPiece !== null ? "capture" : "move";

    if (targetPiece && targetPiece.hasShield) {
      if (this.breakShieldActive) {
        targetPiece.hasShield = false;
        this.breakShieldActive = false;
      } else {
        targetPiece.hasShield = false;
        this.lastMoveType = "capture";
        this.enPassantTargetRow = -1;
        this.enPassantTargetColumn = -1;
        this.completeStep(fromRow, fromColumn);
        return true;
      }
    }

    if (
      movingPiece.type === "pawn" &&
      targetPiece === null &&
      toRow === this.enPassantTargetRow &&
      toColumn === this.enPassantTargetColumn &&
      fromColumn !== toColumn
    ) {
      this.board[fromRow][toColumn] = null;
      this.lastMoveType = "capture";
    }

    if (movingPiece.type === "king" && Math.abs(toColumn - fromColumn) === 2) {
      const rookStartColumn = toColumn === 6 ? 7 : 0;
      const rookTargetColumn = toColumn === 6 ? 5 : 3;
      this.board[fromRow][rookTargetColumn] = this.board[fromRow][rookStartColumn];
      this.board[fromRow][rookStartColumn] = null;
      this.board[fromRow][rookTargetColumn].hasMoved = true;
      this.lastMoveType = "castling";
    }

    this.board[toRow][toColumn] = movingPiece;
    this.board[fromRow][fromColumn] = null;
    movingPiece.hasMoved = true;

    if (movingPiece.type === "pawn" && this.extraMoveActive) {
      this.extraMoveActive = false;
    }

    if (movingPiece.type === "pawn" && Math.abs(toRow - fromRow) === 2 && fromColumn === toColumn) {
      this.enPassantTargetRow = (fromRow + toRow) / 2;
      this.enPassantTargetColumn = fromColumn;
    } else {
      this.enPassantTargetRow = -1;
      this.enPassantTargetColumn = -1;
    }

    if (this.boardPowerUps[toRow][toColumn] !== null) {
      this.collectPowerUp(this.boardPowerUps[toRow][toColumn]);
      this.boardPowerUps[toRow][toColumn] = null;
    }

    if (targetPiece && targetPiece.type === "king") {
      this.gameOver = true;
      this.winner = this.currentTurn;
      return true;
    }

    if (movingPiece.type === "pawn" && (toRow === 0 || toRow === 7)) {
      this.waitingForPromotion = true;
      this.promotionRow = toRow;
      this.promotionColumn = toColumn;
      return true;
    }

    this.completeStep(toRow, toColumn);
    return true;
  }

  promotePawn(newPieceType) {
    if (!this.waitingForPromotion) {
      return;
    }
    const row = this.promotionRow;
    const column = this.promotionColumn;
    this.board[row][column].type = newPieceType;
    this.waitingForPromotion = false;
    this.promotionRow = -1;
    this.promotionColumn = -1;
    this.completeStep(row, column);
  }

  activatePowerUp(index) {
    if (this.gameOver || this.waitingForPromotion) {
      return false;
    }
    const list = this.getPowerUps(this.currentTurn);
    if (index < 0 || index >= list.length) {
      return false;
    }
    const type = list[index];

    if (type === "extra_move") {
      if (this.extraMoveActive) return false;
      this.extraMoveActive = true;
      list.splice(index, 1);
      return true;
    }
    if (type === "move_twice") {
      if (this.moveTwiceActive) return false;
      this.moveTwiceActive = true;
      this.moveTwicePieceRow = -1;
      this.moveTwicePieceColumn = -1;
      list.splice(index, 1);
      return true;
    }
    if (type === "shield") {
      const ownKing = this.findKing(this.currentTurn);
      if (!ownKing || ownKing.hasShield) return false;
      ownKing.hasShield = true;
      list.splice(index, 1);
      return true;
    }
    if (type === "break_shield") {
      if (this.breakShieldActive) return false;
      this.breakShieldActive = true;
      list.splice(index, 1);
      return true;
    }
    return false;
  }

  collectPowerUp(type) {
    if (type === "shield") {
      const ownKing = this.findKing(this.currentTurn);
      if (ownKing && !ownKing.hasShield) {
        ownKing.hasShield = true;
        return;
      }
    }
    const list = this.getPowerUps(this.currentTurn);
    if (list.length < 4) {
      list.push(type);
    }
  }

  completeStep(movedRow, movedColumn) {
    if (this.moveTwiceActive && this.moveTwicePieceRow === -1) {
      this.moveTwicePieceRow = movedRow;
      this.moveTwicePieceColumn = movedColumn;
      if (this.getLegalMoves(movedRow, movedColumn).length > 0) {
        return;
      }
    }

    this.moveTwiceActive = false;
    this.moveTwicePieceRow = -1;
    this.moveTwicePieceColumn = -1;
    this.finishTurn();
  }

  finishTurn() {
    this.extraMoveActive = false;
    this.breakShieldActive = false;
    this.currentTurn = this.opposite(this.currentTurn);

    this.turnsUntilNextPowerUp--;
    if (this.turnsUntilNextPowerUp <= 0) {
      this.spawnRandomPowerUp();
      this.turnsUntilNextPowerUp = 5 + Math.floor(Math.random() * 4);
    }

    if (this.isInsufficientMaterial()) {
      this.gameOver = true;
      this.winner = "draw";
      return;
    }

    if (!this.hasLegalMoves(this.currentTurn)) {
      this.gameOver = true;
      this.winner = this.isKingInCheck(this.currentTurn) ? this.opposite(this.currentTurn) : "draw";
    }
  }

  spawnRandomPowerUp() {
    let activeCount = 0;
    const emptySquares = [];
    for (let row = 0; row < 8; row++) {
      for (let column = 0; column < 8; column++) {
        if (this.boardPowerUps[row][column] !== null) {
          activeCount++;
        } else if (this.board[row][column] === null) {
          emptySquares.push([row, column]);
        }
      }
    }
    if (activeCount >= 2 || emptySquares.length === 0) {
      return;
    }
    const [row, column] = emptySquares[Math.floor(Math.random() * emptySquares.length)];
    this.boardPowerUps[row][column] = POWERUP_TYPES[Math.floor(Math.random() * POWERUP_TYPES.length)];
  }
}

function showStartScreen() {
  clearTimers();
  setKeyHandler(null);
  stage.innerHTML = "";
  stage.appendChild(createBackground("start_screen/startscreen.png"));

  const buttonWidth = 252;
  const buttonHeight = 72;
  const centeredX = (WINDOW_WIDTH - buttonWidth) / 2;

  const newPartyButton = createImageButton("buttons/wood/wood_new-party.png", buttonWidth, buttonHeight, showSelectorScreen);
  newPartyButton.style.left = `${centeredX}px`;
  newPartyButton.style.top = "395px";

  const quitButton = createImageButton("buttons/wood/wood_quit.png", buttonWidth, buttonHeight, () => {
    window.close();
    showStartScreen();
  });
  quitButton.style.left = `${centeredX}px`;
  quitButton.style.top = "485px";

  stage.appendChild(newPartyButton);
  stage.appendChild(quitButton);
}

function showSelectorScreen() {
  clearTimers();
  setKeyHandler(null);
  stage.innerHTML = "";
  stage.appendChild(createBackground("selector_screen/selector_screen.png?v=5"));

  // Top-right circular button: always shows the mode you can switch TO
  const togglePath = vsBot ? "buttons/wood/privacy_mode.png" : "buttons/wood/world_mode.png";
  const modeToggleBtn = createImageButton(togglePath, 72, 72, () => {
    vsBot = !vsBot;
    showSelectorScreen();
  });
  modeToggleBtn.style.left = `${WINDOW_WIDTH - 96}px`;
  modeToggleBtn.style.top = "24px";
  stage.appendChild(modeToggleBtn);

  if (vsBot) {
    const titleWidth = 312;
    const titleHeight = 60;
    const titleImg = document.createElement("img");
    titleImg.src = "assets/titles/effort_level.png";
    titleImg.alt = "";
    titleImg.style.position = "absolute";
    titleImg.style.width = `${titleWidth}px`;
    titleImg.style.height = `${titleHeight}px`;
    titleImg.style.left = `${(WINDOW_WIDTH - titleWidth) / 2}px`;
    titleImg.style.top = "282px";

    const backButton = createImageButton("buttons/wood/wood_arrow_left.png", 94, 94, showStartScreen);

    const sliderWrapper = document.createElement("div");
    sliderWrapper.className = "slider-wrapper";
    const sliderImg = document.createElement("img");
    sliderImg.alt = "";
    sliderWrapper.appendChild(sliderImg);

    function refreshSlider() {
      sliderImg.src = `assets/buttons/wood/slider/slider_level_${effortLevel}.png`;
    }
    refreshSlider();

    let dragging = false;
    function updateLevelFromPointer(event) {
      const rect = sliderWrapper.getBoundingClientRect();
      const ratio = (event.clientX - rect.left) / rect.width;
      if (ratio < 1 / 3) {
        effortLevel = 1;
      } else if (ratio < 2 / 3) {
        effortLevel = 2;
      } else {
        effortLevel = 3;
      }
      refreshSlider();
    }

    sliderWrapper.addEventListener("pointerdown", (event) => {
      dragging = true;
      sliderWrapper.setPointerCapture(event.pointerId);
      updateLevelFromPointer(event);
    });
    sliderWrapper.addEventListener("pointermove", (event) => {
      if (dragging) updateLevelFromPointer(event);
    });
    sliderWrapper.addEventListener("pointerup", () => {
      dragging = false;
    });
    sliderWrapper.addEventListener("pointercancel", () => {
      dragging = false;
    });

    const startButton = createImageButton("buttons/wood/wood_arrow_right.png", 94, 94, showGameScreen);

    const row = document.createElement("div");
    row.className = "centered-row";
    row.style.top = "350px";
    row.style.gap = "24px";
    row.appendChild(backButton);
    row.appendChild(sliderWrapper);
    row.appendChild(startButton);

    stage.appendChild(titleImg);
    stage.appendChild(row);
  } else {
    const backButton = createImageButton("buttons/wood/wood_arrow_left.png", 94, 94, showStartScreen);
    const startButton = createImageButton("buttons/wood/wood_arrow_right.png", 94, 94, showGameScreen);

    const row = document.createElement("div");
    row.className = "centered-row";
    row.style.top = "350px";
    row.style.gap = "24px";
    row.appendChild(backButton);
    row.appendChild(startButton);
    stage.appendChild(row);
  }
}

function showGameScreen() {
  clearTimers();
  stage.innerHTML = "";
  stage.appendChild(createBackground("game_screen/game_screen.png"));

  const chessGame = new ChessGame();
  let selectedRow = -1;
  let selectedColumn = -1;
  let legalMoves = [];
  let botThinking = false;

  const boardLayer = document.createElement("div");
  boardLayer.className = "board-layer";
  const boardTiles = Array.from({ length: 8 }, () => Array(8).fill(null));

  for (let row = 0; row < 8; row++) {
    for (let column = 0; column < 8; column++) {
      const tile = document.createElement("div");
      tile.className = "tile";
      tile.style.left = `${BOARD_START_X + column * TILE_SIZE}px`;
      tile.style.top = `${BOARD_START_Y + row * TILE_SIZE}px`;
      tile.addEventListener("click", () => handleTileClick(row, column));
      boardTiles[row][column] = tile;
      boardLayer.appendChild(tile);
    }
  }
  stage.appendChild(boardLayer);

  const blackPowerUpInv = document.createElement("div");
  blackPowerUpInv.className = "powerup-inventory black-inv";
  blackPowerUpInv.style.left = "132px";
  blackPowerUpInv.style.top = "136px";

  const whitePowerUpInv = document.createElement("div");
  whitePowerUpInv.className = "powerup-inventory white-inv";
  whitePowerUpInv.style.left = "808px";
  whitePowerUpInv.style.top = "546px";

  stage.appendChild(blackPowerUpInv);
  stage.appendChild(whitePowerUpInv);

  const promotionOverlay = document.createElement("div");
  promotionOverlay.className = "overlay hidden";
  promotionOverlay.appendChild(createBackground("menu_overlay/componements/background_overlay.png"));
  const promotionButtonsRow = document.createElement("div");
  promotionButtonsRow.className = "overlay-buttons-row";
  promotionOverlay.appendChild(promotionButtonsRow);
  stage.appendChild(promotionOverlay);

  const pauseOverlay = document.createElement("div");
  pauseOverlay.className = "overlay hidden";
  pauseOverlay.appendChild(createBackground("menu_overlay/componements/background_overlay.png"));
  const pauseButtonsCol = document.createElement("div");
  pauseButtonsCol.className = "overlay-buttons-col";
  pauseButtonsCol.appendChild(createImageButton("buttons/wood/wood_home.png", 252, 72, showStartScreen));
  pauseButtonsCol.appendChild(
    createImageButton("buttons/wood/wood_quit.png", 252, 72, () => {
      window.close();
      showStartScreen();
    })
  );
  pauseOverlay.appendChild(pauseButtonsCol);
  stage.appendChild(pauseOverlay);

  setKeyHandler((event) => {
    if (event.key === "Escape" && !chessGame.gameOver && !chessGame.waitingForPromotion) {
      pauseOverlay.classList.toggle("hidden");
    }
  });

  function isLegalDestination(row, column) {
    return legalMoves.some((move) => move[0] === row && move[1] === column);
  }

  function playMoveSound(movedByBlack) {
    if (chessGame.gameOver) {
      soundEffects.play(chessGame.winner === "draw" ? "stalemate" : "checkmate");
      return;
    }
    if (chessGame.isKingInCheck(chessGame.currentTurn)) {
      soundEffects.play("check");
      return;
    }
    if (chessGame.lastMoveType === "castling") {
      soundEffects.play("castling");
    } else if (chessGame.lastMoveType === "capture") {
      soundEffects.play("capture");
    } else {
      soundEffects.play(movedByBlack ? "move_opponent" : "move");
    }
  }

  function showPromotionChoices() {
    promotionButtonsRow.innerHTML = "";
    const choices = ["queen", "rook", "bishop", "knight"];
    for (const pieceType of choices) {
      const btn = createImageButton(`figures/${chessGame.currentTurn}_${pieceType}.png`, 70, 80, () => {
        chessGame.promotePawn(pieceType);
        promotionOverlay.classList.add("hidden");
        if (chessGame.gameOver) {
          soundEffects.play(chessGame.winner === "draw" ? "stalemate" : "checkmate");
        } else if (chessGame.isKingInCheck(chessGame.currentTurn)) {
          soundEffects.play("check");
        }
        afterMove();
      });
      promotionButtonsRow.appendChild(btn);
    }
    promotionOverlay.classList.remove("hidden");
  }

  function scheduleBotTurnIfNeeded() {
    if (!vsBot || chessGame.gameOver || chessGame.waitingForPromotion || chessGame.currentTurn !== "black") {
      return;
    }
    botThinking = true;
    botTurnTimeout = setTimeout(() => {
      botTurnTimeout = null;
      botThinking = false;
      if (chessGame.gameOver || chessGame.currentTurn !== "black") {
        return;
      }

      const powerUpIndex = ChessBot.pickPowerUpIndex(chessGame, effortLevel);
      if (powerUpIndex !== -1) {
        chessGame.activatePowerUp(powerUpIndex);
        updateBoard();
      }

      const move = ChessBot.chooseMove(chessGame, effortLevel);
      if (!move) {
        return;
      }

      if (chessGame.makeMove(move.fromRow, move.fromCol, move.toRow, move.toCol)) {
        if (chessGame.waitingForPromotion) {
          chessGame.promotePawn("queen");
        }
        playMoveSound(true);
        afterMove();
      }
    }, 450);
  }

  function afterMove() {
    if (chessGame.moveTwicePieceRow !== -1 && (!vsBot || chessGame.currentTurn === "white")) {
      selectedRow = chessGame.moveTwicePieceRow;
      selectedColumn = chessGame.moveTwicePieceColumn;
      legalMoves = chessGame.getLegalMoves(selectedRow, selectedColumn);
    }
    updateBoard();

    if (chessGame.gameOver) {
      const result = chessGame.winner === "draw" ? "draw" : chessGame.winner === "black" ? "lose" : "win";
      endScreenTimeout = setTimeout(() => {
        showEndScreen(result);
      }, 800);
      return;
    }

    scheduleBotTurnIfNeeded();
  }

  function handleTileClick(clickedRow, clickedColumn) {
    if (
      botThinking ||
      !pauseOverlay.classList.contains("hidden") ||
      !promotionOverlay.classList.contains("hidden") ||
      chessGame.gameOver
    ) {
      return;
    }
    if (vsBot && chessGame.currentTurn === "black") {
      return;
    }

    if (selectedRow !== -1 && isLegalDestination(clickedRow, clickedColumn)) {
      const movedByBlack = chessGame.currentTurn === "black";
      if (chessGame.makeMove(selectedRow, selectedColumn, clickedRow, clickedColumn)) {
        selectedRow = -1;
        selectedColumn = -1;
        legalMoves = [];

        if (chessGame.waitingForPromotion) {
          playMoveSound(movedByBlack);
          updateBoard();
          showPromotionChoices();
          return;
        }
        playMoveSound(movedByBlack);
        afterMove();
        return;
      }
    }

    const clickedPiece = chessGame.board[clickedRow][clickedColumn];
    if (clickedPiece && clickedPiece.color === chessGame.currentTurn) {
      if (chessGame.moveTwicePieceRow !== -1 && (clickedRow !== chessGame.moveTwicePieceRow || clickedColumn !== chessGame.moveTwicePieceColumn)) {
        return;
      }
      selectedRow = clickedRow;
      selectedColumn = clickedColumn;
      legalMoves = chessGame.getLegalMoves(clickedRow, clickedColumn);
    } else {
      selectedRow = -1;
      selectedColumn = -1;
      legalMoves = [];
    }
    updateBoard();
  }

  function updatePowerUpInventory(invEl, color) {
    invEl.innerHTML = "";
    const list = chessGame.getPowerUps(color);
    const isCurrent = chessGame.currentTurn === color;
    const lockedForBot = vsBot && color === "black";

    list.forEach((type, index) => {
      const btn = createImageButton(`powerups/${type}.png`, 30, 30, () => {
        if (
          botThinking ||
          lockedForBot ||
          !isCurrent ||
          !pauseOverlay.classList.contains("hidden") ||
          !promotionOverlay.classList.contains("hidden") ||
          chessGame.gameOver
        ) {
          return;
        }
        if (chessGame.activatePowerUp(index)) {
          if (selectedRow !== -1) {
            legalMoves = chessGame.getLegalMoves(selectedRow, selectedColumn);
          }
          updateBoard();
        }
      });
      invEl.appendChild(btn);
    });
  }

  function updateBoard() {
    const whiteKingInCheck = chessGame.isKingInCheck("white");
    const blackKingInCheck = chessGame.isKingInCheck("black");

    for (let row = 0; row < 8; row++) {
      for (let column = 0; column < 8; column++) {
        const tile = boardTiles[row][column];
        tile.innerHTML = "";

        const isSelectedTile = row === selectedRow && column === selectedColumn;
        const isLegalTarget = isLegalDestination(row, column);
        tile.classList.toggle("selected", isSelectedTile);

        const tileName = String.fromCharCode(97 + column) + (8 - row);
        const tileImg = document.createElement("img");
        tileImg.src = `assets/tiles/${tileName}.png`;
        tileImg.className = "tile-bg";
        tileImg.alt = "";
        tile.appendChild(tileImg);

        const piece = chessGame.board[row][column];
        const boardPowerUp = chessGame.boardPowerUps[row][column];

        if (piece && piece.type === "king") {
          if ((piece.color === "white" && whiteKingInCheck) || (piece.color === "black" && blackKingInCheck)) {
            const checkDiv = document.createElement("div");
            checkDiv.className = "check-highlight";
            tile.appendChild(checkDiv);
          }
        }

        if (boardPowerUp !== null) {
          const powerUpImg = document.createElement("img");
          powerUpImg.src = `assets/powerups/${boardPowerUp}.png`;
          powerUpImg.className = "board-powerup";
          powerUpImg.alt = "";
          tile.appendChild(powerUpImg);
        }

        if (isLegalTarget && piece !== null) {
          const captureRing = document.createElement("img");
          captureRing.src = "assets/indicators/dark_ring.png";
          captureRing.className = "capture-ring";
          captureRing.alt = "";
          tile.appendChild(captureRing);
        }

        if (piece !== null) {
          const pieceImg = document.createElement("img");
          pieceImg.src = piece.getImagePath();
          pieceImg.className = isSelectedTile ? "piece-img selected" : "piece-img";
          pieceImg.alt = "";
          tile.appendChild(pieceImg);

          if (piece.hasShield) {
            const shieldBadge = document.createElement("img");
            shieldBadge.src = "assets/powerups/shield.png";
            shieldBadge.className = "shield-badge";
            shieldBadge.alt = "";
            tile.appendChild(shieldBadge);
          }
        }

        if (isLegalTarget && piece === null) {
          const moveIndicator = document.createElement("img");
          moveIndicator.src = "assets/indicators/circle_dark.png";
          moveIndicator.className = "move-indicator";
          moveIndicator.alt = "";
          tile.appendChild(moveIndicator);
        }
      }
    }

    updatePowerUpInventory(whitePowerUpInv, "white");
    updatePowerUpInventory(blackPowerUpInv, "black");
  }

  updateBoard();
  soundEffects.play("game_start");
}

function showEndScreen(result) {
  clearTimers();
  setKeyHandler(null);
  stage.innerHTML = "";

  let bgPath = "win_screen/win_screen.png";
  let prefix = "buttons/wood/wood_";
  if (result === "lose") {
    bgPath = "lose_screen/losescreen.png";
    prefix = "buttons/stone/stone_";
  } else if (result === "draw") {
    bgPath = "draw_screen/draw_screen.png";
    prefix = "buttons/wood/wood_";
  }

  stage.appendChild(createBackground(bgPath));

  const buttonWidth = 186;
  const buttonHeight = 56;

  const row = document.createElement("div");
  row.className = "centered-row";
  row.style.top = "624px";
  row.style.gap = "32px";

  row.appendChild(createImageButton(`${prefix}new-party.png`, buttonWidth, buttonHeight, showSelectorScreen));
  row.appendChild(createImageButton(`${prefix}rematch.png`, buttonWidth, buttonHeight, showGameScreen));
  row.appendChild(
    createImageButton(`${prefix}quit.png`, buttonWidth, buttonHeight, () => {
      window.close();
      showStartScreen();
    })
  );
  row.appendChild(createImageButton(`${prefix}home.png`, buttonWidth, buttonHeight, showStartScreen));

  stage.appendChild(row);
}

[
  "assets/start_screen/startscreen.png",
  "assets/selector_screen/selector_screen.png?v=5",
  "assets/game_screen/game_screen.png",
  "assets/win_screen/win_screen.png",
  "assets/lose_screen/losescreen.png",
  "assets/draw_screen/draw_screen.png",
  "assets/titles/effort_level.png",
  "assets/buttons/wood/privacy_mode.png",
  "assets/buttons/wood/world_mode.png",
  "assets/buttons/wood/wood_start.png",
  "assets/buttons/wood/slider/slider_level_1.png",
  "assets/buttons/wood/slider/slider_level_2.png",
  "assets/buttons/wood/slider/slider_level_3.png",
  "assets/indicators/circle_dark.png",
  "assets/indicators/dark_ring.png",
  "assets/powerups/extra_move.png",
  "assets/powerups/shield.png",
  "assets/powerups/break_shield.png",
  "assets/powerups/move_twice.png",
].forEach((src) => {
  const img = new Image();
  img.src = src;
});

showStartScreen();
