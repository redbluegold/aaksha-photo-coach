export interface ProcessedInspo {
  edgeGhostPngUrl: string;
  inspoPreviewUrl: string;
  inspoBase64: string;
}

const EDGE_MAX_WIDTH = 480;
const INSPO_COACH_MAX_WIDTH = 640;
const INSPO_COACH_QUALITY = 0.7;
const SOBEL_THRESHOLD = 44;

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Failed to decode inspiration image."));
    img.src = src;
  });
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error("Could not read inspiration file."));
      }
    };
    reader.onerror = () => reject(new Error("Error reading inspiration file."));
    reader.readAsDataURL(file);
  });
}

/**
 * Converts an image source (data URL or same-origin URL) into:
 * 1. A transparent PNG data URL with glowing cyan (#22d3ee) Sobel edge contours
 * 2. A compressed JPEG (max 640px, 0.7 quality) base64 string for Gemini reference matching
 */
export async function generateEdgeGhost(src: string): Promise<ProcessedInspo> {
  const img = await loadImage(src);

  // 1. Edge-Ghost PNG at max 480px width
  const edgeScale =
    img.naturalWidth > EDGE_MAX_WIDTH ? EDGE_MAX_WIDTH / img.naturalWidth : 1;
  const w = Math.max(3, Math.round(img.naturalWidth * edgeScale));
  const h = Math.max(3, Math.round(img.naturalHeight * edgeScale));

  const edgeCanvas = document.createElement("canvas");
  edgeCanvas.width = w;
  edgeCanvas.height = h;
  const edgeCtx = edgeCanvas.getContext("2d");
  if (!edgeCtx) {
    throw new Error("Could not initialize canvas for edge extraction.");
  }

  edgeCtx.drawImage(img, 0, 0, w, h);
  const srcData = edgeCtx.getImageData(0, 0, w, h);
  const pixels = srcData.data;

  // Grayscale luminance buffer
  const gray = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const idx = i * 4;
    gray[i] =
      0.299 * pixels[idx] + 0.587 * pixels[idx + 1] + 0.114 * pixels[idx + 2];
  }

  const outData = edgeCtx.createImageData(w, h);
  const out = outData.data;

  // Sobel edge magnitude thresholding -> glowing cyan (#22d3ee) on transparent background
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const tl = gray[(y - 1) * w + (x - 1)];
      const tc = gray[(y - 1) * w + x];
      const tr = gray[(y - 1) * w + (x + 1)];
      const ml = gray[y * w + (x - 1)];
      const mr = gray[y * w + (x + 1)];
      const bl = gray[(y + 1) * w + (x - 1)];
      const bc = gray[(y + 1) * w + x];
      const br = gray[(y + 1) * w + (x + 1)];

      const gx = -tl + tr - 2 * ml + 2 * mr - bl + br;
      const gy = -tl - 2 * tc - tr + bl + 2 * bc + br;
      const mag = Math.sqrt(gx * gx + gy * gy);

      const outIdx = (y * w + x) * 4;
      if (mag > SOBEL_THRESHOLD) {
        const alpha = Math.min(255, Math.round((mag - SOBEL_THRESHOLD) * 3.0));
        out[outIdx] = 34; // #22
        out[outIdx + 1] = 211; // #d3
        out[outIdx + 2] = 238; // #ee
        out[outIdx + 3] = alpha;
      } else {
        out[outIdx + 3] = 0;
      }
    }
  }

  edgeCtx.putImageData(outData, 0, 0);
  const edgeGhostPngUrl = edgeCanvas.toDataURL("image/png");

  // 2. Compressed JPEG (max 640px, quality 0.7) for /api/coach
  const coachScale =
    img.naturalWidth > INSPO_COACH_MAX_WIDTH
      ? INSPO_COACH_MAX_WIDTH / img.naturalWidth
      : 1;
  const cw = Math.round(img.naturalWidth * coachScale);
  const ch = Math.round(img.naturalHeight * coachScale);

  const coachCanvas = document.createElement("canvas");
  coachCanvas.width = cw;
  coachCanvas.height = ch;
  const coachCtx = coachCanvas.getContext("2d");
  if (!coachCtx) {
    throw new Error("Could not initialize canvas for inspiration compression.");
  }
  coachCtx.drawImage(img, 0, 0, cw, ch);
  const inspoPreviewUrl = coachCanvas.toDataURL("image/jpeg", INSPO_COACH_QUALITY);
  const inspoBase64 = inspoPreviewUrl.split(",")[1] ?? "";

  return {
    edgeGhostPngUrl,
    inspoPreviewUrl,
    inspoBase64,
  };
}

export async function processInspoPhoto(file: File): Promise<ProcessedInspo> {
  const rawUrl = await readFileAsDataUrl(file);
  return generateEdgeGhost(rawUrl);
}
