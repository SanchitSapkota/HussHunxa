import { Link, useNavigate } from 'react-router-dom';
import { useCart } from '../context/CartContext';

export default function Cart() {
  const { items, setQuantity, removeItem, subtotal } = useCart();
  const navigate = useNavigate();

  if (items.length === 0) {
    return (
      <div className="page">
        <div className="empty-state">
          <h3>Your cart is empty</h3>
          <p>Add something fresh from the shop to get started.</p>
          <Link to="/" className="btn btn-dark" style={{ marginTop: 12 }}>
            Browse products
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="page">
      <h2 style={{ marginTop: 32 }}>Your cart</h2>
      <div className="checkout-grid">
        <div>
          {items.map(({ product, quantity }) => (
            <div className="cart-row" key={product.id}>
              <div>
                <strong>{product.name}</strong>
                <div style={{ color: 'var(--ink-soft)', fontSize: '0.85rem' }}>
                  Rs {product.price} / {product.unit}
                </div>
              </div>
              <div className="qty-row">
                <button className="qty-btn" onClick={() => setQuantity(product.id, quantity - 1)}>
                  −
                </button>
                <span className="qty-value">{quantity}</span>
                <button
                  className="qty-btn"
                  onClick={() => setQuantity(product.id, Math.min(product.stock, quantity + 1))}
                >
                  +
                </button>
              </div>
              <span className="price">Rs {product.price * quantity}</span>
              <button className="btn btn-danger btn-sm" onClick={() => removeItem(product.id)}>
                Remove
              </button>
            </div>
          ))}
        </div>

        <div className="summary-card">
          <h3>Order summary</h3>
          <div className="summary-line">
            <span>Subtotal</span>
            <span>Rs {subtotal}</span>
          </div>
          <div className="summary-line">
            <span>Delivery</span>
            <span>Calculated at checkout</span>
          </div>
          <div className="summary-total">
            <span>Estimated total</span>
            <span>Rs {subtotal}+</span>
          </div>
          <button className="btn btn-primary btn-block" style={{ marginTop: 16 }} onClick={() => navigate('/checkout')}>
            Proceed to checkout
          </button>
        </div>
      </div>
    </div>
  );
}
