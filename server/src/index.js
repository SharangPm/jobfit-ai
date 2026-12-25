import express from "express";
import cors from "cors";
import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { analyzeMatch } from "./matcher.js";
import { aiSuggestions } from "./ai.js";
import { createStore } from "./store.js";

const app = express();
app.use(cors());
app.use(express.json({ limit: "1mb" }));

const store = await createStore();

app.get("/api/health", (_req, res) =>
  res.json({ ok: true, aiConfigured: Boolean(process.env.OPENAI_API_KEY) })
);

app.post("/api/analyze", async (req, res) => {
  const { jobTitle = "", company = "", jobDescription = "", resumeText = "" } = req.body || {};
  if (jobDescription.trim().length < 50 || resumeText.trim().length < 50) {
    return res.status(400).json({
      error: "Paste a fuller job description and resume (at least 50 characters each).",
    });
  }
  const result = analyzeMatch({ jobTitle, jobDescription, resumeText });
  const ai = await aiSuggestions({
    jobTitle, jobDescription, resumeText, missingSkills: result.missingSkills,
  });
  const saved = await store.create({
    jobTitle: jobTitle.trim(),
    company: company.trim(),
    overallScore: result.overallScore,
    breakdown: result.breakdown,
    matchedSkills: result.matchedSkills,
    missingSkills: result.missingSkills,
    extraSkills: result.extraSkills,
    suggestions: ai || result.suggestions,
    aiPowered: Boolean(ai),
  });
  res.status(201).json(saved);
});

app.get("/api/analyses", async (_req, res) => res.json(await store.list()));
app.get("/api/analyses/:id", async (req, res) => {
  const found = await store.get(req.params.id);
  if (!found) return res.status(404).json({ error: "Analysis not found" });
  res.json(found);
});
app.delete("/api/analyses/:id", async (req, res) => {
  const removed = await store.remove(req.params.id);
  if (!removed) return res.status(404).json({ error: "Analysis not found" });
  res.status(204).end();
});

// In production, serve the built React app from the same server.
const clientDist = path.join(
  path.dirname(fileURLToPath(import.meta.url)), "..", "..", "client", "dist"
);
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get("*", (_req, res) => res.sendFile(path.join(clientDist, "index.html")));
}

// On Vercel the app runs as a serverless function (see /api/index.js);
// everywhere else (local, Render) it listens on a port as usual.
if (!process.env.VERCEL) {
  const port = process.env.PORT || 5000;
  app.listen(port, () => console.log(`JobFit AI API listening on http://localhost:${port}`));
}

export default app;
