const mongoose = require('mongoose');

const criminalRecordSchema = new mongoose.Schema(
  {
    caseNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    crime: {
      type: String,
      required: true,
      trim: true,
    },
    section: {
      type: String,
      trim: true,
      default: 'Fictional Section',
    },
    date: {
      type: String,
      required: true,
    },
    status: {
      type: String,
      required: true,
      enum: ['Under Investigation (Demo)', 'Closed (Demo)', 'Trial Ongoing (Demo)', 'Acquitted (Demo)', 'Convicted (Demo)'],
    },
    location: {
      type: String,
      trim: true,
      default: 'Fictional Jurisdiction',
    },
    summary: {
      type: String,
      trim: true,
      default: 'Fictional sample entry created for educational demonstration only.',
    },
    isFictionalDemo: {
      type: Boolean,
      default: true,
      immutable: true,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('CriminalRecord', criminalRecordSchema);
