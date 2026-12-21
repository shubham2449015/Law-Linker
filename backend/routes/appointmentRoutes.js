const express = require('express');
const {
  createAppointment,
  getMyAppointments,
  getAppointmentById,
  cancelAppointment,
} = require('../controllers/appointmentController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect);

router.get('/my', getMyAppointments);
router.post('/', createAppointment);
router.get('/:id', getAppointmentById);
router.patch('/:id/cancel', cancelAppointment);

module.exports = router;
