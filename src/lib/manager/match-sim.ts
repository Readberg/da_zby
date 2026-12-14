import type { Attribute, Position } from "@/lib/manager/attributes";
import { mentalityLevel, type Mentality } from "@/lib/manager/formations";

export const PITCH_W = 120;
export const PITCH_H = 90;

export type SimPlayerInput = {
  id: string;
  name: string;
  position: Position;
  real: number;
  attributes?: Partial<Record<Attribute, number>>;
};

export type SimSideInput = {
  players: SimPlayerInput[];
  mentality: Mentality;
};

export type MatchEventDetail = "catch" | "corner" | "rebound" | "header" | "long" | "one_on_one";

export type SimMatchEvent = {
  m: number;
  t:
    | "kickoff"
    | "goal"
    | "save"
    | "miss"
    | "yellow_card"
    | "red_card"
    | "injury"
    | "half_time"
    | "full_time";
  s?: "home" | "away";
  p?: string;
  a?: string;
  pid?: string;
  aid?: string;
  d?: MatchEventDetail;
};

export type SimInjury = { playerId: string; side: "home" | "away"; days: number };

export type SimMatchResult = {
  homeGoals: number;
  awayGoals: number;
  events: SimMatchEvent[];
  injuries: SimInjury[];
};

export type ReplayPlayerFrame = {
  /** Jersey number 1..11 */
  num: number;
  x: number;
  y: number;
  /** Out of play (sent off) */
  off?: boolean;
};

export type ReplayFrame = {
  /** Match minute 0..90 */
  minute: number;
  /** Ball coordinates on 120x90 pitch */
  bx: number;
  by: number;
  /** Optional ball flight origin for pass/shot trail */
  fx?: number;
  fy?: number;
  /** Score at this frame */
  hg: number;
  ag: number;
  /** Side in possession */
  poss: "home" | "away";
  /** Highlighted event happening on this frame (if any) */
  eventIndex?: number;
  home: ReplayPlayerFrame[];
  away: ReplayPlayerFrame[];
};

export type ReplayPlayerMeta = {
  id: string;
  num: number;
  name: string;
  surname: string;
  position: Position;
  real: number;
};

export type MatchReplayData = {
  homePlayers: ReplayPlayerMeta[];
  awayPlayers: ReplayPlayerMeta[];
  frames: ReplayFrame[];
};

/** Small seedable PRNG (mulberry32) shared by server simulation and browser replay. */
export function makeSeededRandom(seed: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  }
  let state = h >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function surnameOf(name: string): string {
  return name.split(" ").slice(1).join(" ") || name;
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function dist(x1: number, y1: number, x2: number, y2: number): number {
  return Math.hypot(x2 - x1, y2 - y1);
}

/** 20-zone Football Legion position codes. */
export type TacticalZone =
  10 | 15 | 20 | 30 | 40 | 50 | 60 | 70 | 80 | 90 | 100 | 110 | 120 | 130 | 140;

type Agent = {
  id: string;
  name: string;
  surname: string;
  num: number;
  side: "home" | "away";
  position: Position;
  real: number;
  // Resolved skills (fall back gracefully to `real` when per-attribute map is absent)
  dribbling: number;
  passing: number;
  shooting: number;
  tackling: number;
  heading: number;
  vision: number;
  positioning: number;
  decisions: number;
  composure: number;
  offTheBall: number;
  speed: number;
  stamina: number;
  strength: number;
  agility: number;
  reflexes: number;
  catching: number;
  rushingOut: number;
  // Spatial & match state
  ax: number;
  ay: number;
  x: number;
  y: number;
  fatigue: number; // 100 -> fresh, drops during match
  yellow: boolean;
  red: boolean;
  stunTicks: number;
};

function skill(p: SimPlayerInput, key: Attribute): number {
  const raw = p.attributes?.[key];
  if (typeof raw === "number") return raw;
  return p.real;
}

/**
 * Computes formation anchor coordinates on the 120x90 pitch.
 * Home attacks left -> right (goal at x=120); away attacks right -> left (goal at x=0).
 */
function buildAgents(side: "home" | "away", input: SimSideInput): Agent[] {
  const dir = side === "home" ? 1 : -1;
  const level = mentalityLevel(input.mentality); // -3..+3
  const shift = level * 2.2;

  // Order players by line GK -> DEF -> MID -> FWD for consistent jersey numbers 1..11
  const order: Record<Position, number> = { GK: 0, DEF: 1, MID: 2, FWD: 3 };
  const sorted = [...input.players].sort((a, b) => order[a.position] - order[b.position]);

  const byPos: Record<Position, SimPlayerInput[]> = { GK: [], DEF: [], MID: [], FWD: [] };
  for (const p of sorted) byPos[p.position].push(p);

  const baseDepth: Record<Position, number> = {
    GK: 6,
    DEF: 28,
    MID: 56,
    FWD: 84,
  };

  const agents: Agent[] = [];
  let num = 1;
  for (const pos of ["GK", "DEF", "MID", "FWD"] as const) {
    const line = byPos[pos];
    const n = line.length;
    for (let i = 0; i < n; i += 1) {
      const p = line[i]!;
      const rawX = pos === "GK" ? baseDepth.GK : clamp(baseDepth[pos] + shift, 16, 102);
      const ax = side === "home" ? rawX : PITCH_W - rawX;
      const ay = n === 1 ? PITCH_H / 2 : 13 + ((PITCH_H - 26) * i) / (n - 1);
      agents.push({
        id: p.id,
        name: p.name,
        surname: surnameOf(p.name),
        num: num++,
        side,
        position: p.position,
        real: p.real,
        dribbling: skill(p, "dribbling"),
        passing: skill(p, "passing"),
        shooting: skill(p, "shooting"),
        tackling: skill(p, "tackling"),
        heading: skill(p, "heading"),
        vision: skill(p, "vision"),
        positioning: skill(p, "positioning"),
        decisions: skill(p, "decisions"),
        composure: skill(p, "composure"),
        offTheBall: skill(p, "off_the_ball"),
        speed: skill(p, "speed"),
        stamina: skill(p, "stamina"),
        strength: skill(p, "strength"),
        agility: skill(p, "agility"),
        reflexes: skill(p, "reflexes"),
        catching: skill(p, "catching"),
        rushingOut: skill(p, "rushing_out"),
        ax,
        ay,
        x: ax - dir * 2,
        y: ay,
        fatigue: 100,
        yellow: false,
        red: false,
        stunTicks: 0,
      });
    }
  }
  return agents;
}

/** Classifies an agent into one of the 20 Football Legion tactical zones (zero allocations). */
export function classifyZone(
  agent: { x: number; y: number; side: "home" | "away" },
  opponents: { x: number; y: number; position: Position; red?: boolean }[],
  ballX: number,
  isCarrier: boolean,
  secondLastOppX?: number,
): TacticalZone {
  const attackingRight = agent.side === "home";
  const goalX = attackingRight ? PITCH_W : 0;
  const distToGoal = dist(agent.x, agent.y, goalX, PITCH_H / 2);
  const onOppHalf = attackingRight ? agent.x > PITCH_W / 2 : agent.x < PITCH_W / 2;
  const onWing = agent.y < 30 || agent.y > 60;
  const inOppBox =
    (attackingRight ? agent.x >= PITCH_W - 18 : agent.x <= 18) && agent.y >= 24 && agent.y <= 66;

  // Offside check using precomputed second-last opponent X (avoids per-call sort allocations)
  if (!isCarrier && onOppHalf && secondLastOppX !== undefined) {
    const aheadOfBall = attackingRight ? agent.x > ballX + 1.5 : agent.x < ballX - 1.5;
    const aheadOfLine = attackingRight
      ? agent.x > secondLastOppX + 1.5
      : agent.x < secondLastOppX - 1.5;
    if (aheadOfBall && aheadOfLine) return 140;
  }

  let nearestOppSq = Infinity;
  let defendersAhead = 0;
  for (let i = 0; i < opponents.length; i += 1) {
    const opp = opponents[i]!;
    if (opp.red || opp.position === "GK") continue;
    const dx = opp.x - agent.x;
    const dy = opp.y - agent.y;
    const dSq = dx * dx + dy * dy;
    if (dSq < nearestOppSq) nearestOppSq = dSq;
    const ahead = attackingRight ? dx > -2 : dx < 2;
    if (ahead && dy > -18 && dy < 18) defendersAhead += 1;
  }

  const marked = nearestOppSq < 42.25; // 6.5^2

  if (onOppHalf && defendersAhead === 0 && distToGoal <= 36) {
    return distToGoal <= 22 ? 15 : 10;
  }
  if (onOppHalf && defendersAhead === 1 && distToGoal <= 34 && !marked) {
    return 20;
  }
  if (inOppBox) {
    return marked ? 60 : 30;
  }
  if (onOppHalf && distToGoal <= 28) {
    return onWing ? 40 : 50;
  }
  if (onOppHalf) {
    if (marked) return 110;
    if (onWing) return 70;
    return nearestOppSq > 196 ? 80 : 90; // 14^2
  }
  if (marked) return 130;
  return onWing ? 100 : 120;
}

function secondLastX(opponents: Agent[], attackingRight: boolean): number {
  let first = attackingRight ? -Infinity : Infinity;
  let second = attackingRight ? -Infinity : Infinity;
  for (let i = 0; i < opponents.length; i += 1) {
    const o = opponents[i]!;
    if (o.red) continue;
    const x = o.x;
    if (attackingRight) {
      if (x > first) {
        second = first;
        first = x;
      } else if (x > second) {
        second = x;
      }
    } else {
      if (x < first) {
        second = first;
        first = x;
      } else if (x < second) {
        second = x;
      }
    }
  }
  return Number.isFinite(second) ? second : attackingRight ? PITCH_W : 0;
}

const INJURY_CHANCE = 0.012;
const INJURY_DAYS: [days: number, weight: number][] = [
  [1, 25],
  [2, 20],
  [3, 18],
  [5, 14],
  [7, 10],
  [10, 7],
  [14, 4],
  [21, 2],
];

/**
 * Calibrated mentality shift per step (-3..+3) that shapes both tactical pitch positioning
 * and attacking/defensive risk-reward balance.
 */
const MENTALITY_SHIFT: Record<number, number> = { 0: 0, 1: 4, 2: 10, 3: 20 };

/**
 * Spatial 2D agent-based football match engine inspired by Football Legion:
 * - 120x90m pitch, 22 players with formation anchors & 20 tactical zones
 * - Style-dependent pass matrix (defensive / balanced / attacking), vision growth, crosses, through balls
 * - Distance-based shooting & shot-type goalkeeper saves with 3 outcomes (catch / corner / rebound)
 * - Dynamic stamina fatigue (GK -10%, red-card +10% load) & 2+ goal complacency
 * - Probabilistic skill duels (Kahneman principle: stronger wins more often, upsets remain possible)
 */
export function simulateSpatialMatch(
  seed: string,
  homeInput: SimSideInput,
  awayInput: SimSideInput,
): SimMatchResult {
  const random = makeSeededRandom(seed);
  const home = buildAgents("home", homeInput);
  const away = buildAgents("away", awayInput);

  const homeLevel = mentalityLevel(homeInput.mentality);
  const awayLevel = mentalityLevel(awayInput.mentality);
  const homeShift = Math.sign(homeLevel) * MENTALITY_SHIFT[Math.abs(homeLevel)]!;
  const awayShift = Math.sign(awayLevel) * MENTALITY_SHIFT[Math.abs(awayLevel)]!;

  const events: SimMatchEvent[] = [{ m: 0, t: "kickoff" }];
  let homeGoals = 0;
  let awayGoals = 0;

  let poss: "home" | "away" = random() < 0.52 ? "home" : "away";
  let carrier: Agent =
    (poss === "home" ? home : away).find((p) => p.position === "MID") ??
    (poss === "home" ? home : away)[0]!;
  let lastPasser: Agent | null = null;
  let holdTicks = 0;
  let bx = PITCH_W / 2;
  let by = PITCH_H / 2;

  const TICKS = 54;

  const teamOf = (s: "home" | "away") => (s === "home" ? home : away);
  const oppOf = (s: "home" | "away") => (s === "home" ? away : home);
  const shiftOf = (s: "home" | "away") => (s === "home" ? homeShift : awayShift);
  const levelOf = (s: "home" | "away") => (s === "home" ? homeLevel : awayLevel);

  function resetKickoff(kickingSide: "home" | "away") {
    poss = kickingSide;
    bx = PITCH_W / 2;
    by = PITCH_H / 2;
    lastPasser = null;
    holdTicks = 0;
    for (let i = 0; i < home.length; i += 1) {
      const a = home[i]!;
      a.x = Math.min(a.ax, PITCH_W / 2 - 2);
      a.y = a.ay;
      a.stunTicks = 0;
    }
    for (let i = 0; i < away.length; i += 1) {
      const a = away[i]!;
      a.x = Math.max(a.ax, PITCH_W / 2 + 2);
      a.y = a.ay;
      a.stunTicks = 0;
    }
    const team = teamOf(kickingSide);
    carrier =
      team.find((p) => !p.red && p.position === "FWD") ??
      team.find((p) => !p.red && p.position === "MID") ??
      team[0]!;
    carrier.x = bx;
    carrier.y = by;
  }

  /** Effective multiplier combining live fatigue and 2+ goal complacency. */
  function eff(agent: Agent): number {
    const fatigueFactor = 0.84 + 0.16 * (agent.fatigue / 100);
    const lead = agent.side === "home" ? homeGoals - awayGoals : awayGoals - homeGoals;
    const complacency = lead >= 2 ? Math.max(0.88, 1 - (lead - 1) * 0.03) : 1;
    return fatigueFactor * complacency;
  }

  function givePossession(nextCarrier: Agent, passer: Agent | null) {
    poss = nextCarrier.side;
    carrier = nextCarrier;
    lastPasser = passer && passer.side === nextCarrier.side ? passer : null;
    holdTicks = 0;
    bx = carrier.x;
    by = carrier.y;
  }

  function nearestActive(list: Agent[], x: number, y: number, skipGk = false): Agent | null {
    let best: Agent | null = null;
    let bestSq = Infinity;
    for (let i = 0; i < list.length; i += 1) {
      const a = list[i]!;
      if (a.red || (skipGk && a.position === "GK")) continue;
      const dx = a.x - x;
      const dy = a.y - y;
      const dSq = dx * dx + dy * dy;
      if (dSq < bestSq) {
        bestSq = dSq;
        best = a;
      }
    }
    return best;
  }

  /** Resolves a shot (open play, 1-on-1, long shot, or header) against the opposing GK. */
  function resolveShot(minute: number, shooter: Agent, isHeader: boolean) {
    const s = shooter.side;
    const opp = oppOf(s);
    const gk = opp[0]!;
    const goalX = s === "home" ? PITCH_W : 0;
    const dGoal = dist(shooter.x, shooter.y, goalX, PITCH_H / 2);
    const zone = classifyZone(shooter, opp, bx, true);
    const oneOnOne = zone === 10 || zone === 15;

    const closestDef = nearestActive(opp, shooter.x, shooter.y, true);
    const shooterScreened = closestDef
      ? dist(shooter.x, shooter.y, closestDef.x, closestDef.y) < 3.2
      : false;
    let crowd = 0;
    for (let i = 1; i < opp.length; i += 1) {
      const p = opp[i]!;
      const dx = p.x - gk.x;
      const dy = p.y - gk.y;
      if (!p.red && dx * dx + dy * dy < 100) crowd += 1;
    }
    const gkCrowded = crowd >= 3;

    // Distance-based shooter quality
    let shotSkill: number;
    let shotDetail: MatchEventDetail | undefined;
    if (isHeader) {
      shotSkill = 0.6 * shooter.heading + 0.4 * shooter.positioning;
      shotDetail = "header";
    } else if (dGoal > 20) {
      shotSkill = 0.65 * shooter.shooting + 0.35 * shooter.composure;
      shotDetail = "long";
    } else if (dGoal >= 12) {
      shotSkill = 0.8 * shooter.shooting + 0.2 * shooter.composure;
    } else if (dGoal >= 5) {
      shotSkill = 0.5 * shooter.shooting + 0.5 * shooter.dribbling;
    } else {
      shotSkill = 0.75 * shooter.dribbling + 0.25 * shooter.shooting;
    }
    if (oneOnOne) shotDetail = "one_on_one";

    // GK save quality by shot type
    let gkSkill: number;
    if (isHeader) {
      gkSkill = 0.45 * gk.catching + 0.35 * gk.reflexes + 0.2 * gk.rushingOut;
    } else if (oneOnOne) {
      gkSkill = 0.65 * gk.rushingOut + 0.35 * gk.reflexes;
    } else if (dGoal > 20) {
      gkSkill = 0.7 * gk.positioning + 0.3 * gk.catching;
    } else {
      gkSkill = 0.65 * gk.reflexes + 0.35 * gk.catching;
    }

    const ownShift = shiftOf(s);
    const oppShift = shiftOf(s === "home" ? "away" : "home");
    const homeBonus = s === "home" ? 1.5 : 0;

    let defSum = 0;
    let defCount = 0;
    for (let i = 1; i < opp.length; i += 1) {
      const p = opp[i]!;
      if (!p.red && p.position === "DEF") {
        defSum += p.real * eff(p);
        defCount += 1;
      }
    }
    const defMean = defCount > 0 ? defSum / defCount : 40;

    const effShot =
      (shotSkill * eff(shooter) + ownShift * 1.15 + homeBonus) * (shooterScreened ? 0.8 : 1);
    const effSave =
      (0.45 * gkSkill * eff(gk) + 0.55 * defMean - oppShift * 1.15) * (gkCrowded ? 0.82 : 1);

    const distFactor = dGoal > 24 ? 0.75 : dGoal > 18 ? 0.92 : oneOnOne ? 1.32 : 1.05;
    const goalProb = clamp(0.32 * distFactor * Math.exp((effShot - effSave) / 24), 0.04, 0.74);

    if (random() < goalProb) {
      const assist =
        lastPasser && lastPasser.id !== shooter.id && random() < 0.75 ? lastPasser : null;
      events.push({
        m: minute,
        t: "goal",
        s,
        p: shooter.surname,
        pid: shooter.id,
        ...(assist ? { a: assist.surname, aid: assist.id } : {}),
        ...(shotDetail ? { d: shotDetail } : {}),
      });
      if (s === "home") homeGoals += 1;
      else awayGoals += 1;
      resetKickoff(s === "home" ? "away" : "home");
      return;
    }

    const onTargetProb = clamp(0.55 + (shooter.shooting - 55) * 0.004, 0.38, 0.72);
    if (random() < onTargetProb) {
      const saveRoll = random();
      const saveDetail: MatchEventDetail =
        saveRoll < 0.5 ? "catch" : saveRoll < 0.8 ? "corner" : "rebound";
      events.push({
        m: minute,
        t: "save",
        s,
        p: shooter.surname,
        pid: shooter.id,
        d: saveDetail,
      });
      if (saveDetail === "rebound" && random() < 0.3) {
        const reboundTarget = nearestActive(teamOf(s), goalX - (s === "home" ? 8 : -8), 45, true);
        if (reboundTarget) {
          givePossession(reboundTarget, shooter);
          return;
        }
      }
      givePossession(gk, null);
    } else {
      events.push({
        m: minute,
        t: "miss",
        s,
        p: shooter.surname,
        pid: shooter.id,
      });
      givePossession(gk, null);
    }
  }

  function passPriority(
    passer: Agent,
    target: Agent,
    targetZone: TacticalZone,
    underPress: boolean,
    styleLevel: number,
  ): number {
    if (targetZone === 140) return -1;
    const dx = target.x - passer.x;
    const dy = target.y - passer.y;
    const dSq = dx * dx + dy * dy;
    const visionReach = 36 + passer.vision * 0.7 + holdTicks * 12;
    if (dSq > visionReach * visionReach || dSq < 16) return -1;

    const attackingRight = passer.side === "home";
    const forward = attackingRight ? dx : -dx;

    let score = 155 - targetZone + forward * 0.85;
    if (targetZone <= 15) score += 60;
    else if (targetZone <= 30) score += 45;
    else if (targetZone <= 50) score += 32;
    else if (targetZone <= 90) score += 16;

    if (styleLevel < 0) {
      if (underPress && forward > 10) score += 20;
      if (!underPress && targetZone >= 100 && targetZone <= 120) score += 14;
      if (targetZone === 60 || targetZone === 110) score -= 22;
    } else if (styleLevel > 0) {
      if (forward > 6) score += 28;
      if (targetZone <= 50) score += 26;
      if (forward < -4) score -= 30;
    } else {
      if (forward > 0) score += 16;
      if (targetZone === 110 || targetZone === 130) score -= 16;
    }

    if (dSq > 2304) score -= 12; // 48^2
    return score + (random() * 14 - 7);
  }

  const firstKickoff: "home" | "away" = poss;
  resetKickoff(firstKickoff);

  for (let tick = 1; tick <= TICKS; tick += 1) {
    const minute = Math.min(90, Math.max(1, Math.round((tick / TICKS) * 90)));
    if (tick === 28) resetKickoff(firstKickoff === "home" ? "away" : "home");

    // 1. Dynamic fatigue update
    for (let tIdx = 0; tIdx < 2; tIdx += 1) {
      const team = tIdx === 0 ? home : away;
      let activeCount = 0;
      for (let i = 0; i < team.length; i += 1) {
        if (!team[i]!.red) activeCount += 1;
      }
      const redPenalty = activeCount < 11 ? 1 + (11 - activeCount) * 0.1 : 1;
      const intensity = 1 + Math.abs(levelOf(team[0]!.side)) * 0.05;
      for (let i = 0; i < team.length; i += 1) {
        const a = team[i]!;
        if (a.red) continue;
        if (a.stunTicks > 0) a.stunTicks -= 1;
        const gkFactor = a.position === "GK" ? 0.9 : 1;
        const staminaSave = 1 - clamp(a.stamina, 1, 99) / 170;
        a.fatigue = Math.max(
          35,
          a.fatigue - 0.42 * staminaSave * gkFactor * intensity * redPenalty,
        );
      }
    }

    // 2. Move all 22 agents simultaneously from tick-start ball coordinates (strict home/away symmetry)
    const tickBx = bx;
    const tickBy = by;
    const ballBiasX = (tickBx - PITCH_W / 2) * 0.45;
    const ballBiasY = (tickBy - PITCH_H / 2) * 0.25;
    for (let tIdx = 0; tIdx < 2; tIdx += 1) {
      const team = tIdx === 0 ? home : away;
      const teamSide = tIdx === 0 ? "home" : "away";
      const attacking = teamSide === poss;
      const defLevel = levelOf(teamSide);
      const controlRadius = defLevel < 0 ? 13 : defLevel > 0 ? 28 : 19;

      for (let i = 0; i < team.length; i += 1) {
        const a = team[i]!;
        if (a.red || a.stunTicks > 0) continue;
        if (a === carrier) {
          const dir = a.side === "home" ? 1 : -1;
          const step = 9.5 + (a.speed / 99) * 5.0;
          a.x = clamp(a.x + dir * step, 4, PITCH_W - 4);
          a.y = clamp(a.y + (PITCH_H / 2 - a.y) * 0.14 + (random() * 8 - 4), 5, PITCH_H - 5);
          continue;
        }

        let tx =
          a.ax +
          ballBiasX +
          (attacking ? (a.side === "home" ? 10 : -10) : a.side === "home" ? -5 : 5);
        let ty = a.ay + ballBiasY;

        if (a.position === "GK") {
          tx = a.side === "home" ? 5 : PITCH_W - 5;
          ty = clamp(PITCH_H / 2 + (tickBy - PITCH_H / 2) * 0.28, 34, 56);
        } else if (!attacking) {
          const dBall = dist(a.x, a.y, tickBx, tickBy);
          const inOwnBox =
            (a.side === "home" ? tickBx <= 20 : tickBx >= PITCH_W - 20) &&
            tickBy >= 22 &&
            tickBy <= 68;
          if (dBall < controlRadius || inOwnBox) {
            tx = tickBx;
            ty = tickBy;
          }
        }

        const maxStep = 6.0 + (a.speed / 99) * 4.5;
        const dx = tx - a.x;
        const dy = ty - a.y;
        const d = Math.hypot(dx, dy);
        if (d > 0.5) {
          const move = Math.min(d, maxStep);
          a.x = clamp(a.x + (dx / d) * move, 3, PITCH_W - 3);
          a.y = clamp(a.y + (dy / d) * move, 4, PITCH_H - 4);
        }
      }
    }
    bx = carrier.x;
    by = carrier.y;

    // 3. Ball-carrier decision & duel resolution
    const ownTeam = teamOf(poss);
    const oppTeam = oppOf(poss);
    const goalX = poss === "home" ? PITCH_W : 0;
    const dGoal = dist(carrier.x, carrier.y, goalX, PITCH_H / 2);
    const offLine = secondLastX(oppTeam, poss === "home");
    const zone = classifyZone(carrier, oppTeam, bx, true, offLine);
    const closestOpp = nearestActive(oppTeam, carrier.x, carrier.y, true);
    const dOpp = closestOpp ? dist(carrier.x, carrier.y, closestOpp.x, closestOpp.y) : Infinity;
    const underPress = dOpp < 8;
    const styleLv = levelOf(poss);
    const oppLv = levelOf(poss === "home" ? "away" : "home");
    holdTicks += 1;

    // 3a. Shooting decision in dangerous zones
    const inShootRange =
      carrier.position !== "GK" &&
      (zone === 10 || zone === 15 || zone === 20 || zone === 30 || zone === 50 || dGoal <= 32);
    if (inShootRange) {
      const baseShoot =
        zone === 10 || zone === 15
          ? 0.78
          : zone === 30
            ? 0.65
            : zone === 20 || zone === 50
              ? 0.48
              : 0.28;
      const styleFactor = 1 + styleLv * 0.08 + oppLv * 0.06;
      if (random() < clamp(baseShoot * styleFactor, 0.12, 0.92)) {
        resolveShot(minute, carrier, false);
        continue;
      }
    }

    // 3b. Cross (Навес) from wing zones 40 / 70 to highest-heading teammate in the box
    if ((zone === 40 || zone === 70) && carrier.position !== "GK" && random() < 0.45) {
      let bestAir: Agent | null = null;
      for (let i = 1; i < ownTeam.length; i += 1) {
        const p = ownTeam[i]!;
        if (p.red || p === carrier) continue;
        const inFront = poss === "home" ? p.x >= PITCH_W - 26 : p.x <= 26;
        if (inFront && (!bestAir || p.heading > bestAir.heading)) bestAir = p;
      }
      if (bestAir) {
        const marker = nearestActive(oppTeam, bestAir.x, bestAir.y, true);
        const crossQ = carrier.passing * eff(carrier);
        const attAir = 0.5 * bestAir.heading + 0.5 * bestAir.positioning + crossQ * 0.25;
        const defAir = marker ? (0.5 * marker.heading + 0.5 * marker.strength) * eff(marker) : 35;
        const winHeader = clamp(0.48 + (attAir - defAir) * 0.008, 0.16, 0.82);
        if (random() < winHeader) {
          lastPasser = carrier;
          bx = bestAir.x;
          by = bestAir.y;
          resolveShot(minute, bestAir, true);
        } else if (marker) {
          givePossession(marker, null);
        }
        continue;
      }
    }

    // 3c. Tackle / Dribble duel when defender closes in
    if (closestOpp && dOpp < 6.5 && carrier.position !== "GK") {
      const dribblePower =
        (0.65 * carrier.dribbling + 0.35 * carrier.agility) * eff(carrier) + shiftOf(poss) * 0.35;
      const tacklePower =
        (0.65 * closestOpp.tackling + 0.35 * closestOpp.strength) * eff(closestOpp) -
        shiftOf(closestOpp.side) * 0.35;
      const winTackle = clamp(0.42 + (tacklePower - dribblePower) * 0.01, 0.14, 0.78);

      const foulProb = 0.022 + Math.max(0, levelOf(closestOpp.side)) * 0.002;
      if (random() < foulProb) {
        const lastMan = (zone === 10 || zone === 20) && dGoal < 32;
        if (lastMan && random() < 0.2) {
          closestOpp.red = true;
          events.push({
            m: minute,
            t: "red_card",
            s: closestOpp.side,
            p: closestOpp.surname,
            pid: closestOpp.id,
          });
        } else if (random() < 0.22) {
          if (closestOpp.yellow) {
            closestOpp.red = true;
            events.push({
              m: minute,
              t: "red_card",
              s: closestOpp.side,
              p: closestOpp.surname,
              pid: closestOpp.id,
            });
          } else {
            closestOpp.yellow = true;
            events.push({
              m: minute,
              t: "yellow_card",
              s: closestOpp.side,
              p: closestOpp.surname,
              pid: closestOpp.id,
            });
          }
        }
        continue;
      }

      if (random() < winTackle) {
        givePossession(closestOpp, null);
        continue;
      }
      closestOpp.stunTicks = 1;
    }

    // 3d. Pass selection via 20-zone priority matrix (+ through ball)
    let bestTarget: Agent | null = null;
    let bestScore = -1;
    let bestZone: TacticalZone = 120;
    for (let i = 0; i < ownTeam.length; i += 1) {
      const mate = ownTeam[i]!;
      if (mate.red || mate === carrier) continue;
      const tz = classifyZone(mate, oppTeam, bx, false, offLine);
      const sc = passPriority(carrier, mate, tz, underPress, styleLv);
      if (sc > bestScore) {
        bestScore = sc;
        bestTarget = mate;
        bestZone = tz;
      }
    }

    if (bestTarget && (carrier.position === "GK" || random() < 0.76)) {
      const passDist = dist(carrier.x, carrier.y, bestTarget.x, bestTarget.y);
      const interceptor = nearestActive(oppTeam, bestTarget.x, bestTarget.y, true);
      const dInt = interceptor
        ? dist(interceptor.x, interceptor.y, bestTarget.x, bestTarget.y)
        : 20;
      const passSkill =
        (0.65 * carrier.passing + 0.35 * bestTarget.positioning) * eff(carrier) +
        (poss === "home" ? 1.2 : 0) +
        shiftOf(poss) * 0.15;
      const intSkill = interceptor
        ? interceptor.positioning * eff(interceptor) - shiftOf(interceptor.side) * 0.15
        : 40;
      const distPenalty = passDist > 34 ? 0.08 : 0;
      const pressPenalty = dInt < 6 ? 0.12 : 0;
      const completeProb = clamp(
        0.85 - distPenalty - pressPenalty + (passSkill - intSkill) * 0.006,
        0.38,
        0.95,
      );

      if (random() < completeProb) {
        if (carrier.position === "MID" && bestZone <= 30 && interceptor && dInt < 10) {
          interceptor.stunTicks = 2;
        }
        givePossession(bestTarget, carrier);
      } else if (interceptor) {
        givePossession(interceptor, null);
      }
    }
  }

  // Injuries resolved post-loop so score reproducibility is cleanly decoupled
  const injuries: SimInjury[] = [];
  const rollInjuries = (side: "home" | "away", team: Agent[]) => {
    const totalWeight = INJURY_DAYS.reduce((sum, [, w]) => sum + w, 0);
    for (const p of team) {
      if (random() >= INJURY_CHANCE) continue;
      let roll = random() * totalWeight;
      let days = INJURY_DAYS[0]![0];
      for (const [candidate, weight] of INJURY_DAYS) {
        roll -= weight;
        if (roll <= 0) {
          days = candidate;
          break;
        }
      }
      injuries.push({ playerId: p.id, side, days });
      events.push({
        m: 1 + Math.floor(random() * 90),
        t: "injury",
        s: side,
        p: p.surname,
        pid: p.id,
      });
    }
  };
  rollInjuries("home", home);
  rollInjuries("away", away);

  events.push({ m: 45, t: "half_time" }, { m: 90, t: "full_time" });
  events.sort((a, b) => a.m - b.m);

  return { homeGoals, awayGoals, events, injuries };
}

/**
 * Generates a synchronized 2D match replay (181 frames, 0'–90') for any finished match.
 * Works for both newly simulated matches and historical matches already stored in DB by
 * choreographing every recorded chronicle event (goal, save, miss, card, injury) at its exact
 * minute with the actual named players and jersey numbers.
 */
export function buildMatchReplay(params: {
  matchId: string;
  homeLineup: SimPlayerInput[];
  awayLineup: SimPlayerInput[];
  events: SimMatchEvent[];
}): MatchReplayData {
  const random = makeSeededRandom(`replay:${params.matchId}`);
  const home = buildAgents("home", { players: params.homeLineup, mentality: "balanced" });
  const away = buildAgents("away", { players: params.awayLineup, mentality: "balanced" });

  const homeById = new Map(home.map((p) => [p.id, p]));
  const awayById = new Map(away.map((p) => [p.id, p]));
  const homeBySurname = new Map(home.map((p) => [p.surname, p]));
  const awayBySurname = new Map(away.map((p) => [p.surname, p]));

  function findAgent(side: "home" | "away" | undefined, pid?: string, surname?: string): Agent {
    const team = side === "away" ? away : home;
    if (pid) {
      const found = (side === "away" ? awayById : homeById).get(pid);
      if (found) return found;
    }
    if (surname) {
      const found = (side === "away" ? awayBySurname : homeBySurname).get(surname);
      if (found) return found;
    }
    return team.find((p) => p.position === "FWD") ?? team[team.length - 1]!;
  }

  // Index chronicle events by frame tick (tick = minute * 2)
  const eventsByTick = new Map<number, { event: SimMatchEvent; index: number }[]>();
  params.events.forEach((event, index) => {
    if (event.t === "kickoff" || event.t === "half_time" || event.t === "full_time") return;
    const tick = clamp(event.m * 2, 2, 179);
    const list = eventsByTick.get(tick) ?? [];
    list.push({ event, index });
    eventsByTick.set(tick, list);
  });

  const frames: ReplayFrame[] = [];
  let hg = 0;
  let ag = 0;
  let poss: "home" | "away" = "home";
  let bx = PITCH_W / 2;
  let by = PITCH_H / 2;

  function snapshot(minute: number, fx?: number, fy?: number, eventIndex?: number): ReplayFrame {
    return {
      minute,
      bx: Math.round(bx * 10) / 10,
      by: Math.round(by * 10) / 10,
      ...(fx !== undefined && fy !== undefined
        ? { fx: Math.round(fx * 10) / 10, fy: Math.round(fy * 10) / 10 }
        : {}),
      hg,
      ag,
      poss,
      ...(eventIndex !== undefined ? { eventIndex } : {}),
      home: home.map((p) => ({
        num: p.num,
        x: Math.round(p.x * 10) / 10,
        y: Math.round(p.y * 10) / 10,
        ...(p.red ? { off: true } : {}),
      })),
      away: away.map((p) => ({
        num: p.num,
        x: Math.round(p.x * 10) / 10,
        y: Math.round(p.y * 10) / 10,
        ...(p.red ? { off: true } : {}),
      })),
    };
  }

  // Kickoff frame (minute 0)
  for (const a of home) {
    a.x = Math.min(a.ax, PITCH_W / 2 - 2);
    a.y = a.ay;
  }
  for (const a of away) {
    a.x = Math.max(a.ax, PITCH_W / 2 + 2);
    a.y = a.ay;
  }
  frames.push(snapshot(0));

  for (let tick = 1; tick <= 180; tick += 1) {
    const minute = Math.min(90, Math.ceil(tick / 2));
    const tickEvents = eventsByTick.get(tick);
    let fx: number | undefined;
    let fy: number | undefined;
    let highlightIdx: number | undefined;

    if (tick === 90) {
      // Half-time center reset
      bx = PITCH_W / 2;
      by = PITCH_H / 2;
      poss = "away";
      for (const a of home) {
        a.x = Math.min(a.ax, PITCH_W / 2 - 2);
        a.y = a.ay;
      }
      for (const a of away) {
        a.x = Math.max(a.ax, PITCH_W / 2 + 2);
        a.y = a.ay;
      }
      frames.push(snapshot(45));
      continue;
    }

    if (tickEvents && tickEvents.length > 0) {
      const { event, index } = tickEvents[0]!;
      highlightIdx = index;
      const side = event.s ?? "home";
      const attackingRight = side === "home";
      const actor = findAgent(side, event.pid, event.p);

      if (event.t === "goal" || event.t === "save" || event.t === "miss") {
        poss = side;
        // Position actor in attacking zone
        const shootX = attackingRight
          ? event.d === "long"
            ? 94
            : 105 + random() * 8
          : event.d === "long"
            ? 26
            : 7 + random() * 8;
        const shootY = 30 + random() * 30;
        actor.x = shootX;
        actor.y = shootY;

        if (event.a || event.aid) {
          const assister = findAgent(side, event.aid, event.a);
          assister.x = clamp(shootX + (attackingRight ? -14 : 14), 12, PITCH_W - 12);
          assister.y = clamp(shootY + (random() < 0.5 ? -16 : 16), 8, PITCH_H - 8);
        }

        fx = shootX;
        fy = shootY;
        if (event.t === "goal") {
          bx = attackingRight ? PITCH_W - 0.5 : 0.5;
          by = 42 + random() * 6;
          if (side === "home") hg += 1;
          else ag += 1;
        } else if (event.t === "save") {
          bx = attackingRight ? PITCH_W - 3.5 : 3.5;
          by = 41 + random() * 8;
        } else {
          bx = attackingRight ? PITCH_W - 1.5 : 1.5;
          by = random() < 0.5 ? 32 : 58;
        }
      } else if (event.t === "red_card") {
        actor.red = true;
      }
    } else {
      // Natural open-play flow: smooth ball & player circulation
      if (random() < 0.22) poss = poss === "home" ? "away" : "home";
      const prevBx = bx;
      const prevBy = by;
      const dir = poss === "home" ? 1 : -1;
      bx = clamp(bx + dir * (6 + random() * 14) + (random() * 12 - 6), 10, PITCH_W - 10);
      by = clamp(by + (random() * 28 - 14), 8, PITCH_H - 8);

      // Snap ball to nearest active player of possessing side for realistic passing look
      const team = poss === "home" ? home : away;
      const holder =
        team
          .filter((p) => !p.red && p.position !== "GK")
          .sort((a, b) => dist(a.x, a.y, bx, by) - dist(b.x, b.y, bx, by))[0] ?? team[0]!;
      holder.x = clamp(holder.x + (bx - holder.x) * 0.55, 8, PITCH_W - 8);
      holder.y = clamp(holder.y + (by - holder.y) * 0.55, 6, PITCH_H - 6);
      bx = holder.x;
      by = holder.y;
      if (dist(prevBx, prevBy, bx, by) > 8) {
        fx = prevBx;
        fy = prevBy;
      }
    }

    // Move all other players smoothly relative to ball
    const biasX = (bx - PITCH_W / 2) * 0.45;
    const biasY = (by - PITCH_H / 2) * 0.28;
    for (const a of [...home, ...away]) {
      if (a.red) continue;
      if (a.position === "GK") {
        a.x = a.side === "home" ? 5 : PITCH_W - 5;
        a.y = clamp(PITCH_H / 2 + (by - PITCH_H / 2) * 0.28, 35, 55);
        continue;
      }
      const attacking = a.side === poss;
      const tx = clamp(
        a.ax + biasX + (attacking ? (a.side === "home" ? 6 : -6) : a.side === "home" ? -4 : 4),
        8,
        PITCH_W - 8,
      );
      const ty = clamp(a.ay + biasY + (random() * 4 - 2), 6, PITCH_H - 6);
      a.x = clamp(a.x + (tx - a.x) * 0.35, 5, PITCH_W - 5);
      a.y = clamp(a.y + (ty - a.y) * 0.35, 5, PITCH_H - 5);
    }

    frames.push(snapshot(minute, fx, fy, highlightIdx));
  }

  return {
    homePlayers: home.map((p) => ({
      id: p.id,
      num: p.num,
      name: p.name,
      surname: p.surname,
      position: p.position,
      real: p.real,
    })),
    awayPlayers: away.map((p) => ({
      id: p.id,
      num: p.num,
      name: p.name,
      surname: p.surname,
      position: p.position,
      real: p.real,
    })),
    frames,
  };
}
