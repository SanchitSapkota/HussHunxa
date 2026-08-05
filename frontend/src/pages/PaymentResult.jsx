import { Link, useSearchParams } from 'react-router-dom';

export default function PaymentResult({ status }) {
  const [params] = useSearchParams();
  const orderId = params.get('order');
  const reason = params.get('reason');

  const copy = {
    success: {
      title: 'Payment received',
      body: `Thanks — your order${orderId ? ` #${orderId}` : ''} is confirmed and being packed.`,
    },
    pending: {
      title: "We're confirming your payment",
      body: `eSewa hasn't responded yet. We'll update order${orderId ? ` #${orderId}` : ''} automatically — check My Orders shortly.`,
    },
    failure: {
      title: 'Payment did not go through',
      body: reason
        ? `Something went wrong (${reason}). No money was taken. You can try again from your cart.`
        : 'No money was taken. You can try again from your cart.',
    },
  }[status];

  return (
    <div className="page">
      <div className="center-page">
        <h2>{copy.title}</h2>
        <p style={{ color: 'var(--ink-soft)', maxWidth: '42ch' }}>{copy.body}</p>
        <div style={{ display: 'flex', gap: 12, marginTop: 8 }}>
          <Link to="/orders" className="btn btn-dark">
            View my orders
          </Link>
          <Link to="/" className="btn btn-outline">
            Back to shop
          </Link>
        </div>
      </div>
    </div>
  );
}
