import { test } from "node:test";
import assert from "node:assert/strict";
import { extractSkills, tfidfCosine, analyzeMatch } from "../src/matcher.js";

test("extractSkills finds canonical skills via aliases", () => {
  const skills = extractSkills("Built React.js apps with Node and MongoDB, deployed via CI/CD on AWS.");
  assert.ok(skills.includes("React"));
  assert.ok(skills.includes("Node.js"));
  assert.ok(skills.includes("MongoDB"));
  assert.ok(skills.includes("CI/CD"));
  assert.ok(skills.includes("AWS"));
});

test("extractSkills does not match substrings inside other words", () => {
  assert.ok(!extractSkills("I enjoy javascripting around").includes("JavaScript"));
});

test("tfidfCosine is higher for similar texts", () => {
  const jd = "React Node Express MongoDB REST APIs";
  assert.ok(tfidfCosine(jd, jd) > tfidfCosine(jd, "cooking gardening painting hiking"));
});

test("analyzeMatch scores a strong match above a weak one", () => {
  const jd = "Full Stack Developer with React, Node.js, Express, MongoDB, REST APIs, Git and Docker experience building web applications.";
  const strong = analyzeMatch({ jobDescription: jd, resumeText: "Full Stack Developer: React, Node.js, Express, MongoDB, REST APIs, Git, Docker. Built web applications for 500 users." });
  const weak = analyzeMatch({ jobDescription: jd, resumeText: "Accountant skilled in bookkeeping, tax filing and spreadsheet reporting for small businesses over many years." });
  assert.ok(strong.overallScore > weak.overallScore);
  assert.ok(strong.matchedSkills.includes("React"));
  assert.ok(weak.missingSkills.includes("React"));
});
