"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import {
  PITCH_H,
  PITCH_W,
  type MatchReplayData,
  type ReplayFrame,
  type SimMatchEvent,
} from "@/lib/manager/match-sim";

export type PitchRendererHandle = {
  /** Imperatively draws the interpolated match state at fractional tick `pos` (0 React renders). */
  renderAt: (pos: number) => void;
};

type PaletteTokens = {
  stadiumLight: string;
  stadiumDark: string;
  stadiumBorder: string;
  accent: string;
  white: string;
  black: string;
};

function readTokens(): PaletteTokens {
  if (typeof window === "undefined") {
    return {
      stadiumLight: "rgb(60, 164, 77)",
      stadiumDark: "rgb(51, 148, 67)",
      stadiumBorder: "rgb(40, 122, 54)",
      accent: "rgb(245, 204, 36)",
      white: "rgb(255, 255, 255)",
      black: "rgb(17, 17, 17)",
    };
  }
  const s = getComputedStyle(document.documentElement);
  const pick = (name: string, fallback: string) => s.getPropertyValue(name).trim() || fallback;
  return {
    stadiumLight: pick("--color-stadium-light", "rgb(60, 164, 77)"),
    stadiumDark: pick("--color-stadium-dark", "rgb(51, 148, 67)"),
    stadiumBorder: pick("--color-stadium-border", "rgb(40, 122, 54)"),
    accent: pick("--color-accent", "rgb(245, 204, 36)"),
    white: pick("--color-white", "rgb(255, 255, 255)"),
    black: pick("--color-black", "rgb(17, 17, 17)"),
  };
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** Smooth cubic ease-in-out for organic player acceleration/deceleration across keyframes. */
function smoothStep(t: number): number {
  return t * t * (3 - 2 * t);
}

/** Shortest-path angular interpolation in radians so players never snap 180deg abruptly. */
function lerpAngle(from: number, to: number, alpha: number): number {
  let diff = to - from;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return from + diff * alpha;
}

const PAD_X = 4.5;
const PAD_Y = 2.5;
const WORLD_W = PITCH_W + PAD_X * 2; // 129
const WORLD_H = PITCH_H + PAD_Y * 2; // 95

function buildStaticPitchCanvas(w: number, h: number, tokens: PaletteTokens): HTMLCanvasElement {
  const off = document.createElement("canvas");
  off.width = w;
  off.height = h;
  const ctx = off.getContext("2d");
  if (!ctx) return off;

  const sx = w / WORLD_W;
  const sy = h / WORLD_H;
  const px = (x: number) => (PAD_X + x) * sx;
  const py = (y: number) => (PAD_Y + y) * sy;

  // Outer grass surround
  ctx.fillStyle = tokens.stadiumBorder;
  ctx.fillRect(0, 0, w, h);

  // 8 alternating vertical mowing stripes
  const stripeW = PITCH_W / 8;
  for (let i = 0; i < 8; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? tokens.stadiumDark : tokens.stadiumLight;
    ctx.fillRect(px(i * stripeW), py(0), stripeW * sx + 0.5, PITCH_H * sy);
  }

  // Crisp white football pitch markings
  ctx.strokeStyle = tokens.white;
  ctx.globalAlpha = 0.9;
  ctx.lineWidth = Math.max(1.25, 0.55 * sx);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  // Touchlines & goal lines
  ctx.strokeRect(px(0), py(0), PITCH_W * sx, PITCH_H * sy);

  // Halfway line & center circle
  ctx.beginPath();
  ctx.moveTo(px(PITCH_W / 2), py(0));
  ctx.lineTo(px(PITCH_W / 2), py(PITCH_H));
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(px(PITCH_W / 2), py(PITCH_H / 2), 11.5 * sx, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = tokens.white;
  ctx.beginPath();
  ctx.arc(px(PITCH_W / 2), py(PITCH_H / 2), 0.7 * sx, 0, Math.PI * 2);
  ctx.fill();

  // Left penalty & 6-yard boxes
  ctx.strokeRect(px(0), py(23), 18 * sx, 44 * sy);
  ctx.strokeRect(px(0), py(34), 6 * sx, 22 * sy);
  ctx.beginPath();
  ctx.arc(px(12), py(45), 0.6 * sx, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(px(12), py(45), 10 * sx, -0.64, 0.64);
  ctx.stroke();

  // Right penalty & 6-yard boxes
  ctx.strokeRect(px(PITCH_W - 18), py(23), 18 * sx, 44 * sy);
  ctx.strokeRect(px(PITCH_W - 6), py(34), 6 * sx, 22 * sy);
  ctx.beginPath();
  ctx.arc(px(PITCH_W - 12), py(45), 0.6 * sx, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(px(PITCH_W - 12), py(45), 10 * sx, Math.PI - 0.64, Math.PI + 0.64);
  ctx.stroke();

  // Corner arcs
  const cr = 1.6 * sx;
  ctx.beginPath();
  ctx.arc(px(0), py(0), cr, 0, Math.PI / 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(px(PITCH_W), py(0), cr, Math.PI / 2, Math.PI);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(px(PITCH_W), py(PITCH_H), cr, Math.PI, Math.PI * 1.5);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(px(0), py(PITCH_H), cr, Math.PI * 1.5, Math.PI * 2);
  ctx.stroke();

  // Goal frames (left & right nets)
  ctx.globalAlpha = 0.72;
  ctx.strokeRect(px(-2.6), py(39), 2.6 * sx, 12 * sy);
  ctx.strokeRect(px(PITCH_W), py(39), 2.6 * sx, 12 * sy);
  ctx.globalAlpha = 1;

  return off;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

/**
 * High-performance 60fps HTML5 Canvas 2D Match Renderer (Layer 3).
 * - Static pitch is rendered ONCE into an offscreen canvas cache and blitted via `drawImage`.
 * - Dynamic layer draws 22 animated top-down footballers + spinning pentagonal soccer ball
 *   directly onto HiDPI canvas with ZERO React state updates or SVG DOM mutations per frame.
 */
export const MatchPitchCanvas = forwardRef<
  PitchRendererHandle,
  {
    replay: MatchReplayData;
    events: SimMatchEvent[];
    homeFill: string;
    homeStroke: string;
    homeInk: string;
    awayFill: string;
    awayStroke: string;
    awayInk: string;
    ariaLabel: string;
  }
>(function MatchPitchCanvas(
  { replay, events, homeFill, homeStroke, homeInk, awayFill, awayStroke, awayInk, ariaLabel },
  ref,
) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pitchCacheRef = useRef<HTMLCanvasElement | null>(null);
  const tokensRef = useRef<PaletteTokens>(readTokens());
  const sizeRef = useRef<{ w: number; h: number }>({ w: 0, h: 0 });
  const lastPosRef = useRef<number>(0);
  // Smooth per-player facing angles (22 slots: 0..10 home, 11..21 away)
  const anglesRef = useRef<Float32Array>(new Float32Array(22));
  const reducedMotionRef = useRef(false);

  useEffect(() => {
    tokensRef.current = readTokens();
    if (typeof window !== "undefined") {
      reducedMotionRef.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    }
    // Initialize default facing angles (home faces right 0, away faces left PI)
    for (let i = 0; i < 11; i += 1) anglesRef.current[i] = 0;
    for (let i = 11; i < 22; i += 1) anglesRef.current[i] = Math.PI;
  }, [replay]);

  const drawAt = useRef((pos: number) => {
    lastPosRef.current = pos;
    const canvas = canvasRef.current;
    const cache = pitchCacheRef.current;
    if (!canvas || !cache) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const { w, h } = sizeRef.current;
    if (w <= 0 || h <= 0) return;

    const frames = replay.frames;
    const maxIdx = Math.max(0, frames.length - 1);
    const safePos = Math.max(0, Math.min(maxIdx, pos));
    const idx0 = Math.floor(safePos);
    const idx1 = Math.min(maxIdx, idx0 + 1);
    const frac = safePos - idx0;
    const f0: ReplayFrame = frames[idx0]!;
    const f1: ReplayFrame = frames[idx1]!;
    const t = f1.reset ? 0 : frac;
    const easeT = f1.reset ? 0 : smoothStep(frac);

    const sx = w / WORLD_W;
    const sy = h / WORLD_H;
    const px = (x: number) => (PAD_X + x) * sx;
    const py = (y: number) => (PAD_Y + y) * sy;
    const tokens = tokensRef.current;

    // 1. Blit cached static pitch in a single GPU-accelerated call
    ctx.drawImage(cache, 0, 0, w, h);

    // Ball interpolated position (linear for crisp passes/shots, subtle curve for aerial)
    const bx = lerp(f0.bx, f1.bx, t);
    const by = lerp(f0.by, f1.by, t);

    // 2. Subtle dashed pass / shot flight trail
    if (f0.fx !== undefined && f0.fy !== undefined) {
      ctx.save();
      ctx.strokeStyle = tokens.white;
      ctx.globalAlpha = 0.65;
      ctx.lineWidth = Math.max(1, 0.48 * sx);
      ctx.setLineDash([1.7 * sx, 1.4 * sx]);
      ctx.beginPath();
      ctx.moveTo(px(f0.fx), py(f0.fy));
      ctx.lineTo(px(bx), py(by));
      ctx.stroke();
      ctx.restore();
    }

    // 3. Draw all 22 animated top-down footballers
    const drawTeam = (
      side: "home" | "away",
      list0: ReplayFrame["home"],
      list1: ReplayFrame["home"],
      fill: string,
      stroke: string,
      ink: string,
      offset: number,
    ) => {
      const reduced = reducedMotionRef.current;
      const fontSize = Math.max(9, Math.round(2.3 * sx));
      ctx.font = `800 ${fontSize}px Inter, system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      for (let i = 0; i < list0.length; i += 1) {
        const p0 = list0[i]!;
        if (p0.off) continue;
        const p1 = list1[i] ?? p0;
        const curX = lerp(p0.x, p1.x, easeT);
        const curY = lerp(p0.y, p1.y, easeT);
        const cx = px(curX);
        const cy = py(curY);
        const vx = f1.reset ? 0 : p1.x - p0.x;
        const vy = f1.reset ? 0 : p1.y - p0.y;
        const speed = Math.hypot(vx, vy);
        const moving = speed > 0.45;
        const isGk = p0.num === 1;
        const hasBall = f0.poss === side && Math.hypot(curX - bx, curY - by) < 3.6;

        const targetAngle = moving ? Math.atan2(vy, vx) : Math.atan2(by - curY, bx - curX);
        const slot = offset + i;
        const prevAngle = anglesRef.current[slot] ?? targetAngle;
        const angle = f1.reset ? targetAngle : lerpAngle(prevAngle, targetAngle, 0.24);
        anglesRef.current[slot] = angle;

        const phase = safePos * 6.4 + p0.num * 1.4 + (offset > 0 ? 2.1 : 0);
        const stride =
          moving && !reduced ? Math.sin(phase) * Math.min(1.25, 0.45 + speed * 0.11) * sx : 0;
        const armSwing = -stride * 0.55;

        // Ground shadow
        ctx.fillStyle = tokens.black;
        ctx.globalAlpha = 0.25;
        ctx.beginPath();
        ctx.ellipse(cx, cy + 1.0 * sy, 2.4 * sx, 1.65 * sy, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;

        // Active ball-carrier ring
        if (hasBall) {
          ctx.strokeStyle = tokens.accent;
          ctx.lineWidth = Math.max(1.2, 0.45 * sx);
          ctx.globalAlpha = 0.85;
          ctx.beginPath();
          ctx.arc(cx, cy, 3.85 * sx, 0, Math.PI * 2);
          ctx.stroke();
          ctx.globalAlpha = 1;
        }

        // Oriented footballer body
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(angle);

        // Animated boots/legs
        ctx.fillStyle = tokens.black;
        ctx.beginPath();
        ctx.ellipse(stride, -1.12 * sy, 1.05 * sx, 0.52 * sy, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(-stride, 1.12 * sy, 1.05 * sx, 0.52 * sy, 0, 0, Math.PI * 2);
        ctx.fill();

        // Arms or GK gloves
        if (isGk) {
          ctx.fillStyle = tokens.white;
          ctx.strokeStyle = tokens.black;
          ctx.lineWidth = Math.max(0.8, 0.28 * sx);
          for (const gy of [-2.25 * sy, 2.25 * sy]) {
            ctx.beginPath();
            ctx.arc(1.2 * sx, gy, 0.7 * sx, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
        } else {
          ctx.fillStyle = fill;
          ctx.strokeStyle = stroke;
          ctx.lineWidth = Math.max(0.8, 0.32 * sx);
          ctx.beginPath();
          ctx.ellipse(armSwing, -2.15 * sy, 0.72 * sx, 0.48 * sy, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.beginPath();
          ctx.ellipse(-armSwing, 2.15 * sy, 0.72 * sx, 0.48 * sy, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }

        // Shoulders & jersey torso
        ctx.fillStyle = fill;
        ctx.strokeStyle = stroke;
        ctx.lineWidth = Math.max(1.2, 0.52 * sx);
        drawRoundedRect(ctx, -1.65 * sx, -2.3 * sy, 3.1 * sx, 4.6 * sy, 1.3 * sx);
        ctx.fill();
        ctx.stroke();

        // Head facing direction of play
        ctx.fillStyle = tokens.black;
        ctx.globalAlpha = 0.85;
        ctx.beginPath();
        ctx.arc(1.3 * sx, 0, 0.92 * sx, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 0.45;
        ctx.strokeStyle = tokens.white;
        ctx.lineWidth = Math.max(0.6, 0.22 * sx);
        ctx.stroke();
        ctx.globalAlpha = 1;
        ctx.restore();

        // Always-upright jersey number
        ctx.fillStyle = ink;
        ctx.fillText(String(p0.num), cx, cy + 0.1 * sy);
      }
    };

    drawTeam("home", f0.home, f1.home, homeFill, homeStroke, homeInk, 0);
    drawTeam("away", f0.away, f1.away, awayFill, awayStroke, awayInk, 11);

    // 4. Classic spinning pentagonal soccer ball with parabolic aerial arc & shadow
    const dxBall = f1.reset ? 0 : f1.bx - f0.bx;
    const dyBall = f1.reset ? 0 : f1.by - f0.by;
    const moveDist = Math.hypot(dxBall, dyBall);
    const inFlight = Boolean(f0.aerial || f1.aerial || moveDist > 8);
    const arc = inFlight && !reducedMotionRef.current ? Math.sin(t * Math.PI) : 0;
    const ballScale = 1 + arc * 0.36;
    const spinDir = dxBall >= 0 ? 1 : -1;
    const spinRad =
      moveDist > 1.0 && !reducedMotionRef.current
        ? (spinDir * (idx0 * 110 + t * moveDist * 16) * Math.PI) / 180
        : (idx0 * 35 * Math.PI) / 180;

    const ballCx = px(bx);
    const ballCy = py(by);
    const r = 1.95 * sx;

    // Ground shadow
    ctx.fillStyle = tokens.black;
    ctx.globalAlpha = Math.max(0.14, 0.32 - arc * 0.14);
    ctx.beginPath();
    ctx.ellipse(
      ballCx + arc * 0.7 * sx,
      ballCy + (1.05 + arc * 1.45) * sy,
      1.7 * sx,
      1.05 * sy,
      0,
      0,
      Math.PI * 2,
    );
    ctx.fill();
    ctx.globalAlpha = 1;

    // Goal highlight ring in net
    const activeEvent = f0.eventIndex !== undefined ? events[f0.eventIndex] : null;
    if (activeEvent?.t === "goal") {
      ctx.strokeStyle = tokens.accent;
      ctx.lineWidth = Math.max(1.8, 0.9 * sx);
      ctx.globalAlpha = 0.92;
      ctx.beginPath();
      ctx.arc(ballCx, ballCy, 4.1 * sx, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // Soccer ball sphere + rotating pentagonal panels
    ctx.save();
    ctx.translate(ballCx, ballCy - arc * 1.35 * sy);
    ctx.scale(ballScale, ballScale);

    ctx.fillStyle = tokens.white;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.clip();
    ctx.rotate(spinRad);

    // Center black pentagon
    ctx.fillStyle = tokens.black;
    ctx.beginPath();
    for (let k = 0; k < 5; k += 1) {
      const a = -Math.PI / 2 + (k * Math.PI * 2) / 5;
      const vx = Math.cos(a) * r * 0.4;
      const vy = Math.sin(a) * r * 0.4;
      if (k === 0) ctx.moveTo(vx, vy);
      else ctx.lineTo(vx, vy);
    }
    ctx.closePath();
    ctx.fill();

    // Seam lines + 5 outer pentagonal edge patches
    ctx.strokeStyle = tokens.black;
    ctx.lineWidth = Math.max(0.6, r * 0.11);
    for (let k = 0; k < 5; k += 1) {
      const a = -Math.PI / 2 + (k * Math.PI * 2) / 5;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r * 0.4, Math.sin(a) * r * 0.4);
      ctx.lineTo(Math.cos(a) * r * 0.82, Math.sin(a) * r * 0.82);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(Math.cos(a) * r * 0.98, Math.sin(a) * r * 0.98, r * 0.32, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Outer crisp rim
    ctx.strokeStyle = tokens.black;
    ctx.lineWidth = Math.max(0.8, r * 0.16);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  });

  useEffect(() => {
    drawAt.current = (pos: number) => {
      lastPosRef.current = pos;
      const canvas = canvasRef.current;
      const cache = pitchCacheRef.current;
      if (!canvas || !cache) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const { w, h } = sizeRef.current;
      if (w <= 0 || h <= 0) return;

      const frames = replay.frames;
      const maxIdx = Math.max(0, frames.length - 1);
      const safePos = Math.max(0, Math.min(maxIdx, pos));
      const idx0 = Math.floor(safePos);
      const idx1 = Math.min(maxIdx, idx0 + 1);
      const frac = safePos - idx0;
      const f0: ReplayFrame = frames[idx0]!;
      const f1: ReplayFrame = frames[idx1]!;
      const t = f1.reset ? 0 : frac;
      const easeT = f1.reset ? 0 : smoothStep(frac);

      const sx = w / WORLD_W;
      const sy = h / WORLD_H;
      const px = (x: number) => (PAD_X + x) * sx;
      const py = (y: number) => (PAD_Y + y) * sy;
      const tokens = tokensRef.current;

      ctx.drawImage(cache, 0, 0, w, h);

      const bx = lerp(f0.bx, f1.bx, t);
      const by = lerp(f0.by, f1.by, t);

      if (f0.fx !== undefined && f0.fy !== undefined) {
        ctx.save();
        ctx.strokeStyle = tokens.white;
        ctx.globalAlpha = 0.65;
        ctx.lineWidth = Math.max(1, 0.48 * sx);
        ctx.setLineDash([1.7 * sx, 1.4 * sx]);
        ctx.beginPath();
        ctx.moveTo(px(f0.fx), py(f0.fy));
        ctx.lineTo(px(bx), py(by));
        ctx.stroke();
        ctx.restore();
      }

      const drawTeam = (
        side: "home" | "away",
        list0: ReplayFrame["home"],
        list1: ReplayFrame["home"],
        fill: string,
        stroke: string,
        ink: string,
        offset: number,
      ) => {
        const reduced = reducedMotionRef.current;
        const fontSize = Math.max(9, Math.round(2.3 * sx));
        ctx.font = `800 ${fontSize}px Inter, system-ui, sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";

        for (let i = 0; i < list0.length; i += 1) {
          const p0 = list0[i]!;
          if (p0.off) continue;
          const p1 = list1[i] ?? p0;
          const curX = lerp(p0.x, p1.x, easeT);
          const curY = lerp(p0.y, p1.y, easeT);
          const cx = px(curX);
          const cy = py(curY);
          const vx = f1.reset ? 0 : p1.x - p0.x;
          const vy = f1.reset ? 0 : p1.y - p0.y;
          const speed = Math.hypot(vx, vy);
          const moving = speed > 0.45;
          const isGk = p0.num === 1;
          const hasBall = f0.poss === side && Math.hypot(curX - bx, curY - by) < 3.6;

          const targetAngle = moving ? Math.atan2(vy, vx) : Math.atan2(by - curY, bx - curX);
          const slot = offset + i;
          const prevAngle = anglesRef.current[slot] ?? targetAngle;
          const angle = f1.reset ? targetAngle : lerpAngle(prevAngle, targetAngle, 0.24);
          anglesRef.current[slot] = angle;

          const phase = safePos * 6.4 + p0.num * 1.4 + (offset > 0 ? 2.1 : 0);
          const stride =
            moving && !reduced ? Math.sin(phase) * Math.min(1.25, 0.45 + speed * 0.11) * sx : 0;
          const armSwing = -stride * 0.55;

          ctx.fillStyle = tokens.black;
          ctx.globalAlpha = 0.25;
          ctx.beginPath();
          ctx.ellipse(cx, cy + 1.0 * sy, 2.4 * sx, 1.65 * sy, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;

          if (hasBall) {
            ctx.strokeStyle = tokens.accent;
            ctx.lineWidth = Math.max(1.2, 0.45 * sx);
            ctx.globalAlpha = 0.85;
            ctx.beginPath();
            ctx.arc(cx, cy, 3.85 * sx, 0, Math.PI * 2);
            ctx.stroke();
            ctx.globalAlpha = 1;
          }

          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(angle);

          ctx.fillStyle = tokens.black;
          ctx.beginPath();
          ctx.ellipse(stride, -1.12 * sy, 1.05 * sx, 0.52 * sy, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.ellipse(-stride, 1.12 * sy, 1.05 * sx, 0.52 * sy, 0, 0, Math.PI * 2);
          ctx.fill();

          if (isGk) {
            ctx.fillStyle = tokens.white;
            ctx.strokeStyle = tokens.black;
            ctx.lineWidth = Math.max(0.8, 0.28 * sx);
            for (const gy of [-2.25 * sy, 2.25 * sy]) {
              ctx.beginPath();
              ctx.arc(1.2 * sx, gy, 0.7 * sx, 0, Math.PI * 2);
              ctx.fill();
              ctx.stroke();
            }
          } else {
            ctx.fillStyle = fill;
            ctx.strokeStyle = stroke;
            ctx.lineWidth = Math.max(0.8, 0.32 * sx);
            ctx.beginPath();
            ctx.ellipse(armSwing, -2.15 * sy, 0.72 * sx, 0.48 * sy, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.beginPath();
            ctx.ellipse(-armSwing, 2.15 * sy, 0.72 * sx, 0.48 * sy, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }

          ctx.fillStyle = fill;
          ctx.strokeStyle = stroke;
          ctx.lineWidth = Math.max(1.2, 0.52 * sx);
          drawRoundedRect(ctx, -1.65 * sx, -2.3 * sy, 3.1 * sx, 4.6 * sy, 1.3 * sx);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = tokens.black;
          ctx.globalAlpha = 0.85;
          ctx.beginPath();
          ctx.arc(1.3 * sx, 0, 0.92 * sx, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 0.45;
          ctx.strokeStyle = tokens.white;
          ctx.lineWidth = Math.max(0.6, 0.22 * sx);
          ctx.stroke();
          ctx.globalAlpha = 1;
          ctx.restore();

          ctx.fillStyle = ink;
          ctx.fillText(String(p0.num), cx, cy + 0.1 * sy);
        }
      };

      drawTeam("home", f0.home, f1.home, homeFill, homeStroke, homeInk, 0);
      drawTeam("away", f0.away, f1.away, awayFill, awayStroke, awayInk, 11);

      const dxBall = f1.reset ? 0 : f1.bx - f0.bx;
      const dyBall = f1.reset ? 0 : f1.by - f0.by;
      const moveDist = Math.hypot(dxBall, dyBall);
      const inFlight = Boolean(f0.aerial || f1.aerial || moveDist > 8);
      const arc = inFlight && !reducedMotionRef.current ? Math.sin(t * Math.PI) : 0;
      const ballScale = 1 + arc * 0.36;
      const spinDir = dxBall >= 0 ? 1 : -1;
      const spinRad =
        moveDist > 1.0 && !reducedMotionRef.current
          ? (spinDir * (idx0 * 110 + t * moveDist * 16) * Math.PI) / 180
          : (idx0 * 35 * Math.PI) / 180;

      const ballCx = px(bx);
      const ballCy = py(by);
      const r = 1.95 * sx;

      ctx.fillStyle = tokens.black;
      ctx.globalAlpha = Math.max(0.14, 0.32 - arc * 0.14);
      ctx.beginPath();
      ctx.ellipse(
        ballCx + arc * 0.7 * sx,
        ballCy + (1.05 + arc * 1.45) * sy,
        1.7 * sx,
        1.05 * sy,
        0,
        0,
        Math.PI * 2,
      );
      ctx.fill();
      ctx.globalAlpha = 1;

      const activeEvent = f0.eventIndex !== undefined ? events[f0.eventIndex] : null;
      if (activeEvent?.t === "goal") {
        ctx.strokeStyle = tokens.accent;
        ctx.lineWidth = Math.max(1.8, 0.9 * sx);
        ctx.globalAlpha = 0.92;
        ctx.beginPath();
        ctx.arc(ballCx, ballCy, 4.1 * sx, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      ctx.save();
      ctx.translate(ballCx, ballCy - arc * 1.35 * sy);
      ctx.scale(ballScale, ballScale);

      ctx.fillStyle = tokens.white;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.clip();
      ctx.rotate(spinRad);

      ctx.fillStyle = tokens.black;
      ctx.beginPath();
      for (let k = 0; k < 5; k += 1) {
        const a = -Math.PI / 2 + (k * Math.PI * 2) / 5;
        const vx = Math.cos(a) * r * 0.4;
        const vy = Math.sin(a) * r * 0.4;
        if (k === 0) ctx.moveTo(vx, vy);
        else ctx.lineTo(vx, vy);
      }
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = tokens.black;
      ctx.lineWidth = Math.max(0.6, r * 0.11);
      for (let k = 0; k < 5; k += 1) {
        const a = -Math.PI / 2 + (k * Math.PI * 2) / 5;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r * 0.4, Math.sin(a) * r * 0.4);
        ctx.lineTo(Math.cos(a) * r * 0.82, Math.sin(a) * r * 0.82);
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(Math.cos(a) * r * 0.98, Math.sin(a) * r * 0.98, r * 0.32, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      ctx.strokeStyle = tokens.black;
      ctx.lineWidth = Math.max(0.8, r * 0.16);
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    };
    drawAt.current(lastPosRef.current);
  }, [replay, events, homeFill, homeStroke, homeInk, awayFill, awayStroke, awayInk]);

  // ResizeObserver keeps HiDPI offscreen pitch cache crisp without layout thrashing
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rebuild = () => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const pw = Math.round(rect.width * dpr);
      const ph = Math.round(rect.height * dpr);
      if (pw === sizeRef.current.w && ph === sizeRef.current.h && pitchCacheRef.current) return;
      canvas.width = pw;
      canvas.height = ph;
      sizeRef.current = { w: pw, h: ph };
      pitchCacheRef.current = buildStaticPitchCanvas(pw, ph, tokensRef.current);
      drawAt.current(lastPosRef.current);
    };

    rebuild();
    const ro = new ResizeObserver(rebuild);
    ro.observe(canvas);
    return () => {
      ro.disconnect();
      pitchCacheRef.current = null;
    };
  }, []);

  useImperativeHandle(
    ref,
    () => ({
      renderAt: (pos: number) => drawAt.current(pos),
    }),
    [],
  );

  return (
    <canvas
      ref={canvasRef}
      role="img"
      aria-label={ariaLabel}
      className="block aspect-[129/95] w-full select-none bg-stadium-border"
    />
  );
});
