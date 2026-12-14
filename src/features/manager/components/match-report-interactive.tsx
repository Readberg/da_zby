"use client";

import { useState } from "react";
import { cx } from "@/lib/cx";
import type { MatchDetail } from "@/server/api/v1/schemas/manager";
import { MatchPitchReplay } from "./match-pitch-replay";

type Labels = {
  chronicle: string;
  minute: string;
  replay: {
    title: string;
    play: string;
    pause: string;
    restart: string;
    speed: string;
    boardLabel: string;
  };
};

/**
 * Interactive 2D broadcast pitch + clickable chronicle for a finished match.
 * Clicking any chronicle line seeks the 2D pitch straight to that exact minute.
 */
export function MatchReportInteractive({
  match,
  eventTexts,
  labels,
}: {
  match: MatchDetail;
  eventTexts: string[];
  labels: Labels;
}) {
  const [jump, setJump] = useState<{ minute: number; seq: number } | null>(null);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);

  return (
    <div className="flex flex-col gap-6">
      {match.homeLineup && match.awayLineup && (
        <MatchPitchReplay
          matchId={match.id}
          home={match.home}
          away={match.away}
          homeLineup={match.homeLineup}
          awayLineup={match.awayLineup}
          events={match.events}
          eventTexts={eventTexts}
          labels={{ ...labels.replay, minute: labels.minute }}
          activeMinute={jump}
          onSelectEvent={setSelectedIdx}
        />
      )}

      <section aria-labelledby="chronicle-title" className="flex flex-col gap-3">
        <h3 id="chronicle-title" className="text-h3 font-semibold text-ink">
          {labels.chronicle}
        </h3>
        <ol className="flex flex-col gap-1.5">
          {match.events.map((event, index) => {
            const isSelected = selectedIdx === index;
            const clickable = Boolean(match.homeLineup && match.awayLineup);
            return (
              <li key={index}>
                <button
                  type="button"
                  disabled={!clickable}
                  onClick={() => {
                    setSelectedIdx(index);
                    setJump((prev) => ({ minute: event.m, seq: (prev?.seq ?? 0) + 1 }));
                  }}
                  className={cx(
                    "flex w-full items-center gap-3 rounded-sm border px-3 py-2 text-left text-sm transition-colors",
                    clickable && "cursor-pointer hover:bg-surface-hover/60",
                    event.t === "goal"
                      ? "border-accent/60 bg-accent/10 font-semibold text-ink"
                      : event.t === "red_card"
                        ? "border-danger/50 bg-danger/10 text-danger"
                        : event.t === "yellow_card"
                          ? "border-accent/35 bg-surface text-ink"
                          : "border-line bg-surface text-ink",
                    isSelected && "ring-1 ring-accent",
                  )}
                >
                  <span className="w-10 shrink-0 text-xs font-semibold text-muted tabular-nums">
                    {labels.minute.replace("{m}", String(event.m))}
                  </span>
                  <span className="min-w-0 flex-1">{eventTexts[index]}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </section>
    </div>
  );
}
