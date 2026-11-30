"use client";

import { Component, FormEvent, ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import styles from "./CuePilotDemo.module.css";
import {
  aggregateStatus,
  AudioFormat,
  Competition,
  formatDuration,
  loadWorkspace,
  resetWorkspace,
  RuleStatus,
  Routine,
  RoutineCategory,
  runPreflight,
  saveWorkspace,
  STATUS_LABELS,
  Workspace,
} from "../lib/cue-pilot";

type View = "overview" | "routines" | "competitions" | "calendar";
type DraftRoutine = {
  title: string;
  category: RoutineCategory;
  division: string;
  performers: number;
  competitionIds: string[];
  filename: string;
  format: AudioFormat;
  sizeMb: number;
  durationSeconds: number | null;
};

const subscribeToHydration = () => () => {};

const statusGlyph: Record<RuleStatus, string> = {
  pass: "✓",
  warn: "!",
  fail: "×",
  unknown: "?",
  not_applicable: "—",
};

function Badge({ status, compact = false }: { status: RuleStatus; compact?: boolean }) {
  return (
    <span className={`${styles.badge} ${styles[`status_${status}`]}`}>
      <span aria-hidden="true">{statusGlyph[status]}</span>
      {compact ? <span className={styles.srOnly}>{STATUS_LABELS[status]}</span> : STATUS_LABELS[status]}
    </span>
  );
}

function SampleBadge() {
  return <span className={styles.sampleBadge}>Sample rules</span>;
}

function formatDate(value: string, withYear = false) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    ...(withYear ? { year: "numeric" } : {}),
  }).format(new Date(`${value}T12:00:00`));
}

class WorkspaceErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className={styles.recovery} role="alert">
        <strong>CuePilot could not restore this demo.</strong>
        <p>Reset the browser-only sample workspace to continue.</p>
        <button className={styles.primaryButton} onClick={() => { resetWorkspace(); window.location.reload(); }}>Reset demo workspace</button>
      </div>
    );
  }
}

export default function CuePilotDemo() {
  return <WorkspaceErrorBoundary><CuePilotApp /></WorkspaceErrorBoundary>;
}

function CuePilotApp() {
  const hydrated = useSyncExternalStore(subscribeToHydration, () => true, () => false);
  const [workspace, setWorkspace] = useState<Workspace>(() => loadWorkspace());
  const [view, setView] = useState<View>("overview");
  const [selectedRoutineId, setSelectedRoutineId] = useState<string | null>(null);
  const [selectedRoutineCompetitionId, setSelectedRoutineCompetitionId] = useState<string | null>(null);
  const [selectedCompetitionId, setSelectedCompetitionId] = useState<string | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const addButtonRef = useRef<HTMLButtonElement>(null);
  const detailReturnStack = useRef<Array<{
    view: View;
    routineId: string | null;
    competitionId: string | null;
    focusKey: string | null;
  }>>([]);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (hydrated) saveWorkspace(workspace);
  }, [workspace, hydrated]);

  const reports = useMemo(
    () =>
      workspace.routines.flatMap((routine) =>
        routine.competitionIds.flatMap((competitionId) => {
          const competition = workspace.competitions.find((item) => item.id === competitionId);
          return competition ? [runPreflight(routine, competition, workspace.resolutions, workspace.studioName)] : [];
        }),
      ),
    [workspace],
  );

  const routineStatus = (routine: Routine): RuleStatus =>
    aggregateStatus(
      reports
        .filter((item) => item.routineId === routine.id)
        .map((item) => item.status),
    );

  const showToast = (message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(null), 2400);
  };

  const captureReturnPoint = () => {
    const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    detailReturnStack.current.push({
      view,
      routineId: selectedRoutineId,
      competitionId: selectedCompetitionId,
      focusKey: active?.dataset.focusKey ?? null,
    });
  };

  const openRoutine = (id: string, competitionId?: string) => {
    captureReturnPoint();
    setSelectedRoutineId(id);
    setSelectedRoutineCompetitionId(competitionId ?? null);
    setSelectedCompetitionId(null);
    setView("routines");
  };

  const openCompetition = (id: string) => {
    captureReturnPoint();
    setSelectedCompetitionId(id);
    setSelectedRoutineId(null);
    setSelectedRoutineCompetitionId(null);
    setView("competitions");
  };

  const returnFromDetail = () => {
    const point = detailReturnStack.current.pop();
    setSelectedRoutineId(point?.routineId ?? null);
    setSelectedRoutineCompetitionId(null);
    setSelectedCompetitionId(point?.competitionId ?? null);
    setView(point?.view ?? "routines");
    window.requestAnimationFrame(() => {
      const keyed = point?.focusKey
        ? document.querySelector<HTMLElement>(`[data-focus-key="${CSS.escape(point.focusKey)}"]`)
        : null;
      const fallbackId = point?.competitionId
        ? "competition-detail-heading"
        : `${point?.view ?? "routines"}-heading`;
      (keyed ?? document.getElementById(fallbackId))?.focus();
    });
  };

  const navigate = (next: View) => {
    detailReturnStack.current = [];
    setView(next);
    setSelectedRoutineId(null);
    setSelectedRoutineCompetitionId(null);
    setSelectedCompetitionId(null);
  };

  if (!hydrated) {
    return <div className={styles.hydrationShell} role="status" aria-live="polite"><span className={styles.loader} /><span>Loading CuePilot workspace…</span></div>;
  }

  const selectedRoutine = workspace.routines.find((item) => item.id === selectedRoutineId);
  const selectedCompetition = workspace.competitions.find((item) => item.id === selectedCompetitionId);

  const content = selectedRoutine ? (
    <RoutineDetail
      key={`${selectedRoutine.id}:${selectedRoutineCompetitionId ?? ""}`}
      routine={selectedRoutine}
      initialCompetitionId={selectedRoutineCompetitionId}
      workspace={workspace}
      onBack={returnFromDetail}
      onReview={(competitionId, outcome) => {
        setWorkspace((current) => ({
          ...current,
          routines: current.routines.map((item) =>
            item.id === selectedRoutine.id
              ? { ...item, audio: item.audio ? { ...item.audio, lyricsReviewed: true, isClean: outcome === "clean" } : null }
              : item,
          ),
          resolutions: [
            ...current.resolutions.filter(
              (item) => !(item.routineId === selectedRoutine.id && item.competitionId === competitionId),
            ),
            { routineId: selectedRoutine.id, competitionId, rule: "lyrics", outcome, resolvedAt: new Date().toISOString() },
          ],
        }));
        showToast(outcome === "clean" ? "Track confirmed clean" : "Explicit lyrics flagged");
      }}
    />
  ) : selectedCompetition ? (
    <CompetitionDetail
      competition={selectedCompetition}
      workspace={workspace}
      onBack={returnFromDetail}
      onRoutine={openRoutine}
    />
  ) : view === "overview" ? (
    <Overview workspace={workspace} reports={reports} onRoutine={openRoutine} onCompetition={openCompetition} />
  ) : view === "routines" ? (
    <Routines workspace={workspace} getStatus={routineStatus} onRoutine={openRoutine} />
  ) : view === "competitions" ? (
    <Competitions workspace={workspace} reports={reports} onCompetition={openCompetition} />
  ) : (
    <Calendar workspace={workspace} onCompetition={openCompetition} />
  );

  return (
    <div className={styles.app}>
      <aside className={styles.sidebar}>
        <button className={styles.brand} onClick={() => navigate("overview")} aria-label="CuePilot home">
          <span className={styles.brandMark} aria-hidden="true">C</span>
          <span>CuePilot</span>
        </button>
        <div className={styles.studioCard}>
          <span className={styles.eyebrow}>Studio workspace</span>
          <strong>{workspace.studioName}</strong>
          <span>{workspace.season} season</span>
        </div>
        <nav className={styles.nav} aria-label="Primary navigation">
          {([
            ["overview", "⌂", "Overview"],
            ["routines", "♫", "Routines"],
            ["competitions", "◇", "Competitions"],
            ["calendar", "□", "Calendar"],
          ] as const).map(([id, icon, label]) => (
            <button
              key={id}
              className={view === id && !selectedRoutine && !selectedCompetition ? styles.navActive : ""}
              onClick={() => navigate(id)}
              aria-current={view === id && !selectedRoutine && !selectedCompetition ? "page" : undefined}
            >
              <span aria-hidden="true">{icon}</span>{label}
            </button>
          ))}
        </nav>
        <div className={styles.sidebarFooter}>
          <SampleBadge />
          <p>Demo workspace. Rules and results are illustrative, not authoritative submission guidance.</p>
          <button
            className={styles.textButton}
            onClick={() => {
              setWorkspace(resetWorkspace());
              navigate("overview");
              showToast("Demo workspace reset");
            }}
          >
            Reset demo
          </button>
        </div>
      </aside>

      <main className={styles.main}>
        <header className={styles.topbar}>
          <div>
            <span className={styles.mobileBrand}>CuePilot</span>
            <span className={styles.topContext}>Competition music control center</span>
          </div>
          <button ref={addButtonRef} className={styles.primaryButton} onClick={() => setAddOpen(true)}>
            <span aria-hidden="true">＋</span> Add routine
          </button>
        </header>
        <div className={styles.content}>{content}</div>
      </main>

      <nav className={styles.mobileNav} aria-label="Mobile navigation">
        {([
          ["overview", "⌂", "Home"],
          ["routines", "♫", "Routines"],
          ["competitions", "◇", "Events"],
          ["calendar", "□", "Dates"],
        ] as const).map(([id, icon, label]) => (
          <button key={id} className={view === id ? styles.mobileActive : ""} onClick={() => navigate(id)} aria-current={view === id ? "page" : undefined}>
            <span aria-hidden="true">{icon}</span><small>{label}</small>
          </button>
        ))}
      </nav>

      {addOpen && (
        <AddRoutineDialog
          competitions={workspace.competitions}
          onClose={() => {
            setAddOpen(false);
            window.requestAnimationFrame(() => addButtonRef.current?.focus());
          }}
          onSave={(routine) => {
            setWorkspace((current) => ({ ...current, routines: [routine, ...current.routines] }));
            detailReturnStack.current = [];
            setAddOpen(false);
            setSelectedRoutineId(routine.id);
            setSelectedRoutineCompetitionId(routine.competitionIds[0] ?? null);
            setView("routines");
            showToast("Routine added and preflight complete");
          }}
        />
      )}
      <div className={toast ? styles.toast : styles.liveRegion} role="status" aria-live="polite">{toast ?? ""}</div>
    </div>
  );
}

function PageHeading({ eyebrow, title, copy, action, headingId }: { eyebrow: string; title: string; copy: string; action?: ReactNode; headingId?: string }) {
  return (
    <div className={styles.pageHeading}>
      <div><span className={styles.eyebrow}>{eyebrow}</span><h1 id={headingId} tabIndex={headingId ? -1 : undefined}>{title}</h1><p>{copy}</p></div>
      {action}
    </div>
  );
}

function Overview({
  workspace,
  reports,
  onRoutine,
  onCompetition,
}: {
  workspace: Workspace;
  reports: ReturnType<typeof runPreflight>[];
  onRoutine: (id: string, competitionId?: string) => void;
  onCompetition: (id: string) => void;
}) {
  const counts = {
    pass: reports.filter((item) => item.status === "pass").length,
    warn: reports.filter((item) => item.status === "warn").length,
    fail: reports.filter((item) => item.status === "fail").length,
    unknown: reports.filter((item) => item.status === "unknown").length,
  };
  const next = [...workspace.competitions].sort((a, b) => a.musicDueOn.localeCompare(b.musicDueOn))[0] ?? null;
  const nextReports = next ? reports.filter((item) => item.competitionId === next.id) : [];
  const nextReady = nextReports.filter((item) => item.status === "pass").length;
  const nextPercent = nextReports.length ? Math.round((nextReady / nextReports.length) * 100) : 0;
  const priority: Record<RuleStatus, number> = { fail: 0, unknown: 1, warn: 2, pass: 3, not_applicable: 4 };
  const attention = reports
    .filter((item) => ["fail", "unknown", "warn"].includes(item.status))
    .sort((a, b) => priority[a.status] - priority[b.status] || a.competitionId.localeCompare(b.competitionId))
    .slice(0, 5);

  return (
    <>
      <PageHeading headingId="overview-heading" eyebrow="Good morning" title="Every cue, under control." copy="See what is ready, what needs attention, and what is due next." />
      <section className={styles.metrics} aria-label="Readiness summary">
        {[
          ["Routines", workspace.routines.length, "In this season", "neutral"],
          ["Ready", counts.pass, "Competition entries", "pass"],
          ["Needs review", counts.warn, "Human check needed", "warn"],
          ["Blocked", counts.fail + counts.unknown, "Fix before upload", "fail"],
        ].map(([label, value, note, tone]) => (
          <article className={styles.metric} key={String(label)}>
            <span className={styles.metricLabel}>{label}</span>
            <strong className={styles[`metric_${tone}`]}>{value}</strong>
            <small>{note}</small>
          </article>
        ))}
      </section>

      <div className={styles.dashboardGrid}>
        <section className={`${styles.panel} ${styles.deadlinePanel}`}>
          {next ? (
            <>
              <div className={styles.panelHeader}>
                <div><span className={styles.eyebrow}>Next music deadline</span><h2>{next.name}</h2></div>
                <SampleBadge />
              </div>
              <div className={styles.deadlineDate}>
                <span>{formatDate(next.musicDueOn)}</span>
                <small>Music due · {next.city}</small>
              </div>
              <div className={styles.progressTrack} aria-label={`${nextPercent}% ready`}><span style={{ width: `${nextPercent}%` }} /></div>
              <div className={styles.progressMeta}><span>{nextReady} of {nextReports.length} entries ready</span><strong>{nextPercent}%</strong></div>
              <button className={styles.secondaryButton} onClick={() => onCompetition(next.id)}>Open readiness board →</button>
            </>
          ) : (
            <div className={styles.empty}><strong>No competitions yet</strong><p>Add a competition to begin tracking deadlines.</p></div>
          )}
        </section>

        <section className={styles.panel}>
          <div className={styles.panelHeader}><div><span className={styles.eyebrow}>Status</span><h2>Season pulse</h2></div></div>
          <div className={styles.pulse}>
            {(["pass", "warn", "fail", "unknown"] as RuleStatus[]).map((status) => {
              const value = counts[status as keyof typeof counts];
              return (
                <div key={status}>
                  <span className={`${styles.pulseDot} ${styles[`dot_${status}`]}`} />
                  <span>{STATUS_LABELS[status]}</span><strong>{value}</strong>
                </div>
              );
            })}
          </div>
          <p className={styles.helpText}>One routine can have a different result at each competition because every rulebook differs.</p>
        </section>
      </div>

      <section className={styles.panel}>
        <div className={styles.panelHeader}>
          <div><span className={styles.eyebrow}>Priority queue</span><h2>Needs attention</h2></div>
          <span className={styles.countPill}>{attention.length} items</span>
        </div>
        <div className={styles.attentionList}>
          {attention.map((report) => {
            const routine = workspace.routines.find((item) => item.id === report.routineId)!;
            const competition = workspace.competitions.find((item) => item.id === report.competitionId)!;
            const issue = report.checks.find((item) => item.status === report.status);
            return (
              <button data-focus-key={`overview-routine-${report.routineId}-${report.competitionId}`} key={`${report.routineId}-${report.competitionId}`} onClick={() => onRoutine(routine.id, report.competitionId)}>
                <Badge status={report.status} compact />
                <span className={styles.attentionName}><strong>{routine.title}</strong><small>{competition.name}</small></span>
                <span className={styles.attentionIssue}>{issue?.message}</span>
                <span aria-hidden="true">→</span>
              </button>
            );
          })}
        </div>
      </section>
    </>
  );
}

function Routines({ workspace, getStatus, onRoutine }: { workspace: Workspace; getStatus: (r: Routine) => RuleStatus; onRoutine: (id: string) => void }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | RuleStatus>("all");
  const visible = workspace.routines.filter((routine) => {
    const matchesQuery = `${routine.title} ${routine.category} ${routine.division}`.toLowerCase().includes(query.toLowerCase());
    return matchesQuery && (filter === "all" || getStatus(routine) === filter);
  });

  return (
    <>
      <PageHeading headingId="routines-heading" eyebrow="Season library" title="Routines" copy="A single source of truth for music, entries, and competition readiness." />
      <div className={styles.toolbar}>
        <label className={styles.search}><span aria-hidden="true">⌕</span><span className={styles.srOnly}>Search routines</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search routines…" /></label>
        <div className={styles.filterGroup} aria-label="Filter routines">
          {(["all", "pass", "warn", "fail", "unknown"] as const).map((item) => (
            <button key={item} className={filter === item ? styles.filterActive : ""} onClick={() => setFilter(item)} aria-pressed={filter === item}>
              {item === "all" ? "All" : STATUS_LABELS[item]}
            </button>
          ))}
        </div>
      </div>
      <section className={styles.tablePanel}>
        <div className={styles.tableHeader}><span>Routine</span><span>Track</span><span>Competitions</span><span>Status</span><span /></div>
        {visible.map((routine) => (
          <button data-focus-key={`routine-${routine.id}`} className={styles.tableRow} key={routine.id} onClick={() => onRoutine(routine.id)}>
            <span className={styles.routineName}><span className={styles.noteIcon} aria-hidden="true">♫</span><span><strong>{routine.title}</strong><small>{routine.category} · {routine.division}</small></span></span>
            <span><strong>{routine.audio ? formatDuration(routine.audio.durationSeconds) : "Missing"}</strong><small>{routine.audio?.format.toUpperCase() ?? "No music"}</small></span>
            <span>{routine.competitionIds.length}<small>{routine.competitionIds.length === 1 ? "event" : "events"}</small></span>
            <span><Badge status={getStatus(routine)} /></span>
            <span aria-hidden="true">→</span>
          </button>
        ))}
        {!visible.length && <div className={styles.empty}><strong>No routines match</strong><p>Try clearing a filter or using another search.</p></div>}
      </section>
    </>
  );
}

function RoutineDetail({
  routine,
  initialCompetitionId,
  workspace,
  onBack,
  onReview,
}: {
  routine: Routine;
  initialCompetitionId: string | null;
  workspace: Workspace;
  onBack: () => void;
  onReview: (competitionId: string, outcome: "clean" | "explicit") => void;
}) {
  const validCompetitionIds = routine.competitionIds.filter((id) => workspace.competitions.some((item) => item.id === id));
  const initialId = initialCompetitionId && validCompetitionIds.includes(initialCompetitionId) ? initialCompetitionId : validCompetitionIds[0] ?? "";
  const [requestedCompetitionId, setRequestedCompetitionId] = useState(initialId);
  const activeCompetitionId = validCompetitionIds.includes(requestedCompetitionId)
    ? requestedCompetitionId
    : validCompetitionIds[0] ?? "";
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => { headingRef.current?.focus(); }, [routine.id]);
  const competition = workspace.competitions.find((item) => item.id === activeCompetitionId);
  if (!competition) return <div className={styles.empty}><strong>No valid competition assigned</strong><p>Assign this routine to an active competition to run preflight.</p></div>;
  const report = runPreflight(routine, competition, workspace.resolutions, workspace.studioName);
  const overallStatus = aggregateStatus(
    validCompetitionIds.map((id) => {
      const item = workspace.competitions.find((candidate) => candidate.id === id)!;
      return runPreflight(routine, item, workspace.resolutions, workspace.studioName).status;
    }),
  );

  return (
    <>
      <button className={styles.backButton} onClick={onBack}>← All routines</button>
      <div className={styles.detailHero}>
        <div>
          <span className={styles.eyebrow}>{routine.category} · {routine.division}</span>
          <h1 ref={headingRef} tabIndex={-1}>{routine.title}</h1>
          <p>{routine.performers} performer{routine.performers === 1 ? "" : "s"} · Updated {formatDate(routine.updatedAt)}</p>
        </div>
        <div className={styles.statusSummary}><span>Overall status</span><Badge status={overallStatus} /></div>
      </div>

      <div className={styles.trackCard}>
        <button className={styles.playButton} disabled={!routine.audio} aria-label="Audio preview unavailable in demo">▶</button>
        <div className={styles.trackMeta}><strong>{routine.audio?.filename ?? "No music uploaded"}</strong><span>{routine.audio ? `${formatDuration(routine.audio.durationSeconds)} · ${routine.audio.sizeMb.toFixed(1)} MB` : "Add a track to run full preflight"}</span></div>
        <div className={styles.waveform} aria-hidden="true">{Array.from({ length: 24 }, (_, i) => <i key={i} style={{ height: `${12 + ((i * 17) % 30)}px` }} />)}</div>
      </div>

      <div className={styles.detailGrid}>
        <section className={styles.panel}>
          <div className={styles.panelHeader}>
            <div><span className={styles.eyebrow}>Preflight report</span><h2>{competition.name}</h2></div>
            <div className={styles.selectedStatus}><span>Selected competition</span><Badge status={report.status} /><SampleBadge /></div>
          </div>
          <div className={styles.tabs} aria-label="Competition reports">
            {validCompetitionIds.map((id) => {
              const item = workspace.competitions.find((candidate) => candidate.id === id)!;
              return <button key={id} aria-pressed={id === activeCompetitionId} className={id === activeCompetitionId ? styles.tabActive : ""} onClick={() => setRequestedCompetitionId(id)}>{item.name}</button>;
            })}
          </div>
          <div className={styles.checkList}>
            {report.checks.map((item) => (
              <div className={styles.checkRow} key={item.rule}>
                <Badge status={item.status} compact />
                <div><strong>{item.label}</strong><p>{item.message}</p></div>
                <div className={styles.values}><span>{item.observed}</span><small>Rule: {item.expected}</small></div>
                {item.rule === "lyrics" && item.status === "warn" && (
                  <div className={styles.reviewActions}>
                    <button className={styles.smallButton} onClick={() => onReview(competition.id, "clean")}>Confirm clean</button>
                    <button className={styles.dangerButton} onClick={() => onReview(competition.id, "explicit")}>Flag explicit</button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>

        <aside className={styles.sideStack}>
          <section className={styles.panel}>
            <span className={styles.eyebrow}>Submission</span><h3>{STATUS_LABELS[report.status]}</h3>
            <p className={styles.helpText}>{report.status === "pass" ? "All supplied checks pass for this sample rule set." : "Resolve blocking and review items before uploading to the competition."}</p>
            <div className={styles.ruleSource}><SampleBadge /><span>{competition.rules.sourceLabel}<small>Reviewed {formatDate(competition.rules.reviewedAt, true)}</small></span></div>
          </section>
          <section className={styles.disclaimer}>
            <strong>Verify before submitting</strong>
            <p>These are fictional sample competitions and rules. CuePilot’s demo does not replace the official competition rulebook.</p>
          </section>
        </aside>
      </div>
    </>
  );
}

function Competitions({ workspace, reports, onCompetition }: { workspace: Workspace; reports: ReturnType<typeof runPreflight>[]; onCompetition: (id: string) => void }) {
  return (
    <>
      <PageHeading headingId="competitions-heading" eyebrow="Tour plan" title="Competitions" copy="Track music deadlines and readiness across the season." />
      <div className={styles.cardGrid}>
        {workspace.competitions.map((competition) => {
          const entries = reports.filter((item) => item.competitionId === competition.id);
          const ready = entries.filter((item) => item.status === "pass").length;
          const percent = entries.length ? Math.round((ready / entries.length) * 100) : 0;
          return (
            <button data-focus-key={`competition-${competition.id}`} className={styles.competitionCard} key={competition.id} onClick={() => onCompetition(competition.id)}>
              <div className={styles.panelHeader}><SampleBadge /><span aria-hidden="true">→</span></div>
              <span className={styles.dateBlock}><strong>{formatDate(competition.startsOn).split(" ")[0]}</strong><b>{formatDate(competition.startsOn).split(" ")[1]}</b></span>
              <h2>{competition.name}</h2><p>{competition.city}</p>
              <div className={styles.progressTrack}><span style={{ width: `${percent}%` }} /></div>
              <div className={styles.progressMeta}><span>{ready} of {entries.length} ready</span><strong>{percent}%</strong></div>
              <div className={styles.deadlineLine}><span>Music due</span><strong>{formatDate(competition.musicDueOn, true)}</strong></div>
            </button>
          );
        })}
      </div>
    </>
  );
}

function CompetitionDetail({ competition, workspace, onBack, onRoutine }: { competition: Competition; workspace: Workspace; onBack: () => void; onRoutine: (id: string, competitionId?: string) => void }) {
  const headingRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => { headingRef.current?.focus(); }, [competition.id]);
  const routines = workspace.routines.filter((item) => item.competitionIds.includes(competition.id));
  return (
    <>
      <button className={styles.backButton} onClick={onBack}>← All competitions</button>
      <div id="competition-detail-heading" ref={headingRef} tabIndex={-1}>
        <PageHeading eyebrow={competition.city} title={competition.name} copy={`${formatDate(competition.startsOn, true)}–${formatDate(competition.endsOn, true)} · Music due ${formatDate(competition.musicDueOn, true)}`} action={<SampleBadge />} />
      </div>
      <div className={styles.detailGrid}>
        <section className={styles.panel}>
          <div className={styles.panelHeader}><div><span className={styles.eyebrow}>Entry readiness</span><h2>{routines.length} routines</h2></div></div>
          <div className={styles.attentionList}>
            {routines.map((routine) => {
              const report = runPreflight(routine, competition, workspace.resolutions, workspace.studioName);
              const issue = report.checks.find((item) => item.status === report.status);
              return (
                <button data-focus-key={`competition-routine-${competition.id}-${routine.id}`} key={routine.id} onClick={() => onRoutine(routine.id, competition.id)}>
                  <Badge status={report.status} compact />
                  <span className={styles.attentionName}><strong>{routine.title}</strong><small>{routine.category}</small></span>
                  <span className={styles.attentionIssue}>{issue?.message}</span><span>→</span>
                </button>
              );
            })}
          </div>
        </section>
        <aside className={styles.sideStack}>
          <section className={styles.panel}>
            <div className={styles.panelHeader}><div><span className={styles.eyebrow}>Rule snapshot</span><h3>{competition.rules.sourceLabel}</h3></div><SampleBadge /></div>
            <dl className={styles.ruleList}>
              <div><dt>Formats</dt><dd>{competition.rules.acceptedFormats.join(", ").toUpperCase()}</dd></div>
              <div><dt>File size</dt><dd>{competition.rules.maxFileSizeMb ? `${competition.rules.maxFileSizeMb} MB` : "Not supplied"}</dd></div>
              <div><dt>Naming</dt><dd>{competition.rules.namingPattern.replaceAll("-", " ")}</dd></div>
              <div><dt>Clean lyrics</dt><dd>{competition.rules.cleanLyricsRequired == null ? "Not supplied" : competition.rules.cleanLyricsRequired ? "Required" : "No"}</dd></div>
            </dl>
          </section>
          <section className={styles.disclaimer}><strong>Sample data</strong><p>This event and its rules are fictional. Always check the official competition portal before submission.</p></section>
        </aside>
      </div>
    </>
  );
}

function Calendar({ workspace, onCompetition }: { workspace: Workspace; onCompetition: (id: string) => void }) {
  const events = workspace.competitions.flatMap((competition) => [
    { date: competition.musicDueOn, kind: "Music deadline", competition },
    { date: competition.startsOn, kind: "Competition begins", competition },
  ]).sort((a, b) => a.date.localeCompare(b.date));
  return (
    <>
      <PageHeading headingId="calendar-heading" eyebrow="Season timeline" title="Calendar" copy="The dates your team needs to keep music moving." />
      <section className={styles.timeline}>
        {events.map((event) => (
          <button data-focus-key={`calendar-${event.competition.id}-${event.kind.replaceAll(" ", "-")}`} key={`${event.competition.id}-${event.kind}`} onClick={() => onCompetition(event.competition.id)}>
            <time><strong>{formatDate(event.date).split(" ")[0]}</strong><b>{formatDate(event.date).split(" ")[1]}</b><small>{new Date(event.date).getFullYear()}</small></time>
            <span className={styles.timelineLine} />
            <span><small>{event.kind}</small><strong>{event.competition.name}</strong><em>{event.competition.city}</em></span>
            <span>→</span>
          </button>
        ))}
      </section>
    </>
  );
}

function AddRoutineDialog({ competitions, onClose, onSave }: { competitions: Competition[]; onClose: () => void; onSave: (routine: Routine) => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const timerRef = useRef<number | null>(null);
  const stepControlRef = useRef<HTMLInputElement>(null);
  const titleInputRef = useRef<HTMLInputElement>(null);
  const audioInspectionToken = useRef(0);
  const [step, setStep] = useState(1);
  const [scanning, setScanning] = useState(false);
  const [durationSource, setDurationSource] = useState<"measured" | "manual" | "unknown">("unknown");
  const [draft, setDraft] = useState<DraftRoutine>({
    title: "", category: "Contemporary", division: "Teen group", performers: 1,
    competitionIds: competitions[0] ? [competitions[0].id] : [], filename: "", format: "mp3", sizeMb: 0, durationSeconds: null,
  });

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => {
      audioInspectionToken.current += 1;
      if (timerRef.current != null) window.clearTimeout(timerRef.current);
      if (dialog?.open) dialog.close();
    };
  }, []);

  useEffect(() => {
    window.requestAnimationFrame(() => {
      if (step === 1) titleInputRef.current?.focus();
      else stepControlRef.current?.focus();
    });
  }, [step]);

  const requestClose = () => {
    if (!scanning) onClose();
  };

  const inspectAudio = (file: File) => {
    const token = ++audioInspectionToken.current;
    const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
    const supported: AudioFormat[] = ["mp3", "m4a", "wav", "aac"];
    const format: AudioFormat = supported.includes(extension as AudioFormat) ? extension as AudioFormat : "other";
    setDraft((current) => ({ ...current, filename: file.name, format, sizeMb: file.size / 1024 / 1024, durationSeconds: null }));
    setDurationSource("unknown");
    const url = URL.createObjectURL(file);
    const audio = new Audio();
    const cleanup = () => URL.revokeObjectURL(url);
    audio.onloadedmetadata = () => {
      if (token === audioInspectionToken.current && Number.isFinite(audio.duration)) {
        setDraft((current) => ({ ...current, durationSeconds: Math.ceil(audio.duration) }));
        setDurationSource("measured");
      }
      cleanup();
    };
    audio.onerror = cleanup;
    audio.src = url;
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (step < 3) { setStep((current) => current + 1); return; }
    setScanning(true);
    timerRef.current = window.setTimeout(() => {
      onSave({
        id: `${draft.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${Date.now()}`,
        title: draft.title,
        category: draft.category,
        division: draft.division,
        performers: draft.performers,
        competitionIds: draft.competitionIds,
        audio: draft.filename ? { filename: draft.filename, format: draft.format, sizeMb: draft.sizeMb, durationSeconds: draft.durationSeconds, lyricsReviewed: false, isClean: null } : null,
        updatedAt: new Date().toISOString().slice(0, 10),
      });
    }, 900);
  };

  return (
    <dialog
      ref={dialogRef}
      className={styles.modalDialog}
      onCancel={(event) => { event.preventDefault(); requestClose(); }}
      aria-labelledby="add-title"
      aria-describedby="add-description"
    >
      <form className={styles.modal} onSubmit={submit}>
        <div className={styles.modalHeader}>
          <div><span className={styles.eyebrow}>Step {step} of 3</span><h2 id="add-title">{step === 1 ? "Add routine details" : step === 2 ? "Choose competitions" : "Add the music"}</h2></div>
          <button type="button" className={styles.closeButton} onClick={requestClose} aria-label="Close" disabled={scanning}>×</button>
        </div>
        <p id="add-description" className={styles.srOnly}>Create a routine, choose its competitions, and add music for preflight.</p>
        <div className={styles.stepper} aria-label={`Step ${step} of 3`}><span className={step >= 1 ? styles.stepDone : ""} /><span className={step >= 2 ? styles.stepDone : ""} /><span className={step >= 3 ? styles.stepDone : ""} /></div>
        {step === 1 && (
          <div className={styles.formGrid}>
            <label className={styles.fullField}>Routine title<input ref={titleInputRef} required value={draft.title} onChange={(event) => setDraft((current) => ({ ...current, title: event.target.value }))} placeholder="e.g. Electric Bloom" /></label>
            <label>Category<select value={draft.category} onChange={(event) => setDraft((current) => ({ ...current, category: event.target.value as RoutineCategory }))}>{["Contemporary", "Jazz", "Lyrical", "Hip-hop", "Ballet", "Tap"].map((item) => <option key={item}>{item}</option>)}</select></label>
            <label>Division<input required value={draft.division} onChange={(event) => setDraft((current) => ({ ...current, division: event.target.value }))} /></label>
            <label>Performers<input min="1" type="number" value={draft.performers} onChange={(event) => setDraft((current) => ({ ...current, performers: Number(event.target.value) }))} /></label>
          </div>
        )}
        {step === 2 && <div className={styles.choiceList}>{competitions.map((competition, index) => <label key={competition.id}><input ref={index === 0 ? stepControlRef : undefined} type="checkbox" checked={draft.competitionIds.includes(competition.id)} onChange={(event) => setDraft((current) => ({ ...current, competitionIds: event.target.checked ? [...current.competitionIds, competition.id] : current.competitionIds.filter((id) => id !== competition.id) }))} /><span><strong>{competition.name}</strong><small>{competition.city} · Music due {formatDate(competition.musicDueOn)}</small></span><SampleBadge /></label>)}</div>}
        {step === 3 && (
          <div>
            <label className={styles.uploadZone}>
              <span className={styles.uploadIcon}>♫</span><strong>{draft.filename || "Choose an audio file"}</strong><small>MP3, M4A, WAV or AAC · demo metadata stays in this browser</small>
              <input ref={stepControlRef} className={styles.fileInput} type="file" accept="audio/*" onChange={(event) => { const file = event.target.files?.[0]; if (file) inspectAudio(file); }} />
            </label>
            <label className={styles.durationField}>Track duration (seconds)<input type="number" min="1" readOnly={durationSource === "measured"} aria-readonly={durationSource === "measured"} value={draft.durationSeconds ?? ""} onChange={(event) => { const value = event.target.value; setDraft((current) => ({ ...current, durationSeconds: value ? Number(value) : null })); setDurationSource("manual"); }} /><small>{durationSource === "measured" ? "Measured from the selected audio file, rounded up, and locked for trustworthy preflight." : durationSource === "manual" ? "Manual duration override." : "Select audio to measure duration, or enter it manually."}</small></label>
          </div>
        )}
        <div className={styles.modalFooter}>{step > 1 ? <button type="button" className={styles.secondaryButton} disabled={scanning} onClick={() => setStep((current) => current - 1)}>Back</button> : <span />}<button className={styles.primaryButton} disabled={scanning || !draft.title || !draft.competitionIds.length}>{scanning ? "Running preflight…" : step === 3 ? "Save & run preflight" : "Continue"}</button></div>
      </form>
    </dialog>
  );
}
