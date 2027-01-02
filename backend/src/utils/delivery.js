function haversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((R * c).toFixed(2));
}

// Actual road distance via OSRM (lon,lat order!)
async function getRoadDistanceKm(lat1, lon1, lat2, lon2) {
  try {
    const url = `https://router.project-osrm.org/route/v1/driving/${lon1},${lat1};${lon2},${lat2}?overview=false`;
    const res = await fetch(url);
    if (!res.ok) throw new Error('OSRM failed');
    const data = await res.json();
    const meters = data?.routes?.[0]?.distance;
    if (typeof meters !== 'number') throw new Error('No route found');
    return {
      distanceKm: Number((meters / 1000).toFixed(2)),
      source: 'road',
    };
  } catch {
    return {
      distanceKm: haversineKm(lat1, lon1, lat2, lon2),
      source: 'fallback_straight_line',
    };
  }
}

function calculateDeliveryCharge(distanceKm, db) {
  const getSetting = (k, fallback) => {
    const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(k);
    return row ? parseFloat(row.value) : fallback;
  };
  const ratePerKm = getSetting('rate_per_km', 20);
  const baseFee = getSetting('base_delivery_fee', 0);
  const minFee = getSetting('min_delivery_fee', 40);

  const raw = baseFee + distanceKm * ratePerKm;
  return Math.max(minFee, Math.ceil(raw / 5) * 5);
}

module.exports = { haversineKm, getRoadDistanceKm, calculateDeliveryCharge };