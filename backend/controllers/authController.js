const bcrypt = require('bcryptjs');
const User = require('../models/User');
const generateToken = require('../utils/generateToken');
const {
  isValidEmail,
  isValidPhone,
  cleanString,
  sanitizeUser,
} = require('../utils/validators');

// POST /api/auth/register
async function register(req, res, next) {
  try {
    const name = cleanString(req.body.name, 80);
    const email = cleanString(req.body.email, 120).toLowerCase();
    const phone = cleanString(req.body.phone || '', 20);
    const password = typeof req.body.password === 'string' ? req.body.password : '';

    if (!name || name.length < 2) {
      return res.status(400).json({
        status: 'error',
        message: 'Please enter your full name (at least 2 characters).',
      });
    }

    if (!isValidEmail(email)) {
      return res.status(400).json({
        status: 'error',
        message: 'Please enter a valid email address.',
      });
    }

    if (phone && !isValidPhone(phone)) {
      return res.status(400).json({
        status: 'error',
        message: 'Please enter a valid phone number.',
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        status: 'error',
        message: 'Password must be at least 6 characters long.',
      });
    }

    if (password.length > 100) {
      return res.status(400).json({
        status: 'error',
        message: 'Password is too long.',
      });
    }

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(409).json({
        status: 'error',
        message: 'An account with this email already exists. Please sign in instead.',
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = await User.create({
      name,
      email,
      phone,
      password: hashedPassword,
      role: 'user',
    });

    const token = generateToken(user._id, user.role);

    return res.status(201).json({
      status: 'success',
      message: 'Account created successfully.',
      token,
      user: sanitizeUser(user),
    });
  } catch (err) {
    return next(err);
  }
}

// POST /api/auth/login
async function login(req, res, next) {
  try {
    const email = cleanString(req.body.email, 120).toLowerCase();
    const password = typeof req.body.password === 'string' ? req.body.password : '';

    if (!isValidEmail(email) || !password) {
      return res.status(400).json({
        status: 'error',
        message: 'Please enter a valid email and password.',
      });
    }

    const user = await User.findOne({ email }).select('+password');
    if (!user) {
      return res.status(401).json({
        status: 'error',
        message: 'Invalid email or password.',
      });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({
        status: 'error',
        message: 'Invalid email or password.',
      });
    }

    const token = generateToken(user._id, user.role);

    return res.status(200).json({
      status: 'success',
      message: 'Signed in successfully.',
      token,
      user: sanitizeUser(user),
    });
  } catch (err) {
    return next(err);
  }
}

// GET /api/auth/me (protected)
async function getMe(req, res) {
  return res.status(200).json({
    status: 'success',
    user: sanitizeUser(req.user),
  });
}

module.exports = { register, login, getMe };
