require('dotenv').config();
const mongoose = require('mongoose');
const createApp = require('./app');
const connectDB = require('./config/db');
const { startScheduler, stopScheduler } = require('./services/scheduler');

const PORT = process.env.PORT || 5000;

async function start() {
  try {
    await connectDB(process.env.MONGO_URI);
  } catch (err) {
    console.error('Could not connect to MongoDB:', err.message);
    process.exit(1);
  }

  const app = createApp();
  const server = app.listen(PORT, () => console.log(`API running on http://localhost:${PORT}`));
  startScheduler();

  // Close cleanly on Ctrl+C so no check is left half-written.
  const shutdown = async () => {
    console.log('Shutting down...');
    stopScheduler();
    server.close();
    await mongoose.disconnect();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start();
