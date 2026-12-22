const express = require('express');
const cors = require('cors');
const monitorRoutes = require('./routes/monitorRoutes');
const { notFound, errorHandler } = require('./middleware/errorHandler');

/**
 * Builds the Express app without starting the server or database,
 * so tests can import it and send requests with supertest.
 */
function createApp() {
  const app = express();

  app.use(cors({ origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173' }));
  app.use(express.json({ limit: '10kb' }));

  app.get('/api/health', (req, res) => res.json({ status: 'ok' }));
  app.use('/api/monitors', monitorRoutes);

  app.use('/api', notFound);
  app.use(errorHandler);

  return app;
}

module.exports = createApp;
