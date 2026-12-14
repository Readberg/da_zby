import { describe, expect, it } from "vitest";
import { AD_BOARD_SLOTS, resolveStadiumBoards } from "./ad-boards";
import type { Position } from "./attributes";
import { simulateSpatialMatch } from "./match-sim";
import { generateMatchReplay, REPLAY_TICKS } from "./replay-generator";

const SHAPE_442: Position[] = [
  "GK",
  "DEF",
  "DEF",
  "DEF",
  "DEF",
  "MID",
  "MID",
  "MID",
  "MID",
  "FWD",
  "FWD",
];

function makeTeam(prefix: string, rating: number) {
  return SHAPE_442.map((position, i) => ({
    id: `${prefix}-${i}`,
    name: `И. Игрок${i + 1}`,
    position,
    real: rating,
  }));
}

describe("generateMatchReplay", () => {
  const home = makeTeam("h", 64);
  const away = makeTeam("a", 60);
  const sim = simulateSpatialMatch(
    "replay-unit-seed-01",
    { players: home, mentality: "attacking" },
    { players: away, mentality: "balanced" },
  );

  it("is 100% deterministic for the same matchId and saved events", () => {
    const a = generateMatchReplay({
      matchId: "match-det-1",
      homeLineup: home,
      awayLineup: away,
      events: sim.events,
    });
    const b = generateMatchReplay({
      matchId: "match-det-1",
      homeLineup: home,
      awayLineup: away,
      events: sim.events,
    });
    expect(a.frames.length).toBe(REPLAY_TICKS + 1);
    expect(a.frames).toEqual(b.frames);
    expect(a.highlights).toEqual(b.highlights);
  });

  it("preserves authoritative final score and places every goal inside the net before clean kickoff reset", () => {
    const rep = generateMatchReplay({
      matchId: "match-score-1",
      homeLineup: home,
      awayLineup: away,
      events: sim.events,
    });
    const last = rep.frames[rep.frames.length - 1]!;
    expect(last.hg).toBe(sim.homeGoals);
    expect(last.ag).toBe(sim.awayGoals);

    sim.events.forEach((ev, idx) => {
      if (ev.t !== "goal") return;
      const fIdx = rep.frames.findIndex((f) => f.eventIndex === idx);
      expect(fIdx).toBeGreaterThan(2);
      const goalFrame = rep.frames[fIdx]!;
      if (ev.s === "home") expect(goalFrame.bx).toBeGreaterThanOrEqual(120);
      else expect(goalFrame.bx).toBeLessThanOrEqual(0);
      const resetFrame = rep.frames[fIdx + 3];
      if (resetFrame) {
        expect(resetFrame.reset).toBe(true);
        expect(resetFrame.eventIndex).toBeUndefined();
      }
    });
  });

  it("indexes choreographed highlight clips with build-up lead-in", () => {
    const rep = generateMatchReplay({
      matchId: "match-hl-1",
      homeLineup: home,
      awayLineup: away,
      events: sim.events,
    });
    expect(rep.highlights.length).toBeGreaterThan(0);
    for (const h of rep.highlights) {
      expect(h.startTick).toBeLessThan(h.eventTick);
      expect(h.endTick).toBeGreaterThanOrEqual(h.eventTick);
    }
  });
});

describe("resolveStadiumBoards", () => {
  it("always resolves all 6 independent board slots with brand fallback", () => {
    const boards = resolveStadiumBoards("ДА ЗАБЕЙ");
    expect(boards.map((b) => b.slotId)).toEqual([...AD_BOARD_SLOTS]);
    expect(boards.every((b) => b.creative.kind === "brand")).toBe(true);
  });

  it("supports multi-slot campaigns and exclusive full-stadium takeover by priority", () => {
    const boards = resolveStadiumBoards("ДА ЗАБЕЙ", [
      {
        id: "camp-all",
        advertiser: "Sponsor A",
        slots: "all",
        priority: 10,
        active: true,
      },
      {
        id: "camp-top",
        advertiser: "Sponsor B",
        slots: ["top-center", "bottom-center"],
        priority: 20,
        active: true,
      },
    ]);
    expect(boards[1]?.creative.kind === "advertiser" && boards[1].creative.campaignId).toBe(
      "camp-top",
    );
    expect(boards[4]?.creative.kind === "advertiser" && boards[4].creative.campaignId).toBe(
      "camp-top",
    );
    expect(boards[0]?.creative.kind === "advertiser" && boards[0].creative.campaignId).toBe(
      "camp-all",
    );
  });
});
