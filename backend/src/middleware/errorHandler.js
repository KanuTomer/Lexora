// Known Prisma request errors that come from bad input or conflicting state rather
// than server faults. Anything else stays a 500.
const prismaErrors = {
  P2002: { statusCode: 409, message: "A record with these details already exists" },
  P2003: { statusCode: 409, message: "This record is still referenced by other data" },
  P2025: { statusCode: 404, message: "Record not found" },
};

function errorHandler(error, req, res, next) {
  if (res.headersSent) {
    return next(error);
  }

  if (process.env.NODE_ENV !== "production" && process.env.NODE_ENV !== "test") {
    console.error("Request error:", error);
    console.error("Stack:", error.stack);
  }

  const isMulterError = error.name === "MulterError";

  if (error.type === "entity.parse.failed") {
    error.statusCode = 400;
    error.message = "Invalid JSON body";
  }

  if (isMulterError && error.code === "LIMIT_FILE_SIZE") {
    error.statusCode = 400;
    error.message = "File too large (max 10MB)";
  }

  const prismaError = error.name === "PrismaClientKnownRequestError" ? prismaErrors[error.code] : null;
  if (prismaError && !error.statusCode) {
    error.statusCode = prismaError.statusCode;
    error.message = prismaError.message;
  }

  const statusCode = error.statusCode || (isMulterError ? 400 : 500);

  if (statusCode === 500 && process.env.NODE_ENV === "production") {
    console.error("Unhandled request error:", error);
  }

  const message =
    process.env.NODE_ENV === "production"
      ? statusCode === 500
        ? "Internal server error"
        : error.message
      : error.message;

  return res.status(statusCode).json({
    message,
    details: error.details,
    stack: process.env.NODE_ENV !== "production" ? error.stack : undefined,
  });
}

module.exports = { errorHandler };
