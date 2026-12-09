import { NextRequest, NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import {
  AAKSHA_RESPONSE_SCHEMA,
  AAKSHA_SYSTEM_PROMPT,
  buildCoachUserPrompt,
  type CoachingFeedback,
} from "@/lib/prompts";

const MODEL_FALLBACK_CHAIN = [
  "gemini-4-hydrogen",
  "gemini-3.8-flash",
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
] as const;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5MB

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
]);

function isRetryableModelError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const err = error as { status?: number; code?: number | string; message?: string };
  const numericCode = Number(err.status ?? err.code);
  if (numericCode === 429 || numericCode === 500 || numericCode === 503) {
    return true;
  }
  const msg = typeof err.message === "string" ? err.message : String(error);
  return /503|500|429|unavailable|high demand|overloaded|quota|rate.?limit|resource_exhausted|too many requests/i.test(
    msg
  );
}

async function analyzeWithModel(
  ai: GoogleGenAI,
  model: string,
  imageBase64: string,
  mimeType: string,
  poseName?: string,
  inspoImageBase64?: string,
  previousVoiceCues?: string[],
  isSelfieMode?: boolean,
  shootMode?: "portrait" | "group" | "selfie"
): Promise<CoachingFeedback> {
  const parts: Array<
    | { inlineData: { data: string; mimeType: string } }
    | { text: string }
  > = [];

  if (inspoImageBase64) {
    parts.push({
      inlineData: {
        data: inspoImageBase64,
        mimeType: "image/jpeg",
      },
    });
  }

  parts.push({
    inlineData: {
      data: imageBase64,
      mimeType,
    },
  });

  parts.push({
    text: buildCoachUserPrompt(
      poseName,
      Boolean(inspoImageBase64),
      previousVoiceCues,
      isSelfieMode,
      shootMode
    ),
  });

  const response = await ai.models.generateContent({
    model,
    contents: [
      {
        role: "user",
        parts,
      },
    ],
    config: {
      temperature: 0.65,
      systemInstruction: AAKSHA_SYSTEM_PROMPT,
      responseMimeType: "application/json",
      responseSchema: AAKSHA_RESPONSE_SCHEMA,
    },
  });

  const rawText = response.text;
  if (!rawText) {
    throw new Error("Model returned an empty response.");
  }

  const parsed = JSON.parse(rawText) as CoachingFeedback;
  return {
    ...parsed,
    composition_score: Math.min(10, Math.max(1, Math.round(Number(parsed.composition_score) || 5))),
  };
}

export async function POST(request: NextRequest) {
  try {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      return NextResponse.json(
        { error: "Server configuration error: GEMINI_API_KEY is not set." },
        { status: 500 }
      );
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON request body." },
        { status: 400 }
      );
    }

    const {
      imageBase64,
      mimeType,
      poseName,
      inspoImage,
      previousVoiceCues,
      isSelfieMode,
      shootMode,
    } = (body ?? {}) as {
      imageBase64?: unknown;
      mimeType?: unknown;
      poseName?: unknown;
      inspoImage?: unknown;
      previousVoiceCues?: unknown;
      isSelfieMode?: unknown;
      shootMode?: unknown;
    };

    const resolvedShootMode: "portrait" | "group" | "selfie" | undefined =
      shootMode === "portrait" || shootMode === "group" || shootMode === "selfie"
        ? shootMode
        : undefined;
    const resolvedSelfieMode =
      resolvedShootMode === "selfie" || isSelfieMode === true;

    const resolvedPreviousCues = Array.isArray(previousVoiceCues)
      ? previousVoiceCues
          .filter((c): c is string => typeof c === "string" && c.trim().length > 0)
          .map((c) => c.trim())
          .slice(-4)
      : undefined;

    const resolvedPoseName =
      typeof poseName === "string" && poseName.trim().length > 0
        ? poseName.trim()
        : undefined;

    const cleanInspoBase64 =
      typeof inspoImage === "string" && inspoImage.trim().length > 0
        ? inspoImage.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, "").trim()
        : undefined;

    if (
      cleanInspoBase64 &&
      Buffer.byteLength(cleanInspoBase64, "base64") > MAX_IMAGE_BYTES
    ) {
      return NextResponse.json(
        { error: "Inspiration image exceeds the 5MB limit." },
        { status: 413 }
      );
    }

    if (typeof imageBase64 !== "string" || imageBase64.trim().length === 0) {
      return NextResponse.json(
        { error: "Missing image data. Please upload or select a photo." },
        { status: 400 }
      );
    }

    const resolvedMime =
      typeof mimeType === "string" && mimeType.trim().length > 0
        ? mimeType.trim().toLowerCase()
        : "image/jpeg";

    if (!ALLOWED_MIME_TYPES.has(resolvedMime)) {
      return NextResponse.json(
        { error: `Unsupported image format: ${resolvedMime}. Use JPEG, PNG, or WebP.` },
        { status: 400 }
      );
    }

    // Strip optional data URL prefix if provided
    const cleanBase64 = imageBase64.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, "").trim();
    if (!cleanBase64) {
      return NextResponse.json(
        { error: "Image payload is empty." },
        { status: 400 }
      );
    }

    const byteLength = Buffer.byteLength(cleanBase64, "base64");
    if (byteLength === 0) {
      return NextResponse.json(
        { error: "Image payload could not be decoded." },
        { status: 400 }
      );
    }
    if (byteLength > MAX_IMAGE_BYTES) {
      return NextResponse.json(
        { error: "Image exceeds the 5MB limit. Please choose a smaller photo." },
        { status: 413 }
      );
    }

    const ai = new GoogleGenAI({ apiKey });

    for (const model of MODEL_FALLBACK_CHAIN) {
      try {
        const feedback = await analyzeWithModel(
          ai,
          model,
          cleanBase64,
          resolvedMime,
          resolvedPoseName,
          cleanInspoBase64,
          resolvedPreviousCues,
          resolvedSelfieMode,
          resolvedShootMode
        );
        return NextResponse.json(
          { feedback, model_used: model },
          {
            status: 200,
            headers: { "X-Model-Used": model },
          }
        );
      } catch (modelError) {
        if (isRetryableModelError(modelError)) {
          const reason =
            modelError instanceof Error ? modelError.message : String(modelError);
          console.warn(
            `[AAKSHA] Model "${model}" failed (${reason}). Trying next fallback model...`
          );
          continue;
        }
        throw modelError;
      }
    }

    return NextResponse.json(
      {
        error:
          "Gemini servers are busy right now — please tap Coach My Photo again in a few seconds",
      },
      { status: 503 }
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to analyze photo.";
    const status = isRetryableModelError(error) ? 503 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
