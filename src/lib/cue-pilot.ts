export type RuleStatus = "pass" | "warn" | "fail" | "unknown" | "not_applicable";
export type AudioFormat = "mp3" | "m4a" | "wav" | "aac" | "other";
export type RoutineCategory = "Contemporary" | "Jazz" | "Lyrical" | "Hip-hop" | "Ballet" | "Tap";

export interface CompetitionRules {
  acceptedFormats: AudioFormat[];
  maxFileSizeMb: number | null;
  maxDurationSeconds: Partial<Record<RoutineCategory, number>>;
  namingPattern: "studio-routine" | "routine-only" | "any";
  cleanLyricsRequired: boolean | null;
  reviewedAt: string;
  sourceLabel: string;
  isSample: boolean;
}

export interface Competition {
  id: string;
  name: string;
  city: string;
  startsOn: string;
  endsOn: string;
  musicDueOn: string;
  rules: CompetitionRules;
}

export interface AudioAsset {
  filename: string;
  format: AudioFormat;
  sizeMb: number;
  durationSeconds: number | null;
  lyricsReviewed: boolean;
  isClean: boolean | null;
}

export interface Routine {
  id: string;
  title: string;
  category: RoutineCategory;
  division: string;
  performers: number;
  competitionIds: string[];
  audio: AudioAsset | null;
  updatedAt: string;
}

export interface Resolution {
  routineId: string;
  competitionId: string;
  rule: "lyrics";
  outcome: "clean" | "explicit";
  resolvedAt: string;
}

export interface Workspace {
  schemaVersion: 2;
  studioName: string;
  season: string;
  competitions: Competition[];
  routines: Routine[];
  resolutions: Resolution[];
}

export interface CheckResult {
  rule: "duration" | "format" | "size" | "filename" | "lyrics";
  label: string;
  status: RuleStatus;
  observed: string;
  expected: string;
  message: string;
}

export interface PreflightReport {
  routineId: string;
  competitionId: string;
  status: RuleStatus;
  checks: CheckResult[];
}

export const STATUS_LABELS: Record<RuleStatus, string> = {
  pass: "Ready",
  warn: "Review",
  fail: "Blocked",
  unknown: "Missing info",
  not_applicable: "Not applicable",
};

export const STATUS_ORDER: RuleStatus[] = ["fail", "unknown", "warn", "pass", "not_applicable"];

const check = (
  rule: CheckResult["rule"],
  label: string,
  status: RuleStatus,
  observed: string,
  expected: string,
  message: string,
): CheckResult => ({ rule, label, status, observed, expected, message });

export function runPreflight(
  routine: Routine,
  competition: Competition,
  resolutions: Resolution[] = [],
  studioName = "",
): PreflightReport {
  const audio = routine.audio;
  const rules = competition.rules;
  const durationLimit = rules.maxDurationSeconds[routine.category];
  const lyricResolution = resolutions.find(
    (item) =>
      item.routineId === routine.id &&
      item.competitionId === competition.id &&
      item.rule === "lyrics",
  );

  const checks: CheckResult[] = [
    !audio
      ? check("duration", "Duration", "unknown", "No track", durationLimit ? formatDuration(durationLimit) : "No limit", "Upload music to check its duration.")
      : durationLimit == null
        ? check("duration", "Duration", "unknown", formatDuration(audio.durationSeconds), "Not supplied", "Verify the category duration in the official rulebook.")
        : audio.durationSeconds == null
          ? check("duration", "Duration", "unknown", "Unreadable", formatDuration(durationLimit), "Enter or detect the track duration.")
          : audio.durationSeconds > durationLimit
            ? check("duration", "Duration", "fail", formatDuration(audio.durationSeconds), formatDuration(durationLimit), `Trim ${formatDuration(audio.durationSeconds - durationLimit)} to meet this limit.`)
            : check("duration", "Duration", "pass", formatDuration(audio.durationSeconds), formatDuration(durationLimit), "The track is within the stated limit."),
    !audio
      ? check("format", "File format", "unknown", "No track", rules.acceptedFormats.join(", ").toUpperCase(), "Upload music to verify its format.")
      : rules.acceptedFormats.includes(audio.format)
        ? check("format", "File format", "pass", audio.format.toUpperCase(), rules.acceptedFormats.join(", ").toUpperCase(), "The file type is accepted.")
        : check("format", "File format", "fail", audio.format.toUpperCase(), rules.acceptedFormats.join(", ").toUpperCase(), "Export the track in an accepted format."),
    !audio
      ? check("size", "File size", "unknown", "No track", rules.maxFileSizeMb ? `≤ ${rules.maxFileSizeMb} MB` : "No limit", "Upload music to verify file size.")
      : rules.maxFileSizeMb == null
        ? check("size", "File size", "unknown", `${audio.sizeMb.toFixed(1)} MB`, "Not supplied", "Verify the file-size limit in the official rulebook.")
        : audio.sizeMb > rules.maxFileSizeMb
          ? check("size", "File size", "fail", `${audio.sizeMb.toFixed(1)} MB`, `≤ ${rules.maxFileSizeMb} MB`, "Compress the audio before submitting.")
          : check("size", "File size", "pass", `${audio.sizeMb.toFixed(1)} MB`, `≤ ${rules.maxFileSizeMb} MB`, "The file is within the stated size limit."),
    !audio
      ? check("filename", "File name", "unknown", "No track", filenameExpectation(rules.namingPattern), "Upload music to check its name.")
      : rules.namingPattern === "any"
        ? check("filename", "File name", "not_applicable", audio.filename, "Any name", "This rule set does not prescribe a file name.")
        : filenameMatches(audio.filename, routine, rules.namingPattern, studioName)
          ? check("filename", "File name", "pass", audio.filename, filenameExpectation(rules.namingPattern), "The file name follows the requested pattern.")
          : check("filename", "File name", "warn", audio.filename, filenameExpectation(rules.namingPattern), "Rename the file before final submission."),
    rules.cleanLyricsRequired == null
      ? check("lyrics", "Lyrics", "unknown", audio?.lyricsReviewed ? "Reviewed" : "Not reviewed", "Not supplied", "Verify the lyric policy in the official rulebook.")
      : rules.cleanLyricsRequired === false
        ? check("lyrics", "Lyrics", "not_applicable", "Not required", "No clean-lyrics rule", "This rule set explicitly does not require a clean-lyrics review.")
        : !audio
          ? check("lyrics", "Lyrics", "unknown", "No track", "Clean lyrics", "Upload music and complete a lyric review.")
          : lyricResolution?.outcome === "explicit" || (audio.lyricsReviewed && audio.isClean === false)
            ? check("lyrics", "Lyrics", "fail", "Explicit content found", "Clean lyrics", "Use a clean edit before submitting.")
            : lyricResolution?.outcome === "clean" || (audio.lyricsReviewed && audio.isClean === true)
              ? check("lyrics", "Lyrics", "pass", "Reviewed clean", "Clean lyrics", "A human clean-lyrics review is recorded.")
              : check("lyrics", "Lyrics", "warn", "Not reviewed", "Clean lyrics", "A studio team member must review the lyrics."),
  ];

  return {
    routineId: routine.id,
    competitionId: competition.id,
    status: aggregateStatus(checks.map((item) => item.status)),
    checks,
  };
}

export function aggregateStatus(statuses: RuleStatus[]): RuleStatus {
  if (statuses.length === 0) return "unknown";
  if (statuses.includes("fail")) return "fail";
  if (statuses.includes("unknown")) return "unknown";
  if (statuses.includes("warn")) return "warn";
  if (statuses.includes("pass")) return "pass";
  return "not_applicable";
}

export function formatDuration(value: number | null | undefined): string {
  if (value == null) return "Unknown";
  return `${Math.floor(value / 60)}:${String(value % 60).padStart(2, "0")}`;
}

function filenameExpectation(pattern: CompetitionRules["namingPattern"]): string {
  if (pattern === "studio-routine") return "Studio-Routine.ext";
  if (pattern === "routine-only") return "Routine.ext";
  return "Any name";
}

function normalized(value: string): string {
  return value.toLowerCase().replace(/\.[^.]+$/, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function filenameMatches(
  filename: string,
  routine: Routine,
  pattern: CompetitionRules["namingPattern"],
  studioName: string,
): boolean {
  const base = normalized(filename);
  const routineName = normalized(routine.title);
  if (pattern === "routine-only") return base === routineName;
  return base === `${normalized(studioName)}-${routineName}`;
}

export const demoWorkspace: Workspace = {
  schemaVersion: 2,
  studioName: "Northstar Dance Collective",
  season: "2026–27",
  competitions: [
    {
      id: "elevate",
      name: "Elevate Regional",
      city: "Sacramento, CA",
      startsOn: "2027-02-12",
      endsOn: "2027-02-14",
      musicDueOn: "2027-01-29",
      rules: {
        acceptedFormats: ["mp3", "m4a"],
        maxFileSizeMb: 10,
        maxDurationSeconds: { Contemporary: 150, Jazz: 150, Lyrical: 150, "Hip-hop": 180, Ballet: 240, Tap: 150 },
        namingPattern: "studio-routine",
        cleanLyricsRequired: true,
        reviewedAt: "2026-11-20",
        sourceLabel: "Demo rulebook v1",
        isSample: true,
      },
    },
    {
      id: "spotlight",
      name: "Spotlight National Tour",
      city: "San Jose, CA",
      startsOn: "2027-03-06",
      endsOn: "2027-03-08",
      musicDueOn: "2027-02-20",
      rules: {
        acceptedFormats: ["mp3"],
        maxFileSizeMb: 12,
        maxDurationSeconds: { Contemporary: 180, Jazz: 165, Lyrical: 180, "Hip-hop": 180, Ballet: 300, Tap: 165 },
        namingPattern: "routine-only",
        cleanLyricsRequired: true,
        reviewedAt: "2026-11-21",
        sourceLabel: "Demo rulebook v1",
        isSample: true,
      },
    },
    {
      id: "motionworks",
      name: "MotionWorks Finals",
      city: "Anaheim, CA",
      startsOn: "2027-06-18",
      endsOn: "2027-06-21",
      musicDueOn: "2027-06-01",
      rules: {
        acceptedFormats: ["mp3", "m4a", "aac"],
        maxFileSizeMb: 15,
        maxDurationSeconds: { Contemporary: 180, Jazz: 180, Lyrical: 180, "Hip-hop": 210, Ballet: 300, Tap: 180 },
        namingPattern: "any",
        cleanLyricsRequired: false,
        reviewedAt: "2026-11-18",
        sourceLabel: "Demo rulebook v1",
        isSample: true,
      },
    },
  ],
  routines: [
    { id: "glass-houses", title: "Glass Houses", category: "Contemporary", division: "Teen group", performers: 12, competitionIds: ["elevate", "spotlight"], audio: { filename: "northstar-dance-collective-glass-houses.mp3", format: "mp3", sizeMb: 6.2, durationSeconds: 146, lyricsReviewed: true, isClean: true }, updatedAt: "2026-11-28" },
    { id: "neon-pulse", title: "Neon Pulse", category: "Jazz", division: "Senior group", performers: 15, competitionIds: ["elevate", "spotlight"], audio: { filename: "northstar-dance-collective-neon-pulse.mp3", format: "mp3", sizeMb: 7.1, durationSeconds: 167, lyricsReviewed: true, isClean: true }, updatedAt: "2026-11-27" },
    { id: "saturn-return", title: "Saturn Return", category: "Lyrical", division: "Teen solo", performers: 1, competitionIds: ["elevate"], audio: { filename: "final_v7.mp3", format: "mp3", sizeMb: 5.4, durationSeconds: 142, lyricsReviewed: true, isClean: true }, updatedAt: "2026-11-26" },
    { id: "wildfire", title: "Wildfire", category: "Hip-hop", division: "Senior group", performers: 10, competitionIds: ["elevate", "motionworks"], audio: { filename: "northstar-dance-collective-wildfire.mp3", format: "mp3", sizeMb: 8.3, durationSeconds: 176, lyricsReviewed: false, isClean: null }, updatedAt: "2026-11-25" },
    { id: "petit-allegro", title: "Petit Allegro", category: "Ballet", division: "Junior ensemble", performers: 8, competitionIds: ["elevate"], audio: null, updatedAt: "2026-11-24" },
    { id: "golden-hour", title: "Golden Hour", category: "Tap", division: "Teen trio", performers: 3, competitionIds: ["elevate", "spotlight"], audio: { filename: "golden-hour.wav", format: "wav", sizeMb: 22.6, durationSeconds: 148, lyricsReviewed: true, isClean: true }, updatedAt: "2026-11-23" },
  ],
  resolutions: [],
};

export const STORAGE_KEY = "cuepilot-demo-v2";

const formats: AudioFormat[] = ["mp3", "m4a", "wav", "aac", "other"];
const categories: RoutineCategory[] = ["Contemporary", "Jazz", "Lyrical", "Hip-hop", "Ballet", "Tap"];
const namingPatterns: CompetitionRules["namingPattern"][] = ["studio-routine", "routine-only", "any"];

function validDate(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T12:00:00`));
}

function isWorkspace(value: unknown): value is Workspace {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<Workspace>;
  if (
    candidate.schemaVersion !== 2 ||
    typeof candidate.studioName !== "string" ||
    !candidate.studioName.trim() ||
    typeof candidate.season !== "string" ||
    !Array.isArray(candidate.competitions) ||
    !Array.isArray(candidate.routines) ||
    !Array.isArray(candidate.resolutions)
  ) return false;

  const competitionIds = new Set<string>();
  const validCompetitions = candidate.competitions.every((item) => {
    if (!item || typeof item !== "object") return false;
    const competition = item as Partial<Competition>;
    const rules = competition.rules;
    if (
      typeof competition.id !== "string" ||
      !competition.id ||
      competitionIds.has(competition.id) ||
      typeof competition.name !== "string" ||
      typeof competition.city !== "string" ||
      !validDate(competition.startsOn) ||
      !validDate(competition.endsOn) ||
      !validDate(competition.musicDueOn) ||
      !rules ||
      !Array.isArray(rules.acceptedFormats) ||
      !rules.acceptedFormats.every((format) => formats.includes(format)) ||
      !(rules.maxFileSizeMb == null || (typeof rules.maxFileSizeMb === "number" && rules.maxFileSizeMb > 0)) ||
      !rules.maxDurationSeconds ||
      Array.isArray(rules.maxDurationSeconds) ||
      Object.getPrototypeOf(rules.maxDurationSeconds) !== Object.prototype ||
      !Object.entries(rules.maxDurationSeconds).every(([category, seconds]) => categories.includes(category as RoutineCategory) && typeof seconds === "number" && seconds > 0) ||
      !namingPatterns.includes(rules.namingPattern) ||
      !(rules.cleanLyricsRequired == null || typeof rules.cleanLyricsRequired === "boolean") ||
      !validDate(rules.reviewedAt) ||
      typeof rules.sourceLabel !== "string" ||
      typeof rules.isSample !== "boolean"
    ) return false;
    competitionIds.add(competition.id);
    return true;
  });
  if (!validCompetitions) return false;

  const routineIds = new Set<string>();
  const validRoutines = candidate.routines.every((item) => {
    if (!item || typeof item !== "object") return false;
    const routine = item as Partial<Routine>;
    const audio = routine.audio;
    if (
      typeof routine.id !== "string" ||
      !routine.id ||
      routineIds.has(routine.id) ||
      typeof routine.title !== "string" ||
      !categories.includes(routine.category as RoutineCategory) ||
      typeof routine.division !== "string" ||
      typeof routine.performers !== "number" ||
      routine.performers < 1 ||
      !Array.isArray(routine.competitionIds) ||
      !routine.competitionIds.every((id) => typeof id === "string" && competitionIds.has(id)) ||
      !validDate(routine.updatedAt)
    ) return false;
    if (audio != null && (
      typeof audio.filename !== "string" ||
      !formats.includes(audio.format) ||
      typeof audio.sizeMb !== "number" ||
      audio.sizeMb < 0 ||
      !(audio.durationSeconds == null || (typeof audio.durationSeconds === "number" && audio.durationSeconds > 0)) ||
      typeof audio.lyricsReviewed !== "boolean" ||
      !(audio.isClean == null || typeof audio.isClean === "boolean")
    )) return false;
    routineIds.add(routine.id);
    return true;
  });
  if (!validRoutines) return false;

  return candidate.resolutions.every((item) =>
    !!item &&
    typeof item.routineId === "string" &&
    routineIds.has(item.routineId) &&
    typeof item.competitionId === "string" &&
    competitionIds.has(item.competitionId) &&
    item.rule === "lyrics" &&
    (item.outcome === "clean" || item.outcome === "explicit") &&
    typeof item.resolvedAt === "string" &&
    !Number.isNaN(Date.parse(item.resolvedAt)),
  );
}

export function loadWorkspace(): Workspace {
  if (typeof window === "undefined") return structuredClone(demoWorkspace);
  try {
    const value = window.localStorage.getItem(STORAGE_KEY);
    if (!value) return structuredClone(demoWorkspace);
    const parsed: unknown = JSON.parse(value);
    return isWorkspace(parsed) ? parsed : structuredClone(demoWorkspace);
  } catch {
    return structuredClone(demoWorkspace);
  }
}

export function saveWorkspace(workspace: Workspace): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(workspace));
  } catch {
    // The demo remains usable when storage is unavailable or full.
  }
}

export function resetWorkspace(): Workspace {
  const reset = structuredClone(demoWorkspace);
  saveWorkspace(reset);
  return reset;
}
