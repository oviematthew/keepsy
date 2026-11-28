// Reads and writes the clip history to a single JSON file.
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const MAX_UNPINNED = 500;
const MAX_CHARS = 100_000;

function detectType(text) {
  const t = text.trim();
  if (/^#(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(t)) return "color";
  if (/^(?:rgb|hsl)a?\([^)]*\)$/i.test(t)) return "color";
  if (/^https?:\/\/\S+$/i.test(t)) return "link";
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t)) return "email";
  if (/^[[{]/.test(t)) {
    try { JSON.parse(t); return "json"; } catch {}
  }
  const lines = t.split("\n");
  const codey = /[;{}]\s*$|^\s*(const|let|var|function|import|export|return|if|for|def|class|<\/?[a-z][\w-]*)\b/;
  if (lines.length > 1 && lines.filter((l) => codey.test(l)).length >= Math.min(2, lines.length)) return "code";
  return "text";
}

class Store {
  constructor(dir) {
    this.file = path.join(dir, "clips.json");
    this.clips = [];
    this.saveTimer = null;
    this.load();
  }

  load() {
    try {
      const data = JSON.parse(fs.readFileSync(this.file, "utf8"));
      this.clips = Array.isArray(data.clips) ? data.clips : [];
    } catch {
      this.clips = [];
    }
  }

  // Debounced, atomic write: write to a temp file then rename over the original.
  save() {
    clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => this.flush(), 250);
  }

  flush() {
    clearTimeout(this.saveTimer);
    const tmp = this.file + ".tmp";
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    fs.writeFileSync(tmp, JSON.stringify({ version: 1, clips: this.clips }, null, 2));
    fs.renameSync(tmp, this.file);
  }

  list() {
    return [...this.clips].sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return b.lastUsedAt - a.lastUsedAt;
    });
  }

  add(text) {
    if (!text || !text.trim() || text.length > MAX_CHARS) return false;
    const now = Date.now();
    const existing = this.clips.find((c) => c.text === text);
    if (existing) {
      existing.lastUsedAt = now;
      existing.count = (existing.count || 1) + 1;
    } else {
      this.clips.push({
        id: crypto.randomUUID(),
        text,
        type: detectType(text),
        pinned: false,
        createdAt: now,
        lastUsedAt: now,
        count: 1,
      });
      this.trim();
    }
    this.save();
    return true;
  }

  trim() {
    const unpinned = this.clips.filter((c) => !c.pinned).sort((a, b) => b.lastUsedAt - a.lastUsedAt);
    if (unpinned.length <= MAX_UNPINNED) return;
    const drop = new Set(unpinned.slice(MAX_UNPINNED).map((c) => c.id));
    this.clips = this.clips.filter((c) => !drop.has(c.id));
  }

  get(id) {
    return this.clips.find((c) => c.id === id);
  }

  touch(id) {
    const c = this.get(id);
    if (c) { c.lastUsedAt = Date.now(); this.save(); }
    return c;
  }

  togglePin(id) {
    const c = this.get(id);
    if (c) { c.pinned = !c.pinned; this.save(); }
  }

  remove(id) {
    this.clips = this.clips.filter((c) => c.id !== id);
    this.save();
  }

  clearUnpinned() {
    this.clips = this.clips.filter((c) => c.pinned);
    this.save();
  }
}

module.exports = { Store, detectType };
