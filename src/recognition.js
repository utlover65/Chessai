/**
 * ChessVision AI — Recognition module
 * Interface for piece recognition. Provides preprocessing utilities and
 * a stub inference path that clearly marks recognition as requiring a
 * native ONNX Runtime integration (not available in this web build).
 */

import { classIndexToPieceKey, PIECE_TO_CLASS_INDEX } from './chess.js';

/** Confidence threshold below which a square is flagged as uncertain. */
export const UNCERTAINTY_THRESHOLD = 0.60;

/** Preprocess a square image for model input (224x224, normalized). */
export function preprocessSquare(imageData, squareSize = 224) {
  const canvas = document.createElement('canvas');
  canvas.width = squareSize;
  canvas.height = squareSize;
  const ctx = canvas.getContext('2d');

  // Draw and resize the square to model input size
  ctx.drawImage(
    imageData,
    0, 0, imageData.width, imageData.height,
    0, 0, squareSize, squareSize
  );

  // Normalize pixel values to [0, 1] Float32 array (CHW format for ONNX)
  const imgData = ctx.getImageData(0, 0, squareSize, squareSize);
  const floatData = new Float32Array(3 * squareSize * squareSize);

  for (let i = 0; i < squareSize * squareSize; i++) {
    const r = imgData.data[i * 4] / 255.0;
    const g = imgData.data[i * 4 + 1] / 255.0;
    const b = imgData.data[i * 4 + 2] / 255.0;
    floatData[i] = r;
    floatData[i + squareSize * squareSize] = g;
    floatData[i + 2 * squareSize * squareSize] = b;
  }

  return { floatData, width: squareSize, height: squareSize, channels: 3 };
}

/** Detect board boundaries from an image (stub — requires OpenCV native). */
export function detectBoardBoundaries(imageData) {
  // This is a placeholder. Real board detection requires OpenCV contour
  // detection, perspective correction, and grid segmentation — all native
  // code not available in the Capacitor web build.
  return {
    detected: false,
    message: 'Board boundary detection requires native OpenCV integration.',
    corners: null,
    grid: null
  };
}

/**
 * Run piece recognition on 64 squares.
 * Stub: returns all-empty board with zero confidence, flagged as uncertain.
 * Real inference requires ONNX Runtime for Android (native module).
 */
export async function recognizeBoard(squareImages) {
  const results = [];
  for (let i = 0; i < 64; i++) {
    results.push({
      squareIndex: i,
      squareName: null, // set by caller
      classIndex: 0, // empty
      label: 'empty',
      confidence: 0.0,
      uncertain: true,
      pieceKey: null
    });
  }
  return {
    success: false,
    message: 'Recognition requires native ONNX Runtime integration. Install the Android native module to enable piece classification.',
    results,
    allUncertain: true
  };
}

/**
 * Convert recognition results to a FEN-placement board array.
 * Uncertain squares are left empty and flagged.
 */
export function resultsToBoard(results) {
  const board = [];
  for (let i = 0; i < 64; i++) {
    const r = results[i] || { classIndex: 0, uncertain: true };
    board.push(r.classIndex ? classIndexToPieceKey(r.classIndex) : null);
  }
  return board;
}

/** Get overall confidence as average of square confidences. */
export function averageConfidence(results) {
  if (!results.length) return 0;
  const sum = results.reduce((acc, r) => acc + (r.confidence || 0), 0);
  return sum / results.length;
}

/** Count uncertain squares. */
export function countUncertain(results) {
  return results.filter(r => r.uncertain).length;
}
