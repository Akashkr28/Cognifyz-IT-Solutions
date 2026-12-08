// One error type for the whole app. Routes throw it; the error middleware
// turns it into a consistent JSON response.

class AppError extends Error {
  constructor(status, message, { code, details, expose = true } = {}) {
    super(message);
    this.status = status;
    this.code = code || ({ 400: 'BAD_REQUEST', 401: 'UNAUTHORIZED', 404: 'NOT_FOUND', 429: 'RATE_LIMITED', 502: 'BAD_GATEWAY', 503: 'UNAVAILABLE', 504: 'GATEWAY_TIMEOUT' }[status] || 'ERROR');
    this.details = details;
    this.expose = expose; // false → hide the message from the client
  }
}

// Wrap async route handlers so a rejected promise reaches the error middleware.
const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

module.exports = { AppError, asyncHandler };
