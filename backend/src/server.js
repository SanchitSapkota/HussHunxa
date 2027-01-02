require('dotenv').config();

const express = require('express');
const cors = require('cors');
const db = require('./db');

const authRoutes = require('./routes/auth');
const productRoutes = require('./routes/products');
const orderRoutes = require('./routes/orders');
const adminRoutes = require('./routes/admin');
const deliveryRoutes = require('./routes/delivery');

const app = express();
const PORT = Number(process.env.PORT || 4000);

app.use(
  cors({
    origin: process.env.CORS_ORIGIN || true,
    credentials: true,
  })
);
app.use(express.json());

// Touch DB on boot so migrations and default admin seeding run immediately
db.prepare('SELECT 1').get();

app.get('/api/health', (req, res) => {
  res.json({ ok: true, service: 'husshunxa-api' });
});

app.use('/api/auth', authRoutes);
app.use('/api/products', productRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/delivery', deliveryRoutes);

// Optional routes — mount only if those files exist in your repo
for (const [mount, file] of [
  ['/api/addresses', './routes/addresses'],
  ['/api/payments', './routes/payments'],
]) {
  try {
    app.use(mount, require(file));
  } catch (err) {
    if (err.code !== 'MODULE_NOT_FOUND') {
      throw err;
    }
  }
}

app.use((err, req, res, next) => {
  console.error(err);
  if (res.headersSent) return next(err);
  return res.status(err.status || 500).json({
    error: err.message || 'Internal server error.',
  });
});

app.listen(PORT, () => {
  console.log(`HussHunxa API listening on http://localhost:${PORT}`);
});
