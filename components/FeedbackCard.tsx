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

function NumericRatingRow({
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
      <span className="text-xs text-[#8E8E93]">{label}</span>
      <div className="flex items-center gap-1" role="group" aria-label={label}>
        {[1, 2, 3, 4, 5].map((score) => {
          const active = score <= value;
          return (
            <button
              key={score}
              type="button"
              aria-label={`Rate ${score} out of 5`}
              aria-pressed={active}
              onClick={() => onChange(score)}
              className={`flex h-7 w-7 items-center justify-center rounded border font-mono text-[11px] tabular-nums transition cursor-pointer ${
                active
                  ? "border-[#F59E0B] bg-[#F59E0B]/15 text-[#F59E0B]"
                  : "border-white/10 bg-[#0A0A0B] text-[#8E8E93] hover:border-white/25 hover:text-[#F4F4F5]"
              }`}
            >
              {score}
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
  const [adviceRating, setAdviceRating] = useState(5);
  const [experienceRating, setExperienceRating] = useState(5);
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
      ? `Score Progress: ${firstScore}/10 -> ${latestScore}/10`
      : latestScore
      ? `Score: ${latestScore}/10`
      : "";

    const summary = [
      "AAKSHA Studio — Session Impact",
      `Advice Helpful: ${adviceRating}/5`,
      `Photo Improvement: ${verdict}`,
      `Website & Experience: ${experienceRating}/5`,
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
      <div className="pt-3 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-[10px] uppercase tracking-wider text-[#F59E0B]">
            Session Impact Summary
          </span>
          {hasScoreComparison && (
            <span className="font-mono text-[11px] tabular-nums text-[#22C55E]">
              {firstScore}/10 → {latestScore}/10
            </span>
          )}
        </div>

        <div className="grid grid-cols-3 divide-x divide-white/10 border-y border-white/10 py-2 text-xs">
          <div className="pr-3">
            <span className="font-mono text-[10px] uppercase text-[#8E8E93]">
              Advice
            </span>
            <p className="mt-0.5 font-mono tabular-nums text-[#F4F4F5]">
              {adviceRating}/5
            </p>
          </div>
          <div className="px-3">
            <span className="font-mono text-[10px] uppercase text-[#8E8E93]">
              Outcome
            </span>
            <p className="mt-0.5 truncate text-[#F4F4F5]">{verdict}</p>
          </div>
          <div className="pl-3">
            <span className="font-mono text-[10px] uppercase text-[#8E8E93]">
              Studio UX
            </span>
            <p className="mt-0.5 font-mono tabular-nums text-[#F4F4F5]">
              {experienceRating}/5
            </p>
          </div>
        </div>

        {note.trim() && (
          <p className="text-xs italic text-[#8E8E93]">
            &ldquo;{note.trim()}&rdquo;
          </p>
        )}

        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => setSubmitted(false)}
            className="rounded border border-white/10 px-2.5 py-1 font-mono text-[11px] uppercase text-[#8E8E93] hover:text-[#F4F4F5] cursor-pointer"
          >
            Edit
          </button>
          <button
            type="button"
            onClick={() => void handleCopySummary()}
            className="rounded bg-[#F59E0B] px-3 py-1 font-mono text-[11px] font-medium uppercase text-black transition hover:bg-[#F59E0B]/90 cursor-pointer"
          >
            {copied ? "Copied" : "Copy Summary"}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="pt-3 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-mono text-[10px] uppercase tracking-wider text-[#8E8E93]">
          Session Rating
        </h3>
        {hasScoreComparison && (
          <span className="font-mono text-[11px] tabular-nums text-[#22C55E]">
            {firstScore}/10 → {latestScore}/10
          </span>
        )}
      </div>

      <div className="space-y-2">
        <NumericRatingRow
          label="Advice helpful?"
          value={adviceRating}
          onChange={setAdviceRating}
        />

        <div className="flex flex-wrap items-center gap-1.5">
          {VERDICT_OPTIONS.map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setVerdict(option)}
              className={`rounded border px-2.5 py-1 text-[11px] transition cursor-pointer ${
                verdict === option
                  ? "border-[#F59E0B] bg-[#F59E0B]/10 text-[#F59E0B]"
                  : "border-white/10 bg-[#0A0A0B] text-[#8E8E93] hover:text-[#F4F4F5]"
              }`}
            >
              {option}
            </button>
          ))}
        </div>

        <NumericRatingRow
          label="Website & experience"
          value={experienceRating}
          onChange={setExperienceRating}
        />

        <div className="flex gap-2">
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Quick note on camera, ghost guide, or UI..."
            className="min-w-0 flex-1 rounded border border-white/10 bg-[#121214] px-2.5 py-1.5 text-xs text-[#F4F4F5] placeholder:text-[#8E8E93]/70 focus:border-[#F59E0B] focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setSubmitted(true)}
            className="shrink-0 rounded bg-[#F59E0B] px-3 py-1.5 font-mono text-[11px] font-medium uppercase text-black transition hover:bg-[#F59E0B]/90 cursor-pointer"
          >
            Submit
          </button>
        </div>
      </div>
    </div>
  );
}
