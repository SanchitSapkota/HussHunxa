import { NavLink, Outlet } from 'react-router-dom';

export default function AdminLayout() {
  return (
    <div className="page">
      <h2 style={{ marginTop: 32 }}>Admin</h2>
      <div className="admin-shell">
        <aside className="admin-sidebar">
          <NavLink to="/admin/products" className={({ isActive }) => (isActive ? 'active' : '')}>
            Products
          </NavLink>
          <NavLink to="/admin/orders" className={({ isActive }) => (isActive ? 'active' : '')}>
            Orders
          </NavLink>
        </aside>
        <div>
          <Outlet />
        </div>
      </div>
    </div>
  );
}
