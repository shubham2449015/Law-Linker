function notFound(req, res) {
  return res.status(404).json({
    status: 'error',
    message: `API route not found: ${req.method} ${req.originalUrl}`,
  });
}

function errorHandler(err, req, res, next) {
  const isProd = process.env.NODE_ENV === 'production';

  // Invalid JSON body
  if (err && err.type === 'entity.parse.failed') {
    return res.status(400).json({
      status: 'error',
      message: 'Invalid JSON in request body.',
    });
  }

  // CORS error
  if (err && err.message === 'Origin not allowed by CORS') {
    return res.status(403).json({
      status: 'error',
      message: 'Request blocked by CORS policy.',
    });
  }

  // Multer upload errors
  if (err && err.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({
      status: 'error',
      message: 'Uploaded file is too large. Maximum allowed size is 5 MB.',
    });
  }

  if (err && err.name === 'MulterError') {
    return res.status(400).json({
      status: 'error',
      message: err.message || 'File upload failed.',
    });
  }

  // Mongoose invalid ObjectId
  if (err && err.name === 'CastError') {
    return res.status(400).json({
      status: 'error',
      message: 'Invalid ID format provided.',
    });
  }

  // Mongoose schema validation error
  if (err && err.name === 'ValidationError') {
    const messages = Object.values(err.errors).map((e) => e.message);
    return res.status(400).json({
      status: 'error',
      message: messages[0] || 'Validation failed.',
      errors: messages,
    });
  }

  // MongoDB duplicate key error
  if (err && err.code === 11000) {
    const field = Object.keys(err.keyPattern || {})[0] || 'field';
    if (field === 'email') {
      return res.status(409).json({
        status: 'error',
        message: 'An account with this email already exists.',
      });
    }
    if (field === 'lawyer' || err.keyPattern?.timeSlot) {
      return res.status(409).json({
        status: 'error',
        message: 'That date and time slot is already booked for this lawyer.',
      });
    }
    return res.status(409).json({
      status: 'error',
      message: 'A duplicate record already exists.',
    });
  }

  // JWT errors
  if (err && (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError')) {
    return res.status(401).json({
      status: 'error',
      message: 'Invalid or expired authentication token.',
    });
  }

  const statusCode = err.statusCode || err.status || 500;
  console.error('[Server Error]', err.message || err);

  return res.status(statusCode).json({
    status: 'error',
    message:
      isProd && statusCode === 500
        ? 'Internal server error.'
        : err.message || 'Internal server error.',
  });
}

module.exports = { notFound, errorHandler };
