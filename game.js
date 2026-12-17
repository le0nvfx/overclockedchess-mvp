const WINDOW_WIDTH = 1080;
const WINDOW_HEIGHT = 720;
const BOARD_START_X = 320;
const BOARD_START_Y = 132;
const TILE_SIZE = 56;

const POWERUP_TYPES = ["extra_move", "shield", "break_shield", "move_twice"];
const ELO_BY_LEVEL = { 1: 200, 2: 500, 3: 1000 };
const POWERUP_LABELS = {
  extra_move: "EXTRA STEP!",
  shield: "KING SHIELD!",
  break_shield: "SHIELD BREAKER!",
  move_twice: "DOUBLE MOVE!",
};

const stage = document.getElementById("stage");
const screenRoot = document.getElementById("screen-root");
const fxCanvas = document.getElementById("fx-canvas");
const cutsceneLayer = document.getElementById("cutscene-layer");
const microBannerLayer = document.getElementById("micro-banner-layer");
const globalHud = document.getElementById("global-hud");

const pixelFX = new PixelFX(fxCanvas);

let effortLevel = 2;
let vsBot = true;
let christmasMode = localStorage.getItem("occ_christmas") === "on";
let activeKeyHandler = null;
let endScreenTimeout = null;
let botTurnTimeout = null;
let cutsceneTimeout = null;

function fitStageToViewport() {
  const scale = Math.min(window.innerWidth / WINDOW_WIDTH, window.innerHeight / WINDOW_HEIGHT);
  stage.style.transform = `scale(${scale})`;
}
window.addEventListener("resize", fitStageToViewport);
fitStageToViewport();

// Unlock Web Audio on first interaction
window.addEventListener(
  "pointerdown",
  () => {
    pixelAudio.unlock();
  },
  { once: true }
);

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
  if (cutsceneTimeout !== null) {
    clearTimeout(cutsceneTimeout);
    cutsceneTimeout = null;
  }
  cutsceneLayer.classList.add("hidden");
  cutsceneLayer.innerHTML = "";
  microBannerLayer.innerHTML = "";
}

function tileCenterStage(row, col) {
  return {
    x: BOARD_START_X + col * TILE_SIZE + TILE_SIZE / 2,
    y: BOARD_START_Y + row * TILE_SIZE + TILE_SIZE / 2,
  };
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
  button.addEventListener("click", () => {
    pixelAudio.unlock();
    pixelAudio.playClick();
    onClick();
  });
  return button;
}

// Persistent crisp pixel audio controls in top-right corner
function renderGlobalAudioHud() {
  globalHud.innerHTML = "";

  const musicBtn = document.createElement("button");
  musicBtn.type = "button";
  musicBtn.title = "Music On/Off";
  musicBtn.className = `pixel-circle-btn${pixelAudio.musicEnabled ? "" : " muted"}`;
  musicBtn.innerHTML = `
    <svg viewBox="0 0 16 16" fill="none">
      <rect x="6" y="2" width="8" height="2" fill="#ffe39b"/>
      <rect x="6" y="4" width="2" height="7" fill="#ffe39b"/>
      <rect x="12" y="4" width="2" height="6" fill="#ffe39b"/>
      <rect x="3" y="10" width="5" height="3" fill="#ffe39b"/>
      <rect x="9" y="9" width="5" height="3" fill="#ffe39b"/>
      ${!pixelAudio.musicEnabled ? '<rect x="2" y="2" width="2" height="2" fill="#ff6b6b"/><rect x="4" y="4" width="2" height="2" fill="#ff6b6b"/><rect x="6" y="6" width="2" height="2" fill="#ff6b6b"/><rect x="8" y="8" width="2" height="2" fill="#ff6b6b"/><rect x="10" y="10" width="2" height="2" fill="#ff6b6b"/><rect x="12" y="12" width="2" height="2" fill="#ff6b6b"/>' : ""}
    </svg>
  `;
  musicBtn.addEventListener("click", () => {
    pixelAudio.unlock();
    pixelAudio.setMusicEnabled(!pixelAudio.musicEnabled);
    pixelAudio.playClick();
    renderGlobalAudioHud();
  });

  const sfxBtn = document.createElement("button");
  sfxBtn.type = "button";
  sfxBtn.title = "Sound Effects On/Off";
  sfxBtn.className = `pixel-circle-btn${pixelAudio.sfxEnabled ? "" : " muted"}`;
  sfxBtn.innerHTML = `
    <svg viewBox="0 0 16 16" fill="none">
      <rect x="2" y="6" width="3" height="4" fill="#ffe39b"/>
      <rect x="5" y="4" width="2" height="8" fill="#ffe39b"/>
      <rect x="7" y="2" width="2" height="12" fill="#ffe39b"/>
      ${
        pixelAudio.sfxEnabled
          ? '<rect x="11" y="5" width="2" height="6" fill="#9ce5ff"/><rect x="13" y="3" width="2" height="10" fill="#9ce5ff"/>'
          : '<rect x="11" y="5" width="2" height="2" fill="#ff6b6b"/><rect x="13" y="7" width="2" height="2" fill="#ff6b6b"/><rect x="11" y="9" width="2" height="2" fill="#ff6b6b"/><rect x="13" y="5" width="2" height="2" fill="#ff6b6b"/><rect x="11" y="7" width="2" height="2" fill="#ff6b6b"/><rect x="13" y="9" width="2" height="2" fill="#ff6b6b"/>'
      }
    </svg>
  `;
  sfxBtn.addEventListener("click", () => {
    pixelAudio.unlock();
    pixelAudio.setSfxEnabled(!pixelAudio.sfxEnabled);
    if (pixelAudio.sfxEnabled) pixelAudio.playClick();
    renderGlobalAudioHud();
  });

  globalHud.appendChild(musicBtn);
  globalHud.appendChild(sfxBtn);
}

function showMicroBanner(text, variant = "", iconPath = null) {
  microBannerLayer.innerHTML = "";
  const el = document.createElement("div");
  el.className = `micro-banner${variant ? " " + variant : ""}`;
  if (iconPath) {
    const img = document.createElement("img");
    img.src = `assets/${iconPath}`;
    img.alt = "";
    el.appendChild(img);
  }
  const span = document.createElement("span");
  span.textContent = text;
  el.appendChild(span);
  microBannerLayer.appendChild(el);
}

function playCinemaCutscene({ title, subtitle, variant = "", durationMs = 1350, iconPath = null, onDone }) {
  if (cutsceneTimeout !== null) {
    clearTimeout(cutsceneTimeout);
    cutsceneTimeout = null;
  }

  cutsceneLayer.innerHTML = `
    <div class="cinema-bar top"></div>
    <div class="cutscene-plate ${variant}">
      ${iconPath ? `<img src="assets/${iconPath}" alt="" style="width:46px;height:46px;" />` : ""}
      <div class="cutscene-title">${title}</div>
      <div class="cutscene-sub">${subtitle}</div>
      <div class="cutscene-skip">CLICK TO SKIP</div>
    </div>
    <div class="cinema-bar bottom"></div>
  `;
  cutsceneLayer.classList.remove("hidden");

  let finished = false;
  const finish = () => {
    if (finished) return;
    finished = true;
    if (cutsceneTimeout !== null) {
      clearTimeout(cutsceneTimeout);
      cutsceneTimeout = null;
    }
    cutsceneLayer.onclick = null;
    cutsceneLayer.classList.add("hidden");
    cutsceneLayer.innerHTML = "";
    if (onDone) onDone();
  };

  cutsceneLayer.onclick = finish;
  cutsceneTimeout = setTimeout(finish, durationMs);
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
    this.lastEvent = null;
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
    if (nonKings.length === 1 && (nonKings[0] === "bishop" || nonKings[0] === "knight")) {
      return true;
    }
    return false;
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
    const eventInfo = {
      captured: targetPiece !== null,
      castled: false,
      shieldBlocked: false,
      collectedPowerUp: null,
      spawnedPowerUp: false,
      toRow,
      toColumn,
    };

    if (targetPiece && targetPiece.hasShield) {
      if (this.breakShieldActive) {
        targetPiece.hasShield = false;
        this.breakShieldActive = false;
      } else {
        targetPiece.hasShield = false;
        this.enPassantTargetRow = -1;
        this.enPassantTargetColumn = -1;
        eventInfo.shieldBlocked = true;
        eventInfo.captured = false;
        this.lastEvent = eventInfo;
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
      eventInfo.captured = true;
    }

    if (movingPiece.type === "king" && Math.abs(toColumn - fromColumn) === 2) {
      const rookStartColumn = toColumn === 6 ? 7 : 0;
      const rookTargetColumn = toColumn === 6 ? 5 : 3;
      this.board[fromRow][rookTargetColumn] = this.board[fromRow][rookStartColumn];
      this.board[fromRow][rookStartColumn] = null;
      this.board[fromRow][rookTargetColumn].hasMoved = true;
      eventInfo.castled = true;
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
      eventInfo.collectedPowerUp = this.boardPowerUps[toRow][toColumn];
      this.collectPowerUp(this.boardPowerUps[toRow][toColumn]);
      this.boardPowerUps[toRow][toColumn] = null;
    }

    this.lastEvent = eventInfo;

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
      return null;
    }
    const list = this.getPowerUps(this.currentTurn);
    if (index < 0 || index >= list.length) {
      return null;
    }
    const type = list[index];

    if (type === "extra_move") {
      if (this.extraMoveActive) return null;
      this.extraMoveActive = true;
      list.splice(index, 1);
      return type;
    }
    if (type === "move_twice") {
      if (this.moveTwiceActive) return null;
      this.moveTwiceActive = true;
      this.moveTwicePieceRow = -1;
      this.moveTwicePieceColumn = -1;
      list.splice(index, 1);
      return type;
    }
    if (type === "shield") {
      const ownKing = this.findKing(this.currentTurn);
      if (!ownKing || ownKing.hasShield) return null;
      ownKing.hasShield = true;
      list.splice(index, 1);
      return type;
    }
    if (type === "break_shield") {
      if (this.breakShieldActive) return null;
      this.breakShieldActive = true;
      list.splice(index, 1);
      return type;
    }
    return null;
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
      const spawned = this.spawnRandomPowerUp();
      if (this.lastEvent && spawned) {
        this.lastEvent.spawnedPowerUp = true;
      }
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
      return false;
    }
    const [row, column] = emptySquares[Math.floor(Math.random() * emptySquares.length)];
    this.boardPowerUps[row][column] = POWERUP_TYPES[Math.floor(Math.random() * POWERUP_TYPES.length)];
    return true;
  }
}

function showStartScreen() {
  clearTimers();
  setKeyHandler(null);
  screenRoot.innerHTML = "";
  screenRoot.appendChild(createBackground("start_screen/startscreen.png"));

  // Weihnachtsstimmung pixel circle switch in top-left corner of Home screen
  const xmasBtn = document.createElement("button");
  xmasBtn.type = "button";
  xmasBtn.title = "Weihnachtsstimmung (Schnee, Lichter & Musik)";
  xmasBtn.className = `xmas-circle-btn${christmasMode ? " active" : ""}`;
  xmasBtn.innerHTML = `
    <svg viewBox="0 0 16 16" fill="none">
      <rect x="7" y="1" width="2" height="14" fill="${christmasMode ? "#fff7cc" : "#b9d4f2"}"/>
      <rect x="1" y="7" width="14" height="2" fill="${christmasMode ? "#fff7cc" : "#b9d4f2"}"/>
      <rect x="3" y="3" width="2" height="2" fill="${christmasMode ? "#ffe066" : "#8fb3db"}"/>
      <rect x="11" y="3" width="2" height="2" fill="${christmasMode ? "#ffe066" : "#8fb3db"}"/>
      <rect x="3" y="11" width="2" height="2" fill="${christmasMode ? "#ffe066" : "#8fb3db"}"/>
      <rect x="11" y="11" width="2" height="2" fill="${christmasMode ? "#ffe066" : "#8fb3db"}"/>
      <rect x="5" y="5" width="2" height="2" fill="${christmasMode ? "#ffffff" : "#dbe9fa"}"/>
      <rect x="9" y="5" width="2" height="2" fill="${christmasMode ? "#ffffff" : "#dbe9fa"}"/>
      <rect x="5" y="9" width="2" height="2" fill="${christmasMode ? "#ffffff" : "#dbe9fa"}"/>
      <rect x="9" y="9" width="2" height="2" fill="${christmasMode ? "#ffffff" : "#dbe9fa"}"/>
    </svg>
  `;
  xmasBtn.addEventListener("click", () => {
    pixelAudio.unlock();
    christmasMode = !christmasMode;
    pixelFX.setChristmasMode(christmasMode);
    pixelAudio.setChristmasMode(christmasMode);
    pixelAudio.playToggleChristmas(christmasMode);
    showStartScreen();
    showMicroBanner(christmasMode ? "WEIHNACHTSSTIMMUNG AN!" : "WINTERMODUS NORMAL", christmasMode ? "" : "frost");
  });
  screenRoot.appendChild(xmasBtn);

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

  screenRoot.appendChild(newPartyButton);
  screenRoot.appendChild(quitButton);
}

function showSelectorScreen() {
  clearTimers();
  setKeyHandler(null);
  screenRoot.innerHTML = "";
  screenRoot.appendChild(createBackground("selector_screen/selector_screen.png?v=5"));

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

  const modeRow = document.createElement("div");
  modeRow.className = "mode-pill-row";

  const botPill = document.createElement("button");
  botPill.type = "button";

  const localPill = document.createElement("button");
  localPill.type = "button";
  localPill.textContent = "2P LOCAL";

  function refreshSelectorUI() {
    sliderImg.src = `assets/buttons/wood/slider/slider_level_${effortLevel}.png`;
    botPill.textContent = `VS BOT (${ELO_BY_LEVEL[effortLevel]} ELO)`;
    botPill.className = `wood-pixel-pill${vsBot ? " selected" : ""}`;
    localPill.className = `wood-pixel-pill${!vsBot ? " selected" : ""}`;
  }

  botPill.addEventListener("click", () => {
    pixelAudio.unlock();
    pixelAudio.playClick();
    vsBot = true;
    refreshSelectorUI();
  });
  localPill.addEventListener("click", () => {
    pixelAudio.unlock();
    pixelAudio.playClick();
    vsBot = false;
    refreshSelectorUI();
  });

  modeRow.appendChild(botPill);
  modeRow.appendChild(localPill);
  refreshSelectorUI();

  let dragging = false;
  let lastLevel = effortLevel;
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
    if (effortLevel !== lastLevel) {
      lastLevel = effortLevel;
      pixelAudio.unlock();
      pixelAudio.playSelect();
    }
    refreshSelectorUI();
  }

  sliderWrapper.addEventListener("pointerdown", (event) => {
    dragging = true;
    sliderWrapper.setPointerCapture(event.pointerId);
    updateLevelFromPointer(event);
  });
  sliderWrapper.addEventListener("pointermove", (event) => {
    if (dragging) {
      updateLevelFromPointer(event);
    }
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

  screenRoot.appendChild(titleImg);
  screenRoot.appendChild(row);
  screenRoot.appendChild(modeRow);
}

function showGameScreen() {
  clearTimers();
  screenRoot.innerHTML = "";
  screenRoot.appendChild(createBackground("game_screen/game_screen.png"));

  const chessGame = new ChessGame();
  let selectedRow = -1;
  let selectedColumn = -1;
  let legalMoves = [];
  let lastMove = null;
  let botThinking = false;
  let introPlaying = true;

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
  screenRoot.appendChild(boardLayer);

  const blackPowerUpInv = document.createElement("div");
  blackPowerUpInv.className = "powerup-inventory black-inv";
  blackPowerUpInv.style.left = "132px";
  blackPowerUpInv.style.top = "136px";

  const whitePowerUpInv = document.createElement("div");
  whitePowerUpInv.className = "powerup-inventory white-inv";
  whitePowerUpInv.style.left = "808px";
  whitePowerUpInv.style.top = "546px";

  screenRoot.appendChild(blackPowerUpInv);
  screenRoot.appendChild(whitePowerUpInv);

  const promotionOverlay = document.createElement("div");
  promotionOverlay.className = "overlay hidden";
  promotionOverlay.appendChild(createBackground("menu_overlay/componements/background_overlay.png"));
  const promotionButtonsRow = document.createElement("div");
  promotionButtonsRow.className = "overlay-buttons-row";
  promotionOverlay.appendChild(promotionButtonsRow);
  screenRoot.appendChild(promotionOverlay);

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
  screenRoot.appendChild(pauseOverlay);

  setKeyHandler((event) => {
    if (event.key === "Escape" && !chessGame.gameOver && !introPlaying) {
      pixelAudio.playClick();
      pauseOverlay.classList.toggle("hidden");
    }
  });

  function shakeBoard() {
    boardLayer.classList.remove("shake");
    void boardLayer.offsetWidth;
    boardLayer.classList.add("shake");
  }

  function isLegalDestination(row, column) {
    return legalMoves.some((move) => move[0] === row && move[1] === column);
  }

  function triggerMoveFeedback(fromRow, fromCol, toRow, toCol, isBot) {
    const ev = chessGame.lastEvent || {};
    const center = tileCenterStage(toRow, toCol);

    if (ev.shieldBlocked) {
      pixelAudio.playShieldBlock();
      pixelFX.burstShield(center.x, center.y);
      showMicroBanner("SHIELD BLOCKED!", "frost", "powerups/shield.png");
      shakeBoard();
    } else if (ev.castled) {
      pixelAudio.playCastle();
      pixelFX.burstMove(center.x, center.y);
      showMicroBanner("CASTLING!");
    } else if (ev.captured) {
      pixelAudio.playCapture();
      pixelFX.burstCapture(center.x, center.y);
    } else {
      if (isBot) pixelAudio.playBotMove();
      else pixelAudio.playMove();
      pixelFX.burstMove(center.x, center.y);
    }

    if (ev.collectedPowerUp) {
      pixelAudio.playPowerUpCollect();
      pixelFX.burstPowerUp(center.x, center.y);
      showMicroBanner(`GOT ${POWERUP_LABELS[ev.collectedPowerUp]}`, "", `powerups/${ev.collectedPowerUp}.png`);
    } else if (ev.spawnedPowerUp) {
      pixelAudio.playPowerUpSpawn();
    }

    if (!chessGame.gameOver && chessGame.isKingInCheck(chessGame.currentTurn)) {
      pixelAudio.playCheck();
      shakeBoard();
      showMicroBanner("CHECK!", "crimson");
    }
  }

  function showPromotionChoices() {
    promotionButtonsRow.innerHTML = "";
    const choices = ["queen", "rook", "bishop", "knight"];
    for (const pieceType of choices) {
      const btn = createImageButton(`figures/${chessGame.currentTurn}_${pieceType}.png`, 70, 80, () => {
        const promoCenter = tileCenterStage(chessGame.promotionRow, chessGame.promotionColumn);
        chessGame.promotePawn(pieceType);
        promotionOverlay.classList.add("hidden");
        pixelAudio.playPromotion();
        pixelFX.burstPromotion(promoCenter.x, promoCenter.y);
        showMicroBanner("PROMOTED!");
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
    const delay = chessGame.moveTwicePieceRow !== -1 ? 450 : 520;
    botTurnTimeout = setTimeout(() => {
      botTurnTimeout = null;
      if (chessGame.gameOver || chessGame.currentTurn !== "black") {
        botThinking = false;
        return;
      }

      // Bot may activate a collected power-up
      const pIdx = ChessBot.pickPowerUpIndex(chessGame, effortLevel);
      if (pIdx !== -1) {
        const activated = chessGame.activatePowerUp(pIdx);
        if (activated) {
          pixelAudio.playPowerUpActivate();
          showMicroBanner(`BOT: ${POWERUP_LABELS[activated]}`, "crimson", `powerups/${activated}.png`);
          updateBoard();
        }
      }

      const move = ChessBot.chooseMove(chessGame, effortLevel);
      botThinking = false;
      if (!move) {
        updateBoard();
        return;
      }

      if (chessGame.makeMove(move.fromRow, move.fromCol, move.toRow, move.toCol)) {
        lastMove = { fromRow: move.fromRow, fromCol: move.fromCol, toRow: move.toRow, toCol: move.toCol };
        if (chessGame.waitingForPromotion) {
          const promoCenter = tileCenterStage(chessGame.promotionRow, chessGame.promotionColumn);
          chessGame.promotePawn("queen");
          pixelAudio.playPromotion();
          pixelFX.burstPromotion(promoCenter.x, promoCenter.y);
          showMicroBanner("BOT PROMOTED!", "crimson");
        } else {
          triggerMoveFeedback(move.fromRow, move.fromCol, move.toRow, move.toCol, true);
        }
        afterMove();
      }
    }, delay);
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
      pixelAudio.playEndFanfare(result);
      pixelFX.burstConfetti(result);
      if (result === "lose") shakeBoard();

      const titleText = result === "draw" ? "DRAW!" : "CHECKMATE!";
      const subText =
        result === "win"
          ? "WHITE WINS THE MATCH"
          : result === "lose"
          ? vsBot
            ? "CHESSBOT WINS THE MATCH"
            : "BLACK WINS THE MATCH"
          : "HONORABLE STALEMATE";

      endScreenTimeout = setTimeout(() => {
        playCinemaCutscene({
          title: titleText,
          subtitle: subText,
          variant: result,
          durationMs: 1450,
          onDone: () => showEndScreen(result),
        });
      }, 450);
      return;
    }

    scheduleBotTurnIfNeeded();
  }

  function handleTileClick(clickedRow, clickedColumn) {
    if (
      introPlaying ||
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
      const fromR = selectedRow;
      const fromC = selectedColumn;
      if (chessGame.makeMove(fromR, fromC, clickedRow, clickedColumn)) {
        lastMove = { fromRow: fromR, fromCol: fromC, toRow: clickedRow, toCol: clickedColumn };
        selectedRow = -1;
        selectedColumn = -1;
        legalMoves = [];

        if (chessGame.waitingForPromotion) {
          updateBoard();
          showPromotionChoices();
          return;
        }
        triggerMoveFeedback(fromR, fromC, clickedRow, clickedColumn, false);
        afterMove();
        return;
      }
    }

    const clickedPiece = chessGame.board[clickedRow][clickedColumn];
    if (clickedPiece && clickedPiece.color === chessGame.currentTurn) {
      if (chessGame.moveTwicePieceRow !== -1 && (clickedRow !== chessGame.moveTwicePieceRow || clickedColumn !== chessGame.moveTwicePieceColumn)) {
        return;
      }
      pixelAudio.playSelect();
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
          introPlaying ||
          botThinking ||
          lockedForBot ||
          !isCurrent ||
          !pauseOverlay.classList.contains("hidden") ||
          !promotionOverlay.classList.contains("hidden") ||
          chessGame.gameOver
        ) {
          return;
        }
        const activated = chessGame.activatePowerUp(index);
        if (activated) {
          pixelAudio.playPowerUpActivate();
          pixelFX.burstPowerUp(WINDOW_WIDTH / 2, WINDOW_HEIGHT / 2);
          showMicroBanner(POWERUP_LABELS[activated], "", `powerups/${activated}.png`);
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

        if (
          lastMove &&
          ((lastMove.fromRow === row && lastMove.fromCol === column) ||
            (lastMove.toRow === row && lastMove.toCol === column))
        ) {
          const lm = document.createElement("div");
          lm.className = "last-move-highlight";
          tile.appendChild(lm);
        }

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

  // Snappy retro pixel match intro cutscene
  pixelAudio.playCutsceneIntro();
  playCinemaCutscene({
    title: "OVERCLOCKED CHESS",
    subtitle: vsBot ? `VS CHESSBOT · ${ELO_BY_LEVEL[effortLevel]} ELO` : "2 PLAYERS LOCAL · WHITE STARTS",
    durationMs: 1350,
    onDone: () => {
      introPlaying = false;
      showMicroBanner(vsBot ? "YOUR MOVE!" : "WHITE TO MOVE!");
    },
  });
}

function showEndScreen(result) {
  clearTimers();
  setKeyHandler(null);
  screenRoot.innerHTML = "";

  let bgPath = "win_screen/win_screen.png";
  let prefix = "buttons/wood/wood_";
  if (result === "lose") {
    bgPath = "lose_screen/losescreen.png";
    prefix = "buttons/stone/stone_";
  } else if (result === "draw") {
    bgPath = "draw_screen/draw_screen.png";
    prefix = "buttons/wood/wood_";
  }

  screenRoot.appendChild(createBackground(bgPath));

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

  screenRoot.appendChild(row);
}

// Preload key assets including the new draw_screen.png
[
  "assets/start_screen/startscreen.png",
  "assets/selector_screen/selector_screen.png?v=5",
  "assets/game_screen/game_screen.png",
  "assets/win_screen/win_screen.png",
  "assets/lose_screen/losescreen.png",
  "assets/draw_screen/draw_screen.png",
  "assets/titles/effort_level.png",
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

renderGlobalAudioHud();
showStartScreen();
