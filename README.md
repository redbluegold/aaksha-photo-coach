# AAKSHA – AI Personal Photography Coach

- **Live Demo:** [https://aaksha-photo-coach.vercel.app](https://aaksha-photo-coach.vercel.app)
- **GitHub Repository:** [https://github.com/redbluegold/aaksha-photo-coach](https://github.com/redbluegold/aaksha-photo-coach)

**AAKSHA** turns any smartphone or laptop browser into an on-set photography director. Instead of vague post-hoc edits, it provides **real-time optical reticle alignment, Sobel edge-ghost overlays, hands-free spoken cues, and structured Gemini Vision critique**—all processed strictly in memory with zero database or disk storage.

---

## Problem → Feature Mapping

| Rubric Requirement | Implementation Summary | Exact Source File(s) |
|---|---|---|
| **1. AI Photography Guidance** | Concrete, directional coaching via `@google/genai` with strict JSON schema (`composition_score`, `lighting_status`, `pose_tip`, `framing_fix`, `voice_cue`, `what_works`) and 4-model fallback (`gemini-4-hydrogen` → `gemini-3.8-flash` → `gemini-3.5-flash-lite` → `gemini-3.1-flash-lite`). | [lib/prompts.ts](lib/prompts.ts), [app/api/coach/route.ts](app/api/coach/route.ts) |
| **2. Pose Recommendations** | 16 anatomical wireframe reticles across `Portrait`, `Street`, `Seated`, `Creative`, and `Group` categories, plus custom Sobel edge-ghost extraction from uploaded or searched inspiration photos. | [lib/poses.ts](lib/poses.ts), [lib/edgeGhost.ts](lib/edgeGhost.ts), [app/api/inspo-search/route.ts](app/api/inspo-search/route.ts) |
| **3. Composition & Framing** | Toggleable `3×3` Rule-of-Thirds grid, eye-level & shoulder-slope alignment guides, 16px EVF corner brackets, and real-time subject/group auto-fitting (`FaceDetector` + YCbCr bounds with `lerp` smoothing). | [lib/subjectTracker.ts](lib/subjectTracker.ts), [components/CameraViewfinder.tsx](components/CameraViewfinder.tsx) |
| **4. Lighting Analysis** | Dedicated `lighting_status` diagnosis + directional fix (and side-by-side lighting mood comparison when an inspiration reference is active). | [lib/prompts.ts](lib/prompts.ts), [app/page.tsx](app/page.tsx) |
| **5. Real-Time Assistance** | Live `getUserMedia` viewfinder with `PORTRAIT` \| `GROUP` \| `SELFIE` modes, **Auto 12s** coaching loop, instant framing nudges, and hands-free `window.speechSynthesis` voice cues. | [components/CameraViewfinder.tsx](components/CameraViewfinder.tsx), [lib/subjectTracker.ts](lib/subjectTracker.ts) |
| **6. Personalized Suggestions** | Context-aware inspiration search (`Who`, `Where`, `Vibe` synced to shoot mode), dual-image reference matching (`inspoImage`), anti-repetition voice cue memory (`previousVoiceCues`), and Selfie/Group-specific prompts. | [app/api/inspo-search/route.ts](app/api/inspo-search/route.ts), [app/api/inspo-proxy/route.ts](app/api/inspo-proxy/route.ts), [lib/prompts.ts](lib/prompts.ts) |
| **7. User-Friendly Interface** | Matte hardware EVF UI (`#0A0A0B` / `#F59E0B`), concentric mechanical shutter with 3s timer & Web Audio click, full-screen camera mode, Before/After comparison slider, 1-tap Mobile Share, external editor handoff (`Edit.photo` / `Photopea`), and session impact rating. | [app/page.tsx](app/page.tsx), [components/FeedbackCard.tsx](components/FeedbackCard.tsx), [components/PolishShotBar.tsx](components/PolishShotBar.tsx) |
| **8. Privacy Controls** | Zero-storage in-memory processing, clickable `IN-MEMORY • LOCAL` Privacy Shield popover, and explicit hardware track teardown (`stream.getTracks().forEach(t => t.stop())`). | [app/page.tsx](app/page.tsx), [components/CameraViewfinder.tsx](components/CameraViewfinder.tsx), [app/api/coach/route.ts](app/api/coach/route.ts) |

---

## Architecture Flow

```text
+-------------------------------------------------------------------+
|  Client Browser (Next.js App Router)                              |
|                                                                   |
|  [Live Camera / Upload / Inspo Search]                            |
|     ├── <canvas> Compression (max 640–800px JPEG, <= 5MB)         |
|     ├── lib/edgeGhost.ts (Sobel Edge-Ghost PNG, no CORS taint)    |
|     └── lib/subjectTracker.ts (96x96 FaceDetector/YCbCr Auto-Fit) |
+---------------------------------+---------------------------------+
                                  | POST /api/coach
                                  | { imageBase64, mimeType, poseName,
                                  |   inspoImage, shootMode, previousVoiceCues }
                                  v
+-------------------------------------------------------------------+
|  Serverless Route (app/api/coach/route.ts) — Strictly In-Memory   |
|                                                                   |
|  @google/genai (temperature: 0.65, responseMimeType: app/json)    |
|  Fallback Chain on 429 / 500 / 503 / UNAVAILABLE:                 |
|    1. gemini-4-hydrogen                                           |
|    2. gemini-3.8-flash                                            |
|    3. gemini-3.5-flash-lite                                       |
|    4. gemini-3.1-flash-lite                                       |
+---------------------------------+---------------------------------+
                                  | Strict JSON Schema Response
                                  v
+-------------------------------------------------------------------+
|  Optical EVF & Swiss Editorial Critique Sheet                     |
|    ├── Viewfinder: Optical Reticle + Director's Cue + Speech API  |
|    ├── Right Panel: 08/10 Score + 2x2 Hairline Critique Grid      |
|    └── Session Filmstrip: 5-Shot Memory + Before/After Slider     |
+-------------------------------------------------------------------+
```

---

## Prompt Engineering & Reliability

- **Modular System & User Prompts (`lib/prompts.ts`):** `AAKSHA_SYSTEM_PROMPT` enforces concrete spatial/optical directions (camera height, lateral step, chin angle, light direction) and bans vague filler (`"nice photo"`, `"smile more"`).
- **Strict Structured Output (`AAKSHA_RESPONSE_SCHEMA`):** Every `/api/coach` call passes `responseMimeType: "application/json"` and `responseSchema` so the UI always receives valid, typed `CoachingFeedback` JSON.
- **Anti-Repetition Voice Cue Memory:** The client tracks the last 4 spoken cues (`recentVoiceCues`) and sends `previousVoiceCues` to `/api/coach` alongside `temperature: 0.65`, instructing Gemini to inspect actual pixel changes in each retake without repeating or paraphrasing prior cues.
- **Dual-Image Reference Matching:** When an inspiration photo is active, `POST /api/coach` sends both the Inspiration Reference (Image 1) and the User's Current Shot (Image 2) so Gemini compares focal distance, posture, and lighting mood side-by-side.
- **4-Model Automatic Fallback:** On `429`, `500`, `503`, `UNAVAILABLE`, or quota errors, `app/api/coach/route.ts` logs the failing model and immediately retries the next model in the chain.

---

## Privacy & Permissions

- **Zero-Storage In-Memory Processing:** Photos are resized on the client via `<canvas>`, validated in memory (`<= 5MB`) inside `app/api/coach/route.ts`, and discarded immediately after the JSON response is returned. No images are written to disk, S3, or any database.
- **Ephemeral Session Filmstrip:** The 5-shot Session Filmstrip and Session Rating live strictly in React client state and clear on page reload.
- **Explicit Hardware Teardown:** Stopping the camera, switching to the `Upload` tab, clicking **Disable Camera & Mute Voice** in the `IN-MEMORY • LOCAL` Privacy Shield popover, or leaving the page immediately executes `stream.getTracks().forEach((t) => t.stop())` and `window.speechSynthesis.cancel()`.

---

## Before / After Coaching Examples

### Example 1: Solo Window Portrait (`5/10` → `9/10`)
- **Before (`5/10` — Backlit & Off-Center):**
  ```json
  {
    "composition_score": 5,
    "lighting_status": "Strong window backlight leaves the face underexposed; rotate 45 degrees toward the window light.",
    "pose_tip": "Turn shoulders slightly away from the lens and extend your chin forward toward the bright side.",
    "framing_fix": "Lower the camera 4 inches to eye level and step 1 foot left to clear the doorway edge.",
    "voice_cue": "Turn toward the window and step left.",
    "what_works": "Clean separation between your silhouette and the neutral wall behind you."
  }
  ```
- **After (`9/10` — Repositioned with Window Fill Light & Eye-Level Framing):**
  ```json
  {
    "composition_score": 9,
    "lighting_status": "Soft 45-degree window key light creates even catchlights with natural cheek falloff.",
    "pose_tip": "Relax your front shoulder down half an inch to lengthen the neckline.",
    "framing_fix": "Eyes sit cleanly on the upper-third line with balanced headroom.",
    "voice_cue": "Drop your front shoulder and hold that gaze.",
    "what_works": "Crisp catchlights and balanced upper-third eye placement."
  }
  ```

### Example 2: Group Photo (`4/10` → `8/10`)
- **Before (`4/10` — Flat Line-Up & Edge Distortion):**
  ```json
  {
    "composition_score": 4,
    "lighting_status": "Harsh overhead shadow across all three faces; turn the group 30 degrees toward open shade.",
    "pose_tip": "Stagger head heights into a V-shape instead of standing in a flat horizontal row.",
    "framing_fix": "Step back 2 paces so the outer faces move out of the wide-angle outer 12% edges.",
    "voice_cue": "Step back two paces and stagger heights.",
    "what_works": "Everyone is angled inward with clear eye contact toward the camera."
  }
  ```
- **After (`8/10` — Trio Triangle V-Shape):**
  ```json
  {
    "composition_score": 8,
    "lighting_status": "Even open-shade illumination across all three faces with zero harsh nose shadows.",
    "pose_tip": "Keep the center person slightly forward or higher to preserve the triangle apex.",
    "framing_fix": "All three faces are well inside the safe central thirds with zero edge distortion.",
    "voice_cue": "Hold the triangle formation and chin slightly down.",
    "what_works": "Strong staggered head heights with nobody blocked."
  }
  ```

---

## Local Setup

```bash
git clone https://github.com/redbluegold/aaksha-photo-coach.git
cd aaksha-photo-coach
npm install
cp .env.example .env.local
# Add your Gemini API key to .env.local:
# GEMINI_API_KEY=your_gemini_api_key_here
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.
