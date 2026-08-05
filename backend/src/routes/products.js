const express = require('express');
const db = require('../db');
const { requireAuth, requireAdmin } = require('../middleware/auth');

const router = express.Router();

// Public: list active products (customers), or all products (admin, ?all=1)
router.get('/', (req, res) => {
  const showAll = req.query.all === '1';
  const rows = showAll
    ? db.prepare('SELECT * FROM products ORDER BY category, name').all()
    : db.prepare('SELECT * FROM products WHERE is_active = 1 AND stock > 0 ORDER BY category, name').all();
  res.json({ products: rows });
});

router.get('/:id', (req, res) => {
  const product = db.prepare('SELECT * FROM products WHERE id = ?').get(req.params.id);
  if (!product) return res.status(404).json({ error: 'Product not found' });
  res.json({ product });
});

// Admin only: create
router.post('/', requireAuth, requireAdmin, (req, res) => {
  const { name, description, category, price, unit, stock, image_url } = req.body;
  if (!name || price == null) return res.status(400).json({ error: 'Name and price are required' });
  const result = db
    .prepare(
      `INSERT INTO products (name, description, category, price, unit, stock, image_url) VALUES (?,?,?,?,?,?,?)`
    )
    .run(name, description || '', category || 'General', price, unit || 'pcs', stock ?? 0, image_url || '');
  const product = db.prepare('SELECT * FROM products WHERE id = ?').get(result.lastInsertRowid);
  res.status(201).json({ product });
});

// Admin only: update
router.put('/:id', requireAuth, requireAdmin, (req, res) => {
  const existing = db.prepare('SELECT * FROM products WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Product not found' });
  const { name, description, category, price, unit, stock, image_url, is_active } = req.body;
  db.prepare(
    `UPDATE products SET name=?, description=?, category=?, price=?, unit=?, stock=?, image_url=?, is_active=?, updated_at=datetime('now') WHERE id=?`
  ).run(
    name ?? existing.name,
    description ?? existing.description,
    category ?? existing.category,
    price ?? existing.price,
    unit ?? existing.unit,
    stock ?? existing.stock,
    image_url ?? existing.image_url,
    is_active ?? existing.is_active,
    req.params.id
  );
  const product = db.prepare('SELECT * FROM products WHERE id = ?').get(req.params.id);
  res.json({ product });
});

// Admin only: delete
router.delete('/:id', requireAuth, requireAdmin, (req, res) => {
  const result = db.prepare('DELETE FROM products WHERE id = ?').run(req.params.id);
  if (result.changes === 0) return res.status(404).json({ error: 'Product not found' });
  res.json({ ok: true });
});

module.exports = router;
