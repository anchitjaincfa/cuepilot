import { z } from "zod";

const IdSchema = z.uuid();
const LocalDateSchema = z.iso.date();
const TimestampSchema = z.iso.datetime({ offset: true });

export const StudioSchema = z.object({
  id: IdSchema,
  name: z.string().trim().min(1).max(120),
  shortCode: z.string().trim().min(2).max(12).regex(/^[A-Z0-9-]+$/),
  timezone: z.string().trim().min(1).max(80),
}).strict();

export const SeasonSchema = z.object({
  id: IdSchema,
  studioId: IdSchema,
  name: z.string().trim().min(1).max(120),
  startDate: LocalDateSchema,
  endDate: LocalDateSchema,
}).strict().refine((season) => season.endDate >= season.startDate, {
  message: "Season end date must not be before its start date.",
  path: ["endDate"],
});

export const RoutineSchema = z.object({
  id: IdSchema,
  seasonId: IdSchema,
  title: z.string().trim().min(1).max(160),
  division: z.string().trim().min(1).max(80),
  style: z.string().trim().min(1).max(80),
  teacher: z.string().trim().max(120).default(""),
  status: z.enum(["not-started", "needs-review", "ready"]),
  updatedAt: TimestampSchema,
}).strict();

export const LocalStateSchema = z.object({
  schemaVersion: z.literal(1),
  studio: StudioSchema.nullable(),
  seasons: z.array(SeasonSchema).max(50),
  routines: z.array(RoutineSchema).max(2000),
  activeSeasonId: IdSchema.nullable(),
  savedAt: TimestampSchema,
}).strict().superRefine((state, context) => {
  const seasonIds = new Set<string>();

  for (const [index, season] of state.seasons.entries()) {
    if (seasonIds.has(season.id)) {
      context.addIssue({
        code: "custom",
        message: "Season IDs must be unique.",
        path: ["seasons", index, "id"],
      });
    }
    seasonIds.add(season.id);

    if (!state.studio || season.studioId !== state.studio.id) {
      context.addIssue({
        code: "custom",
        message: "Season must reference the persisted studio.",
        path: ["seasons", index, "studioId"],
      });
    }
  }

  const routineIds = new Set<string>();
  for (const [index, routine] of state.routines.entries()) {
    if (routineIds.has(routine.id)) {
      context.addIssue({
        code: "custom",
        message: "Routine IDs must be unique.",
        path: ["routines", index, "id"],
      });
    }
    routineIds.add(routine.id);

    if (!seasonIds.has(routine.seasonId)) {
      context.addIssue({
        code: "custom",
        message: "Routine must reference a persisted season.",
        path: ["routines", index, "seasonId"],
      });
    }
  }

  if (state.activeSeasonId && !seasonIds.has(state.activeSeasonId)) {
    context.addIssue({
      code: "custom",
      message: "Active season must reference a persisted season.",
      path: ["activeSeasonId"],
    });
  }
});

export type LocalState = z.infer<typeof LocalStateSchema>;

export const EMPTY_LOCAL_STATE: LocalState = {
  schemaVersion: 1,
  studio: null,
  seasons: [],
  routines: [],
  activeSeasonId: null,
  savedAt: new Date(0).toISOString(),
};

export function parseLocalState(value: unknown): LocalState {
  return LocalStateSchema.parse(value);
}
