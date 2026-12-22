const mongoose = require('mongoose');

const RETENTION_DAYS = 7;

/**
 * A Check is the result of pinging a monitor's URL once.
 * Kept in its own collection so the Monitor document doesn't grow forever.
 */
const checkSchema = new mongoose.Schema({
  monitor: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Monitor',
    required: true,
    index: true,
  },
  ok: { type: Boolean, required: true },
  statusCode: { type: Number, default: null },
  responseTimeMs: { type: Number, default: null },
  error: { type: String, default: null },
  checkedAt: { type: Date, default: Date.now },
});

// TTL index: MongoDB deletes checks older than RETENTION_DAYS automatically.
checkSchema.index({ checkedAt: 1 }, { expireAfterSeconds: RETENTION_DAYS * 24 * 60 * 60 });

module.exports = mongoose.model('Check', checkSchema);
