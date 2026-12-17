const mongoose = require('mongoose');

// Single-document collection (key = "default").
const settingsSchema = new mongoose.Schema({
  key: { type: String, default: 'default', unique: true },
  webhookUrl: { type: String, default: '' },
  notifyOnOpen: { type: Boolean, default: true },
  notifyOnRecovery: { type: Boolean, default: true },
  notifyOnDegraded: { type: Boolean, default: false },
  retentionDays: { type: Number, default: 90 },
  defaultIntervalSec: { type: Number, default: 300 },
  defaultMaxResponseMs: { type: Number, default: 1000 },
});

module.exports = mongoose.model('Settings', settingsSchema);
