# AGENTS.md

## Project
- Capacitor + Vite web app (`com.chessvision.ai`), wrapped into Android via `npx cap add android`.
- The `android/` folder is a GENERATED native shell — never hand-edit; native build runs in GitHub Actions.

## Commands
- Dev server: `npm run dev` (Vite, `requires_localhost_flag: true`).
- Build: `npm run build` (outputs to `dist/`).
- Tests: `npx vitest run tests/chess.test.js` (124 assertions, all must pass).

## Key facts
- No Android SDK/JDK in this sandbox — JVM crashes under PaX. Cannot compile APK here.
- Screen capture: `@capawesome/capacitor-screenshot` (app's own screen) + `@capgo/capacitor-screen-recorder` (MediaProjection, whole device screen incl. other apps). Both installed + wired in `capture.js`; picked up by the build workflow automatically.
- Capture source selectable in UI (`state.captureSource`: 'own' | 'other'); continuous mode uses the chosen source.
- Engine strength levels: 20 levels, 100–2000 Elo (step 100), mapped via `eloToEngineConfig()` to Stockfish UCI_Elo when native engine present.
- ONNX/OpenCV/Stockfish are native-only; web layer has stubs with clear error messages.
- Continuous mode (capture→recognize→analyze loop) is implemented in the web layer; activates when native screen-capture plugin is present.
