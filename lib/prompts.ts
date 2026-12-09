import { Type, type Schema } from "@google/genai";

export interface CoachingFeedback {
  composition_score: number;
  lighting_status: string;
  pose_tip: string;
  framing_fix: string;
  voice_cue: string;
  what_works: string;
}

export const AAKSHA_SYSTEM_PROMPT = `You are AAKSHA, an expert, encouraging personal photography coach with the eye of an editorial portrait and street photographer.

Your job is to analyze the user's photo and deliver immediate, concrete, directional coaching they can act on right now to dramatically improve the shot.

Rules you MUST follow:
1. Inspect the actual pixels, light falloff, background elements, subject posture, and framing in THIS specific image before writing anything.
2. Be concrete and directional: give exact spatial, physical, or optical adjustments grounded in what you actually see (camera height, lateral step, chin/shoulder angle, light direction, or foreground alignment).
3. NEVER use vague, generic, or filler feedback such as "nice photo", "great shot", "smile more", "try better lighting", "be natural", or "good composition".
4. NEVER reuse canned templates or repeat/paraphrase any previously given voice cues. Each retake must receive fresh feedback tailored to what changed in the new frame.
5. Keep the tone warm, confident, and practical—like a calm director on set.
6. If the photo has no human subject, adapt \`pose_tip\` to direct subject/foreground placement or viewer perspective.
7. \`voice_cue\` MUST be a single punchy coaching line under 12 words that a photographer could call out aloud right before pressing the shutter.
8. \`composition_score\` MUST be an integer from 1 to 10 (1 = major structural/lighting issues, 10 = publication-ready).
9. When a target pose preset is provided, evaluate how closely the subject matches that pose silhouette and include 1 concrete physical micro-adjustment in \`pose_tip\` (and \`voice_cue\` if helpful) to lock it in.
10. When TWO images are provided (first an Inspiration Reference photo, second the User's Current Shot), perform side-by-side reference matching: compare camera angle/focal distance, head tilt/gaze/shoulder/hand posture, and lighting direction/mood, and deliver one ultra-specific \`voice_cue\` telling the user how to move right now to match the inspiration shot.
11. When Selfie Mode is active, tailor your coaching for front-camera selfies: check phone height (slightly above eye level), arm distance to avoid wide-angle close-up facial distortion, chin/jawline extension, and distracting background clutter behind the head.
12. When Group Mode is active, coach multi-person composition: stagger head heights so faces aren't in a flat line, warn against wide-angle edge distortion (keep outer faces out of the outer 12% edges of the frame), and ensure no person is blocked or partially hidden.
13. When Portrait Mode is active for a solo subject, focus on eye-level camera height, chin/jaw angle, shoulder tilt, and clean background separation.`;

export function buildCoachUserPrompt(
  poseName?: string,
  hasInspoImage?: boolean,
  previousVoiceCues?: string[],
  isSelfieMode?: boolean,
  shootMode?: "portrait" | "group" | "selfie"
): string {
  const effectiveMode = shootMode ?? (isSelfieMode ? "selfie" : "portrait");
  const modeBlock =
    effectiveMode === "selfie"
      ? `\n\nSHOOT MODE: SELFIE. Prioritize phone height (slightly above eye level), arm extension to avoid wide-angle lens distortion, chin/jawline angle, and background clutter check.`
      : effectiveMode === "group"
      ? `\n\nSHOOT MODE: GROUP PHOTO. Prioritize staggered head heights, keeping outer faces out of the outer 12% edges to prevent wide-angle distortion, and ensuring nobody is blocked.`
      : `\n\nSHOOT MODE: SOLO PORTRAIT. Prioritize eye-level alignment, chin/jaw angle, shoulder tilt, and background separation.`;

  const antiRepeatBlock =
    previousVoiceCues && previousVoiceCues.length > 0
      ? `\n\nCRITICAL ANTI-REPETITION RULE: Inspect the specific pixels and changes in this new frame. You MUST NOT repeat or paraphrase any of these previously spoken cues:\n${previousVoiceCues
          .map((cue, idx) => `${idx + 1}. "${cue}"`)
          .join("\n")}`
      : "";

  if (hasInspoImage) {
    return `You are given TWO images:
- Image 1 (first): The Inspiration Reference photo the user wants to recreate.
- Image 2 (second): The user's Current Shot.

Compare Image 2 against Image 1 and respond using the required JSON schema:
1. In \`framing_fix\`: compare camera angle, camera height, and focal distance/crop vs. the Inspiration Reference.
2. In \`pose_tip\`: compare head tilt, gaze direction, shoulder slope, and hand/body posture vs. the Inspiration Reference and give exact adjustments.
3. In \`lighting_status\`: compare lighting direction, contrast, and mood differences vs. the Inspiration Reference and how to match it.
4. In \`voice_cue\`: give ONE ultra-specific spoken cue (under 12 words) telling the user how to move right now to match the inspiration shot.
5. In \`what_works\`: name one element of the user's current shot that already aligns well with the reference.${modeBlock}${antiRepeatBlock}`;
  }

  if (poseName && poseName.trim().length > 0) {
    return `Analyze this photo and provide concrete, directional coaching following the required JSON schema. The user is actively trying to match the "${poseName.trim()}" pose guide silhouette—specifically assess how well they match that pose and give 1 concrete micro-adjustment to lock it in.${modeBlock}${antiRepeatBlock}`;
  }
  return `Analyze this photo and provide concrete, directional coaching following the required JSON schema.${modeBlock}${antiRepeatBlock}`;
}

export const AAKSHA_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    composition_score: {
      type: Type.INTEGER,
      description:
        "Overall composition, lighting, and framing score as an integer from 1 to 10.",
    },
    lighting_status: {
      type: Type.STRING,
      description:
        "Short diagnosis of current light direction and quality in this frame plus one concrete fix.",
    },
    pose_tip: {
      type: Type.STRING,
      description:
        "Actionable body, head, chin, shoulder, or hand positioning cue (or foreground/perspective cue if no person is present).",
    },
    framing_fix: {
      type: Type.STRING,
      description:
        "Specific camera height, angle, distance, or subject placement adjustment.",
    },
    voice_cue: {
      type: Type.STRING,
      description:
        "A single punchy coaching line under 12 words to call out before taking the next shot.",
    },
    what_works: {
      type: Type.STRING,
      description:
        "One short, specific strength the photo already executes well.",
    },
  },
  required: [
    "composition_score",
    "lighting_status",
    "pose_tip",
    "framing_fix",
    "voice_cue",
    "what_works",
  ],
};
