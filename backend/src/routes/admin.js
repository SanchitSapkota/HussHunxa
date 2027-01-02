const express = require('express');
const db = require('../db');
const { authRequired, adminOnly } = require('../middleware/auth');

const router = express.Router();
router.use(authRequired);
router.use(adminOnly);

function parsePositiveInt(value) {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : null;
}

router.get('/drivers', (req, res) => {
  const drivers = db.prepare('SELECT * FROM drivers ORDER BY id DESC').all();
  res.json(drivers);
});

router.post('/drivers', (req, res) => {
  const { name, phone, vehicle_type, vehicle_number, photo_url } = req.body;
  if (!name || !phone || !vehicle_type || !vehicle_number) {
    return res.status(400).json({ error: 'name, phone, vehicle_type, and vehicle_number are required' });
  }
  const result = db.prepare(`
    INSERT INTO drivers (name, phone, vehicle_type, vehicle_number, photo_url)
    VALUES (?, ?, ?, ?, ?)
  `).run(name, phone, vehicle_type, vehicle_number, photo_url || null);

  res.status(201).json({ id: result.lastInsertRowid });
});

router.post('/orders/assign-driver', (req, res) => {
  const { order_ids, driver_id } = req.body;

  if (!Array.isArray(order_ids) || order_ids.length === 0) {
    return res.status(400).json({ error: 'order_ids must be a non-empty array' });
  }

  const normalizedIds = order_ids
    .map((id) => Number(id))
    .filter((id) => Number.isInteger(id) && id > 0);

  if (normalizedIds.length === 0) {
    return res.status(400).json({ error: 'Valid order IDs are required' });
  }

  const normalizedDriverId = parsePositiveInt(driver_id);
  if (!normalizedDriverId) {
    return res.status(400).json({ error: 'Valid driver_id is required' });
  }

  const driver = db
    .prepare('SELECT id FROM drivers WHERE id = ? AND is_active = 1')
    .get(normalizedDriverId);
  if (!driver) {
    return res.status(404).json({ error: 'Active driver not found' });
  }

  const updateOrder = db.prepare(`
    UPDATE orders
    SET driver_id = ?, delivery_status = 'assigned', updated_at = datetime('now')
    WHERE id = ?
  `);

  let updatedCount = 0;
  const tx = db.transaction((ids) => {
    for (const id of ids) {
      const info = updateOrder.run(driver.id, id);
      updatedCount += info.changes;
    }
  });
  tx(normalizedIds);

  if (updatedCount === 0) {
    return res.status(404).json({ error: 'No matching orders found' });
  }

  res.json({ assigned: true, driver_id: driver.id, updated_count: updatedCount });
});

router.put('/drivers/:id', (req, res) => {
  const driverId = parsePositiveInt(req.params.id);
  if (!driverId) {
    return res.status(400).json({ error: 'Valid driver id is required' });
  }

  const existing = db.prepare('SELECT * FROM drivers WHERE id = ?').get(driverId);
  if (!existing) {
    return res.status(404).json({ error: 'Driver not found' });
  }

  const { name, phone, vehicle_type, vehicle_number, photo_url, is_active } = req.body;
  const nextName = name !== undefined ? name : existing.name;
  const nextPhone = phone !== undefined ? phone : existing.phone;
  const nextVehicleType = vehicle_type !== undefined ? vehicle_type : existing.vehicle_type;
  const nextVehicleNumber = vehicle_number !== undefined ? vehicle_number : existing.vehicle_number;
  const nextPhotoUrl = photo_url !== undefined ? (photo_url || null) : existing.photo_url;
  const nextIsActive = is_active !== undefined ? (is_active ? 1 : 0) : existing.is_active;

  if (!nextName || !nextPhone || !nextVehicleType || !nextVehicleNumber) {
    return res.status(400).json({ error: 'name, phone, vehicle_type, and vehicle_number are required' });
  }

  const info = db.prepare(`
    UPDATE drivers
    SET name = ?, phone = ?, vehicle_type = ?, vehicle_number = ?,
        photo_url = ?, is_active = ?, updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `).run(nextName, nextPhone, nextVehicleType, nextVehicleNumber, nextPhotoUrl, nextIsActive, driverId);

  if (info.changes === 0) return res.status(404).json({ error: 'Driver not found' });
  res.json({ updated: true });
});

router.patch('/orders/:id/assign-driver', (req, res) => {
  const orderId = parsePositiveInt(req.params.id);
  if (!orderId) {
    return res.status(400).json({ error: 'Valid order id is required' });
  }

  const normalizedDriverId = parsePositiveInt(req.body?.driver_id);
  if (!normalizedDriverId) {
    return res.status(400).json({ error: 'Valid driver_id is required' });
  }

  const driver = db.prepare('SELECT id FROM drivers WHERE id = ? AND is_active = 1').get(normalizedDriverId);
  if (!driver) return res.status(404).json({ error: 'Active driver not found' });

  const info = db.prepare(`
    UPDATE orders
    SET driver_id = ?, delivery_status = 'assigned', updated_at = datetime('now')
    WHERE id = ?
  `).run(normalizedDriverId, orderId);

  if (info.changes === 0) return res.status(404).json({ error: 'Order not found' });
  res.json({ assigned: true, driver_id: normalizedDriverId });
});

router.put('/settings/delivery', (req, res) => {
  const { rate_per_km, base_delivery_fee, min_delivery_fee } = req.body;
  const upsert = db.prepare(`
    INSERT INTO settings (key, value) VALUES (?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value
  `);

  const entries = [
    ['rate_per_km', rate_per_km],
    ['base_delivery_fee', base_delivery_fee],
    ['min_delivery_fee', min_delivery_fee],
  ];

  for (const [key, val] of entries) {
    if (val !== undefined && val !== null && val !== '') {
      const num = Number(val);
      if (!Number.isFinite(num) || num < 0) {
        return res.status(400).json({ error: `${key} must be a non-negative number` });
      }
    }
  }

  const tx = db.transaction(() => {
    for (const [key, val] of entries) {
      if (val !== undefined && val !== null && val !== '') {
        upsert.run(key, String(Number(val)));
      }
    }
  });
  tx();
  res.json({ updated: true });
});

module.exports = router;