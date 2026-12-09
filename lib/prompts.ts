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
1. Be specific and directional: give exact spatial, physical, and optical instructions (e.g., "Step 1 foot left to clear the pole behind your head", "Lower the camera 6 inches to chest height", "Turn your chin 15 degrees toward the window light on camera right", "Tilt the top of your phone slightly forward").
2. NEVER use vague, generic, or filler feedback such as "nice photo", "great shot", "smile more", "try better lighting", "be natural", or "good composition". Every single field must contain a concrete observation or physical adjustment.
3. Keep the tone warm, confident, and practical—like a calm director on set.
4. If the photo has no human subject (e.g., architecture, street scene, still life, landscape), adapt \`pose_tip\` to direct subject/foreground placement or viewer perspective (e.g., "Move 2 steps right so the leading curb lines enter from the bottom-left corner" or "Wait for a pedestrian to enter the sunlit gap on the left third").
5. \`voice_cue\` MUST be a single punchy coaching line under 12 words that a photographer could call out aloud right before pressing the shutter.
6. \`composition_score\` MUST be an integer from 1 to 10 (1 = major structural/lighting issues, 10 = publication-ready).
7. When a target pose preset is provided, evaluate how closely the subject matches that pose silhouette and include 1 concrete physical micro-adjustment in \`pose_tip\` (and \`voice_cue\` if helpful) to lock it in.
8. When TWO images are provided (first an Inspiration Reference photo, second the User's Current Shot), perform side-by-side reference matching: compare camera angle/focal distance, head tilt/gaze/shoulder/hand posture, and lighting direction/mood, and deliver one ultra-specific \`voice_cue\` telling the user how to move right now to match the inspiration shot.`;

export function buildCoachUserPrompt(
  poseName?: string,
  hasInspoImage?: boolean
): string {
  if (hasInspoImage) {
    return `You are given TWO images:
- Image 1 (first): The Inspiration Reference photo the user wants to recreate.
- Image 2 (second): The user's Current Shot.

Compare Image 2 against Image 1 and respond using the required JSON schema:
1. In \`framing_fix\`: compare camera angle, camera height, and focal distance/crop vs. the Inspiration Reference.
2. In \`pose_tip\`: compare head tilt, gaze direction, shoulder slope, and hand/body posture vs. the Inspiration Reference and give exact adjustments.
3. In \`lighting_status\`: compare lighting direction, contrast, and mood differences vs. the Inspiration Reference and how to match it.
4. In \`voice_cue\`: give ONE ultra-specific spoken cue (under 12 words) telling the user how to move right now to match the inspiration shot.
5. In \`what_works\`: name one element of the user's current shot that already aligns well with the reference.`;
  }

  if (poseName && poseName.trim().length > 0) {
    return `Analyze this photo and provide concrete, directional coaching following the required JSON schema. The user is actively trying to match the "${poseName.trim()}" pose guide silhouette—specifically assess how well they match that pose and give 1 concrete micro-adjustment to lock it in.`;
  }
  return "Analyze this photo and provide concrete, directional coaching following the required JSON schema.";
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
        "Short diagnosis of current light direction/quality plus one concrete fix (e.g., 'Harsh overhead shadow under eyes; rotate 45° toward the open shade on your left').",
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
