/**
 * ChessVision AI — Application entry point
 * Initializes the UI and ties all modules together.
 */

import { init, toast, setStatus, showDebug, hideDebug, showFloatingOverlay, hideFloatingOverlay, getState } from './ui.js';
import { isScreenCaptureAvailable } from './capture.js';
import { isEngineAvailable } from './engine.js';

// Wait for DOM to be ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    bootstrap();
  });
} else {
  bootstrap();
}

function bootstrap() {
  // Log environment info
  const screenAvailable = isScreenCaptureAvailable();
  const engineAvailable = isEngineAvailable();

  console.log('ChessVision AI starting…');
  console.log('Screen capture available:', screenAvailable);
  console.log('Engine available:', engineAvailable);

  if (!screenAvailable) {
    console.warn('Screen capture plugin not available — use Import Screenshot or Camera instead.');
  }

  if (!engineAvailable) {
    console.warn('Stockfish engine not available — analysis will be disabled until native module is added.');
  }

  // Initialize the UI
  init();

  // Set initial status
  setStatus('Ready — capture or import a board image to begin');

  // Expose API for debugging
  window.chessVision = {
    getState,
    showDebug,
    hideDebug,
    showFloatingOverlay,
    hideFloatingOverlay,
    toast
  };
}
