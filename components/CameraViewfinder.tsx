"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { POSE_PRESETS, type PosePreset } from "@/lib/poses";
import { processInspoPhoto, type ProcessedInspo } from "@/lib/edgeGhost";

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

    // Crisp mechanical noise burst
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

    // Subtle mechanical latch click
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
      clearCountdown();
      stopTracks();
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [clearCountdown, stopTracks]);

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

    await onAnalyzeFrame(
      base64,
      "image/jpeg",
      customInspo ? "Custom Inspo" : activePose?.name,
      customInspo?.inspoBase64
    );
  }, [isCameraActive, onAnalyzeFrame, activePose, customInspo]);

  const handleInspoUpload = useCallback(
    async (file: File) => {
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
    },
    []
  );

  const cycleGhostOpacity = () => {
    setGhostOpacity((prev) => (prev === 0.4 ? 0.7 : prev === 0.7 ? 0 : 0.4));
  };

  const ghostLabel =
    ghostOpacity === 0.4 ? "40%" : ghostOpacity === 0.7 ? "70%" : "Off";

  const executeCleanCapture = useCallback(() => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0 || video.videoHeight === 0) return;

    // Trigger brief white flash + synthesized shutter click
    setIsFlashing(true);
    playShutterClick();
    window.setTimeout(() => setIsFlashing(false), 180);

    // Full-resolution clean frame (no grid or ghost SVG burned in)
    const fullCanvas = document.createElement("canvas");
    fullCanvas.width = video.videoWidth;
    fullCanvas.height = video.videoHeight;
    const fullCtx = fullCanvas.getContext("2d");
    if (!fullCtx) return;
    fullCtx.drawImage(video, 0, 0, fullCanvas.width, fullCanvas.height);
    const fullDataUrl = fullCanvas.toDataURL("image/jpeg", 0.92);

    // Compressed frame for /api/coach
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

  const handleDownloadShot = useCallback(async () => {
    const blob = await createCapturedBlob();
    if (blob) {
      triggerBlobDownload(blob);
    }
  }, [createCapturedBlob, triggerBlobDownload]);

  const showToast = useCallback((message: string) => {
    setShareToast(message);
    window.setTimeout(() => {
      setShareToast((prev) => (prev === message ? null : prev));
    }, 3000);
  }, []);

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

    // Desktop / unsupported fallback: download photo + copy caption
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
                <filter id="aaksha-ghost-glow" x="-20%" y="-20%" width="140%" height="140%">
                  <feDropShadow dx="0" dy="0" stdDeviation="2.2" floodColor="#22d3ee" floodOpacity="0.65" />
                </filter>
              </defs>

              {/* Subtle Rule-of-Thirds & Joint Crosshair Markers */}
              {activePose.crosshairs.map((pt, idx) => (
                <g key={`ch-${idx}`} stroke="#fbbf24" strokeOpacity="0.65" strokeWidth="1.2">
                  <line x1={pt.x - 6} y1={pt.y} x2={pt.x + 6} y2={pt.y} />
                  <line x1={pt.x} y1={pt.y - 6} x2={pt.x} y2={pt.y + 6} />
                </g>
              ))}

              {/* Eye-Level, Shoulder Slope & Head Centerline Guides */}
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

              {/* Primary Anatomical Wireframe */}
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

        {/* Collapsible Reference PiP Card (Top-Left) */}
        {customInspo && (
          <div className="absolute left-3 top-12 z-10 max-w-[120px] rounded-xl border border-cyan-400/40 bg-neutral-950/90 p-1.5 shadow-lg backdrop-blur-md">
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
              <div className="overflow-hidden rounded-lg border border-neutral-800 bg-neutral-950">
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

        {/* 3-Second Countdown Overlay */}
        {countdown !== null && (
          <div
            aria-live="assertive"
            className="pointer-events-none absolute inset-0 flex items-center justify-center bg-neutral-950/35 backdrop-blur-[1px]"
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
            className="pointer-events-none absolute inset-0 bg-white/85 transition-opacity duration-150"
          />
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
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={isStarting}
          onClick={() =>
            isCameraActive ? stopCamera() : void startCamera(facingMode)
          }
          className={`min-w-[110px] flex-1 rounded-xl border px-3.5 py-2.5 text-sm font-semibold transition cursor-pointer disabled:opacity-50 ${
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
          disabled={!isCameraActive || countdown !== null}
          onClick={handleCaptureClick}
          className="min-w-[120px] flex-1 rounded-xl border border-cyan-400/40 bg-cyan-400/10 px-3.5 py-2.5 text-sm font-semibold text-cyan-200 transition hover:bg-cyan-400/20 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
        >
          {countdown !== null ? `Timer (${countdown}s)` : "Capture Shot"}
        </button>

        <button
          type="button"
          disabled={!isCameraActive || isAnalyzing}
          onClick={() => void captureAndCoach()}
          className="min-w-[130px] flex-[1.2] flex items-center justify-center gap-2 rounded-xl bg-amber-400 px-3.5 py-2.5 text-sm font-semibold text-neutral-950 transition hover:bg-amber-300 disabled:cursor-not-allowed disabled:bg-neutral-800 disabled:text-neutral-500 cursor-pointer"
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

      {/* Clean Captured Shot Preview & Download */}
      {capturedShot && (
        <div className="rounded-2xl border border-cyan-400/30 bg-neutral-900/70 p-3.5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
                Clean Shutter Capture
              </p>
              <p className="font-mono text-[11px] text-neutral-400">
                {capturedShot.width} × {capturedShot.height}px • Grid &amp; Ghost Free
              </p>
            </div>
            <button
              type="button"
              onClick={() => setCapturedShot(null)}
              className="rounded-lg border border-neutral-700 px-2.5 py-1 text-[11px] text-neutral-400 transition hover:border-neutral-500 hover:text-neutral-100 cursor-pointer"
            >
              Discard
            </button>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="w-full overflow-hidden rounded-xl border border-neutral-800 bg-neutral-950 sm:w-28 sm:shrink-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={capturedShot.fullDataUrl}
                alt="Clean captured shot"
                className="aspect-[4/3] w-full object-cover"
              />
            </div>
            <div className="flex flex-1 flex-wrap gap-2">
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

      {/* Studio Camera Controls */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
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

        <button
          type="button"
          onClick={() => setTimerEnabled((prev) => !prev)}
          className={`col-span-2 sm:col-span-1 rounded-xl border px-3 py-2 text-xs font-medium transition cursor-pointer ${
            timerEnabled
              ? "border-cyan-400/40 bg-cyan-400/10 text-cyan-200"
              : "border-neutral-800 bg-neutral-900/60 text-neutral-400 hover:border-neutral-600"
          }`}
        >
          3s Timer: {timerEnabled ? "On" : "Off"}
        </button>
      </div>

      {/* Pose Inspo & Ghost Overlay Selector */}
      <div className="rounded-2xl border border-neutral-800/80 bg-neutral-900/40 p-3.5 space-y-3">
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
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-neutral-400">
            Pose Guide
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              disabled={!hasActiveGhost}
              onClick={cycleGhostOpacity}
              className="rounded-lg border border-neutral-800 bg-neutral-900/80 px-2.5 py-1 text-[11px] font-medium text-cyan-300 transition hover:border-neutral-600 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
            >
              Ghost: {ghostLabel}
            </button>
            <button
              type="button"
              disabled={!hasActiveGhost}
              onClick={() => setMirrorGhost((prev) => !prev)}
              className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer ${
                mirrorGhost && hasActiveGhost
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
            <span className="font-medium text-cyan-300">Custom Inspo Active:</span>{" "}
            Align with the cyan edge-ghost. Coaching will compare your angle, posture, and lighting directly against your reference photo.
          </p>
        ) : (
          activePose && (
            <p className="text-xs leading-relaxed text-neutral-400">
              <span className="font-medium text-cyan-300">{activePose.category}:</span>{" "}
              {activePose.tip}
            </p>
          )
        )}
      </div>
    </div>
  );
}
