const Monitor = require('../models/Monitor');
const Check = require('../models/Check');
const validateMonitor = require('../utils/validateMonitor');
const { runCheck } = require('../services/checker');
const ApiError = require('../utils/ApiError');

const RECENT_CHECKS = 10;

// GET /api/monitors  -> all monitors, down first, then by name
async function listMonitors(req, res) {
  const monitors = await Monitor.find().sort({ name: 1 });
  const order = { down: 0, pending: 1, up: 2 };
  monitors.sort((a, b) => order[a.status] - order[b.status]);
  res.json(monitors);
}

// GET /api/monitors/summary  -> counts for the dashboard cards
async function getSummary(req, res) {
  const monitors = await Monitor.find();
  const summary = { total: monitors.length, up: 0, down: 0, pending: 0, paused: 0 };
  let timeSum = 0;
  let timeCount = 0;
  for (const m of monitors) {
    if (m.isPaused) summary.paused += 1;
    else summary[m.status] += 1;
    if (m.status === 'up' && m.lastResponseTimeMs != null) {
      timeSum += m.lastResponseTimeMs;
      timeCount += 1;
    }
  }
  summary.avgResponseTimeMs = timeCount ? Math.round(timeSum / timeCount) : null;
  res.json(summary);
}

// GET /api/monitors/:id  -> one monitor with its latest checks and uptime %
async function getMonitor(req, res) {
  const monitor = await Monitor.findById(req.params.id);
  if (!monitor) throw new ApiError(404, 'Monitor not found');

  const checks = await Check.find({ monitor: monitor._id })
    .sort({ checkedAt: -1 })
    .limit(RECENT_CHECKS);

  const [total, okCount] = await Promise.all([
    Check.countDocuments({ monitor: monitor._id }),
    Check.countDocuments({ monitor: monitor._id, ok: true }),
  ]);
  const uptimePercent = total ? Math.round((okCount / total) * 1000) / 10 : null;

  res.json({ ...monitor.toObject(), recentChecks: checks, uptimePercent, totalChecks: total });
}

// POST /api/monitors
async function createMonitor(req, res) {
  const { errors, data } = validateMonitor(req.body, false);
  if (Object.keys(errors).length) throw new ApiError(400, 'Validation failed', errors);

  const monitor = await Monitor.create(data);
  res.status(201).json(monitor);
}

// PUT /api/monitors/:id  -> partial update of name, url, interval, isPaused
async function updateMonitor(req, res) {
  const { errors, data } = validateMonitor(req.body, true);
  if (Object.keys(errors).length) throw new ApiError(400, 'Validation failed', errors);

  const existing = await Monitor.findById(req.params.id);
  if (!existing) throw new ApiError(404, 'Monitor not found');

  // A new URL is a different site, so its history and status no longer apply.
  if (data.url && data.url !== existing.url) {
    await Check.deleteMany({ monitor: existing._id });
    Object.assign(data, {
      status: 'pending',
      consecutiveFailures: 0,
      lastCheckedAt: null,
      lastResponseTimeMs: null,
      lastStatusCode: null,
      lastError: null,
    });
  }

  const monitor = await Monitor.findByIdAndUpdate(req.params.id, data, {
    new: true,
    runValidators: true,
  });
  res.json(monitor);
}

// DELETE /api/monitors/:id  -> also removes its checks
async function deleteMonitor(req, res) {
  const monitor = await Monitor.findByIdAndDelete(req.params.id);
  if (!monitor) throw new ApiError(404, 'Monitor not found');
  await Check.deleteMany({ monitor: monitor._id });
  res.status(204).end();
}

// POST /api/monitors/:id/check  -> run a check right now (doesn't wait for the scheduler)
async function checkNow(req, res) {
  const monitor = await Monitor.findById(req.params.id);
  if (!monitor) throw new ApiError(404, 'Monitor not found');
  const { monitor: updated, result } = await runCheck(monitor, req.app.locals.ping);
  res.json({ monitor: updated, result });
}

module.exports = {
  listMonitors,
  getSummary,
  getMonitor,
  createMonitor,
  updateMonitor,
  deleteMonitor,
  checkNow,
};
