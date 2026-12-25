import { SKILLS } from "./skills.js";

const STOPWORDS = new Set(
  ("a an the and or of to in for with on at by from as is are be will you your we our " +
   "this that it its who what when where which how all any can should must have has " +
   "experience years year work working team role job candidate skills skill strong " +
   "knowledge understanding ability abilities plus etc including include required " +
   "requirements responsibilities looking join help build building develop development")
    .split(" ")
);

export function normalize(text = "") {
  return ` ${String(text).toLowerCase().replace(/[^a-z0-9+#./\s-]/g, " ")} `;
}

// A skill counts as present if any of its aliases appears as a whole phrase.
export function extractSkills(text) {
  const haystack = normalize(text);
  const found = [];
  for (const [skill, aliases] of Object.entries(SKILLS)) {
    const hit = aliases.some((alias) => {
      const needle = alias.toLowerCase();
      // Word-boundary-ish check that still allows symbols like c# or node.js
      const idx = haystack.indexOf(needle);
      if (idx === -1) return false;
      const before = haystack[idx - 1] || " ";
      const after = haystack[idx + needle.length] || " ";
      return /[\s,;|/()\-]/.test(before) && /[\s,;|/()\-.]/.test(after);
    });
    if (hit) found.push(skill === "CI_CD" ? "CI/CD" : skill);
  }
  return found;
}

export function tokenize(text) {
  return normalize(text)
    .split(/[^a-z0-9+#.]+/)
    .filter((t) => t.length > 2 && !STOPWORDS.has(t));
}

// TF-IDF cosine similarity between two documents.
// IDF is computed over just these two docs, so terms shared by both are
// down-weighted less than in a big corpus -- fine for a pairwise match,
// and the README explains this limitation.
export function tfidfCosine(aText, bText) {
  const a = tokenize(aText);
  const b = tokenize(bText);
  if (!a.length || !b.length) return 0;
  const tf = (tokens) => {
    const m = new Map();
    for (const t of tokens) m.set(t, (m.get(t) || 0) + 1);
    for (const [k, v] of m) m.set(k, v / tokens.length);
    return m;
  };
  const tfA = tf(a);
  const tfB = tf(b);
  const vocab = new Set([...tfA.keys(), ...tfB.keys()]);
  let dot = 0, normA = 0, normB = 0;
  for (const term of vocab) {
    const df = (tfA.has(term) ? 1 : 0) + (tfB.has(term) ? 1 : 0);
    const idf = Math.log(3 / (1 + df)) + 1; // smoothed, always positive
    const va = (tfA.get(term) || 0) * idf;
    const vb = (tfB.get(term) || 0) * idf;
    dot += va * vb;
    normA += va * va;
    normB += vb * vb;
  }
  if (!normA || !normB) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

export function ruleBasedSuggestions({ missingSkills, matchedSkills, resumeText, jobTitle }) {
  const suggestions = [];
  if (missingSkills.length) {
    suggestions.push(
      `Add evidence for the top missing skills (${missingSkills.slice(0, 5).join(", ")}) ` +
      `only where you genuinely have it -- a project bullet beats a bare keyword list.`
    );
  }
  if (!/\d+\s*(%|percent|users|requests|ms|seconds|x\b)/i.test(resumeText)) {
    suggestions.push(
      "Quantify impact: add numbers to bullets (users served, % improvement, response time, records processed)."
    );
  }
  if (jobTitle && !normalize(resumeText).includes(jobTitle.toLowerCase())) {
    suggestions.push(
      `Mirror the target title "${jobTitle}" in your summary if it honestly describes your work -- ATS and recruiters scan for it.`
    );
  }
  if (matchedSkills.length) {
    suggestions.push(
      `Lead with your strongest matches (${matchedSkills.slice(0, 5).join(", ")}) in the summary and first experience bullets.`
    );
  }
  suggestions.push(
    "Use the job description's exact wording for tools you know (e.g. \"REST APIs\" not just \"APIs\") so keyword filters find them."
  );
  return suggestions;
}

export function analyzeMatch({ jobTitle = "", jobDescription, resumeText }) {
  const jdSkills = extractSkills(jobDescription);
  const resumeSkills = extractSkills(resumeText);
  const matchedSkills = jdSkills.filter((s) => resumeSkills.includes(s));
  const missingSkills = jdSkills.filter((s) => !resumeSkills.includes(s));
  const extraSkills = resumeSkills.filter((s) => !jdSkills.includes(s));

  const skillCoverage = jdSkills.length
    ? Math.round((matchedSkills.length / jdSkills.length) * 100)
    : 0;
  const cosine = tfidfCosine(jobDescription, resumeText);
  // Pairwise cosine for resume-vs-JD typically lands in 0.05-0.45, so scale
  // it onto 0-100 for display; the raw value is returned too for honesty.
  const textSimilarity = Math.min(100, Math.round(cosine * 220));
  const overallScore = Math.round(0.6 * skillCoverage + 0.4 * textSimilarity);

  return {
    overallScore,
    breakdown: { skillCoverage, textSimilarity, rawCosine: Number(cosine.toFixed(4)) },
    matchedSkills,
    missingSkills,
    extraSkills,
    suggestions: ruleBasedSuggestions({ missingSkills, matchedSkills, resumeText, jobTitle }),
  };
}
