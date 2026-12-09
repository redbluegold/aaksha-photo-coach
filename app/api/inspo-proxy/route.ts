import { NextRequest, NextResponse } from "next/server";

const ALLOWED_PREFIX = "https://upload.wikimedia.org/";

export async function GET(request: NextRequest) {
  try {
    const targetUrl = request.nextUrl.searchParams.get("url")?.trim();
    if (!targetUrl || !targetUrl.startsWith(ALLOWED_PREFIX)) {
      return NextResponse.json(
        { error: "Invalid or unsupported image URL." },
        { status: 400 }
      );
    }

    const imageRes = await fetch(targetUrl, {
      headers: {
        "User-Agent":
          "AAKSHA-PhotoCoach/1.0 (https://aaksha-photo-coach.vercel.app)",
      },
      cache: "no-store",
    });

    if (!imageRes.ok) {
      return NextResponse.json(
        { error: "Unable to fetch inspiration image." },
        { status: 502 }
      );
    }

    const contentType = imageRes.headers.get("content-type") ?? "image/jpeg";
    const mimeType = contentType.split(";")[0].trim() || "image/jpeg";
    if (!mimeType.startsWith("image/")) {
      return NextResponse.json(
        { error: "Proxied resource is not a valid image." },
        { status: 400 }
      );
    }

    const arrayBuffer = await imageRes.arrayBuffer();
    const base64 = Buffer.from(arrayBuffer).toString("base64");
    const dataUrl = `data:${mimeType};base64,${base64}`;

    return NextResponse.json({ dataUrl }, { status: 200 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to proxy image.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
