const mongoose = require('mongoose');

const STATUSES = ['pending', 'up', 'down'];

/**
 * A Monitor is one website the user wants to watch.
 * Besides what the user enters (name, url, interval), it stores the latest
 * result so the list page can show everything without loading every check.
 */
const monitorSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [50, 'Name must be at most 50 characters'],
    },
    url: {
      type: String,
      required: [true, 'URL is required'],
      trim: true,
      unique: true, // the same site cannot be added twice
    },
    intervalMinutes: {
      type: Number,
      default: 5,
      min: [1, 'Interval must be at least 1 minute'],
      max: [60, 'Interval must be at most 60 minutes'],
    },
    isPaused: { type: Boolean, default: false },

    // ----- Filled in by the checker, never by the user -----
    status: { type: String, enum: STATUSES, default: 'pending' },
    consecutiveFailures: { type: Number, default: 0 },
    lastCheckedAt: { type: Date, default: null },
    lastResponseTimeMs: { type: Number, default: null },
    lastStatusCode: { type: Number, default: null },
    lastError: { type: String, default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Monitor', monitorSchema);
module.exports.STATUSES = STATUSES;
