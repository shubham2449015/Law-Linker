const crypto = require('crypto');
const Payment = require('../models/Payment');
const Appointment = require('../models/Appointment');
const { isValidObjectId, cleanString } = require('../utils/validators');

const ALLOWED_DEMO_METHODS = new Set(['demo_upi', 'demo_netbanking', 'demo_wallet']);

// POST /api/payments/demo (protected — owner only, NO real payments)
async function createDemoPayment(req, res, next) {
  try {
    if (req.body.cardNumber || req.body.cvv || req.body.upiPin) {
      return res.status(400).json({
        status: 'error',
        message:
          'Demo payment mode does not accept card numbers, CVVs, or UPI PINs. Choose a simulated demo method only.',
      });
    }

    const appointmentId = cleanString(req.body.appointmentId || '', 40);
    const method = cleanString(req.body.method || 'demo_upi', 30);

    if (!isValidObjectId(appointmentId)) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid appointment ID.',
      });
    }

    if (!ALLOWED_DEMO_METHODS.has(method)) {
      return res.status(400).json({
        status: 'error',
        message: 'Please select a valid demo payment method (demo_upi, demo_netbanking, or demo_wallet).',
      });
    }

    const appointment = await Appointment.findById(appointmentId).populate(
      'lawyer',
      'name specialization location consultationFee'
    );

    if (!appointment) {
      return res.status(404).json({
        status: 'error',
        message: 'Appointment not found.',
      });
    }

    if (String(appointment.user) !== String(req.user._id) && req.user.role !== 'admin') {
      return res.status(403).json({
        status: 'error',
        message: 'You are not authorized to pay for this appointment.',
      });
    }

    if (appointment.status === 'cancelled') {
      return res.status(400).json({
        status: 'error',
        message: 'Cannot process demo payment for a cancelled appointment.',
      });
    }

    const existingPayment = await Payment.findOne({ appointment: appointment._id }).lean();
    if (existingPayment) {
      return res.status(200).json({
        status: 'success',
        message: 'Demo payment was already recorded for this appointment.',
        payment: existingPayment,
        appointment,
        alreadyPaid: true,
      });
    }

    const transactionRef = `DEMO-LL-${Date.now().toString(36).toUpperCase()}-${crypto
      .randomBytes(3)
      .toString('hex')
      .toUpperCase()}`;

    const payment = await Payment.create({
      user: req.user._id,
      appointment: appointment._id,
      lawyer: appointment.lawyer._id,
      amount: appointment.fee,
      currency: 'INR',
      method,
      transactionRef,
      status: 'demo_paid',
      gatewayProvider: 'DEMO_SIMULATOR',
      isDemo: true,
    });

    appointment.paymentStatus = 'demo_paid';
    appointment.paymentRef = transactionRef;
    appointment.status = 'confirmed';
    await appointment.save();

    return res.status(201).json({
      status: 'success',
      message: 'DEMO payment recorded! Your appointment is confirmed. No real money was charged.',
      payment,
      appointment,
    });
  } catch (err) {
    return next(err);
  }
}

// GET /api/payments/my (protected)
async function getMyPayments(req, res, next) {
  try {
    const payments = await Payment.find({ user: req.user._id })
      .populate('lawyer', 'name specialization')
      .populate('appointment', 'date timeSlot status caseType')
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({
      status: 'success',
      count: payments.length,
      payments,
    });
  } catch (err) {
    return next(err);
  }
}

// GET /api/payments/appointment/:appointmentId (protected — owner only)
async function getPaymentByAppointment(req, res, next) {
  try {
    const { appointmentId } = req.params;
    if (!isValidObjectId(appointmentId)) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid appointment ID.',
      });
    }

    const payment = await Payment.findOne({ appointment: appointmentId })
      .populate('lawyer', 'name specialization location')
      .populate('appointment', 'date timeSlot status caseType fee')
      .lean();

    if (!payment) {
      return res.status(404).json({
        status: 'error',
        message: 'No demo payment found for this appointment.',
      });
    }

    if (String(payment.user) !== String(req.user._id) && req.user.role !== 'admin') {
      return res.status(403).json({
        status: 'error',
        message: 'You are not authorized to view this payment record.',
      });
    }

    return res.status(200).json({
      status: 'success',
      payment,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  createDemoPayment,
  getMyPayments,
  getPaymentByAppointment,
};
