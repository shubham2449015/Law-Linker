const jwt = require('jsonwebtoken');
const User = require('../models/User');

function extractBearerToken(req) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return null;
  return header.slice(7).trim() || null;
}

async function protect(req, res, next) {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      return res.status(401).json({
        status: 'error',
        message: 'Authentication required. Please sign in first.',
      });
    }

    const secret = process.env.JWT_SECRET;
    if (!secret || secret === 'replace_with_a_long_random_secret_string') {
      return res.status(500).json({
        status: 'error',
        message: 'Authentication service is not configured on the server.',
      });
    }

    const decoded = jwt.verify(token, secret);
    const user = await User.findById(decoded.id).select('-password');

    if (!user) {
      return res.status(401).json({
        status: 'error',
        message: 'Your session is no longer valid. Please sign in again.',
      });
    }

    req.user = user;
    return next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({
        status: 'error',
        message: 'Your session has expired. Please sign in again.',
      });
    }
    return res.status(401).json({
      status: 'error',
      message: 'Invalid authentication token. Please sign in again.',
    });
  }
}

async function optionalAuth(req, res, next) {
  try {
    const token = extractBearerToken(req);
    const secret = process.env.JWT_SECRET;
    if (!token || !secret || secret === 'replace_with_a_long_random_secret_string') {
      return next();
    }

    const decoded = jwt.verify(token, secret);
    const user = await User.findById(decoded.id).select('-password');
    if (user) {
      req.user = user;
    }
  } catch {
    // Ignore invalid optional token and continue as guest
  }
  return next();
}

module.exports = { protect, optionalAuth };
