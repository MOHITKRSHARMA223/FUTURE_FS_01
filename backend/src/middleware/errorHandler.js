export const notFound = (req, res) => {
  res.status(404).json({ message: `Route not found: ${req.originalUrl}` });
};

export const errorHandler = (error, _req, res, _next) => {
  let statusCode = res.statusCode !== 200 ? res.statusCode : 500;
  let message = error.message || "Internal server error";

  if (error.code === "LIMIT_FILE_SIZE") {
    statusCode = 400;
    message = "File size exceeds the 10MB limit.";
  }

  if (error.name === "MulterError" && !error.code) {
    statusCode = 400;
    message = "The uploaded file could not be processed.";
  }

  res.status(statusCode).json({
    message,
  });
};
