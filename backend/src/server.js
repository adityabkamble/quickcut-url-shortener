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
const { TtlCache, requireApiKey, summariseClicks, hashPassword, verifyPassword, signToken, verifyToken, expiryFromDays, isExpired, qrImageUrl } = require("./features");
const linkCache = new TtlCache(60000);
const JWT_SECRET = process.env.JWT_SECRET || process.env.API_KEY || "quickcut-dev-secret-change-me";
app.set("trust proxy", 1);
app.use(cors());
app.use(express.json());
app.use("/api/", rateLimit({ windowMs: 15 * 60 * 1000, max: 300 }));
const useMongo = Boolean(process.env.MONGODB_URI);
const memory = new Map();
const users = new Map();
async function findLink(code) { const hit = linkCache.get(code); if (hit) return hit; let doc = null; if (useMongo) doc = await Link.findOne({ code }); else doc = memory.get(code) || null; if (doc) linkCache.set(code, doc); return doc; }
async function saveLink(doc) { if (useMongo) { const created = await Link.create(doc); linkCache.set(created.code, created); return created; } memory.set(doc.code, doc); linkCache.set(doc.code, doc); return doc; }
async function recordClick(doc, referrer) { doc.clicks += 1; doc.clickHistory = doc.clickHistory || []; doc.clickHistory.push({ at: new Date(), referrer: referrer || "" }); if (useMongo && doc.save) await doc.save(); linkCache.set(doc.code, doc); }
function publicLink(req, doc) { const shortUrl = req.protocol + "://" + req.get("host") + "/" + doc.code; return { code: doc.code, url: doc.url, shortUrl, clicks: doc.clicks, createdAt: doc.createdAt, expiresAt: doc.expiresAt || null, expired: isExpired(doc), ownerEmail: doc.ownerEmail || "", qrImageUrl: qrImageUrl(shortUrl) }; }
function currentUser(req) { const h = req.get("authorization") || ""; return h.startsWith("Bearer ") ? verifyToken(h.slice(7), JWT_SECRET) : null; }
function requireUser(req, res, next) { const user = currentUser(req); if (!user) return res.status(401).json({ error: "Login required" }); req.user = user; next(); }
const User = mongoose.models.User || mongoose.model("User", new mongoose.Schema({ email: { type: String, unique: true }, passwordHash: String, createdAt: { type: Date, default: Date.now } }));
app.get("/api/health", (req, res) => res.json({ ok: true, storage: useMongo ? "mongodb" : "in-memory" }));
app.post("/api/auth/register", async (req, res) => { const email = String(req.body.email || "").trim().toLowerCase(); const password = String(req.body.password || ""); if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || password.length < 8) return res.status(400).json({ error: "Valid email and password of 8+ characters required" }); try { if (useMongo) { if (await User.findOne({ email })) return res.status(409).json({ error: "Account already exists" }); await User.create({ email, passwordHash: hashPassword(password) }); } else { if (users.has(email)) return res.status(409).json({ error: "Account already exists" }); users.set(email, { email, passwordHash: hashPassword(password) }); } res.status(201).json({ email, token: signToken({ email }, JWT_SECRET), storage: useMongo ? "mongodb" : "in-memory (accounts reset on restart)" }); } catch (e) { res.status(500).json({ error: "Registration failed" }); } });
app.post("/api/auth/login", async (req, res) => { const email = String(req.body.email || "").trim().toLowerCase(); const password = String(req.body.password || ""); const user = useMongo ? await User.findOne({ email }) : users.get(email); if (!user || !verifyPassword(password, user.passwordHash)) return res.status(401).json({ error: "Invalid email or password" }); res.json({ email, token: signToken({ email }, JWT_SECRET) }); });
app.get("/api/my/links", requireUser, async (req, res) => { const docs = useMongo ? await Link.find({ ownerEmail: req.user.email }).sort({ createdAt: -1 }) : [...memory.values()].filter((d) => d.ownerEmail === req.user.email); res.json({ links: docs.map((d) => publicLink(req, d)) }); });
app.delete("/api/my/links/:code", requireUser, async (req, res) => { const doc = await findLink(req.params.code); if (!doc || doc.ownerEmail !== req.user.email) return res.status(404).json({ error: "Link not found" }); if (useMongo) await Link.deleteOne({ code: doc.code }); else memory.delete(doc.code); linkCache.set(doc.code, null); res.json({ deleted: doc.code }); });
app.post("/api/shorten", requireApiKey(process.env.API_KEY), async (req, res) => { try { const { url, alias, expiresInDays } = req.body; if (!isValidUrl(url)) return res.status(400).json({ error: "Enter a valid http(s) URL" }); if (alias && !isValidAlias(alias)) return res.status(400).json({ error: "Alias must be 3-30 letters, numbers, - or _" }); const code = alias || nanoid(7); if (await findLink(code)) return res.status(409).json({ error: "That alias is already taken" }); const user = currentUser(req); const doc = await saveLink({ code, url, clicks: 0, clickHistory: [], createdAt: new Date(), ownerEmail: user ? user.email : "", expiresAt: expiryFromDays(expiresInDays) }); res.status(201).json(publicLink(req, doc)); } catch (err) { console.error(err); res.status(500).json({ error: "Could not shorten that link" }); } });
app.get("/api/stats/:code", async (req, res) => { const doc = await findLink(req.params.code); if (!doc) return res.status(404).json({ error: "Link not found" }); res.json({ ...publicLink(req, doc), ...summariseClicks(doc.clickHistory || []) }); });
app.get("/api/qr/:code", async (req, res) => { const doc = await findLink(req.params.code); if (!doc) return res.status(404).json({ error: "Link not found" }); res.redirect(qrImageUrl(req.protocol + "://" + req.get("host") + "/" + doc.code)); });
const dist = path.join(__dirname, "../../frontend/dist");
if (fs.existsSync(dist)) { app.use(express.static(dist)); }
app.get("/:code", async (req, res) => { const doc = await findLink(req.params.code); if (!doc) { if (fs.existsSync(dist)) return res.sendFile(path.join(dist, "index.html")); return res.status(404).send("Link not found"); } if (isExpired(doc)) return res.status(410).send("This link has expired"); await recordClick(doc, req.get("referer")); res.redirect(302, doc.url); });
const PORT = process.env.PORT || 5000;
async function start() { if (useMongo) await mongoose.connect(process.env.MONGODB_URI); app.listen(PORT, () => console.log("QuickCut running on " + PORT + " (" + (useMongo ? "mongodb" : "in-memory") + ")")); }
if (require.main === module) start();
module.exports = app;
