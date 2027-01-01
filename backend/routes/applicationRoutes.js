const express = require('express');
const router = express.Router();
const {
  applyToJob,
  contactWorker,
  getMyApplications,
  getJobApplicants,
  checkInteraction,
  updateApplicationStatus,
  withdrawApplication
} = require('../controllers/applicationController');
const { protect } = require('../middleware/authMiddleware');

// Everyone signed in may call these. The controllers check whose job or application it is.
router.use(protect);

// As a worker
router.post('/',        applyToJob);
router.get('/mine',     getMyApplications);

// As a hirer
router.post('/contact', contactWorker);
router.get('/job/:jobId', getJobApplicants);

// checkInteraction used by frontend to decide whether to show Message button
router.get('/check', checkInteraction);

// Accept, refuse or mark as left: the hirer of the application, or an admin
router.put('/:id', updateApplicationStatus);
// Alias — frontend jobService calls /:id/status for accept/reject
router.put('/:id/status', updateApplicationStatus);

// Worker withdraws their own pending or accepted application
router.patch('/:id/withdraw', withdrawApplication);

module.exports = router;