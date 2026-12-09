"use client";

import React from "react";
import { POSE_PRESETS } from "@/lib/poses";

interface LandingPageProps {
  onLaunchStudio: (initialTab?: "camera" | "upload") => void;
}

const CAPABILITIES = [
  {
    index: "01",
    title: "Multimodal Vision Critique",
    description:
      "Lighting, framing, posture, and composition scoring via Gemini Vision with an automatic 4-model fallback chain.",
  },
  {
    index: "02",
    title: "Auto-Fitting Wireframe Ghosts",
    description:
      "16 solo and group anatomical poses with real-time distance and position tracking across Portrait, Group, and Selfie modes.",
  },
  {
    index: "03",
    title: "AI Internet Inspiration Search",
    description:
      "Context-aware reference search paired with client-side Sobel contour extraction for instant live viewfinder ghosts.",
  },
  {
    index: "04",
    title: "Hands-Free Voice Director",
    description:
      "Non-repetitive spoken micro-adjustments delivered via the Web Speech API so you can frame without looking away.",
  },
  {
    index: "05",
    title: "Before / After Progression",
    description:
      "In-memory 5-shot session filmstrip with objective score deltas and an interactive split-screen comparison slider.",
  },
  {
    index: "06",
    title: "1-Click Editor Handoff",
    description:
      "Direct export to Edit.photo, Photopea, or native mobile share sheets—preserving clean, grid-free captures.",
  },
];

export default function LandingPage({ onLaunchStudio }: LandingPageProps) {
  const showcasePose = POSE_PRESETS[0];

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: "smooth" });
    }
  };

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#0A0A0B] text-[#F4F4F5]">
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-30 h-14 border-b border-white/10 bg-[#0A0A0B]/95 backdrop-blur-sm">
        <div className="mx-auto flex h-full max-w-7xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="text-sm font-semibold tracking-[0.22em] uppercase text-[#F4F4F5]">
              AAKSHA
            </span>
            <span className="rounded border border-white/10 bg-[#121214] px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-[#8E8E93]">
              V6 STUDIO
            </span>
          </div>

          <nav
            aria-label="Landing Sections"
            className="hidden md:flex items-center gap-7 font-mono text-[11px] uppercase tracking-wider text-[#8E8E93]"
          >
            <button
              type="button"
              onClick={() => scrollToSection("workflow")}
              className="transition hover:text-[#F4F4F5] cursor-pointer"
            >
              Workflow
            </button>
            <button
              type="button"
              onClick={() => scrollToSection("capabilities")}
              className="transition hover:text-[#F4F4F5] cursor-pointer"
            >
              Capabilities
            </button>
            <button
              type="button"
              onClick={() => scrollToSection("privacy")}
              className="transition hover:text-[#F4F4F5] cursor-pointer"
            >
              Privacy
            </button>
          </nav>

          <button
            type="button"
            onClick={() => onLaunchStudio("camera")}
            className="rounded-lg bg-[#F59E0B] px-3.5 py-2 font-mono text-[11px] font-medium uppercase tracking-wider text-black transition hover:bg-[#F59E0B]/90 cursor-pointer"
          >
            Launch Studio →
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 sm:px-6">
        {/* Asymmetric Editorial Hero */}
        <section className="grid grid-cols-1 items-center gap-10 py-12 sm:py-16 lg:grid-cols-12 lg:gap-12">
          {/* Left Column */}
          <div className="space-y-6 lg:col-span-6">
            <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#F59E0B]">
              REAL-TIME AI PHOTOGRAPHY DIRECTOR • IN-MEMORY ONLY
            </p>

            <h1 className="text-4xl font-semibold tracking-tight text-[#F4F4F5] sm:text-5xl lg:text-[54px] lg:leading-[1.06]">
              Direction before the shutter.
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-[#8E8E93] sm:text-[17px]">
              AAKSHA turns any camera into an interactive photography
              studio—combining live Gemini Vision critique, auto-fitting
              anatomical ghost guides, and hands-free voice cues before you take
              the shot.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => onLaunchStudio("camera")}
                className="min-h-[46px] rounded-lg bg-[#F59E0B] px-5 py-2.5 font-mono text-xs font-medium uppercase tracking-wider text-black transition hover:bg-[#F59E0B]/90 cursor-pointer"
              >
                Open Live Camera →
              </button>
              <button
                type="button"
                onClick={() => onLaunchStudio("upload")}
                className="min-h-[46px] rounded-lg border border-white/15 bg-[#121214] px-5 py-2.5 font-mono text-xs font-medium uppercase tracking-wider text-[#F4F4F5] transition hover:border-white/35 cursor-pointer"
              >
                Upload or Try Sample
              </button>
            </div>

            <p className="font-mono text-[11px] text-[#8E8E93]">
              No login required • Zero database storage • Instant camera
              teardown
            </p>
          </div>

          {/* Right Column: Interactive Optical Viewfinder Showcase */}
          <div className="lg:col-span-6">
            <div className="relative aspect-[4/3] w-full overflow-hidden rounded-lg border border-white/15 bg-[#121214]">
              {/* Subtle 3x3 Rule-of-Thirds Grid */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
              >
                <div className="absolute left-1/3 top-0 bottom-0 w-px bg-white/10" />
                <div className="absolute left-2/3 top-0 bottom-0 w-px bg-white/10" />
                <div className="absolute top-1/3 left-0 right-0 h-px bg-white/10" />
                <div className="absolute top-2/3 left-0 right-0 h-px bg-white/10" />
              </div>

              {/* 16px L-Shaped Corner Crop Brackets */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-3"
              >
                <span className="absolute left-0 top-0 h-4 w-4 border-l border-t border-white/40" />
                <span className="absolute right-0 top-0 h-4 w-4 border-r border-t border-white/40" />
                <span className="absolute left-0 bottom-0 h-4 w-4 border-l border-b border-white/40" />
                <span className="absolute right-0 bottom-0 h-4 w-4 border-r border-b border-white/40" />
              </div>

              {/* Top Telemetry Pills */}
              <div className="relative z-10 flex items-center justify-between px-5 pt-4">
                <span className="inline-flex items-center gap-1.5 rounded border border-white/10 bg-[#0A0A0B]/80 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-[#F4F4F5]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#22C55E]" />
                  EVF STANDBY
                </span>
                <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider">
                  <span className="rounded border border-white/10 bg-[#0A0A0B]/80 px-2 py-0.5 text-[#F59E0B]">
                    PORTRAIT
                  </span>
                  <span className="rounded border border-white/10 bg-[#0A0A0B]/80 px-2 py-0.5 text-[#F4F4F5]">
                    AUTO-FIT
                  </span>
                  <span className="rounded border border-white/10 bg-[#0A0A0B]/80 px-2 py-0.5 text-[#F4F4F5]">
                    VOICE ON
                  </span>
                </div>
              </div>

              {/* Anatomical Portrait Silhouette Reticle */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 flex items-center justify-center p-6"
              >
                <svg
                  viewBox="0 0 300 400"
                  fill="none"
                  className="h-full w-auto max-w-full opacity-85"
                >
                  {showcasePose.crosshairs.map((pt, idx) => (
                    <g
                      key={`sc-${idx}`}
                      stroke="#F59E0B"
                      strokeOpacity="0.85"
                      strokeWidth="1.2"
                    >
                      <line x1={pt.x - 6} y1={pt.y} x2={pt.x + 6} y2={pt.y} />
                      <line x1={pt.x} y1={pt.y - 6} x2={pt.x} y2={pt.y + 6} />
                    </g>
                  ))}
                  {showcasePose.guidePaths.map((d, idx) => (
                    <path
                      key={`sg-${idx}`}
                      d={d}
                      stroke="#F59E0B"
                      strokeOpacity="0.65"
                      strokeWidth="1.2"
                      strokeLinecap="round"
                      strokeDasharray="4 4"
                    />
                  ))}
                  {showcasePose.wireframePaths.map((d, idx) => (
                    <path
                      key={`sw-${idx}`}
                      d={d}
                      stroke="rgba(255, 255, 255, 0.78)"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeDasharray="5 4"
                    />
                  ))}
                </svg>
              </div>

              {/* Floating Director's Cue Bar */}
              <div className="absolute bottom-4 left-4 right-4 z-10 border-l-2 border-[#F59E0B] bg-[#0A0A0B]/90 px-3.5 py-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-[#F59E0B]">
                    Director&apos;s Cue
                  </span>
                  <span className="font-mono text-[11px] tabular-nums text-[#F4F4F5]">
                    SCORE 09/10
                  </span>
                </div>
                <p className="mt-1 text-xs sm:text-sm font-medium text-[#F4F4F5]">
                  &ldquo;Angle chin slightly down and turn 15° toward the window
                  light.&rdquo;
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 3-Step Workflow Strip */}
        <section id="workflow" className="border-t border-white/10 py-12">
          <p className="mb-6 font-mono text-[10px] uppercase tracking-[0.18em] text-[#8E8E93]">
            Studio Workflow
          </p>
          <div className="grid grid-cols-1 border-y border-white/10 divide-y md:grid-cols-3 md:divide-y-0 md:divide-x divide-white/10">
            <div className="py-6 md:pr-6 space-y-2">
              <p className="font-mono text-[11px] tabular-nums uppercase tracking-wider text-[#F59E0B]">
                01 / CHOOSE POSE OR SEARCH INSPO
              </p>
              <p className="text-sm leading-relaxed text-[#8E8E93]">
                Pick from 16 anatomical wireframe guides across Portrait, Group,
                and Selfie modes, or describe any vibe to extract a live Sobel
                edge-ghost.
              </p>
            </div>

            <div className="py-6 md:px-6 space-y-2">
              <p className="font-mono text-[11px] tabular-nums uppercase tracking-wider text-[#F59E0B]">
                02 / ALIGN WITH AUTO-FITTING RETICLE
              </p>
              <p className="text-sm leading-relaxed text-[#8E8E93]">
                The ghost dynamically scales and tracks your position in real
                time while spoken voice cues guide your posture, angle, and
                lighting.
              </p>
            </div>

            <div className="py-6 md:pl-6 space-y-2">
              <p className="font-mono text-[11px] tabular-nums uppercase tracking-wider text-[#F59E0B]">
                03 / CAPTURE CLEAN &amp; COMPARE
              </p>
              <p className="text-sm leading-relaxed text-[#8E8E93]">
                Snap un-watermarked photos with a 3s timer and compare your score
                progression on the Before/After filmstrip.
              </p>
            </div>
          </div>
        </section>

        {/* Capabilities Bento Grid */}
        <section id="capabilities" className="py-12 space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#8E8E93]">
                Capabilities
              </p>
              <h2 className="mt-1 text-2xl font-semibold tracking-tight text-[#F4F4F5]">
                Precision tools built for the viewfinder.
              </h2>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {CAPABILITIES.map((cap) => (
              <div
                key={cap.index}
                className="rounded-lg border border-white/10 bg-[#121214] p-5 space-y-2"
              >
                <span className="font-mono text-[11px] tabular-nums text-[#F59E0B]">
                  {cap.index}
                </span>
                <h3 className="text-sm font-semibold text-[#F4F4F5]">
                  {cap.title}
                </h3>
                <p className="text-[13px] leading-relaxed text-[#8E8E93]">
                  {cap.description}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Privacy Architecture Strip & Minimal Footer */}
        <section
          id="privacy"
          className="border-t border-white/10 py-12 space-y-8"
        >
          <div className="flex flex-col justify-between gap-6 rounded-lg border border-white/10 bg-[#121214] p-6 md:flex-row md:items-center">
            <div className="max-w-2xl space-y-2">
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#F59E0B]">
                Privacy Architecture
              </p>
              <h2 className="text-lg font-semibold text-[#F4F4F5]">
                Zero-Storage In-Memory Processing &amp; Explicit Hardware
                Teardown
              </h2>
              <p className="text-sm leading-relaxed text-[#8E8E93]">
                Camera frames are compressed client-side, analyzed ephemerally
                in memory via Gemini Vision, and never written to any disk,
                bucket, or database. Stopping the camera or switching tabs
                immediately executes{" "}
                <code className="font-mono text-xs text-[#F4F4F5]">
                  stream.getTracks().forEach(t =&gt; t.stop())
                </code>
                .
              </p>
            </div>

            <button
              type="button"
              onClick={() => onLaunchStudio("camera")}
              className="min-h-[46px] shrink-0 rounded-lg bg-[#F59E0B] px-5 py-2.5 font-mono text-xs font-medium uppercase tracking-wider text-black transition hover:bg-[#F59E0B]/90 cursor-pointer"
            >
              Launch AAKSHA Studio →
            </button>
          </div>

          <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-6 pb-4 font-mono text-[11px] uppercase tracking-wider text-[#8E8E93]">
            <span>AAKSHA • AI PERSONAL PHOTOGRAPHY COACH</span>
            <span>IN-MEMORY • ZERO STORAGE</span>
          </footer>
        </section>
      </main>
    </div>
  );
}
