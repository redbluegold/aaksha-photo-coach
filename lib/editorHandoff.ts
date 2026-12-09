function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not load image for export."));
    img.src = src;
  });
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  type: string,
  quality?: number
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), type, quality);
  });
}

export function canShareFilesInBrowser(): boolean {
  if (typeof navigator === "undefined") return false;
  if (typeof navigator.canShare !== "function") return false;
  try {
    const testFile = new File(["x"], "test.jpg", { type: "image/jpeg" });
    return navigator.canShare({ files: [testFile] });
  } catch {
    return false;
  }
}

export async function openInExternalEditor(
  imageSrc: string,
  editorUrl: string
): Promise<string> {
  // Open target editor tab immediately on user gesture to avoid popup blockers
  window.open(editorUrl, "_blank", "noopener,noreferrer");

  const img = await loadImageElement(imageSrc);
  const canvas = document.createElement("canvas");
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Could not initialize export canvas.");
  }
  ctx.drawImage(img, 0, 0);

  const jpegBlob = await canvasToBlob(canvas, "image/jpeg", 0.92);
  if (jpegBlob) {
    const url = URL.createObjectURL(jpegBlob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `aaksha-edit-${Date.now()}.jpg`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  let copiedToClipboard = false;
  try {
    if (
      typeof ClipboardItem !== "undefined" &&
      navigator.clipboard &&
      typeof navigator.clipboard.write === "function"
    ) {
      const pngBlob = await canvasToBlob(canvas, "image/png");
      if (pngBlob) {
        await navigator.clipboard.write([
          new ClipboardItem({ "image/png": pngBlob }),
        ]);
        copiedToClipboard = true;
      }
    }
  } catch {
    // Clipboard image write not supported in this browser
  }

  return copiedToClipboard
    ? "Photo saved & copied! Drop or paste (Ctrl+V) it into the editor tab."
    : "Photo saved! Drop it into the editor tab.";
}

export async function shareToMobileEditorApp(imageSrc: string): Promise<boolean> {
  const img = await loadImageElement(imageSrc);
  const canvas = document.createElement("canvas");
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const ctx = canvas.getContext("2d");
  if (!ctx) return false;
  ctx.drawImage(img, 0, 0);

  const blob = await canvasToBlob(canvas, "image/jpeg", 0.92);
  if (!blob) return false;

  const file = new File([blob], `aaksha-edit-${Date.now()}.jpg`, {
    type: "image/jpeg",
  });

  if (
    typeof navigator !== "undefined" &&
    typeof navigator.canShare === "function" &&
    navigator.canShare({ files: [file] }) &&
    typeof navigator.share === "function"
  ) {
    await navigator.share({
      files: [file],
      title: "Edit AAKSHA Photo",
    });
    return true;
  }

  return false;
}
