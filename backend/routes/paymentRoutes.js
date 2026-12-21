const express = require('express');
const {
  createDemoPayment,
  getMyPayments,
  getPaymentByAppointment,
} = require('../controllers/paymentController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect);

router.get('/my', getMyPayments);
router.post('/demo', createDemoPayment);
router.get('/appointment/:appointmentId', getPaymentByAppointment);

module.exports = router;
