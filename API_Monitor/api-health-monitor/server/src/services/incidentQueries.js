const Incident = require('../models/Incident');

function toDTO(i) {
  const end = i.resolvedAt ? new Date(i.resolvedAt) : new Date();
  return {
    id: String(i._id),
    monitor: i.monitor && i.monitor._id ? { id: String(i.monitor._id), name: i.monitor.name } : { id: String(i.monitor), name: 'Deleted monitor' },
    status: i.open ? 'open' : 'resolved',
    startedAt: i.startedAt,
    resolvedAt: i.resolvedAt || null,
    durationMs: end - new Date(i.startedAt),
    cause: i.cause,
    errorType: i.errorType || null,
  };
}

async function listIncidents({ status, monitorId } = {}) {
  const filter = {};
  if (status === 'open') filter.open = true;
  if (status === 'resolved') filter.open = false;
  if (monitorId) filter.monitor = monitorId;
  const rows = await Incident.find(filter).sort({ startedAt: -1 }).limit(200).populate('monitor', 'name').lean();
  return rows.map(toDTO);
}

module.exports = { listIncidents };
