# MODEL_CARD — ChessVision AI Piece Recognition Model

## Model Overview

| Attribute | Value |
|-----------|-------|
| Model name | ChessVision Piece Recognition |
| Format | ONNX (to be provided as `assets/models/chess_pieces.onnx`) |
| Framework | PyTorch → ONNX export (recommended opset 17) |
| Task | Image classification (13 classes) |
| Input | 224×224×3 RGB, normalized to [0,1], CHW Float32 |
| Output | 13 logits → softmax probabilities |
| Target device | ARM64-v8a (REDMAGIC Astra tablet) |
| Runtime | ONNX Runtime for Android |

## Class Mapping (13 classes)

| Index | Label | Piece Key | FEN Char |
|-------|-------|-----------|----------|
| 0 | empty | null | (empty) |
| 1 | white_pawn | WP | P |
| 2 | white_knight | WN | N |
| 3 | white_bishop | WB | B |
| 4 | white_rook | WR | R |
| 5 | white_queen | WQ | Q |
| 6 | white_king | WK | K |
| 7 | black_pawn | BP | p |
| 8 | black_knight | BN | n |
| 9 | black_bishop | BB | b |
| 10 | black_rook | BR | r |
| 11 | black_queen | BQ | q |
| 12 | black_king | BK | k |

## Preprocessing Configuration

```
Input tensor shape: [1, 3, 224, 224] (NCHW)
Data type: float32
Normalization: pixel / 255.0 (range [0, 1])
Color space: RGB
Resize: bilinear interpolation to 224×224
Layout: Channel-Height-Width (CHW)
```

Implemented in `src/recognition.js` — `preprocessSquare()`.

## Training Pipeline (to be implemented)

The model has **not been trained** in this build. The following pipeline is recommended:

1. **Data collection:** Chess piece images from multiple sources:
   - Synthetic piece renders (various fonts, sizes, colors)
   - Photos of physical boards (various lighting, angles, resolutions)
   - Public domain chess piece datasets

2. **Data augmentation:** Rotation, scaling, brightness/contrast, noise, blur

3. **Model architecture:** Lightweight CNN (e.g., MobileNetV3-Small or EfficientNet-Lite0)
   - Input: 224×224×3
   - Output: 13 classes
   - Optimized for mobile inference (<10ms on ARM64)

4. **Training:** Cross-entropy loss, Adam optimizer, learning rate scheduling

5. **Export:** PyTorch → ONNX (opset 17), quantize to INT8 for mobile

6. **Validation:** Hold-out test set, per-class precision/recall

## Metrics (to be measured after training)

| Metric | Target | Status |
|--------|--------|--------|
| Overall accuracy | >95% | Not measured |
| Per-class precision | >90% | Not measured |
| Per-class recall | >90% | Not measured |
| Inference latency (ARM64) | <15ms | Not measured |
| Model size | <10MB | Not measured |

## Limitations

1. **No trained model file included** — `assets/models/chess_pieces.onnx` does not exist yet
2. **No training data** — no dataset collected or curated
3. **No training code** — training pipeline not implemented
4. **No accuracy metrics** — model has never been trained or evaluated
5. **Recognition is a stub** — `recognizeBoard()` returns all-empty results with zero confidence
6. **Uncertainty threshold** — set at 60% (configurable), but no real confidence values exist

## Recommendations

To make recognition functional:

1. Obtain or create a training dataset of chess piece images
2. Train a MobileNetV3/EfficientNet-Lite model for 13-class classification
3. Export to ONNX and place at `android/app/src/main/assets/models/chess_pieces.onnx`
4. Add ONNX Runtime Android dependency to `app/build.gradle`
5. Implement native inference bridge (Kotlin + ONNX Runtime API)
6. Replace the `recognizeBoard()` stub with real inference calls
