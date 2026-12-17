const Monitor = require('../models/Monitor');
const CheckResult = require('../models/CheckResult');
const Incident = require('../models/Incident');
const { AppError } = require('../utils/AppError');
const { assertPublicUrl } = require('./urlGuard');
const { perMonitorSummaries } = require('./statsService');
const { checkMonitor } = require('./checker');

const MASK = '••••••••';
const SENSITIVE = /authorization|cookie|token|secret|key|password/i;
const { isReference } = require('./envSecrets');

/** Secrets (API keys, tokens) are never sent back to the browser. */
const maskHeaders = (headers = []) =>
  headers.map(({ key, value }) => ({ key, value: SENSITIVE.test(key) && !isReference(value) ? MASK : value }));

function toDTO(m) {
  const o = m.toObject ? m.toObject() : m;
  return {
    id: String(o._id),
    name: o.name,
    url: o.url,
    method: o.method,
    headers: maskHeaders(o.headers),
    body: o.body,
    intervalSec: o.intervalSec,
    timeoutMs: o.timeoutMs,
    rules: o.rules,
    paused: o.paused,
    status: o.paused ? 'paused' : o.status,
    lastCheckedAt: o.lastCheckedAt || null,
    lastResponseMs: o.lastResponseMs ?? null,
    lastStatusCode: o.lastStatusCode ?? null,
    lastReason: o.lastReason || null,
    failingSince: o.failingSince || null,
    createdAt: o.createdAt,
  };
}

async function findOrThrow(id) {
  const monitor = await Monitor.findById(id);
  if (!monitor) throw new AppError(404, 'Monitor not found');
  return monitor;
}

async function listMonitors() {
  const monitors = await Monitor.find().sort({ createdAt: -1 });
  const summaries = await perMonitorSummaries(monitors.map((m) => m._id));
  return monitors.map((m) => {
    const s = summaries[String(m._id)];
    return { ...toDTO(m), uptime24h: s?.uptime ?? null, avgMs24h: s?.avgMs ?? null, spark: s?.spark ?? [] };
  });
}

async function getMonitor(id) {
  return toDTO(await findOrThrow(id));
}

async function createMonitor(data) {
  await assertPublicUrl(data.url);
  const monitor = await Monitor.create({ ...data, nextCheckAt: new Date() }); // first check on next scheduler tick
  return toDTO(monitor);
}

async function updateMonitor(id, data) {
  const monitor = await findOrThrow(id);
  if (data.url) await assertPublicUrl(data.url);

  if (data.headers) {
    // The UI shows masked secrets; if a masked value comes back unchanged, keep the stored one.
    data.headers = data.headers.map((h) => {
      if (h.value !== MASK) return h;
      const old = monitor.headers.find((x) => x.key.toLowerCase() === h.key.toLowerCase());
      return { key: h.key, value: old ? old.value : '' };
    });
  }

  monitor.set(data);
  if (data.url || data.method || data.intervalSec || data.headers || data.body !== undefined || data.rules) {
    monitor.nextCheckAt = new Date(); // re-check soon with the new config
  }
  await monitor.save();
  return toDTO(monitor);
}

async function deleteMonitor(id) {
  const monitor = await findOrThrow(id);
  await Promise.all([
    CheckResult.deleteMany({ monitor: monitor._id }),
    Incident.deleteMany({ monitor: monitor._id }),
    monitor.deleteOne(),
  ]);
}

async function setPaused(id, paused) {
  const monitor = await findOrThrow(id);
  monitor.paused = paused;
  if (!paused) monitor.nextCheckAt = new Date();
  await monitor.save();
  return toDTO(monitor);
}

async function runCheckNow(id) {
  const monitor = await findOrThrow(id);
  if (monitor.paused) throw new AppError(409, 'Resume this monitor before running a check');
  const result = await checkMonitor(monitor);
  return result;
}

async function recentChecks(id, limit) {
  await findOrThrow(id);
  return CheckResult.find({ monitor: id }).sort({ checkedAt: -1 }).limit(limit).lean();
}

module.exports = { toDTO, listMonitors, getMonitor, createMonitor, updateMonitor, deleteMonitor, setPaused, runCheckNow, recentChecks, findOrThrow };
