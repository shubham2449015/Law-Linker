const jwt = require('jsonwebtoken');

function generateToken(userId, role = 'user') {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret === 'replace_with_a_long_random_secret_string' || secret.length < 12) {
    const err = new Error('JWT_SECRET is not properly configured on the server.');
    err.statusCode = 500;
    throw err;
  }

  return jwt.sign({ id: userId, role }, secret, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
}

module.exports = generateToken;
