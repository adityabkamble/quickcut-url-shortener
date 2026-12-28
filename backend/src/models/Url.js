const mongoose = require("mongoose");
const urlSchema = new mongoose.Schema({
  code: { type: String, unique: true, index: true },
  url: { type: String, required: true },
  clicks: { type: Number, default: 0 },
  ownerEmail: { type: String, default: "", index: true },
  expiresAt: { type: Date, default: null },
  clickHistory: [{ at: { type: Date, default: Date.now }, referrer: { type: String, default: "" } }],
  createdAt: { type: Date, default: Date.now },
});
module.exports = mongoose.models.Url || mongoose.model("Url", urlSchema);
