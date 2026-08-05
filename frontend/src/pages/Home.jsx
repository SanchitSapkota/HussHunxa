import { useEffect, useMemo, useState } from 'react';
import { api } from '../api';
import ProductCard from '../components/ProductCard';

export default function Home() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [category, setCategory] = useState('All');
  const [query, setQuery] = useState('');

  useEffect(() => {
    api
      .listProducts(false)
      .then((d) => setProducts(d.products))
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  const categories = useMemo(
    () => ['All', ...Array.from(new Set(products.map((p) => p.category)))],
    [products]
  );

  const filtered = products.filter(
    (p) =>
      (category === 'All' || p.category === category) &&
      p.name.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <div>
      <section className="hero">
        <div className="hero-inner">
          <div>
            <h1>Groceries from the market, at your door by evening.</h1>
            <p>
              Vegetables, fruits, grains and daily essentials — picked fresh each morning and
              delivered across Chitwan. Pay easily with eSewa at checkout.
            </p>
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search for tomato, rice, milk…"
              style={{
                padding: '11px 16px',
                borderRadius: 8,
                border: 'none',
                width: 'min(360px, 100%)',
                fontSize: '0.95rem',
              }}
            />
          </div>
          <div className="stamp">
            <div className="stamp-text">
              Fresh
              <br />
              Today
              <span className="stamp-sub">Taaja Market</span>
            </div>
          </div>
        </div>
      </section>

      <div className="page">
        <div className="section-head">
          <h2>Today's stock</h2>
        </div>
        <div className="category-tabs">
          {categories.map((c) => (
            <button
              key={c}
              className={`category-tab ${category === c ? 'active' : ''}`}
              onClick={() => setCategory(c)}
            >
              {c}
            </button>
          ))}
        </div>

        {loading && <p>Loading the stall…</p>}
        {error && <div className="error-banner">{error}</div>}
        {!loading && filtered.length === 0 && (
          <div className="empty-state">Nothing matches — try a different search or category.</div>
        )}

        <div className="grid">
          {filtered.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      </div>
    </div>
  );
}
