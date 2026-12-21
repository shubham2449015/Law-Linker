const CriminalRecord = require('../models/CriminalRecord');
const { cleanString, escapeRegex } = require('../utils/validators');

const DISCLAIMER =
  'FICTIONAL EDUCATIONAL DEMO ONLY — These sample entries are completely fabricated for demonstration purposes. Law-Linker is NOT an official criminal background verification service and makes no claims about any real person.';

// GET /api/criminals/search?name=
async function searchCriminalRecords(req, res, next) {
  try {
    const name = cleanString(req.query.name || '', 100);

    if (!name || name.length < 2) {
      return res.status(400).json({
        status: 'error',
        message: 'Please enter at least 2 characters to search the fictional demo records.',
        disclaimer: DISCLAIMER,
      });
    }

    const safeRegex = new RegExp(escapeRegex(name), 'i');

    const records = await CriminalRecord.find({
      isFictionalDemo: true,
      $or: [{ name: safeRegex }, { caseNumber: safeRegex }, { crime: safeRegex }],
    })
      .select('caseNumber name crime section date status location summary isFictionalDemo')
      .limit(20)
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({
      status: 'success',
      query: name,
      count: records.length,
      isFictionalDemo: true,
      disclaimer: DISCLAIMER,
      records,
    });
  } catch (err) {
    return next(err);
  }
}

// GET /api/criminals/samples — returns list of sample demo names users can try
async function listDemoSampleNames(req, res, next) {
  try {
    const samples = await CriminalRecord.find({ isFictionalDemo: true })
      .select('name caseNumber crime status')
      .limit(10)
      .sort({ caseNumber: 1 })
      .lean();

    return res.status(200).json({
      status: 'success',
      isFictionalDemo: true,
      disclaimer: DISCLAIMER,
      samples,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = { searchCriminalRecords, listDemoSampleNames };
