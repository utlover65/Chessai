/**
 * ChessVision AI — UI module
 * Complete dark-themed Jetpack-Compose-style interface built with vanilla DOM.
 * Features: interactive 8x8 board, FEN, confidence, engine eval, best move,
 * capture/import/recognize/analyze buttons, floating controls, debug screen,
 * manual correction, settings.
 */

import {
  createEmptyBoard, squareIndex, fileOf, rankOf, squareName, indexOfSquare,
  boardToFenPlacement, fenPlacementToBoard, encodeFen, decodeFen, isValidFen,
  START_FEN, PIECE_SYMBOLS, PIECE_COLORS, RECOGNITION_CLASSES,
  classIndexToPieceKey, pieceKeyToClassIndex
} from './chess.js';
import { capturePhoto, pickImage, captureScreen, isScreenCaptureAvailable, saveImage, startContinuousCapture, stopContinuousCapture, isContinuousRunning, captureOtherAppScreen, isOtherAppCaptureAvailable } from './capture.js';
import { recognizeBoard, resultsToBoard, averageConfidence, countUncertain, UNCERTAINTY_THRESHOLD, preprocessSquare, detectBoardBoundaries } from './recognition.js';
import { analyzePosition, getBestMove, isEngineAvailable, STRENGTH_LEVELS, DEFAULT_ENGINE_CONFIG, eloToEngineConfig } from './engine.js';

/** App state */
const state = {
  board: createEmptyBoard(),
  fen: START_FEN,
  sideToMove: 'w',
  castling: 'KQkq',
  enPassant: '-',
  halfmove: 0,
  fullmove: 1,
  selectedSquare: null,
  recognitionResults: null,
  confidence: 0,
  uncertainCount: 0,
  engineEval: null,
  bestMove: null,
  engineConfig: { ...DEFAULT_ENGINE_CONFIG },
  engineStatus: 'idle',
  imageUri: null,
  isRecognizing: false,
  isAnalyzing: false,
  boardTheme: 'dark', // 'light' or 'dark'
  showDebug: false,
  manualCorrectionMode: false,
  overlayVisible: false,
  boardFlipped: false,
  // Continuous mode state
  continuousMode: false,
  continuousInterval: 2000, // ms
  continuousEfficiency: 'balanced', // 'balanced' | 'performance' | 'battery'
  continuousOnlyOnChange: true,
  continuousTimer: null,
  lastFen: null,
  continuousStats: { captures: 0, recognitions: 0, analyses: 0, skipped: 0 },
  // Capture source: 'own' (app screen) | 'other' (MediaProjection, other apps)
  captureSource: 'own'
};

/** DOM elements */
let els = {};

/** Initialize the app */
export function init() {
  createUI();
  bindEvents();
  resetBoard(START_FEN);
  render();
  log('ChessVision AI initialized. Import a board image or use the camera to begin.');
}

/** Build the entire UI DOM */
function createUI() {
  const app = document.getElementById('app');
  app.innerHTML = `
    <div class="cv-app">
      <!-- Header -->
      <header class="cv-header">
        <div class="cv-title">ChessVision AI</div>
        <div class="cv-status" id="cv-status">Ready</div>
      </header>

      <!-- Main content -->
      <div class="cv-main">
        <!-- Left: Board -->
        <section class="cv-board-panel">
          <div class="cv-board-toolbar">
            <label class="cv-theme-toggle">
              <span>Theme</span>
              <select id="cv-board-theme">
                <option value="dark">Dark Board</option>
                <option value="light">Light Board</option>
              </select>
            </label>
            <button id="cv-flip-board" class="cv-btn cv-btn-outline">Flip Board</button>
            <button id="cv-reset-board" class="cv-btn cv-btn-outline">Reset</button>
          </div>

          <div class="cv-board-container" id="cv-board-container">
            <div class="cv-board" id="cv-board"></div>
          </div>

          <div class="cv-board-info">
            <div class="cv-turn" id="cv-turn">White to move</div>
            <div class="cv-fen-row">
              <label>FEN:</label>
              <input type="text" id="cv-fen-input" readonly class="cv-fen-input" />
              <button id="cv-fen-copy" class="cv-btn cv-btn-icon" title="Copy FEN">📋</button>
            </div>
            <div class="cv-fen-row">
              <label>Confidence:</label>
              <div class="cv-confidence-bar" id="cv-confidence-bar">
                <div class="cv-confidence-fill" id="cv-confidence-fill"></div>
              </div>
              <span id="cv-confidence-text">—</span>
              <span id="cv-uncertain-text" class="cv-uncertain"></span>
            </div>
          </div>

          <!-- Action buttons -->
          <div class="cv-actions">
            <button id="cv-btn-capture" class="cv-btn cv-btn-primary">📷 Capture</button>
            <button id="cv-btn-import" class="cv-btn cv-btn-primary">🖼️ Import</button>
            <button id="cv-btn-recognize" class="cv-btn cv-btn-accent">Recognize Board</button>
            <button id="cv-btn-analyze" class="cv-btn cv-btn-accent">Analyze</button>
          </div>

          <!-- Continuous mode panel -->
          <div class="cv-continuous-panel" id="cv-continuous-panel">
            <div class="cv-panel-header">
              <span>🔄 Continuous Mode</span>
              <button id="cv-btn-toggle-continuous" class="cv-btn cv-btn-outline cv-btn-small">Off</button>
            </div>
            <div class="cv-continuous-controls">
              <div class="cv-settings-row">
                <label>Capture source:</label>
                <select id="cv-capture-source">
                  <option value="own">App screen</option>
                  <option value="other">Other apps (MediaProjection)</option>
                </select>
              </div>
              <div class="cv-settings-row">
                <label>Interval:</label>
                <select id="cv-continuous-interval">
                  <option value="1000">1 second</option>
                  <option value="2000" selected>2 seconds</option>
                  <option value="5000">5 seconds</option>
                  <option value="10000">10 seconds</option>
                </select>
              </div>
              <div class="cv-settings-row">
                <label>Efficiency:</label>
                <select id="cv-continuous-efficiency">
                  <option value="balanced">Balanced</option>
                  <option value="performance">Performance</option>
                  <option value="battery">Battery Saver</option>
                </select>
              </div>
              <div class="cv-settings-row cv-checkbox-row">
                <input type="checkbox" id="cv-continuous-only-change" checked />
                <label for="cv-continuous-only-change">Only analyze when board changes</label>
              </div>
              <div class="cv-continuous-stats" id="cv-continuous-stats">
                Captures: 0 | Recognitions: 0 | Analyses: 0 | Skipped: 0
              </div>
              <div class="cv-continuous-status" id="cv-continuous-status">
                <span class="cv-status-dot cv-status-off"></span>
                <span>Screen capture requires native MediaProjection plugin (built APK only)</span>
              </div>
            </div>
          </div>

          <!-- Engine results -->
          <div class="cv-engine-panel" id="cv-engine-panel">
            <div class="cv-engine-header">Engine Analysis</div>
            <div class="cv-eval-display" id="cv-eval-display">—</div>
            <div class="cv-best-move" id="cv-best-move">Best move: —</div>
            <div class="cv-pv" id="cv-pv">PV: —</div>
            <div class="cv-depth" id="cv-depth">Depth: 0</div>
          </div>

          <!-- Engine settings -->
          <div class="cv-settings">
            <div class="cv-settings-row">
              <label>Strength:</label>
              <select id="cv-strength">
                ${STRENGTH_LEVELS.map(s => `<option value="${s.level}">${s.name}</option>`).join('')}
              </select>
            </div>
            <div class="cv-settings-row">
              <label>Depth:</label>
              <input type="number" id="cv-depth-input" value="12" min="1" max="40" />
            </div>
            <div class="cv-settings-row">
              <label>Time (ms):</label>
              <input type="number" id="cv-time-input" value="3000" min="500" />
            </div>
          </div>
        </section>

        <!-- Right: Debug & Manual Correction -->
        <section class="cv-debug-panel" id="cv-debug-panel">
          <div class="cv-panel-header">
            <span>Recognition Debug</span>
            <button id="cv-close-debug" class="cv-btn cv-btn-icon">✕</button>
          </div>

          <div class="cv-debug-content">
            <div class="cv-debug-section">
              <h3>Square Classifications</h3>
              <div class="cv-square-grid" id="cv-square-grid"></div>
            </div>

            <div class="cv-debug-section">
              <h3>Manual Correction</h3>
              <p class="cv-hint">Tap a square to change its piece.</p>
              <div class="cv-piece-picker" id="cv-piece-picker"></div>
            </div>

            <div class="cv-debug-actions">
              <button id="cv-btn-apply-correction" class="cv-btn cv-btn-success">Apply Corrections</button>
              <button id="cv-btn-clear-uncertain" class="cv-btn cv-btn-outline">Clear Uncertain</button>
            </div>
          </div>
        </section>
      </div>

      <!-- Floating controls overlay -->
      <div class="cv-floating-overlay" id="cv-floating-overlay">
        <div class="cv-floating-handle" id="cv-floating-handle">⋮⋮</div>
        <div class="cv-floating-content">
          <div class="cv-floating-title">ChessVision</div>
          <button id="cv-float-capture" class="cv-float-btn">📷 Capture</button>
          <button id="cv-float-recognize" class="cv-float-btn">Recognize</button>
          <button id="cv-float-analyze" class="cv-float-btn">Analyze</button>
          <button id="cv-float-bestmove" class="cv-float-btn">Best Move</button>
          <button id="cv-float-pause" class="cv-float-btn cv-float-btn-secondary">Pause</button>
          <button id="cv-float-close" class="cv-float-btn cv-float-btn-danger">Close</button>
        </div>
      </div>

      <!-- Floating best move bubble (continuous mode) -->
      <div class="cv-bestmove-bubble" id="cv-bestmove-bubble">
        <div class="cv-bubble-header">Best Move</div>
        <div class="cv-bubble-move" id="cv-bubble-move">—</div>
        <div class="cv-bubble-eval" id="cv-bubble-eval">—</div>
        <button id="cv-bubble-close" class="cv-bubble-close">✕</button>
      </div>

      <!-- Toast notifications -->
      <div class="cv-toast" id="cv-toast"></div>

      <!-- Modal backdrop -->
      <div class="cv-modal-backdrop" id="cv-modal-backdrop"></div>
    </div>
  `;

  captureElements();
}

/** Cache DOM element references */
function captureElements() {
  els = {
    board: document.getElementById('cv-board'),
    boardContainer: document.getElementById('cv-board-container'),
    status: document.getElementById('cv-status'),
    turn: document.getElementById('cv-turn'),
    fenInput: document.getElementById('cv-fen-input'),
    confidenceBar: document.getElementById('cv-confidence-bar'),
    confidenceFill: document.getElementById('cv-confidence-fill'),
    confidenceText: document.getElementById('cv-confidence-text'),
    uncertainText: document.getElementById('cv-uncertain-text'),
    enginePanel: document.getElementById('cv-engine-panel'),
    evalDisplay: document.getElementById('cv-eval-display'),
    bestMoveDisplay: document.getElementById('cv-best-move'),
    pvDisplay: document.getElementById('cv-pv'),
    depthDisplay: document.getElementById('cv-depth'),
    strengthSelect: document.getElementById('cv-strength'),
    depthInput: document.getElementById('cv-depth-input'),
    timeInput: document.getElementById('cv-time-input'),
    squareGrid: document.getElementById('cv-square-grid'),
    piecePicker: document.getElementById('cv-piece-picker'),
    themeSelect: document.getElementById('cv-board-theme'),
    floatingOverlay: document.getElementById('cv-floating-overlay'),
    floatingHandle: document.getElementById('cv-floating-handle'),
    toast: document.getElementById('cv-toast'),
    modalBackdrop: document.getElementById('cv-modal-backdrop'),
    debugPanel: document.getElementById('cv-debug-panel'),
    // Continuous mode
    continuousPanel: document.getElementById('cv-continuous-panel'),
    btnToggleContinuous: document.getElementById('cv-btn-toggle-continuous'),
    captureSource: document.getElementById('cv-capture-source'),
    continuousInterval: document.getElementById('cv-continuous-interval'),
    continuousEfficiency: document.getElementById('cv-continuous-efficiency'),
    continuousOnlyChange: document.getElementById('cv-continuous-only-change'),
    continuousStats: document.getElementById('cv-continuous-stats'),
    continuousStatus: document.getElementById('cv-continuous-status'),
    // Best move bubble
    bestmoveBubble: document.getElementById('cv-bestmove-bubble'),
    bubbleMove: document.getElementById('cv-bubble-move'),
    bubbleEval: document.getElementById('cv-bubble-eval'),
    bubbleClose: document.getElementById('cv-bubble-close')
  };
}

/** Bind all event listeners */
function bindEvents() {
  // Board theme
  els.themeSelect.addEventListener('change', (e) => {
    state.boardTheme = e.target.value;
    renderBoard();
  });

  // Flip board
  document.getElementById('cv-flip-board').addEventListener('click', () => {
    state.boardFlipped = !state.boardFlipped;
    renderBoard();
  });

  // Reset board
  document.getElementById('cv-reset-board').addEventListener('click', () => {
    resetBoard(START_FEN);
    render();
  });

  // FEN input copy
  document.getElementById('cv-fen-copy').addEventListener('click', () => {
    els.fenInput.select();
    document.execCommand('copy');
    toast('FEN copied to clipboard');
  });

  // FEN input change (manual entry)
  els.fenInput.addEventListener('blur', () => {
    const fen = els.fenInput.value.trim();
    if (fen && isValidFen(fen)) {
      resetBoard(fen);
      render();
    } else if (fen) {
      toast('Invalid FEN');
    }
  });

  // Capture
  document.getElementById('cv-btn-capture').addEventListener('click', async () => {
    await handleCapture();
  });

  // Import
  document.getElementById('cv-btn-import').addEventListener('click', async () => {
    await handleImport();
  });

  // Recognize
  document.getElementById('cv-btn-recognize').addEventListener('click', async () => {
    await handleRecognize();
  });

  // Analyze
  document.getElementById('cv-btn-analyze').addEventListener('click', async () => {
    await handleAnalyze();
  });

  // Floating overlay buttons
  document.getElementById('cv-float-capture').addEventListener('click', async () => {
    await handleCapture();
  });
  document.getElementById('cv-float-recognize').addEventListener('click', async () => {
    await handleRecognize();
  });
  document.getElementById('cv-float-analyze').addEventListener('click', async () => {
    await handleAnalyze();
  });
  document.getElementById('cv-float-bestmove').addEventListener('click', async () => {
    await handleBestMove();
  });
  document.getElementById('cv-float-pause').addEventListener('click', () => {
    state.engineStatus = state.engineStatus === 'paused' ? 'idle' : 'paused';
    render();
  });
  document.getElementById('cv-float-close').addEventListener('click', () => {
    state.overlayVisible = false;
    render();
  });

  // Continuous mode toggle
  els.btnToggleContinuous.addEventListener('click', async () => {
    if (state.continuousMode) {
      await stopContinuous();
    } else {
      await startContinuous();
    }
  });

  // Capture source change
  els.captureSource.addEventListener('change', (e) => {
    state.captureSource = e.target.value;
    if (state.captureSource === 'other' && !isOtherAppCaptureAvailable()) {
      toast('Other-app capture requires native screen-recorder plugin (built APK)');
    }
  });

  // Continuous interval change
  els.continuousInterval.addEventListener('change', (e) => {
    state.continuousInterval = parseInt(e.target.value, 10);
    if (state.continuousMode) {
      stopContinuous();
      startContinuous();
    }
  });

  // Continuous efficiency change
  els.continuousEfficiency.addEventListener('change', (e) => {
    state.continuousEfficiency = e.target.value;
    // Adjust interval based on efficiency
    if (state.continuousEfficiency === 'battery') state.continuousInterval = 5000;
    else if (state.continuousEfficiency === 'performance') state.continuousInterval = 1000;
    else state.continuousInterval = 2000;
    els.continuousInterval.value = state.continuousInterval.toString();
    if (state.continuousMode) {
      stopContinuous();
      startContinuous();
    }
  });

  // Only-on-change toggle
  els.continuousOnlyChange.addEventListener('change', (e) => {
    state.continuousOnlyOnChange = e.target.checked;
  });

  // Best move bubble close
  els.bubbleClose.addEventListener('click', () => {
    els.bestmoveBubble.style.display = 'none';
  });

  // Debug panel
  document.getElementById('cv-close-debug').addEventListener('click', () => {
    state.showDebug = false;
    render();
  });

  document.getElementById('cv-btn-apply-correction').addEventListener('click', () => {
    applyManualCorrections();
  });

  document.getElementById('cv-btn-clear-uncertain').addEventListener('click', () => {
    if (!state.recognitionResults) return;
    state.recognitionResults.results.forEach(r => { r.uncertain = false; });
    state.recognitionResults = recognizeBoard([]); // refresh
    renderDebug();
    toast('Uncertain flags cleared');
  });

  // Engine settings
  els.strengthSelect.addEventListener('change', (e) => {
    state.engineConfig.strength = parseInt(e.target.value, 10);
  });
  els.depthInput.addEventListener('change', (e) => {
    state.engineConfig.depth = parseInt(e.target.value, 10) || 12;
  });
  els.timeInput.addEventListener('change', (e) => {
    state.engineConfig.time = parseInt(e.target.value, 10) || 3000;
  });

  // Floating overlay drag
  initFloatingDrag();

  // Click outside debug to close piece picker
  document.addEventListener('click', (e) => {
    if (!els.piecePicker.contains(e.target) && e.target.id !== 'cv-piece-picker') {
      // piece picker closes when another square selected
    }
  });
}

/** Initialize floating overlay drag */
function initFloatingDrag() {
  const overlay = els.floatingOverlay;
  const handle = els.floatingHandle;
  let isDragging = false;
  let startX, startY, initialLeft, initialTop;

  handle.addEventListener('mousedown', (e) => {
    isDragging = true;
    startX = e.clientX;
    startY = e.clientY;
    const rect = overlay.getBoundingClientRect();
    initialLeft = rect.left;
    initialTop = rect.top;
    e.preventDefault();
  });

  document.addEventListener('mousemove', (e) => {
    if (!isDragging) return;
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;
    overlay.style.left = `${initialLeft + dx}px`;
    overlay.style.top = `${initialTop + dy}px`;
    overlay.style.bottom = 'auto';
    overlay.style.right = 'auto';
  });

  document.addEventListener('mouseup', () => {
    isDragging = false;
  });

  // Touch support
  handle.addEventListener('touchstart', (e) => {
    isDragging = true;
    const t = e.touches[0];
    startX = t.clientX;
    startY = t.clientY;
    const rect = overlay.getBoundingClientRect();
    initialLeft = rect.left;
    initialTop = rect.top;
    e.preventDefault();
  }, { passive: false });

  document.addEventListener('touchmove', (e) => {
    if (!isDragging) return;
    const t = e.touches[0];
    const dx = t.clientX - startX;
    const dy = t.clientY - startY;
    overlay.style.left = `${initialLeft + dx}px`;
    overlay.style.top = `${initialTop + dy}px`;
    overlay.style.bottom = 'auto';
    overlay.style.right = 'auto';
  }, { passive: false });

  document.addEventListener('touchend', () => {
    isDragging = false;
  });
}

/** Reset board from FEN */
function resetBoard(fen) {
  const decoded = decodeFen(fen);
  if (!decoded) {
    toast('Invalid FEN');
    return;
  }
  state.board = decoded.board;
  state.sideToMove = decoded.sideToMove;
  state.castling = decoded.castling;
  state.enPassant = decoded.enPassant;
  state.halfmove = decoded.halfmove;
  state.fullmove = decoded.fullmove;
  state.fen = fen;
  state.selectedSquare = null;
  state.recognitionResults = null;
  state.confidence = 0;
  state.uncertainCount = 0;
  state.imageUri = null;
}

/** Render the full UI */
function render() {
  renderBoard();
  renderInfo();
  renderEngine();
  renderDebug();
  renderFloatingOverlay();
  renderContinuous();
}

/** Render the chessboard */
function renderBoard() {
  els.board.innerHTML = '';
  const size = state.boardFlipped ? -1 : 1;

  for (let rank = 0; rank < 8; rank++) {
    for (let file = 0; file < 8; file++) {
      const displayFile = state.boardFlipped ? 7 - file : file;
      const displayRank = state.boardFlipped ? 7 - rank : rank;
      const index = squareIndex(displayFile, displayRank);
      const piece = state.board[index];
      const isLight = ((file + rank) % 2) === 0;
      const isSelected = state.selectedSquare === index;
      const isUncertain = state.recognitionResults &&
        state.recognitionResults.results[index] &&
        state.recognitionResults.results[index].uncertain;

      const square = document.createElement('div');
      square.className = `cv-square ${isLight ? 'cv-square-light' : 'cv-square-dark'}`;
      if (state.boardTheme === 'light') {
        square.classList.add('cv-theme-light');
      }
      if (isSelected) square.classList.add('cv-square-selected');
      if (isUncertain) square.classList.add('cv-square-uncertain');
      square.dataset.index = index;

      // Piece symbol
      if (piece) {
        const { color, type } = parsePieceKeyFromStored(piece);
        const key = color.toUpperCase() + type.toUpperCase();
        const symbol = PIECE_SYMBOLS[key] || '';
        const colorStyle = PIECE_COLORS[key] || '#ffffff';
        square.innerHTML = `<span class="cv-piece" style="color: ${colorStyle}">${symbol}</span>`;
      }

      square.addEventListener('click', () => handleSquareClick(index));
      els.board.appendChild(square);
    }
  }
}

/** Parse a stored piece key (could be "wP" format) */
function parsePieceKeyFromStored(key) {
  return { color: key[0].toLowerCase(), type: key[1].toLowerCase() };
}

/** Handle square click */
function handleSquareClick(index) {
  if (state.manualCorrectionMode) {
    openPiecePicker(index);
    return;
  }

  if (state.selectedSquare === index) {
    state.selectedSquare = null;
  } else {
    state.selectedSquare = index;
  }
  renderBoard();
}

/** Open piece picker for manual correction */
function openPiecePicker(index) {
  state.selectedSquare = index;
  const picker = els.piecePicker;
  picker.innerHTML = '';

  const options = [
    { label: 'Empty', key: null },
    { label: 'White Pawn', key: 'WP' },
    { label: 'White Knight', key: 'WN' },
    { label: 'White Bishop', key: 'WB' },
    { label: 'White Rook', key: 'WR' },
    { label: 'White Queen', key: 'WQ' },
    { label: 'White King', key: 'WK' },
    { label: 'Black Pawn', key: 'BP' },
    { label: 'Black Knight', key: 'BN' },
    { label: 'Black Bishop', key: 'BB' },
    { label: 'Black Rook', key: 'BR' },
    { label: 'Black Queen', key: 'BQ' },
    { label: 'Black King', key: 'BK' }
  ];

  options.forEach(opt => {
    const btn = document.createElement('button');
    btn.className = 'cv-piece-option';
    const symbol = opt.key ? PIECE_SYMBOLS[opt.key] : '·';
    const color = opt.key ? PIECE_COLORS[opt.key] : '#666';
    btn.innerHTML = `<span style="color: ${color}">${symbol}</span> ${opt.label}`;
    btn.addEventListener('click', () => {
      state.board[index] = opt.key;
      state.selectedSquare = null;
      renderBoard();
      renderDebug();
      toast(`Square ${squareName(index)} set to ${opt.label}`);
    });
    picker.appendChild(btn);
  });
}

/** Apply manual corrections to recognition results */
function applyManualCorrections() {
  if (!state.recognitionResults) {
    toast('No recognition results to correct');
    return;
  }
  // Sync board state back to recognition results
  for (let i = 0; i < 64; i++) {
    const r = state.recognitionResults.results[i];
    if (r) {
      r.pieceKey = state.board[i];
      r.classIndex = state.board[i] ? pieceKeyToClassIndex(state.board[i]) : 0;
      r.uncertain = false;
    }
  }
  state.confidence = averageConfidence(state.recognitionResults.results);
  state.uncertainCount = countUncertain(state.recognitionResults.results);
  state.fen = encodeFen(state.board, state.sideToMove, state.castling, state.enPassant, state.halfmove, state.fullmove);
  state.manualCorrectionMode = false;
  render();
  toast('Corrections applied');
}

/** Render info bar (turn, FEN, confidence) */
function renderInfo() {
  els.turn.textContent = state.sideToMove === 'w' ? 'White to move' : 'Black to move';
  els.fenInput.value = state.fen;

  const confPct = Math.round(state.confidence * 100);
  els.confidenceText.textContent = confPct + '%';
  els.confidenceFill.style.width = confPct + '%';
  els.confidenceFill.style.backgroundColor = state.confidence >= UNCERTAINTY_THRESHOLD ? '#03dac6' : '#ffb300';

  if (state.uncertainCount > 0) {
    els.uncertainText.textContent = `⚠ ${state.uncertainCount} uncertain square(s)`;
    els.uncertainText.className = 'cv-uncertain cv-uncertain-active';
  } else {
    els.uncertainText.textContent = '';
    els.uncertainText.className = 'cv-uncertain';
  }
}

/** Render engine panel */
function renderEngine() {
  if (state.engineStatus === 'idle' && !state.engineEval) {
    els.enginePanel.style.display = 'none';
    return;
  }

  els.enginePanel.style.display = 'block';

  if (state.engineEval !== null) {
    const isMate = state.engineEval.mate !== undefined;
    const val = isMate ? `Mate in ${state.engineEval.mate}` : (state.engineEval.cp / 100).toFixed(2);
    const advantage = isMate
      ? (state.engineEval.mate > 0 ? '+' : '-')
      : (state.engineEval.cp > 0 ? '+' : state.engineEval.cp < 0 ? '-' : '±');
    els.evalDisplay.textContent = `${advantage} ${val}`;
    els.evalDisplay.className = 'cv-eval-display ' +
      (state.engineEval.cp > 0 ? 'cv-eval-white' : state.engineEval.cp < 0 ? 'cv-eval-black' : 'cv-eval-even');
  } else {
    els.evalDisplay.textContent = '—';
  }

  els.bestMoveDisplay.textContent = state.bestMove ? `Best move: ${state.bestMove}` : 'Best move: —';
  els.pvDisplay.textContent = state.engineEval && state.engineEval.pv
    ? `PV: ${state.engineEval.pv.join(' ')}`
    : 'PV: —';
  els.depthDisplay.textContent = `Depth: ${state.engineEval ? state.engineEval.depth : 0}`;
}

/** Render debug panel */
function renderDebug() {
  if (!state.showDebug) {
    els.debugPanel.style.display = 'none';
    return;
  }
  els.debugPanel.style.display = 'block';

  const grid = els.squareGrid;
  grid.innerHTML = '';

  const results = state.recognitionResults ? state.recognitionResults.results : null;

  for (let i = 0; i < 64; i++) {
    const cell = document.createElement('div');
    cell.className = 'cv-debug-square';
    const piece = state.board[i];
    const symbol = piece ? PIECE_SYMBOLS[piece] || '?' : '·';
    const color = piece ? PIECE_COLORS[piece] || '#fff' : '#666';
    cell.innerHTML = `<span style="color: ${color}">${symbol}</span> <small>${squareName(i)}</small>`;

    if (results && results[i]) {
      const r = results[i];
      if (r.uncertain) cell.classList.add('cv-debug-uncertain');
      if (r.confidence && r.confidence < UNCERTAINTY_THRESHOLD) {
        cell.style.borderColor = '#ffb300';
      }
    }

    cell.addEventListener('click', () => {
      if (state.manualCorrectionMode) {
        openPiecePicker(i);
      }
    });
    grid.appendChild(cell);
  }

  // Piece picker
  if (state.selectedSquare !== null && state.manualCorrectionMode) {
    openPiecePicker(state.selectedSquare);
  }
}

/** Render floating overlay visibility */
function renderFloatingOverlay() {
  els.floatingOverlay.style.display = state.overlayVisible ? 'block' : 'none';
}

/** Show toast notification */
export function toast(message, duration = 3000) {
  els.toast.textContent = message;
  els.toast.className = 'cv-toast cv-toast-show';
  setTimeout(() => {
    els.toast.className = 'cv-toast';
  }, duration);
}

/** Log to status */
export function log(message) {
  els.status.textContent = message;
}

/** Set status */
export function setStatus(message) {
  els.status.textContent = message;
}

/** Handle capture (screen, camera, or file picker). */
async function handleCapture() {
  setStatus('Capturing…');
  state.isRecognizing = true;
  render();

  let result = null;

  // Capture source: 'other' = MediaProjection (whole screen incl. other apps)
  if (state.captureSource === 'other' && isOtherAppCaptureAvailable()) {
    result = await captureOtherAppScreen();
  }

  // 'own' = app's own screen via Screenshot plugin
  if (!result || !result.success) {
    if (isScreenCaptureAvailable()) {
      result = await captureScreen();
    }
  }

  // Fallback to camera
  if (!result || !result.success) {
    result = await capturePhoto();
  }

  // Final fallback to file picker
  if (!result.success) {
    setStatus('Camera unavailable, trying file picker…');
    const fileResult = await pickImage();
    if (!fileResult.success) {
      setStatus(fileResult.error);
      state.isRecognizing = false;
      render();
      toast(fileResult.error);
      return;
    }
    state.imageUri = fileResult.uri;
    setStatus('Image imported');
    state.isRecognizing = false;
    render();
    toast('Image imported');
    return;
  }

  state.imageUri = result.uri;
  setStatus(`Image captured: ${result.type}`);
  state.isRecognizing = false;
  render();
  toast(`Image captured (${result.type})`);
}

/** Handle import from local storage */
async function handleImport() {
  setStatus('Importing image…');
  const result = await pickImage();
  if (!result.success) {
    setStatus(result.error);
    toast(result.error);
    return;
  }
  state.imageUri = result.uri;
  setStatus('Image imported');
  toast('Image imported');
  render();
}

/** Handle recognize board */
async function handleRecognize() {
  if (!state.imageUri) {
    toast('Please capture or import an image first');
    return;
  }

  setStatus('Recognizing board…');
  state.isRecognizing = true;
  render();

  try {
    // Load image and extract squares
    const img = await loadImage(state.imageUri);

    // Detect board boundaries (stub — requires OpenCV native)
    const boundary = detectBoardBoundaries(img);
    if (!boundary.detected) {
      toast(boundary.message);
      setStatus(boundary.message);
      state.isRecognizing = false;
      render();
      return;
    }

    // Run recognition (stub — requires ONNX Runtime native)
    const result = await recognizeBoard([]);

    state.recognitionResults = result;
    state.board = resultsToBoard(result.results);
    state.confidence = averageConfidence(result.results);
    state.uncertainCount = countUncertain(result.results);

    // Update FEN from recognized board
    state.fen = encodeFen(state.board, state.sideToMove, state.castling, state.enPassant, state.halfmove, state.fullmove);
    els.fenInput.value = state.fen;

    setStatus('Recognition complete');
    state.isRecognizing = false;
    render();

    if (result.allUncertain) {
      toast('Recognition requires native ONNX model. Results are placeholders.');
    } else {
      toast(`Board recognized. Confidence: ${Math.round(state.confidence * 100)}%`);
    }
  } catch (err) {
    setStatus('Recognition failed');
    toast(err.message || 'Recognition failed');
    state.isRecognizing = false;
    render();
  }
}

/** Handle analyze position */
async function handleAnalyze() {
  if (!isValidFen(state.fen)) {
    toast('Invalid FEN position');
    return;
  }

  setStatus('Analyzing with Stockfish…');
  state.isAnalyzing = true;
  state.engineStatus = 'analyzing';
  render();

  try {
    // Apply Elo-based engine config from the selected strength level
    const level = STRENGTH_LEVELS.find(l => l.level === state.engineConfig.strength) || STRENGTH_LEVELS[0];
    const eloConfig = eloToEngineConfig(level.elo);
    const config = { ...state.engineConfig, ...eloConfig };
    const result = await analyzePosition(state.fen, config);
    state.engineEval = result;
    state.engineStatus = result.success ? 'ready' : 'error';
    state.bestMove = result.bestMove;
    state.isAnalyzing = false;
    setStatus(result.success ? 'Analysis complete' : 'Engine unavailable');
    render();
    toast(result.success ? 'Analysis complete' : result.message);
  } catch (err) {
    state.engineStatus = 'error';
    state.isAnalyzing = false;
    setStatus('Analysis failed');
    toast(err.message || 'Analysis failed');
    render();
  }
}

/** Handle best move request */
async function handleBestMove() {
  if (!isValidFen(state.fen)) {
    toast('Invalid FEN position');
    return;
  }
  await handleAnalyze();
}

/** Start continuous capture loop. */
async function startContinuous() {
  // Determine capture function based on selected source
  let captureFn = null;
  if (state.captureSource === 'other' && isOtherAppCaptureAvailable()) {
    captureFn = () => captureOtherAppScreen();
  } else if (isScreenCaptureAvailable()) {
    captureFn = captureScreen;
  }

  if (!captureFn) {
    toast('Screen capture requires native plugin (built APK). Use Camera/Import in Preview.');
    return;
  }
  if (state.continuousMode) return;

  state.continuousMode = true;
  state.lastFen = state.fen;
  state.continuousStats = { captures: 0, recognitions: 0, analyses: 0, skipped: 0 };

  const interval = state.continuousInterval;
  startContinuousCapture(interval, async (result) => {
    await continuousTick(result);
  }, captureFn);

  // Show best move bubble
  els.bestmoveBubble.style.display = 'block';

  setStatus('Continuous mode active');
  render();
  toast('Continuous mode started');
}

/** Stop continuous capture loop. */
async function stopContinuous() {
  if (!state.continuousMode) return;

  state.continuousMode = false;
  stopContinuousCapture();
  els.bestmoveBubble.style.display = 'none';

  setStatus('Continuous mode stopped');
  render();
  toast('Continuous mode stopped');
}

/** One tick of the continuous loop: capture -> recognize -> analyze -> update best move. */
async function continuousTick(captureResult) {
  if (!state.continuousMode) return;

  state.continuousStats.captures++;

  try {
    // Load the captured image
    const img = await loadImage(captureResult.uri);

    // Detect board boundaries
    const boundary = detectBoardBoundaries(img);
    if (!boundary.detected) {
      state.continuousStats.skipped++;
      updateContinuousStats();
      return;
    }

    // Run recognition
    const result = await recognizeBoard([]);
    state.continuousStats.recognitions++;

    state.recognitionResults = result;
    state.board = resultsToBoard(result.results);
    state.confidence = averageConfidence(result.results);
    state.uncertainCount = countUncertain(result.results);

    // Update FEN
    const newFen = encodeFen(state.board, state.sideToMove, state.castling, state.enPassant, state.halfmove, state.fullmove);

    // Change detection: only analyze if board changed (or only-on-change is off)
    const fenChanged = newFen !== state.lastFen;
    if (state.continuousOnlyOnChange && !fenChanged) {
      state.continuousStats.skipped++;
      updateContinuousStats();
      renderContinuous();
      return;
    }

    state.lastFen = newFen;
    state.fen = newFen;
    els.fenInput.value = state.fen;

    // Analyze with engine
    if (isValidFen(state.fen)) {
      const engineResult = await analyzePosition(state.fen, state.engineConfig);
      state.continuousStats.analyses++;
      state.engineEval = engineResult;
      state.engineStatus = engineResult.success ? 'ready' : 'error';
      state.bestMove = engineResult.bestMove;

      // Update best move bubble
      updateBestMoveBubble(engineResult);
    }

    state.isRecognizing = false;
    render();
    renderContinuous();
    updateContinuousStats();

  } catch (err) {
    state.continuousStats.skipped++;
    updateContinuousStats();
  }
}

/** Update continuous mode stats display. */
function updateContinuousStats() {
  const s = state.continuousStats;
  els.continuousStats.textContent =
    `Captures: ${s.captures} | Recognitions: ${s.recognitions} | Analyses: ${s.analyses} | Skipped: ${s.skipped}`;
}

/** Render continuous mode UI state. */
function renderContinuous() {
  const btn = els.btnToggleContinuous;
  if (state.continuousMode) {
    btn.textContent = 'On';
    btn.className = 'cv-btn cv-btn-success cv-btn-small';
    els.continuousPanel.style.display = 'block';
    const statusDot = els.continuousStatus.querySelector('.cv-status-dot');
    if (statusDot) statusDot.className = 'cv-status-dot cv-status-on';
    const statusText = els.continuousStatus.querySelector('span:last-child');
    if (statusText) statusText.textContent = 'Active — capturing every ' + (state.continuousInterval / 1000) + 's';
  } else {
    btn.textContent = 'Off';
    btn.className = 'cv-btn cv-btn-outline cv-btn-small';
    const statusDot = els.continuousStatus.querySelector('.cv-status-dot');
    if (statusDot) statusDot.className = 'cv-status-dot cv-status-off';
    const statusText = els.continuousStatus.querySelector('span:last-child');
    if (statusText) statusText.textContent = 'Screen capture requires native MediaProjection plugin (built APK only)';
  }
}

/** Update the floating best move bubble. */
function updateBestMoveBubble(engineResult) {
  if (!els.bestmoveBubble) return;
  els.bestmoveBubble.style.display = 'block';

  const moveEl = els.bubbleMove;
  const evalEl = els.bubbleEval;

  if (state.bestMove) {
    moveEl.textContent = state.bestMove;
    moveEl.className = 'cv-bubble-move cv-bubble-move-set';
  } else {
    moveEl.textContent = '—';
    moveEl.className = 'cv-bubble-move';
  }

  if (engineResult && engineResult.evaluation !== null) {
    const isMate = engineResult.mate !== undefined;
    const val = isMate ? `Mate in ${engineResult.mate}` : (engineResult.evaluation / 100).toFixed(2);
    evalEl.textContent = val;
    evalEl.className = 'cv-bubble-eval ' +
      (engineResult.evaluation > 0 ? 'cv-eval-white' : engineResult.evaluation < 0 ? 'cv-eval-black' : 'cv-eval-even');
  } else {
    evalEl.textContent = '—';
    evalEl.className = 'cv-bubble-eval';
  }
}

/** Load an image from URI (converts native file paths via Capacitor). */
function loadImage(uri) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load image'));
    // Convert native file paths (file://, content://) to web-accessible URLs
    if (typeof window !== 'undefined' && window.Capacitor?.convertFileSrc) {
      img.src = window.Capacitor.convertFileSrc(uri);
    } else {
      img.src = uri;
    }
  });
}

/** Show debug panel */
export function showDebug() {
  state.showDebug = true;
  state.manualCorrectionMode = true;
  render();
}

/** Hide debug panel */
export function hideDebug() {
  state.showDebug = false;
  state.manualCorrectionMode = false;
  render();
}

/** Show floating overlay */
export function showFloatingOverlay() {
  state.overlayVisible = true;
  render();
}

/** Hide floating overlay */
export function hideFloatingOverlay() {
  state.overlayVisible = false;
  render();
}

/** Get current state (for external access) */
export function getState() {
  return { ...state };
}
