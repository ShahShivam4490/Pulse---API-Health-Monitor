const Settings = require('../models/Settings');
const { assertPublicUrl } = require('./urlGuard');
const { resolveValue } = require('./envSecrets');

async function getSettings() {
  return Settings.findOneAndUpdate({ key: 'default' }, { $setOnInsert: { key: 'default' } }, { upsert: true, new: true, setDefaultsOnInsert: true }).lean();
}

async function updateSettings(data) {
  if (data.webhookUrl) await assertPublicUrl(resolveValue(data.webhookUrl));
  const updated = await Settings.findOneAndUpdate({ key: 'default' }, { $set: data }, { upsert: true, new: true, setDefaultsOnInsert: true }).lean();
  if (data.retentionDays) await applyRetention(updated.retentionDays);
  return updated;
}

async function applyRetention(days) {
  const CheckResult = require('../models/CheckResult');
  const retention = days || (await getSettings()).retentionDays || 90;
  const indexes = await CheckResult.collection.indexes();
  if (!indexes.some(i => Object.keys(i.key).length === 1 && i.key.checkedAt === 1)) {
    await CheckResult.collection.createIndex({ checkedAt: 1 }, { expireAfterSeconds: retention * 86400 });
  } else {
    await CheckResult.db.db.command({ collMod: CheckResult.collection.name, index: { keyPattern: { checkedAt: 1 }, expireAfterSeconds: retention * 86400 } });
  }
}
module.exports = { getSettings, updateSettings, applyRetention };
