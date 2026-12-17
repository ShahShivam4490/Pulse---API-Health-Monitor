/** Sends a JSON webhook when an incident opens or resolves. Failures are logged, never thrown. */
const { getSettings } = require('./settingsService');
const { safeFetch } = require('./safeFetch');
const { assertPublicUrl } = require('./urlGuard');
const { resolveValue } = require('./envSecrets');

async function notify(event, { monitor, incident }) {
  try {
    const settings = await getSettings();
    if (!settings.webhookUrl) return;
    if (event === 'incident.opened' && !settings.notifyOnOpen) return;
    if (event === 'incident.resolved' && !settings.notifyOnRecovery) return;
    if (event === 'monitor.degraded' && !settings.notifyOnDegraded) return;

    const webhookUrl = resolveValue(settings.webhookUrl);
    await assertPublicUrl(webhookUrl);
    const res = await safeFetch(webhookUrl, {
      method: 'POST',
      redirect: 'error',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        event,
        timestamp: new Date().toISOString(),
        monitor: { id: String(monitor._id), name: monitor.name, url: monitor.url },
        incident: incident ? {
          id: String(incident._id),
          startedAt: incident.startedAt,
          resolvedAt: incident.resolvedAt || null,
          cause: incident.cause,
        } : null,
      }),
      signal: AbortSignal.timeout(5000),
    });
    await res.body?.cancel();
  } catch (err) {
    console.error('[webhook] delivery failed:', err.message);
  }
}

module.exports = { notify };
