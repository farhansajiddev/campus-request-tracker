// Header.jsx: site header with navigation, the current user and a mobile menu.
import { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";

export default function Header() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();

  async function handleLogout() {
    setOpen(false);
    await logout();
    navigate("/login", { replace: true });
  }

  return (
    <header className="site-header">
      <div className="container header-inner">
        <Link className="brand" to="/">
          <span className="brand-mark" aria-hidden="true">FC</span>
          <span className="brand-name">FixIt Campus</span>
        </Link>
        <button className="nav-toggle" type="button" aria-expanded={open} aria-controls="site-nav" onClick={() => setOpen(!open)}>
          Menu
        </button>
        <nav className={`site-nav${open ? " open" : ""}`} id="site-nav" aria-label="Main">
          <ul onClick={e => e.target.closest("a") && setOpen(false)}>
            <li><NavLink to="/" end>Dashboard</NavLink></li>
            <li><a href="/#new-request">New request</a></li>
            <li className="user-menu">
              <span className="user-name">
                {user.name} <span className="role-badge">{user.role === "staff" ? "Staff" : "Student"}</span>
              </span>
              <button type="button" className="link-button" onClick={handleLogout}>Log out</button>
            </li>
          </ul>
        </nav>
      </div>
    </header>
  );
}
