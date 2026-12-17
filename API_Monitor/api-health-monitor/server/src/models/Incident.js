const mongoose = require('mongoose');

const incidentSchema = new mongoose.Schema({
  monitor: { type: mongoose.Schema.Types.ObjectId, ref: 'Monitor', required: true },
  startedAt: { type: Date, required: true },
  resolvedAt: Date,
  open: { type: Boolean, default: true },
  cause: String,
  errorType: String,
});

incidentSchema.index({ startedAt: -1 });
// A monitor can have at most ONE open incident. The database enforces it, so two checks
// finishing at the same moment can never create duplicates.
incidentSchema.index({ monitor: 1 }, { unique: true, partialFilterExpression: { open: true } });

module.exports = mongoose.model('Incident', incidentSchema);
