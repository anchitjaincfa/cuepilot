import Link from "next/link";

const checks = [
  ["File format", "MP3", "pass"],
  ["Track length", "2:41 / 3:00", "pass"],
  ["Filename", "Missing studio code", "warning"],
] as const;

export default function Home() {
  return (
    <main>
      <nav className="nav" aria-label="Primary navigation">
        <Link className="brand" href="/" aria-label="CuePilot home">
          <span className="brandMark" aria-hidden="true">C</span>CuePilot
        </Link>
        <span className="badge">Private beta</span>
      </nav>

      <section className="hero">
        <div className="eyebrow">Competition music preflight</div>
        <h1>Your music should hit the stage—not a submission error.</h1>
        <p className="lede">Check every routine against competition requirements before deadline day. The music stays in your browser.</p>
        <div className="actions">
          <a className="primaryButton" href="#preview">Explore the demo</a>
          <a className="textButton" href="#privacy">How privacy works</a>
        </div>
      </section>

      <section id="preview" className="preview" aria-labelledby="preview-title">
        <div className="previewHeader">
          <div><p className="kicker">2027 competition season</p><h2 id="preview-title">Music readiness</h2></div>
          <div className="score" aria-label="Twelve of fourteen routines ready"><strong>12</strong><span>/ 14 ready</span></div>
        </div>
        <div className="workspace">
          <article className="routineCard">
            <div className="routineTopline">
              <div><p className="kicker">Senior · Contemporary</p><h3>Gravity</h3></div>
              <span className="status warning">1 fix</span>
            </div>
            <div className="checks">
              {checks.map(([label, value, status]) => (
                <div className="check" key={label}>
                  <span className={`dot ${status}`} aria-hidden="true" />
                  <span>{label}</span><strong>{value}</strong>
                </div>
              ))}
            </div>
          </article>
          <aside className="deadlineCard" aria-label="Upcoming submission deadline">
            <p className="kicker">Next deadline</p><h3>Spotlight Regional</h3>
            <p className="deadline">Music due in 6 days</p>
            <div className="progress" aria-hidden="true"><span /></div>
            <p className="muted">8 of 9 routines cleared</p>
          </aside>
        </div>
      </section>

      <section id="privacy" className="privacy">
        <span className="privacyIcon" aria-hidden="true">◎</span>
        <div>
          <p className="kicker">Local-first by design</p>
          <h2>Your audio never leaves this browser.</h2>
          <p>CuePilot analyzes duration, format, silence, and filenames on your device. The scaffold has no upload API and no third-party analytics.</p>
        </div>
      </section>

      <footer><span>CuePilot</span><span>Built for the people who get every routine stage-ready.</span></footer>
    </main>
  );
}
