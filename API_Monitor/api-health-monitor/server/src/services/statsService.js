/** Read-side queries: uptime %, response-time series, error breakdowns. All use MongoDB aggregation. */
const mongoose = require('mongoose');
const CheckResult = require('../models/CheckResult');

const MIN = 60_000;
const HOUR = 3_600_000;
const DAY = 86_400_000;
const RANGES = { '1h': { ms: HOUR, bucket: MIN }, '24h': { ms: DAY, bucket: 15 * MIN }, '7d': { ms: 7 * DAY, bucket: HOUR } };

const oid = (id) => new mongoose.Types.ObjectId(String(id));
const round = (n, d = 2) => (n == null ? null : Math.round(n * 10 ** d) / 10 ** d);

// Reusable aggregation snippets
const isDown = { $eq: ['$status', 'down'] };
const failedCount = { $sum: { $cond: [isDown, 1, 0] } };
const okResponseSum = { $sum: { $cond: [isDown, 0, '$responseTimeMs'] } };
const okCount = { $sum: { $cond: [isDown, 0, 1] } };
const bucketOf = (ms) => ({ $subtract: [{ $toLong: '$checkedAt' }, { $mod: [{ $toLong: '$checkedAt' }, ms] }] });

function summarize(r) {
  if (!r || !r.total) return { total: 0, failed: 0, uptime: null, avgMs: null };
  return {
    total: r.total,
    failed: r.failed,
    uptime: round(((r.total - r.failed) / r.total) * 100),
    avgMs: r.ok ? Math.round(r.sumMs / r.ok) : null,
  };
}

/** Uptime/avg over a time window, for one monitor, a list of monitors, or all (monitorIds = null). */
async function windowSummary(monitorIds, from, to = new Date()) {
  const match = { checkedAt: { $gte: from, $lt: to } };
  if (monitorIds) match.monitor = { $in: monitorIds.map(oid) };
  const [row] = await CheckResult.aggregate([
    { $match: match },
    { $group: { _id: null, total: { $sum: 1 }, failed: failedCount, sumMs: okResponseSum, ok: okCount } },
  ]);
  return summarize(row);
}

/** Per-monitor 24h summary + sparkline points, in a single query (used by the monitor list). */
async function perMonitorSummaries(monitorIds) {
  if (!monitorIds.length) return {};
  const bucketMs = 30 * MIN;
  const from = new Date(Date.now() - DAY);
  const rows = await CheckResult.aggregate([
    { $match: { monitor: { $in: monitorIds.map(oid) }, checkedAt: { $gte: from } } },
    { $group: { _id: { m: '$monitor', b: bucketOf(bucketMs) }, total: { $sum: 1 }, failed: failedCount, sumMs: okResponseSum, ok: okCount } },
    { $sort: { '_id.b': 1 } },
  ]);

  const out = {};
  for (const r of rows) {
    const key = String(r._id.m);
    const s = (out[key] ||= { total: 0, failed: 0, sumMs: 0, ok: 0, spark: [] });
    s.total += r.total;
    s.failed += r.failed;
    s.sumMs += r.sumMs;
    s.ok += r.ok;
    s.spark.push({ t: r._id.b, ms: r.ok ? Math.round(r.sumMs / r.ok) : null });
  }
  for (const key of Object.keys(out)) out[key] = { ...summarize(out[key]), spark: out[key].spark };
  return out;
}

/** Response-time points for the detail chart. `ms: null` means every check in that bucket failed. */
async function timeSeries(monitorId, range) {
  const { ms, bucket } = RANGES[range];
  const rows = await CheckResult.aggregate([
    { $match: { monitor: oid(monitorId), checkedAt: { $gte: new Date(Date.now() - ms) } } },
    { $group: { _id: bucketOf(bucket), total: { $sum: 1 }, failed: failedCount, sumMs: okResponseSum, ok: okCount } },
    { $sort: { _id: 1 } },
  ]);
  return {
    bucketMs: bucket,
    points: rows.map((r) => ({ t: r._id, ms: r.ok ? Math.round(r.sumMs / r.ok) : null, failed: r.failed, total: r.total })),
  };
}

async function monitorStats(monitorId) {
  const id = oid(monitorId);
  const now = Date.now();
  const since = (ms) => new Date(now - ms);

  const [d1, d7, d30, times, errorRows, dailyRows] = await Promise.all([
    windowSummary([monitorId], since(DAY)),
    windowSummary([monitorId], since(7 * DAY)),
    windowSummary([monitorId], since(30 * DAY)),
    CheckResult.find({ monitor: id, checkedAt: { $gte: since(DAY) }, status: { $ne: 'down' } }).select('responseTimeMs -_id').lean(),
    CheckResult.aggregate([
      { $match: { monitor: id, checkedAt: { $gte: since(DAY) }, errorType: { $ne: null } } },
      { $group: { _id: '$errorType', count: { $sum: 1 } } },
    ]),
    CheckResult.aggregate([
      { $match: { monitor: id, checkedAt: { $gte: since(90 * DAY) } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$checkedAt' } },
          total: { $sum: 1 },
          failed: failedCount,
          degraded: { $sum: { $cond: [{ $eq: ['$status', 'degraded'] }, 1, 0] } },
        },
      },
    ]),
  ]);

  const sorted = times.map((t) => t.responseTimeMs).sort((a, b) => a - b);
  const p95Ms = sorted.length ? sorted[Math.max(0, Math.ceil(sorted.length * 0.95) - 1)] : null;

  const errorsByType = {};
  for (const e of errorRows) errorsByType[e._id] = e.count;

  const byDay = Object.fromEntries(dailyRows.map((r) => [r._id, r]));
  const daily = Array.from({ length: 90 }, (_, i) => {
    const date = new Date(now - (89 - i) * DAY).toISOString().slice(0, 10);
    const r = byDay[date];
    if (!r) return { date, status: 'none', uptime: null };
    const status = r.failed > 0 ? 'down' : r.degraded > 0 ? 'degraded' : 'up';
    return { date, status, uptime: round(((r.total - r.failed) / r.total) * 100) };
  });

  return {
    uptime24h: d1.uptime,
    uptime7d: d7.uptime,
    uptime30d: d30.uptime,
    avgMs24h: d1.avgMs,
    p95Ms24h: p95Ms,
    checks24h: d1.total,
    failed24h: d1.failed,
    errorsByType,
    daily,
  };
}

/** Average response time across ALL monitors in 30-minute buckets (overview chart). */
async function overallSeries() {
  const rows = await CheckResult.aggregate([
    { $match: { checkedAt: { $gte: new Date(Date.now() - DAY) } } },
    { $group: { _id: bucketOf(30 * MIN), sumMs: okResponseSum, ok: okCount, failed: failedCount } },
    { $sort: { _id: 1 } },
  ]);
  return rows.map((r) => ({ t: r._id, ms: r.ok ? Math.round(r.sumMs / r.ok) : null, failed: r.failed }));
}

module.exports = { DAY, windowSummary, perMonitorSummaries, timeSeries, monitorStats, overallSeries, RANGES };
