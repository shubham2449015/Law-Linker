const mongoose = require('mongoose');

// Fail fast with 503 instead of hanging for 10s on Mongoose buffering
function requireDatabase(req, res, next) {
  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({
      status: 'error',
      message:
        'Database is temporarily unavailable. Please verify MongoDB Atlas network access and try again.',
    });
  }
  return next();
}

// Ensure req.body is always a plain object for JSON/form routes
function ensureBodyObject(req, res, next) {
  if (req.body === undefined || req.body === null || typeof req.body !== 'object' || Array.isArray(req.body)) {
    req.body = {};
  }
  return next();
}

module.exports = { requireDatabase, ensureBodyObject };
