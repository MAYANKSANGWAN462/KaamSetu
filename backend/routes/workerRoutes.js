const express = require('express');
const router = express.Router();
const {
  getWorkers,
  getWorkerById,
  createWorkerProfile,
  getMyProfile,
  uploadPortfolio,
  deletePortfolioImage,
  updateAvailability
} = require('../controllers/workerController');
const { protect, optionalAuth } = require('../middleware/authMiddleware');
const { uploadMultipleImages } = require('../middleware/uploadMiddleware');

// Public routes — declared before dynamic /:id.
// optionalAuth lets us hide the requester's own profile + gate contact info.
router.get('/', optionalAuth, getWorkers);
router.get('/profile/me', protect, getMyProfile);

// A person's own worker details
router.post('/profile',      protect, createWorkerProfile);
router.put('/profile',       protect, createWorkerProfile);
router.patch('/availability',protect, updateAvailability);
router.put('/availability',  protect, updateAvailability);
router.post('/portfolio',    protect, uploadMultipleImages, uploadPortfolio);
router.delete('/portfolio',  protect, deletePortfolioImage);

// Dynamic public route — must be last
router.get('/:id', optionalAuth, getWorkerById);

module.exports = router;