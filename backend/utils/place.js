const readNumber = (value) =>
  value == null || value === '' || !Number.isFinite(Number(value)) ? null : Number(value);

/**
 * A position on the map, or no position at all. Half a position, text that is not a
 * number and places outside the map count as "no position".
 */
function readPosition(lat, lng) {
  const position = { lat: readNumber(lat), lng: readNumber(lng) };
  const real =
    position.lat !== null && position.lng !== null &&
    Math.abs(position.lat) <= 90 && Math.abs(position.lng) <= 180;
  return real ? position : { lat: null, lng: null };
}

/** The place of a job or worker: a position, an address, or both. Plain text is an address. */
function readPlace(place) {
  if (place == null) return { lat: null, lng: null, address: '' };
  if (typeof place === 'string') return { lat: null, lng: null, address: place.trim().slice(0, 200) };
  return {
    ...readPosition(place.lat ?? place.latitude, place.lng ?? place.longitude),
    address: String(place.address || place.city || '').trim().slice(0, 200)
  };
}

/** The city typed into a search. Undefined, so no filter, for nothing and for a list. */
const readCity = (value) => (typeof value === 'string' && value.trim() ? value.trim().slice(0, 120) : undefined);

module.exports = { readPosition, readPlace, readCity };
