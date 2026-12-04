// Creates an Error carrying an HTTP status (and optional details) for errorHandler.
function createHttpError(message, statusCode, details) {
  const error = new Error(message);
  error.statusCode = statusCode;
  error.details = details;
  return error;
}

module.exports = { createHttpError };
