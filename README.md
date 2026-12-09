# AAKSHA – AI Personal Photography Coach

**AAKSHA** is a real-time, privacy-first personal photography coach powered by Google Gemini. It turns any phone or laptop browser into an on-set photography director—giving concrete, directional lighting, pose, and framing cues before you press the shutter.

---

## Problem & Solution

**The Problem:** Most people take dozens of repetitive retakes without knowing *why* a shot feels flat, and generic photo-editing apps only fix a picture *after* the moment is gone.

**The Solution:** AAKSHA coaches you **live while you frame the shot**. Instead of vague praise like *"nice photo"*, AAKSHA delivers actionable spatial directions (e.g., *"Step 1 foot left, lower camera 6 inches, turn chin toward the window light"*) alongside visual ghost overlays and hands-free spoken cues.

---

## Key Features

- **Live Camera Viewfinder (`components/CameraViewfinder.tsx`)**
  - Cross-platform `getUserMedia` stream (`playsInline`, `autoPlay`, `muted`) with Front/Rear flip (`{ ideal: "user" | "environment" }`), un-mirrored canvas capture for accurate left/right cues, and a toggleable **3×3 Rule-of-Thirds** grid.
  - Explicit **Start / Stop Camera** controls with automatic hardware track cleanup on stop, unmount, or tab switch.
- **Anatomical & Custom Sobel Edge Ghosts (`lib/poses.ts`, `lib/edgeGhost.ts`)**
  - **8 Multi-Layer Anatomical Wireframes**: Editorial Portrait, Cafe / Desk Candid, Street Full-Body, Low-Angle Hero, Seated Studio, Over-the-Shoulder, Golden Hour Selfie, and Power Stance—complete with tilted head centerlines, eye-level alignment lines, shoulder slope lines, and rule-of-thirds crosshairs.
  - **Custom Inspo Upload & Edge-Ghost**: Upload any inspiration photo and AAKSHA extracts glowing cyan (`#22d3ee`) Sobel edge contours on an offscreen `<canvas>` with a collapsible top-left **Reference PiP** card and dual-image Gemini comparison.
- **Hands-Free Voice Coach (`window.speechSynthesis`)**
  - Speaks each new `voice_cue` aloud immediately (cancelling stale queued speech) and includes an **Auto-Coach (12s)** loop for solo shoots.
- **Resilient 4-Model Gemini Fallback Chain (`app/api/coach/route.ts`)**
  - Uses `@google/genai` with structured JSON output (`responseMimeType: "application/json"`, `responseSchema`) and automatically falls through `gemini-4-hydrogen` → `gemini-3.8-flash` → `gemini-3.5-flash-lite` → `gemini-3.1-flash-lite` on `503` / `429` / `500` / quota errors.
- **Clean Shutter, Before/After Filmstrip & 1-Tap Mobile Share**
  - **Clean Shutter Capture** with optional **3s Timer**, white flash animation, and Web Audio API synthesized shutter click—saving grid-free, ghost-free photos.
  - **Session Progress Filmstrip** tracks up to the last 5 coached shots in memory with a score delta pill and an interactive **Before & After** split-screen comparison slider.
  - **1-Tap Mobile Share** via `navigator.share` / `navigator.canShare` (with automatic download + clipboard caption fallback on desktop).
- **Upload & Instant Sample Mode**: Drag-and-drop photo upload with client-side `<canvas>` compression (`maxWidth: 800`, JPEG `0.75`) plus 3 local sample photos in `public/samples/`.

---

## Privacy-First In-Memory Architecture

- **Zero Disk or Database Storage:** Images are compressed in the browser, analyzed strictly in memory by `/api/coach`, and discarded immediately after the JSON response is returned.
- **Ephemeral Session History:** The 5-shot Session Filmstrip lives only in React client state and clears on refresh.
- **Hardware Privacy:** Camera `MediaStreamTrack`s are explicitly stopped whenever the user stops the camera, switches to Upload mode, or leaves the page.

---

## Tech Stack

- **Framework:** Next.js 16 (App Router), React 19, TypeScript
- **Styling:** Tailwind CSS v4
- **AI SDK:** `@google/genai` (Structured Outputs + Multi-Model Fallback)
- **Browser APIs:** `MediaDevices.getUserMedia`, HTML5 `<canvas>` (Compression & Sobel Edge Extraction), `window.speechSynthesis`, Web Audio API (`AudioContext`), Web Share API (`navigator.share`)

---

## Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env.local` and add your Gemini API key:
   ```bash
   cp .env.example .env.local
   ```
   ```env
   GEMINI_API_KEY=your_api_key_here
   ```
3. Run the development server:
   ```bash
   npm run dev
   ```
4. Open [http://localhost:3000](http://localhost:3000).
