const ApiError = require('../utils/ApiError');

/** 404 for any /api route that doesn't exist. */
function notFound(req, res, next) {
  next(new ApiError(404, `Route not found: ${req.method} ${req.originalUrl}`));
}

/**
 * Turns every error into the same JSON shape: { error, details? }.
 * Known errors keep their status; anything unexpected becomes a 500
 * without leaking internals to the client.
 */
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  let status = err.status || 500;
  let message = err.message;
  let details = err.details;

  // Duplicate key from the unique index on url
  if (err.code === 11000) {
    status = 409;
    message = 'This URL is already being monitored';
    details = { url: message };
  }
  // Mongoose schema validation
  else if (err.name === 'ValidationError') {
    status = 400;
    message = 'Validation failed';
    details = Object.fromEntries(Object.entries(err.errors).map(([k, v]) => [k, v.message]));
  }
  // Malformed JSON body
  else if (err.type === 'entity.parse.failed') {
    status = 400;
    message = 'Request body is not valid JSON';
  }

  if (status >= 500) {
    console.error(err);
    message = 'Something went wrong on the server';
    details = undefined;
  }

  res.status(status).json({ error: message, ...(details && { details }) });
}

module.exports = { notFound, errorHandler };
