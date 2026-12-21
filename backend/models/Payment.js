const mongoose = require('mongoose');

const paymentSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    appointment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Appointment',
      required: true,
      unique: true,
    },
    lawyer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Lawyer',
      required: true,
    },
    amount: {
      type: Number,
      required: true,
      min: 0,
    },
    currency: {
      type: String,
      default: 'INR',
    },
    method: {
      type: String,
      enum: ['demo_upi', 'demo_netbanking', 'demo_wallet'],
      required: true,
    },
    transactionRef: {
      type: String,
      required: true,
      unique: true,
    },
    status: {
      type: String,
      enum: ['demo_paid', 'demo_refunded'],
      default: 'demo_paid',
    },
    // Future payment gateway hook (never stores real card/bank credentials)
    gatewayProvider: {
      type: String,
      default: 'DEMO_SIMULATOR',
    },
    gatewayOrderId: {
      type: String,
      default: null,
    },
    isDemo: {
      type: Boolean,
      default: true,
      immutable: true,
    },
    disclaimer: {
      type: String,
      default: 'DEMO PAYMENT ONLY — No real money was charged or processed.',
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('Payment', paymentSchema);
