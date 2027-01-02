const express = require('express');
const { computeDeliveryCharge } = require('./orders');
const router = express.Router();

const STORE_LAT = Number(process.env.STORE_LAT);
const STORE_LNG = Number(process.env.STORE_LNG);
const OSRM_BASE_URL = process.env.OSRM_URL || 'https://router.project-osrm.org';

function haversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

async function getShortestRoute(lat, lng) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4500);

  try {
    const url = `${OSRM_BASE_URL}/route/v1/driving/${STORE_LNG},${STORE_LAT};${lng},${lat}?overview=full&geometries=geojson`;
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`OSRM status ${res.status}`);

    const data = await res.json();
    const route = data?.routes?.[0];
    const meters = route?.distance;
    const coords = route?.geometry?.coordinates;

    if (typeof meters !== 'number' || Number.isNaN(meters) || !Array.isArray(coords)) {
      throw new Error('Invalid OSRM route payload');
    }

    return {
      distanceKm: Number((meters / 1000).toFixed(2)),
      durationMin:
        typeof route.duration === 'number' ? Number((route.duration / 60).toFixed(1)) : null,
      // GeoJSON is [lng, lat]; Leaflet polyline expects [lat, lng]
      route: coords.map(([lon, la]) => [la, lon]),
      source: 'osrm',
    };
  } catch {
    const km = haversineKm(STORE_LAT, STORE_LNG, lat, lng);
    return {
      distanceKm: Number(km.toFixed(2)),
      durationMin: null,
      route: [
        [STORE_LAT, STORE_LNG],
        [lat, lng],
      ],
      source: 'haversine-fallback',
    };
  } finally {
    clearTimeout(timeout);
  }
}

router.get('/estimate', async (req, res) => {
  const lat = Number(req.query.lat);
  const lng = Number(req.query.lng);

  if (
    Number.isNaN(lat) ||
    Number.isNaN(lng) ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180
  ) {
    return res.status(400).json({ error: 'Valid lat and lng query parameters are required.' });
  }

  const { distanceKm, durationMin, route, source } = await getShortestRoute(lat, lng);
  const fee = computeDeliveryCharge(distanceKm);

  return res.json({
    origin: { lat: STORE_LAT, lng: STORE_LNG },
    destination: { lat, lng },
    distanceKm,
    durationMin,
    route,
    fee,
    source,
  });
});

module.exports = router;