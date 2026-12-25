# JobFit AI — Resume / Job Match Analyzer

Paste a **job description** and a **resume**, and JobFit AI tells you how well they
match: an overall score with a transparent breakdown, the skills you already prove,
the skills the job wants that your resume doesn't show, and concrete suggestions to
close the gap. Every analysis is saved so you can compare roles side by side.

Built with the MERN stack (React + Node/Express + MongoDB) plus an optional LLM
layer. **It runs with zero setup and no API keys** — the AI layer is an enhancement,
not a dependency.

## Why I built this

I'm actively applying for full-stack roles, and tailoring a resume per job
description is the highest-leverage step. JobFit AI automates the first pass of
that check: which required skills does my resume actually evidence, which are
missing, and how similar is the overall wording? It's the tool I use before
deciding what to emphasise for a given application.

## Features

- **Match score (0–100)** with breakdown: skill coverage + TF-IDF text similarity
  (raw cosine shown too — no black box).
- **Skill extraction** against a 50+ skill dictionary with aliases
  (`React.js` → React, `CI/CD`, `Socket.IO` → real-time, …), matched on word
  boundaries so substrings inside other words don't false-positive.
- **Matched / missing / extra skill chips** so gaps are obvious at a glance.
- **Improvement suggestions**: rule-based by default (quantify impact, mirror the
  job title, lead with strongest matches); sharper JD-specific suggestions from an
  LLM when `OPENAI_API_KEY` is configured.
- **History** of past analyses (view + delete), persisted in MongoDB or a local
  JSON file.
- **One-click sample data** so anyone can demo it in 10 seconds.

## Architecture

```
┌────────────────────────┐        REST / JSON        ┌──────────────────────────┐
│  React (Vite) client   │ ────────────────────────► │  Express API (Node.js)   │
│  - JD + resume inputs  │   POST /api/analyze       │  - matcher.js            │
│  - score ring + bars   │   GET  /api/analyses      │    skill extraction +    │
│  - skill chips         │   DELETE /api/analyses/:id│    TF-IDF cosine score   │
│  - history list        │                           │  - ai.js (optional LLM)  │
└────────────────────────┘                           │  - store.js (storage     │
                                                     │    abstraction)          │
                                                     └───────────┬──────────────┘
                                                                 │
                                          ┌──────────────────────┴──────────────────┐
                                          │ MONGODB_URI set → MongoDB (Mongoose)    │
                                          │ otherwise       → server/data/*.json    │
                                          └─────────────────────────────────────────┘
```

### How the score works

```
overall = 0.6 × skillCoverage + 0.4 × textSimilarity
skillCoverage  = matched JD skills / all JD skills        (0–100)
textSimilarity = min(100, TF-IDF cosine × 220)            (0–100, raw cosine also returned)
```

Skill coverage is weighted higher because recruiters and ATS filters screen on
skills first; text similarity catches overall wording/domain alignment that a
fixed dictionary misses. Pairwise resume-vs-JD cosine typically lands around
0.05–0.45, hence the ×220 display scaling.

### The AI layer (and its fallback)

- `OPENAI_API_KEY` set → the server asks the model (default `gpt-4o-mini`,
  override with `OPENAI_MODEL`) for 4–6 concrete, JD-specific suggestions,
  with a 15s timeout. The response is parsed defensively.
- No key, timeout, or any API error → the built-in rule-based suggestions are
  used instead. The app never breaks because an AI provider is down or unpaid.
- The key lives **only** in server environment variables; it is never sent to
  or readable from the browser.

## Tech stack

| Layer | Choice |
|---|---|
| Frontend | React 18 + Vite, plain CSS (no UI framework) |
| Backend | Node.js + Express (ES modules) |
| Database | MongoDB via Mongoose, with automatic local-JSON fallback |
| Matching | Custom skill dictionary + TF-IDF cosine similarity |
| AI (optional) | OpenAI chat completions, server-side, graceful fallback |
| Tests | Node's built-in test runner (`node --test`) |

## Setup

```bash
git clone https://github.com/SharangPm/jobfit-ai.git
cd jobfit-ai
npm run install:all        # installs server + client dependencies
cp .env.example .env       # optional: add MONGODB_URI / OPENAI_API_KEY
npm run dev                # API on :5000, client on :5173 (proxied)
```

Open http://localhost:5173 and click **Load sample**, then **Analyze match**.

Production build (the Express server serves the built client):

```bash
npm run build
npm start                  # http://localhost:5000
```

Tests:

```bash
npm test
```

### Environment variables

| Variable | Required | Purpose |
|---|---|---|
| `PORT` | No (5000) | API port |
| `MONGODB_URI` | No | Use MongoDB instead of the local JSON store |
| `OPENAI_API_KEY` | No | Enable LLM suggestions (server-side only) |
| `OPENAI_MODEL` | No (`gpt-4o-mini`) | Model for suggestions |

## API

| Method | Route | Description |
|---|---|---|
| GET | `/api/health` | `{ ok, aiConfigured }` |
| POST | `/api/analyze` | Body `{ jobTitle, company, jobDescription, resumeText }` → saved analysis |
| GET | `/api/analyses` | All past analyses, newest first |
| GET | `/api/analyses/:id` | One analysis |
| DELETE | `/api/analyses/:id` | Delete an analysis |

## Screenshots

<!-- Add real screenshots here: docs/dashboard.png, docs/history.png -->
- **Dashboard** — two-panel layout: JD + resume inputs on the left; score ring,
  coverage/similarity bars, matched (green) / missing (red) / extra (indigo)
  skill chips and the suggestion list on the right.
- **History** — past analyses with role, company, score and timestamp; click to
  reload a result, delete to remove it.

## Interview talking points

1. **How the score is calculated, and its limits.** 60% skill coverage from a
   curated alias dictionary + 40% TF-IDF cosine. Limits: the dictionary can't
   know a skill it doesn't list, keyword presence isn't proficiency, and IDF
   computed over just two documents is a pairwise approximation — with a corpus
   of JDs you'd compute IDF globally, and embeddings would catch semantic
   matches ("built APIs" ≈ "backend development") that keywords miss.
2. **Keyword matching vs semantic matching.** Keywords are precise, explainable
   and free — a recruiter can see *why* a skill matched. Embeddings handle
   synonyms and phrasing but are opaque and cost money/latency. This project
   deliberately does the explainable layer first and treats the LLM as an
   enhancement, which is how I'd sequence it in production too.
3. **Keeping secrets server-side with a graceful fallback.** The OpenAI key is
   only read in `server/src/ai.js`; the browser never sees it. If the key is
   absent or the call fails/times out, rule-based suggestions take over, so the
   product works offline and in demos without paid services.
4. **Storage abstraction.** Routes depend on a small store interface
   (`create/list/get/remove`) with two implementations — Mongoose/MongoDB for
   production, a JSON file for zero-setup local runs. Swapping in Postgres
   later means writing one more implementation, not touching the routes.
5. **Honesty in the UX.** The raw cosine value and the suggestion source
   (LLM vs rule engine) are shown in the UI, and suggestions never advise
   inventing experience — the tool flags gaps to close or evidence to surface,
   not keywords to stuff.

## Roadmap

- PDF/DOCX resume upload with text extraction
- Embedding-based semantic similarity alongside TF-IDF
- Per-user accounts and saved resumes
- Skill dictionary packs per role (frontend, backend, data, DevOps)

## Deploy (free)

**Vercel** — import this repo at vercel.com/new; `vercel.json` builds the
client and runs the Express API as a serverless function (`api/index.js`).
**Render** — New → Blueprint → select this repo; `render.yaml` creates a free
web service serving the built client + API from one process.

Both work with zero env vars. For persistent history set `MONGODB_URI`
(free MongoDB Atlas); without it history is ephemeral on free tiers.
Optionally set `OPENAI_API_KEY` for LLM suggestions.

## License

MIT
