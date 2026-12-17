/** An error that carries an HTTP status, so the error middleware can reply properly. */
class AppError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

/** Thrown when a user-supplied URL points somewhere we refuse to call (SSRF protection). */
class BlockedTargetError extends AppError {
  constructor(message) {
    super(400, message);
    this.name = 'BlockedTargetError';
  }
}

module.exports = { AppError, BlockedTargetError };
