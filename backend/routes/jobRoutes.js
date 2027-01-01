const express = require('express');
const router = express.Router();
const {
  createJob,
  getJobs,
  getMyJobs,
  getMyApplicationsWithJobs,
  getJobById,
  updateJob,
  deleteJob,
  updateJobStatus
} = require('../controllers/jobController');
const { protect, optionalAuth } = require('../middleware/authMiddleware');

// ── Public routes ──────────────────────────────
// optionalAuth lets us hide the requester's own jobs + gate hirer contact info.
router.get('/', optionalAuth, getJobs);

// ── Static routes MUST come before /:id ────────
router.get('/mine',            protect, getMyJobs);
router.get('/my-jobs',         protect, getMyJobs); // alias
router.get('/applications/my', protect, getMyApplicationsWithJobs);

router.post('/', protect, createJob);

router.patch('/:id/status', protect, updateJobStatus);

// ── Dynamic routes LAST ────────────────────────
router.get('/:id',    optionalAuth, getJobById);
router.put('/:id',    protect, updateJob);
router.delete('/:id', protect, deleteJob);

module.exports = router;