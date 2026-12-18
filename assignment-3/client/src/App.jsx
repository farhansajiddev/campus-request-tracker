// App.jsx: routes, and the guard that sends logged-out users to the login page.
import { Navigate, Outlet, Route, Routes, useLocation, Link } from "react-router-dom";
import { useAuth } from "./context/AuthContext.jsx";
import { useApp } from "./context/AppContext.jsx";
import Header from "./components/Header.jsx";
import { ErrorState, LoadingState } from "./components/States.jsx";
import DashboardPage from "./pages/DashboardPage.jsx";
import RequestDetailPage from "./pages/RequestDetailPage.jsx";
import { LoginPage, RegisterPage } from "./pages/AuthPages.jsx";

function ProtectedLayout() {
  const { user, checking } = useAuth();
  const { meta, metaError, loadMeta } = useApp();
  const location = useLocation();

  if (checking) return <div className="container page-pad"><LoadingState label="Checking your session…" /></div>;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (metaError) return <div className="container page-pad"><ErrorState message={metaError} onRetry={loadMeta} /></div>;
  if (!meta) return <div className="container page-pad"><LoadingState /></div>;

  return (
    <>
      <a className="skip-link" href="#main">Skip to main content</a>
      <Header />
      <Outlet />
      <footer className="site-footer">
        <div className="container">
          <p>FixIt Campus, Assignment 3 (Idea #13: Campus Management Request Tracker). Built by Farhan Sajid, CMS ID 504286, NUST SEECS.</p>
          <p>React client · Express REST API · MongoDB</p>
        </div>
      </footer>
    </>
  );
}

function PublicOnly({ children }) {
  const { checking } = useAuth();
  if (checking) return <div className="container page-pad"><LoadingState label="Checking your session…" /></div>;
  return children;
}

function NotFound() {
  return (
    <main id="main" className="container page-pad">
      <h1>Page not found</h1>
      <p><Link to="/">Go to the dashboard</Link></p>
    </main>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<PublicOnly><LoginPage /></PublicOnly>} />
      <Route path="/register" element={<PublicOnly><RegisterPage /></PublicOnly>} />
      <Route element={<ProtectedLayout />}>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/requests/:id" element={<RequestDetailPage />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
