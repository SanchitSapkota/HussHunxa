import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { api } from '../api';

const DELIVERY_CHARGE = 60;

export default function Checkout() {
  const { user, token } = useAuth();
  const { items, subtotal, clearCart } = useCart();
  const navigate = useNavigate();
  const formRef = useRef(null);

  const [address, setAddress] = useState(user?.address || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [notes, setNotes] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('esewa'); // 'esewa' | 'cod'
  const [esewaFields, setEsewaFields] = useState(null);
  const [esewaUrl, setEsewaUrl] = useState('');
  const [codOrderId, setCodOrderId] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Submit the hidden eSewa form only once React has actually rendered its
  // inputs (waiting on state rather than a fixed setTimeout is more reliable
  // across slower machines/browsers).
  useEffect(() => {
    if (esewaFields && formRef.current) {
      formRef.current.submit();
    }
  }, [esewaFields]);

  if (items.length === 0 && !codOrderId && !esewaFields) {
    navigate('/cart');
    return null;
  }

  const placeOrder = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const body = {
        items: items.map((i) => ({ product_id: i.product.id, quantity: i.quantity })),
        delivery_address: address,
        delivery_phone: phone,
        notes,
        payment_method: paymentMethod,
      };
      const result = await api.placeOrder(body, token);
      if (paymentMethod === 'cod') {
        clearCart();
        setCodOrderId(result.order_id);
      } else {
        if (!result.esewa?.form_url) {
          throw new Error('eSewa is not configured on the server yet — check backend/.env');
        }
        setEsewaFields(result.esewa.fields);
        setEsewaUrl(result.esewa.form_url);
        clearCart();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  if (codOrderId) {
    return (
      <div className="page">
        <div className="center-page">
          <h2>Order placed!</h2>
          <p style={{ color: 'var(--ink-soft)', maxWidth: '42ch' }}>
            Order #{codOrderId} is confirmed for Cash on Delivery. Have Rs {subtotal + DELIVERY_CHARGE} ready
            for the rider when it arrives.
          </p>
          <div style={{ display: 'flex', gap: 12, marginTop: 8 }}>
            <Link to="/orders" className="btn btn-dark">View my orders</Link>
            <Link to="/" className="btn btn-outline">Back to shop</Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="page">
      <h2 style={{ marginTop: 32 }}>Checkout</h2>
      <div className="checkout-grid">
        <form className="form-card" style={{ margin: 0 }} onSubmit={placeOrder}>
          {error && <div className="error-banner">{error}</div>}
          <div className="field">
            <label>Delivery address</label>
            <textarea rows={3} required value={address} onChange={(e) => setAddress(e.target.value)} />
          </div>
          <div className="field">
            <label>Phone number</label>
            <input required value={phone} onChange={(e) => setPhone(e.target.value)} />
          </div>
          <div className="field">
            <label>Notes for the rider (optional)</label>
            <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>

          <div className="field">
            <label>Payment method</label>
            <div style={{ display: 'flex', gap: 10 }}>
              <label
                style={{
                  flex: 1,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  border: `1.5px solid ${paymentMethod === 'esewa' ? 'var(--green)' : 'var(--line)'}`,
                  borderRadius: 8,
                  padding: '10px 12px',
                  cursor: 'pointer',
                  fontWeight: 500,
                  fontSize: '0.9rem',
                }}
              >
                <input
                  type="radio"
                  name="paymentMethod"
                  value="esewa"
                  checked={paymentMethod === 'esewa'}
                  onChange={() => setPaymentMethod('esewa')}
                />
                Pay with eSewa
              </label>
              <label
                style={{
                  flex: 1,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  border: `1.5px solid ${paymentMethod === 'cod' ? 'var(--green)' : 'var(--line)'}`,
                  borderRadius: 8,
                  padding: '10px 12px',
                  cursor: 'pointer',
                  fontWeight: 500,
                  fontSize: '0.9rem',
                }}
              >
                <input
                  type="radio"
                  name="paymentMethod"
                  value="cod"
                  checked={paymentMethod === 'cod'}
                  onChange={() => setPaymentMethod('cod')}
                />
                Cash on delivery
              </label>
            </div>
          </div>

          <button className="btn btn-primary btn-block" disabled={loading}>
            {loading
              ? 'Placing order…'
              : paymentMethod === 'esewa'
              ? 'Pay with eSewa'
              : 'Place order (pay on arrival)'}
          </button>

          {paymentMethod === 'esewa' ? (
            <p style={{ fontSize: '0.78rem', color: 'var(--ink-soft)', marginTop: 12 }}>
            </p>
          ) : (
            <p style={{ fontSize: '0.78rem', color: 'var(--ink-soft)', marginTop: 12 }}>
              Pay in cash when your order arrives — no online payment needed.
            </p>
          )}
        </form>

        <div className="summary-card">
          <h3>Order summary</h3>
          <div className="summary-line">
            <span>Subtotal</span>
            <span>Rs {subtotal}</span>
          </div>
          <div className="summary-line">
            <span>Delivery</span>
            <span>Rs {DELIVERY_CHARGE}</span>
          </div>
          <div className="summary-total">
            <span>Total</span>
            <span>Rs {subtotal + DELIVERY_CHARGE}</span>
          </div>
        </div>
      </div>

      {/* Hidden auto-submitting form to eSewa's ePay v2 endpoint */}
      {esewaFields && (
        <form ref={formRef} action={esewaUrl} method="POST" style={{ display: 'none' }}>
          {Object.entries(esewaFields).map(([key, value]) => (
            <input key={key} type="hidden" name={key} value={value} readOnly />
          ))}
        </form>
      )}
    </div>
  );
}
