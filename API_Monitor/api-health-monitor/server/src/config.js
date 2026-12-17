require('dotenv').config({ path: require('path').resolve(__dirname, '../.env'), quiet: true });

module.exports = {
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/api-health-monitor',
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  // How often the scheduler looks for monitors that are due for a check.
  tickMs: Number(process.env.SCHEDULER_TICK_MS) || 5000,
  maxConcurrentChecks: Number(process.env.MAX_CONCURRENT_CHECKS) || 10,
  // Check results older than this are deleted automatically (MongoDB TTL index).
  retentionDays: Number(process.env.RETENTION_DAYS) || 90,
  schedulerEnabled: process.env.SCHEDULER_ENABLED !== 'false',
  // Read at call time (not import time) so tests can toggle it.
  allowPrivateTargets: () => process.env.ALLOW_PRIVATE_TARGETS === 'true',
};
