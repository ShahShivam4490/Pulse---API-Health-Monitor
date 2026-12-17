/**
 * Database-driven scheduler.
 *
 * Every monitor stores `nextCheckAt`. A single timer ticks every few seconds, finds monitors
 * whose time has come, "claims" each one atomically by pushing nextCheckAt forward, then runs
 * the checks with a concurrency limit.
 *
 * Why not one setInterval per monitor? Timers would be lost on restart and need bookkeeping on
 * every create/edit/delete. With nextCheckAt in the DB, a restart simply continues, and a
 * check can never run twice for the same slot.
 */
const config = require('../config');
const Monitor = require('../models/Monitor');
const { checkMonitor } = require('./checker');
const mapLimit = require('../utils/mapLimit');

let timer = null;
let running = false;

async function tick() {
  if (running) return; // previous tick still busy: never overlap
  running = true;
  try {
    const due = await Monitor.find({ paused: false, nextCheckAt: { $lte: new Date() } }).sort({ nextCheckAt: 1 }).limit(200);
    const claimed = [];
    for (const m of due) {
      const mine = await Monitor.findOneAndUpdate(
        { _id: m._id, paused: false, nextCheckAt: m.nextCheckAt }, // only succeeds if nobody else claimed it
        { $set: { nextCheckAt: new Date(Date.now() + m.intervalSec * 1000) } },
        { new: true }
      );
      if (mine) claimed.push(mine);
    }
    await mapLimit(claimed, config.maxConcurrentChecks, (m) =>
      checkMonitor(m).catch((err) => console.error(`[scheduler] check failed for ${m.name}:`, err.message))
    );
  } catch (err) {
    console.error('[scheduler] tick failed:', err.message);
  } finally {
    running = false;
  }
}

function start() {
  if (timer) return;
  timer = setInterval(tick, config.tickMs);
  tick();
  console.log(`[scheduler] started (tick every ${config.tickMs} ms)`);
}

function stop() {
  clearInterval(timer);
  timer = null;
}

module.exports = { start, stop, tick };
