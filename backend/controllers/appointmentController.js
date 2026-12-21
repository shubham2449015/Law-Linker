const Appointment = require('../models/Appointment');
const Lawyer = require('../models/Lawyer');
const Payment = require('../models/Payment');
const {
  isValidObjectId,
  isValidDateString,
  isPastDate,
  cleanString,
} = require('../utils/validators');

// POST /api/appointments (protected)
async function createAppointment(req, res, next) {
  try {
    const lawyerId = cleanString(req.body.lawyerId || '', 40);
    const date = cleanString(req.body.date || '', 10);
    const timeSlot = cleanString(req.body.timeSlot || '', 30);
    const caseType = cleanString(req.body.caseType || 'General Legal Consultation', 80);
    const notes = cleanString(req.body.notes || '', 600);

    if (!isValidObjectId(lawyerId)) {
      return res.status(400).json({
        status: 'error',
        message: 'Please select a valid lawyer.',
      });
    }

    if (!isValidDateString(date)) {
      return res.status(400).json({
        status: 'error',
        message: 'Please select a valid appointment date (YYYY-MM-DD).',
      });
    }

    if (isPastDate(date)) {
      return res.status(400).json({
        status: 'error',
        message: 'Please select today or a future date for your appointment.',
      });
    }

    if (!timeSlot) {
      return res.status(400).json({
        status: 'error',
        message: 'Please select an available time slot.',
      });
    }

    const lawyer = await Lawyer.findById(lawyerId).select('-certificateFileName');
    if (!lawyer) {
      return res.status(404).json({
        status: 'error',
        message: 'Selected lawyer could not be found.',
      });
    }

    if (!lawyer.availableSlots.includes(timeSlot)) {
      return res.status(400).json({
        status: 'error',
        message: 'Selected time slot is not available for this lawyer.',
      });
    }

    // Check existing active booking before creating (unique index also guards race conditions)
    const conflict = await Appointment.findOne({
      lawyer: lawyerId,
      date,
      timeSlot,
      status: { $in: ['pending', 'confirmed'] },
    });

    if (conflict) {
      return res.status(409).json({
        status: 'error',
        message: 'This time slot is already booked for the selected lawyer. Please choose another slot.',
      });
    }

    const appointment = await Appointment.create({
      user: req.user._id,
      lawyer: lawyer._id,
      date,
      timeSlot,
      caseType: caseType || 'General Legal Consultation',
      notes,
      fee: lawyer.consultationFee,
      status: 'pending',
      paymentStatus: 'unpaid',
      isDemo: true,
    });

    const populated = await Appointment.findById(appointment._id)
      .populate('lawyer', 'name specialization location consultationFee phone email isDemo')
      .lean();

    return res.status(201).json({
      status: 'success',
      message: 'Appointment booked! Complete the demo payment step to confirm.',
      appointment: populated,
    });
  } catch (err) {
    return next(err);
  }
}

// GET /api/appointments/my (protected)
async function getMyAppointments(req, res, next) {
  try {
    const appointments = await Appointment.find({ user: req.user._id })
      .populate('lawyer', 'name specialization location consultationFee phone email isDemo')
      .sort({ date: -1, createdAt: -1 })
      .lean();

    return res.status(200).json({
      status: 'success',
      count: appointments.length,
      appointments,
    });
  } catch (err) {
    return next(err);
  }
}

// GET /api/appointments/:id (protected — owner only)
async function getAppointmentById(req, res, next) {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid appointment ID.',
      });
    }

    const appointment = await Appointment.findById(id)
      .populate('lawyer', 'name specialization location consultationFee phone email qualification experienceYears isDemo')
      .lean();

    if (!appointment) {
      return res.status(404).json({
        status: 'error',
        message: 'Appointment not found.',
      });
    }

    if (String(appointment.user) !== String(req.user._id) && req.user.role !== 'admin') {
      return res.status(403).json({
        status: 'error',
        message: 'You are not authorized to view this appointment.',
      });
    }

    return res.status(200).json({
      status: 'success',
      appointment,
    });
  } catch (err) {
    return next(err);
  }
}

// PATCH /api/appointments/:id/cancel (protected — owner only)
async function cancelAppointment(req, res, next) {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid appointment ID.',
      });
    }

    const appointment = await Appointment.findById(id);
    if (!appointment) {
      return res.status(404).json({
        status: 'error',
        message: 'Appointment not found.',
      });
    }

    if (String(appointment.user) !== String(req.user._id) && req.user.role !== 'admin') {
      return res.status(403).json({
        status: 'error',
        message: 'You are not authorized to cancel this appointment.',
      });
    }

    if (appointment.status === 'cancelled') {
      return res.status(400).json({
        status: 'error',
        message: 'This appointment is already cancelled.',
      });
    }

    if (appointment.status === 'completed') {
      return res.status(400).json({
        status: 'error',
        message: 'Completed appointments cannot be cancelled.',
      });
    }

    appointment.status = 'cancelled';
    if (appointment.paymentStatus === 'demo_paid') {
      appointment.paymentStatus = 'demo_refunded';
      await Payment.updateOne(
        { appointment: appointment._id },
        { $set: { status: 'demo_refunded' } }
      );
    }
    await appointment.save();

    const populated = await Appointment.findById(appointment._id)
      .populate('lawyer', 'name specialization location consultationFee isDemo')
      .lean();

    return res.status(200).json({
      status: 'success',
      message:
        appointment.paymentStatus === 'demo_refunded'
          ? 'Appointment cancelled and demo payment marked as refunded (no real money involved).'
          : 'Appointment cancelled successfully.',
      appointment: populated,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  createAppointment,
  getMyAppointments,
  getAppointmentById,
  cancelAppointment,
};
