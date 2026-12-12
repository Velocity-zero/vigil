/**
 * Handles requests to undefined API routes.
 */
export function notFoundHandler(req, res, _next) {
  res.status(404).json({
    error: `Route not found: ${req.method} ${req.originalUrl}`,
  });
}

/**
 * Centralized Express error handler that formats all runtime errors consistently.
 */
export function errorHandler(error, req, res, _next) {
  const statusCode = error.statusCode || 500;
  const message = statusCode >= 500 ? 'Internal server error' : error.message;

  if (statusCode >= 500) {
    console.error(`[Error] ${req.method} ${req.originalUrl} ->`, error);
  }

  res.status(statusCode).json({ error: message });
}
