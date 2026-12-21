const express = require('express');
const {
  searchCriminalRecords,
  listDemoSampleNames,
} = require('../controllers/criminalController');

const router = express.Router();

router.get('/samples', listDemoSampleNames);
router.get('/search', searchCriminalRecords);

module.exports = router;
