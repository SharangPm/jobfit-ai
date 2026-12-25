import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import crypto from "node:crypto";

// Storage abstraction with two implementations behind one interface:
//  - MongoDB (Mongoose) when MONGODB_URI is set -- the production path.
//  - A local JSON file otherwise -- so the app runs with zero setup.
// The routes never know which one is active.
// Vercel's filesystem is read-only except /tmp; history there is ephemeral,
// so set MONGODB_URI in production for persistent history.
const dataDir = process.env.VERCEL
  ? "/tmp/jobfit-ai-data"
  : path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "data");
const dataFile = path.join(dataDir, "analyses.json");

class FileStore {
  async #read() {
    try { return JSON.parse(await fs.readFile(dataFile, "utf8")); }
    catch { return []; }
  }
  async #write(rows) {
    await fs.mkdir(dataDir, { recursive: true });
    await fs.writeFile(dataFile, JSON.stringify(rows, null, 2));
  }
  async create(doc) {
    const rows = await this.#read();
    const saved = { _id: crypto.randomUUID(), createdAt: new Date().toISOString(), ...doc };
    rows.unshift(saved);
    await this.#write(rows);
    return saved;
  }
  async list() { return this.#read(); }
  async get(id) { return (await this.#read()).find((r) => r._id === id) || null; }
  async remove(id) {
    const rows = await this.#read();
    const next = rows.filter((r) => r._id !== id);
    await this.#write(next);
    return next.length !== rows.length;
  }
}

class MongoStore {
  constructor(model) { this.model = model; }
  async create(doc) { return (await this.model.create(doc)).toObject(); }
  async list() { return this.model.find().sort({ createdAt: -1 }).lean(); }
  async get(id) { return this.model.findById(id).lean().catch(() => null); }
  async remove(id) {
    const r = await this.model.findByIdAndDelete(id).catch(() => null);
    return Boolean(r);
  }
}

export async function createStore() {
  if (process.env.MONGODB_URI) {
    const mongoose = (await import("mongoose")).default;
    await mongoose.connect(process.env.MONGODB_URI);
    const schema = new mongoose.Schema(
      {
        jobTitle: String,
        company: String,
        overallScore: Number,
        breakdown: Object,
        matchedSkills: [String],
        missingSkills: [String],
        extraSkills: [String],
        suggestions: [String],
        aiPowered: Boolean,
      },
      { timestamps: true }
    );
    console.log("Storage: MongoDB");
    return new MongoStore(mongoose.model("Analysis", schema));
  }
  console.log("Storage: local JSON file (set MONGODB_URI to use MongoDB)");
  return new FileStore();
}
