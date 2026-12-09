export type ShootMode = "portrait" | "group" | "selfie";

export interface SubjectBounds {
  centerX: number; // 0..1 normalized
  centerY: number; // 0..1 normalized
  widthRatio: number; // 0..1
  heightRatio: number; // 0..1
  detected: boolean;
}

export interface GhostTransformState {
  txPercent: number; // CSS translateX percentage
  tyPercent: number; // CSS translateY percentage
  scale: number; // clamped 0.65..1.45
  nudge: string | null;
}

interface DetectedFaceBox {
  boundingBox: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
}

interface FaceDetectorLike {
  detect(image: HTMLCanvasElement): Promise<DetectedFaceBox[]>;
}

const SAMPLE_SIZE = 96;
const LERP_FACTOR = 0.22;
const MIN_SCALE = 0.65;
const MAX_SCALE = 1.45;

function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function getFaceDetector(): FaceDetectorLike | null {
  if (typeof window === "undefined") return null;
  const ctor = (
    window as unknown as {
      FaceDetector?: new (opts?: {
        maxDetectedFaces?: number;
        fastMode?: boolean;
      }) => FaceDetectorLike;
    }
  ).FaceDetector;
  if (!ctor) return null;
  try {
    return new ctor({ maxDetectedFaces: 6, fastMode: true });
  } catch {
    return null;
  }
}

let cachedDetector: FaceDetectorLike | null | undefined;

/**
 * Estimates subject or group bounding box on a 96x96 offscreen canvas
 * using FaceDetector (when supported) + YCbCr skin-tone & contrast fallback.
 */
export async function detectSubjectBounds(
  video: HTMLVideoElement,
  canvas: HTMLCanvasElement,
  shootMode: ShootMode
): Promise<SubjectBounds> {
  if (video.videoWidth === 0 || video.videoHeight === 0) {
    return {
      centerX: 0.5,
      centerY: 0.5,
      widthRatio: 0.35,
      heightRatio: 0.45,
      detected: false,
    };
  }

  canvas.width = SAMPLE_SIZE;
  canvas.height = SAMPLE_SIZE;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) {
    return {
      centerX: 0.5,
      centerY: 0.5,
      widthRatio: 0.35,
      heightRatio: 0.45,
      detected: false,
    };
  }

  ctx.drawImage(video, 0, 0, SAMPLE_SIZE, SAMPLE_SIZE);

  // 1. Try native FaceDetector first if available
  if (cachedDetector === undefined) {
    cachedDetector = getFaceDetector();
  }
  if (cachedDetector) {
    try {
      const faces = await cachedDetector.detect(canvas);
      if (faces.length > 0) {
        let minX = SAMPLE_SIZE;
        let minY = SAMPLE_SIZE;
        let maxX = 0;
        let maxY = 0;

        const targetFaces =
          shootMode === "group" ? faces : [faces[0]];

        for (const f of targetFaces) {
          const b = f.boundingBox;
          minX = Math.min(minX, b.x);
          minY = Math.min(minY, b.y);
          maxX = Math.max(maxX, b.x + b.width);
          maxY = Math.max(maxY, b.y + b.height);
        }

        const widthRatio = clamp((maxX - minX) / SAMPLE_SIZE, 0.08, 0.95);
        const heightRatio = clamp((maxY - minY) / SAMPLE_SIZE, 0.08, 0.95);
        return {
          centerX: clamp((minX + maxX) / 2 / SAMPLE_SIZE, 0.05, 0.95),
          centerY: clamp((minY + maxY) / 2 / SAMPLE_SIZE, 0.05, 0.95),
          widthRatio,
          heightRatio,
          detected: true,
        };
      }
    } catch {
      // Fall through to YCbCr skin-tone + foreground contrast estimator
    }
  }

  // 2. Fast YCbCr skin-tone + center-weighted foreground estimator
  const imgData = ctx.getImageData(0, 0, SAMPLE_SIZE, SAMPLE_SIZE).data;
  let count = 0;
  let sumX = 0;
  let sumY = 0;
  let minX = SAMPLE_SIZE;
  let minY = SAMPLE_SIZE;
  let maxX = 0;
  let maxY = 0;

  for (let y = 4; y < SAMPLE_SIZE - 4; y += 2) {
    for (let x = 4; x < SAMPLE_SIZE - 4; x += 2) {
      const idx = (y * SAMPLE_SIZE + x) * 4;
      const r = imgData[idx];
      const g = imgData[idx + 1];
      const b = imgData[idx + 2];

      const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
      const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;

      const isSkin =
        luma > 45 &&
        luma < 245 &&
        cb >= 77 &&
        cb <= 127 &&
        cr >= 133 &&
        cr <= 173;

      if (isSkin) {
        count++;
        sumX += x;
        sumY += y;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (count >= 10) {
    const centerX = sumX / count / SAMPLE_SIZE;
    const centerY = sumY / count / SAMPLE_SIZE;
    const widthRatio = clamp((maxX - minX) / SAMPLE_SIZE, 0.12, 0.9);
    const heightRatio = clamp((maxY - minY) / SAMPLE_SIZE, 0.12, 0.9);
    return {
      centerX: clamp(centerX, 0.1, 0.9),
      centerY: clamp(centerY, 0.1, 0.9),
      widthRatio,
      heightRatio,
      detected: true,
    };
  }

  return {
    centerX: 0.5,
    centerY: 0.45,
    widthRatio: 0.35,
    heightRatio: 0.45,
    detected: false,
  };
}

/**
 * Smoothly interpolates the ghost overlay transform and produces
 * a lightweight framing nudge when subject clipping or extreme distance is detected.
 */
export function stepGhostTransform(
  prev: GhostTransformState,
  bounds: SubjectBounds,
  shootMode: ShootMode,
  isMirroredPreview: boolean
): GhostTransformState {
  if (!bounds.detected) {
    return {
      txPercent: lerp(prev.txPercent, 0, LERP_FACTOR),
      tyPercent: lerp(prev.tyPercent, 0, LERP_FACTOR),
      scale: lerp(prev.scale, 1, LERP_FACTOR),
      nudge: null,
    };
  }

  const displayCenterX = isMirroredPreview ? 1 - bounds.centerX : bounds.centerX;
  const targetTx = clamp((displayCenterX - 0.5) * 48, -22, 22);
  // Ghost head/face sits slightly above center (~0.35)
  const targetTy = clamp((bounds.centerY - 0.36) * 42, -18, 18);

  const referenceSize = shootMode === "group" ? 0.52 : 0.28;
  const rawScale = bounds.widthRatio / referenceSize;
  const targetScale = clamp(rawScale, MIN_SCALE, MAX_SCALE);

  let nudge: string | null = null;
  if (bounds.widthRatio > (shootMode === "group" ? 0.82 : 0.62)) {
    nudge = "Step back slightly to fit the frame";
  } else if (bounds.widthRatio < (shootMode === "group" ? 0.24 : 0.13)) {
    nudge = "Move closer to fill the frame";
  } else if (displayCenterX < 0.22) {
    nudge = "Shift slightly left to center";
  } else if (displayCenterX > 0.78) {
    nudge = "Shift slightly right to center";
  }

  return {
    txPercent: lerp(prev.txPercent, targetTx, LERP_FACTOR),
    tyPercent: lerp(prev.tyPercent, targetTy, LERP_FACTOR),
    scale: lerp(prev.scale, targetScale, LERP_FACTOR),
    nudge,
  };
}
