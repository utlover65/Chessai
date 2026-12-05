/**
 * ChessVision AI — Engine module
 * Interface for Stockfish UCI integration. Stub: real Stockfish requires
 * a native ARM64 binary compiled for Android and UCI communication via
 * Capacitor native plugin (not available in this web build).
 */

export const ENGINE_STATUS = {
  IDLE: 'idle',
  ANALYZING: 'analyzing',
  READY: 'ready',
  ERROR: 'error'
};

/** Default engine configuration. */
export const DEFAULT_ENGINE_CONFIG = {
  strength: 5, // 1-10
  depth: 12,
  time: 3000, // ms
  multipv: 1
};

/**
 * Analyze a FEN position.
 * Stub: returns a placeholder evaluation. Real analysis requires Stockfish
 * native binary + UCI bridge.
 */
export async function analyzePosition(fen, config = DEFAULT_ENGINE_CONFIG) {
  // Simulate analysis delay for UI feedback
  await new Promise(r => setTimeout(r, 800));

  return {
    success: false,
    status: ENGINE_STATUS.ERROR,
    message: 'Stockfish engine not available in this build. Requires native ARM64 Stockfish binary + UCI bridge.',
    fen,
    bestMove: null,
    evaluation: null, // centipawns or mate score
    pv: [], // principal variation
    depth: 0,
    time: 0,
    nodes: 0
  };
}

/** Get best move for a position (stub). */
export async function getBestMove(fen, config = DEFAULT_ENGINE_CONFIG) {
  const result = await analyzePosition(fen, config);
  return {
    ...result,
    bestMove: result.bestMove
  };
}

/** Check if engine is available. */
export function isEngineAvailable() {
  return false;
}

/**
 * Engine strength levels from 100 to 2000 Elo (step 100).
 * When native Stockfish is present, these map to Stockfish's UCI_Elo option
 * (clamped to Stockfish's supported range) plus depth/time limits so that
 * lower Elo plays weaker.
 */
export const STRENGTH_LEVELS = Array.from({ length: 20 }, (_, i) => {
  const elo = 100 + i * 100;
  return { level: i + 1, name: `${elo} Elo`, elo };
});

/** Map an Elo to a Stockfish-compatible config (used when native engine present). */
export function eloToEngineConfig(elo) {
  // Stockfish UCI_Elo supports ~1320-3190; below that we reduce depth/time instead.
  const sfElo = Math.max(1320, Math.min(3190, elo));
  // Lower Elo => shallower search + more randomness (weaker play).
  const depth = Math.max(1, Math.round(8 + (elo - 100) / 2000 * 10));
  const time = Math.max(500, 1500 + (elo / 2000) * 2500);
  return { depth, time, uciElo: sfElo, limitStrength: true };
}
