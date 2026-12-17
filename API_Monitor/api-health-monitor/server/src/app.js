const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const mongoose = require('mongoose');
const { rateLimit } = require('express-rate-limit');
const config = require('./config');
const schemas = require('./validation');
const monitors = require('./services/monitorService');
const stats = require('./services/statsService');
const settings = require('./services/settingsService');
const { getOverview } = require('./services/overviewService');
const { listIncidents } = require('./services/incidentQueries');
const { runRequest } = require('./services/checker');
const { evaluate } = require('./services/evaluator');
const { assertPublicUrl } = require('./services/urlGuard');
const { AppError } = require('./utils/AppError');

const app = express();
app.disable('x-powered-by');
app.use(cors({ origin: config.clientOrigin }));
app.use(express.json({ limit: '256kb' }));
app.use('/api', (req, res, next) => {
  const origin = req.get('origin');
  if (origin && ![config.clientOrigin, `http://${req.get('host')}`, `https://${req.get('host')}`].includes(origin)) {
    return res.status(403).json({ error: 'Origin not allowed' });
  }
  res.set('Cache-Control', 'no-store');
  next();
});
const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res)).catch(next);
const id = schemas.z.string().regex(/^[a-f\d]{24}$/i, 'Invalid monitor ID');
app.param('id', (req, res, next, value) => {
  const result = id.safeParse(value);
  if (!result.success) return next(new AppError(400, 'Invalid monitor ID'));
  next();
});
const checkLimit = rateLimit({ windowMs: 60000, limit: 30, standardHeaders: 'draft-8', legacyHeaders: false,
  handler: (req, res) => res.status(429).json({ error: 'Too many checks. Try again in a minute.' }) });

app.get('/api/health', (req, res) => res.status(mongoose.connection.readyState === 1 ? 200 : 503).json({ status: mongoose.connection.readyState === 1 ? 'ok' : 'unavailable' }));
app.get('/api/overview', wrap(async (req, res) => res.json(await getOverview())));
app.get('/api/monitors', wrap(async (req, res) => res.json(await monitors.listMonitors())));
app.post('/api/monitors', wrap(async (req, res) => res.status(201).json(await monitors.createMonitor(schemas.monitor.parse(req.body)))));
app.get('/api/monitors/:id', wrap(async (req, res) => res.json(await monitors.getMonitor(req.params.id))));
app.put('/api/monitors/:id', wrap(async (req, res) => res.json(await monitors.updateMonitor(req.params.id, schemas.monitor.parse(req.body)))));
app.delete('/api/monitors/:id', wrap(async (req, res) => { await monitors.deleteMonitor(req.params.id); res.sendStatus(204); }));
app.patch('/api/monitors/:id/pause', wrap(async (req, res) => {
  const { paused } = schemas.z.object({ paused: schemas.z.boolean() }).strict().parse(req.body);
  res.json(await monitors.setPaused(req.params.id, paused));
}));
app.post('/api/monitors/:id/check', checkLimit, wrap(async (req, res) => res.json(await monitors.runCheckNow(req.params.id))));
app.get('/api/monitors/:id/checks', wrap(async (req, res) => {
  const limit = schemas.z.coerce.number().int().min(1).max(100).default(20).parse(req.query.limit);
  res.json(await monitors.recentChecks(req.params.id, limit));
}));
app.get('/api/monitors/:id/stats', wrap(async (req, res) => {
  await monitors.findOrThrow(req.params.id); res.json(await stats.monitorStats(req.params.id));
}));
app.get('/api/monitors/:id/series', wrap(async (req, res) => {
  const range = schemas.z.enum(['1h','24h','7d']).default('24h').parse(req.query.range);
  await monitors.findOrThrow(req.params.id); res.json(await stats.timeSeries(req.params.id, range));
}));
app.post('/api/test-request', checkLimit, wrap(async (req, res) => {
  const data = schemas.monitor.extend({ monitorId: id.optional() }).parse(req.body);
  await assertPublicUrl(data.url);
  if (data.headers.some(h => h.value === '••••••••')) {
    if (!data.monitorId) throw new AppError(400, 'Enter header values before testing');
    const stored = await monitors.findOrThrow(data.monitorId);
    data.headers = data.headers.map(h => h.value === '••••••••' ? { key: h.key, value: stored.headers.find(v => v.key.toLowerCase() === h.key.toLowerCase())?.value || '' } : h);
  }
  const result = await runRequest({ ...data, expectedStatus: data.rules.expectedStatus, needBody: !!data.rules.bodyContains });
  const { body, ...safeResult } = result;
  res.json({ ...safeResult, ...evaluate(result, data.rules) });
}));
app.get('/api/incidents', wrap(async (req, res) => {
  const query = schemas.z.object({ status: schemas.z.enum(['open','resolved']).optional(), monitorId: id.optional() }).parse(req.query);
  res.json(await listIncidents(query));
}));
app.get('/api/settings', wrap(async (req, res) => res.json(await settings.getSettings())));
app.put('/api/settings', wrap(async (req, res) => res.json(await settings.updateSettings(schemas.settings.parse(req.body)))));
app.get('/api/healthy', (req, res) => {
  res.status(200).json({
    status: 'ok',
    message: 'API is healthy'
  });
});
app.use('/api', (req, res) => res.status(404).json({ error: 'Route not found' }));

const client = path.resolve(__dirname, '../../client/dist');
if (fs.existsSync(client)) {
  app.use(express.static(client));
  app.get('*', (req, res) => res.sendFile(path.join(client, 'index.html')));
}
app.use((err, req, res, next) => {
  if (err instanceof schemas.z.ZodError) return res.status(400).json({ error: err.issues.map(i => `${i.path.join('.')}: ${i.message}`).join('; '), details: err.issues });
  if (err instanceof AppError) return res.status(err.status).json({ error: err.message });
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Request body too large' });
  if (err instanceof SyntaxError && 'body' in err) return res.status(400).json({ error: 'Invalid JSON' });
  console.error('[api]', err.message);
  res.status(500).json({ error: 'Something went wrong. Please try again.' });
});
module.exports = app;
