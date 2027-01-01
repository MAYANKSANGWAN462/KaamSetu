// Purpose: Stores shared UI constants for roles, category taxonomy, and pricing presets.
export const USER_ROLES = {
  USER: 'user',
  ADMIN: 'admin'
}

// Lists hold only the values the server knows. Their words are in locales/<language>/.

// Same values as backend/constants/categories.js. The common kinds of work come first, the
// rest is behind "More kinds of work".
export const COMMON_CATEGORIES = [
  'Helper', 'Driver', 'Electrician', 'Maid', 'Field Worker', 'Plumber', 'Painter', 'Mason',
  'Cook', 'Security Guard', 'Carpenter', 'Welder', 'Mechanic', 'Loader', 'Other',
]
export const CATEGORIES = [
  ...COMMON_CATEGORIES,
  'Irrigation', 'Harvester', 'Livestock Handler', 'Pesticide Sprayer', 'Nanny', 'Gardener',
  'AC Repair', 'IT Support', 'Appliance Repair', 'CCTV Installer', 'General Labour',
]

export const PRICE_PRESETS = [300, 500, 800, 1000]

export const SKILL_LIST = [
  'Masonry', 'Plastering', 'Tiling', 'Welding', 'Carpentry', 'Plumbing',
  'Electrical Wiring', 'Painting', 'Roofing', 'Scaffolding',
  'Driving', 'Delivery', 'Loading', 'Forklift Operation',
  'Cooking', 'Cleaning', 'Housekeeping', 'Childcare', 'Elderly Care',
  'Farming', 'Harvesting', 'Irrigation', 'Pesticide Application',
  'Mechanic', 'AC Repair', 'Mobile Repair', 'IT Support',
  'Security', 'Tailoring', 'Embroidery', 'Screen Printing',
  'Event Setup', 'Photography Assistant', 'Packaging', 'Data Entry'
]

export const WAGE_UNITS = ['daily', 'hourly', 'job']

export const DURATIONS = ['same-day', '1-3 days', 'less-than-week', '1-2 weeks', 'more-than-2-weeks']

export const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

// Shown before anything is typed. All cities are in locales/<language>/cities.json.
export const BIG_CITIES = ['Delhi', 'Mumbai', 'Bangalore', 'Hyderabad', 'Chennai', 'Kolkata', 'Pune', 'Ahmedabad', 'Jaipur', 'Lucknow']

export const SORTS = ['distance', 'wage', 'rating', 'recent']
