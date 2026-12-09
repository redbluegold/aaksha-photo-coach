"use client";

import React, { useCallback, useRef, useState } from "react";
import CameraViewfinder, { type LiveVoiceCue } from "@/components/CameraViewfinder";
import FeedbackCard from "@/components/FeedbackCard";
import LandingPage from "@/components/LandingPage";
import PolishShotBar from "@/components/PolishShotBar";
import type { CoachingFeedback } from "@/lib/prompts";
import type { ShootMode } from "@/lib/subjectTracker";

interface SamplePhoto {
  id: string;
  label: string;
  src: string;
}

const SAMPLE_PHOTOS: SamplePhoto[] = [
  { id: "portrait", label: "Window Portrait", src: "/samples/portrait.jpg" },
  { id: "street", label: "City Street", src: "/samples/street.jpg" },
  { id: "indoor", label: "Indoor Candid", src: "/samples/indoor.jpg" },
];

const MAX_WIDTH = 800;
const JPEG_QUALITY = 0.75;

interface CompressedImage {
  dataUrl: string;
  base64: string;
  mimeType: string;
  width: number;
  height: number;
  kb: number;
}

interface SessionAttempt {
  id: number;
  thumbnailUrl: string;
  feedback: CoachingFeedback;
  modelUsed: string | null;
  poseName?: string;
}

async function compressImageSource(src: string): Promise<CompressedImage> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const scale = img.naturalWidth > MAX_WIDTH ? MAX_WIDTH / img.naturalWidth : 1;
      const targetWidth = Math.round(img.naturalWidth * scale);
      const targetHeight = Math.round(img.naturalHeight * scale);

      const canvas = document.createElement("canvas");
      canvas.width = targetWidth;
      canvas.height = targetHeight;

      const ctx = canvas.getContext("2d");
      if (!ctx) {
        reject(new Error("Could not initialize canvas context for compression."));
        return;
      }

      ctx.drawImage(img, 0, 0, targetWidth, targetHeight);
      const mimeType = "image/jpeg";
      const dataUrl = canvas.toDataURL(mimeType, JPEG_QUALITY);
      const base64 = dataUrl.split(",")[1] ?? "";
      const kb = Math.round((base64.length * 3) / 4 / 1024);

      resolve({
        dataUrl,
        base64,
        mimeType,
        width: targetWidth,
        height: targetHeight,
        kb,
      });
    };
    img.onerror = () => reject(new Error("Failed to load image for compression."));
    img.src = src;
  });
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error("Failed to read file."));
      }
    };
    reader.onerror = () => reject(new Error("Error reading uploaded file."));
    reader.readAsDataURL(file);
  });
}

function CritiqueSkeleton() {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Analyzing photo">
      <div className="flex items-start gap-6">
        <div className="h-12 w-24 rounded bg-[#121214]" />
        <div className="flex-1 space-y-2 border-l-2 border-white/10 pl-4">
          <div className="h-3 w-24 rounded bg-[#121214]" />
          <div className="h-5 w-4/5 rounded bg-[#121214]" />
        </div>
      </div>
      <div className="grid grid-cols-2 border-y border-white/10 divide-x divide-y divide-white/10">
        {[1, 2, 3, 4].map((item) => (
          <div key={item} className="p-3.5 space-y-2">
            <div className="h-2.5 w-16 rounded bg-[#121214]" />
            <div className="h-3.5 w-full rounded bg-[#121214]" />
            <div className="h-3.5 w-3/4 rounded bg-[#121214]" />
          </div>
        ))}
      </div>
    </div>
  );
}

export default function Home() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const attemptSeqRef = useRef(0);
  const recentVoiceCuesRef = useRef<string[]>([]);
  const [showStudio, setShowStudio] = useState(false);
  const [studioMode, setStudioMode] = useState<"camera" | "upload">("camera");
  const [compressed, setCompressed] = useState<CompressedImage | null>(null);
  const [activeSampleId, setActiveSampleId] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [feedback, setFeedback] = useState<CoachingFeedback | null>(null);
  const [latestCue, setLatestCue] = useState<LiveVoiceCue | null>(null);
  const [, setRecentVoiceCues] = useState<string[]>([]);
  const [modelUsed, setModelUsed] = useState<string | null>(null);
  const [sessionHistory, setSessionHistory] = useState<SessionAttempt[]>([]);
  const [selectedAttemptId, setSelectedAttemptId] = useState<number | null>(null);
  const [showCompare, setShowCompare] = useState(false);
  const [compareSlider, setCompareSlider] = useState(50);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const analyzePayload = useCallback(
    async (
      imageBase64: string,
      mimeType: string,
      poseName?: string,
      inspoImage?: string,
      isSelfieMode?: boolean,
      shootMode?: ShootMode
    ) => {
      setIsAnalyzing(true);
      setError(null);
      setFeedback(null);
      setModelUsed(null);
      setSelectedAttemptId(null);

      try {
        const res = await fetch("/api/coach", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            imageBase64,
            mimeType,
            poseName,
            inspoImage,
            isSelfieMode,
            shootMode,
            previousVoiceCues: recentVoiceCuesRef.current,
          }),
        });

        const data = (await res.json()) as {
          feedback?: CoachingFeedback;
          model_used?: string;
          modelUsed?: string;
          error?: string;
        };

        if (!res.ok || !data.feedback) {
          throw new Error(data.error || "Unable to analyze photo.");
        }

        const resolvedModel = data.model_used ?? data.modelUsed ?? null;
        setFeedback(data.feedback);
        setModelUsed(resolvedModel);

        const nextCue = data.feedback.voice_cue;
        const updatedCues = [...recentVoiceCuesRef.current, nextCue].slice(-4);
        recentVoiceCuesRef.current = updatedCues;
        setRecentVoiceCues(updatedCues);

        setLatestCue({
          coachId: Date.now(),
          text: nextCue,
        });

        attemptSeqRef.current += 1;
        const newAttempt: SessionAttempt = {
          id: attemptSeqRef.current,
          thumbnailUrl: `data:${mimeType};base64,${imageBase64}`,
          feedback: data.feedback,
          modelUsed: resolvedModel,
          poseName,
        };
        setSessionHistory((prev) => [...prev, newAttempt].slice(-5));
        setSelectedAttemptId(newAttempt.id);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Something went wrong.");
      } finally {
        setIsAnalyzing(false);
      }
    },
    []
  );

  const runCoaching = useCallback(
    async (image: CompressedImage) => {
      await analyzePayload(image.base64, image.mimeType);
    },
    [analyzePayload]
  );

  const handleFile = useCallback(async (file: File) => {
    if (!file.type.startsWith("image/")) {
      setError("Please select a valid image file (JPEG, PNG, or WebP).");
      return;
    }
    setError(null);
    setActiveSampleId(null);
    setFeedback(null);
    setModelUsed(null);

    try {
      const rawUrl = await readFileAsDataUrl(file);
      const result = await compressImageSource(rawUrl);
      setCompressed(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not process image.");
    }
  }, []);

  const handleSampleClick = useCallback(
    async (sample: SamplePhoto) => {
      setError(null);
      setActiveSampleId(sample.id);

      try {
        const result = await compressImageSource(sample.src);
        setCompressed(result);
        await runCoaching(result);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not load sample photo.");
      }
    },
    [runCoaching]
  );

  const handleDrop = useCallback(
    (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      setIsDragging(false);
      const file = e.dataTransfer.files?.[0];
      if (file) {
        void handleFile(file);
      }
    },
    [handleFile]
  );

  const handleReset = () => {
    setCompressed(null);
    setActiveSampleId(null);
    setFeedback(null);
    setModelUsed(null);
    setError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const inspectedAttempt =
    sessionHistory.find((a) => a.id === selectedAttemptId) ?? null;

  const activePhotoSrc =
    inspectedAttempt?.thumbnailUrl ?? compressed?.dataUrl ?? null;

  const firstScore = sessionHistory[0]?.feedback.composition_score;
  const latestScore =
    sessionHistory[sessionHistory.length - 1]?.feedback.composition_score;
  const scoreDelta =
    sessionHistory.length >= 2 &&
    firstScore !== undefined &&
    latestScore !== undefined
      ? latestScore - firstScore
      : null;

  if (!showStudio) {
    return (
      <LandingPage
        onLaunchStudio={(tab) => {
          if (tab) setStudioMode(tab);
          setShowStudio(true);
          window.scrollTo(0, 0);
        }}
      />
    );
  }

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#0A0A0B] text-[#F4F4F5]">
      {/* Compact 48px Top Studio Header */}
      <header className="h-12 border-b border-white/10 bg-[#0A0A0B]">
        <div className="mx-auto flex h-full max-w-7xl items-center justify-between px-4 sm:px-6">
          <div className="flex h-full items-center gap-4 sm:gap-6">
            <button
              type="button"
              onClick={() => {
                setPrivacyOpen(false);
                setShowStudio(false);
                window.scrollTo(0, 0);
              }}
              className="rounded border border-white/10 bg-[#121214] px-2 py-1 font-mono text-[10px] uppercase tracking-wider text-[#8E8E93] transition hover:border-white/25 hover:text-[#F4F4F5] cursor-pointer"
            >
              ← Overview
            </button>

            <h1 className="text-xs font-semibold tracking-[0.2em] uppercase text-[#F4F4F5]">
              AAKSHA
            </h1>

            <nav
              role="tablist"
              aria-label="Studio Input Source"
              className="flex h-full items-center gap-4"
            >
              <button
                type="button"
                role="tab"
                aria-selected={studioMode === "camera"}
                onClick={() => {
                  setError(null);
                  setStudioMode("camera");
                }}
                className={`flex h-full items-center border-b-2 font-mono text-[11px] uppercase tracking-wider transition cursor-pointer ${
                  studioMode === "camera"
                    ? "border-[#F59E0B] text-[#F4F4F5]"
                    : "border-transparent text-[#8E8E93] hover:text-[#F4F4F5]"
                }`}
              >
                Live
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={studioMode === "upload"}
                onClick={() => {
                  setError(null);
                  setStudioMode("upload");
                }}
                className={`flex h-full items-center border-b-2 font-mono text-[11px] uppercase tracking-wider transition cursor-pointer ${
                  studioMode === "upload"
                    ? "border-[#F59E0B] text-[#F4F4F5]"
                    : "border-transparent text-[#8E8E93] hover:text-[#F4F4F5]"
                }`}
              >
                Upload
              </button>
            </nav>
          </div>

          <div className="relative">
            <button
              type="button"
              aria-expanded={privacyOpen}
              onClick={() => setPrivacyOpen((prev) => !prev)}
              className="rounded border border-white/10 bg-[#121214] px-2.5 py-1 font-mono text-[11px] uppercase tracking-wider text-[#8E8E93] transition hover:border-[#F59E0B]/60 hover:text-[#F4F4F5] cursor-pointer"
            >
              IN-MEMORY • LOCAL
            </button>

            {privacyOpen && (
              <div
                role="dialog"
                aria-label="Privacy Shield"
                className="absolute right-0 top-10 z-40 w-80 rounded-lg border border-white/15 bg-[#121214] p-3.5 shadow-xl space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-[#F59E0B]">
                    Zero-Storage Privacy Shield
                  </span>
                  <button
                    type="button"
                    aria-label="Close privacy popover"
                    onClick={() => setPrivacyOpen(false)}
                    className="text-xs text-[#8E8E93] hover:text-[#F4F4F5] cursor-pointer"
                  >
                    ×
                  </button>
                </div>

                <ul className="space-y-1.5 text-xs leading-relaxed text-[#8E8E93]">
                  <li>
                    <span className="text-[#F4F4F5] font-medium">
                      In-Memory Only:
                    </span>{" "}
                    Frames are analyzed ephemerally with zero database, disk, or
                    cloud storage.
                  </li>
                  <li>
                    <span className="text-[#F4F4F5] font-medium">
                      Hardware Teardown:
                    </span>{" "}
                    Stopping or switching tabs executes{" "}
                    <code className="font-mono text-[11px] text-[#F4F4F5]">
                      stream.getTracks().forEach(t =&gt; t.stop())
                    </code>
                    .
                  </li>
                </ul>

                <button
                  type="button"
                  onClick={() => {
                    setStudioMode("upload");
                    if (
                      typeof window !== "undefined" &&
                      "speechSynthesis" in window
                    ) {
                      window.speechSynthesis.cancel();
                    }
                    setPrivacyOpen(false);
                  }}
                  className="w-full rounded border border-rose-500/40 bg-rose-500/10 px-3 py-1.5 font-mono text-[11px] uppercase tracking-wider text-rose-200 transition hover:bg-rose-500/20 cursor-pointer"
                >
                  Disable Camera &amp; Mute Voice
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Asymmetric 58% / 42% Split Studio Workspace */}
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        <div className="flex flex-col gap-6 lg:flex-row lg:gap-0">
          {/* Left Column (~58%): Viewfinder / Upload */}
          <section className="lg:w-[58%] lg:border-r lg:border-white/10 lg:pr-6">
            {studioMode === "camera" ? (
              <CameraViewfinder
                isAnalyzing={isAnalyzing}
                latestCue={latestCue}
                latestScore={feedback?.composition_score ?? null}
                onAnalyzeFrame={analyzePayload}
                onSwitchToUpload={() => setStudioMode("upload")}
              />
            ) : (
              <div className="space-y-4">
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={handleDrop}
                  className={`rounded-lg border transition-colors ${
                    isDragging
                      ? "border-[#F59E0B] bg-[#F59E0B]/5"
                      : "border-white/10 bg-[#121214]"
                  }`}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) void handleFile(file);
                    }}
                  />

                  {compressed ? (
                    <div className="p-3 space-y-2.5">
                      <div className="relative overflow-hidden rounded border border-white/10 bg-[#0A0A0B]">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={compressed.dataUrl}
                          alt="Selected photo preview"
                          className="max-h-[360px] w-full object-contain"
                        />
                        <button
                          type="button"
                          onClick={handleReset}
                          className="absolute right-2.5 top-2.5 rounded border border-white/15 bg-black/75 px-2.5 py-1 font-mono text-[11px] uppercase text-[#F4F4F5] hover:border-white/30 cursor-pointer"
                        >
                          Clear
                        </button>
                      </div>
                      <div className="flex items-center justify-between font-mono text-[11px] tabular-nums text-[#8E8E93]">
                        <span>
                          {compressed.width} × {compressed.height}px
                        </span>
                        <span>JPEG • {compressed.kb} KB</span>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="flex w-full flex-col items-center justify-center px-6 py-16 text-center transition hover:bg-white/[0.02] cursor-pointer"
                    >
                      <p className="font-mono text-xs uppercase tracking-wider text-[#F4F4F5]">
                        Drop frame here or click to browse
                      </p>
                      <p className="mt-1.5 text-xs text-[#8E8E93]">
                        Resized client-side to 800px JPEG • Zero storage
                      </p>
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  disabled={!compressed || isAnalyzing}
                  onClick={() => compressed && void runCoaching(compressed)}
                  className="min-h-[44px] flex w-full items-center justify-center rounded-lg bg-[#F59E0B] px-5 py-2.5 font-mono text-xs font-medium uppercase tracking-wider text-black transition hover:bg-[#F59E0B]/90 disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-[#8E8E93] cursor-pointer"
                >
                  {isAnalyzing ? "Analyzing Frame..." : "Coach My Photo"}
                </button>

                {/* Local Sample Frames */}
                <div className="border-t border-white/10 pt-4 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h2 className="font-mono text-[10px] uppercase tracking-wider text-[#8E8E93]">
                      Sample Frames
                    </h2>
                    <span className="font-mono text-[10px] text-[#8E8E93]">
                      LOCAL TEST
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2.5">
                    {SAMPLE_PHOTOS.map((sample) => {
                      const isActive = activeSampleId === sample.id;
                      return (
                        <button
                          key={sample.id}
                          type="button"
                          disabled={isAnalyzing}
                          onClick={() => void handleSampleClick(sample)}
                          className={`group overflow-hidden rounded-lg border text-left transition cursor-pointer disabled:opacity-50 ${
                            isActive
                              ? "border-[#F59E0B]"
                              : "border-white/10 hover:border-white/25"
                          }`}
                        >
                          <div className="aspect-[4/3] w-full overflow-hidden bg-[#121214]">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={sample.src}
                              alt={sample.label}
                              className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                            />
                          </div>
                          <div className="bg-[#121214] px-2 py-1.5">
                            <p className="truncate text-[11px] text-[#F4F4F5]">
                              {sample.label}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            <p className="mt-3 font-mono text-[11px] leading-relaxed text-[#8E8E93]">
              Zero-Storage Privacy: Camera frames are processed strictly
              in-memory via Gemini Vision and never saved to any database or
              server. Toggling camera off immediately releases hardware tracks.
            </p>
          </section>

          {/* Right Column (~42%): Swiss Editorial Critique Sheet */}
          <section className="lg:w-[42%] lg:pl-6 space-y-5">
            {error && (
              <div
                role="alert"
                className="border-l-2 border-rose-500 bg-[#121214] px-3.5 py-2.5 text-xs text-rose-300"
              >
                <span className="font-mono uppercase tracking-wider text-rose-400">
                  Error:{" "}
                </span>
                {error}
              </div>
            )}

            {isAnalyzing ? (
              <CritiqueSkeleton />
            ) : feedback ? (
              <div className="space-y-4">
                {/* Hero Score & Director's Cue */}
                <div className="flex items-start gap-5">
                  <div className="shrink-0">
                    <span className="block font-mono text-[10px] uppercase tracking-wider text-[#8E8E93]">
                      Score
                    </span>
                    <div className="mt-0.5 flex items-baseline gap-1 font-mono tabular-nums">
                      <span className="text-4xl font-light text-[#F4F4F5]">
                        {String(feedback.composition_score).padStart(2, "0")}
                      </span>
                      <span className="text-sm text-[#8E8E93]">/ 10</span>
                    </div>
                  </div>

                  <div className="min-w-0 flex-1 border-l-2 border-[#F59E0B] pl-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-[10px] uppercase tracking-wider text-[#F59E0B]">
                        Director&apos;s Cue
                      </span>
                      {modelUsed && (
                        <span className="font-mono text-[10px] text-[#8E8E93]">
                          {modelUsed}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 break-words text-sm sm:text-base font-medium leading-snug text-[#F4F4F5]">
                      {feedback.voice_cue}
                    </p>
                  </div>
                </div>

                {/* Hairline 2x2 Critique Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 border-y border-white/10 sm:divide-x divide-y divide-white/10">
                  <div className="py-3 sm:pr-4">
                    <h3 className="font-mono text-[10px] uppercase tracking-wider text-[#8E8E93]">
                      Lighting
                    </h3>
                    <p className="mt-1.5 break-words text-[13px] leading-relaxed text-[#F4F4F5]">
                      {feedback.lighting_status}
                    </p>
                  </div>

                  <div className="py-3 sm:pl-4">
                    <h3 className="font-mono text-[10px] uppercase tracking-wider text-[#8E8E93]">
                      Pose
                    </h3>
                    <p className="mt-1.5 break-words text-[13px] leading-relaxed text-[#F4F4F5]">
                      {feedback.pose_tip}
                    </p>
                  </div>

                  <div className="py-3 sm:pr-4">
                    <h3 className="font-mono text-[10px] uppercase tracking-wider text-[#8E8E93]">
                      Framing
                    </h3>
                    <p className="mt-1.5 break-words text-[13px] leading-relaxed text-[#F4F4F5]">
                      {feedback.framing_fix}
                    </p>
                  </div>

                  <div className="py-3 sm:pl-4">
                    <h3 className="font-mono text-[10px] uppercase tracking-wider text-[#8E8E93]">
                      Strength
                    </h3>
                    <p className="mt-1.5 break-words text-[13px] leading-relaxed text-[#F4F4F5]">
                      {feedback.what_works}
                    </p>
                  </div>
                </div>

                {/* Post-Shot Export Row */}
                {activePhotoSrc && <PolishShotBar imageSrc={activePhotoSrc} />}
              </div>
            ) : (
              <div className="py-10 space-y-6">
                <div className="space-y-1.5">
                  <p className="font-mono text-[10px] uppercase tracking-wider text-[#F59E0B]">
                    Critique Sheet Standby
                  </p>
                  <h2 className="text-base font-medium text-[#F4F4F5]">
                    Frame a shot for directional feedback
                  </h2>
                  <p className="text-[13px] leading-relaxed text-[#8E8E93]">
                    Select a pose reticle or inspiration reference on the left,
                    then tap Coach Shot for real-time lighting, pose, and
                    framing notes.
                  </p>
                </div>

                <div className="grid grid-cols-3 divide-x divide-white/10 border-y border-white/10 py-3">
                  <div className="pr-3">
                    <span className="font-mono text-[10px] text-[#8E8E93]">
                      01
                    </span>
                    <p className="mt-1 text-xs text-[#F4F4F5]">
                      Pick Pose or Inspo
                    </p>
                  </div>
                  <div className="px-3">
                    <span className="font-mono text-[10px] text-[#8E8E93]">
                      02
                    </span>
                    <p className="mt-1 text-xs text-[#F4F4F5]">
                      Align &amp; Hear Cue
                    </p>
                  </div>
                  <div className="pl-3">
                    <span className="font-mono text-[10px] text-[#8E8E93]">
                      03
                    </span>
                    <p className="mt-1 text-xs text-[#F4F4F5]">
                      Capture Clean Shot
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Contact-Sheet Session Filmstrip */}
            {sessionHistory.length > 0 && (
              <div className="border-t border-white/10 pt-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <h2 className="font-mono text-[10px] uppercase tracking-wider text-[#8E8E93]">
                      Session Filmstrip
                    </h2>
                    <span className="font-mono text-[10px] tabular-nums text-[#8E8E93]">
                      {sessionHistory.length}/5
                    </span>
                  </div>

                  {scoreDelta !== null && (
                    <div className="flex items-center gap-2">
                      <span
                        className={`font-mono text-[11px] tabular-nums ${
                          scoreDelta > 0
                            ? "text-[#22C55E]"
                            : scoreDelta < 0
                            ? "text-rose-400"
                            : "text-[#8E8E93]"
                        }`}
                      >
                        {scoreDelta > 0
                          ? `+${scoreDelta} pts`
                          : scoreDelta < 0
                          ? `${scoreDelta} pts`
                          : "0 pts"}
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowCompare((prev) => !prev)}
                        className={`rounded border px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-wider transition cursor-pointer ${
                          showCompare
                            ? "border-[#F59E0B] bg-[#F59E0B] text-black font-medium"
                            : "border-white/15 bg-[#121214] text-[#F4F4F5] hover:border-white/30"
                        }`}
                      >
                        {showCompare ? "Close Compare" : "Compare"}
                      </button>
                    </div>
                  )}
                </div>

                {/* Before / After Split Slider */}
                {showCompare && sessionHistory.length >= 2 && (
                  <div className="space-y-2.5 rounded-lg border border-white/10 bg-[#121214] p-3">
                    <div className="relative aspect-[4/3] w-full overflow-hidden rounded border border-white/10 bg-[#0A0A0B] select-none touch-none">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={
                          sessionHistory[sessionHistory.length - 1].thumbnailUrl
                        }
                        alt="Latest attempt"
                        className="h-full w-full object-cover"
                      />
                      <div
                        style={{
                          clipPath: `inset(0 ${100 - compareSlider}% 0 0)`,
                        }}
                        className="absolute inset-0"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={sessionHistory[0].thumbnailUrl}
                          alt="First attempt"
                          className="h-full w-full object-cover"
                        />
                      </div>

                      <span className="pointer-events-none absolute left-2 top-2 rounded bg-black/75 px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-[#F4F4F5]">
                        BEFORE {sessionHistory[0].feedback.composition_score}/10
                      </span>
                      <span className="pointer-events-none absolute right-2 top-2 rounded bg-black/75 px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-[#22C55E]">
                        AFTER{" "}
                        {
                          sessionHistory[sessionHistory.length - 1].feedback
                            .composition_score
                        }
                        /10
                      </span>

                      <div
                        style={{ left: `${compareSlider}%` }}
                        className="pointer-events-none absolute top-0 bottom-0 w-px -translate-x-1/2 bg-[#F59E0B]"
                      >
                        <div className="absolute left-1/2 top-1/2 flex h-6 w-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-[#F59E0B] bg-[#0A0A0B] font-mono text-[10px] text-[#F59E0B]">
                          ↔
                        </div>
                      </div>

                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={compareSlider}
                        aria-label="Before and after comparison slider"
                        onChange={(e) => setCompareSlider(Number(e.target.value))}
                        className="absolute inset-0 h-full w-full cursor-ew-resize opacity-0"
                      />
                    </div>
                  </div>
                )}

                {/* 64px Contact-Sheet Thumbnails */}
                <div className="flex gap-2.5 overflow-x-auto pb-1">
                  {sessionHistory.map((attempt, index) => {
                    const isSelected = attempt.id === selectedAttemptId;
                    return (
                      <button
                        key={attempt.id}
                        type="button"
                        onClick={() => {
                          setSelectedAttemptId(attempt.id);
                          setFeedback(attempt.feedback);
                          setModelUsed(attempt.modelUsed);
                          setError(null);
                        }}
                        className="group shrink-0 text-left cursor-pointer"
                      >
                        <div
                          className={`relative h-16 w-16 overflow-hidden rounded border transition ${
                            isSelected
                              ? "border-[#F59E0B]"
                              : "border-white/10 group-hover:border-white/30"
                          }`}
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={attempt.thumbnailUrl}
                            alt={`Attempt ${index + 1}`}
                            className="h-full w-full object-cover"
                          />
                          <span className="absolute bottom-0 right-0 bg-black/80 px-1 py-0.5 font-mono text-[10px] tabular-nums text-[#F4F4F5]">
                            {attempt.feedback.composition_score}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Flat Session Rating Bar */}
            {sessionHistory.length > 0 && (
              <div className="border-t border-white/10">
                <FeedbackCard
                  firstScore={firstScore}
                  latestScore={latestScore}
                  attemptCount={sessionHistory.length}
                />
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
