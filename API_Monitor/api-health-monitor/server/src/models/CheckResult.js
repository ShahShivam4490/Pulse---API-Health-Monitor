const mongoose = require('mongoose');

const checkResultSchema = new mongoose.Schema({
  monitor: { type: mongoose.Schema.Types.ObjectId, ref: 'Monitor', required: true },
  checkedAt: { type: Date, default: Date.now },
  status: { type: String, enum: ['up', 'degraded', 'down'], required: true },
  statusCode: Number,
  responseTimeMs: Number,
  // timeout | dns | connection | ssl | blocked | http_4xx | http_5xx | status_mismatch | content
  errorType: String,
  reason: String,
});

// Most queries are "results of monitor X in a time window".
checkResultSchema.index({ monitor: 1, checkedAt: -1 });
// The TTL index is created/updated by settingsService.applyRetention so a persisted
// retention change cannot conflict with schema index options on the next restart.

module.exports = mongoose.model('CheckResult', checkResultSchema);
