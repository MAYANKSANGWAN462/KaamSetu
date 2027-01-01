const Worker = require('../models/WorkerProfile');
const { listReviewsOf, countStars } = require('../models/Review');
const { CATEGORY_SLUGS, isValidCategory } = require('../constants/categories');
const { hasInteraction } = require('../utils/interaction');
const { toPublicUser } = require('../utils/sanitizeUser');
const { readPlace, readPosition, readCity } = require('../utils/place');
const { readPage, totalPages } = require('../utils/paging');
const { sendError } = require('../utils/answers');
const { uploadBufferToCloudinary, deletePictures, isConfigured } = require('../config/cloudinary');

/* ─── Helpers ─────────────────────────────────────────────── */

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const MAX_PICTURES = 5;
const PORTFOLIO_FULL = 'Portfolio limit reached. Maximum 5 images allowed. Delete some to add more.';

function parseWageFromBody(body) {
  const w = body.wage || {};
  const amount = Number(w.amount ?? body.dailyRate ?? body.hourlyRate ?? 0);
  const unitRaw = w.unit || body.wageUnit;
  const unit = ['hourly', 'daily', 'job'].includes(unitRaw) ? unitRaw : 'daily';
  return {
    amount: Math.max(0, Number.isFinite(amount) ? amount : 0),
    unit
  };
}

/** A number typed into a filter. Undefined, so no filter, when there is none. */
function readFilter(value) {
  const number = parseFloat(value);
  return Number.isFinite(number) ? number : undefined;
}

/* ─── GET /api/workers ────────────────────────────────────── */

const getWorkers = async (req, res) => {
  try {
    const { category, skill, isAvailable, minRating, minWage, maxWage, sort = 'distance' } = req.query;
    const { city, lat, lng, latitude, longitude, radiusKm } = req.query;

    if (category && category !== 'all' && !isValidCategory(category)) {
      return res.status(400).json({
        success: false,
        message: `Invalid category. Valid values: ${CATEGORY_SLUGS.join(', ')}`
      });
    }

    const here = readPosition(lat ?? latitude, lng ?? longitude);
    const paging = readPage(req.query, { limit: 10, max: 50 });
    const { workers, total } = await Worker.searchProfiles(
      {
        category: category && category !== 'all' ? category : undefined,
        isAvailable: ['true', 'false'].includes(isAvailable) ? isAvailable === 'true' : undefined,
        city: readCity(city),
        // Role rule: never surface the requester's own worker profile in browse.
        notUserId: req.user?._id,
        skill: String(skill || '').trim(),
        here: here.lat === null ? null : here,
        radiusKm: Math.min(200, Math.max(5, Number(radiusKm) || 50)),
        minRating: readFilter(minRating),
        minWage: readFilter(minWage),
        maxWage: readFilter(maxWage)
      },
      sort,
      paging
    );

    return res.json({
      success: true,
      data: {
        workers,
        pagination: { page: paging.page, limit: paging.limit, total, totalPages: totalPages(total, paging.limit) }
      }
    });
  } catch (error) {
    return sendError(res, 'getWorkers', error);
  }
};

/* ─── GET /api/workers/:id ────────────────────────────────── */

const getWorkerById = async (req, res) => {
  try {
    const worker = await Worker.findProfileWithPerson(req.params.id, [
      'id', 'name', 'email', 'phone', 'lat', 'lng', 'city', 'area', 'profile_photo', 'created_at'
    ]);
    if (!worker) {
      return res.status(404).json({ success: false, message: 'Worker not found' });
    }

    // Interaction-gate the worker's contact info; flag own profile for the UI.
    const requester = req.user || null;
    const workerId = worker.userId._id;
    const isOwn = requester?._id === workerId;
    const includeContact =
      isOwn ||
      requester?.role === 'admin' ||
      (requester ? await hasInteraction(requester._id, workerId) : false);

    const [reviews, stars] = await Promise.all([listReviewsOf(workerId, { limit: 10 }), countStars(workerId)]);

    return res.json({
      success: true,
      data: {
        ...worker,
        userId: toPublicUser(worker.userId, { includeContact }),
        reviews,
        ratingBreakdown: stars.map(({ rating, count }) => ({ _id: rating, count })),
        isOwn
      }
    });
  } catch (error) {
    return sendError(res, 'getWorkerById', error);
  }
};

/* ─── POST /api/workers/profile ──────────────────────────── */

const createWorkerProfile = async (req, res) => {
  try {
    const { skills, category, subCategory, bio, description, location, availabilityDays, availabilityNote } = req.body;
    const userId = req.user._id;

    // Validate category — must be from platform list
    const cat = category != null ? String(category).trim() : '';
    if (cat && !isValidCategory(cat)) {
      return res.status(400).json({
        success: false,
        message: `Invalid category. Valid values: ${CATEGORY_SLUGS.join(', ')}`
      });
    }

    // Always saved as sent. An address that was not sent comes from the person's account.
    const always = {
      wage: parseWageFromBody(req.body),
      location: readPlace(location ?? req.user.location),
      yearsOfExperience: Math.min(50, Math.max(0, Math.floor(Number(req.body.yearsOfExperience) || 0))),
      availability: {
        days: Array.isArray(availabilityDays) ? availabilityDays.filter((d) => DAYS.includes(d)) : [],
        note: String(availabilityNote || '').trim().slice(0, 200)
      }
    };
    // An existing profile changes only what was sent. Skills and words about the person can be
    // emptied, the kind of work cannot.
    const texts = {
      skills: Array.isArray(skills) ? skills.map((s) => String(s).trim()).filter(Boolean).slice(0, 30) : [],
      category: cat,
      subCategory: subCategory != null ? String(subCategory).trim() : '',
      bio: String(bio || description || '').trim().slice(0, 500)
    };

    if (!(await Worker.findProfile(userId))) {
      if (!cat) {
        return res.status(400).json({
          success: false,
          message: 'Category is required to create a worker profile'
        });
      }
      const created = await Worker.createProfile(userId, { ...always, ...texts });
      if (created) {
        return res.status(201).json({
          success: true,
          message: 'Profile created successfully',
          data: created
        });
      }
      // A second tap created it a moment ago: change that one.
    }

    const sent = { skills: Array.isArray(skills), bio: bio != null || description != null };
    const filled = Object.fromEntries(Object.entries(texts).filter(([name, value]) => value.length || sent[name]));
    return res.json({
      success: true,
      message: 'Profile updated successfully',
      data: await Worker.updateProfile(userId, { ...always, ...filled })
    });
  } catch (error) {
    return sendError(res, 'createWorkerProfile', error);
  }
};

/* ─── GET /api/workers/profile/me ────────────────────────── */

const getMyProfile = async (req, res) => {
  try {
    const profile = await Worker.findProfileWithPerson(req.user._id, [
      'id', 'name', 'email', 'phone', 'lat', 'lng', 'city', 'area', 'profile_photo'
    ]);

    if (!profile) {
      return res.status(404).json({
        success: false,
        message: 'No worker profile found. Please set up your profile.'
      });
    }

    return res.json({ success: true, data: profile });
  } catch (error) {
    return sendError(res, 'getMyProfile', error);
  }
};

/* ─── PATCH /api/workers/availability ────────────────────── */

const updateAvailability = async (req, res) => {
  try {
    const { isAvailable } = req.body;

    if (typeof isAvailable !== 'boolean') {
      return res.status(400).json({
        success: false,
        message: 'isAvailable must be a boolean (true or false)'
      });
    }

    const profile = await Worker.setAvailability(req.user._id, isAvailable);
    if (!profile) {
      return res.status(404).json({
        success: false,
        message: 'Worker profile not found. Create your profile first.'
      });
    }

    return res.json({
      success: true,
      message: `You are now marked as ${isAvailable ? 'available' : 'unavailable'}`,
      data: { isAvailable: profile.isAvailable }
    });
  } catch (error) {
    return sendError(res, 'updateAvailability', error);
  }
};

/* ─── POST /api/workers/portfolio ────────────────────────── */

const uploadPortfolio = async (req, res) => {
  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ success: false, message: 'No files uploaded' });
    }

    const profile = await Worker.findProfile(req.user._id);
    if (!profile) {
      return res.status(404).json({
        success: false,
        message: 'Worker profile not found. Create your profile first.'
      });
    }

    const free = MAX_PICTURES - profile.portfolio.length;
    if (free <= 0) {
      return res.status(400).json({ success: false, message: PORTFOLIO_FULL });
    }

    const filesToUpload = req.files.slice(0, free);
    let uploadedUrls = [];

    if (isConfigured()) {
      for (const file of filesToUpload) {
        const { url } = await uploadBufferToCloudinary(file.buffer, file.mimetype, 'kaamsetu/portfolio');
        if (url) uploadedUrls.push(url);
      }
    } else {
      console.warn('[uploadPortfolio] Cloudinary not configured — using placeholder URLs');
      uploadedUrls = filesToUpload.map((_, i) => `placeholder-${Date.now()}-${i}`);
    }

    const { portfolio } = await Worker.addPictures(req.user._id, uploadedUrls);

    return res.json({
      success: true,
      message: `${uploadedUrls.length} image(s) uploaded`,
      data: { uploaded: uploadedUrls, portfolio }
    });
  } catch (error) {
    return sendError(res, 'uploadPortfolio', error);
  }
};

/* ─── DELETE /api/workers/portfolio ──────────────────────── */

const deletePortfolioImage = async (req, res) => {
  try {
    const url = req.body?.url || req.query?.url || '';

    if (!url) {
      return res.status(400).json({
        success: false,
        message: 'Image URL is required in request body or query string'
      });
    }

    if (!(await Worker.findProfile(req.user._id))) {
      return res.status(404).json({ success: false, message: 'Worker profile not found' });
    }

    const profile = await Worker.removePicture(req.user._id, String(url));
    if (!profile) {
      return res.status(404).json({
        success: false,
        message: 'Image URL not found in portfolio'
      });
    }
    await deletePictures([url]);

    return res.json({
      success: true,
      message: 'Image removed from portfolio',
      data: { portfolio: profile.portfolio }
    });
  } catch (error) {
    return sendError(res, 'deletePortfolioImage', error);
  }
};

module.exports = {
  getWorkers,
  getWorkerById,
  createWorkerProfile,
  getMyProfile,
  updateAvailability,
  uploadPortfolio,
  deletePortfolioImage
};
