HussHunxa — Full-Stack Grocery E-Commerce Platform

A full-stack online grocery store with separate customer and admin experiences — built end to end with a React frontend, an Express/SQLite backend and a real integration with eSewa, Nepal's leading digital wallet.

Customers browse, cart and check out with either eSewa or Cash on Delivery. Admins manage inventory and move orders through a full fulfillment pipeline — all from a single, role-protected codebase.


Customer

Browse, search and filter products by category
Cart with live quantity adjustment and stock limits
Checkout with eSewa or Cash on Delivery
Order history with live status tracking

Admin

Full product CRUD — add, edit, hide, delete, manage stock
Order management across a 6-stage pipeline: pending → paid/COD confirmed → preparing → out for delivery → delivered
Role-based access enforced at the API level, not just hidden in the UI

Payments (the interesting part)

eSewa ePay v2 integration with HMAC-SHA256 request signing
Two-layer payment verification: signature check and a server-to-server status API call — so a spoofed success redirect can never fake a paid order
Stock is only decremented once payment is independently confirmed
🛠 Tech stack
Layer	Tech
Frontend	React 18, Vite, React Router
Backend	Node.js, Express
Database	SQLite (better-sqlite3)
Auth	JWT (jsonwebtoken), bcryptjs for password hashing
Payments	eSewa ePay v2 (HMAC-SHA256 signed transactions)

No ORM, no framework magic — raw SQL and a hand-rolled REST API, by choice, to keep the request/response flow fully transparent.

🚀 Running it locally
bash
# backend
cd backend
cp .env.example .env
npm install
npm run dev        # → http://localhost:4000

# frontend (new terminal)
cd frontend
npm install
npm run dev    
