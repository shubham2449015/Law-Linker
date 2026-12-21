const User = require('../models/User');
const Appointment = require('../models/Appointment');
const Payment = require('../models/Payment');
const {
  cleanString,
  isValidPhone,
  getTodayDateString,
  sanitizeUser,
} = require('../utils/validators');

// GET /api/users/profile (protected)
async function getProfile(req, res, next) {
  try {
    const user = await User.findById(req.user._id).select('-password');
    if (!user) {
      return res.status(404).json({
        status: 'error',
        message: 'User profile not found.',
      });
    }

    const todayStr = getTodayDateString();

    const [totalBookings, upcomingBookings, demoPaymentsCount] = await Promise.all([
      Appointment.countDocuments({ user: req.user._id }),
      Appointment.countDocuments({
        user: req.user._id,
        date: { $gte: todayStr },
        status: { $in: ['pending', 'confirmed'] },
      }),
      Payment.countDocuments({ user: req.user._id, status: 'demo_paid' }),
    ]);

    return res.status(200).json({
      status: 'success',
      user: sanitizeUser(user),
      stats: {
        totalBookings,
        upcomingBookings,
        demoPaymentsCount,
      },
    });
  } catch (err) {
    return next(err);
  }
}

// PUT /api/users/profile (protected)
// Only permits updating name, phone, city, and bio — never role, email, or password here
async function updateProfile(req, res, next) {
  try {
    const updates = {};

    if (req.body.name !== undefined) {
      const name = cleanString(req.body.name, 80);
      if (name.length < 2) {
        return res.status(400).json({
          status: 'error',
          message: 'Name must be at least 2 characters long.',
        });
      }
      updates.name = name;
    }

    if (req.body.phone !== undefined) {
      const phone = cleanString(req.body.phone, 20);
      if (phone && !isValidPhone(phone)) {
        return res.status(400).json({
          status: 'error',
          message: 'Please provide a valid phone number.',
        });
      }
      updates.phone = phone;
    }

    if (req.body.city !== undefined) {
      updates.city = cleanString(req.body.city, 60);
    }

    if (req.body.bio !== undefined) {
      updates.bio = cleanString(req.body.bio, 300);
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        status: 'error',
        message: 'No valid profile fields provided to update.',
      });
    }

    const updatedUser = await User.findByIdAndUpdate(
      req.user._id,
      { $set: updates },
      { new: true, runValidators: true }
    ).select('-password');

    return res.status(200).json({
      status: 'success',
      message: 'Profile updated successfully.',
      user: sanitizeUser(updatedUser),
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = { getProfile, updateProfile };
