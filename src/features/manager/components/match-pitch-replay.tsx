"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { cx } from "@/lib/cx";
import {
  buildMatchReplay,
  PITCH_H,
  PITCH_W,
  type ReplayFrame,
  type SimMatchEvent,
  type SimPlayerInput,
} from "@/lib/manager/match-sim";
import { ClubBadge } from "./club-badge";

type TeamInfo = {
  name: string;
  primaryColor: string;
  secondaryColor: string;
  logoUrl: string | null;
};

type ReplayLabels = {
  title: string;
  play: string;
  pause: string;
  restart: string;
  speed: string;
  boardLabel: string;
  goalBanner?: string;
  minute: string;
};

const SPEEDS = [0.5, 1, 2, 4] as const;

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
  if (!rgb) return "var(--color-white)";
  const lum = (0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2]) / 255;
  return lum > 0.58 ? "var(--color-black)" : "var(--color-white)";
}

function colorsClose(a: string, b: string): boolean {
  const ra = hexRgb(a);
  const rb = hexRgb(b);
  if (!ra || !rb) return false;
  return Math.hypot(ra[0] - rb[0], ra[1] - rb[1], ra[2] - rb[2]) < 95;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Minimal top-down animated footballer sprite:
 * - Ground shadow, alternating running boots proportional to movement speed,
 *   directional shoulders/jersey, GK gloves (#1), subtle possession ring, and upright jersey number.
 */
function PlayerSprite({
  x,
  y,
  vx,
  vy,
  ballX,
  ballY,
  num,
  title,
  fill,
  stroke,
  ink,
  phase,
  isGk,
  hasBall,
}: {
  x: number;
  y: number;
  vx: number;
  vy: number;
  ballX: number;
  ballY: number;
  num: number;
  title: string;
  fill: string;
  stroke: string;
  ink: string;
  phase: number;
  isGk: boolean;
  hasBall: boolean;
}) {
  const speed = Math.hypot(vx, vy);
  const moving = speed > 0.65;
  const angleDeg = moving
    ? (Math.atan2(vy, vx) * 180) / Math.PI
    : (Math.atan2(ballY - y, ballX - x) * 180) / Math.PI;
  const stride = moving ? Math.sin(phase) * Math.min(1.35, 0.55 + speed * 0.08) : 0;
  const armSwing = -stride * 0.55;

  return (
    <g transform={`translate(${x}, ${y})`}>
      <title>{title}</title>
      {/* Ground shadow */}
      <ellipse cx={0} cy={1.05} rx={2.5} ry={1.7} fill="var(--color-black)" fillOpacity="0.26" />
      {/* Active ball-carrier ring */}
      {hasBall && (
        <circle
          r={4.0}
          fill="none"
          stroke="var(--color-accent)"
          strokeWidth="0.45"
          strokeOpacity="0.85"
        />
      )}
      {/* Oriented animated body (facing +X) */}
      <g transform={`rotate(${angleDeg.toFixed(1)})`}>
        {/* Running legs / boots */}
        <ellipse cx={stride} cy={-1.15} rx={1.1} ry={0.55} fill="var(--color-black)" />
        <ellipse cx={-stride} cy={1.15} rx={1.1} ry={0.55} fill="var(--color-black)" />
        {/* Arms or goalkeeper gloves */}
        {isGk ? (
          <>
            <circle
              cx={1.25}
              cy={-2.35}
              r={0.72}
              fill="var(--color-white)"
              stroke="var(--color-black)"
              strokeWidth="0.3"
            />
            <circle
              cx={1.25}
              cy={2.35}
              r={0.72}
              fill="var(--color-white)"
              stroke="var(--color-black)"
              strokeWidth="0.3"
            />
          </>
        ) : (
          <>
            <ellipse
              cx={armSwing}
              cy={-2.2}
              rx={0.75}
              ry={0.5}
              fill={fill}
              stroke={stroke}
              strokeWidth="0.35"
            />
            <ellipse
              cx={-armSwing}
              cy={2.2}
              rx={0.75}
              ry={0.5}
              fill={fill}
              stroke={stroke}
              strokeWidth="0.35"
            />
          </>
        )}
        {/* Shoulders & jersey torso */}
        <rect
          x={-1.7}
          y={-2.35}
          width={3.2}
          height={4.7}
          rx={1.35}
          fill={fill}
          stroke={stroke}
          strokeWidth="0.55"
        />
        {/* Head facing direction of play */}
        <circle
          cx={1.35}
          cy={0}
          r={0.95}
          fill="var(--color-black)"
          fillOpacity="0.85"
          stroke="var(--color-white)"
          strokeWidth="0.25"
          strokeOpacity="0.45"
        />
      </g>
      {/* Always-upright jersey number */}
      <text y="0.9" textAnchor="middle" fontSize="2.35" fontWeight="800" fill={ink}>
        {num}
      </text>
    </g>
  );
}

/**
 * Interactive 2D match broadcast pitch (120×90m):
 * - Alternating vertical green turf stripes & yellow perimeter boards (per brand reference)
 * - 22 player circles with jersey numbers 1–11 in club colors with smooth 60fps movement
 * - Ball trajectory trail, live scoreboard, timeline scrubber with event ticks, speed control
 */
export function MatchPitchReplay({
  matchId,
  home,
  away,
  homeLineup,
  awayLineup,
  events,
  eventTexts,
  labels,
  activeMinute,
  onSelectEvent,
  autoPlay = false,
}: {
  matchId: string;
  home: TeamInfo;
  away: TeamInfo;
  homeLineup: SimPlayerInput[];
  awayLineup: SimPlayerInput[];
  events: SimMatchEvent[];
  eventTexts: string[];
  labels: ReplayLabels;
  /** External jump target (e.g. clicking a chronicle row). */
  activeMinute?: { minute: number; seq: number } | null;
  onSelectEvent?: (index: number) => void;
  autoPlay?: boolean;
}) {
  const replay = useMemo(
    () => buildMatchReplay({ matchId, homeLineup, awayLineup, events }),
    [matchId, homeLineup, awayLineup, events],
  );

  const maxIdx = Math.max(0, replay.frames.length - 1);
  // Fractional frame position for silky smooth 60fps interpolation between keyframes
  const [pos, setPos] = useState(0);
  const [playing, setPlaying] = useState(autoPlay);
  const [prevActiveSeq, setPrevActiveSeq] = useState<number | null>(activeMinute?.seq ?? null);
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]>(1);
  const rafRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number>(0);

  if (activeMinute && activeMinute.seq !== prevActiveSeq) {
    setPrevActiveSeq(activeMinute.seq);
    // Prefer the exact choreographed event frame for that minute, falling back to first frame at minute
    const exactEventIdx = replay.frames.findIndex(
      (f) => f.eventIndex !== undefined && events[f.eventIndex]?.m === activeMinute.minute,
    );
    const idx =
      exactEventIdx >= 0
        ? exactEventIdx
        : replay.frames.findIndex((f) => f.minute >= activeMinute.minute);
    if (idx >= 0) {
      setPos(idx);
      setPlaying(false);
    }
  }

  useEffect(() => {
    if (!playing) return;
    lastTimeRef.current = performance.now();
    const tick = (now: number) => {
      const dt = Math.max(0, Math.min(0.1, (now - lastTimeRef.current) / 1000));
      lastTimeRef.current = now;
      setPos((current) => {
        // Calm pace: 0.75 frames/sec at 1x (0.375 at 0.5x, 1.5 at 2x, 3.0 at 4x)
        const next = Math.max(0, current + dt * 0.75 * speed);
        if (next >= maxIdx) {
          setPlaying(false);
          return maxIdx;
        }
        return next;
      });
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [playing, speed, maxIdx]);

  const safePos = Math.max(0, Math.min(maxIdx, pos));
  const idx0 = Math.max(0, Math.min(maxIdx, Math.floor(safePos)));
  const idx1 = Math.max(0, Math.min(maxIdx, idx0 + 1));
  const frac = safePos - idx0;
  const f0: ReplayFrame = replay.frames[idx0]!;
  const f1: ReplayFrame = replay.frames[idx1]!;

  // Snap cleanly on explicit kickoff / half-time resets; smoothly interpolate all passes & shots
  const t = f1.reset ? 0 : frac;

  const bx = lerp(f0.bx, f1.bx, t);
  const by = lerp(f0.by, f1.by, t);

  const awayFill = colorsClose(home.primaryColor, away.primaryColor)
    ? colorsClose(home.primaryColor, away.secondaryColor)
      ? "var(--color-white)"
      : away.secondaryColor
    : away.primaryColor;
  const awayStroke = colorsClose(home.primaryColor, away.primaryColor)
    ? away.primaryColor
    : away.secondaryColor;
  const homeInk = contrastInk(home.primaryColor);
  const awayInk = awayFill === "var(--color-white)" ? "var(--color-black)" : contrastInk(awayFill);

  // Strictly match the live event on the current frame (never show "Goal!" after kickoff reset)
  const activeEventIdx = f0.eventIndex ?? null;
  const latestEvent = activeEventIdx !== null ? events[activeEventIdx] : null;
  const latestText = activeEventIdx !== null ? eventTexts[activeEventIdx] : null;

  // Timeline event markers pinned to their exact replay frame position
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

  // SVG coordinate helpers: pitch sits inside a 6-unit perimeter margin (132 x 106 total)
  const OX = 6;
  const OY = 8;
  const px = (x: number) => OX + x;
  const py = (y: number) => OY + y;

  return (
    <section
      aria-label={labels.title}
      className="flex flex-col gap-2 rounded-md border border-line bg-surface p-2.5 sm:p-3"
    >
      {/* Scoreboard header */}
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
            {f0.hg} : {f0.ag}
          </span>
          <span className="text-xs font-semibold text-accent">
            {labels.minute.replace("{m}", String(f0.minute))}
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

      {/* 2D Stadium Pitch SVG — height-capped to viewport so scoreboard + pitch + controls always fit on one screen */}
      <div className="relative mx-auto w-full max-w-[min(760px,calc((100dvh-250px)*1.245))] overflow-hidden rounded-sm border border-stadium-border bg-stadium-border">
        <svg
          viewBox={`0 0 ${PITCH_W + OX * 2} ${PITCH_H + OY * 2}`}
          role="img"
          aria-label={`${labels.title}: ${home.name} ${f0.hg}:${f0.ag} ${away.name}`}
          className="block h-auto w-full select-none"
        >
          {/* Outer stadium grass surround */}
          <rect
            x={0}
            y={0}
            width={PITCH_W + OX * 2}
            height={PITCH_H + OY * 2}
            fill="var(--color-stadium-border)"
          />

          {/* Alternating vertical mowing stripes (8 bands across 120m) */}
          {Array.from({ length: 8 }, (_, i) => (
            <rect
              key={i}
              x={OX + i * (PITCH_W / 8)}
              y={OY}
              width={PITCH_W / 8}
              height={PITCH_H}
              fill={i % 2 === 0 ? "var(--color-stadium-dark)" : "var(--color-stadium-light)"}
            />
          ))}

          {/* Top & bottom yellow perimeter advertising boards (matching brand slide) */}
          {[0, 1, 2].map((seg) => {
            const w = PITCH_W / 3 - 1.2;
            const bxBoard = OX + seg * (PITCH_W / 3) + 0.6;
            return (
              <g key={seg}>
                <rect
                  x={bxBoard}
                  y={2}
                  width={w}
                  height={4.4}
                  rx={0.5}
                  fill="var(--color-accent)"
                />
                <text
                  x={bxBoard + w / 2}
                  y={5.1}
                  textAnchor="middle"
                  fontSize="2.5"
                  fontWeight="700"
                  letterSpacing="0.25"
                  fill="var(--color-black)"
                >
                  {labels.boardLabel}
                </text>
                <rect
                  x={bxBoard}
                  y={OY + PITCH_H + 1.6}
                  width={w}
                  height={4.4}
                  rx={0.5}
                  fill="var(--color-accent)"
                />
                <text
                  x={bxBoard + w / 2}
                  y={OY + PITCH_H + 4.7}
                  textAnchor="middle"
                  fontSize="2.5"
                  fontWeight="700"
                  letterSpacing="0.25"
                  fill="var(--color-black)"
                >
                  {labels.boardLabel}
                </text>
              </g>
            );
          })}

          {/* Crisp white football pitch markings */}
          <g fill="none" stroke="var(--color-white)" strokeWidth="0.65" strokeOpacity="0.92">
            {/* Outer touchlines & goal lines */}
            <rect x={OX} y={OY} width={PITCH_W} height={PITCH_H} />
            {/* Halfway line & center circle */}
            <line x1={px(PITCH_W / 2)} y1={OY} x2={px(PITCH_W / 2)} y2={OY + PITCH_H} />
            <circle cx={px(PITCH_W / 2)} cy={py(PITCH_H / 2)} r={11.5} />
            <circle cx={px(PITCH_W / 2)} cy={py(PITCH_H / 2)} r={0.7} fill="var(--color-white)" />
            {/* Left penalty & 6-yard boxes */}
            <rect x={OX} y={py(23)} width={18} height={44} />
            <rect x={OX} y={py(34)} width={6} height={22} />
            <circle cx={px(12)} cy={py(45)} r={0.6} fill="var(--color-white)" />
            <path d={`M ${px(18)} ${py(36)} A 10 10 0 0 1 ${px(18)} ${py(54)}`} />
            {/* Right penalty & 6-yard boxes */}
            <rect x={px(PITCH_W - 18)} y={py(23)} width={18} height={44} />
            <rect x={px(PITCH_W - 6)} y={py(34)} width={6} height={22} />
            <circle cx={px(PITCH_W - 12)} cy={py(45)} r={0.6} fill="var(--color-white)" />
            <path
              d={`M ${px(PITCH_W - 18)} ${py(36)} A 10 10 0 0 0 ${px(PITCH_W - 18)} ${py(54)}`}
            />
            {/* Goal frames */}
            <rect x={OX - 2.6} y={py(39)} width={2.6} height={12} strokeOpacity="0.7" />
            <rect x={px(PITCH_W)} y={py(39)} width={2.6} height={12} strokeOpacity="0.7" />
          </g>

          {/* Pass / shot flight trail */}
          {f0.fx !== undefined && f0.fy !== undefined && (
            <line
              x1={px(f0.fx)}
              y1={py(f0.fy)}
              x2={px(bx)}
              y2={py(by)}
              stroke="var(--color-white)"
              strokeWidth="0.55"
              strokeDasharray="1.8 1.5"
              strokeOpacity="0.75"
            />
          )}

          {/* Home players (11 animated top-down footballers) */}
          {f0.home.map((p0, i) => {
            if (p0.off) return null;
            const p1 = f1.home[i] ?? p0;
            const curX = lerp(p0.x, p1.x, t);
            const curY = lerp(p0.y, p1.y, t);
            const meta = replay.homePlayers[i];
            const isGk = meta ? meta.position === "GK" : p0.num === 1;
            const hasBall = f0.poss === "home" && Math.hypot(curX - bx, curY - by) < 3.6;
            return (
              <PlayerSprite
                key={`h-${p0.num}`}
                x={px(curX)}
                y={py(curY)}
                vx={f1.reset ? 0 : p1.x - p0.x}
                vy={f1.reset ? 0 : p1.y - p0.y}
                ballX={px(bx)}
                ballY={py(by)}
                num={p0.num}
                title={meta ? `#${p0.num} ${meta.name}` : `#${p0.num}`}
                fill={home.primaryColor}
                stroke={home.secondaryColor}
                ink={homeInk}
                phase={safePos * 7.5 + p0.num * 1.3}
                isGk={isGk}
                hasBall={hasBall}
              />
            );
          })}

          {/* Away players (11 animated top-down footballers) */}
          {f0.away.map((p0, i) => {
            if (p0.off) return null;
            const p1 = f1.away[i] ?? p0;
            const curX = lerp(p0.x, p1.x, t);
            const curY = lerp(p0.y, p1.y, t);
            const meta = replay.awayPlayers[i];
            const isGk = meta ? meta.position === "GK" : p0.num === 1;
            const hasBall = f0.poss === "away" && Math.hypot(curX - bx, curY - by) < 3.6;
            return (
              <PlayerSprite
                key={`a-${p0.num}`}
                x={px(curX)}
                y={py(curY)}
                vx={f1.reset ? 0 : p1.x - p0.x}
                vy={f1.reset ? 0 : p1.y - p0.y}
                ballX={px(bx)}
                ballY={py(by)}
                num={p0.num}
                title={meta ? `#${p0.num} ${meta.name}` : `#${p0.num}`}
                fill={awayFill}
                stroke={awayStroke}
                ink={awayInk}
                phase={safePos * 7.5 + p0.num * 1.7 + 2.1}
                isGk={isGk}
                hasBall={hasBall}
              />
            );
          })}

          {/* Classic pentagonal soccer ball with spin/curl during flight & ground shadow */}
          {(() => {
            const dxBall = f1.reset ? 0 : f1.bx - f0.bx;
            const dyBall = f1.reset ? 0 : f1.by - f0.by;
            const moveDist = Math.hypot(dxBall, dyBall);
            const inFlight = moveDist > 8;
            const arc = inFlight ? Math.sin(t * Math.PI) : 0;
            const scale = 1 + arc * 0.35;
            const spinDir = dxBall >= 0 ? 1 : -1;
            const spinDeg = moveDist > 1.2 ? spinDir * (idx0 * 110 + t * moveDist * 16) : idx0 * 35;
            const r = 2.0;
            const clipId = `ball-clip-${matchId.replace(/[^a-zA-Z0-9_-]/g, "")}`;
            return (
              <g transform={`translate(${px(bx)}, ${py(by)})`}>
                <defs>
                  <clipPath id={clipId}>
                    <circle cx={0} cy={0} r={r} />
                  </clipPath>
                </defs>
                {/* Ground shadow */}
                <ellipse
                  cx={arc * 0.7}
                  cy={1.1 + arc * 1.5}
                  rx={1.75}
                  ry={1.05}
                  fill="var(--color-black)"
                  fillOpacity={0.32 - arc * 0.12}
                />
                {/* Goal highlight ring in net */}
                {latestEvent?.t === "goal" && (
                  <circle
                    r={4.2}
                    fill="none"
                    stroke="var(--color-accent)"
                    strokeWidth="0.95"
                    strokeOpacity="0.95"
                  />
                )}
                {/* Soccer ball sphere + rotating pentagonal panel pattern */}
                <g
                  transform={`translate(0, ${(-arc * 1.35).toFixed(2)}) scale(${scale.toFixed(2)})`}
                >
                  <circle
                    r={r}
                    fill="var(--color-white)"
                    stroke="var(--color-black)"
                    strokeWidth="0.35"
                  />
                  <g clipPath={`url(#${clipId})`}>
                    <g transform={`rotate(${spinDeg.toFixed(1)})`}>
                      {/* Center black pentagon */}
                      <polygon
                        points="0,-0.8 0.76,-0.25 0.47,0.65 -0.47,0.65 -0.76,-0.25"
                        fill="var(--color-black)"
                      />
                      {/* Seam lines radiating to outer panels */}
                      <g stroke="var(--color-black)" strokeWidth="0.22" strokeOpacity="0.78">
                        <line x1="0" y1="-0.8" x2="0" y2="-1.6" />
                        <line x1="0.76" y1="-0.25" x2="1.52" y2="-0.5" />
                        <line x1="0.47" y1="0.65" x2="0.94" y2="1.29" />
                        <line x1="-0.47" y1="0.65" x2="-0.94" y2="1.29" />
                        <line x1="-0.76" y1="-0.25" x2="-1.52" y2="-0.5" />
                      </g>
                      {/* Five outer edge pentagon patches */}
                      <circle cx="0" cy="-2.0" r="0.64" fill="var(--color-black)" />
                      <circle cx="1.9" cy="-0.62" r="0.64" fill="var(--color-black)" />
                      <circle cx="1.18" cy="1.62" r="0.64" fill="var(--color-black)" />
                      <circle cx="-1.18" cy="1.62" r="0.64" fill="var(--color-black)" />
                      <circle cx="-1.9" cy="-0.62" r="0.64" fill="var(--color-black)" />
                    </g>
                  </g>
                  {/* Crisp outer rim */}
                  <circle
                    r={r}
                    fill="none"
                    stroke="var(--color-black)"
                    strokeWidth="0.32"
                    strokeOpacity="0.85"
                  />
                </g>
              </g>
            );
          })()}
        </svg>

        {/* Crisp broadcast GOAL! overlay banner on goal frames */}
        {latestEvent?.t === "goal" && (
          <div
            role="status"
            aria-live="polite"
            className="pointer-events-none absolute inset-x-0 top-3 flex justify-center px-3 sm:top-4"
          >
            <div className="flex items-center gap-2.5 rounded-md border border-accent bg-bg/92 px-4 py-1.5 shadow-lg">
              <span className="font-display text-lg font-extrabold tracking-wider text-accent sm:text-xl">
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
          <p className="text-muted">
            {home.name} — {away.name}
          </p>
        )}
      </div>

      {/* Playback controls + timeline scrubber */}
      <div className="flex flex-col gap-1.5">
        <div className="relative flex items-center">
          <input
            type="range"
            min={0}
            max={maxIdx}
            step={1}
            value={Math.round(pos)}
            aria-label={labels.title}
            onChange={(e) => {
              setPlaying(false);
              setPos(Number(e.target.value));
            }}
            className="h-2 w-full cursor-pointer accent-accent"
          />
          {/* Event ticks along timeline */}
          <div className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2">
            {markers.map(({ e, index, frameIdx }) => {
              const targetFrame = frameIdx >= 0 ? frameIdx : Math.round((e.m / 90) * maxIdx);
              const pct = maxIdx > 0 ? (targetFrame / maxIdx) * 100 : 0;
              return (
                <button
                  key={index}
                  type="button"
                  title={`${e.m}' ${eventTexts[index] ?? ""}`}
                  onClick={() => {
                    setPos(targetFrame);
                    setPlaying(false);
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

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              size="sm"
              variant={playing ? "secondary" : "primary"}
              onClick={() => {
                if (pos >= maxIdx) setPos(0);
                setPlaying((p) => !p);
              }}
            >
              {playing ? labels.pause : labels.play}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => {
                setPos(0);
                setPlaying(true);
              }}
            >
              {labels.restart}
            </Button>
          </div>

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
      </div>
    </section>
  );
}
