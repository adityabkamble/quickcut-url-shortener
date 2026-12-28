require("dotenv").config();
const express = require("express");
const cors = require("cors");
const rateLimit = require("express-rate-limit");
const mongoose = require("mongoose");
const { nanoid } = require("nanoid");
const path = require("path");
const fs = require("fs");
const { isValidUrl, isValidAlias } = require("./validation");
const Link = require("./models/Url");

const app = express();
const { TtlCache, requireApiKey, summariseClicks } = require('./features');
const linkCache = new TtlCache(60000);
app.set("trust proxy", 1);
app.use(cors());
app.use(express.json());
app.use("/api/", rateLimit({ windowMs: 15 * 60 * 1000, max: 100 }));

// Storage: MongoDB when MONGODB_URI is set, otherwise in-memory.
// In-memory mode lets the free demo run with no database account, but
// links are lost when the server restarts or sleeps. Set MONGODB_URI
// (e.g. a free MongoDB Atlas cluster) for persistent links.
const useMongo = Boolean(process.env.MONGODB_URI);
const memory = new Map();

async function findLink(code) {
  return useMongo ? Link.findOne({ code }) : memory.get(code) || null;
}
async function createLink(doc) {
  if (useMongo) return Link.create(doc);
  const entry = { clicks: 0, clickHistory: [], createdAt: new Date(), ...doc };
  memory.set(doc.code, entry);
  return entry;
}
async function recordClick(link, req) {
  link.clicks += 1;
  link.clickHistory.push({ at: new Date(), referrer: req.get("referer") || "" });
  if (useMongo) await link.save();
}
function baseUrl(req) {
  return (process.env.BASE_URL || `${req.protocol}://${req.get("host")}`).replace(/\/$/, "");
}

app.get("/health", (req, res) =>
  res.json({ ok: true, storage: useMongo ? "mongodb" : "in-memory", persistent: useMongo })
);

app.post("/api/shorten", requireApiKey, async (req, res) => {
  const { url, alias } = req.body || {};
  if (!isValidUrl(url)) return res.status(400).json({ error: "Invalid URL" });
  if (alias && !isValidAlias(alias)) {
    return res.status(400).json({ error: "Alias must be 3-30 chars: letters, numbers, - or _" });
  }
  const code = alias || nanoid(7);
  try {
    if (await findLink(code)) return res.status(409).json({ error: "Alias already taken" });
    const link = await createLink({ code, url });
    res.status(201).json({ code: link.code, url: link.url, shortUrl: `${baseUrl(req)}/${link.code}` });
  } catch (e) {
    res.status(500).json({ error: "Server error" });
  }
});

app.get("/api/stats/:code", async (req, res) => {
  let link = linkCache.get(req.params.code);
    if (!link) { link = await findLink(req.params.code); if (link) linkCache.set(req.params.code, link); }
  if (!link) return res.status(404).json({ error: "Not found" });
  res.json({
    code: link.code,
    url: link.url,
    clicks: link.clicks,
    createdAt: link.createdAt,
    clickHistory: link.clickHistory.slice(-20),
  });
});

app.get("/api/analytics/:code", requireApiKey, async (req, res) => { const link = await findLink(req.params.code); if (!link) return res.status(404).json({ error: "Link not found" }); res.json({ code: req.params.code, clicks: link.clicks, ...summariseClicks(link.clickHistory) }); });
// Serve the built frontend in single-service deployments, when present.
const distDir = path.join(__dirname, "../../frontend/dist");
const hasFrontend = fs.existsSync(path.join(distDir, "index.html"));
if (hasFrontend) app.use(express.static(distDir));

app.get("/:code", async (req, res) => {
  const link = await findLink(req.params.code);
  if (!link) {
    if (hasFrontend && req.accepts("html")) return res.status(404).sendFile(path.join(distDir, "index.html"));
    return res.status(404).json({ error: "Not found" });
  }
  await recordClick(link, req);
  res.redirect(link.url);
});

const PORT = process.env.PORT || 5000;
async function start() {
  if (process.env.NODE_ENV === 'production' && !process.env.MONGODB_URI) {
    console.error('MONGODB_URI is required in production so links persist across restarts.');
    process.exit(1);
  }
  if (useMongo) {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log("MongoDB connected");
  } else {
    console.log("No MONGODB_URI — in-memory storage (links reset on restart)");
  }
  app.listen(PORT, () => console.log(`QuickCut running on port ${PORT}`));
}
start().catch((e) => { console.error(e); process.exit(1); });
