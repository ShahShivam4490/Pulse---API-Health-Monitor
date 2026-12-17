/** Persistent local MongoDB, downloaded automatically on the first run. */
const path = require('path');
const fs = require('fs');
const { MongoMemoryServer } = require('mongodb-memory-server');

async function main() {
  const root = path.resolve(__dirname, '../..');
  const dbPath = path.join(root, '.data/mongo');
  const downloadDir = path.join(root, '.cache/mongodb');
  fs.mkdirSync(dbPath, { recursive: true });
  fs.mkdirSync(downloadDir, { recursive: true });
  console.log('Starting local MongoDB (first run downloads the database binary)…');
  const mongo = await MongoMemoryServer.create({ binary: { downloadDir }, instance: { dbPath, dbName: 'pulse', storageEngine: 'wiredTiger' } });
  process.env.MONGO_URI = mongo.getUri('pulse');
  process.env.SCHEDULER_ENABLED = process.env.SCHEDULER_ENABLED || 'true';
  const mongoose = require('mongoose');
  try {
    await mongoose.connect(process.env.MONGO_URI);
    for (const name of ['Monitor','CheckResult','Incident','Settings']) require(`../src/models/${name}`);
    await Promise.all(Object.values(mongoose.models).map(m => m.init()));
    if (process.env.DEMO_SEED === 'true') await require('./seed').seed();
    await mongoose.disconnect();
    await require('../src/server').start({ onShutdown: () => mongo.stop() });
  } catch (e) { await mongo.stop(); throw e; }
}
main().catch(err => { console.error('Local startup failed:', err.message); process.exit(1); });
