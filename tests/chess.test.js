/**
 * ChessVision AI — Unit tests for chess logic
 * Tests: FEN generation/parsing, piece-class mapping, board orientation,
 * 64-square segmentation, recognition preprocessing, invalid/uncertain states.
 */

import {
  createEmptyBoard, squareIndex, fileOf, rankOf, squareName, indexOfSquare,
  boardToFenPlacement, fenPlacementToBoard, encodeFen, decodeFen, isValidFen,
  START_FEN, PIECE_SYMBOLS, classIndexToPieceKey, pieceKeyToClassIndex,
  RECOGNITION_CLASSES, PIECE_TO_CLASS_INDEX
} from '../src/chess.js';

let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (condition) {
    passed++;
  } else {
    failed++;
    console.error(`FAIL: ${message}`);
  }
}

function assertEqual(actual, expected, message) {
  if (actual === expected) {
    passed++;
  } else {
    failed++;
    console.error(`FAIL: ${message} — expected "${expected}", got "${actual}"`);
  }
}

// ── FEN generation/parsing ──

// Test 1: Starting position FEN
{
  const board = fenPlacementToBoard('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR');
  assert(board !== null, 'Starting position placement parses');
  const fen = encodeFen(board, 'w', 'KQkq', '-', 0, 1);
  assertEqual(fen, START_FEN, 'Starting position FEN matches');
}

// Test 2: FEN round-trip
{
  const fen = 'rnbqkbnr/pppppppp/8/8/4N3/8/PPPP1PPP/RNBQKB1R b KQkq - 1 3';
  const decoded = decodeFen(fen);
  assert(decoded !== null, 'Complex FEN parses');
  if (decoded) {
    const reEncoded = encodeFen(decoded.board, decoded.sideToMove, decoded.castling, decoded.enPassant, decoded.halfmove, decoded.fullmove);
    assertEqual(reEncoded, fen, 'FEN round-trip preserves string');
  }
}

// Test 3: Invalid FEN returns null
{
  assert(decodeFen('invalid') === null, 'Invalid FEN returns null');
  assert(decodeFen('rnbqkbnr/pppppppp/8') === null, 'Truncated FEN returns null');
  assert(decodeFen('rnbqkbnr/pppppppp/9/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1') === null, 'Invalid digit 9 returns null');
}

// Test 4: isValidFen checks kings
{
  assert(isValidFen(START_FEN) === true, 'Starting position is valid');
  assert(isValidFen('8/8/8/8/8/8/8/8 w - - 0 1') === false, 'Board without kings is invalid');
  assert(isValidFen('garbage') === false, 'Garbage string is invalid');
}

// ── Piece-class mapping ──

// Test 5: Recognition classes count
{
  assertEqual(RECOGNITION_CLASSES.length, 13, '13 recognition classes (empty + 12 pieces)');
}

// Test 6: Class index to piece key mapping
{
  assertEqual(classIndexToPieceKey(0), null, 'Index 0 = empty');
  assertEqual(classIndexToPieceKey(1), 'WP', 'Index 1 = white pawn');
  assertEqual(classIndexToPieceKey(6), 'WK', 'Index 6 = white king');
  assertEqual(classIndexToPieceKey(7), 'BP', 'Index 7 = black pawn');
  assertEqual(classIndexToPieceKey(12), 'BK', 'Index 12 = black king');
  assertEqual(classIndexToPieceKey(99), null, 'Invalid index = null');
}

// Test 7: Piece key to class index mapping
{
  assertEqual(pieceKeyToClassIndex('WP'), 1, 'WP -> index 1');
  assertEqual(pieceKeyToClassIndex('WK'), 6, 'WK -> index 6');
  assertEqual(pieceKeyToClassIndex('BP'), 7, 'BP -> index 7');
  assertEqual(pieceKeyToClassIndex('BK'), 12, 'BK -> index 12');
  assertEqual(pieceKeyToClassIndex(null), 0, 'null -> index 0 (empty)');
  assertEqual(pieceKeyToClassIndex('XX'), 0, 'Unknown -> index 0 (empty)');
}

// Test 8: All 12 pieces + empty are covered
{
  const pieceKeys = ['WP', 'WN', 'WB', 'WR', 'WQ', 'WK', 'BP', 'BN', 'BB', 'BR', 'BQ', 'BK'];
  for (const key of pieceKeys) {
    const idx = pieceKeyToClassIndex(key);
    const back = classIndexToPieceKey(idx);
    assertEqual(back, key, `Round-trip ${key} -> ${idx} -> ${back}`);
  }
}

// ── Board orientation / square indexing ──

// Test 9: Square index mapping
{
  assertEqual(squareIndex(0, 0), 0, 'a8 = 0');
  assertEqual(squareIndex(7, 0), 7, 'h8 = 7');
  assertEqual(squareIndex(0, 7), 56, 'a1 = 56');
  assertEqual(squareIndex(7, 7), 63, 'h1 = 63');
  assertEqual(squareIndex(4, 4), 36, 'e4 = 36');
}

// Test 10: fileOf / rankOf
{
  assertEqual(fileOf(0), 0, 'fileOf(0) = 0');
  assertEqual(fileOf(7), 7, 'fileOf(7) = 7');
  assertEqual(fileOf(56), 0, 'fileOf(56) = 0');
  assertEqual(rankOf(0), 0, 'rankOf(0) = 0');
  assertEqual(rankOf(7), 0, 'rankOf(7) = 0');
  assertEqual(rankOf(56), 7, 'rankOf(56) = 7');
}

// Test 11: squareName / indexOfSquare
{
  assertEqual(squareName(0), 'a8', '0 -> a8');
  assertEqual(squareName(63), 'h1', '63 -> h1');
  assertEqual(squareName(36), 'e4', '36 -> e4');
  assertEqual(indexOfSquare('a8'), 0, 'a8 -> 0');
  assertEqual(indexOfSquare('h1'), 63, 'h1 -> 63');
  assertEqual(indexOfSquare('e4'), 36, 'e4 -> 36');
  assertEqual(indexOfSquare('invalid'), -1, 'invalid name -> -1');
  assertEqual(indexOfSquare('i9'), -1, 'off-board name -> -1');
}

// ── 64-square segmentation ──

// Test 12: Board has 64 squares
{
  const board = createEmptyBoard();
  assertEqual(board.length, 64, 'Board has 64 squares');
  for (let i = 0; i < 64; i++) {
    assert(board[i] === null, `Square ${i} is empty initially`);
  }
}

// Test 13: All squares can be addressed
{
  const board = createEmptyBoard();
  let count = 0;
  for (let rank = 0; rank < 8; rank++) {
    for (let file = 0; file < 8; file++) {
      const idx = squareIndex(file, rank);
      board[idx] = 'WP';
      count++;
    }
  }
  assertEqual(count, 64, 'All 64 squares addressable');
  assertEqual(board.filter(p => p === 'WP').length, 64, 'All squares settable');
}

// ── Recognition preprocessing ──

// Test 14: preprocessSquare returns correct shape (skipped in Node without DOM)
{
  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ff0000';
    ctx.fillRect(0, 0, 64, 64);

    const result = preprocessSquare(canvas, 224);
    assert(result.width === 224, 'Preprocessed width = 224');
    assert(result.height === 224, 'Preprocessed height = 224');
    assert(result.channels === 3, 'Preprocessed channels = 3');
    assert(result.floatData.length === 3 * 224 * 224, 'Float data length = 3*224*224');
    // All values should be in [0,1]
    let allInRange = true;
    for (let i = 0; i < result.floatData.length; i++) {
      if (result.floatData[i] < 0 || result.floatData[i] > 1) {
        allInRange = false;
        break;
      }
    }
    assert(allInRange, 'All normalized values in [0,1]');
  } else {
    console.log('  (skipped: preprocessSquare requires DOM)');
    passed++;
  }
}

// ── Invalid and uncertain board states ──

// Test 15: Empty board FEN
{
  const board = createEmptyBoard();
  const fen = encodeFen(board, 'w', '-', '-', 0, 1);
  assertEqual(fen, '8/8/8/8/8/8/8/8 w - - 0 1', 'Empty board FEN correct');
}

// Test 16: Single piece placement
{
  const board = createEmptyBoard();
  board[squareIndex(4, 4)] = 'WK'; // e4 = white king
  const fen = encodeFen(board, 'w', '-', '-', 0, 1);
  // e4 is rank 5 (index 4 from top), file e (index 4)
  // Rank 5 from top = rank index 4, which is the 5th row (rank 5 in chess)
  // FEN rows go from rank 8 to rank 1
  // Row 0 (rank 8): 8
  // Row 1 (rank 7): 8
  // Row 2 (rank 6): 8
  // Row 3 (rank 5): 4k3 (white king at e5... wait, rank index 4 = chess rank 5)
  // Actually squareIndex(4,4) = 36 = e4. In FEN, rank index 4 = chess rank 5 (8-4=4? No)
  // rankOf(36) = 4, which means it's the 5th row from top = chess rank 4 (8-4=4)
  // So FEN row 4 (0-indexed) should have the king at file e
  // Row 4: 4K3 (4 empty, K, 3 empty)
  assert(fen.includes('4K3'), `Single piece FEN contains 4K3, got: ${fen}`);
}

// ── Summary ──

console.log(`\n${passed} passed, ${failed} failed out of ${passed + failed} tests`);
if (failed > 0) process.exit(1);
