// Purpose: Global header — modern neutral surface, amber accent. Desktop shows
// full nav; mobile stays minimal (primary nav lives in the bottom tab bar).
import React, { useEffect, useState, useRef } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import ThemeToggle from './ThemeToggle';
import KaamSetuWordmark from './KaamSetuWordmark';
import HeaderModeToggle from './HeaderModeToggle';
import NotificationBell from './NotificationBell';
import { motion, AnimatePresence } from 'framer-motion';
import { AddIcon, DashboardIcon, ExpandIcon, MessageIcon, ProfileIcon, SignOutIcon } from './icons';

const Header = () => {
  const { user, logout, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);
  const menuRef = useRef(null);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 8);
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      setScrollProgress(docHeight > 0 ? (window.scrollY / docHeight) * 100 : 0);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    const handleClick = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setIsMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  useEffect(() => {
    setIsMenuOpen(false);
  }, [location.pathname]);

  const handleLogout = async () => {
    await logout();
    navigate('/');
    setIsMenuOpen(false);
  };

  const navLinks = [
    { path: '/', label: 'Home' },
    { path: '/search', label: 'Search' },
  ];

  const isActive = (path) => location.pathname === path;

  return (
    <header
      className={`site-header sticky top-0 z-40 shrink-0 h-[var(--header-h)] pt-safe transition-all duration-500 ${
        isScrolled
          ? 'bg-white/80 dark:bg-[#0b0e14]/85 backdrop-blur-2xl shadow-[0_4px_32px_rgba(15,23,42,0.06)] dark:shadow-[0_4px_32px_rgba(0,0,0,0.4)]'
          : 'bg-white/60 dark:bg-[#0b0e14]/60 backdrop-blur-xl'
      }`}
    >
      {/* Scroll progress bar */}
      <div
        className="absolute bottom-0 left-0 h-[2px] bg-gradient-to-r from-amber-400 via-orange-400 to-amber-500 transition-all duration-100 ease-out"
        style={{ width: `${scrollProgress}%` }}
      />

      <nav className="max-w-screen-xl mx-auto px-4 sm:px-6">
        <div className="relative flex items-center h-16 gap-2 sm:gap-4">

          {/* ── Logo (5a font + 5b bridge) ── */}
          <Link to="/" className="shrink-0 no-select">
            <KaamSetuWordmark size="sm" />
          </Link>

          {/* ── Desktop nav links (md+) ── */}
          <div className="hidden md:flex items-center gap-0.5 lg:gap-1 ml-4 lg:ml-6">
            {navLinks.map((link) => (
              <Link
                key={link.path}
                to={link.path}
                className={`relative px-2.5 lg:px-3.5 py-2 text-sm font-medium rounded-lg transition-all duration-200 whitespace-nowrap ${
                  isActive(link.path)
                    ? 'text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-500/10'
                    : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100/80 dark:hover:bg-white/5'
                }`}
              >
                {link.label}
                {isActive(link.path) && (
                  <motion.div
                    layoutId="nav-active"
                    className="absolute bottom-0.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-amber-500"
                  />
                )}
              </Link>
            ))}
          </div>

          {/* ── Center: mode toggle (logged in). Part of the row, so it can never
              cover the links. Short labels until there is room for long ones. ── */}
          {isAuthenticated && (
            <div className="hidden md:flex flex-1 justify-center">
              <div className="lg:hidden"><HeaderModeToggle compact /></div>
              <div className="hidden lg:block"><HeaderModeToggle /></div>
            </div>
          )}

          {/* ── Right side actions ── */}
          <div className="flex items-center gap-1.5 sm:gap-2 ml-auto">

            {/* Mobile compact mode toggle (auth only, below md) */}
            {isAuthenticated && (
              <div className="md:hidden">
                <HeaderModeToggle compact />
              </div>
            )}

            {/* Theme toggle — always */}
            <ThemeToggle />

            {/* Notification bell — authenticated only */}
            {isAuthenticated ? <NotificationBell /> : null}

            {/* Post action button — authenticated, desktop only (mobile uses tab bar) */}
            {isAuthenticated && user?.activeMode && (
              <motion.div whileTap={{ scale: 0.96 }} className="hidden md:block">
                <Link
                  to={user.activeMode === 'hirer' ? '/hirer/post-job' : '/post-job'}
                  className="flex items-center gap-1.5 px-3 lg:px-4 py-2 text-sm font-semibold text-white rounded-xl whitespace-nowrap bg-gradient-to-r from-[#d4963e] to-[#b86e2a] shadow-md shadow-amber-500/25 hover:shadow-amber-500/40 transition-all duration-200"
                >
                  <AddIcon className="w-3.5 h-3.5" />
                  {user.activeMode === 'hirer' ? 'Post a Job' : 'Post a Gig'}
                </Link>
              </motion.div>
            )}

            {/* ── Authenticated: profile dropdown (desktop md+) ── */}
            {isAuthenticated ? (
              <div className="relative hidden md:block" ref={menuRef}>
                <motion.button
                  whileTap={{ scale: 0.96 }}
                  onClick={() => setIsMenuOpen((prev) => !prev)}
                  className={`flex items-center gap-1.5 lg:gap-2 rounded-xl border px-2 lg:px-2.5 py-1.5 transition-all duration-200 ${
                    isMenuOpen
                      ? 'border-amber-300 dark:border-amber-500/50 bg-amber-50 dark:bg-amber-500/10'
                      : 'border-gray-200 dark:border-white/10 hover:border-gray-300 dark:hover:border-white/20 bg-white/50 dark:bg-white/5'
                  }`}
                >
                  <div className="relative w-7 h-7 rounded-full bg-gradient-to-br from-[#d4963e] to-[#b86e2a] flex items-center justify-center text-white text-sm font-bold shadow-sm shrink-0">
                    {user?.name?.charAt(0)?.toUpperCase() || 'U'}
                    <div className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-green-400 border-2 border-white dark:border-[#0b0e14]" />
                  </div>
                  <span className="hidden xl:inline text-sm text-gray-500 dark:text-gray-400">
                    Hi, {user?.name?.split(' ')[0] || 'User'}
                  </span>
                  <ExpandIcon className={`w-3.5 h-3.5 text-gray-400 transition-transform duration-200 shrink-0 ${isMenuOpen ? 'rotate-180' : ''}`} />
                </motion.button>

                <AnimatePresence>
                  {isMenuOpen && (
                    <motion.div
                      initial={{ opacity: 0, scale: 0.95, y: -8 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.95, y: -8 }}
                      transition={{ duration: 0.15, ease: 'easeOut' }}
                      className="absolute right-0 mt-2 w-52 rounded-2xl border border-gray-100 dark:border-white/10 bg-white dark:bg-[#141824] shadow-xl shadow-black/10 dark:shadow-black/40 py-2 overflow-hidden"
                    >
                      <div className="px-4 py-3 border-b border-gray-100 dark:border-white/10">
                        <p className="text-sm font-semibold text-gray-900 dark:text-white truncate">{user?.name || 'User'}</p>
                        <p className="text-xs text-gray-400 dark:text-gray-500 truncate">{user?.email || ''}</p>
                      </div>
                      <div className="py-1">
                        {[
                          { to: '/profile', label: 'My Profile', icon: (
                            <ProfileIcon className="w-4 h-4" />
                          )},
                          { to: '/dashboard', label: 'Dashboard', icon: (
                            <DashboardIcon className="w-4 h-4" />
                          )},
                          { to: '/messages', label: 'Messages', icon: (
                            <MessageIcon className="w-4 h-4" />
                          )},
                        ].map((item) => (
                          <Link
                            key={item.to}
                            to={item.to}
                            onClick={() => setIsMenuOpen(false)}
                            className="flex items-center gap-3 px-4 py-2.5 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-white/5 hover:text-amber-600 dark:hover:text-amber-400 transition-colors duration-150"
                          >
                            <span className="text-gray-400 dark:text-gray-500">{item.icon}</span>
                            {item.label}
                          </Link>
                        ))}
                      </div>
                      <div className="border-t border-gray-100 dark:border-white/10 py-1">
                        <button
                          onClick={handleLogout}
                          className="flex items-center gap-3 w-full px-4 py-2.5 text-sm text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10 transition-colors duration-150"
                        >
                          <SignOutIcon className="w-4 h-4" />
                          Sign Out
                        </button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ) : (
              /* ── Guest buttons ── */
              <>
                {/* Desktop */}
                <div className="hidden md:flex items-center gap-1.5">
                  <Link
                    to="/login"
                    className="px-3 lg:px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 hover:text-amber-600 dark:hover:text-amber-400 transition-colors duration-200 rounded-lg hover:bg-gray-100/80 dark:hover:bg-white/5 whitespace-nowrap"
                  >
                    Sign In
                  </Link>
                  <motion.div whileTap={{ scale: 0.97 }}>
                    <Link
                      to="/register"
                      className="px-3 lg:px-4 py-2 text-sm font-semibold text-white rounded-xl whitespace-nowrap bg-gradient-to-r from-[#d4963e] to-[#b86e2a] shadow-md shadow-amber-500/25 hover:shadow-amber-500/40 transition-all duration-200"
                    >
                      Get Started
                    </Link>
                  </motion.div>
                </div>
                {/* Mobile — compact Sign In (tab bar also links here) */}
                <motion.div whileTap={{ scale: 0.96 }} className="md:hidden">
                  <Link
                    to="/login"
                    className="px-3.5 py-1.5 text-sm font-semibold text-white rounded-xl bg-gradient-to-r from-[#d4963e] to-[#b86e2a] shadow-md shadow-amber-500/25 transition-all duration-200"
                  >
                    Sign In
                  </Link>
                </motion.div>
              </>
            )}
          </div>
        </div>
      </nav>
    </header>
  );
};

export default Header;
