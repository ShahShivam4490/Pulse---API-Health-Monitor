const mongoose = require('mongoose');

const headerSchema = new mongoose.Schema({ key: String, value: String }, { _id: false });

const monitorSchema = new mongoose.Schema(
  {
    // ---- what the user configures ----
    name: { type: String, required: true, trim: true, maxlength: 100 },
    url: { type: String, required: true },
    method: { type: String, enum: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD'], default: 'GET' },
    headers: [headerSchema],
    body: { type: String, default: '' },
    intervalSec: { type: Number, required: true },
    timeoutMs: { type: Number, default: 10000 },
    rules: {
      expectedStatus: { type: String, default: '200-299' },
      maxResponseMs: { type: Number, default: 1000 },
      bodyContains: { type: String, default: '' },
      failuresToOpen: { type: Number, default: 3 },
    },
    paused: { type: Boolean, default: false },

    // ---- state maintained by the checker ----
    status: { type: String, enum: ['pending', 'up', 'degraded', 'down'], default: 'pending' },
    lastCheckedAt: Date,
    lastResponseMs: Number,
    lastStatusCode: Number,
    lastReason: String,
    consecutiveFailures: { type: Number, default: 0 },
    failingSince: Date,
    nextCheckAt: { type: Date, default: Date.now, index: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Monitor', monitorSchema);
