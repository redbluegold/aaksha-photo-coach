import { NextRequest, NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";

export interface InspoSearchResult {
  id: string;
  title: string;
  thumbUrl: string;
}

interface WikimediaImageInfo {
  thumburl?: string;
  url?: string;
  mime?: string;
}

interface WikimediaPage {
  pageid: number;
  title: string;
  imageinfo?: WikimediaImageInfo[];
}

const VALID_IMAGE_EXT_RE = /\.(jpe?g|png|webp)(\?|$)/i;
const ICON_OR_GRAPHIC_RE = /(icon|logo|symbol|diagram|map|flag|chart|svg)/i;

async function refineSearchQuery(description: string): Promise<string> {
  const cleaned = description.trim().slice(0, 200);
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return cleaned;

  try {
    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash-lite",
      contents: [
        {
          role: "user",
          parts: [
            {
              text: `Convert this photography inspiration description into a concise 2 to 4 word Wikimedia Commons photo search query (no quotes, no punctuation, English words only): "${cleaned}"`,
            },
          ],
        },
      ],
      config: {
        temperature: 0.2,
        maxOutputTokens: 20,
      },
    });

    const candidate = response.text?.replace(/["'\n\r.]/g, " ").trim();
    if (candidate && candidate.length >= 2 && candidate.length <= 60) {
      return candidate;
    }
  } catch {
    // Fast fallback to raw user text if Gemini is busy or rate-limited
  }

  return cleaned;
}

export async function POST(request: NextRequest) {
  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON request body." },
        { status: 400 }
      );
    }

    const { description } = (body ?? {}) as { description?: unknown };
    if (typeof description !== "string" || description.trim().length < 2) {
      return NextResponse.json(
        { error: "Please enter a short description of the photo vibe." },
        { status: 400 }
      );
    }

    const searchQuery = await refineSearchQuery(description);
    const endpoint = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrsearch=${encodeURIComponent(
      searchQuery + " filetype:bitmap"
    )}&gsrlimit=12&prop=imageinfo&iiprop=url|size&iiurlwidth=600&format=json&origin=*`;

    const wikiRes = await fetch(endpoint, {
      headers: {
        "User-Agent":
          "AAKSHA-PhotoCoach/1.0 (https://aaksha-photo-coach.vercel.app)",
      },
      cache: "no-store",
    });

    if (!wikiRes.ok) {
      return NextResponse.json(
        { error: "Inspiration search service returned an error." },
        { status: 502 }
      );
    }

    const wikiData = (await wikiRes.json()) as {
      query?: { pages?: Record<string, WikimediaPage> };
    };

    const pages = Object.values(wikiData.query?.pages ?? {});
    const results: InspoSearchResult[] = [];

    for (const page of pages) {
      const info = page.imageinfo?.[0];
      const thumbUrl = info?.thumburl;
      if (!thumbUrl) continue;
      if (!VALID_IMAGE_EXT_RE.test(thumbUrl)) continue;
      if (ICON_OR_GRAPHIC_RE.test(page.title)) continue;

      const cleanTitle = page.title
        .replace(/^File:/i, "")
        .replace(/\.[a-z0-9]+$/i, "")
        .replace(/_/g, " ");

      results.push({
        id: String(page.pageid),
        title: cleanTitle,
        thumbUrl,
      });

      if (results.length >= 8) break;
    }

    return NextResponse.json(
      { query: searchQuery, results },
      { status: 200 }
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to search inspiration.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
