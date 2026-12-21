const express = require('express');
const {
  listLawyers,
  getLawyerFilters,
  getLawyerById,
  getBookedSlots,
  createLawyer,
} = require('../controllers/lawyerController');
const { protect } = require('../middleware/authMiddleware');
const { uploadCertificate } = require('../middleware/uploadMiddleware');

const router = express.Router();

// Static routes MUST come before /:id
router.get('/filters', getLawyerFilters);
router.get('/', listLawyers);
router.get('/:id/slots', getBookedSlots);
router.get('/:id', getLawyerById);
router.post('/', protect, uploadCertificate.single('certificate'), createLawyer);

module.exports = router;
