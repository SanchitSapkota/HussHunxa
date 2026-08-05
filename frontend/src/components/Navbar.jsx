import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';

export default function Navbar() {
  const { user, logout } = useAuth();
  const { count } = useCart();
  const navigate = useNavigate();

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <Link to="/" className="brand">
          HussHunxa <small>fresh today</small>
        </Link>
        <nav className="nav-links">
          <Link to="/">Shop</Link>
          {user?.role === 'admin' ? (
            <Link to="/admin/products">Admin</Link>
          ) : (
            <>
              <Link to="/orders">My orders</Link>
              <Link to="/cart">
                Cart{count > 0 && <span className="cart-pill">{count}</span>}
              </Link>
            </>
          )}
          {user ? (
            <button
              className="nav-link-btn"
              onClick={() => {
                logout();
                navigate('/');
              }}
            >
              Log out ({user.name.split(' ')[0]})
            </button>
          ) : (
            <Link to="/login">Log in</Link>
          )}
        </nav>
      </div>
    </header>
  );
}
