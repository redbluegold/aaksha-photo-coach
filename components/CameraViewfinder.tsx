"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { POSE_PRESETS, type PosePreset } from "@/lib/poses";
import { processInspoPhoto, type ProcessedInspo } from "@/lib/edgeGhost";

export type CameraFacingMode = "user" | "environment";
export type GhostOpacity = 0.4 | 0.7 | 0;

export interface LiveVoiceCue {
  coachId: number;
  text: string;
}

interface CameraViewfinderProps {
  isAnalyzing: boolean;
  latestCue: LiveVoiceCue | null;
  onAnalyzeFrame: (
    base64: string,
    mimeType: string,
    poseName?: string,
    inspoImage?: string
  ) => Promise<void>;
  onSwitchToUpload: () => void;
}

const LIVE_MAX_WIDTH = 640;
const LIVE_JPEG_QUALITY = 0.7;
const AUTO_COACH_INTERVAL_MS = 12000;

interface CapturedShot {
  fullDataUrl: string;
  coachBase64: string;
  width: number;
  height: number;
  poseName?: string;
  inspoImage?: string;
}

function playShutterClick(): void {
  if (typeof window === "undefined") return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const bufferSize = Math.floor(ctx.sampleRate * 0.045);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.25));
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(2200, now);
    filter.Q.setValueAtTime(1.4, now);

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.45, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.01, now + 0.045);

    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(ctx.destination);
    noise.start(now);

    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(1100, now);
    osc.frequency.exponentialRampToValueAtTime(260, now + 0.03);
    oscGain.gain.setValueAtTime(0.2, now);
    oscGain.gain.exponentialRampToValueAtTime(0.005, now + 0.03);
    osc.connect(oscGain);
    oscGain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.035);

    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 200);
  } catch {
    // Ignore audio errors if blocked by browser autoplay policy
  }
}

const HUD_PILL_BASE =
  "rounded-full border border-white/10 bg-black/60 px-2.5 py-1 text-[11px] font-medium backdrop-blur-md transition cursor-pointer";

export default function CameraViewfinder({
  isAnalyzing,
  latestCue,
  onAnalyzeFrame,
  onSwitchToUpload,
}: CameraViewfinderProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const isAnalyzingRef = useRef(isAnalyzing);
  const lastSpokenCoachIdRef = useRef<number | null>(null);
  const countdownIntervalRef = useRef<number | null>(null);
  const inspoInputRef = useRef<HTMLInputElement | null>(null);

  const [isCameraActive, setIsCameraActive] = useState(false);
  const [isStarting, setIsStarting] = useState(false);
  const [facingMode, setFacingMode] = useState<CameraFacingMode>("user");
  const [showGrid, setShowGrid] = useState(true);
  const [autoCoach, setAutoCoach] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [timerEnabled, setTimerEnabled] = useState(false);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [isFlashing, setIsFlashing] = useState(false);
  const [capturedShot, setCapturedShot] = useState<CapturedShot | null>(null);
  const [shareToast, setShareToast] = useState<string | null>(null);
  const [poseDrawerOpen, setPoseDrawerOpen] = useState(false);
  const [selectedPoseId, setSelectedPoseId] = useState<string | null>(null);
  const [customInspo, setCustomInspo] = useState<ProcessedInspo | null>(null);
  const [isProcessingInspo, setIsProcessingInspo] = useState(false);
  const [pipCollapsed, setPipCollapsed] = useState(false);
  const [ghostOpacity, setGhostOpacity] = useState<GhostOpacity>(0.4);
  const [mirrorGhost, setMirrorGhost] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);

  const activePose: PosePreset | null =
    POSE_PRESETS.find((p) => p.id === selectedPoseId) ?? null;
  const hasActiveGhost = Boolean(activePose || customInspo);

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

  const clearCountdown = useCallback(() => {
    if (countdownIntervalRef.current !== null) {
      window.clearInterval(countdownIntervalRef.current);
      countdownIntervalRef.current = null;
    }
    setCountdown(null);
  }, []);

  const stopCamera = useCallback(() => {
    clearCountdown();
    stopTracks();
    setIsCameraActive(false);
    setAutoCoach(false);
  }, [clearCountdown, stopTracks]);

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
          await videoRef.current.play().catch(() => {});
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
              "No camera was detected on this device. Switch to Upload Photo mode to coach any image."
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

  useEffect(() => {
    return () => {
      clearCountdown();
      stopTracks();
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [clearCountdown, stopTracks]);

  // Speak every new coaching cue keyed by unique coachId timestamp
  useEffect(() => {
    if (!latestCue || latestCue.coachId === lastSpokenCoachIdRef.current) {
      return;
    }
    lastSpokenCoachIdRef.current = latestCue.coachId;

    if (
      !voiceEnabled ||
      typeof window === "undefined" ||
      !("speechSynthesis" in window)
    ) {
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

  // Always draws a brand-new frame directly from videoRef.current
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

    ctx.drawImage(video, 0, 0, targetWidth, targetHeight);
    const dataUrl = canvas.toDataURL("image/jpeg", LIVE_JPEG_QUALITY);
    const base64 = dataUrl.split(",")[1] ?? "";
    if (!base64) return;

    await onAnalyzeFrame(
      base64,
      "image/jpeg",
      customInspo ? "Custom Inspo" : activePose?.name,
      customInspo?.inspoBase64
    );
  }, [isCameraActive, onAnalyzeFrame, activePose, customInspo]);

  const handleInspoUpload = useCallback(async (file: File) => {
    if (!file.type.startsWith("image/")) {
      setCameraError("Please select a valid image file for your inspiration.");
      return;
    }
    setIsProcessingInspo(true);
    setCameraError(null);
    try {
      const processed = await processInspoPhoto(file);
      setCustomInspo(processed);
      setSelectedPoseId(null);
      setPipCollapsed(false);
      setGhostOpacity((prev) => (prev === 0 ? 0.4 : prev));
    } catch (err) {
      setCameraError(
        err instanceof Error ? err.message : "Could not process inspo image."
      );
    } finally {
      setIsProcessingInspo(false);
      if (inspoInputRef.current) {
        inspoInputRef.current.value = "";
      }
    }
  }, []);

  const cycleGhostOpacity = () => {
    setGhostOpacity((prev) => (prev === 0.4 ? 0.7 : prev === 0.7 ? 0 : 0.4));
  };

  const ghostLabel =
    ghostOpacity === 0.4 ? "40%" : ghostOpacity === 0.7 ? "70%" : "Off";

  const executeCleanCapture = useCallback(() => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0 || video.videoHeight === 0) return;

    setIsFlashing(true);
    playShutterClick();
    window.setTimeout(() => setIsFlashing(false), 180);

    const fullCanvas = document.createElement("canvas");
    fullCanvas.width = video.videoWidth;
    fullCanvas.height = video.videoHeight;
    const fullCtx = fullCanvas.getContext("2d");
    if (!fullCtx) return;
    fullCtx.drawImage(video, 0, 0, fullCanvas.width, fullCanvas.height);
    const fullDataUrl = fullCanvas.toDataURL("image/jpeg", 0.92);

    const scale =
      video.videoWidth > LIVE_MAX_WIDTH
        ? LIVE_MAX_WIDTH / video.videoWidth
        : 1;
    const coachCanvas = document.createElement("canvas");
    coachCanvas.width = Math.round(video.videoWidth * scale);
    coachCanvas.height = Math.round(video.videoHeight * scale);
    const coachCtx = coachCanvas.getContext("2d");
    if (!coachCtx) return;
    coachCtx.drawImage(video, 0, 0, coachCanvas.width, coachCanvas.height);
    const coachBase64 =
      coachCanvas.toDataURL("image/jpeg", LIVE_JPEG_QUALITY).split(",")[1] ?? "";

    setCapturedShot({
      fullDataUrl,
      coachBase64,
      width: fullCanvas.width,
      height: fullCanvas.height,
      poseName: customInspo ? "Custom Inspo" : activePose?.name,
      inspoImage: customInspo?.inspoBase64,
    });
  }, [activePose, customInspo]);

  const handleCaptureClick = useCallback(() => {
    if (!isCameraActive || countdown !== null) return;
    if (!timerEnabled) {
      executeCleanCapture();
      return;
    }

    let remaining = 3;
    setCountdown(remaining);
    countdownIntervalRef.current = window.setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        clearCountdown();
        executeCleanCapture();
      } else {
        setCountdown(remaining);
      }
    }, 1000);
  }, [isCameraActive, countdown, timerEnabled, executeCleanCapture, clearCountdown]);

  const createCapturedBlob = useCallback(async (): Promise<Blob | null> => {
    if (!capturedShot) return null;
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.drawImage(img, 0, 0);
        canvas.toBlob((blob) => resolve(blob), "image/jpeg", 0.92);
      };
      img.onerror = () => resolve(null);
      img.src = capturedShot.fullDataUrl;
    });
  }, [capturedShot]);

  const triggerBlobDownload = useCallback((blob: Blob) => {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `aaksha-shot-${Date.now()}.jpg`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }, []);

  const showToast = useCallback((message: string) => {
    setShareToast(message);
    window.setTimeout(() => {
      setShareToast((prev) => (prev === message ? null : prev));
    }, 3000);
  }, []);

  const handleDownloadShot = useCallback(async () => {
    const blob = await createCapturedBlob();
    if (blob) {
      triggerBlobDownload(blob);
    }
  }, [createCapturedBlob, triggerBlobDownload]);

  const handleShareShot = useCallback(async () => {
    const blob = await createCapturedBlob();
    if (!blob) return;

    const file = new File([blob], `aaksha-shot-${Date.now()}.jpg`, {
      type: "image/jpeg",
    });

    const canShareFiles =
      typeof navigator !== "undefined" &&
      typeof navigator.canShare === "function" &&
      navigator.canShare({ files: [file] });

    if (canShareFiles && typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: "Shot coached by AAKSHA",
          text: "Framed with AAKSHA AI Photography Coach",
          files: [file],
        });
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
      }
    }

    triggerBlobDownload(blob);
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(
          "Framed with AAKSHA AI Photography Coach"
        );
      }
      showToast("Photo downloaded & caption copied to clipboard!");
    } catch {
      showToast("Photo downloaded!");
    }
  }, [createCapturedBlob, triggerBlobDownload, showToast]);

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
    <div className="space-y-3">
      {/* Pro Camera Viewfinder with Glassmorphic Top-Corner HUD */}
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

        {/* Translucent Built-In Anatomical Wireframe Ghost Overlay */}
        {isCameraActive && activePose && !customInspo && ghostOpacity > 0 && (
          <div
            aria-hidden="true"
            style={{ opacity: ghostOpacity }}
            className="pointer-events-none absolute inset-0 flex items-center justify-center p-3 transition-opacity duration-200"
          >
            <svg
              viewBox="0 0 300 400"
              fill="none"
              className={`h-full w-auto max-w-full drop-shadow-[0_0_6px_rgba(0,0,0,0.85)] ${
                mirrorGhost ? "-scale-x-100" : ""
              }`}
            >
              <defs>
                <filter
                  id="aaksha-ghost-glow"
                  x="-20%"
                  y="-20%"
                  width="140%"
                  height="140%"
                >
                  <feDropShadow
                    dx="0"
                    dy="0"
                    stdDeviation="2.2"
                    floodColor="#22d3ee"
                    floodOpacity="0.65"
                  />
                </filter>
              </defs>

              {activePose.crosshairs.map((pt, idx) => (
                <g
                  key={`ch-${idx}`}
                  stroke="#fbbf24"
                  strokeOpacity="0.65"
                  strokeWidth="1.2"
                >
                  <line x1={pt.x - 6} y1={pt.y} x2={pt.x + 6} y2={pt.y} />
                  <line x1={pt.x} y1={pt.y - 6} x2={pt.x} y2={pt.y + 6} />
                </g>
              ))}

              {activePose.guidePaths.map((d, idx) => (
                <path
                  key={`guide-${idx}`}
                  d={d}
                  stroke="#fbbf24"
                  strokeOpacity="0.75"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                  strokeDasharray="4 4"
                />
              ))}

              <g filter="url(#aaksha-ghost-glow)">
                {activePose.wireframePaths.map((d, idx) => (
                  <path
                    key={`wf-${idx}`}
                    d={d}
                    stroke="#22d3ee"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeDasharray="6 4"
                  />
                ))}
              </g>
            </svg>
          </div>
        )}

        {/* Custom Inspo Edge-Ghost PNG Overlay */}
        {isCameraActive && customInspo && ghostOpacity > 0 && (
          <div
            aria-hidden="true"
            style={{ opacity: ghostOpacity }}
            className="pointer-events-none absolute inset-0 flex items-center justify-center transition-opacity duration-200"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={customInspo.edgeGhostPngUrl}
              alt=""
              className={`h-full w-full object-contain drop-shadow-[0_0_6px_rgba(34,211,238,0.55)] ${
                mirrorGhost ? "-scale-x-100" : ""
              }`}
            />
          </div>
        )}

        {/* Top-Left HUD: Live Badge + Stop Camera + Collapsible Reference PiP */}
        <div className="absolute left-2.5 top-2.5 z-10 flex flex-col items-start gap-2">
          {isCameraActive && (
            <div className="flex items-center gap-1.5">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-black/60 px-2.5 py-1 font-mono text-[11px] text-neutral-200 backdrop-blur-md">
                <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                LIVE
              </span>
              <button
                type="button"
                onClick={stopCamera}
                className="rounded-full border border-rose-400/30 bg-black/60 px-2.5 py-1 text-[11px] font-medium text-rose-200 backdrop-blur-md transition hover:bg-rose-500/20 cursor-pointer"
              >
                Stop
              </button>
            </div>
          )}

          {customInspo && (
            <div className="max-w-[116px] rounded-xl border border-cyan-400/40 bg-black/75 p-1.5 shadow-lg backdrop-blur-md">
              <div className="flex items-center justify-between gap-1 px-1 pb-1">
                <button
                  type="button"
                  onClick={() => setPipCollapsed((prev) => !prev)}
                  className="text-[10px] font-semibold uppercase tracking-wider text-cyan-300 hover:text-cyan-200 cursor-pointer"
                >
                  {pipCollapsed ? "Inspo +" : "Inspo −"}
                </button>
                <button
                  type="button"
                  aria-label="Remove inspiration photo"
                  onClick={() => setCustomInspo(null)}
                  className="flex h-4 w-4 items-center justify-center rounded text-xs leading-none text-neutral-400 hover:bg-neutral-800 hover:text-white cursor-pointer"
                >
                  ×
                </button>
              </div>
              {!pipCollapsed && (
                <div className="overflow-hidden rounded-lg border border-white/10 bg-neutral-950">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={customInspo.inspoPreviewUrl}
                    alt="Inspiration reference"
                    className="aspect-[4/3] w-full object-cover"
                  />
                </div>
              )}
            </div>
          )}
        </div>

        {/* Top-Right HUD: Glassmorphic Camera & Ghost Pills */}
        <div className="absolute right-2.5 top-2.5 z-10 flex max-w-[68%] flex-wrap justify-end gap-1.5">
          <button
            type="button"
            onClick={() => void handleFlipCamera()}
            className={`${HUD_PILL_BASE} text-neutral-200 hover:border-white/25`}
          >
            {facingMode === "user" ? "Front" : "Rear"}
          </button>

          <button
            type="button"
            onClick={() => setShowGrid((prev) => !prev)}
            className={`${HUD_PILL_BASE} ${
              showGrid
                ? "border-amber-400/40 text-amber-200"
                : "text-neutral-400 hover:text-neutral-200"
            }`}
          >
            Grid {showGrid ? "3×3" : "Off"}
          </button>

          <button
            type="button"
            onClick={handleToggleVoice}
            className={`${HUD_PILL_BASE} ${
              voiceEnabled
                ? "border-emerald-400/40 text-emerald-200"
                : "text-neutral-400 hover:text-neutral-200"
            }`}
          >
            Voice {voiceEnabled ? "On" : "Mute"}
          </button>

          <button
            type="button"
            onClick={() => setTimerEnabled((prev) => !prev)}
            className={`${HUD_PILL_BASE} ${
              timerEnabled
                ? "border-cyan-400/40 text-cyan-200"
                : "text-neutral-400 hover:text-neutral-200"
            }`}
          >
            3s {timerEnabled ? "On" : "Off"}
          </button>

          {isCameraActive && (
            <button
              type="button"
              onClick={() => setAutoCoach((prev) => !prev)}
              className={`${HUD_PILL_BASE} ${
                autoCoach
                  ? "border-amber-400/50 text-amber-200"
                  : "text-neutral-400 hover:text-neutral-200"
              }`}
            >
              Auto 12s
            </button>
          )}

          {hasActiveGhost && (
            <>
              <button
                type="button"
                onClick={cycleGhostOpacity}
                className={`${HUD_PILL_BASE} border-cyan-400/35 text-cyan-200`}
              >
                Ghost {ghostLabel}
              </button>
              <button
                type="button"
                onClick={() => setMirrorGhost((prev) => !prev)}
                className={`${HUD_PILL_BASE} ${
                  mirrorGhost
                    ? "border-cyan-400/45 text-cyan-200"
                    : "text-neutral-300"
                }`}
              >
                Mirror
              </button>
            </>
          )}
        </div>

        {/* 3-Second Countdown Overlay */}
        {countdown !== null && (
          <div
            aria-live="assertive"
            className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-neutral-950/35 backdrop-blur-[1px]"
          >
            <span className="flex h-20 w-20 items-center justify-center rounded-full border-2 border-amber-400/80 bg-neutral-950/80 font-mono text-4xl font-bold text-amber-300 shadow-lg">
              {countdown}
            </span>
          </div>
        )}

        {/* White Shutter Flash Animation */}
        {isFlashing && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-20 bg-white/85 transition-opacity duration-150"
          />
        )}

        {/* Compact Live Voice Cue Banner */}
        {isCameraActive && latestCue && (
          <div className="pointer-events-none absolute bottom-2.5 left-2.5 right-2.5 z-10">
            <div className="rounded-xl border border-amber-400/35 bg-black/75 px-3 py-2 backdrop-blur-md">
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
                  className="min-h-[44px] inline-flex items-center justify-center rounded-xl border border-neutral-700 bg-neutral-900 px-4 py-2 text-xs font-semibold text-neutral-100 transition hover:border-neutral-500 hover:bg-neutral-800 cursor-pointer"
                >
                  Switch to Upload Photo
                </button>
              </div>
            ) : (
              <div className="max-w-xs space-y-3">
                <p className="text-sm font-medium text-neutral-200">
                  Live Studio Viewfinder
                </p>
                <p className="text-xs text-neutral-500">
                  Start your camera for real-time framing, pose ghosts, and
                  spoken coaching cues.
                </p>
                <button
                  type="button"
                  disabled={isStarting}
                  onClick={() => void startCamera(facingMode)}
                  className="min-h-[44px] inline-flex items-center justify-center rounded-xl bg-amber-400 px-5 py-2.5 text-sm font-semibold text-neutral-950 transition hover:bg-amber-300 disabled:opacity-50 cursor-pointer"
                >
                  {isStarting ? "Starting Camera..." : "Start Camera"}
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Strictly 3-Button Bottom Dock */}
      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={() => setPoseDrawerOpen((prev) => !prev)}
          className={`min-h-[44px] rounded-xl border px-3 py-2.5 text-xs sm:text-sm font-semibold transition cursor-pointer ${
            poseDrawerOpen || hasActiveGhost
              ? "border-cyan-400/50 bg-cyan-400/10 text-cyan-200"
              : "border-neutral-800 bg-neutral-900/70 text-neutral-200 hover:border-neutral-600"
          }`}
        >
          Pose &amp; Inspo {poseDrawerOpen ? "▴" : "▾"}
        </button>

        <button
          type="button"
          disabled={!isCameraActive || isAnalyzing}
          onClick={() => void captureAndCoach()}
          className="min-h-[44px] flex items-center justify-center gap-1.5 rounded-xl bg-amber-400 px-3 py-2.5 text-xs sm:text-sm font-semibold text-neutral-950 transition hover:bg-amber-300 disabled:cursor-not-allowed disabled:bg-neutral-800 disabled:text-neutral-500 cursor-pointer"
        >
          {isAnalyzing ? (
            <>
              <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-neutral-950 border-t-transparent" />
              Coaching...
            </>
          ) : (
            "Snap & Coach"
          )}
        </button>

        <button
          type="button"
          disabled={!isCameraActive || countdown !== null}
          onClick={handleCaptureClick}
          className="min-h-[44px] rounded-xl border border-neutral-700 bg-neutral-900 px-3 py-2.5 text-xs sm:text-sm font-semibold text-neutral-100 transition hover:border-neutral-500 hover:bg-neutral-800 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
        >
          {countdown !== null ? `${countdown}s...` : "Capture Shot"}
        </button>
      </div>

      {/* Collapsible Pose & Inspo Drawer */}
      {poseDrawerOpen && (
        <div className="rounded-2xl border border-neutral-800/90 bg-neutral-900/50 p-3.5 space-y-3">
          <input
            ref={inspoInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleInspoUpload(file);
            }}
          />

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => {
                setSelectedPoseId(null);
                setCustomInspo(null);
              }}
              className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition cursor-pointer ${
                selectedPoseId === null && !customInspo
                  ? "border-amber-400/50 bg-amber-400/15 text-amber-200"
                  : "border-neutral-800 bg-neutral-900/70 text-neutral-400 hover:border-neutral-600 hover:text-neutral-200"
              }`}
            >
              Off
            </button>

            <button
              type="button"
              disabled={isProcessingInspo}
              onClick={() => inspoInputRef.current?.click()}
              className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition cursor-pointer disabled:opacity-50 ${
                customInspo
                  ? "border-cyan-400/70 bg-cyan-400/20 text-cyan-100"
                  : "border-dashed border-cyan-400/40 bg-cyan-400/5 text-cyan-300 hover:border-cyan-400/70 hover:bg-cyan-400/10"
              }`}
            >
              {isProcessingInspo ? "Extracting..." : "Upload Inspo"}
            </button>

            {POSE_PRESETS.map((pose) => {
              const isSelected = selectedPoseId === pose.id && !customInspo;
              return (
                <button
                  key={pose.id}
                  type="button"
                  onClick={() => {
                    setCustomInspo(null);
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

          {customInspo ? (
            <p className="text-xs leading-relaxed text-neutral-400">
              <span className="font-medium text-cyan-300">
                Custom Inspo Active:
              </span>{" "}
              Align with the cyan edge-ghost. Coaching compares your angle,
              posture, and lighting directly against your reference.
            </p>
          ) : (
            activePose && (
              <p className="text-xs leading-relaxed text-neutral-400">
                <span className="font-medium text-cyan-300">
                  {activePose.category}:
                </span>{" "}
                {activePose.tip}
              </p>
            )
          )}
        </div>
      )}

      {/* Dismissible Post-Capture Bar */}
      {capturedShot && (
        <div className="rounded-2xl border border-cyan-400/30 bg-neutral-900/70 p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={capturedShot.fullDataUrl}
                alt="Clean captured shot"
                className="h-10 w-14 shrink-0 rounded-lg border border-neutral-800 object-cover"
              />
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-cyan-300">
                  Clean Shot Ready
                </p>
                <p className="font-mono text-[11px] text-neutral-400">
                  {capturedShot.width} × {capturedShot.height}px
                </p>
              </div>
            </div>
            <button
              type="button"
              aria-label="Dismiss captured photo"
              onClick={() => setCapturedShot(null)}
              className="rounded-lg border border-neutral-700 px-2.5 py-1 text-xs text-neutral-400 transition hover:border-neutral-500 hover:text-neutral-100 cursor-pointer"
            >
              ×
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void handleDownloadShot()}
              className="min-h-[44px] flex-1 rounded-xl border border-neutral-700 bg-neutral-950 px-3 py-2 text-xs font-semibold text-neutral-100 transition hover:border-neutral-500 hover:bg-neutral-800 cursor-pointer"
            >
              Download Photo
            </button>
            <button
              type="button"
              onClick={() => void handleShareShot()}
              className="min-h-[44px] flex-1 rounded-xl border border-cyan-400/40 bg-cyan-400/10 px-3 py-2 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-400/20 cursor-pointer"
            >
              Share Shot
            </button>
            <button
              type="button"
              disabled={isAnalyzing || !capturedShot.coachBase64}
              onClick={() =>
                void onAnalyzeFrame(
                  capturedShot.coachBase64,
                  "image/jpeg",
                  capturedShot.poseName,
                  capturedShot.inspoImage
                )
              }
              className="min-h-[44px] w-full sm:w-auto sm:flex-1 rounded-xl bg-amber-400 px-3 py-2 text-xs font-semibold text-neutral-950 transition hover:bg-amber-300 disabled:opacity-50 cursor-pointer"
            >
              Coach This Shot
            </button>
          </div>

          {shareToast && (
            <p
              role="status"
              className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs text-emerald-200"
            >
              {shareToast}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
