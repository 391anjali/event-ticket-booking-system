/** Sticky top navigation with brand, links and auth-aware actions. */
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

function TicketLogo() {
  return (
    <svg className="h-6 w-6 text-indigo-600" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M3 6a3 3 0 013-3h12a3 3 0 013 3v1.5a1.5 1.5 0 000 3V12a1.5 1.5 0 000 3v1.5a1.5 1.5 0 000 3V18a3 3 0 01-3 3H6a3 3 0 01-3-3V6zm8.5 1.75a.75.75 0 00-1.5 0v1.5a.75.75 0 001.5 0v-1.5zm0 4a.75.75 0 00-1.5 0v1.5a.75.75 0 001.5 0v-1.5zm0 4a.75.75 0 00-1.5 0v1.5a.75.75 0 001.5 0v-1.5z"
      />
    </svg>
  );
}

export default function Navbar() {
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    toast.push('info', 'You have been signed out.');
    navigate('/');
  };

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `rounded-lg px-3 py-2 text-sm font-medium transition ${
      isActive ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
    }`;

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/80 backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3 sm:px-6">
        <Link to="/" className="flex items-center gap-2">
          <TicketLogo />
          <span className="bg-gradient-to-r from-indigo-600 to-violet-600 bg-clip-text text-lg font-bold tracking-tight text-transparent">
            TicketFlow
          </span>
        </Link>

        <nav className="order-3 flex w-full items-center gap-1 sm:order-none sm:w-auto">
          <NavLink to="/" end className={linkClass}>
            Events
          </NavLink>
          {isAuthenticated && (
            <NavLink to="/bookings" className={linkClass}>
              My Bookings
            </NavLink>
          )}
          {isAdmin && (
            <NavLink to="/admin" className={linkClass}>
              Manage Events
            </NavLink>
          )}
        </nav>

        <div className="ml-auto flex items-center gap-3">
          {isAuthenticated && user ? (
            <>
              <div className="hidden text-right sm:block">
                <p className="text-sm font-semibold leading-tight text-slate-800">{user.name}</p>
                <p className="text-xs leading-tight text-slate-500">
                  {user.role === 'admin' ? 'Administrator' : user.email}
                </p>
              </div>
              <span
                className={`rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${
                  user.role === 'admin'
                    ? 'bg-violet-50 text-violet-700 ring-violet-200'
                    : 'bg-slate-50 text-slate-600 ring-slate-200'
                }`}
              >
                {user.role === 'admin' ? 'Admin' : 'User'}
              </span>
              <button
                type="button"
                onClick={handleLogout}
                className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
              >
                Sign out
              </button>
            </>
          ) : (
            <>
              <Link
                to="/login"
                className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
              >
                Sign in
              </Link>
              <Link
                to="/register"
                className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-500"
              >
                Create account
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
