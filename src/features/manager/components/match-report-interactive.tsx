"use client";

import { useCallback, useState } from "react";
import { cx } from "@/lib/cx";
import type { MatchDetail } from "@/server/api/v1/schemas/manager";
import { MatchPitchReplay, type ReplayLabels } from "./match-pitch-replay";

type Labels = {
  chronicle: string;
  minute: string;
  roundLabel: string;
  replay: Omit<ReplayLabels, "minute"> & {
    spoilerFree?: string;
    noEventsYet?: string;
  };
};

/**
 * Match Centre 2.0 interactive layout:
 * - Compact header with round info + spoiler-free toggle.
 * - Desktop: 2-column grid (2D Canvas pitch player on the left, live-synced chronicle on the right).
 * - Mobile: full-width pitch on top, chronicle stacked below.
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
  const [spoilerFree, setSpoilerFree] = useState(false);
  const [liveProgress, setLiveProgress] = useState({ minute: 0, hg: 0, ag: 0, finished: false });

  const handleProgress = useCallback(
    (state: { minute: number; hg: number; ag: number; finished: boolean }) => {
      setLiveProgress(state);
    },
    [],
  );

  const handleRevealResult = useCallback(() => {
    setSpoilerFree(false);
  }, []);

  const visibleEvents = match.events
    .map((event, index) => ({ event, index }))
    .filter(({ event }) => !spoilerFree || liveProgress.finished || event.m <= liveProgress.minute);

  return (
    <div className="flex flex-col gap-4">
      {/* Compact Match Centre header bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2.5">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-xs font-medium text-muted">{labels.roundLabel}</span>
          <span className="text-line" aria-hidden="true">
            ·
          </span>
          <span className="font-semibold text-ink">{match.home.name}</span>
          <span className="rounded-sm border border-line bg-bg px-2 py-0.5 text-xs font-bold text-ink tabular-nums">
            {spoilerFree && !liveProgress.finished
              ? `${liveProgress.hg} : ${liveProgress.ag}`
              : `${match.homeGoals ?? 0} : ${match.awayGoals ?? 0}`}
          </span>
          <span className="font-semibold text-ink">{match.away.name}</span>
        </div>

        <button
          type="button"
          onClick={() => setSpoilerFree((v) => !v)}
          aria-pressed={spoilerFree}
          className={cx(
            "h-7 cursor-pointer rounded-sm border px-2.5 text-xs font-medium transition-colors",
            spoilerFree
              ? "border-accent bg-accent/10 text-accent"
              : "border-line bg-surface text-muted hover:text-ink",
          )}
        >
          {labels.replay.spoilerFree ?? "Без спойлеров"}
        </button>
      </div>

      {/* Main Match Centre workspace: Pitch left + Chronicle right on desktop */}
      <div className="flex flex-col gap-4 xl:grid xl:grid-cols-[minmax(0,1fr)_19.5rem] xl:items-start">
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
            onProgress={handleProgress}
            onRevealResult={handleRevealResult}
            spoilerFree={spoilerFree}
          />
        )}

        <section
          aria-labelledby="chronicle-title"
          className="flex flex-col gap-2 rounded-md border border-line bg-surface p-3 xl:max-h-[calc(100dvh-160px)]"
        >
          <h3 id="chronicle-title" className="text-sm font-semibold text-ink">
            {labels.chronicle}
          </h3>
          {visibleEvents.length === 0 ? (
            <p className="py-4 text-xs text-muted">
              {labels.replay.noEventsYet ?? "События появятся по ходу матча"}
            </p>
          ) : (
            <ol className="flex flex-col gap-1 overflow-y-auto pr-0.5">
              {visibleEvents.map(({ event, index }) => {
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
                        "flex w-full items-start gap-2.5 rounded-sm border px-2.5 py-1.5 text-left text-xs transition-colors",
                        clickable && "cursor-pointer hover:bg-surface-hover/60",
                        event.t === "goal"
                          ? "border-accent/60 bg-accent/10 font-semibold text-ink"
                          : event.t === "red_card"
                            ? "border-danger/50 bg-danger/10 text-danger"
                            : event.t === "yellow_card"
                              ? "border-accent/35 bg-bg text-ink"
                              : "border-line bg-bg text-ink",
                        isSelected && "ring-1 ring-accent",
                      )}
                    >
                      <span className="w-7 shrink-0 font-semibold text-muted tabular-nums">
                        {labels.minute.replace("{m}", String(event.m))}
                      </span>
                      <span className="min-w-0 flex-1 leading-snug">{eventTexts[index]}</span>
                    </button>
                  </li>
                );
              })}
            </ol>
          )}
        </section>
      </div>
    </div>
  );
}
