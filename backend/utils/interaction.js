const { areConnected } = require('../models/Application');

/**
 * True when an application links the two people in either direction (worker applied to hirer,
 * or hirer contacted worker). This is the gate that unlocks messaging and mutual contact-info
 * visibility.
 */
const hasInteraction = (userAId, userBId) => areConnected(userAId, userBId);

module.exports = { hasInteraction };
