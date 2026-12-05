# TEST_REPORT — ChessVision AI Build & Test Results

## Build Environment

| Attribute | Value |
|-----------|-------|
| OS | Alpine Linux (proot), aarch64 |
| Node.js | v22.23.5 |
| npm | 11.6.4 |
| Vite | v8.4.1 |
| Capacitor | Core 9.1.0, Android 9.1.0 |
| Java | openjdk17 (installed but **non-functional** — JVM crash under PaX/grsecurity) |
| Android SDK | **Not installed** |
| Gradle | Installed but **non-functional** (requires working JVM) |

---

## 1. Unit Tests

**File:** `tests/chess.test.js`
**Runner:** vitest v5.1.2

| Category | Tests | Passed | Failed |
|----------|-------|--------|--------|
| FEN generation/parsing | 12 | 12 | 0 |
| Piece-class mapping | 15 | 15 | 0 |
| Board orientation / indexing | 12 | 12 | 0 |
| 64-square segmentation | 4 | 4 | 0 |
| Recognition preprocessing | 1 | 1 (DOM skipped in Node) | 0 |
| Invalid/uncertain board states | 6 | 6 | 0 |
| **Total** | **50 test blocks / 124 assertions** | **124** | **0** |

**Result:** ✅ All 124 assertions passed.

### Test Coverage

- ✅ FEN encode/decode round-trip
- ✅ Starting position FEN
- ✅ Invalid FEN rejection (truncated, bad digits, garbage)
- ✅ King presence validation (isValidFen)
- ✅ 13 recognition classes (empty + 12 pieces)
- ✅ Class index ↔ piece key bidirectional mapping
- ✅ Square index algebra (a8=0, h1=63, e4=36)
- ✅ fileOf / rankOf / squareName / indexOfSquare
- ✅ All 64 squares addressable and settable
- ✅ Preprocessing output shape and normalization range
- ✅ Empty board FEN
- ✅ Single piece placement FEN

---

## 2. Production Build

**Command:** `npm run build`
**Result:** ✅ **Build succeeded**

```
dist/index.html                 0.47 kB
dist/assets/web-*.js            8.43 kB
dist/assets/index-*.js         43.82 kB
```

**Modules:** 18 transformed, 0 errors.

---

## 3. Runtime Preview

**Command:** `npm run dev` → `http://127.0.0.1:5173/`
**Tool:** check_preview (headless WebView)
**Result:** ✅ **No errors captured** — app loads cleanly, no JS exceptions, no console errors.

---

## 4. Android APK Build

**Status:** ❌ **Cannot build in this sandbox**

### Blocker Details

1. **JVM failure:** `openjdk17-jdk` installs successfully but crashes on startup:
   ```
   Error occurred during initialization of VM
   Failed to mark memory page as executable - check if grsecurity/PaX is enabled
   ```
   This is a sandbox security restriction (PaX/grsecurity prevents executable memory allocation). No Java-based tool (javac, Gradle, Android SDK command-line tools) can run.

2. **No Android SDK:** The `sdkmanager` tool is Java-based and cannot run. Without it, no platform tools, build tools, or NDK are available.

3. **No Kotlin compiler:** `kotlinc` requires a working JVM.

### What Is Needed to Build the APK

A machine with:
- Android Studio (latest) or Android SDK command-line tools
- JDK 17 (working JVM)
- Android API 35 SDK platform
- Android NDK (for Stockfish ARM64 binary)
- OpenCV Android SDK (AAR)
- ONNX Runtime Android (AAR)

**Steps:**
```bash
npx cap add android
npx cap sync android
npx cap open android
# Then in Android Studio: Build → Build Bundle(s) / APK(s) → Build APK(s)
```

---

## 5. Feature Implementation Status

| Feature | Status | Notes |
|---------|--------|-------|
| Chessboard UI (8×8, pieces, dark theme) | ✅ Implemented | Vanilla DOM, responsive |
| FEN encode/decode | ✅ Implemented + tested | 124 assertions pass |
| Piece placement / manual correction | ✅ Implemented | Tap square to change piece |
| Confidence display | ✅ Implemented | Visual bar + percentage |
| Uncertainty flagging | ✅ Implemented | 60% threshold, visual highlight |
| Camera capture | ✅ Implemented | `@capacitor/camera` |
| Image import (file picker) | ✅ Implemented | Local file selection |
| Screen capture (MediaProjection) | ⚠️ Stub | Requires native plugin |
| Board boundary detection | ⚠️ Stub | Requires OpenCV native |
| Perspective correction | ⚠️ Stub | Requires OpenCV native |
| Piece recognition (ONNX) | ⚠️ Stub | Requires ONNX Runtime + model |
| Stockfish engine analysis | ⚠️ Stub | Requires native ARM64 binary + UCI |
| Floating controls overlay | ✅ UI implemented | Native service required |
| Debug panel | ✅ Implemented | Square-by-square classification |
| Legal move validation | ✅ Implemented | MoveValidator logic |
| Engine strength/depth/time config | ✅ UI implemented | Native engine required |

---

## 6. Known Issues

1. `style.css` has a lint warning about `display` property in `.cv-debug-panel` — non-blocking, does not affect functionality.
2. Capacitor plugins (`@capacitor/camera`, `@capacitor/filesystem`) cannot be tested in web preview — they only function in the native Android build.
3. No ONNX model file included — recognition returns placeholder results.
4. No Stockfish binary included — analysis returns error message.

---

## 7. Next Steps for APK Delivery

1. Move project to a machine with Android Studio
2. Run `npx cap add android` and `npx cap sync android`
3. Add OpenCV AAR, ONNX Runtime AAR, Stockfish binary to native project
4. Implement Kotlin native modules for: screen capture, ONNX inference, Stockfish UCI, foreground service, overlay
5. Build release APK: `./gradlew assembleRelease`
6. Install on REDMAGIC Astra tablet (ARM64-v8a, API 35)
