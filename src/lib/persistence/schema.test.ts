import { describe, expect, it } from "vitest";
import { EMPTY_LOCAL_STATE, parseLocalState } from "./schema";

const studioId = "9c773eef-4ee0-4787-bec3-0af98bbc6f2d";
const seasonId = "c494c1f0-095b-4d5c-9063-6561582b0b80";
const routineId = "733b3a30-7618-4078-bb8a-74e412ca59dd";

const linkedState = {
  ...EMPTY_LOCAL_STATE,
  studio: { id: studioId, name: "Northstar Dance", shortCode: "NSD", timezone: "America/Los_Angeles" },
  seasons: [{ id: seasonId, studioId, name: "2027 season", startDate: "2026-09-01", endDate: "2027-05-31" }],
  routines: [{
    id: routineId,
    seasonId,
    title: "Finale",
    division: "Senior",
    style: "Contemporary",
    teacher: "Alex",
    status: "ready" as const,
    updatedAt: "2026-11-29T20:00:00.000Z",
  }],
  activeSeasonId: seasonId,
};

describe("local persistence schema", () => {
  it("accepts empty and referentially linked versioned states", () => {
    expect(parseLocalState(EMPTY_LOCAL_STATE)).toEqual(EMPTY_LOCAL_STATE);
    expect(parseLocalState(linkedState)).toEqual(linkedState);
  });

  it("rejects unknown schema versions and invalid ISO dates", () => {
    expect(() => parseLocalState({ ...EMPTY_LOCAL_STATE, schemaVersion: 2 })).toThrow();
    expect(() => parseLocalState({ ...linkedState, seasons: [{ ...linkedState.seasons[0], startDate: "09/01/2026" }] })).toThrow();
  });

  it("rejects a season whose end precedes its start", () => {
    expect(() => parseLocalState({
      ...linkedState,
      seasons: [{ ...linkedState.seasons[0], startDate: "2027-09-01", endDate: "2027-05-31" }],
    })).toThrow(/end date/u);
  });

  it("rejects orphaned seasons, routines, and active season references", () => {
    expect(() => parseLocalState({ ...linkedState, studio: null })).toThrow(/persisted studio/u);
    expect(() => parseLocalState({
      ...linkedState,
      routines: [{ ...linkedState.routines[0], seasonId: "4d76424e-95b0-43a5-a19e-1f1a6ffb09bb" }],
    })).toThrow(/persisted season/u);
    expect(() => parseLocalState({
      ...linkedState,
      activeSeasonId: "4d76424e-95b0-43a5-a19e-1f1a6ffb09bb",
    })).toThrow(/Active season/u);
  });

  it("rejects duplicate IDs", () => {
    expect(() => parseLocalState({
      ...linkedState,
      seasons: [linkedState.seasons[0], { ...linkedState.seasons[0], name: "Duplicate" }],
    })).toThrow(/unique/u);
  });
});
