import { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../api';

const NEXT_STATUS = {
  paid: 'preparing',
  cod_confirmed: 'preparing',
  preparing: 'out_for_delivery',
  out_for_delivery: 'delivered',
};
const NEXT_LABEL = {
  paid: 'Start preparing',
  cod_confirmed: 'Start preparing',
  preparing: 'Send out for delivery',
  out_for_delivery: 'Mark delivered (collect cash)',
};

export default function AdminOrders() {
  const { token } = useAuth();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');

  const load = () => api.allOrders(token).then((d) => setOrders(d.orders));

  useEffect(() => {
    load().finally(() => setLoading(false));
  }, []);

  const advance = async (order) => {
    const next = NEXT_STATUS[order.status];
    if (!next) return;
    await api.updateOrderStatus(order.id, next, token);
    load();
  };

  const cancel = async (order) => {
    if (!confirm(`Cancel order #${order.id}?`)) return;
    await api.updateOrderStatus(order.id, 'cancelled', token);
    load();
  };

  if (loading) return <p>Loading orders…</p>;

  const filtered = filter === 'all' ? orders : orders.filter((o) => o.status === filter);
  const statuses = ['all', ...Array.from(new Set(orders.map((o) => o.status)))];

  return (
    <div>
      <div className="category-tabs">
        {statuses.map((s) => (
          <button
            key={s}
            className={`category-tab ${filter === s ? 'active' : ''}`}
            onClick={() => setFilter(s)}
          >
            {s.replace(/_/g, ' ')}
          </button>
        ))}
      </div>

      <table>
        <thead>
          <tr>
            <th>Order</th>
            <th>Customer</th>
            <th>Total</th>
            <th>Status</th>
            <th>Placed</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {filtered.map((o) => (
            <tr key={o.id}>
              <td>#{o.id}</td>
              <td>
                {o.customer_name}
                <br />
                <span style={{ color: 'var(--ink-soft)', fontSize: '0.78rem' }}>{o.customer_email}</span>
              </td>
              <td className="num">Rs {o.total_amount}</td>
              <td>
                <span className={`badge badge-${o.status}`}>{o.status.replace(/_/g, ' ')}</span>
              </td>
              <td style={{ fontSize: '0.8rem', color: 'var(--ink-soft)' }}>
                {new Date(o.created_at).toLocaleDateString()}
              </td>
              <td style={{ display: 'flex', gap: 6 }}>
                {NEXT_STATUS[o.status] && (
                  <button className="btn btn-dark btn-sm" onClick={() => advance(o)}>
                    {NEXT_LABEL[o.status]}
                  </button>
                )}
                {['paid', 'cod_confirmed', 'preparing'].includes(o.status) && (
                  <button className="btn btn-danger btn-sm" onClick={() => cancel(o)}>
                    Cancel
                  </button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {filtered.length === 0 && <div className="empty-state">No orders in this status.</div>}
    </div>
  );
}
