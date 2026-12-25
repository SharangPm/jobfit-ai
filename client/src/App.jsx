import { useEffect, useState } from "react";
import { SAMPLE_JD, SAMPLE_RESUME } from "./sample.js";

function ScoreRing({ score }) {
  const r = 52;
  const circumference = 2 * Math.PI * r;
  const filled = (score / 100) * circumference;
  const color = score >= 70 ? "#16a34a" : score >= 45 ? "#d97706" : "#dc2626";
  return (
    <svg width="140" height="140" viewBox="0 0 140 140" role="img" aria-label={`Match score ${score} percent`}>
      <circle cx="70" cy="70" r={r} fill="none" stroke="#e5e7eb" strokeWidth="12" />
      <circle cx="70" cy="70" r={r} fill="none" stroke={color} strokeWidth="12"
        strokeLinecap="round" strokeDasharray={`${filled} ${circumference}`}
        transform="rotate(-90 70 70)" />
      <text x="70" y="66" textAnchor="middle" fontSize="30" fontWeight="700" fill="#111827">{score}%</text>
      <text x="70" y="88" textAnchor="middle" fontSize="12" fill="#6b7280">match score</text>
    </svg>
  );
}

function Chips({ title, items, tone }) {
  if (!items?.length) return null;
  return (
    <div>
      <h3>{title} ({items.length})</h3>
      <div className="chips">
        {items.map((s) => <span key={s} className={`chip ${tone}`}>{s}</span>)}
      </div>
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

  const loadHistory = () =>
    fetch("/api/analyses").then((r) => r.json()).then(setHistory).catch(() => {});

  useEffect(loadHistory, []);

  async function analyze(e) {
    e.preventDefault();
    setError(""); setLoading(true);
    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobTitle, company, jobDescription, resumeText }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Analysis failed");
      setResult(data);
      loadHistory();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function remove(id) {
    await fetch(`/api/analyses/${id}`, { method: "DELETE" });
    if (result?._id === id) setResult(null);
    loadHistory();
  }

  return (
    <main className="layout">
      <header>
        <h1>JobFit AI</h1>
        <p>Paste a job description and your resume. Get a match score, the skills you
           already prove, the gaps to close, and concrete fixes — powered by skill
           extraction + TF-IDF similarity, with optional LLM suggestions.</p>
      </header>

      <div className="grid">
        <form onSubmit={analyze} className="card">
          <div className="row">
            <input placeholder="Job title (e.g. Full Stack Developer)" value={jobTitle}
              onChange={(e) => setJobTitle(e.target.value)} />
            <input placeholder="Company" value={company}
              onChange={(e) => setCompany(e.target.value)} />
          </div>
          <label>Job description
            <textarea rows={10} value={jobDescription} required
              onChange={(e) => setJobDescription(e.target.value)}
              placeholder="Paste the full job description here..." />
          </label>
          <label>Your resume (plain text)
            <textarea rows={10} value={resumeText} required
              onChange={(e) => setResumeText(e.target.value)}
              placeholder="Paste your resume text here..." />
          </label>
          {error && <p className="error">{error}</p>}
          <div className="row">
            <button type="submit" disabled={loading}>
              {loading ? "Analyzing..." : "Analyze match"}
            </button>
            <button type="button" className="ghost" onClick={() => {
              setJobTitle("Full Stack Developer"); setCompany("Example Co");
              setJobDescription(SAMPLE_JD); setResumeText(SAMPLE_RESUME);
            }}>Load sample</button>
          </div>
        </form>

        <section className="card">
          {!result && <p className="muted">Your score, matched/missing skills and
            suggestions will appear here. Try “Load sample” for a one-click demo.</p>}
          {result && (
            <>
              <div className="scoreRow">
                <ScoreRing score={result.overallScore} />
                <div className="bars">
                  <p>Skill coverage <strong>{result.breakdown.skillCoverage}%</strong></p>
                  <div className="bar"><span style={{ width: `${result.breakdown.skillCoverage}%` }} /></div>
                  <p>Text similarity (TF-IDF) <strong>{result.breakdown.textSimilarity}%</strong>
                     <span className="muted"> raw cosine {result.breakdown.rawCosine}</span></p>
                  <div className="bar"><span style={{ width: `${result.breakdown.textSimilarity}%` }} /></div>
                  <p className="muted">{result.aiPowered
                    ? "Suggestions generated by the LLM layer."
                    : "Suggestions from the built-in rule engine (set OPENAI_API_KEY for LLM suggestions)."}</p>
                </div>
              </div>
              <Chips title="Matched skills" items={result.matchedSkills} tone="ok" />
              <Chips title="Missing skills" items={result.missingSkills} tone="miss" />
              <Chips title="Extra skills on your resume" items={result.extraSkills} tone="extra" />
              <h3>How to improve</h3>
              <ul>{result.suggestions.map((s, i) => <li key={i}>{s}</li>)}</ul>
            </>
          )}
        </section>
      </div>

      <section className="card">
        <h2>Past analyses</h2>
        {!history.length && <p className="muted">No analyses yet.</p>}
        <ul className="history">
          {history.map((h) => (
            <li key={h._id}>
              <button className="link" onClick={() => setResult(h)}>
                {h.jobTitle || "Untitled role"}{h.company ? ` @ ${h.company}` : ""} — {h.overallScore}%
              </button>
              <span className="muted">{new Date(h.createdAt).toLocaleString()}</span>
              <button className="ghost small" onClick={() => remove(h._id)}>Delete</button>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
