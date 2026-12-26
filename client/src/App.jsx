import { useEffect, useMemo, useState } from "react";
import { SAMPLE_JD, SAMPLE_RESUME } from "./sample.js";

const verdict = (s) =>
  s >= 85 ? ["Excellent fit", "You're a strong match — apply with confidence and lead with your matched skills."] :
  s >= 70 ? ["Strong fit", "Close the few gaps below and this application gets very competitive."] :
  s >= 45 ? ["Promising fit", "You have the core. Target the missing skills to lift this score fast."] :
            ["Stretch role", "Build proof for the missing skills first, or tailor harder to what you already prove."];

function ScoreRing({ score }) {
  const r = 64, c = 2 * Math.PI * r;
  const [shown, setShown] = useState(0);
  useEffect(() => {
    let v = 0; const step = Math.max(1, Math.round(score / 40));
    const t = setInterval(() => { v += step; if (v >= score) { setShown(score); clearInterval(t); } else setShown(v); }, 24);
    return () => clearInterval(t);
  }, [score]);
  const color = score >= 70 ? "#34d399" : score >= 45 ? "#fbbf24" : "#fb7185";
  return (
    <div className="ringWrap">
      <svg width="168" height="168" viewBox="0 0 168 168" role="img" aria-label={`Match score ${score} percent`}>
        <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#818cf8" /><stop offset="55%" stopColor={color} /><stop offset="100%" stopColor="#22d3ee" />
        </linearGradient></defs>
        <circle cx="84" cy="84" r={r} fill="none" stroke="rgba(255,255,255,.08)" strokeWidth="13" />
        <circle cx="84" cy="84" r={r} fill="none" stroke="url(#g)" strokeWidth="13" strokeLinecap="round"
          strokeDasharray={`${(shown / 100) * c} ${c}`} transform="rotate(-90 84 84)"
          style={{ transition: "stroke-dasharray .1s linear", filter: "drop-shadow(0 0 10px rgba(129,140,248,.55))" }} />
        <text x="84" y="84" textAnchor="middle" fontSize="40" fontWeight="800" fill="#fff">{shown}%</text>
        <text x="84" y="108" textAnchor="middle" fontSize="12" letterSpacing="2" fill="#94a3b8">MATCH SCORE</text>
      </svg>
    </div>
  );
}

function Chips({ title, icon, items, tone }) {
  if (!items?.length) return null;
  return (
    <div className="chipBlock">
      <h3><span className={`dot ${tone}`} />{icon} {title} <span className="count">{items.length}</span></h3>
      <div className="chips">{items.map((s) => <span key={s} className={`chip ${tone}`}>{s}</span>)}</div>
    </div>
  );
}

function Bar({ label, value, hint }) {
  return (
    <div className="barBlock">
      <div className="barHead"><span>{label}</span><strong>{value}%</strong></div>
      <div className="bar"><span style={{ width: `${value}%` }} /></div>
      {hint && <p className="hint">{hint}</p>}
    </div>
  );
}

export default function App() {
  const [jobTitle, setJobTitle] = useState("");
  const [company, setCompany] = useState("");
  const [jobDescription, setJobDescription] = useState("");
  const [resumeText, setResumeText] = useState("");
  const [result, setResult] = useState(null);
  const [history, setHistory] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const loadHistory = () => fetch("/api/analyses").then((r) => r.json()).then((d) => Array.isArray(d) && setHistory(d)).catch(() => {});
  useEffect(loadHistory, []);
  const best = useMemo(() => history.reduce((m, h) => Math.max(m, h.overallScore || 0), 0), [history]);
  const [vTitle, vText] = result ? verdict(result.overallScore) : [];

  async function analyze(e) {
    e.preventDefault(); setError(""); setLoading(true);
    try {
      const res = await fetch("/api/analyze", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobTitle, company, jobDescription, resumeText }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Analysis failed");
      setResult(data); loadHistory();
      setTimeout(() => document.getElementById("result")?.scrollIntoView({ behavior: "smooth", block: "nearest" }), 60);
    } catch (err) { setError(err.message); } finally { setLoading(false); }
  }
  async function remove(id) {
    await fetch(`/api/analyses/${id}`, { method: "DELETE" });
    if (result?._id === id) setResult(null);
    loadHistory();
  }
  const loadSample = () => { setJobTitle("Full Stack Developer"); setCompany("Example Co"); setJobDescription(SAMPLE_JD); setResumeText(SAMPLE_RESUME); };

  return (
    <div className="page">
      <div className="aurora" aria-hidden="true"><span className="blob b1" /><span className="blob b2" /><span className="blob b3" /></div>
      <nav className="nav">
        <div className="logo"><span className="logoMark">◈</span> JobFit<span className="grad">AI</span></div>
        <div className="navLinks"><a href="#analyzer">Analyzer</a><a href="#how">How it works</a><a href="#history">History</a>
          <a className="navBtn" href="https://github.com/SharangPm/jobfit-ai" target="_blank" rel="noreferrer">GitHub ↗</a></div>
      </nav>

      <header className="hero">
        <p className="eyebrow">✦ AI-POWERED RESUME INTELLIGENCE</p>
        <h1>Know your fit<br /><span className="grad">before you apply.</span></h1>
        <p className="sub">Paste a job description and your resume. JobFit AI extracts the skills that matter,
          scores your match, exposes the gaps, and tells you exactly what to fix — in seconds.</p>
        <div className="heroCtas">
          <a href="#analyzer" className="btnPrimary">Analyze my match →</a>
          <button className="btnGhost" onClick={loadSample}>Try the sample</button>
        </div>
        <div className="stats">
          <div><strong>{history.length}</strong><span>analyses run</span></div>
          <div><strong>{best ? `${best}%` : "—"}</strong><span>best score</span></div>
          <div><strong>TF-IDF</strong><span>+ skill extraction</span></div>
          <div><strong>10s</strong><span>to a verdict</span></div>
        </div>
      </header>

      <main id="analyzer" className="grid">
        <form onSubmit={analyze} className="card">
          <div className="cardHead"><h2>🎯 Target role</h2><span className="badge">Step 1 · Paste</span></div>
          <div className="row">
            <input placeholder="Job title — e.g. Full Stack Developer" value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} />
            <input placeholder="Company" value={company} onChange={(e) => setCompany(e.target.value)} />
          </div>
          <label><span>Job description <em>{jobDescription.length} chars</em></span>
            <textarea rows={9} value={jobDescription} required onChange={(e) => setJobDescription(e.target.value)}
              placeholder="Paste the full job description — responsibilities, stack, requirements…" /></label>
          <label><span>Your resume <em>{resumeText.length} chars</em></span>
            <textarea rows={9} value={resumeText} required onChange={(e) => setResumeText(e.target.value)}
              placeholder="Paste your resume as plain text — summary, experience, projects, skills…" /></label>
          {error && <p className="error">⚠ {error}</p>}
          <div className="row actions">
            <button type="submit" className="btnPrimary grow" disabled={loading}>
              {loading ? <><span className="spinner" /> Analyzing your fit…</> : "✦ Analyze match"}</button>
            <button type="button" className="btnGhost" onClick={loadSample}>Load sample</button>
            <button type="button" className="btnGhost" onClick={() => { setJobTitle(""); setCompany(""); setJobDescription(""); setResumeText(""); setResult(null); }}>Clear</button>
          </div>
        </form>

        <section id="result" className="card resultCard">
          <div className="cardHead"><h2>📊 Your verdict</h2><span className="badge">Step 2 · Improve</span></div>
          {!result && (
            <div className="empty">
              <div className="emptyRing">?</div>
              <h3>Your score will light up here</h3>
              <p>Matched skills, missing skills, extra strengths and concrete fixes —
                 or hit <button className="link" onClick={loadSample}>Load sample</button> for a one-click demo.</p>
              <div className="miniChips"><span className="chip ok">React</span><span className="chip ok">Node.js</span>
                <span className="chip miss">Docker</span><span className="chip extra">Shopify</span></div>
            </div>
          )}
          {result && (
            <div className="fadeIn">
              <div className="scoreRow">
                <ScoreRing score={result.overallScore} />
                <div className="bars">
                  <p className="verdict">{vTitle}</p>
                  <p className="verdictText">{vText}</p>
                  <Bar label="Skill coverage" value={result.breakdown.skillCoverage} />
                  <Bar label="Text similarity (TF-IDF)" value={result.breakdown.textSimilarity}
                    hint={`Raw cosine ${result.breakdown.rawCosine} · ${result.aiPowered ? "LLM suggestions on" : "Rule-engine suggestions"}`} />
                </div>
              </div>
              <Chips title="Matched skills" icon="✅" items={result.matchedSkills} tone="ok" />
              <Chips title="Missing skills" icon="🎯" items={result.missingSkills} tone="miss" />
              <Chips title="Extra strengths" icon="💎" items={result.extraSkills} tone="extra" />
              <h3 className="suggHead">🚀 How to improve</h3>
              <ol className="suggestions">{result.suggestions.map((s, i) => <li key={i}><span>{i + 1}</span>{s}</li>)}</ol>
            </div>
          )}
        </section>
      </main>

      <section id="how" className="how">
        {[["1", "Paste both texts", "The JD and your resume — no uploads, no sign-up, nothing leaves the analysis."],
          ["2", "Skills are extracted", "A curated tech-skill dictionary finds what the role demands and what you prove."],
          ["3", "TF-IDF scores similarity", "Cosine similarity over term frequencies measures how closely your wording mirrors the JD."],
          ["4", "Fix the gaps", "Missing-skill chips and ranked suggestions turn a weak match into a shortlist-ready resume."]]
          .map(([n, t, d]) => <article key={n} className="howCard"><span className="howNum">{n}</span><h3>{t}</h3><p>{d}</p></article>)}
      </section>

      <section id="history" className="card historyCard">
        <div className="cardHead"><h2>🗂 Past analyses</h2><span className="badge">{history.length} saved</span></div>
        {!history.length && <p className="muted">No analyses yet — your runs will be saved here so you can compare roles.</p>}
        <div className="historyGrid">
          {history.map((h) => (
            <article key={h._id} className={`hist ${result?._id === h._id ? "active" : ""}`}>
              <button className="histMain" onClick={() => setResult(h)}>
                <span className="histScore">{h.overallScore}%</span>
                <span className="histMeta"><strong>{h.jobTitle || "Untitled role"}</strong>
                  <small>{h.company || "—"} · {new Date(h.createdAt).toLocaleDateString()}</small></span>
              </button>
              <button className="del" aria-label="Delete analysis" onClick={() => remove(h._id)}>✕</button>
            </article>
          ))}
        </div>
      </section>

      <footer>
        <span>◈ JobFit AI — built with React, Node.js, Express & MongoDB</span>
        <a href="https://github.com/SharangPm/jobfit-ai" target="_blank" rel="noreferrer">Source on GitHub ↗</a>
      </footer>
    </div>
  );
}
