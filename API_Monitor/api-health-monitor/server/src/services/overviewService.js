const Monitor = require('../models/Monitor');
const Incident = require('../models/Incident');
const { DAY, windowSummary, overallSeries } = require('./statsService');

async function getOverview() {
  const now = Date.now();
  const [monitors, today, yesterday, openIncidents, incidents30d, series] = await Promise.all([
    Monitor.find().select('status paused').lean(),
    windowSummary(null, new Date(now - DAY)),
    windowSummary(null, new Date(now - 2 * DAY), new Date(now - DAY)),
    Incident.countDocuments({ open: true }),
    Incident.countDocuments({ startedAt: { $gte: new Date(now - 30 * DAY) } }),
    overallSeries(),
  ]);

  const counts = { total: monitors.length, up: 0, degraded: 0, down: 0, paused: 0, pending: 0 };
  for (const m of monitors) counts[m.paused ? 'paused' : m.status] += 1;

  const delta = (a, b) => (a == null || b == null ? null : Math.round((a - b) * 100) / 100);
  return {
    counts,
    uptime24h: today.uptime,
    uptimeDelta: delta(today.uptime, yesterday.uptime),
    avgMs24h: today.avgMs,
    avgMsDelta: delta(today.avgMs, yesterday.avgMs),
    openIncidents,
    incidents30d,
    series,
  };
}

module.exports = { getOverview };
