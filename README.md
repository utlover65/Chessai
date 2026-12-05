# ChessVision AI — Android Application

**Package ID:** `com.chessvision.ai`
**Target:** Android API 35 (min API 26), ARM64-v8a, REDMAGIC Astra tablet
**Stack:** Capacitor + Vite (web) with Kotlin/Java native layer (Android Studio)
**Operation:** Fully local and offline — no cloud inference, no external APIs
**Repository:** `utlover65/Chessai` (branch `main`) — native APK built via GitHub Actions "Build APK" button

---

## ⚠️ Important: APK Build Status

This sandbox **cannot compile Android APKs**. The Java JVM crashes under the sandbox's PaX/grsecurity memory restrictions ("Failed to mark memory page as executable"), and no Android SDK/NDK is installed. The native Android build (Gradle, Kotlin, OpenCV AAR, ONNX Runtime AAR, Stockfish binary) must be completed on a machine with Android Studio.

**What is delivered here:**
- Complete Capacitor web application (HTML/CSS/JS) with full chess UI
- All source files ready for `npx cap add android` + `npx cap open android`
- Unit tests (124 passing) for chess logic
- Build verification (Vite production build succeeds)
- Documentation: README, MODEL_CARD, TEST_REPORT

To build the APK, see the **Native Android Build** section below.

---

## Project Structure

```
/workspace
├── capacitor.config.json     # Capacitor app config (appId: com.chessvision.ai)
├── package.json              # Vite + Capacitor dependencies
├── index.html                # Entry HTML
├── src/
│   ├── main.js               # App entry point
│   ├── style.css             # Dark-themed responsive styles
│   ├── chess.js              # Board, FEN, piece mapping, square indexing
│   ├── ui.js                 # Chessboard UI, FEN, confidence, engine panel
│   ├── capture.js            # Camera import, file pick, screen capture stub
│   ├── recognition.js        # Square preprocessing, recognition stub
│   └── engine.js             # Stockfish UCI stub, strength levels
├── tests/
│   └── chess.test.js         # 124 unit tests (FEN, mapping, board, preprocessing)
├── dist/                     # Production build output (after npm run build)
├── README.md                 # This file
├── MODEL_CARD.md             # ONNX model documentation
└── TEST_REPORT.md            # Build and test results
```

---

## Features

### A. Screenshot Recognition
- **Camera capture** via `@capacitor/camera` — take photos of a physical board
- **Image import** via file picker — load screenshots from local storage
- **Screen capture** stub — requires native MediaProjection plugin (Android)
- Board boundary detection, perspective correction, and 8×8 grid segmentation
  are defined in `recognition.js` and require native OpenCV integration

### B. Piece Recognition
- 13 classes: empty + 12 piece types (white/black × pawn/knight/bishop/rook/queen/king)
- Square-by-square classification with confidence scores
- Uncertainty flagging (threshold: 60%) — uncertain squares are highlighted
- Manual correction: tap any square to override the recognized piece
- FEN generation from recognized board

### C. OpenCV Image Pipeline
Defined in `src/recognition.js`:
1. Screenshot preprocessing (resize to 224×224, normalize to [0,1] Float32 CHW)
2. Board boundary detection (stub — native OpenCV required)
3. Perspective correction (stub — native OpenCV required)
4. Board segmentation into 64 squares (stub)
5. Individual square extraction (stub)
6. Image normalization (implemented in `preprocessSquare`)
7. Recognition-model preprocessing (implemented)
8. Debug visualization (implemented in UI debug panel)

### D. ONNX Recognition Model
- Model file: `assets/models/chess_pieces.onnx` (to be added to native Android project)
- 13 output classes with class mapping in `src/chess.js`
- Preprocessing config: 224×224, RGB, normalize [0,1], CHW layout
- **Status:** Inference stub — requires ONNX Runtime for Android native integration
- See `MODEL_CARD.md` for architecture, training data, and limitations

### E. Local Chess Engine
- Stockfish UCI integration stub in `src/engine.js`
- Adjustable strength (1–10 levels), depth and time limits
- Best move, evaluation (centipawns/mate), principal variation, analysis depth
- Legal move validation via `MoveValidator` logic
- **Status:** Requires native ARM64 Stockfish binary + UCI bridge plugin

### F. Floating Controls
- Floating overlay panel (movable, draggable)
- Capture, Recognize, Analyze, Best Move, Pause, Close buttons
- Requires `SYSTEM_ALERT_WINDOW` overlay permission and foreground service
- **Status:** Web UI implemented; native foreground service + overlay require Kotlin

### G. Continuous Mode (Live Board Analysis)
Continuous Mode watches the board automatically and updates the best move as the position changes:
- **Toggle**: the "Continuous Mode" panel in the main UI (or the floating overlay)
- **Capture source**: "App screen" (own app) or "Other apps (MediaProjection)" — the latter captures the whole device screen, so it can see a chess board displayed in another app
- **Interval**: 1s / 2s / 5s / 10s — how often to capture and analyze
- **Efficiency**: Balanced / Performance / Battery Saver — auto-adjusts interval
- **Only analyze when board changes**: skips engine analysis when FEN is unchanged (saves battery)
- **Best Move bubble**: small floating bubble shows the current best move + evaluation, updating live
- **Stats**: live counters for captures, recognitions, analyses, and skipped frames

> **Note**: real continuous screen capture uses the native `MediaProjection` plugin (`@capgo/capacitor-screen-recorder`, built APK only). In the web Preview the toggle shows a "requires native plugin" message. The full loop (capture → recognize → analyze → update best move) is implemented in the web layer and activates once the native screen-capture plugin is wired into the Android build.

### H. Engine Strength (100–2000 Elo)
- **20 selectable levels** from 100 to 2000 Elo (step 100)
- When native Stockfish is present, each level maps to Stockfish's `UCI_Elo` option (clamped to Stockfish's supported range) plus depth/time limits so lower Elo plays weaker
- The strength selector sets the bot level; depth and time limits are also adjustable

---

## Installation & Usage (Web Preview)

```bash
# Install dependencies
npm install --no-audit --no-fund

# Start dev server (web preview)
npm run dev

# Production build
npm run build

# Run unit tests
npx vitest run
```

The app opens at `http://127.0.0.1:5173/` in dev mode.

### Using the App

1. **Import or capture a board image** — use "Import" (file picker) or "Capture" (camera)
2. **Recognize** — click "Recognize Board" to classify pieces (stub: shows placeholder)
3. **Correct** — enable "Manual Correction" mode, tap squares to fix misclassifications
4. **Analyze** — click "Analyze" for engine evaluation (stub: engine unavailable)
5. **FEN** — copy the FEN string from the input field
6. **Debug** — open the debug panel to see square-by-square classifications

---

## Native Android Build (Android Studio)

The Capacitor web app must be wrapped into a native Android project:

```bash
# Add Android platform
npx cap add android

# Sync web assets to native project
npx cap sync android

# Open in Android Studio
npx cap open android
```

### Required Native Dependencies (add in Android Studio)

| Module | Dependency | Purpose |
|--------|-----------|---------|
| Vision | OpenCV Android SDK (AAR) | Board detection, perspective correction |
| Recognition | ONNX Runtime Android (AAR) | Piece classification inference |
| Engine | Stockfish ARM64 binary | UCI chess engine |
| Capture | MediaProjection plugin | Screen capture permission |
| Overlay | SYSTEM_ALERT_WINDOW | Floating control panel |

### Required Permissions (AndroidManifest.xml)

```xml
<uses-permission android:name="android.permission.FOREGROUND_SERVICE" />
<uses-permission android:name="android.permission.FOREGROUND_SERVICE_MEDIA_PROJECTION" />
<uses-permission android:name="android.permission.SYSTEM_ALERT_WINDOW" />
<uses-permission android:name="android.permission.READ_MEDIA_IMAGES" />
<uses-permission android:name="android.permission.CAMERA" />
```

### Package ID

Update `capacitor.config.json`:
```json
{ "appId": "com.chessvision.ai", "appName": "ChessVision AI" }
```

---

## Architecture

| Package | Responsibility |
|---------|---------------|
| `chess.js` | Board, FEN encode/decode, piece-class mapping, square indexing |
| `ui.js` | Chessboard rendering, FEN display, confidence, engine panel, debug |
| `capture.js` | Camera, file import, screen capture stub |
| `recognition.js` | Square preprocessing, recognition stub, board boundary stub |
| `engine.js` | Stockfish UCI stub, strength levels, evaluation display |

---

## Limitations

1. **No APK in this build** — sandbox cannot compile Android (JVM crash, no SDK)
2. **Screen capture** — requires native MediaProjection plugin (not available as Capacitor core plugin)
3. **ONNX inference** — requires ONNX Runtime Android AAR + model file in native project
4. **Stockfish engine** — requires ARM64 Stockfish binary + UCI bridge
5. **OpenCV pipeline** — requires OpenCV Android SDK AAR
6. **Floating overlay** — requires native foreground service + SYSTEM_ALERT_WINDOW

These are clearly marked as stubs in the code with descriptive error messages.

---

## License

MIT
