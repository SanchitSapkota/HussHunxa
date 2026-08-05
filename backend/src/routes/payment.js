const express = require('express');
const https = require('https');
const db = require('../db');
const { verifyCallback } = require('../utils/esewa');

const router = express.Router();

function redirectToClient(res, path) {
  res.redirect(`${process.env.CLIENT_URL}${path}`);
}

// Calls eSewa's status-check API as a second, server-to-server confirmation.
// Never trust the redirect alone — an attacker could replay a crafted
// success_url. This is the defence-in-depth step.
function checkEsewaStatus({ product_code, total_amount, transaction_uuid }) {
  return new Promise((resolve, reject) => {
    const url = `${process.env.ESEWA_STATUS_URL}/?product_code=${encodeURIComponent(
      product_code
    )}&total_amount=${encodeURIComponent(total_amount)}&transaction_uuid=${encodeURIComponent(transaction_uuid)}`;
    https
      .get(url, (r) => {
        let data = '';
        r.on('data', (chunk) => (data += chunk));
        r.on('end', () => {
          try {
            resolve(JSON.parse(data));
          } catch (e) {
            reject(e);
          }
        });
      })
      .on('error', reject);
  });
}

router.get('/success', async (req, res) => {
  try {
    const { data } = req.query;
    if (!data) return redirectToClient(res, '/payment/failure?reason=missing_data');

    const { valid, decoded } = verifyCallback(data, process.env.ESEWA_SECRET_KEY);
    if (!valid) return redirectToClient(res, '/payment/failure?reason=bad_signature');

    const order = db.prepare('SELECT * FROM orders WHERE transaction_uuid = ?').get(decoded.transaction_uuid);
    if (!order) return redirectToClient(res, '/payment/failure?reason=order_not_found');

    // Server-to-server confirmation before trusting the redirect
    let statusOk = decoded.status === 'COMPLETE';
    try {
      const statusCheck = await checkEsewaStatus({
        product_code: process.env.ESEWA_PRODUCT_CODE,
        total_amount: order.total_amount,
        transaction_uuid: order.transaction_uuid,
      });
      statusOk = statusOk && statusCheck.status === 'COMPLETE';
    } catch {
      // If the status API is unreachable, fall back to "pending" rather than
      // auto-marking paid — never trust the redirect alone.
      return redirectToClient(res, `/payment/pending?order=${order.id}`);
    }

    if (!statusOk) return redirectToClient(res, `/payment/failure?order=${order.id}`);

    const applyPaid = db.transaction(() => {
      db.prepare(
        `UPDATE orders SET status='paid', esewa_ref_id=?, updated_at=datetime('now') WHERE id=?`
      ).run(decoded.transaction_code || null, order.id);

      const items = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(order.id);
      const decrementStock = db.prepare('UPDATE products SET stock = MAX(stock - ?, 0) WHERE id = ?');
      for (const item of items) {
        if (item.product_id) decrementStock.run(item.quantity, item.product_id);
      }
    });
    applyPaid();

    redirectToClient(res, `/payment/success?order=${order.id}`);
  } catch (err) {
    console.error('Payment success handler error:', err);
    redirectToClient(res, '/payment/failure?reason=server_error');
  }
});

router.get('/failure', (req, res) => {
  const { order } = req.query;
  if (order) {
    db.prepare(`UPDATE orders SET status='failed', updated_at=datetime('now') WHERE id=? AND status='pending_payment'`).run(order);
  }
  redirectToClient(res, `/payment/failure${order ? `?order=${order}` : ''}`);
});

module.exports = router;
