const fs = require('fs');
const Lawyer = require('../models/Lawyer');
const Appointment = require('../models/Appointment');
const {
  isValidObjectId,
  isValidDateString,
  isValidPhone,
  isValidEmail,
  cleanString,
  escapeRegex,
} = require('../utils/validators');

function removeUploadedFile(file) {
  if (file && file.path) {
    fs.unlink(file.path, () => {});
  }
}

// GET /api/lawyers?search=&specialization=&location=&featured=&sort=
async function listLawyers(req, res, next) {
  try {
    const search = cleanString(req.query.search || '', 100);
    const specialization = cleanString(req.query.specialization || '', 80);
    const location = cleanString(req.query.location || '', 80);
    const featured = req.query.featured === 'true';
    const sort = cleanString(req.query.sort || '', 30);

    const filter = {};

    if (search) {
      const regex = new RegExp(escapeRegex(search), 'i');
      filter.$or = [{ name: regex }, { specialization: regex }, { location: regex }];
    }

    if (specialization) {
      filter.specialization = new RegExp(`^${escapeRegex(specialization)}$`, 'i');
    }

    if (location) {
      filter.location = new RegExp(`^${escapeRegex(location)}$`, 'i');
    }

    if (featured) {
      filter.isFeatured = true;
    }

    let sortQuery = { isFeatured: -1, rating: -1, createdAt: -1 };
    if (sort === 'fee_asc') sortQuery = { consultationFee: 1 };
    else if (sort === 'fee_desc') sortQuery = { consultationFee: -1 };
    else if (sort === 'exp_desc') sortQuery = { experienceYears: -1 };
    else if (sort === 'rating_desc') sortQuery = { rating: -1 };

    const lawyers = await Lawyer.find(filter)
      .select('-certificateFileName')
      .sort(sortQuery)
      .lean();

    return res.status(200).json({
      status: 'success',
      count: lawyers.length,
      lawyers,
    });
  } catch (err) {
    removeUploadedFile(req.file);
    return next(err);
  }
}

// GET /api/lawyers/filters
async function getLawyerFilters(req, res, next) {
  try {
    const [specializations, locations] = await Promise.all([
      Lawyer.distinct('specialization'),
      Lawyer.distinct('location'),
    ]);

    return res.status(200).json({
      status: 'success',
      specializations: specializations.filter(Boolean).sort(),
      locations: locations.filter(Boolean).sort(),
    });
  } catch (err) {
    removeUploadedFile(req.file);
    return next(err);
  }
}

// GET /api/lawyers/:id
async function getLawyerById(req, res, next) {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid lawyer ID.',
      });
    }

    const lawyer = await Lawyer.findById(id).select('-certificateFileName').lean();
    if (!lawyer) {
      return res.status(404).json({
        status: 'error',
        message: 'Lawyer profile not found.',
      });
    }

    return res.status(200).json({
      status: 'success',
      lawyer,
    });
  } catch (err) {
    removeUploadedFile(req.file);
    return next(err);
  }
}

// GET /api/lawyers/:id/slots?date=YYYY-MM-DD
async function getBookedSlots(req, res, next) {
  try {
    const { id } = req.params;
    const date = cleanString(req.query.date || '', 10);

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid lawyer ID.',
      });
    }

    if (!isValidDateString(date)) {
      return res.status(400).json({
        status: 'error',
        message: 'Please provide a valid date in YYYY-MM-DD format.',
      });
    }

    const lawyer = await Lawyer.findById(id).select('availableSlots name').lean();
    if (!lawyer) {
      return res.status(404).json({
        status: 'error',
        message: 'Lawyer profile not found.',
      });
    }

    const bookedAppointments = await Appointment.find({
      lawyer: id,
      date,
      status: { $in: ['pending', 'confirmed'] },
    })
      .select('timeSlot')
      .lean();

    const bookedSlots = bookedAppointments.map((a) => a.timeSlot);
    const availableSlots = lawyer.availableSlots || [];

    return res.status(200).json({
      status: 'success',
      date,
      allSlots: availableSlots,
      bookedSlots,
      openSlots: availableSlots.filter((slot) => !bookedSlots.includes(slot)),
    });
  } catch (err) {
    removeUploadedFile(req.file);
    return next(err);
  }
}

// POST /api/lawyers (protected — accepts JSON or multipart/form-data with optional certificate)
async function createLawyer(req, res, next) {
  try {
    const name = cleanString(req.body.name, 100);
    const specialization = cleanString(req.body.specialization, 80);
    const qualification = cleanString(req.body.qualification, 150);
    const location = cleanString(req.body.location, 80);
    const phone = cleanString(req.body.phone, 20);
    const email = cleanString(req.body.email || '', 120).toLowerCase();
    const bio = cleanString(req.body.bio || '', 1000);
    const rawExp = req.body.experienceYears ?? req.body.experience;
    const rawFee = req.body.consultationFee ?? req.body.price;
    const experienceYears =
      rawExp === undefined || rawExp === null || String(rawExp).trim() === ''
        ? NaN
        : Number(rawExp);
    const consultationFee =
      rawFee === undefined || rawFee === null || String(rawFee).trim() === ''
        ? NaN
        : Number(rawFee);

    if (!name || name.length < 2) {
      removeUploadedFile(req.file);
      return res.status(400).json({
        status: 'error',
        message: 'Please enter the lawyer name.',
      });
    }

    if (!specialization) {
      removeUploadedFile(req.file);
      return res.status(400).json({
        status: 'error',
        message: 'Please select or enter a specialization.',
      });
    }

    if (!qualification) {
      removeUploadedFile(req.file);
      return res.status(400).json({
        status: 'error',
        message: 'Please enter the qualification.',
      });
    }

    if (!location) {
      removeUploadedFile(req.file);
      return res.status(400).json({
        status: 'error',
        message: 'Please enter the practice location (city).',
      });
    }

    if (!Number.isFinite(experienceYears) || experienceYears < 0 || experienceYears > 70) {
      removeUploadedFile(req.file);
      return res.status(400).json({
        status: 'error',
        message: 'Please enter a valid number of years of experience (0–70).',
      });
    }

    if (!Number.isFinite(consultationFee) || consultationFee < 0 || consultationFee > 500000) {
      removeUploadedFile(req.file);
      return res.status(400).json({
        status: 'error',
        message: 'Please enter a valid consultation fee.',
      });
    }

    if (!isValidPhone(phone)) {
      removeUploadedFile(req.file);
      return res.status(400).json({
        status: 'error',
        message: 'Please enter a valid phone number.',
      });
    }

    if (email && !isValidEmail(email)) {
      removeUploadedFile(req.file);
      return res.status(400).json({
        status: 'error',
        message: 'Please enter a valid email address.',
      });
    }

    let languages = ['English', 'Hindi'];
    if (typeof req.body.languages === 'string' && req.body.languages.trim()) {
      languages = req.body.languages
        .split(',')
        .map((l) => l.trim())
        .filter(Boolean)
        .slice(0, 6);
    }

    const lawyer = await Lawyer.create({
      name,
      specialization,
      qualification,
      experienceYears,
      location,
      consultationFee,
      phone,
      email,
      bio:
        bio ||
        `${name} is a fictional/demo lawyer profile submitted for demonstration on Law-Linker.`,
      languages,
      certificateFileName: req.file ? req.file.filename : null,
      hasCertificate: Boolean(req.file),
      isDemo: true,
      verificationStatus: 'pending_review',
      createdBy: req.user._id,
    });

    const responseObj = lawyer.toObject();
    delete responseObj.certificateFileName;

    return res.status(201).json({
      status: 'success',
      message: 'Demo lawyer profile submitted successfully and marked pending review.',
      lawyer: responseObj,
    });
  } catch (err) {
    removeUploadedFile(req.file);
    return next(err);
  }
}

module.exports = {
  listLawyers,
  getLawyerFilters,
  getLawyerById,
  getBookedSlots,
  createLawyer,
};
