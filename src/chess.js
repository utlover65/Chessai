/**
 * ChessVision AI — Chess logic module
 * Board representation, FEN encoding/decoding, piece utilities.
 */

/** Piece colors */
export const COLOR = { WHITE: 'w', BLACK: 'b', NONE: null };

/** Piece types */
export const TYPE = {
  PAWN: 'p', KNIGHT: 'n', BISHOP: 'b', ROOK: 'r', QUEEN: 'q', KING: 'k', NONE: null
};

/** Unicode piece symbols for display */
export const PIECE_SYMBOLS = {
  wP: '♙', wN: '♘', wB: '♗', wR: '♖', wQ: '♕', wK: '♔',
  bP: '♟', bN: '♞', bB: '♝', bR: '♜', bQ: '♛', bK: '♚',
  empty: ''
};

/** Piece display colors */
export const PIECE_COLORS = {
  wP: '#ffffff', wN: '#ffffff', wB: '#ffffff', wR: '#ffffff', wQ: '#ffffff', wK: '#ffffff',
  bP: '#1a1a1a', bN: '#1a1a1a', bB: '#1a1a1a', bR: '#1a1a1a', bQ: '#1a1a1a', bK: '#1a1a1a'
};

/** All 13 recognition classes matching the ONNX model output */
export const RECOGNITION_CLASSES = [
  { index: 0, label: 'empty', piece: null },
  { index: 1, label: 'white_pawn', piece: { color: 'w', type: 'p' } },
  { index: 2, label: 'white_knight', piece: { color: 'w', type: 'n' } },
  { index: 3, label: 'white_bishop', piece: { color: 'w', type: 'b' } },
  { index: 4, label: 'white_rook', piece: { color: 'w', type: 'r' } },
  { index: 5, label: 'white_queen', piece: { color: 'w', type: 'q' } },
  { index: 6, label: 'white_king', piece: { color: 'w', type: 'k' } },
  { index: 7, label: 'black_pawn', piece: { color: 'b', type: 'p' } },
  { index: 8, label: 'black_knight', piece: { color: 'b', type: 'n' } },
  { index: 9, label: 'black_bishop', piece: { color: 'b', type: 'b' } },
  { index: 10, label: 'black_rook', piece: { color: 'b', type: 'r' } },
  { index: 11, label: 'black_queen', piece: { color: 'b', type: 'q' } },
  { index: 12, label: 'black_king', piece: { color: 'b', type: 'k' } }
];

export const RECOGNITION_CLASS_MAP = Object.fromEntries(
  RECOGNITION_CLASSES.map(c => [c.index, c])
);

export const PIECE_TO_CLASS_INDEX = Object.fromEntries(
  RECOGNITION_CLASSES.map(c => [
    c.piece ? `${c.piece.color.toUpperCase()}${c.piece.type.toUpperCase()}` : 'empty',
    c.index
  ])
);

/**
 * Create an empty 8x8 board.
 * Squares indexed 0..63 (a8=0, h8=7, a1=56, h1=63).
 */
export function createEmptyBoard() {
  return Array(64).fill(null);
}

/**
 * Convert file/rank to square index. file: 0-7 (a-h), rank: 0-7 (8-1, where 0=rank 8).
 */
export function squareIndex(file, rank) {
  return rank * 8 + file;
}

/**
 * Convert square index to file/rank.
 */
export function fileOf(index) { return index % 8; }
export function rankOf(index) { return Math.floor(index / 8); }

/**
 * Convert square index to algebraic name (e.g. 0 -> "a8", 63 -> "h1").
 */
export function squareName(index) {
  const file = String.fromCharCode(97 + fileOf(index)); // 'a' + file
  const rank = 8 - rankOf(index);
  return `${file}${rank}`;
}

/**
 * Convert algebraic name to square index (e.g. "e4" -> 36).
 */
export function indexOfSquare(name) {
  if (!name || name.length !== 2) return -1;
  const file = name.charCodeAt(0) - 97;
  const rank = 8 - parseInt(name[1], 10);
  if (file < 0 || file > 7 || rank < 0 || rank > 7) return -1;
  return squareIndex(file, rank);
}

/**
 * Create a piece key string like "wP", "bK", or null for empty.
 */
export function pieceKey(color, type) {
  if (!color || !type) return null;
  return color.toUpperCase() + type.toUpperCase();
}

/**
 * Parse a piece key into {color, type}.
 */
export function parsePieceKey(key) {
  if (!key) return { color: null, type: null };
  return { color: key[0].toLowerCase(), type: key[1].toLowerCase() };
}

/**
 * Encode a board (array of 64 piece keys or null) to FEN piece placement.
 */
export function boardToFenPlacement(board) {
  const rows = [];
  for (let rank = 0; rank < 8; rank++) {
    let row = '';
    let emptyCount = 0;
    for (let file = 0; file < 8; file++) {
      const piece = board[squareIndex(file, rank)];
      if (!piece) {
        emptyCount++;
      } else {
        if (emptyCount > 0) {
          row += emptyCount;
          emptyCount = 0;
        }
        const { color, type } = parsePieceKey(piece);
        const fenChar = color === 'w' ? type.toUpperCase() : type.toLowerCase();
        row += fenChar;
      }
    }
    if (emptyCount > 0) row += emptyCount;
    rows.push(row);
  }
  return rows.join('/');
}

/**
 * Decode FEN piece placement into a board array.
 */
export function fenPlacementToBoard(fenPlacement) {
  const board = createEmptyBoard();
  let rank = 0;
  let file = 0;
  for (const ch of fenPlacement) {
    if (ch === '/') {
      if (file !== 8) return null;
      rank++;
      file = 0;
      if (rank > 7) return null;
    } else if (/[1-8]/.test(ch)) {
      file += parseInt(ch, 10);
      if (file > 8) return null;
    } else {
      if (file > 7) return null;
      const isWhite = ch === ch.toUpperCase();
      const type = ch.toLowerCase();
      const color = isWhite ? 'w' : 'b';
      board[squareIndex(file, rank)] = pieceKey(color, type);
      file++;
    }
  }
  if (rank !== 7 || file !== 8) return null;
  return board;
}

/**
 * Full FEN encode from board state.
 */
export function encodeFen(board, sideToMove = 'w', castling = 'KQkq', enPassant = '-', halfmove = 0, fullmove = 1) {
  const placement = boardToFenPlacement(board);
  return `${placement} ${sideToMove} ${castling} ${enPassant} ${halfmove} ${fullmove}`;
}

/**
 * Full FEN decode into board state.
 * Returns { board, sideToMove, castling, enPassant, halfmove, fullmove } or null.
 */
export function decodeFen(fen) {
  const parts = fen.trim().split(/\s+/);
  if (parts.length < 4) return null;

  const board = fenPlacementToBoard(parts[0]);
  if (!board) return null;

  const sideToMove = parts[1];
  if (sideToMove !== 'w' && sideToMove !== 'b') return null;

  const castling = parts[2];
  const enPassant = parts[3];
  const halfmove = parts[4] ? parseInt(parts[4], 10) : 0;
  const fullmove = parts[5] ? parseInt(parts[5], 10) : 1;

  return { board, sideToMove, castling, enPassant, halfmove, fullmove };
}

/**
 * Validate FEN: kings present, side to move valid.
 */
export function isValidFen(fen) {
  const decoded = decodeFen(fen);
  if (!decoded) return false;
  let hasWhiteKing = false, hasBlackKing = false;
  for (const piece of decoded.board) {
    if (piece === 'WK') hasWhiteKing = true;
    if (piece === 'BK') hasBlackKing = true;
  }
  return hasWhiteKing && hasBlackKing;
}

/**
 * Starting position FEN.
 */
export const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

/**
 * Convert recognition class index to piece key.
 */
export function classIndexToPieceKey(index) {
  const cls = RECOGNITION_CLASS_MAP[index];
  if (!cls || !cls.piece) return null;
  return pieceKey(cls.piece.color, cls.piece.type);
}

/**
 * Convert piece key to recognition class index.
 */
export function pieceKeyToClassIndex(pieceKey) {
  return PIECE_TO_CLASS_INDEX[pieceKey] ?? 0;
}
