require("dotenv").config();
const express = require("express");
const cors = require("cors");
const rateLimit = require("express-rate-limit");
const mongoose = require("mongoose");
const { nanoid } = require("nanoid");
const { isValidUrl, isValidAlias } = require("./validation");

const app = express();
app.use(cors());
app.use(express.json());
app.use("/api/", rateLimit({ windowMs: 15 * 60 * 1000, max: 100 }));

const linkSchema = new mongoose.Schema({
  code: { type: String, unique: true, index: true },
  url: { type: String, required: true },
  clicks: { type: Number, default: 0 },
  clickHistory: [{ at: { type: Date, default: Date.now }, referrer: String }],
  createdAt: { type: Date, default: Date.now },
});
const Link = mongoose.model("Link", linkSchema);

app.post("/api/shorten", async (req, res) => {
  const { url, alias } = req.body || {};
  if (!isValidUrl(url)) return res.status(400).json({ error: "Invalid URL" });
  if (alias && !isValidAlias(alias)) {
    return res.status(400).json({ error: "Alias must be 3-30 letters, numbers, - or _" });
  }
  const code = alias || nanoid(7);
  try {
    const link = await Link.create({ code, url });
    return res.status(201).json({ code: link.code, shortUrl: `${req.protocol}://${req.get("host")}/${link.code}` });
  } catch (err) {
    if (err.code === 11000) return res.status(409).json({ error: "Alias already taken" });
    return res.status(500).json({ error: "Server error" });
  }
});

app.get("/api/stats/:code", async (req, res) => {
  const link = await Link.findOne({ code: req.params.code });
  if (!link) return res.status(404).json({ error: "Not found" });
  return res.json({ code: link.code, url: link.url, clicks: link.clicks, clickHistory: link.clickHistory.slice(-20) });
});

app.get("/:code", async (req, res) => {
  const link = await Link.findOne({ code: req.params.code });
  if (!link) return res.status(404).send("Link not found");
  link.clicks += 1;
  link.clickHistory.push({ referrer: req.get("referer") || "" });
  await link.save();
  return res.redirect(link.url);
});

const port = process.env.PORT || 5000;
mongoose.connect(process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/quickcut")
  .then(() => app.listen(port, () => console.log(`QuickCut API on port ${port}`)))
  .catch((err) => { console.error(err); process.exit(1); });
