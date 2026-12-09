"use client";

import React, { useEffect, useState } from "react";
import {
  canShareFilesInBrowser,
  openInExternalEditor,
  shareToMobileEditorApp,
} from "@/lib/editorHandoff";

interface PolishShotBarProps {
  imageSrc: string;
  compact?: boolean;
}

export default function PolishShotBar({
  imageSrc,
  compact = false,
}: PolishShotBarProps) {
  const [canMobileShare, setCanMobileShare] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    setCanMobileShare(canShareFilesInBrowser());
  }, []);

  const showToastMessage = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3500);
  };

  const handleOpenEditor = async (editorUrl: string) => {
    try {
      const msg = await openInExternalEditor(imageSrc, editorUrl);
      showToastMessage(msg);
    } catch {
      showToastMessage("Could not prepare image for editor.");
    }
  };

  const handleMobileAppShare = async () => {
    try {
      const shared = await shareToMobileEditorApp(imageSrc);
      if (!shared) {
        showToastMessage("Mobile share sheet is unavailable on this browser.");
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      showToastMessage("Could not open mobile share sheet.");
    }
  };

  return (
    <div
      className={
        compact
          ? "w-full space-y-1.5 border-t border-white/10 pt-2"
          : "rounded-xl border border-neutral-800 bg-neutral-950/60 p-3.5 space-y-2.5"
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
          Polish Your Shot
        </span>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => void handleOpenEditor("https://edit.photo/")}
            className="min-h-[36px] rounded-lg border border-neutral-700 bg-neutral-900 px-2.5 py-1 text-xs font-medium text-neutral-100 transition hover:border-cyan-400/50 hover:text-cyan-200 cursor-pointer"
          >
            Edit in Edit.photo ↗
          </button>
          <button
            type="button"
            onClick={() => void handleOpenEditor("https://www.photopea.com/")}
            className="min-h-[36px] rounded-lg border border-neutral-700 bg-neutral-900 px-2.5 py-1 text-xs font-medium text-neutral-100 transition hover:border-amber-400/50 hover:text-amber-200 cursor-pointer"
          >
            Edit in Photopea ↗
          </button>
          {canMobileShare && (
            <button
              type="button"
              onClick={() => void handleMobileAppShare()}
              className="min-h-[36px] rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-200 transition hover:bg-emerald-500/20 cursor-pointer"
            >
              Open in Mobile App
            </button>
          )}
        </div>
      </div>

      {toast && (
        <p
          role="status"
          className="rounded-lg border border-cyan-400/30 bg-cyan-400/10 px-3 py-1.5 text-xs text-cyan-200"
        >
          {toast}
        </p>
      )}
    </div>
  );
}
