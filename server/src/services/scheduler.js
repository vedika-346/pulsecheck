const Monitor = require('../models/Monitor');
const { runCheck } = require('./checker');

let timer = null;
let isRunning = false;

/**
 * Finds monitors that are not paused and whose interval has passed
 * since their last check (or that were never checked).
 */
async function findDueMonitors(now = new Date()) {
  const monitors = await Monitor.find({ isPaused: false });
  return monitors.filter((m) => {
    if (!m.lastCheckedAt) return true;
    const dueAt = m.lastCheckedAt.getTime() + m.intervalMinutes * 60 * 1000;
    return dueAt <= now.getTime();
  });
}

/**
 * One scheduler "tick": checks every due monitor in parallel.
 * `isRunning` stops a slow tick from overlapping with the next one.
 */
async function tick() {
  if (isRunning) return;
  isRunning = true;
  try {
    const due = await findDueMonitors();
    // allSettled: one failing check must not stop the others.
    const results = await Promise.allSettled(due.map((m) => runCheck(m)));
    results.forEach((r, i) => {
      if (r.status === 'rejected') {
        console.error(`Check failed for ${due[i].url}:`, r.reason.message);
      }
    });
  } catch (err) {
    console.error('Scheduler tick failed:', err.message);
  } finally {
    isRunning = false;
  }
}

function startScheduler(tickSeconds = Number(process.env.SCHEDULER_TICK_SECONDS) || 30) {
  if (timer) return;
  console.log(`Scheduler started: looking for due monitors every ${tickSeconds}s`);
  tick(); // run once straight away
  timer = setInterval(tick, tickSeconds * 1000);
}

function stopScheduler() {
  clearInterval(timer);
  timer = null;
}

module.exports = { startScheduler, stopScheduler, tick, findDueMonitors };
