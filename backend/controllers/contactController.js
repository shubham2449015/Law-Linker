const ContactMessage = require('../models/ContactMessage');
const { isValidEmail, cleanString } = require('../utils/validators');

// POST /api/contact
async function submitContactMessage(req, res, next) {
  try {
    const name = cleanString(req.body.name, 80);
    const email = cleanString(req.body.email, 120).toLowerCase();
    const subject = cleanString(req.body.subject, 150);
    const message = cleanString(req.body.message, 2000);

    if (!name || name.length < 2) {
      return res.status(400).json({
        status: 'error',
        message: 'Please enter your name (at least 2 characters).',
      });
    }

    if (!isValidEmail(email)) {
      return res.status(400).json({
        status: 'error',
        message: 'Please enter a valid email address.',
      });
    }

    if (!subject || subject.length < 3) {
      return res.status(400).json({
        status: 'error',
        message: 'Please enter a subject (at least 3 characters).',
      });
    }

    if (!message || message.length < 10) {
      return res.status(400).json({
        status: 'error',
        message: 'Please enter a message (at least 10 characters).',
      });
    }

    const saved = await ContactMessage.create({
      name,
      email,
      subject,
      message,
      user: req.user ? req.user._id : null,
    });

    return res.status(201).json({
      status: 'success',
      message: 'Thank you for contacting Law-Linker! Your message has been received.',
      ticketId: saved._id,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = { submitContactMessage };
