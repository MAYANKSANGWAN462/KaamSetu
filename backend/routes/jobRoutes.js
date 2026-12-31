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
const { protect, requireMode, optionalAuth } = require('../middleware/authMiddleware');

// ── Public routes ──────────────────────────────
// optionalAuth lets us hide the requester's own jobs + gate hirer contact info.
router.get('/', optionalAuth, getJobs);

// ── Static routes MUST come before /:id ────────
router.get('/mine',            protect, requireMode('hirer'), getMyJobs);
router.get('/my-jobs',         protect, requireMode('hirer'), getMyJobs); // alias
router.get('/applications/my', protect, requireMode('worker'), getMyApplicationsWithJobs);

router.post('/', protect, requireMode('hirer'), createJob);

router.patch('/:id/status', protect, requireMode('hirer'), updateJobStatus);

// ── Dynamic routes LAST ────────────────────────
router.get('/:id',    optionalAuth, getJobById);
router.put('/:id',    protect, requireMode('hirer'), updateJob);
router.delete('/:id', protect, requireMode('hirer'), deleteJob);

module.exports = router;