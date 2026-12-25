// Optional LLM layer. If OPENAI_API_KEY is set (server-side only), we ask the
// model for sharper, JD-specific suggestions. Without a key -- or if the call
// fails for any reason -- the caller keeps the rule-based suggestions, so the
// app always works offline / without paid services.
export async function aiSuggestions({ jobTitle, jobDescription, resumeText, missingSkills }) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return null;
  const model = process.env.OPENAI_MODEL || "gpt-4o-mini";
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.4,
        messages: [
          {
            role: "system",
            content:
              "You are a resume coach. Reply with ONLY a JSON array of 4-6 short, concrete suggestion strings. " +
              "Never advise inventing experience the candidate does not have.",
          },
          {
            role: "user",
            content:
              `Target role: ${jobTitle || "(unspecified)"}\n` +
              `Missing skills detected: ${missingSkills.join(", ") || "none"}\n\n` +
              `JOB DESCRIPTION:\n${jobDescription.slice(0, 4000)}\n\nRESUME:\n${resumeText.slice(0, 4000)}`,
          },
        ],
      }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    const text = data.choices?.[0]?.message?.content || "";
    const parsed = JSON.parse(text.slice(text.indexOf("["), text.lastIndexOf("]") + 1));
    return Array.isArray(parsed) ? parsed.filter((s) => typeof s === "string").slice(0, 6) : null;
  } catch {
    return null; // graceful fallback: rule-based suggestions still apply
  } finally {
    clearTimeout(timer);
  }
}
