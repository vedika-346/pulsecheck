/**
 * Validates and cleans the body of a create/update request.
 * Returns { errors, data }: errors is an object of field -> message (empty if valid),
 * data holds only the allowed fields, already trimmed and converted.
 *
 * Mongoose validates too, but checking here first gives clearer messages
 * and stops users from setting fields like `status` themselves.
 *
 * @param {object} body     request body
 * @param {boolean} partial true for updates: missing fields are allowed
 */
function validateMonitor(body = {}, partial = false) {
  const errors = {};
  const data = {};

  // name
  if (body.name !== undefined || !partial) {
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    if (!name) errors.name = 'Name is required';
    else if (name.length < 2 || name.length > 50) errors.name = 'Name must be 2-50 characters';
    else data.name = name;
  }

  // url
  if (body.url !== undefined || !partial) {
    const raw = typeof body.url === 'string' ? body.url.trim() : '';
    if (!raw) {
      errors.url = 'URL is required';
    } else {
      let parsed;
      try {
        parsed = new URL(raw);
      } catch {
        parsed = null;
      }
      const validProtocol = parsed && ['http:', 'https:'].includes(parsed.protocol);
      // "localhost" is allowed for testing; otherwise the host needs a dot (example.com)
      const validHost = parsed && (parsed.hostname.includes('.') || parsed.hostname === 'localhost');
      if (!validProtocol || !validHost) {
        errors.url = 'Enter a full URL starting with http:// or https://';
      } else {
        data.url = parsed.toString();
      }
    }
  }

  // intervalMinutes (optional even on create; defaults to 5)
  if (body.intervalMinutes !== undefined && body.intervalMinutes !== '') {
    const n = Number(body.intervalMinutes);
    if (!Number.isInteger(n) || n < 1 || n > 60) {
      errors.intervalMinutes = 'Interval must be a whole number from 1 to 60';
    } else {
      data.intervalMinutes = n;
    }
  }

  // isPaused
  if (body.isPaused !== undefined) {
    if (typeof body.isPaused !== 'boolean') errors.isPaused = 'isPaused must be true or false';
    else data.isPaused = body.isPaused;
  }

  if (partial && Object.keys(errors).length === 0 && Object.keys(data).length === 0) {
    errors.body = 'Nothing to update';
  }

  return { errors, data };
}

module.exports = validateMonitor;
