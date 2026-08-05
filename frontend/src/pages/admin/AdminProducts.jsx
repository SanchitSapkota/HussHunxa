import { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../api';

const EMPTY_FORM = {
  name: '',
  description: '',
  category: '',
  price: '',
  unit: 'kg',
  stock: '',
  image_url: '',
};

export default function AdminProducts() {
  const { token } = useAuth();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null); // product being edited, or 'new'
  const [form, setForm] = useState(EMPTY_FORM);

  const load = () => api.listProducts(true, token).then((d) => setProducts(d.products));

  useEffect(() => {
    load().finally(() => setLoading(false));
  }, []);

  const openNew = () => {
    setForm(EMPTY_FORM);
    setEditing('new');
  };
  const openEdit = (p) => {
    setForm({ ...p });
    setEditing(p.id);
  };
  const close = () => setEditing(null);

  const save = async (e) => {
    e.preventDefault();
    setError('');
    const payload = { ...form, price: Number(form.price), stock: Number(form.stock) };
    try {
      if (editing === 'new') await api.createProduct(payload, token);
      else await api.updateProduct(editing, payload, token);
      close();
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  const remove = async (id) => {
    if (!confirm('Delete this product? This cannot be undone.')) return;
    await api.deleteProduct(id, token);
    load();
  };

  const toggleActive = async (p) => {
    await api.updateProduct(p.id, { is_active: p.is_active ? 0 : 1 }, token);
    load();
  };

  if (loading) return <p>Loading inventory…</p>;

  return (
    <div>
      <div className="section-head" style={{ margin: '0 0 16px' }}>
        <h2 style={{ fontSize: '1.2rem' }}>Products ({products.length})</h2>
        <button className="btn btn-primary btn-sm" onClick={openNew}>
          + Add product
        </button>
      </div>

      <table>
        <thead>
          <tr>
            <th>Name</th>
            <th>Category</th>
            <th>Price</th>
            <th>Stock</th>
            <th>Status</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {products.map((p) => (
            <tr key={p.id}>
              <td>{p.name}</td>
              <td>{p.category}</td>
              <td className="num">Rs {p.price} / {p.unit}</td>
              <td className="num">{p.stock}</td>
              <td>
                <span className={`badge ${p.is_active ? 'badge-paid' : 'badge-cancelled'}`}>
                  {p.is_active ? 'active' : 'hidden'}
                </span>
              </td>
              <td style={{ display: 'flex', gap: 6 }}>
                <button className="btn btn-outline btn-sm" onClick={() => openEdit(p)}>
                  Edit
                </button>
                <button className="btn btn-outline btn-sm" onClick={() => toggleActive(p)}>
                  {p.is_active ? 'Hide' : 'Show'}
                </button>
                <button className="btn btn-danger btn-sm" onClick={() => remove(p.id)}>
                  Delete
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {editing && (
        <div className="modal-backdrop" onClick={close}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <h3>{editing === 'new' ? 'Add product' : 'Edit product'}</h3>
            {error && <div className="error-banner">{error}</div>}
            <form onSubmit={save}>
              <div className="field">
                <label>Name</label>
                <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </div>
              <div className="field">
                <label>Description</label>
                <input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
              </div>
              <div className="field">
                <label>Category</label>
                <input required value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div className="field">
                  <label>Price (Rs)</label>
                  <input type="number" step="0.01" required value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} />
                </div>
                <div className="field">
                  <label>Unit</label>
                  <input required value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} placeholder="kg, pcs, ltr…" />
                </div>
              </div>
              <div className="field">
                <label>Stock quantity</label>
                <input type="number" required value={form.stock} onChange={(e) => setForm({ ...form, stock: e.target.value })} />
              </div>
              <div className="field">
                <label>Image URL (optional)</label>
                <input value={form.image_url} onChange={(e) => setForm({ ...form, image_url: e.target.value })} />
              </div>
              <div style={{ display: 'flex', gap: 10, marginTop: 8 }}>
                <button className="btn btn-primary" type="submit">Save</button>
                <button className="btn btn-outline" type="button" onClick={close}>Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
