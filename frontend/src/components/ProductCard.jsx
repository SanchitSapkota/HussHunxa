import { useState } from 'react';
import { useCart } from '../context/CartContext';

export default function ProductCard({ product }) {
  const { addItem, items } = useCart();
  const inCart = items.find((i) => i.product.id === product.id);
  const [qty, setQty] = useState(1);
  const [imgFailed, setImgFailed] = useState(false);

  const outOfStock = product.stock <= 0;
  const showImage = product.image_url && !imgFailed;

  return (
    <div className="product-card">
      <div className="product-image-wrap">
        {showImage ? (
          <img
            className="product-image"
            src={product.image_url}
            alt={product.name}
            onError={() => setImgFailed(true)}
          />
        ) : (
          <div className="product-image-placeholder" aria-hidden="true">
            🥬
          </div>
        )}
      </div>
      <span className="product-tag">{product.category}</span>
      <h3>{product.name}</h3>
      <p className="product-desc">{product.description}</p>
      <div className="product-row">
        <span className="product-price price">
          Rs {product.price}
          <span className="product-unit"> / {product.unit}</span>
        </span>
        {product.stock <= 10 && !outOfStock && <span className="stock-low">Only {product.stock} left</span>}
        {outOfStock && <span className="stock-low">Out of stock</span>}
      </div>

      {!outOfStock && (
        <div className="qty-row">
          <button className="qty-btn" onClick={() => setQty((q) => Math.max(1, q - 1))} aria-label="Decrease quantity">
            −
          </button>
          <span className="qty-value">{qty}</span>
          <button
            className="qty-btn"
            onClick={() => setQty((q) => Math.min(product.stock, q + 1))}
            aria-label="Increase quantity"
          >
            +
          </button>
          <button
            className="btn btn-dark btn-sm"
            style={{ marginLeft: 'auto' }}
            onClick={() => addItem(product, qty)}
          >
            {inCart ? 'Add more' : 'Add to cart'}
          </button>
        </div>
      )}
    </div>
  );
}
