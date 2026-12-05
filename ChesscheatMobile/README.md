# Chesscheat Mobile — custom-theme piece recognition + floating study overlay + strength presets

This Android source project captures a user-approved screen, locates an 8×8 chessboard, recognizes pieces, reconstructs a FEN position, and can send that position to Stockfish Online for a visual best-move arrow. It is intended for puzzles, analysis, and completed-game study—not assistance during live rated games.

## Newly implemented in this version (0.3.0)

- Android MediaProjection screen capture (Android displays its own consent prompt).
- Automatic checkerboard-region detection, independent of piece artwork.
- A trained 13-class linear SVM model: empty square plus all 12 piece/color classes.
- Automatic 64-square classification and FEN placement reconstruction.
- Automatic 180° board-orientation correction using the relative king positions.
- Castling-rights *initial estimate* based on king/rook placement.
- FEN is placed into the floating panel automatically; the user can correct it and change side-to-move.
- Draggable floating controls and transparent best-move arrow.
- Target-strength selector from 100 to 3000 Elo in both the app and floating panel.
- The selected strength maps to a search-depth preset (1–15) for the current Stockfish Online endpoint.

## Recognition model provenance and limits

`app/src/main/assets/pieces_custom_theme_v1.bin` is a real trained model, not a placeholder. It was trained from crops of the custom Chess.com pieces in the screenshot supplied by the user. Training used 1,000 synthetic affine/contrast variants per class (13,000 examples total), with a 24×24 binary-ink input and a 13-class LinearSVC. The model file is loaded and evaluated directly by `PieceRecognizer.java`.

The source screenshot was run through the Java board detector and Java model loader/classifier: the detector returned a board region around x=38, y=159, size=713 px, and the reconstructed opening FEN was `rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1` with zero low-confidence squares. The reported 100% classification result is on the 64 original squares from that same source screenshot. This is a source-image fit check, **not an independent generalization benchmark**. The model is theme-specific. It is not guaranteed to recognize every Chess.com/Lichess theme, arbitrary fantasy artwork, 3D pieces, or screenshots with heavy animations/occlusion. A different theme needs additional labeled examples and retraining. Low-confidence piece classifications are reported for manual correction.

A static board image does not encode all FEN metadata. The generated FEN defaults to White to move, `-` for en-passant, and `0 1` for counters. The app estimates castling rights from the current king/rook squares, but cannot know whether a king or rook moved earlier and returned. **Verify side-to-move, castling rights, and the position before requesting analysis.**

## Build

1. Open this folder in Android Studio (Android Gradle Plugin 8.9.1; compile SDK 35).
2. Build the `app` debug variant and install it.
3. Grant **Display over other apps** permission.
4. Start the floating overlay.
5. Tap **Capture screen & recognize chessboard** and approve Android's screen-sharing prompt.
6. Switch to the chess app, open the floating bubble and panel, then tap **Capture visible chessboard now**.
7. Reopen the floating panel. The detected FEN is populated automatically. Verify it, set the side to move, and analyze.

Screen capture requires explicit Android consent. Stockfish Online requires internet access and may be rate-limited. The 100–3000 Elo control is an approximate difficulty preset mapped to search depth. The current remote API does not expose a calibrated UCI `UCI_LimitStrength` / `UCI_Elo` control, so the selected number is not a verified engine rating or guarantee of playing strength. This source archive has not been compiled or device-tested in this environment; build and test on the REDMAGIC Astra before relying on it.

## Package

- Application ID: `com.utlover65.chesscheatmobile`
- Version: `0.3.0`
- Minimum Android: API 26
- Target SDK: 35
- Model labels: `. p n b r q k P N B R Q K`
