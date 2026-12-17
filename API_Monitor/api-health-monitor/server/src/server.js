const mongoose = require('mongoose');
const config = require('./config');
const app = require('./app');
const scheduler = require('./services/scheduler');
const { applyRetention } = require('./services/settingsService');

async function start({ onShutdown } = {}) {
  await mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 10000 });
  await Promise.all(['Monitor', 'CheckResult', 'Incident', 'Settings'].map(name => mongoose.model(name).init()));
  await applyRetention();
  const server = app.listen(config.port, process.env.HOST || '127.0.0.1', () => console.log(`Pulse running at http://localhost:${config.port}`));
  if (config.schedulerEnabled) scheduler.start();
  const shutdown = () => {
    scheduler.stop();
    server.close(async () => { await mongoose.disconnect(); if (onShutdown) await onShutdown(); process.exit(0); });
  };
  process.on('SIGINT', shutdown); process.on('SIGTERM', shutdown);
  return server;
}
if (require.main === module) start().catch(err => { console.error('Cannot start Pulse:', err.message); process.exit(1); });
module.exports = { start };
