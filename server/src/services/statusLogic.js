/**
 * The core rule of the app, kept as a pure function so it is easy to test.
 *
 * A single failed request can be a network blip, so a monitor is only marked
 * "down" after FAILURE_THRESHOLD failures IN A ROW. One success resets the count.
 *
 * @param {{status: string, consecutiveFailures: number}} current  monitor's state now
 * @param {boolean} ok  whether the latest check succeeded
 * @returns {{status: string, consecutiveFailures: number}} new state
 */
const FAILURE_THRESHOLD = 3;

function nextStatus(current, ok) {
  if (ok) {
    return { status: 'up', consecutiveFailures: 0 };
  }

  const failures = (current.consecutiveFailures || 0) + 1;
  if (failures >= FAILURE_THRESHOLD) {
    return { status: 'down', consecutiveFailures: failures };
  }
  // Not enough failures yet: keep the previous status (up stays up, pending stays pending).
  return { status: current.status || 'pending', consecutiveFailures: failures };
}

module.exports = { nextStatus, FAILURE_THRESHOLD };
