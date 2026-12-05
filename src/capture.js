/**
 * ChessVision AI — Image capture & import module
 * Handles screenshot capture (via Capacitor plugins) and local file import.
 */

import { Camera } from '@capacitor/camera';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Screenshot } from '@capawesome/capacitor-screenshot';
import { ScreenRecorder } from '@capgo/capacitor-screen-recorder';

/** Capture a photo of the board using the device camera. */
export async function capturePhoto() {
  try {
    const result = await Camera.getPhoto({
      quality: 90,
      allowEditing: false,
      resultType: 'uri',
      source: 'camera'
    });
    return { success: true, uri: result.webPath, type: 'camera' };
  } catch (err) {
    return { success: false, error: err.message || 'Camera capture failed' };
  }
}

/** Pick an image from local storage (gallery/files). */
export async function pickImage() {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = async (e) => {
      const file = e.target.files[0];
      if (!file) return resolve({ success: false, error: 'No file selected' });
      try {
        const dataUrl = await readFileAsDataUrl(file);
        resolve({ success: true, uri: dataUrl, type: 'file', file });
      } catch (err) {
        resolve({ success: false, error: err.message || 'Failed to read file' });
      }
    };
    input.click();
  });
}

/** Read a File as a data URL. */
function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

/** Save an image (base64 or blob) to app documents directory. */
export async function saveImage(data, filename) {
  try {
    await Filesystem.writeFile({
      path: `${filename}`,
      data,
      directory: Directory.Documents
    });
    return { success: true };
  } catch (err) {
    return { success: false, error: err.message || 'Failed to save image' };
  }
}

/** Check if the native Screenshot plugin is available. */
export function isScreenCaptureAvailable() {
  return typeof Screenshot !== 'undefined' && typeof Screenshot.take === 'function';
}

/**
 * Capture a screenshot of the current screen using the native
 * @capawesome/capacitor-screenshot plugin (MediaProjection-based on Android).
 * Returns { uri } — a file path on Android/iOS, or a data URI on Web.
 */
export async function captureScreen() {
  try {
    const { uri } = await Screenshot.take();
    if (!uri) {
      return { success: false, error: 'Screenshot plugin returned no URI' };
    }
    return { success: true, uri, type: 'screen' };
  } catch (err) {
    return { success: false, error: err.message || 'Screen capture failed' };
  }
}

/**
 * Capture the whole device screen (including OTHER apps) using MediaProjection
 * via @capgo/capacitor-screen-recorder. Records a short clip, then extracts a
 * single frame as a data URL for recognition.
 */
export function isOtherAppCaptureAvailable() {
  return typeof ScreenRecorder !== 'undefined' && typeof ScreenRecorder.start === 'function';
}

export async function captureOtherAppScreen(recordMs = 1200) {
  if (!isOtherAppCaptureAvailable()) {
    return { success: false, error: 'Screen recorder plugin not available (native build only).' };
  }
  try {
    // Start recording (triggers MediaProjection consent prompt on Android)
    await ScreenRecorder.start({ recordAudio: false });
    // Let it record a moment so a frame is captured
    await new Promise(r => setTimeout(r, recordMs));
    const { videoUrl } = await ScreenRecorder.stop();

    // Extract a single frame from the recording
    const frame = await extractVideoFrame(videoUrl);
    if (!frame) {
      return { success: false, error: 'Could not extract frame from screen recording.' };
    }
    return { success: true, uri: frame, type: 'screen-other' };
  } catch (err) {
    return { success: false, error: err.message || 'Screen capture failed' };
  }
}

/** Load a video, seek to a frame, and return it as a data URL. */
function extractVideoFrame(videoUrl) {
  return new Promise((resolve) => {
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.crossOrigin = 'anonymous';
    video.onloadeddata = () => {
      try {
        video.currentTime = Math.min(0.1, Math.max(0, video.duration - 0.1));
      } catch { /* ignore seeking errors */ }
    };
    video.onseeked = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(video, 0, 0);
        resolve(canvas.toDataURL('image/jpeg', 0.9));
      } catch (e) {
        resolve(null);
      }
    };
    video.onerror = () => resolve(null);
    video.src = videoUrl;
  });
}

/** Continuous capture controller. */
let continuousIntervalId = null;
let continuousCallback = null;

/** Start continuous screen capture at the given interval (ms). */
export function startContinuousCapture(intervalMs, callback, captureFn) {
  stopContinuousCapture();
  continuousCallback = callback;
  const capture = captureFn || captureScreen;
  continuousIntervalId = setInterval(async () => {
    if (!continuousCallback) return;
    const result = await capture();
    if (result.success) {
      continuousCallback(result);
    }
  }, intervalMs);
  return { success: true, interval: intervalMs };
}

/** Stop continuous capture. */
export function stopContinuousCapture() {
  if (continuousIntervalId !== null) {
    clearInterval(continuousIntervalId);
    continuousIntervalId = null;
  }
  continuousCallback = null;
  return { success: true };
}

/** Check if continuous capture is currently running. */
export function isContinuousRunning() {
  return continuousIntervalId !== null;
}
