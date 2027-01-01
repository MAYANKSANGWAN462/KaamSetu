import React from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAdminAuth } from '../../context/AdminAuthContext';
import ThemeToggle from '../common/ThemeToggle';
import KaamSetuWordmark from '../common/KaamSetuWordmark';
import { DashboardIcon, JobIcon, PeopleIcon, SignOutIcon } from '../common/icons';

const NAV = [
  {
    path: '/admin',
    exact: true,
    label: 'Dashboard',
    icon: (
      <DashboardIcon className="w-3.5 h-3.5" />
    ),
  },
  {
    path: '/admin/users',
    exact: false,
    label: 'Users',
    icon: (
      <PeopleIcon className="w-3.5 h-3.5" />
    ),
  },
  {
    path: '/admin/jobs',
    exact: false,
    label: 'Jobs',
    icon: (
      <JobIcon className="w-3.5 h-3.5" />
    ),
  },
];

const AdminHeader = () => {
  const { admin, logout } = useAdminAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = () => {
    logout();
    navigate('/admin/login', { replace: true });
  };

  const isActive = (link) =>
    link.exact
      ? location.pathname === link.path
      : location.pathname.startsWith(link.path);

  const initial = (admin?.name || admin?.email || 'A').charAt(0).toUpperCase();

  return (
    <header className="sticky top-0 z-50 shrink-0 h-[var(--header-h)] pt-safe bg-white/95 dark:bg-[#0b0e14]/98 backdrop-blur-xl border-b border-gray-200 dark:border-white/[0.07] shadow-sm shadow-gray-100 dark:shadow-black/20 transition-colors duration-300">
      <div className="max-w-screen-xl mx-auto px-4">
        <div className="flex items-center h-14 gap-3">

          {/* Logo (5a + 5b) */}
          <Link to="/admin" className="flex items-center gap-2 shrink-0">
            <KaamSetuWordmark size="xs" />
            <span className="text-xs font-bold text-[#c8933a] bg-[#c8933a]/15 border border-[#c8933a]/25 px-1.5 py-0.5 rounded-full">
              Admin
            </span>
          </Link>

          {/* Desktop nav */}
          <nav className="hidden md:flex items-center gap-0.5 ml-2">
            {NAV.map((link) => (
              <Link
                key={link.path}
                to={link.path}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all duration-200 ${
                  isActive(link)
                    ? 'bg-[#c8933a]/15 text-[#c8933a] border border-[#c8933a]/20'
                    : 'text-gray-500 dark:text-gray-500 hover:text-gray-800 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-white/5'
                }`}
              >
                {link.icon}
                {link.label}
              </Link>
            ))}
          </nav>

          {/* Right side */}
          <div className="flex items-center gap-2 ml-auto">
            <ThemeToggle />

            {/* Admin info chip — desktop */}
            {admin && (
              <div className="hidden sm:flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-gray-100 dark:bg-white/[0.05] border border-gray-200 dark:border-white/[0.08]">
                <div className="w-6 h-6 rounded-full bg-gradient-to-br from-[#d4963e] to-[#b86e2a] flex items-center justify-center text-white text-[10px] font-black shrink-0">
                  {initial}
                </div>
                <div className="hidden md:block">
                  <p className="text-[11px] font-bold text-gray-900 dark:text-white leading-tight max-w-[110px] truncate">
                    {admin.name || 'Admin'}
                  </p>
                  <p className="text-[10px] text-gray-500 leading-tight max-w-[110px] truncate">
                    {admin.email}
                  </p>
                </div>
              </div>
            )}

            {/* Sign out */}
            <button
              onClick={handleLogout}
              title="Sign out"
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold text-gray-500 hover:text-red-500 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10 border border-gray-200 dark:border-white/[0.08] hover:border-red-300 dark:hover:border-red-500/20 transition-all duration-200"
            >
              <SignOutIcon className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">Sign out</span>
            </button>
          </div>
        </div>
      </div>

      {/* Mobile sub-nav */}
      <div className="md:hidden flex h-[3.25rem] border-t border-gray-200 dark:border-white/[0.06]">
        {NAV.map((link) => (
          <Link
            key={link.path}
            to={link.path}
            className={`flex-1 flex flex-col items-center justify-center gap-0.5 text-sm font-bold transition-colors duration-200 ${
              isActive(link)
                ? 'text-[#c8933a] border-t-2 border-[#c8933a] -mt-px'
                : 'text-gray-500 dark:text-gray-600 hover:text-gray-700 dark:hover:text-gray-300'
            }`}
          >
            {link.icon}
            {link.label}
          </Link>
        ))}
      </div>
    </header>
  );
};

export default AdminHeader;
