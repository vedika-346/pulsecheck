/**
 * An error with an HTTP status code. Throw it from a controller and the
 * error handler turns it into a JSON response with that status.
 */
class ApiError extends Error {
  constructor(status, message, details = undefined) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

module.exports = ApiError;
