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
          : "border-b border-white/10 py-3 space-y-2"
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono text-[10px] uppercase tracking-wider text-[#8E8E93]">
          Post-Shot Export
        </span>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => void handleOpenEditor("https://edit.photo/")}
            className="min-h-[34px] rounded border border-white/10 bg-[#121214] px-2.5 py-1 font-mono text-[11px] text-[#F4F4F5] transition hover:border-[#F59E0B] hover:text-[#F59E0B] cursor-pointer"
          >
            Edit.photo ↗
          </button>
          <button
            type="button"
            onClick={() => void handleOpenEditor("https://www.photopea.com/")}
            className="min-h-[34px] rounded border border-white/10 bg-[#121214] px-2.5 py-1 font-mono text-[11px] text-[#F4F4F5] transition hover:border-[#F59E0B] hover:text-[#F59E0B] cursor-pointer"
          >
            Photopea ↗
          </button>
          {canMobileShare && (
            <button
              type="button"
              onClick={() => void handleMobileAppShare()}
              className="min-h-[34px] rounded border border-white/15 bg-[#121214] px-2.5 py-1 font-mono text-[11px] text-[#F4F4F5] transition hover:border-white/30 cursor-pointer"
            >
              Share
            </button>
          )}
        </div>
      </div>

      {toast && (
        <p role="status" className="font-mono text-[11px] text-[#F59E0B]">
          {toast}
        </p>
      )}
    </div>
  );
}
