const Database = require('better-sqlite3');
const path = require('path');
const bcrypt = require('bcryptjs');

const db = new Database(path.join(__dirname, '..', '..', 'taaja.db'));
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  phone TEXT,
  address TEXT,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'customer' CHECK(role IN ('customer','admin')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  description TEXT,
  category TEXT NOT NULL DEFAULT 'General',
  price REAL NOT NULL,
  unit TEXT NOT NULL DEFAULT 'pcs',
  stock INTEGER NOT NULL DEFAULT 0,
  image_url TEXT,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id),
  transaction_uuid TEXT UNIQUE NOT NULL,
  subtotal REAL NOT NULL,
  delivery_charge REAL NOT NULL DEFAULT 0,
  total_amount REAL NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending_payment'
    CHECK(status IN ('pending_payment','paid','cod_confirmed','failed','preparing','out_for_delivery','delivered','cancelled')),
  payment_method TEXT NOT NULL DEFAULT 'esewa',
  esewa_ref_id TEXT,
  delivery_address TEXT NOT NULL,
  delivery_phone TEXT NOT NULL,
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS order_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id INTEGER REFERENCES products(id),
  product_name TEXT NOT NULL,
  unit_price REAL NOT NULL,
  quantity INTEGER NOT NULL,
  line_total REAL NOT NULL
);
`);

// --- seed an admin + sample products on first run ---
const userCount = db.prepare('SELECT COUNT(*) AS c FROM users').get().c;
if (userCount === 0) {
  const insertUser = db.prepare(
    `INSERT INTO users (name, email, phone, address, password_hash, role) VALUES (?,?,?,?,?,?)`
  );
  insertUser.run(
    'Store Admin',
    'admin@taaja.test',
    '9800000000',
    'Kathmandu',
    bcrypt.hashSync('Admin@123', 10),
    'admin'
  );
  insertUser.run(
    'Test Customer',
    'customer@taaja.test',
    '9811111111',
    'Baneshwor, Kathmandu',
    bcrypt.hashSync('Customer@123', 10),
    'customer'
  );
}

const productCount = db.prepare('SELECT COUNT(*) AS c FROM products').get().c;
if (productCount === 0) {
  const insertProduct = db.prepare(
    `INSERT INTO products (name, description, category, price, unit, stock, image_url) VALUES (?,?,?,?,?,?,?)`
  );
  const sample = [
    ['Tomato', 'Fresh red tomatoes, locally grown', 'Vegetables', 60, 'kg', 120, ''],
    ['Potato', 'Farm-fresh potatoes', 'Vegetables', 45, 'kg', 200, ''],
    ['Cauliflower', 'Whole head, hill-grown', 'Vegetables', 50, 'pcs', 80, ''],
    ['Spinach (Saag)', 'Bunch, cut this morning', 'Vegetables', 30, 'bunch', 60, ''],
    ['Banana', 'Sweet ripe bananas', 'Fruits', 120, 'dozen', 50, ''],
    ['Apple', 'Crisp red apples', 'Fruits', 320, 'kg', 90, ''],
    ['Basmati Rice', 'Premium aged basmati', 'Grains', 180, 'kg', 300, ''],
    ['Lentils (Masoor Dal)', 'Red lentils, cleaned', 'Grains', 165, 'kg', 150, ''],
    ['Mustard Oil', 'Cold-pressed, 1L bottle', 'Cooking Essentials', 320, 'ltr', 70, ''],
    ['Whole Milk', 'Pasteurized, 1L pouch', 'Dairy', 90, 'ltr', 100, ''],
    ['Eggs', 'Farm eggs, tray of 30', 'Dairy', 480, 'tray', 40, ''],
    ['Turmeric Powder', 'Ground turmeric, 200g pack', 'Spices', 85, 'pack', 110, ''],
  ];
  const insertMany = db.transaction((rows) => {
    for (const r of rows) insertProduct.run(...r);
  });
  insertMany(sample);
}

module.exports = db;
