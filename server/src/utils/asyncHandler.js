/**
 * Express 4 does not catch errors thrown inside async functions.
 * This wrapper passes any rejected promise to next(), so the error handler sees it.
 */
const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

module.exports = asyncHandler;
