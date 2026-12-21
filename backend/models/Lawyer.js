const mongoose = require('mongoose');

const DEFAULT_TIME_SLOTS = [
  '10:00 AM',
  '11:30 AM',
  '02:00 PM',
  '03:30 PM',
  '05:00 PM',
];

const lawyerSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Lawyer name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [100, 'Name cannot exceed 100 characters'],
    },
    specialization: {
      type: String,
      required: [true, 'Specialization is required'],
      trim: true,
      maxlength: [80, 'Specialization is too long'],
    },
    qualification: {
      type: String,
      required: [true, 'Qualification is required'],
      trim: true,
      maxlength: [150, 'Qualification is too long'],
    },
    experienceYears: {
      type: Number,
      required: [true, 'Experience in years is required'],
      min: [0, 'Experience cannot be negative'],
      max: [70, 'Experience value seems unrealistic'],
    },
    location: {
      type: String,
      required: [true, 'Location is required'],
      trim: true,
      maxlength: [80, 'Location is too long'],
    },
    consultationFee: {
      type: Number,
      required: [true, 'Consultation fee is required'],
      min: [0, 'Fee cannot be negative'],
      max: [500000, 'Fee value exceeds allowed limit'],
    },
    phone: {
      type: String,
      required: [true, 'Phone number is required'],
      trim: true,
      maxlength: [20, 'Phone number is too long'],
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      default: '',
    },
    bio: {
      type: String,
      trim: true,
      maxlength: [1000, 'Bio cannot exceed 1000 characters'],
      default: '',
    },
    languages: {
      type: [String],
      default: ['English', 'Hindi'],
    },
    rating: {
      type: Number,
      min: 0,
      max: 5,
      default: 4.5,
    },
    casesHandled: {
      type: Number,
      min: 0,
      default: 0,
    },
    availableSlots: {
      type: [String],
      default: DEFAULT_TIME_SLOTS,
    },
    barCouncilId: {
      type: String,
      trim: true,
      default: 'DEMO-BCI-0000',
    },
    certificateFileName: {
      type: String,
      default: null,
      select: false,
    },
    hasCertificate: {
      type: Boolean,
      default: false,
    },
    isFeatured: {
      type: Boolean,
      default: false,
    },
    isDemo: {
      type: Boolean,
      default: true,
    },
    verificationStatus: {
      type: String,
      enum: ['demo_verified', 'pending_review'],
      default: 'demo_verified',
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

lawyerSchema.index({ name: 'text', specialization: 'text', location: 'text' });

module.exports = mongoose.model('Lawyer', lawyerSchema);
