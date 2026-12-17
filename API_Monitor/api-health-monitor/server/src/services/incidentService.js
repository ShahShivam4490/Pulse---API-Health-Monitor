/**
 * Turns a stream of check results into incidents.
 *
 *  - A check is "failing" when its status is `down` (degraded still counts as available).
 *  - After `failuresToOpen` consecutive failing checks an incident opens (avoids false alarms).
 *  - The first passing check afterwards resolves it.
 */
const Monitor = require('../models/Monitor');
const Incident = require('../models/Incident');
const { notify } = require('./notifier');

async function applyResult(monitorId, result) {
  const monitor = await Monitor.findById(monitorId); // fresh copy: avoids acting on stale counters
  if (!monitor) return;
  if (monitor.paused) return;

  if (result.status === 'degraded' && monitor.status !== 'degraded') {
    notify('monitor.degraded', { monitor, incident: null });
  }

  const failing = result.status === 'down';
  const consecutiveFailures = failing ? monitor.consecutiveFailures + 1 : 0;
  const failingSince = failing ? (monitor.consecutiveFailures === 0 ? result.checkedAt : monitor.failingSince) : null;

  await Monitor.updateOne(
    { _id: monitor._id },
    {
      $set: {
        status: result.status,
        lastCheckedAt: result.checkedAt,
        lastResponseMs: result.responseTimeMs,
        lastStatusCode: result.statusCode ?? null,
        lastReason: result.reason,
        consecutiveFailures,
        failingSince,
      },
    }
  );

  const openIncident = await Incident.findOne({ monitor: monitor._id, open: true });

  if (failing && !openIncident && consecutiveFailures >= monitor.rules.failuresToOpen) {
    try {
      const incident = await Incident.create({
        monitor: monitor._id,
        startedAt: failingSince,
        cause: result.reason,
        errorType: result.errorType,
      });
      notify('incident.opened', { monitor, incident });
    } catch (err) {
      if (err.code !== 11000) throw err; // 11000 = another check already opened it
    }
  }

  if (!failing && openIncident) {
    openIncident.open = false;
    openIncident.resolvedAt = result.checkedAt;
    await openIncident.save();
    notify('incident.resolved', { monitor, incident: openIncident });
  }
}

module.exports = { applyResult };
