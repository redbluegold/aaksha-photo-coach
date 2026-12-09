"use client";

import React, { useState } from "react";

export type ImprovementVerdict =
  | "Yes, noticeably better"
  | "Slightly better"
  | "Still practicing";

interface FeedbackCardProps {
  firstScore?: number | null;
  latestScore?: number | null;
  attemptCount: number;
}

const VERDICT_OPTIONS: ImprovementVerdict[] = [
  "Yes, noticeably better",
  "Slightly better",
  "Still practicing",
];

function StarRatingRow({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (rating: number) => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <span className="text-xs font-medium text-neutral-300">{label}</span>
      <div className="flex items-center gap-1" role="group" aria-label={label}>
        {[1, 2, 3, 4, 5].map((star) => {
          const active = star <= value;
          return (
            <button
              key={star}
              type="button"
              aria-label={`${star} star${star === 1 ? "" : "s"}`}
              aria-pressed={active}
              onClick={() => onChange(star)}
              className={`flex h-8 w-8 items-center justify-center rounded-lg border text-sm transition cursor-pointer ${
                active
                  ? "border-amber-400/50 bg-amber-400/15 text-amber-300"
                  : "border-neutral-800 bg-neutral-950/60 text-neutral-600 hover:border-neutral-600 hover:text-neutral-400"
              }`}
            >
              ★
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default function FeedbackCard({
  firstScore,
  latestScore,
  attemptCount,
}: FeedbackCardProps) {
  const [adviceStars, setAdviceStars] = useState(5);
  const [experienceStars, setExperienceStars] = useState(5);
  const [verdict, setVerdict] = useState<ImprovementVerdict>(
    "Yes, noticeably better"
  );
  const [note, setNote] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [copied, setCopied] = useState(false);

  const hasScoreComparison =
    attemptCount >= 2 &&
    typeof firstScore === "number" &&
    typeof latestScore === "number";

  const handleCopySummary = async () => {
    const scoreLine = hasScoreComparison
      ? `Score Progress: ${firstScore}/10 → ${latestScore}/10`
      : latestScore
      ? `Score: ${latestScore}/10`
      : "";

    const summary = [
      "AAKSHA AI Photography Coach — Session Impact",
      `Advice Helpful: ${adviceStars}/5 ★`,
      `Photo Improvement: ${verdict}`,
      `Website & Experience: ${experienceStars}/5 ★`,
      scoreLine,
      note.trim() ? `Note: ${note.trim()}` : "",
    ]
      .filter(Boolean)
      .join("\n");

    try {
      await navigator.clipboard.writeText(summary);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      // Ignore clipboard failures
    }
  };

  if (submitted) {
    return (
      <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-4 space-y-3 transition-all">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-300">
              Thank You • Session Impact Summary
            </p>
            <p className="mt-0.5 text-xs text-neutral-400">
              Stored in memory only for this session.
            </p>
          </div>
          {hasScoreComparison && (
            <span className="rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-0.5 font-mono text-xs font-semibold text-emerald-200">
              {firstScore}/10 → {latestScore}/10
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-3">
          <div className="rounded-xl border border-neutral-800 bg-neutral-950/60 px-3 py-2">
            <span className="text-neutral-400">Advice Helpful</span>
            <p className="mt-0.5 font-mono font-semibold text-amber-300">
              {adviceStars}/5 ★
            </p>
          </div>
          <div className="rounded-xl border border-neutral-800 bg-neutral-950/60 px-3 py-2">
            <span className="text-neutral-400">Photo Better?</span>
            <p className="mt-0.5 font-medium text-neutral-100">{verdict}</p>
          </div>
          <div className="rounded-xl border border-neutral-800 bg-neutral-950/60 px-3 py-2">
            <span className="text-neutral-400">Experience</span>
            <p className="mt-0.5 font-mono font-semibold text-amber-300">
              {experienceStars}/5 ★
            </p>
          </div>
        </div>

        {note.trim() && (
          <p className="rounded-xl border border-neutral-800 bg-neutral-950/50 px-3 py-2 text-xs italic text-neutral-300">
            &ldquo;{note.trim()}&rdquo;
          </p>
        )}

        <div className="flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => setSubmitted(false)}
            className="rounded-xl border border-neutral-700 px-3 py-1.5 text-xs text-neutral-300 hover:border-neutral-500 hover:text-white cursor-pointer"
          >
            Edit
          </button>
          <button
            type="button"
            onClick={() => void handleCopySummary()}
            className="min-h-[38px] rounded-xl bg-emerald-400 px-3.5 py-1.5 text-xs font-semibold text-neutral-950 transition hover:bg-emerald-300 cursor-pointer"
          >
            {copied ? "Copied!" : "Copy Summary"}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-neutral-800/90 bg-neutral-950/60 p-4 space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-300">
          Rate This Coaching Session
        </h3>
        {hasScoreComparison && (
          <span className="rounded-full border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-emerald-300">
            {firstScore}/10 → {latestScore}/10
          </span>
        )}
      </div>

      <div className="space-y-2.5">
        <StarRatingRow
          label="Advice Helpful?"
          value={adviceStars}
          onChange={setAdviceStars}
        />

        <div className="space-y-1.5">
          <span className="block text-xs font-medium text-neutral-300">
            Did It Make Your Photo Better?
          </span>
          <div className="flex flex-wrap gap-1.5">
            {VERDICT_OPTIONS.map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setVerdict(option)}
                className={`rounded-full border px-3 py-1 text-xs font-medium transition cursor-pointer ${
                  verdict === option
                    ? "border-amber-400/60 bg-amber-400/15 text-amber-200"
                    : "border-neutral-800 bg-neutral-900/70 text-neutral-400 hover:border-neutral-600 hover:text-neutral-200"
                }`}
              >
                {option}
              </button>
            ))}
          </div>
        </div>

        <StarRatingRow
          label="Website & Overall Experience"
          value={experienceStars}
          onChange={setExperienceStars}
        />

        <input
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Any quick thoughts on the camera, ghost guide, or UI?"
          className="w-full rounded-xl border border-neutral-800 bg-neutral-900/70 px-3 py-2 text-xs text-neutral-100 placeholder:text-neutral-500 focus:border-amber-400/50 focus:outline-none"
        />
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => setSubmitted(true)}
          className="min-h-[40px] rounded-xl bg-amber-400 px-4 py-2 text-xs font-semibold text-neutral-950 transition hover:bg-amber-300 cursor-pointer"
        >
          Submit Rating
        </button>
      </div>
    </div>
  );
}
