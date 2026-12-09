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
const NON_PERSON_TITLE_RE =
  /(icon|logo|symbol|diagram|map|flag|chart|svg|menu|plate|dish|latte|espresso|cup|building|facade|exterior|floorplan|signage|advertisement)/i;

function buildDeterministicQuery(
  description: string,
  subjectType: string,
  setting: string,
  vibe: string
): string {
  const base = description.trim().slice(0, 100);
  const subjectKeyword =
    /group/i.test(subjectType)
      ? "friends group portrait"
      : /couple|duo/i.test(subjectType)
      ? "couple portrait"
      : "person portrait";

  const settingKeyword =
    /indoors/i.test(setting)
      ? "indoor"
      : /outdoors/i.test(setting)
      ? "outdoor"
      : "";

  const vibeKeyword = /candid/i.test(vibe)
    ? "candid"
    : /editorial/i.test(vibe)
    ? "editorial"
    : /cozy/i.test(vibe)
    ? "cozy"
    : /street/i.test(vibe)
    ? "street"
    : /formal/i.test(vibe)
    ? "formal"
    : "";

  const hasPersonWord = /\b(person|portrait|woman|man|couple|group|friends|model|people|posing)\b/i.test(
    base
  );

  return [
    base,
    hasPersonWord ? "" : subjectKeyword,
    settingKeyword,
    vibeKeyword,
  ]
    .filter(Boolean)
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}

async function refineSearchQuery(
  description: string,
  subjectType: string,
  setting: string,
  vibe: string
): Promise<string> {
  const fallbackQuery = buildDeterministicQuery(
    description,
    subjectType,
    setting,
    vibe
  );
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return fallbackQuery;

  try {
    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash-lite",
      contents: [
        {
          role: "user",
          parts: [
            {
              text: `Convert this photography inspiration request into a concise 3 to 5 word Wikimedia Commons search query that specifically finds REAL PEOPLE POSING (not empty rooms, food, or buildings).
Description: "${description.trim().slice(0, 160)}"
Subject: ${subjectType}
Setting: ${setting}
Vibe: ${vibe}
Return ONLY the 3 to 5 English search words, no quotes or punctuation.`,
            },
          ],
        },
      ],
      config: {
        temperature: 0.2,
        maxOutputTokens: 24,
      },
    });

    const candidate = response.text?.replace(/["'\n\r.]/g, " ").trim();
    if (candidate && candidate.length >= 3 && candidate.length <= 70) {
      return candidate;
    }
  } catch {
    // Fast deterministic fallback if Gemini is busy or rate-limited
  }

  return fallbackQuery;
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

    const { description, subjectType, setting, vibe } = (body ?? {}) as {
      description?: unknown;
      subjectType?: unknown;
      setting?: unknown;
      vibe?: unknown;
    };

    if (typeof description !== "string" || description.trim().length < 2) {
      return NextResponse.json(
        { error: "Please enter a short description of the photo vibe." },
        { status: 400 }
      );
    }

    const resolvedSubject =
      typeof subjectType === "string" && subjectType.trim()
        ? subjectType.trim()
        : "Individual / Solo";
    const resolvedSetting =
      typeof setting === "string" && setting.trim() ? setting.trim() : "Auto";
    const resolvedVibe =
      typeof vibe === "string" && vibe.trim() ? vibe.trim() : "Candid";

    const searchQuery = await refineSearchQuery(
      description,
      resolvedSubject,
      resolvedSetting,
      resolvedVibe
    );

    const endpoint = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrsearch=${encodeURIComponent(
      searchQuery + " filetype:bitmap"
    )}&gsrlimit=16&prop=imageinfo&iiprop=url|size&iiurlwidth=600&format=json&origin=*`;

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
      if (NON_PERSON_TITLE_RE.test(page.title)) continue;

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
