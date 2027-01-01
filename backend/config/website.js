/** The addresses of the website. FRONTEND_URL may hold several, with commas. The first is the main one. */
const websiteAddresses = () =>
  (process.env.FRONTEND_URL || 'http://localhost:3000')
    .split(',')
    .map((address) => address.trim().replace(/\/$/, ''))
    .filter(Boolean);

module.exports = { websiteAddresses };
