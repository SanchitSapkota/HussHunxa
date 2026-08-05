import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api } from '../api';

export default function Orders() {
  const { token } = useAuth();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .myOrders(token)
      .then((d) => setOrders(d.orders))
      .finally(() => setLoading(false));
  }, [token]);

  if (loading) return <div className="page">Loading your orders…</div>;

  if (orders.length === 0) {
    return (
      <div className="page">
        <div className="empty-state">
          <h3>No orders yet</h3>
          <p>Once you place an order, it'll show up here.</p>
          <Link to="/" className="btn btn-dark" style={{ marginTop: 12 }}>
            Start shopping
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="page">
      <h2 style={{ marginTop: 32 }}>My orders</h2>
      {orders.map((o) => (
        <div key={o.id} className="product-card" style={{ marginBottom: 14 }}>
          <div className="product-row">
            <strong>Order #{o.id}</strong>
            <span className={`badge badge-${o.status}`}>{o.status.replace(/_/g, ' ')}</span>
          </div>
          <p className="product-desc">{new Date(o.created_at).toLocaleString()}</p>
          <ul style={{ margin: '4px 0', paddingLeft: 18, color: 'var(--ink-soft)', fontSize: '0.88rem' }}>
            {o.items.map((i) => (
              <li key={i.id}>
                {i.product_name} × {i.quantity} — Rs {i.line_total}
              </li>
            ))}
          </ul>
          <div className="product-row">
            <span>Delivering to: {o.delivery_address}</span>
            <span className="price">Total Rs {o.total_amount}</span>
          </div>
        </div>
      ))}
    </div>
  );
}
