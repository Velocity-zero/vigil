import mongoose from 'mongoose';

/**
 * Returns the live status of the Express server and MongoDB connection.
 */
export function checkHealth(req, res) {
  const isDatabaseConnected = mongoose.connection.readyState === 1;

  res.status(200).json({
    status: 'ok',
    database: isDatabaseConnected ? 'connected' : 'disconnected',
    timestamp: new Date().toISOString(),
  });
}
