"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { cx } from "@/lib/cx";
import { resolveStadiumBoards, type AdCampaignInput } from "@/lib/manager/ad-boards";
import type { Mentality } from "@/lib/manager/formations";
import type { SimMatchEvent, SimPlayerInput } from "@/lib/manager/match-sim";
import { generateMatchReplay } from "@/lib/manager/replay-generator";
import { ClubBadge } from "./club-badge";
import { MatchPitchCanvas, type PitchRendererHandle } from "./match-pitch-canvas";
import { StadiumAdRow } from "./stadium-ad-boards";

type TeamInfo = {
  name: string;
  primaryColor: string;
  secondaryColor: string;
  logoUrl: string | null;
};

export type ReplayLabels = {
  title: string;
  play: string;
  pause: string;
  restart: string;
  speed: string;
  boardLabel: string;
  goalBanner?: string;
  modeFull?: string;
  modeHighlights?: string;
  modeQuick?: string;
  toResult?: string;
  minute: string;
};

export type ViewMode = "full" | "highlights" | "quick";

const SPEEDS = [1, 2, 4, 8] as const;

/** Parses an rgb hex string into [r, g, b] for contrast & kit-clash checks (no literal hexes). */
function hexRgb(color: string): [number, number, number] | null {
  const clean = color.trim().replace(/^#/, "");
  if (clean.length !== 6) return null;
  const n = Number.parseInt(clean, 16);
  if (Number.isNaN(n)) return null;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function contrastInk(bg: string): string {
  const rgb = hexRgb(bg);
  if (!rgb) return "rgb(255, 255, 255)";
  const lum = (0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2]) / 255;
  return lum > 0.58 ? "rgb(17, 17, 17)" : "rgb(255, 255, 255)";
}

function colorsClose(a: string, b: string): boolean {
  const ra = hexRgb(a);
  const rb = hexRgb(b);
  if (!ra || !rb) return false;
  return Math.hypot(ra[0] - rb[0], ra[1] - rb[1], ra[2] - rb[2]) < 95;
}

type HudState = {
  minute: number;
  hg: number;
  ag: number;
  eventIndex: number | null;
};

/**
 * Match Centre 2.0 Player:
 * - Zero React re-renders per 60fps animation frame: Canvas + scrubber update imperatively via refs.
 * - React HUD state (minute, scoreboard, commentary, GOAL banner) updates ONLY on discrete changes.
 * - 6 independent perimeter ad boards sit outside the Canvas loop with IntersectionObserver tracking.
 * - Supports Full Match (~6 min at 1x), Highlights (choreographed episodes), Quick (4x), Jump to Result,
 *   and Spoiler-Free mode.
 */
export function MatchPitchReplay({
  matchId,
  home,
  away,
  homeLineup,
  awayLineup,
  homeMentality,
  awayMentality,
  events,
  eventTexts,
  labels,
  activeMinute,
  onSelectEvent,
  onProgress,
  onRevealResult,
  spoilerFree = false,
  adCampaigns = [],
  autoPlay = false,
}: {
  matchId: string;
  home: TeamInfo;
  away: TeamInfo;
  homeLineup: SimPlayerInput[];
  awayLineup: SimPlayerInput[];
  homeMentality?: Mentality;
  awayMentality?: Mentality;
  events: SimMatchEvent[];
  eventTexts: string[];
  labels: ReplayLabels;
  activeMinute?: { minute: number; seq: number } | null;
  onSelectEvent?: (index: number) => void;
  /** Emitted on discrete minute/score updates (not per frame) so chronicle & header stay synced. */
  onProgress?: (state: { minute: number; hg: number; ag: number; finished: boolean }) => void;
  /** Called when user clicks "Jump to result" so parent can turn off spoiler-free masking. */
  onRevealResult?: () => void;
  spoilerFree?: boolean;
  adCampaigns?: readonly AdCampaignInput[];
  autoPlay?: boolean;
}) {
  const replay = useMemo(
    () =>
      generateMatchReplay({
        matchId,
        homeLineup,
        awayLineup,
        events,
        homeMentality,
        awayMentality,
      }),
    [matchId, homeLineup, awayLineup, events, homeMentality, awayMentality],
  );

  const maxIdx = Math.max(0, replay.frames.length - 1);

  const canvasRef = useRef<PitchRendererHandle>(null);
  const scrubberRef = useRef<HTMLInputElement>(null);
  const posRef = useRef(0);
  const rafRef = useRef<number | null>(null);
  const lastTimeRef = useRef(0);

  const [playing, setPlaying] = useState(autoPlay);
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]>(1);
  const [mode, setMode] = useState<ViewMode>("full");
  const [prevActiveSeq, setPrevActiveSeq] = useState<number | null>(activeMinute?.seq ?? null);
  const [hud, setHud] = useState<HudState>(() => {
    const f = replay.frames[0];
    return {
      minute: f?.minute ?? 0,
      hg: f?.hg ?? 0,
      ag: f?.ag ?? 0,
      eventIndex: f?.eventIndex ?? null,
    };
  });

  const playingRef = useRef(playing);
  const speedRef = useRef(speed);
  const modeRef = useRef(mode);
  const hudRef = useRef(hud);

  useEffect(() => {
    playingRef.current = playing;
  }, [playing]);
  useEffect(() => {
    speedRef.current = speed;
  }, [speed]);
  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  const syncHudFromPos = useCallback(
    (pos: number) => {
      const idx = Math.max(0, Math.min(maxIdx, Math.floor(pos)));
      const frame = replay.frames[idx];
      if (!frame) return;
      const nextEvent = frame.eventIndex ?? null;
      const cur = hudRef.current;
      if (
        cur.minute !== frame.minute ||
        cur.hg !== frame.hg ||
        cur.ag !== frame.ag ||
        cur.eventIndex !== nextEvent
      ) {
        const next: HudState = {
          minute: frame.minute,
          hg: frame.hg,
          ag: frame.ag,
          eventIndex: nextEvent,
        };
        hudRef.current = next;
        setHud(next);
        onProgress?.({
          minute: frame.minute,
          hg: frame.hg,
          ag: frame.ag,
          finished: idx >= maxIdx,
        });
      }
      if (scrubberRef.current) {
        scrubberRef.current.value = String(Math.round(pos));
      }
    },
    [maxIdx, replay.frames, onProgress],
  );

  const seekTo = useCallback(
    (targetPos: number, keepPlaying?: boolean) => {
      const clamped = Math.max(0, Math.min(maxIdx, targetPos));
      posRef.current = clamped;
      canvasRef.current?.renderAt(clamped);
      syncHudFromPos(clamped);
      if (keepPlaying !== undefined) {
        playingRef.current = keepPlaying;
        setPlaying(keepPlaying);
      }
    },
    [maxIdx, syncHudFromPos],
  );

  // Derive target frame for external chronicle jump clicks (state updates in render, refs in effect)
  const pendingJumpIdx = useMemo(() => {
    if (!activeMinute) return null;
    const exactEventIdx = replay.frames.findIndex(
      (f) => f.eventIndex !== undefined && events[f.eventIndex]?.m === activeMinute.minute,
    );
    const idx =
      exactEventIdx >= 0
        ? exactEventIdx
        : replay.frames.findIndex((f) => f.minute >= activeMinute.minute);
    return idx >= 0 ? idx : null;
  }, [activeMinute, replay.frames, events]);

  if (activeMinute && activeMinute.seq !== prevActiveSeq) {
    setPrevActiveSeq(activeMinute.seq);
    if (pendingJumpIdx !== null) {
      setPlaying(false);
      const frame = replay.frames[pendingJumpIdx];
      if (frame) {
        setHud({
          minute: frame.minute,
          hg: frame.hg,
          ag: frame.ag,
          eventIndex: frame.eventIndex ?? null,
        });
      }
    }
  }

  useEffect(() => {
    if (pendingJumpIdx !== null) {
      posRef.current = pendingJumpIdx;
      playingRef.current = false;
      const frame = replay.frames[pendingJumpIdx];
      if (frame) {
        hudRef.current = {
          minute: frame.minute,
          hg: frame.hg,
          ag: frame.ag,
          eventIndex: frame.eventIndex ?? null,
        };
      }
    }
    canvasRef.current?.renderAt(posRef.current);
    if (scrubberRef.current) {
      scrubberRef.current.value = String(Math.round(posRef.current));
    }
  }, [activeMinute, pendingJumpIdx, replay]);

  // 60fps Canvas loop — ZERO React renders per frame + clean background-tab pause
  useEffect(() => {
    if (!playing) return;

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        lastTimeRef.current = performance.now();
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);

    lastTimeRef.current = performance.now();
    const tick = (now: number) => {
      if (!playingRef.current) return;
      if (document.visibilityState !== "visible") {
        lastTimeRef.current = now;
        rafRef.current = requestAnimationFrame(tick);
        return;
      }

      const dt = Math.max(0, Math.min(0.08, (now - lastTimeRef.current) / 1000));
      lastTimeRef.current = now;

      // Base rate: 1.0 tick/sec at 1x -> 360 ticks = 6.0 minutes full match
      let next = posRef.current + dt * 1.0 * speedRef.current;

      // Highlights mode: seamlessly jump between choreographed key episodes (build-up -> finish)
      if (modeRef.current === "highlights" && replay.highlights.length > 0) {
        const curClip = replay.highlights.find((h) => next >= h.startTick && next <= h.endTick);
        if (!curClip) {
          const nextClip = replay.highlights.find((h) => h.startTick > next);
          if (nextClip) {
            next = nextClip.startTick;
          } else {
            next = maxIdx;
          }
        }
      }

      if (next >= maxIdx) {
        posRef.current = maxIdx;
        canvasRef.current?.renderAt(maxIdx);
        syncHudFromPos(maxIdx);
        playingRef.current = false;
        setPlaying(false);
        return;
      }

      posRef.current = next;
      canvasRef.current?.renderAt(next);
      syncHudFromPos(next);
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [playing, maxIdx, replay.highlights, syncHudFromPos]);

  // Resolve kit contrast & clash protection
  const awayFill = colorsClose(home.primaryColor, away.primaryColor)
    ? colorsClose(home.primaryColor, away.secondaryColor)
      ? "rgb(255, 255, 255)"
      : away.secondaryColor
    : away.primaryColor;
  const awayStroke = colorsClose(home.primaryColor, away.primaryColor)
    ? away.primaryColor
    : away.secondaryColor;
  const homeInk = contrastInk(home.primaryColor);
  const awayInk = awayFill === "rgb(255, 255, 255)" ? "rgb(17, 17, 17)" : contrastInk(awayFill);

  // Resolve 6 independent perimeter ad boards (memoized — never recalculated during playback)
  const boards = useMemo(
    () => resolveStadiumBoards(labels.boardLabel, adCampaigns),
    [labels.boardLabel, adCampaigns],
  );
  const topBoards = useMemo(() => boards.slice(0, 3), [boards]);
  const bottomBoards = useMemo(() => boards.slice(3, 6), [boards]);

  const latestEvent = hud.eventIndex !== null ? events[hud.eventIndex] : null;
  const latestText = hud.eventIndex !== null ? eventTexts[hud.eventIndex] : null;

  // Timeline markers (hidden in spoiler-free mode until reached)
  const markers = useMemo(
    () =>
      events
        .map((e, index) => {
          const frameIdx = replay.frames.findIndex((f) => f.eventIndex === index);
          return { e, index, frameIdx };
        })
        .filter(({ e }) => e.t === "goal" || e.t === "red_card" || e.t === "yellow_card"),
    [events, replay.frames],
  );

  function selectMode(nextMode: ViewMode) {
    setMode(nextMode);
    modeRef.current = nextMode;
    if (nextMode === "quick") {
      setSpeed(4);
      speedRef.current = 4;
      if (posRef.current >= maxIdx) seekTo(0, true);
      else setPlaying(true);
    } else if (nextMode === "highlights") {
      setSpeed(1);
      speedRef.current = 1;
      const first = replay.highlights[0];
      if (first) seekTo(first.startTick, true);
      else seekTo(0, true);
    } else {
      setSpeed(1);
      speedRef.current = 1;
    }
  }

  return (
    <section
      aria-label={labels.title}
      className="flex flex-col gap-2 rounded-md border border-line bg-surface p-2.5 sm:p-3"
    >
      {/* Compact Scoreboard + Viewing Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2">
        <div className="flex min-w-0 flex-1 items-center justify-end gap-2 text-right">
          <span className="truncate text-sm font-semibold text-ink">{home.name}</span>
          <ClubBadge
            logoUrl={home.logoUrl}
            primary={home.primaryColor}
            secondary={home.secondaryColor}
            name={home.name}
          />
        </div>
        <div className="flex shrink-0 items-center gap-2 rounded-sm border border-line bg-bg px-3 py-1 tabular-nums">
          <span className="text-base font-bold text-ink">
            {hud.hg} : {hud.ag}
          </span>
          <span className="text-xs font-semibold text-accent">
            {labels.minute.replace("{m}", String(hud.minute))}
          </span>
        </div>
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <ClubBadge
            logoUrl={away.logoUrl}
            primary={away.primaryColor}
            secondary={away.secondaryColor}
            name={away.name}
          />
          <span className="truncate text-sm font-semibold text-ink">{away.name}</span>
        </div>
      </div>

      {/* Stadium Container: 3 Top Ad Boards + 60fps Canvas Pitch + 3 Bottom Ad Boards */}
      <div className="relative mx-auto w-full max-w-[min(800px,calc((100dvh-290px)*1.24))] overflow-hidden rounded-sm border border-stadium-border bg-stadium-border">
        <StadiumAdRow boards={topBoards} position="top" />

        <div className="relative">
          <MatchPitchCanvas
            ref={canvasRef}
            replay={replay}
            events={events}
            homeFill={home.primaryColor}
            homeStroke={home.secondaryColor}
            homeInk={homeInk}
            awayFill={awayFill}
            awayStroke={awayStroke}
            awayInk={awayInk}
            ariaLabel={`${labels.title}: ${home.name} ${hud.hg}:${hud.ag} ${away.name}`}
          />

          {/* Crisp broadcast GOAL! overlay banner on goal frames */}
          {latestEvent?.t === "goal" && (
            <div
              role="status"
              aria-live="polite"
              className="pointer-events-none absolute inset-x-0 top-2.5 flex justify-center px-3 sm:top-3"
            >
              <div className="flex items-center gap-2.5 rounded-md border border-accent bg-bg/92 px-3.5 py-1.5 shadow-lg">
                <span className="font-display text-base font-extrabold tracking-wider text-accent sm:text-lg">
                  {labels.goalBanner ?? "ГОЛ!"}
                </span>
                <span className="h-4 w-px bg-line" aria-hidden="true" />
                <div className="flex flex-col leading-tight">
                  <span className="text-xs font-semibold text-ink sm:text-sm">
                    {latestEvent.p ?? (latestEvent.s === "away" ? away.name : home.name)}
                    <span className="ml-1.5 text-accent tabular-nums">
                      {labels.minute.replace("{m}", String(latestEvent.m))}
                    </span>
                  </span>
                  <span className="text-[11px] text-muted">
                    {latestEvent.s === "away" ? away.name : home.name}
                    {latestEvent.a ? ` · ${latestEvent.a}` : ""}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>

        <StadiumAdRow boards={bottomBoards} position="bottom" />
      </div>

      {/* Live event commentary bar */}
      <div className="flex min-h-8 items-center justify-between gap-2 rounded-sm border border-line bg-bg px-3 py-1 text-xs">
        {latestEvent && latestText ? (
          <p className="flex items-center gap-2 truncate">
            <span className="shrink-0 font-semibold text-accent tabular-nums">
              {labels.minute.replace("{m}", String(latestEvent.m))}
            </span>
            <span
              className={cx(
                "truncate",
                latestEvent.t === "goal"
                  ? "font-semibold text-accent"
                  : latestEvent.t === "red_card"
                    ? "font-semibold text-danger"
                    : "text-ink",
              )}
            >
              {latestText}
            </span>
          </p>
        ) : (
          <p className="truncate text-muted">
            {home.name} — {away.name}
          </p>
        )}
      </div>

      {/* Timeline Scrubber (uncontrolled ref-driven value for 0 React renders during playback) */}
      <div className="relative flex items-center">
        <input
          ref={scrubberRef}
          type="range"
          min={0}
          max={maxIdx}
          step={1}
          defaultValue={0}
          aria-label={labels.title}
          onChange={(e) => seekTo(Number(e.target.value), false)}
          className="h-2 w-full cursor-pointer accent-accent"
        />
        <div className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2">
          {markers.map(({ e, index, frameIdx }) => {
            if (spoilerFree && e.m > hud.minute) return null;
            const targetFrame = frameIdx >= 0 ? frameIdx : Math.round((e.m / 90) * maxIdx);
            const pct = maxIdx > 0 ? (targetFrame / maxIdx) * 100 : 0;
            return (
              <button
                key={index}
                type="button"
                title={`${e.m}' ${eventTexts[index] ?? ""}`}
                onClick={() => {
                  seekTo(targetFrame, false);
                  onSelectEvent?.(index);
                }}
                style={{ left: `${pct}%` }}
                className={cx(
                  "pointer-events-auto absolute top-1/2 h-3 w-1.5 -translate-x-1/2 -translate-y-1/2 cursor-pointer rounded-full",
                  e.t === "goal" ? "bg-accent" : e.t === "red_card" ? "bg-danger" : "bg-ink/70",
                )}
              />
            );
          })}
        </div>
      </div>

      {/* Playback Controls + Viewing Modes + Speed Selector */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            type="button"
            size="sm"
            variant={playing ? "secondary" : "primary"}
            onClick={() => {
              if (posRef.current >= maxIdx) {
                seekTo(0, true);
              } else {
                setPlaying((p) => !p);
              }
            }}
          >
            {playing ? labels.pause : labels.play}
          </Button>
          <Button type="button" size="sm" variant="secondary" onClick={() => seekTo(0, true)}>
            {labels.restart}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => {
              seekTo(maxIdx, false);
              onRevealResult?.();
            }}
          >
            {labels.toResult ?? "К результату"}
          </Button>
        </div>

        {/* Viewing mode pills */}
        <div className="flex flex-wrap items-center gap-1" role="group" aria-label={labels.title}>
          {(
            [
              ["full", labels.modeFull ?? "Полный матч"],
              ["highlights", labels.modeHighlights ?? "Ключевые моменты"],
              ["quick", labels.modeQuick ?? "Быстрый"],
            ] as const
          ).map(([id, text]) => (
            <button
              key={id}
              type="button"
              onClick={() => selectMode(id)}
              aria-pressed={mode === id}
              className={cx(
                "h-7 cursor-pointer rounded-sm border px-2 text-xs font-medium transition-colors",
                mode === id
                  ? "border-accent bg-accent/10 text-accent"
                  : "border-line bg-bg text-muted hover:text-ink",
              )}
            >
              {text}
            </button>
          ))}
        </div>

        {/* Speed buttons: 1x / 2x / 4x / 8x */}
        <div className="flex items-center gap-1" role="group" aria-label={labels.speed}>
          {SPEEDS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setSpeed(s)}
              aria-pressed={speed === s}
              className={cx(
                "h-7 cursor-pointer rounded-sm border px-2 text-xs font-medium tabular-nums transition-colors",
                speed === s
                  ? "border-accent bg-accent/10 text-accent"
                  : "border-line bg-bg text-muted hover:text-ink",
              )}
            >
              {s}×
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
