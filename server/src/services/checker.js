const Monitor = require('../models/Monitor');
const Check = require('../models/Check');
const { nextStatus } = require('./statusLogic');

const DEFAULT_TIMEOUT_MS = 10000;

/**
 * Sends one GET request to the URL and measures how long it takes.
 * Never throws: a network error or timeout is returned as { ok: false, error }.
 * Any status code below 400 counts as up (redirects are followed).
 */
async function pingUrl(url, timeoutMs = Number(process.env.CHECK_TIMEOUT_MS) || DEFAULT_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const start = Date.now();

  try {
    const res = await fetch(url, {
      method: 'GET',
      redirect: 'follow',
      signal: controller.signal,
      headers: { 'User-Agent': 'PulseCheck-Uptime-Monitor/1.0' },
    });
    const responseTimeMs = Date.now() - start;
    // We only need the status, so discard the body to free the connection.
    res.body?.cancel?.().catch(() => {});
    return {
      ok: res.status < 400,
      statusCode: res.status,
      responseTimeMs,
      error: res.status < 400 ? null : `HTTP ${res.status}`,
    };
  } catch (err) {
    const timedOut = err.name === 'AbortError';
    return {
      ok: false,
      statusCode: null,
      responseTimeMs: timedOut ? timeoutMs : null,
      error: timedOut ? `Timed out after ${timeoutMs} ms` : (err.cause?.code || err.message),
    };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Checks one monitor: pings it, saves a Check, and updates the monitor's status.
 * `ping` can be swapped out in tests so they don't depend on the internet.
 */
async function runCheck(monitor, ping = pingUrl) {
  const result = await ping(monitor.url);
  const { status, consecutiveFailures } = nextStatus(monitor, result.ok);

  const updated = await Monitor.findOneAndUpdate(
    { _id: monitor._id, url: monitor.url },
    {
      status,
      consecutiveFailures,
      lastCheckedAt: new Date(),
      lastResponseTimeMs: result.responseTimeMs,
      lastStatusCode: result.statusCode,
      lastError: result.error,
    },
    { new: true }
  );
  if (updated) {
    await Check.create({ monitor: monitor._id, ...result, checkedAt: new Date() });
  }
  return { monitor: updated, result };
}

module.exports = { pingUrl, runCheck };
