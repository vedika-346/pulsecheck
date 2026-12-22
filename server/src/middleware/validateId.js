const mongoose = require('mongoose');
const ApiError = require('../utils/ApiError');

/** Rejects requests whose :id is not a valid MongoDB ObjectId with a 400, instead of a crash. */
function validateId(req, res, next) {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return next(new ApiError(400, 'Invalid monitor id'));
  }
  next();
}

module.exports = validateId;
