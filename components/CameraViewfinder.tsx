"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { POSE_PRESETS, type PosePreset } from "@/lib/poses";

export type CameraFacingMode = "user" | "environment";
export type GhostOpacity = 0.4 | 0.7 | 0;

export interface LiveVoiceCue {
  id: number;
  text: string;
}

interface CameraViewfinderProps {
  isAnalyzing: boolean;
  latestCue: LiveVoiceCue | null;
  onAnalyzeFrame: (
    base64: string,
    mimeType: string,
    poseName?: string
  ) => Promise<void>;
  onSwitchToUpload: () => void;
}

const LIVE_MAX_WIDTH = 640;
const LIVE_JPEG_QUALITY = 0.7;
const AUTO_COACH_INTERVAL_MS = 12000;

export default function CameraViewfinder({
  isAnalyzing,
  latestCue,
  onAnalyzeFrame,
  onSwitchToUpload,
}: CameraViewfinderProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const isAnalyzingRef = useRef(isAnalyzing);
  const lastSpokenCueIdRef = useRef<number | null>(null);

  const [isCameraActive, setIsCameraActive] = useState(false);
  const [isStarting, setIsStarting] = useState(false);
  const [facingMode, setFacingMode] = useState<CameraFacingMode>("user");
  const [showGrid, setShowGrid] = useState(true);
  const [autoCoach, setAutoCoach] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [selectedPoseId, setSelectedPoseId] = useState<string | null>(null);
  const [ghostOpacity, setGhostOpacity] = useState<GhostOpacity>(0.4);
  const [mirrorGhost, setMirrorGhost] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);

  const activePose: PosePreset | null =
    POSE_PRESETS.find((p) => p.id === selectedPoseId) ?? null;

  useEffect(() => {
    isAnalyzingRef.current = isAnalyzing;
  }, [isAnalyzing]);

  const stopTracks = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const stopCamera = useCallback(() => {
    stopTracks();
    setIsCameraActive(false);
    setAutoCoach(false);
  }, [stopTracks]);

  const startCamera = useCallback(
    async (targetFacing: CameraFacingMode) => {
      if (
        typeof navigator === "undefined" ||
        !navigator.mediaDevices ||
        !navigator.mediaDevices.getUserMedia
      ) {
        setCameraError(
          "Camera access is not supported in this browser or requires HTTPS."
        );
        return;
      }

      setIsStarting(true);
      setCameraError(null);

      // Always release existing hardware tracks before requesting a new stream
      stopTracks();

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: targetFacing },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {
            // autoPlay + muted handles playback on most mobile browsers
          });
        }
        setIsCameraActive(true);
      } catch (err) {
        stopTracks();
        setIsCameraActive(false);
        setAutoCoach(false);

        if (err instanceof DOMException) {
          if (
            err.name === "NotAllowedError" ||
            err.name === "PermissionDeniedError"
          ) {
            setCameraError(
              "Camera permission was denied. Allow camera access in your browser settings or upload a photo instead."
            );
          } else if (
            err.name === "NotFoundError" ||
            err.name === "DevicesNotFoundError"
          ) {
            setCameraError(
              "No camera was detected on this device. You can switch to Upload Photo mode to coach any image."
            );
          } else {
            setCameraError(
              err.message || "Unable to start camera. Try Upload Photo mode."
            );
          }
        } else {
          setCameraError("Unable to access camera. Try Upload Photo mode.");
        }
      } finally {
        setIsStarting(false);
      }
    },
    [stopTracks]
  );

  // Release hardware tracks and cancel speech synthesis on unmount / tab switch
  useEffect(() => {
    return () => {
      stopTracks();
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [stopTracks]);

  // Speak new voice cues when voice coaching is enabled
  useEffect(() => {
    if (!latestCue || latestCue.id === lastSpokenCueIdRef.current) {
      return;
    }
    lastSpokenCueIdRef.current = latestCue.id;

    if (!voiceEnabled || typeof window === "undefined" || !("speechSynthesis" in window)) {
      return;
    }

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(latestCue.text);
    utterance.rate = 1.02;
    utterance.pitch = 1.0;
    window.speechSynthesis.speak(utterance);
  }, [latestCue, voiceEnabled]);

  const handleToggleVoice = () => {
    setVoiceEnabled((prev) => {
      const next = !prev;
      if (!next && typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
      return next;
    });
  };

  const handleFlipCamera = async () => {
    const nextFacing: CameraFacingMode =
      facingMode === "user" ? "environment" : "user";
    setFacingMode(nextFacing);
    if (isCameraActive) {
      await startCamera(nextFacing);
    }
  };

  const captureAndCoach = useCallback(async () => {
    const video = videoRef.current;
    if (!video || !isCameraActive || isAnalyzingRef.current) return;
    if (video.videoWidth === 0 || video.videoHeight === 0) return;

    const scale =
      video.videoWidth > LIVE_MAX_WIDTH
        ? LIVE_MAX_WIDTH / video.videoWidth
        : 1;
    const targetWidth = Math.round(video.videoWidth * scale);
    const targetHeight = Math.round(video.videoHeight * scale);

    const canvas = document.createElement("canvas");
    canvas.width = targetWidth;
    canvas.height = targetHeight;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Draw un-mirrored frame so Gemini's left/right directional cues stay accurate
    ctx.drawImage(video, 0, 0, targetWidth, targetHeight);
    const dataUrl = canvas.toDataURL("image/jpeg", LIVE_JPEG_QUALITY);
    const base64 = dataUrl.split(",")[1] ?? "";
    if (!base64) return;

    await onAnalyzeFrame(base64, "image/jpeg", activePose?.name);
  }, [isCameraActive, onAnalyzeFrame, activePose]);

  const cycleGhostOpacity = () => {
    setGhostOpacity((prev) => (prev === 0.4 ? 0.7 : prev === 0.7 ? 0 : 0.4));
  };

  const ghostLabel =
    ghostOpacity === 0.4 ? "40%" : ghostOpacity === 0.7 ? "70%" : "Off";

  // Auto-Coach (12s) interval
  useEffect(() => {
    if (!autoCoach || !isCameraActive) return;

    const intervalId = window.setInterval(() => {
      if (!isAnalyzingRef.current) {
        void captureAndCoach();
      }
    }, AUTO_COACH_INTERVAL_MS);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [autoCoach, isCameraActive, captureAndCoach]);

  return (
    <div className="space-y-4">
      {/* Viewfinder Frame */}
      <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl border border-neutral-800 bg-neutral-950">
        <video
          ref={videoRef}
          playsInline
          autoPlay
          muted
          className={`h-full w-full object-cover ${
            facingMode === "user" ? "-scale-x-100" : ""
          } ${isCameraActive ? "opacity-100" : "opacity-0"}`}
        />

        {/* Rule-of-Thirds (3x3) Grid Overlay */}
        {isCameraActive && showGrid && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
          >
            <div className="absolute left-1/3 top-0 bottom-0 w-px bg-white/25" />
            <div className="absolute left-2/3 top-0 bottom-0 w-px bg-white/25" />
            <div className="absolute top-1/3 left-0 right-0 h-px bg-white/25" />
            <div className="absolute top-2/3 left-0 right-0 h-px bg-white/25" />
          </div>
        )}

        {/* Translucent Pose Ghost Silhouette Overlay */}
        {isCameraActive && activePose && ghostOpacity > 0 && (
          <div
            aria-hidden="true"
            style={{ opacity: ghostOpacity }}
            className="pointer-events-none absolute inset-0 flex items-center justify-center p-3 transition-opacity duration-200"
          >
            <svg
              viewBox="0 0 300 400"
              fill="none"
              className={`h-full w-auto max-w-full drop-shadow-[0_0_8px_rgba(34,211,238,0.35)] ${
                mirrorGhost ? "-scale-x-100" : ""
              }`}
            >
              {activePose.paths.map((d, idx) => (
                <path
                  key={idx}
                  d={d}
                  stroke="#22d3ee"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeDasharray="6 5"
                />
              ))}
            </svg>
          </div>
        )}

        {/* Top Viewfinder Status Pills */}
        {isCameraActive && (
          <div className="pointer-events-none absolute left-3 right-3 top-3 flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-neutral-700/70 bg-neutral-950/75 px-2.5 py-1 font-mono text-[11px] text-neutral-200 backdrop-blur-sm">
              <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
              LIVE • {facingMode === "user" ? "FRONT" : "REAR"}
            </span>
            {autoCoach && (
              <span className="rounded-full border border-amber-400/40 bg-amber-400/15 px-2.5 py-1 font-mono text-[11px] text-amber-300 backdrop-blur-sm">
                AUTO 12s
              </span>
            )}
          </div>
        )}

        {/* Compact Live Voice Cue Banner */}
        {isCameraActive && latestCue && (
          <div className="pointer-events-none absolute bottom-3 left-3 right-3">
            <div className="rounded-xl border border-amber-400/35 bg-neutral-950/85 px-3.5 py-2.5 backdrop-blur-md">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-amber-300">
                Voice Cue
              </p>
              <p className="mt-0.5 text-sm font-medium leading-snug text-neutral-100">
                &ldquo;{latestCue.text}&rdquo;
              </p>
            </div>
          </div>
        )}

        {/* Idle / Error Overlay */}
        {!isCameraActive && (
          <div className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
            {cameraError ? (
              <div className="max-w-sm space-y-3">
                <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full border border-rose-500/40 bg-rose-500/10 text-rose-300">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    className="h-5 w-5"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M12 9v3.75m9-.75a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9 3.75h.008v.008H12v-.008Z"
                    />
                  </svg>
                </div>
                <p className="text-sm text-rose-200">{cameraError}</p>
                <button
                  type="button"
                  onClick={onSwitchToUpload}
                  className="inline-flex items-center justify-center rounded-xl border border-neutral-700 bg-neutral-900 px-4 py-2 text-xs font-semibold text-neutral-100 transition hover:border-neutral-500 hover:bg-neutral-800 cursor-pointer"
                >
                  Switch to Upload Photo
                </button>
              </div>
            ) : (
              <div className="max-w-xs space-y-3">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-neutral-800 bg-neutral-900 text-neutral-300">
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
                      d="m15.75 10.5 4.72-4.72a.75.75 0 0 1 1.28.53v11.38a.75.75 0 0 1-1.28.53l-4.72-4.72M4.5 18.75h9a2.25 2.25 0 0 0 2.25-2.25v-9a2.25 2.25 0 0 0-2.25-2.25h-9A2.25 2.25 0 0 0 2.25 7.5v9a2.25 2.25 0 0 0 2.25 2.25Z"
                    />
                  </svg>
                </div>
                <p className="text-sm font-medium text-neutral-200">
                  Live Studio Viewfinder
                </p>
                <p className="text-xs text-neutral-500">
                  Start your camera for real-time framing, Rule-of-Thirds grid,
                  and spoken coaching cues.
                </p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Primary Camera Actions */}
      <div className="flex gap-2.5">
        <button
          type="button"
          disabled={isStarting}
          onClick={() =>
            isCameraActive ? stopCamera() : void startCamera(facingMode)
          }
          className={`flex-1 rounded-xl border px-4 py-2.5 text-sm font-semibold transition cursor-pointer disabled:opacity-50 ${
            isCameraActive
              ? "border-rose-500/40 bg-rose-500/10 text-rose-200 hover:bg-rose-500/20"
              : "border-neutral-700 bg-neutral-900 text-neutral-100 hover:border-neutral-500 hover:bg-neutral-800"
          }`}
        >
          {isStarting
            ? "Starting..."
            : isCameraActive
            ? "Stop Camera"
            : "Start Camera"}
        </button>

        <button
          type="button"
          disabled={!isCameraActive || isAnalyzing}
          onClick={() => void captureAndCoach()}
          className="flex-[1.4] flex items-center justify-center gap-2 rounded-xl bg-amber-400 px-4 py-2.5 text-sm font-semibold text-neutral-950 transition hover:bg-amber-300 disabled:cursor-not-allowed disabled:bg-neutral-800 disabled:text-neutral-500 cursor-pointer"
        >
          {isAnalyzing ? (
            <>
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-neutral-950 border-t-transparent" />
              Coaching...
            </>
          ) : (
            "Snap & Coach"
          )}
        </button>
      </div>

      {/* Studio Camera Controls */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <button
          type="button"
          onClick={() => void handleFlipCamera()}
          className="rounded-xl border border-neutral-800 bg-neutral-900/60 px-3 py-2 text-xs font-medium text-neutral-300 transition hover:border-neutral-600 hover:text-white cursor-pointer"
        >
          {facingMode === "user" ? "Flip: Front" : "Flip: Rear"}
        </button>

        <button
          type="button"
          onClick={() => setShowGrid((prev) => !prev)}
          className={`rounded-xl border px-3 py-2 text-xs font-medium transition cursor-pointer ${
            showGrid
              ? "border-amber-400/40 bg-amber-400/10 text-amber-200"
              : "border-neutral-800 bg-neutral-900/60 text-neutral-400 hover:border-neutral-600"
          }`}
        >
          Grid: {showGrid ? "3×3 On" : "Off"}
        </button>

        <button
          type="button"
          disabled={!isCameraActive}
          onClick={() => setAutoCoach((prev) => !prev)}
          className={`rounded-xl border px-3 py-2 text-xs font-medium transition cursor-pointer disabled:cursor-not-allowed disabled:opacity-45 ${
            autoCoach
              ? "border-amber-400/40 bg-amber-400/10 text-amber-200"
              : "border-neutral-800 bg-neutral-900/60 text-neutral-400 hover:border-neutral-600"
          }`}
        >
          Auto (12s): {autoCoach ? "On" : "Off"}
        </button>

        <button
          type="button"
          onClick={handleToggleVoice}
          className={`rounded-xl border px-3 py-2 text-xs font-medium transition cursor-pointer ${
            voiceEnabled
              ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-200"
              : "border-neutral-800 bg-neutral-900/60 text-neutral-400 hover:border-neutral-600"
          }`}
        >
          Voice: {voiceEnabled ? "On" : "Mute"}
        </button>
      </div>

      {/* Pose Inspo & Ghost Overlay Selector */}
      <div className="rounded-2xl border border-neutral-800/80 bg-neutral-900/40 p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-neutral-400">
            Pose Guide
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={!activePose}
              onClick={cycleGhostOpacity}
              className="rounded-lg border border-neutral-800 bg-neutral-900/80 px-2.5 py-1 text-[11px] font-medium text-cyan-300 transition hover:border-neutral-600 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
            >
              Ghost: {ghostLabel}
            </button>
            <button
              type="button"
              disabled={!activePose}
              onClick={() => setMirrorGhost((prev) => !prev)}
              className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer ${
                mirrorGhost && activePose
                  ? "border-cyan-400/40 bg-cyan-400/10 text-cyan-200"
                  : "border-neutral-800 bg-neutral-900/80 text-neutral-300 hover:border-neutral-600"
              }`}
            >
              Mirror {mirrorGhost ? "On" : "Off"}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedPoseId(null)}
            className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition cursor-pointer ${
              selectedPoseId === null
                ? "border-amber-400/50 bg-amber-400/15 text-amber-200"
                : "border-neutral-800 bg-neutral-900/70 text-neutral-400 hover:border-neutral-600 hover:text-neutral-200"
            }`}
          >
            Off
          </button>
          {POSE_PRESETS.map((pose) => {
            const isSelected = selectedPoseId === pose.id;
            return (
              <button
                key={pose.id}
                type="button"
                onClick={() => {
                  setSelectedPoseId(pose.id);
                  if (ghostOpacity === 0) setGhostOpacity(0.4);
                }}
                className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition cursor-pointer ${
                  isSelected
                    ? "border-cyan-400/60 bg-cyan-400/15 text-cyan-200"
                    : "border-neutral-800 bg-neutral-900/70 text-neutral-300 hover:border-neutral-600 hover:text-white"
                }`}
              >
                {pose.name}
              </button>
            );
          })}
        </div>

        {activePose && (
          <p className="text-xs leading-relaxed text-neutral-400">
            <span className="font-medium text-cyan-300">{activePose.category}:</span>{" "}
            {activePose.tip}
          </p>
        )}
      </div>
    </div>
  );
}
