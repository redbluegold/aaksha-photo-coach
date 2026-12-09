"use client";

import React, { useCallback, useRef, useState } from "react";
import CameraViewfinder, { type LiveVoiceCue } from "@/components/CameraViewfinder";
import FeedbackCard from "@/components/FeedbackCard";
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

function ScoreBadge({ score }: { score: number }) {
  const tierColor =
    score >= 8
      ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
      : score >= 5
      ? "border-amber-400/40 bg-amber-400/10 text-amber-300"
      : "border-rose-500/40 bg-rose-500/10 text-rose-300";

  return (
    <div
      className={`inline-flex items-center gap-2.5 rounded-full border px-4 py-1.5 text-sm font-medium ${tierColor}`}
    >
      <span className="text-xs uppercase tracking-wider opacity-80">
        Composition Score
      </span>
      <span className="font-mono text-base font-bold">
        {score}
        <span className="text-xs font-normal opacity-70">/10</span>
      </span>
    </div>
  );
}

function CoachingSkeleton() {
  return (
    <div className="space-y-4 animate-pulse" aria-busy="true" aria-label="Analyzing photo">
      <div className="flex items-center justify-between">
        <div className="h-8 w-44 rounded-full bg-neutral-800" />
        <div className="h-5 w-28 rounded bg-neutral-800/80" />
      </div>
      <div className="rounded-2xl border border-amber-400/20 bg-amber-400/5 p-5">
        <div className="h-3 w-24 rounded bg-amber-400/20 mb-3" />
        <div className="h-6 w-4/5 rounded bg-amber-400/15" />
      </div>
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
        {[1, 2, 3, 4].map((item) => (
          <div
            key={item}
            className="rounded-xl border border-neutral-800 bg-neutral-900/70 p-4 space-y-2.5"
          >
            <div className="h-3.5 w-28 rounded bg-neutral-800" />
            <div className="h-4 w-full rounded bg-neutral-800/80" />
            <div className="h-4 w-3/4 rounded bg-neutral-800/60" />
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

  return (
    <div className="min-h-screen overflow-x-hidden bg-neutral-950 text-neutral-100">
      {/* Studio Top Bar */}
      <header className="border-b border-neutral-800/80 bg-neutral-950/90 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-neutral-800 bg-neutral-900 text-amber-400">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.75"
                className="h-5 w-5"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M6.827 6.175A2.31 2.31 0 0 1 5.186 7.23c-.38.054-.757.112-1.134.175C2.999 7.58 2.25 8.507 2.25 9.574V18a2.25 2.25 0 0 0 2.25 2.25h15A2.25 2.25 0 0 0 21.75 18V9.574c0-1.067-.75-1.994-1.802-2.169a47.865 47.865 0 0 0-1.134-.175 2.31 2.31 0 0 1-1.64-1.055l-.822-1.316a2.192 2.192 0 0 0-1.736-1.039 48.774 48.774 0 0 0-5.232 0 2.192 2.192 0 0 0-1.736 1.039l-.821 1.316Z"
                />
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M16.5 12.75a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0ZM18.75 10.5h.008v.008h-.008V10.5Z"
                />
              </svg>
            </div>
            <div>
              <h1 className="text-base font-semibold tracking-tight text-neutral-100">
                AAKSHA
              </h1>
              <p className="text-xs text-neutral-400">
                AI Personal Photography Coach
              </p>
            </div>
          </div>

          <span className="hidden rounded-full border border-neutral-800 bg-neutral-900 px-3 py-1 font-mono text-[11px] uppercase tracking-wider text-neutral-400 sm:inline-block">
            STUDIO V5.5 • IN-MEMORY ONLY
          </span>
        </div>
      </header>

      {/* Main 2-Column Studio Workspace */}
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Left Panel: Mode Switcher + Live Camera or Upload + Samples */}
          <section className="space-y-5 lg:col-span-5">
            <div
              role="tablist"
              aria-label="Studio Input Mode"
              className="grid grid-cols-2 gap-1.5 rounded-xl border border-neutral-800 bg-neutral-900/60 p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={studioMode === "camera"}
                onClick={() => {
                  setError(null);
                  setStudioMode("camera");
                }}
                className={`min-h-[44px] rounded-lg px-3 py-2 text-xs font-semibold transition cursor-pointer ${
                  studioMode === "camera"
                    ? "bg-amber-400 text-neutral-950 shadow-sm"
                    : "text-neutral-400 hover:text-neutral-100"
                }`}
              >
                Live Camera
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={studioMode === "upload"}
                onClick={() => {
                  setError(null);
                  setStudioMode("upload");
                }}
                className={`min-h-[44px] rounded-lg px-3 py-2 text-xs font-semibold transition cursor-pointer ${
                  studioMode === "upload"
                    ? "bg-amber-400 text-neutral-950 shadow-sm"
                    : "text-neutral-400 hover:text-neutral-100"
                }`}
              >
                Upload Photo
              </button>
            </div>

            {studioMode === "camera" ? (
              <CameraViewfinder
                isAnalyzing={isAnalyzing}
                latestCue={latestCue}
                latestScore={feedback?.composition_score ?? null}
                onAnalyzeFrame={analyzePayload}
                onSwitchToUpload={() => setStudioMode("upload")}
              />
            ) : (
              <>
                <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              className={`relative rounded-2xl border transition-colors ${
                isDragging
                  ? "border-amber-400 bg-amber-400/5"
                  : "border-neutral-800 bg-neutral-900/50"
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
                <div className="p-4 space-y-3">
                  <div className="relative overflow-hidden rounded-xl border border-neutral-800 bg-neutral-950">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={compressed.dataUrl}
                      alt="Selected photo preview"
                      className="max-h-[360px] w-full object-contain"
                    />
                    <button
                      type="button"
                      onClick={handleReset}
                      className="absolute right-2.5 top-2.5 rounded-lg border border-neutral-700/80 bg-neutral-950/80 px-2.5 py-1 text-xs font-medium text-neutral-300 backdrop-blur-sm transition hover:border-neutral-500 hover:text-white"
                    >
                      Clear
                    </button>
                  </div>

                  <div className="flex items-center justify-between text-xs text-neutral-400 font-mono">
                    <span>
                      {compressed.width} × {compressed.height}px
                    </span>
                    <span>Compressed JPEG • ~{compressed.kb} KB</span>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex w-full flex-col items-center justify-center px-6 py-16 text-center transition hover:bg-neutral-900/80 rounded-2xl cursor-pointer"
                >
                  <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-neutral-800 bg-neutral-900 text-neutral-300">
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      className="h-6 w-6"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5m-13.5-9L12 3m0 0 4.5 4.5M12 3v13.5"
                      />
                    </svg>
                  </div>
                  <p className="text-sm font-medium text-neutral-200">
                    Drop a photo here, or click to browse
                  </p>
                  <p className="mt-1.5 text-xs text-neutral-500">
                    Auto-resized to max 800px JPEG before coaching • Zero storage
                  </p>
                </button>
              )}
            </div>

            <button
              type="button"
              disabled={!compressed || isAnalyzing}
              onClick={() => compressed && void runCoaching(compressed)}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-400 px-5 py-3 text-sm font-semibold text-neutral-950 transition hover:bg-amber-300 disabled:cursor-not-allowed disabled:bg-neutral-800 disabled:text-neutral-500 cursor-pointer"
            >
              {isAnalyzing ? (
                <>
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-neutral-950 border-t-transparent" />
                  Analyzing Frame...
                </>
              ) : (
                "Coach My Photo"
              )}
            </button>

            {/* Try a Sample Photo Strip */}
            <div className="rounded-2xl border border-neutral-800/80 bg-neutral-900/40 p-4">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-neutral-400">
                  Try a Sample Photo
                </h2>
                <span className="text-[11px] text-neutral-500">
                  Instant local test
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
                      className={`group overflow-hidden rounded-xl border text-left transition cursor-pointer disabled:opacity-50 ${
                        isActive
                          ? "border-amber-400 ring-1 ring-amber-400/50"
                          : "border-neutral-800 hover:border-neutral-600"
                      }`}
                    >
                      <div className="aspect-[4/3] w-full overflow-hidden bg-neutral-950">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={sample.src}
                          alt={sample.label}
                          className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                        />
                      </div>
                      <div className="bg-neutral-900/90 px-2 py-1.5">
                        <p className="truncate text-[11px] font-medium text-neutral-300">
                          {sample.label}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
              </>
            )}
          </section>

          {/* Right Panel: Structured Coaching Cards */}
          <section className="lg:col-span-7">
            <div className="h-full rounded-2xl border border-neutral-800/90 bg-neutral-900/30 p-5 sm:p-6">
              {error && (
                <div
                  role="alert"
                  className="mb-5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200"
                >
                  <span className="font-semibold">Coaching Error:</span> {error}
                </div>
              )}

              {isAnalyzing ? (
                <CoachingSkeleton />
              ) : feedback ? (
                <div className="space-y-4">
                  {/* Hero Voice Cue & Composition Score Banner */}
                  <div className="rounded-2xl border border-amber-400/30 bg-gradient-to-br from-amber-400/12 via-amber-400/5 to-neutral-950/60 p-4 sm:p-5 space-y-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <ScoreBadge score={feedback.composition_score} />
                      <div className="flex items-center gap-2">
                        {inspectedAttempt && (
                          <span className="rounded-full border border-neutral-800 bg-neutral-950/80 px-2.5 py-0.5 font-mono text-[11px] text-neutral-300">
                            {inspectedAttempt.poseName ?? "Free Frame"} • #
                            {inspectedAttempt.id}
                          </span>
                        )}
                        {modelUsed && (
                          <span className="font-mono text-[11px] text-neutral-500">
                            {modelUsed}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-start gap-3">
                      <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-amber-400/30 bg-amber-400/10 text-amber-300">
                        <svg
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.75"
                          className="h-4 w-4"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M12 18.75a6 6 0 0 0 6-6v-1.5m-6 7.5a6 6 0 0 1-6-6v-1.5m6 7.5v3.75m-3.75 0h7.5M12 15.75a3 3 0 0 1-3-3V4.5a3 3 0 1 1 6 0v8.25a3 3 0 0 1-3 3Z"
                          />
                        </svg>
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-300">
                          Voice Cue
                        </p>
                        <p className="mt-0.5 break-words text-base sm:text-lg font-medium leading-snug text-neutral-100">
                          &ldquo;{feedback.voice_cue}&rdquo;
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Clean 2x2 Bento Grid */}
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="rounded-xl border border-neutral-800 bg-neutral-900/70 p-4">
                      <h3 className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-sky-300">
                        Lighting
                      </h3>
                      <p className="break-words text-sm leading-relaxed text-neutral-200">
                        {feedback.lighting_status}
                      </p>
                    </div>

                    <div className="rounded-xl border border-neutral-800 bg-neutral-900/70 p-4">
                      <h3 className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-violet-300">
                        Pose
                      </h3>
                      <p className="break-words text-sm leading-relaxed text-neutral-200">
                        {feedback.pose_tip}
                      </p>
                    </div>

                    <div className="rounded-xl border border-neutral-800 bg-neutral-900/70 p-4">
                      <h3 className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-amber-300">
                        Framing
                      </h3>
                      <p className="break-words text-sm leading-relaxed text-neutral-200">
                        {feedback.framing_fix}
                      </p>
                    </div>

                    <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4">
                      <h3 className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-emerald-300">
                        What Works
                      </h3>
                      <p className="break-words text-sm leading-relaxed text-neutral-200">
                        {feedback.what_works}
                      </p>
                    </div>
                  </div>

                  {/* Post-Rating External Photo Editor Handoff */}
                  {activePhotoSrc && <PolishShotBar imageSrc={activePhotoSrc} />}

                  {/* In-Memory User Feedback & Impact Rating Card */}
                  {sessionHistory.length > 0 && (
                    <FeedbackCard
                      firstScore={firstScore}
                      latestScore={latestScore}
                      attemptCount={sessionHistory.length}
                    />
                  )}
                </div>
              ) : (
                <div className="flex h-full min-h-[380px] flex-col items-center justify-center text-center px-4">
                  <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-neutral-800 bg-neutral-900 text-neutral-400">
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      className="h-6 w-6"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M7.5 3.75H6A2.25 2.25 0 0 0 3.75 6v1.5M16.5 3.75H18A2.25 2.25 0 0 1 20.25 6v1.5m0 9V18A2.25 2.25 0 0 1 18 20.25h-1.5m-9 0H6A2.25 2.25 0 0 1 3.75 18v-1.5M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z"
                      />
                    </svg>
                  </div>
                  <h2 className="text-base font-medium text-neutral-200">
                    Ready for your shot
                  </h2>
                  <p className="mt-1.5 max-w-sm text-sm text-neutral-500">
                    Use the Live Camera or Upload Photo tab to get concrete lighting,
                    pose, and framing directions.
                  </p>

                  {/* 3-Step Onboarding Strip */}
                  <div className="mt-6 grid w-full max-w-md grid-cols-1 gap-2.5 text-left sm:grid-cols-3">
                    <div className="rounded-xl border border-neutral-800/90 bg-neutral-900/60 p-3">
                      <span className="font-mono text-[11px] font-semibold text-cyan-300">
                        01
                      </span>
                      <p className="mt-1 text-xs font-medium text-neutral-200">
                        1. Pick Pose or Upload Inspo
                      </p>
                    </div>
                    <div className="rounded-xl border border-neutral-800/90 bg-neutral-900/60 p-3">
                      <span className="font-mono text-[11px] font-semibold text-amber-300">
                        02
                      </span>
                      <p className="mt-1 text-xs font-medium text-neutral-200">
                        2. Align &amp; Hear Voice Cue
                      </p>
                    </div>
                    <div className="rounded-xl border border-neutral-800/90 bg-neutral-900/60 p-3">
                      <span className="font-mono text-[11px] font-semibold text-emerald-300">
                        03
                      </span>
                      <p className="mt-1 text-xs font-medium text-neutral-200">
                        3. Capture Clean Shot
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </section>
        </div>

        {/* In-Memory Before/After Session Filmstrip */}
        {sessionHistory.length > 0 && (
          <section className="mt-8 rounded-2xl border border-neutral-800/90 bg-neutral-900/35 p-4 sm:p-5">
            <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-neutral-300">
                  Session Progress
                </h2>
                <span className="font-mono text-[11px] text-neutral-500">
                  Last {sessionHistory.length}/5 shots (in-memory)
                </span>
              </div>

              {scoreDelta !== null && (
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex items-center rounded-full border px-3 py-1 font-mono text-xs font-semibold ${
                      scoreDelta > 0
                        ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                        : scoreDelta < 0
                        ? "border-rose-500/40 bg-rose-500/10 text-rose-300"
                        : "border-neutral-700 bg-neutral-800/70 text-neutral-300"
                    }`}
                  >
                    {scoreDelta > 0
                      ? `+${scoreDelta} pt${scoreDelta === 1 ? "" : "s"} improvement`
                      : scoreDelta < 0
                      ? `${scoreDelta} pt${scoreDelta === -1 ? "" : "s"} vs first`
                      : "0 pts steady"}
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowCompare((prev) => !prev)}
                    className={`min-h-[36px] rounded-full border px-3.5 py-1 text-xs font-semibold transition cursor-pointer ${
                      showCompare
                        ? "border-amber-400 bg-amber-400 text-neutral-950"
                        : "border-neutral-700 bg-neutral-900 text-neutral-200 hover:border-neutral-500"
                    }`}
                  >
                    {showCompare ? "Hide Comparison" : "Compare Before & After"}
                  </button>
                </div>
              )}
            </div>

            {/* Interactive Before / After Comparison Slider */}
            {showCompare && sessionHistory.length >= 2 && (
              <div className="mb-5 grid grid-cols-1 gap-4 rounded-2xl border border-neutral-800 bg-neutral-950/70 p-4 lg:grid-cols-12">
                <div className="lg:col-span-7">
                  <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl border border-neutral-800 bg-neutral-950 select-none touch-none">
                    {/* Latest Attempt (Right / Base Layer) */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={sessionHistory[sessionHistory.length - 1].thumbnailUrl}
                      alt="Latest attempt"
                      className="h-full w-full object-cover"
                    />

                    {/* First Attempt (Left / Clipped Layer) */}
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

                    {/* Score Labels */}
                    <span className="pointer-events-none absolute left-2.5 top-2.5 rounded-md border border-neutral-700/80 bg-neutral-950/85 px-2 py-1 font-mono text-[11px] font-semibold text-neutral-200 backdrop-blur-sm">
                      Before • {sessionHistory[0].feedback.composition_score}/10
                    </span>
                    <span className="pointer-events-none absolute right-2.5 top-2.5 rounded-md border border-emerald-500/40 bg-neutral-950/85 px-2 py-1 font-mono text-[11px] font-semibold text-emerald-300 backdrop-blur-sm">
                      After •{" "}
                      {
                        sessionHistory[sessionHistory.length - 1].feedback
                          .composition_score
                      }
                      /10
                    </span>

                    {/* Vertical Divider & Drag Handle */}
                    <div
                      style={{ left: `${compareSlider}%` }}
                      className="pointer-events-none absolute top-0 bottom-0 w-0.5 -translate-x-1/2 bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.7)]"
                    >
                      <div className="absolute left-1/2 top-1/2 flex h-8 w-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-amber-400 bg-neutral-950 text-xs font-bold text-amber-300 shadow">
                        ↔
                      </div>
                    </div>

                    {/* Full-area accessible range slider for mouse & touch */}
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

                <div className="flex flex-col justify-center space-y-3 lg:col-span-5">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-amber-300">
                      Before → After Summary
                    </p>
                    <p className="mt-1 text-sm text-neutral-200">
                      Score moved from{" "}
                      <span className="font-mono font-bold">
                        {sessionHistory[0].feedback.composition_score}/10
                      </span>{" "}
                      to{" "}
                      <span className="font-mono font-bold text-emerald-300">
                        {
                          sessionHistory[sessionHistory.length - 1].feedback
                            .composition_score
                        }
                        /10
                      </span>
                      .
                    </p>
                  </div>
                  <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-3">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-300">
                      Latest Strength
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-neutral-200">
                      {
                        sessionHistory[sessionHistory.length - 1].feedback
                          .what_works
                      }
                    </p>
                  </div>
                  <div className="rounded-xl border border-neutral-800 bg-neutral-900/70 p-3">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-sky-300">
                      Next Micro-Cue
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-neutral-300">
                      {
                        sessionHistory[sessionHistory.length - 1].feedback
                          .voice_cue
                      }
                    </p>
                  </div>
                </div>
              </div>
            )}

            <div className="flex gap-3 overflow-x-auto pb-1">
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
                    className={`w-36 shrink-0 overflow-hidden rounded-xl border text-left transition cursor-pointer ${
                      isSelected
                        ? "border-amber-400 ring-1 ring-amber-400/40 bg-neutral-900"
                        : "border-neutral-800 bg-neutral-900/60 hover:border-neutral-600"
                    }`}
                  >
                    <div className="relative aspect-[4/3] w-full overflow-hidden bg-neutral-950">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={attempt.thumbnailUrl}
                        alt={`Attempt ${index + 1}`}
                        className="h-full w-full object-cover"
                      />
                      <span className="absolute right-1.5 top-1.5 rounded-md border border-neutral-700/80 bg-neutral-950/85 px-1.5 py-0.5 font-mono text-[11px] font-bold text-amber-300">
                        {attempt.feedback.composition_score}/10
                      </span>
                    </div>
                    <div className="px-2.5 py-2">
                      <p className="truncate text-[11px] font-medium text-neutral-200">
                        {attempt.poseName ?? "Free Frame"}
                      </p>
                      <p className="font-mono text-[10px] text-neutral-500">
                        Attempt #{index + 1}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
