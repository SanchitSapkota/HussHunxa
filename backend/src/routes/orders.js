const express = require('express');
const { v4: uuidv4 } = require('uuid');
const db = require('../db');
const { requireAuth, requireAdmin } = require('../middleware/auth');
const { buildInitiationSignature } = require('../utils/esewa');

const router = express.Router();

const DELIVERY_CHARGE = 60; // flat NPR delivery charge; adjust as needed

// Customer: place an order.
// payment_method: 'esewa' (default) -> creates order as pending_payment and
// returns signed eSewa form fields for the frontend to redirect to.
// payment_method: 'cod' -> confirms the order immediately (no online payment),
// decrements stock right away, and returns no eSewa payload.
router.post('/', requireAuth, (req, res) => {
  const { items, delivery_address, delivery_phone, notes, payment_method } = req.body;
  const method = payment_method === 'cod' ? 'cod' : 'esewa';
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Cart is empty' });
  }
  if (!delivery_address || !delivery_phone) {
    return res.status(400).json({ error: 'Delivery address and phone are required' });
  }

  const productIds = items.map((i) => i.product_id);
  const placeholders = productIds.map(() => '?').join(',');
  const products = db
    .prepare(`SELECT * FROM products WHERE id IN (${placeholders})`)
    .all(...productIds);
  const productMap = new Map(products.map((p) => [p.id, p]));

  let subtotal = 0;
  const lineItems = [];
  for (const item of items) {
    const p = productMap.get(item.product_id);
    if (!p) return res.status(400).json({ error: `Product ${item.product_id} not found` });
    if (item.quantity < 1) return res.status(400).json({ error: 'Invalid quantity' });
    if (p.stock < item.quantity) {
      return res.status(400).json({ error: `Not enough stock for ${p.name} (only ${p.stock} ${p.unit} left)` });
    }
    const lineTotal = p.price * item.quantity;
    subtotal += lineTotal;
    lineItems.push({ product: p, quantity: item.quantity, lineTotal });
  }

  const total = Math.round((subtotal + DELIVERY_CHARGE) * 100) / 100;
  const transactionUuid = uuidv4();
  const initialStatus = method === 'cod' ? 'cod_confirmed' : 'pending_payment';

  const insertOrder = db.prepare(
    `INSERT INTO orders (user_id, transaction_uuid, subtotal, delivery_charge, total_amount, status, payment_method, delivery_address, delivery_phone, notes)
     VALUES (?,?,?,?,?,?,?,?,?,?)`
  );
  const insertItem = db.prepare(
    `INSERT INTO order_items (order_id, product_id, product_name, unit_price, quantity, line_total) VALUES (?,?,?,?,?,?)`
  );
  const decrementStock = db.prepare('UPDATE products SET stock = MAX(stock - ?, 0) WHERE id = ?');

  const orderId = db.transaction(() => {
    const result = insertOrder.run(
      req.user.id,
      transactionUuid,
      subtotal,
      DELIVERY_CHARGE,
      total,
      initialStatus,
      method,
      delivery_address,
      delivery_phone,
      notes || null
    );
    for (const li of lineItems) {
      insertItem.run(result.lastInsertRowid, li.product.id, li.product.name, li.product.price, li.quantity, li.lineTotal);
      // Cash on Delivery is confirmed immediately, so reserve stock right away.
      // (For eSewa orders, stock is only decremented once payment is verified —
      // see routes/payment.js — so an abandoned payment doesn't lock up stock.)
      if (method === 'cod') decrementStock.run(li.quantity, li.product.id);
    }
    return result.lastInsertRowid;
  })();

  if (method === 'cod') {
    return res.status(201).json({ order_id: orderId, payment_method: 'cod' });
  }

  // Build the signed eSewa payment-initiation payload for the frontend to POST
  const productCode = process.env.ESEWA_PRODUCT_CODE;
  const signature = buildInitiationSignature(
    { total_amount: total, transaction_uuid: transactionUuid, product_code: productCode },
    process.env.ESEWA_SECRET_KEY
  );

  res.status(201).json({
    order_id: orderId,
    payment_method: 'esewa',
    esewa: {
      form_url: process.env.ESEWA_FORM_URL,
      fields: {
        amount: subtotal,
        tax_amount: 0,
        total_amount: total,
        transaction_uuid: transactionUuid,
        product_code: productCode,
        product_service_charge: 0,
        product_delivery_charge: DELIVERY_CHARGE,
        success_url: process.env.ESEWA_SUCCESS_URL,
        failure_url: process.env.ESEWA_FAILURE_URL,
        signed_field_names: 'total_amount,transaction_uuid,product_code',
        signature,
      },
    },
  });
});

router.get('/my', requireAuth, (req, res) => {
  const orders = db
    .prepare('SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC')
    .all(req.user.id);
  const items = db.prepare('SELECT * FROM order_items WHERE order_id = ?');
  const withItems = orders.map((o) => ({ ...o, items: items.all(o.id) }));
  res.json({ orders: withItems });
});

router.get('/:id', requireAuth, (req, res) => {
  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(req.params.id);
  if (!order) return res.status(404).json({ error: 'Order not found' });
  if (order.user_id !== req.user.id && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Not allowed' });
  }
  const items = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(order.id);
  res.json({ order: { ...order, items } });
});

// Admin: list all orders
router.get('/', requireAuth, requireAdmin, (req, res) => {
  const orders = db
    .prepare(
      `SELECT orders.*, users.name AS customer_name, users.email AS customer_email
       FROM orders JOIN users ON users.id = orders.user_id
       ORDER BY orders.created_at DESC`
    )
    .all();
  res.json({ orders });
});

// Admin: update order status (preparing / out_for_delivery / delivered / cancelled)
router.put('/:id/status', requireAuth, requireAdmin, (req, res) => {
  const { status } = req.body;
  const allowed = ['pending_payment', 'paid', 'cod_confirmed', 'failed', 'preparing', 'out_for_delivery', 'delivered', 'cancelled'];
  if (!allowed.includes(status)) return res.status(400).json({ error: 'Invalid status' });
  const result = db
    .prepare(`UPDATE orders SET status = ?, updated_at = datetime('now') WHERE id = ?`)
    .run(status, req.params.id);
  if (result.changes === 0) return res.status(404).json({ error: 'Order not found' });
  res.json({ ok: true });
});

module.exports = router;
