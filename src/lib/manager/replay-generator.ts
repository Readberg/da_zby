import type { Position } from "./attributes";
import { mentalityLevel, type Mentality } from "./formations";
import {
  makeSeededRandom,
  PITCH_H,
  PITCH_W,
  type MatchReplayData,
  type ReplayFrame,
  type ReplayHighlight,
  type ReplayScenarioType,
  type SimMatchEvent,
  type SimPlayerInput,
} from "./match-sim";

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function dist(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(ax - bx, ay - by);
}

function surnameOf(fullName: string): string {
  const parts = fullName.trim().split(/\s+/);
  return parts[parts.length - 1] || fullName;
}

type ReplayAgent = {
  id: string;
  name: string;
  surname: string;
  num: number;
  side: "home" | "away";
  position: Position;
  real: number;
  ax: number;
  ay: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  red: boolean;
};

/**
 * Total replay ticks: 360 (4 ticks per match minute, 0.25 min/tick).
 * At 1.0 tick/sec (1x speed) a full match takes 6 minutes — right in the 5–7 min target.
 */
export const REPLAY_TICKS = 360;
export const TICKS_PER_MINUTE = 4;

function buildReplayAgents(
  side: "home" | "away",
  players: SimPlayerInput[],
  mentality: Mentality = "balanced",
): ReplayAgent[] {
  const level = mentalityLevel(mentality);
  const shift = level * 2.4;
  const order: Record<Position, number> = { GK: 0, DEF: 1, MID: 2, FWD: 3 };
  const sorted = [...players].sort((a, b) => order[a.position] - order[b.position]);

  const byPos: Record<Position, SimPlayerInput[]> = { GK: [], DEF: [], MID: [], FWD: [] };
  for (const p of sorted) byPos[p.position].push(p);

  const baseDepth: Record<Position, number> = { GK: 5.5, DEF: 27, MID: 55, FWD: 83 };

  const agents: ReplayAgent[] = [];
  let num = 1;
  for (const pos of ["GK", "DEF", "MID", "FWD"] as const) {
    const line = byPos[pos];
    const n = line.length;
    for (let i = 0; i < n; i += 1) {
      const p = line[i]!;
      const rawX = pos === "GK" ? baseDepth.GK : clamp(baseDepth[pos] + shift, 15, 100);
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
        ax,
        ay,
        x: ax,
        y: ay,
        vx: 0,
        vy: 0,
        red: false,
      });
    }
  }
  return agents;
}

type ShotVariant =
  | "positional_center"
  | "wing_cross_header"
  | "counter_direct"
  | "through_ball_1v1"
  | "long_shot_curler"
  | "wing_cutback";

type PlannedShot = {
  event: SimMatchEvent;
  index: number;
  side: "home" | "away";
  variant: ShotVariant;
  scenario: ReplayScenarioType;
  actor: ReplayAgent;
  assister: ReplayAgent;
  builder: ReplayAgent;
  buildX: number;
  buildY: number;
  assistX: number;
  assistY: number;
  shootX: number;
  shootY: number;
  targetX: number;
  targetY: number;
  isAerial: boolean;
};

type PlannedStoppage = {
  event: SimMatchEvent;
  index: number;
  side: "home" | "away";
  actor: ReplayAgent;
};

type ScheduledStep =
  | { kind: "build1"; plan: PlannedShot }
  | { kind: "build2"; plan: PlannedShot }
  | { kind: "assist"; plan: PlannedShot }
  | { kind: "shot"; plan: PlannedShot }
  | { kind: "aftermath"; plan: PlannedShot; holdIdx: number }
  | { kind: "kickoff"; side: "home" | "away" }
  | { kind: "stoppage"; plan: PlannedStoppage; hold: boolean };

type OpenScenario =
  | "positional_build"
  | "wing_overlap"
  | "counter_attack"
  | "high_press"
  | "long_switch"
  | "clearance";

/**
 * Deterministic Replay Generator (Layer 2).
 * Converts saved authoritative match events into 361 fluid frames (0'–90', 4 ticks/min)
 * with multi-variant attacking/defensive scenarios, smooth velocity/acceleration physics,
 * player separation, and a pre-indexed Highlights clip list.
 *
 * Never recalculates or alters the authoritative match score or chronicle events.
 */
export function generateMatchReplay(params: {
  matchId: string;
  homeLineup: SimPlayerInput[];
  awayLineup: SimPlayerInput[];
  events: SimMatchEvent[];
  homeMentality?: Mentality;
  awayMentality?: Mentality;
}): MatchReplayData {
  const random = makeSeededRandom(`replay-v2:${params.matchId}`);
  const home = buildReplayAgents("home", params.homeLineup, params.homeMentality ?? "balanced");
  const away = buildReplayAgents("away", params.awayLineup, params.awayMentality ?? "balanced");
  const allAgents = [...home, ...away];

  const homeById = new Map(home.map((p) => [p.id, p]));
  const awayById = new Map(away.map((p) => [p.id, p]));
  const homeBySurname = new Map(home.map((p) => [p.surname, p]));
  const awayBySurname = new Map(away.map((p) => [p.surname, p]));

  function findAgent(
    side: "home" | "away" | undefined,
    pid?: string,
    surname?: string,
  ): ReplayAgent {
    const team = side === "away" ? away : home;
    if (pid) {
      const f = (side === "away" ? awayById : homeById).get(pid);
      if (f) return f;
    }
    if (surname) {
      const f = (side === "away" ? awayBySurname : homeBySurname).get(surname);
      if (f) return f;
    }
    return team.find((p) => p.position === "FWD") ?? team[team.length - 1]!;
  }

  function pickHelper(team: ReplayAgent[], exclude: Set<ReplayAgent>, pref: Position): ReplayAgent {
    const prefMatch = team.find((p) => !exclude.has(p) && p.position === pref);
    if (prefMatch) return prefMatch;
    return team.find((p) => !exclude.has(p) && p.position !== "GK") ?? team[1] ?? team[0]!;
  }

  const schedule = new Map<number, ScheduledStep>();
  const upcomingAttack = new Map<number, "home" | "away">();
  const highlights: ReplayHighlight[] = [];

  // Plan multi-step choreographed windows for every authoritative chronicle event
  let lastBusyTick = 2;
  params.events.forEach((event, index) => {
    if (event.t === "kickoff" || event.t === "half_time" || event.t === "full_time") return;
    const side = event.s ?? "home";
    const right = side === "home";
    const dir = right ? 1 : -1;
    const team = right ? home : away;
    const actor = findAgent(side, event.pid, event.p);

    const desired = clamp(event.m * TICKS_PER_MINUTE, 6, REPLAY_TICKS - 5);
    let evTick = Math.max(desired, lastBusyTick + 4);
    // Keep clear of half-time reset (tick 180)
    if (evTick >= 175 && evTick <= 185) evTick = event.m <= 45 ? 174 : 187;
    evTick = clamp(evTick, 6, REPLAY_TICKS - 4);

    if (event.t === "goal" || event.t === "save" || event.t === "miss") {
      const assister =
        event.a || event.aid
          ? findAgent(side, event.aid, event.a)
          : pickHelper(team, new Set([actor]), "MID");
      const builder = pickHelper(team, new Set([actor, assister]), "DEF");

      // Choose rich visual scenario variant matching event detail + deterministic variety
      let variant: ShotVariant;
      let scenario: ReplayScenarioType;
      const roll = random();
      if (event.d === "header") {
        variant = "wing_cross_header";
        scenario = "wing_cross";
      } else if (event.d === "long") {
        variant = "long_shot_curler";
        scenario = "long_shot";
      } else if (event.d === "one_on_one") {
        variant = "through_ball_1v1";
        scenario = "through_ball";
      } else if (roll < 0.28) {
        variant = "counter_direct";
        scenario = "counter_attack";
      } else if (roll < 0.56) {
        variant = "wing_cutback";
        scenario = "wing_attack";
      } else if (roll < 0.8) {
        variant = "positional_center";
        scenario = "positional_attack";
      } else {
        variant = "through_ball_1v1";
        scenario = "through_ball";
      }

      const flankTop = random() < 0.5;
      let buildX: number;
      let buildY: number;
      let assistX: number;
      let assistY: number;
      let shootX: number;
      let shootY: number;
      let isAerial = false;

      if (variant === "wing_cross_header") {
        const wingY = flankTop ? 10 + random() * 6 : PITCH_H - 10 - random() * 6;
        buildX = right ? 72 + random() * 8 : 48 - random() * 8;
        buildY = clamp(wingY + (flankTop ? 12 : -12), 14, PITCH_H - 14);
        assistX = right ? 102 + random() * 8 : 18 - random() * 8;
        assistY = wingY;
        shootX = right ? 108 + random() * 5 : 12 - random() * 5;
        shootY = 37 + random() * 16;
        isAerial = true;
      } else if (variant === "wing_cutback") {
        const wingY = flankTop ? 12 + random() * 8 : PITCH_H - 12 - random() * 8;
        buildX = right ? 68 + random() * 10 : 52 - random() * 10;
        buildY = wingY;
        assistX = right ? 106 + random() * 7 : 14 - random() * 7;
        assistY = clamp(wingY + (flankTop ? 6 : -6), 12, PITCH_H - 12);
        shootX = right ? 101 + random() * 7 : 19 - random() * 7;
        shootY = 34 + random() * 22;
      } else if (variant === "long_shot_curler") {
        buildX = right ? 64 + random() * 10 : 56 - random() * 10;
        buildY = 26 + random() * 38;
        assistX = right ? 82 + random() * 8 : 38 - random() * 8;
        assistY = 28 + random() * 34;
        shootX = right ? 91 + random() * 7 : 29 - random() * 7;
        shootY = 30 + random() * 30;
        isAerial = true;
      } else if (variant === "counter_direct") {
        buildX = right ? 44 + random() * 10 : 76 - random() * 10;
        buildY = 25 + random() * 40;
        assistX = right ? 74 + random() * 10 : 46 - random() * 10;
        assistY = 26 + random() * 38;
        shootX = right ? 103 + random() * 8 : 17 - random() * 8;
        shootY = 33 + random() * 24;
      } else if (variant === "through_ball_1v1") {
        buildX = right ? 62 + random() * 8 : 58 - random() * 8;
        buildY = 30 + random() * 30;
        assistX = right ? 84 + random() * 7 : 36 - random() * 7;
        assistY = 30 + random() * 30;
        shootX = right ? 106 + random() * 6 : 14 - random() * 6;
        shootY = 36 + random() * 18;
      } else {
        // positional_center
        buildX = right ? 66 + random() * 8 : 54 - random() * 8;
        buildY = 28 + random() * 34;
        assistX = right ? 90 + random() * 7 : 30 - random() * 7;
        assistY = 26 + random() * 38;
        shootX = right ? 104 + random() * 7 : 16 - random() * 7;
        shootY = 32 + random() * 26;
      }

      let targetX: number;
      let targetY: number;
      if (event.t === "goal") {
        targetX = right ? PITCH_W + 1.3 : -1.3;
        targetY = 41.8 + random() * 6.4;
      } else if (event.t === "save") {
        targetX = right ? PITCH_W - 3.2 : 3.2;
        targetY = 40.8 + random() * 8.4;
      } else {
        targetX = right ? PITCH_W + 0.8 : -0.8;
        targetY = random() < 0.5 ? 34.0 : 56.0;
      }

      const plan: PlannedShot = {
        event,
        index,
        side,
        variant,
        scenario,
        actor,
        assister,
        builder,
        buildX: clamp(buildX, 12, PITCH_W - 12),
        buildY: clamp(buildY, 8, PITCH_H - 8),
        assistX: clamp(assistX, 12, PITCH_W - 12),
        assistY: clamp(assistY, 8, PITCH_H - 8),
        shootX: clamp(shootX, 8, PITCH_W - 8),
        shootY: clamp(shootY, 10, PITCH_H - 10),
        targetX,
        targetY,
        isAerial,
      };

      // Reserve smooth build-up lead-in so there are no abrupt teleports
      for (let lead = 5; lead >= 4; lead -= 1) {
        if (evTick - lead >= 1) upcomingAttack.set(evTick - lead, side);
      }
      if (!schedule.has(evTick - 3)) schedule.set(evTick - 3, { kind: "build1", plan });
      if (!schedule.has(evTick - 2)) schedule.set(evTick - 2, { kind: "build2", plan });
      if (!schedule.has(evTick - 1)) schedule.set(evTick - 1, { kind: "assist", plan });
      schedule.set(evTick, { kind: "shot", plan });
      if (evTick + 1 < REPLAY_TICKS) {
        schedule.set(evTick + 1, { kind: "aftermath", plan, holdIdx: 0 });
      }
      if (event.t === "goal") {
        if (evTick + 2 < REPLAY_TICKS) {
          schedule.set(evTick + 2, { kind: "aftermath", plan, holdIdx: 1 });
        }
        if (evTick + 3 < REPLAY_TICKS) {
          schedule.set(evTick + 3, { kind: "kickoff", side: right ? "away" : "home" });
        }
        lastBusyTick = evTick + 3;
      } else {
        lastBusyTick = evTick + 1;
      }

      highlights.push({
        eventIndex: index,
        minute: event.m,
        type: event.t,
        scenario,
        startTick: Math.max(0, evTick - 4),
        eventTick: evTick,
        endTick: Math.min(REPLAY_TICKS, evTick + (event.t === "goal" ? 2 : 1)),
      });
    } else {
      const plan: PlannedStoppage = { event, index, side, actor };
      schedule.set(evTick, { kind: "stoppage", plan, hold: false });
      if (evTick + 1 < REPLAY_TICKS) {
        schedule.set(evTick + 1, { kind: "stoppage", plan, hold: true });
      }
      lastBusyTick = evTick + 1;
      if (event.t === "red_card" || event.t === "yellow_card") {
        highlights.push({
          eventIndex: index,
          minute: event.m,
          type: event.t,
          scenario: "stoppage",
          startTick: Math.max(0, evTick - 2),
          eventTick: evTick,
          endTick: Math.min(REPLAY_TICKS, evTick + 1),
        });
      }
    }
    void dir;
  });

  const frames: ReplayFrame[] = [];
  let hg = 0;
  let ag = 0;
  let poss: "home" | "away" = "home";
  let bx = PITCH_W / 2;
  let by = PITCH_H / 2;

  // Open-play scenario state machine for varied, lively football between key events
  let openScenario: OpenScenario = "positional_build";
  let openTicksLeft = 0;
  let openFlankDir = 1;
  let activeHolder: ReplayAgent | null = null;

  function placeKickoff(kickingSide: "home" | "away") {
    bx = PITCH_W / 2;
    by = PITCH_H / 2;
    poss = kickingSide;
    for (const a of home) {
      a.x = Math.min(a.ax, PITCH_W / 2 - 2.5);
      a.y = a.ay;
      a.vx = 0;
      a.vy = 0;
    }
    for (const a of away) {
      a.x = Math.max(a.ax, PITCH_W / 2 + 2.5);
      a.y = a.ay;
      a.vx = 0;
      a.vy = 0;
    }
    const kickerTeam = kickingSide === "home" ? home : away;
    activeHolder =
      kickerTeam.find((p) => !p.red && p.position === "FWD") ??
      kickerTeam.find((p) => !p.red && p.position === "MID") ??
      kickerTeam[0]!;
    activeHolder.x = PITCH_W / 2;
    activeHolder.y = PITCH_H / 2;
  }

  /**
   * Smooth acceleration/deceleration + teammate separation physics so players glide
   * naturally into space, track back on turnovers, and never clump or teleport.
   */
  function steerAgent(
    a: ReplayAgent,
    tx: number,
    ty: number,
    maxSpeed: number,
    responsiveness: number,
  ) {
    const dx = tx - a.x;
    const dy = ty - a.y;
    const d = Math.hypot(dx, dy);
    let desiredVx = 0;
    let desiredVy = 0;
    if (d > 0.35) {
      // Ease-out deceleration within 5m of target
      const speed = d < 5 ? maxSpeed * (d / 5) : maxSpeed;
      desiredVx = (dx / d) * speed;
      desiredVy = (dy / d) * speed;
    }
    a.vx = a.vx + (desiredVx - a.vx) * responsiveness;
    a.vy = a.vy + (desiredVy - a.vy) * responsiveness;
    a.x = clamp(a.x + a.vx, 3.5, PITCH_W - 3.5);
    a.y = clamp(a.y + a.vy, 4.5, PITCH_H - 4.5);
  }

  function moveOffBall(pinned: Set<ReplayAgent>, intensity = 1.0) {
    const cBx = clamp(bx, 3, PITCH_W - 3);
    const cBy = clamp(by, 5, PITCH_H - 5);
    const biasX = (cBx - PITCH_W / 2) * 0.44;
    const biasY = (cBy - PITCH_H / 2) * 0.28;

    // Identify nearest defender to press the ball carrier naturally
    const defTeam = poss === "home" ? away : home;
    let presser: ReplayAgent | null = null;
    let bestPressDist = Infinity;
    for (const d of defTeam) {
      if (d.red || d.position === "GK" || pinned.has(d)) continue;
      const dd = dist(d.x, d.y, cBx, cBy);
      if (dd < bestPressDist) {
        bestPressDist = dd;
        presser = d;
      }
    }

    for (const a of allAgents) {
      if (a.red || pinned.has(a)) continue;
      if (a.position === "GK") {
        const goalX = a.side === "home" ? 4.2 : PITCH_W - 4.2;
        const stepOut = (a.side === "home" ? cBx < 32 : cBx > PITCH_W - 32)
          ? a.side === "home"
            ? 3.5
            : -3.5
          : 0;
        const gkY = clamp(PITCH_H / 2 + (cBy - PITCH_H / 2) * 0.28, 36, 54);
        steerAgent(a, goalX + stepOut, gkY, 4.5 * intensity, 0.5);
        continue;
      }

      const attacking = a.side === poss;
      const dir = a.side === "home" ? 1 : -1;
      let tx = a.ax + biasX + (attacking ? dir * 7.5 : -dir * 5.0);
      let ty = a.ay + biasY;

      // Off-ball movement intelligence: attackers stretch channels, presser closes down ball
      if (attacking) {
        if (a.position === "FWD") {
          tx += dir * (openScenario === "counter_attack" ? 11 : 5);
          ty += (a.num % 2 === 0 ? 1 : -1) * 3.5;
        } else if (a.position === "MID" && openScenario === "wing_overlap") {
          ty += openFlankDir * 6;
        }
      } else if (a === presser && bestPressDist < 22) {
        tx = cBx - dir * 3.2;
        ty = cBy;
      } else if (openScenario === "high_press" && a.position !== "DEF") {
        tx += dir * 6;
      }

      // Soft separation repulsion so players never overlap identically
      for (const other of allAgents) {
        if (other === a || other.red) continue;
        const sdx = a.x - other.x;
        const sdy = a.y - other.y;
        const sd = Math.hypot(sdx, sdy);
        if (sd > 0.01 && sd < 4.8) {
          const push = (4.8 - sd) * 0.45;
          tx += (sdx / sd) * push;
          ty += (sdy / sd) * push;
        }
      }

      const maxSpd = (a.position === "FWD" ? 6.2 : a.position === "MID" ? 5.6 : 5.0) * intensity;
      steerAgent(a, clamp(tx, 6, PITCH_W - 6), clamp(ty, 5.5, PITCH_H - 5.5), maxSpd, 0.44);
    }
  }

  function snapshot(
    minute: number,
    opts?: {
      fx?: number;
      fy?: number;
      eventIndex?: number;
      reset?: boolean;
      aerial?: boolean;
      scenario?: ReplayScenarioType;
    },
  ): ReplayFrame {
    return {
      minute,
      bx: Math.round(bx * 10) / 10,
      by: Math.round(by * 10) / 10,
      ...(opts?.fx !== undefined && opts?.fy !== undefined
        ? { fx: Math.round(opts.fx * 10) / 10, fy: Math.round(opts.fy * 10) / 10 }
        : {}),
      hg,
      ag,
      poss,
      ...(opts?.eventIndex !== undefined ? { eventIndex: opts.eventIndex } : {}),
      ...(opts?.reset ? { reset: true } : {}),
      ...(opts?.aerial ? { aerial: true } : {}),
      ...(opts?.scenario ? { scenario: opts.scenario } : {}),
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

  // Frame 0: Kickoff
  placeKickoff("home");
  frames.push(snapshot(0, { reset: true, scenario: "kickoff" }));

  for (let tick = 1; tick <= REPLAY_TICKS; tick += 1) {
    const minute = Math.min(90, Math.ceil(tick / TICKS_PER_MINUTE));

    if (tick === REPLAY_TICKS / 2) {
      placeKickoff("away");
      frames.push(snapshot(45, { reset: true, scenario: "kickoff" }));
      continue;
    }

    const step = schedule.get(tick);
    const pinned = new Set<ReplayAgent>();

    if (step) {
      if (step.kind === "kickoff") {
        placeKickoff(step.side);
        frames.push(snapshot(minute, { reset: true, scenario: "kickoff" }));
        continue;
      }

      if (step.kind === "build1") {
        const p = step.plan;
        const dir = p.side === "home" ? 1 : -1;
        poss = p.side;
        steerAgent(p.builder, p.buildX, p.buildY, 14, 0.72);
        steerAgent(p.assister, p.assistX - dir * 8, p.assistY, 11, 0.6);
        steerAgent(p.actor, p.shootX - dir * 10, p.shootY, 11, 0.58);
        pinned.add(p.builder);
        pinned.add(p.assister);
        pinned.add(p.actor);
        const prevBx = bx;
        const prevBy = by;
        bx = p.builder.x;
        by = p.builder.y;
        moveOffBall(pinned, 1.05);
        frames.push(
          snapshot(minute, {
            ...(dist(prevBx, prevBy, bx, by) > 6 ? { fx: prevBx, fy: prevBy } : {}),
            scenario: p.scenario,
          }),
        );
        continue;
      }

      if (step.kind === "build2") {
        const p = step.plan;
        const dir = p.side === "home" ? 1 : -1;
        poss = p.side;
        steerAgent(p.assister, p.assistX, p.assistY, 15, 0.85);
        steerAgent(p.actor, p.shootX - dir * 4, p.shootY, 13, 0.75);
        pinned.add(p.assister);
        pinned.add(p.actor);
        const prevBx = bx;
        const prevBy = by;
        bx = p.assister.x;
        by = p.assister.y;
        moveOffBall(pinned, 1.15);
        frames.push(
          snapshot(minute, {
            fx: prevBx,
            fy: prevBy,
            aerial: p.variant === "counter_direct" && dist(prevBx, prevBy, bx, by) > 22,
            scenario: p.scenario,
          }),
        );
        continue;
      }

      if (step.kind === "assist") {
        const p = step.plan;
        poss = p.side;
        p.assister.x = p.assistX;
        p.assister.y = p.assistY;
        steerAgent(p.actor, p.shootX, p.shootY, 16, 0.92);
        pinned.add(p.assister);
        pinned.add(p.actor);
        const oppGk = p.side === "home" ? away[0]! : home[0]!;
        const gkX = p.side === "home" ? PITCH_W - 4.2 : 4.2;
        const gkY = clamp(PITCH_H / 2 + (p.shootY - PITCH_H / 2) * 0.25, 38, 52);
        steerAgent(oppGk, gkX, gkY, 8, 0.8);
        pinned.add(oppGk);
        bx = p.actor.x;
        by = p.actor.y;
        moveOffBall(pinned, 1.15);
        frames.push(
          snapshot(minute, {
            ...(p.assister !== p.actor ? { fx: p.assistX, fy: p.assistY } : {}),
            aerial: p.variant === "wing_cross_header",
            scenario: p.scenario,
          }),
        );
        continue;
      }

      if (step.kind === "shot") {
        const p = step.plan;
        poss = p.side;
        p.actor.x = p.shootX;
        p.actor.y = p.shootY;
        p.actor.vx = 0;
        p.actor.vy = 0;
        pinned.add(p.actor);
        const oppGk = p.side === "home" ? away[0]! : home[0]!;
        if (p.event.t === "save") {
          oppGk.x = p.targetX;
          oppGk.y = p.targetY;
        } else {
          oppGk.x = p.side === "home" ? PITCH_W - 3.6 : 3.6;
          oppGk.y = clamp(p.targetY + (p.targetY > 45 ? -4.5 : 4.5), 37.5, 52.5);
        }
        pinned.add(oppGk);
        bx = p.targetX;
        by = p.targetY;
        if (p.event.t === "goal") {
          if (p.side === "home") hg += 1;
          else ag += 1;
        }
        moveOffBall(pinned, 0.7);
        frames.push(
          snapshot(minute, {
            fx: p.shootX,
            fy: p.shootY,
            eventIndex: p.index,
            aerial: p.isAerial || p.event.t === "goal",
            scenario: p.scenario,
          }),
        );
        continue;
      }

      if (step.kind === "aftermath") {
        const p = step.plan;
        const oppGk = p.side === "home" ? away[0]! : home[0]!;
        if (p.event.t === "goal") {
          bx = p.targetX;
          by = p.targetY;
          moveOffBall(pinned, 0.25);
          frames.push(snapshot(minute, { eventIndex: p.index, scenario: p.scenario }));
          continue;
        }
        if (p.event.t === "save" && p.event.d === "corner") {
          poss = p.side;
          bx = p.side === "home" ? PITCH_W - 1.2 : 1.2;
          by = p.targetY < 45 ? 2.5 : PITCH_H - 2.5;
          moveOffBall(pinned, 0.8);
          frames.push(snapshot(minute, { scenario: "save_corner" }));
          continue;
        }
        if (p.event.t === "save" && p.event.d === "rebound") {
          const dir = p.side === "home" ? 1 : -1;
          poss = p.side === "home" ? "away" : "home";
          bx = clamp(p.targetX - dir * 10, 12, PITCH_W - 12);
          by = clamp(p.targetY + (random() < 0.5 ? -8 : 8), 16, PITCH_H - 16);
          moveOffBall(pinned, 0.95);
          frames.push(snapshot(minute, { fx: p.targetX, fy: p.targetY, scenario: "save_rebound" }));
          continue;
        }
        poss = p.side === "home" ? "away" : "home";
        steerAgent(oppGk, p.side === "home" ? PITCH_W - 5 : 5, PITCH_H / 2, 6, 0.8);
        pinned.add(oppGk);
        bx = oppGk.x;
        by = oppGk.y;
        moveOffBall(pinned, 0.8);
        frames.push(snapshot(minute, { scenario: "clearance" }));
        continue;
      }

      if (step.kind === "stoppage") {
        const p = step.plan;
        if (p.event.t === "red_card" && !step.hold) p.actor.red = true;
        bx = clamp(p.actor.x, 8, PITCH_W - 8);
        by = clamp(p.actor.y, 8, PITCH_H - 8);
        pinned.add(p.actor);
        moveOffBall(pinned, 0.25);
        frames.push(snapshot(minute, { eventIndex: p.index, scenario: "stoppage" }));
        continue;
      }
    }

    // Open-play multi-variant tactical scenarios between key events
    const nextSide = upcomingAttack.get(tick);
    if (nextSide) {
      poss = nextSide;
      openScenario = "positional_build";
      openTicksLeft = 2;
    } else if (openTicksLeft <= 0) {
      const r = random();
      if (r < 0.28) {
        openScenario = "positional_build";
        openTicksLeft = 4 + Math.floor(random() * 4);
      } else if (r < 0.48) {
        openScenario = "wing_overlap";
        openFlankDir = random() < 0.5 ? -1 : 1;
        openTicksLeft = 4 + Math.floor(random() * 3);
      } else if (r < 0.66) {
        openScenario = "counter_attack";
        poss = poss === "home" ? "away" : "home";
        openTicksLeft = 3 + Math.floor(random() * 3);
      } else if (r < 0.82) {
        openScenario = "high_press";
        poss = poss === "home" ? "away" : "home";
        openTicksLeft = 3 + Math.floor(random() * 3);
      } else if (r < 0.92) {
        openScenario = "long_switch";
        openFlankDir = by < PITCH_H / 2 ? 1 : -1;
        openTicksLeft = 2;
      } else {
        openScenario = "clearance";
        poss = poss === "home" ? "away" : "home";
        openTicksLeft = 2;
      }
    }
    openTicksLeft -= 1;

    const prevBx = bx;
    const prevBy = by;
    const dir = poss === "home" ? 1 : -1;
    let targetBx = bx;
    let targetBy = by;
    let aerialPass = false;

    if (openScenario === "positional_build") {
      targetBx = clamp(bx + dir * (4 + random() * 6), 24, PITCH_W - 24);
      targetBy = clamp(by + (random() * 18 - 9), 12, PITCH_H - 12);
    } else if (openScenario === "wing_overlap") {
      targetBx = clamp(bx + dir * (6 + random() * 8), 22, PITCH_W - 20);
      targetBy = clamp(
        openFlankDir < 0 ? 12 + random() * 12 : PITCH_H - 12 - random() * 12,
        8,
        PITCH_H - 8,
      );
    } else if (openScenario === "counter_attack") {
      targetBx = clamp(bx + dir * (10 + random() * 9), 20, PITCH_W - 20);
      targetBy = clamp(PITCH_H / 2 + (random() * 32 - 16), 14, PITCH_H - 14);
    } else if (openScenario === "high_press") {
      targetBx = clamp(bx + dir * (3 + random() * 5), 22, PITCH_W - 22);
      targetBy = clamp(by + (random() * 14 - 7), 12, PITCH_H - 12);
    } else if (openScenario === "long_switch") {
      targetBx = clamp(bx + dir * (6 + random() * 8), 24, PITCH_W - 24);
      targetBy = clamp(openFlankDir > 0 ? PITCH_H - 14 : 14, 10, PITCH_H - 10);
      aerialPass = true;
    } else {
      targetBx = clamp(PITCH_W / 2 + dir * (8 + random() * 10), 26, PITCH_W - 26);
      targetBy = clamp(24 + random() * 42, 12, PITCH_H - 12);
      aerialPass = true;
    }

    const team = poss === "home" ? home : away;
    // Choose a distinct receiver so passes visibly connect player-to-player
    const candidates = team.filter((p) => !p.red && p.position !== "GK" && p !== activeHolder);
    const receiver =
      candidates.sort(
        (a, b) => dist(a.x, a.y, targetBx, targetBy) - dist(b.x, b.y, targetBx, targetBy),
      )[0] ?? team[1]!;

    steerAgent(receiver, targetBx, targetBy, 8.5, 0.62);
    pinned.add(receiver);
    activeHolder = receiver;
    bx = receiver.x;
    by = receiver.y;

    moveOffBall(pinned, openScenario === "counter_attack" ? 1.15 : 0.95);
    const passDist = dist(prevBx, prevBy, bx, by);
    frames.push(
      snapshot(minute, {
        ...(passDist > 6 ? { fx: prevBx, fy: prevBy } : {}),
        aerial: aerialPass && passDist > 18,
        scenario: openScenario,
      }),
    );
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
    highlights,
  };
}
