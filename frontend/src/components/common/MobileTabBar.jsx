// Purpose: Native-app-style bottom tab bar for mobile. Auth-aware, animated
// active indicator, safe-area aware. Hidden on md+ (desktop uses the Header).
import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useAuth } from '../../context/AuthContext';
import { AddIcon, HomeIcon, MessageIcon, ProfileIcon, SearchIcon, SignInIcon } from './icons';

const MobileTabBar = () => {
  const { isAuthenticated } = useAuth();
  const location = useLocation();
  const path = location.pathname;

  const isActive = (matchers) =>
    matchers.some((m) => (m === '/' ? path === '/' : path.startsWith(m)));

  // /post-job is the valid, routed posting page (mirrors the header action).
  const postTo = '/post-job';

  // Left / right groups flank the raised center action.
  const authTabs = {
    left: [
      { to: '/', label: 'Home', Icon: HomeIcon, active: isActive(['/']) },
      { to: '/search', label: 'Search', Icon: SearchIcon, active: isActive(['/search', '/jobs']) },
    ],
    right: [
      { to: '/messages', label: 'Messages', Icon: MessageIcon, active: isActive(['/messages']) },
      { to: '/profile', label: 'Profile', Icon: ProfileIcon, active: isActive(['/profile', '/dashboard']) },
    ],
  };

  const guestTabs = [
    { to: '/', label: 'Home', Icon: HomeIcon, active: isActive(['/']) },
    { to: '/search', label: 'Search', Icon: SearchIcon, active: isActive(['/search', '/jobs']) },
    { to: '/login', label: 'Sign In', Icon: SignInIcon, active: isActive(['/login', '/register']) },
  ];

  const Tab = ({ to, label, Icon, active }) => (
    <Link
      to={to}
      className="relative flex flex-1 flex-col items-center justify-center gap-0.5 py-1.5 no-select"
    >
      {active && (
        <motion.span
          layoutId="tab-indicator"
          transition={{ type: 'spring', stiffness: 500, damping: 34 }}
          className="absolute -top-px h-0.5 w-8 rounded-full bg-amber-500"
        />
      )}
      <motion.span whileTap={{ scale: 0.82 }} className="flex">
        <Icon
          className={`w-6 h-6 transition-colors duration-200 ${
            active ? 'text-amber-500' : 'text-gray-500 dark:text-gray-400'
          }`}
        />
      </motion.span>
      <span
        className={`text-[10px] font-semibold leading-none transition-colors duration-200 ${
          active ? 'text-amber-600 dark:text-amber-400' : 'text-gray-400 dark:text-gray-500'
        }`}
      >
        {label}
      </span>
    </Link>
  );

  return (
    <div className="tab-bar md:hidden fixed bottom-0 left-0 right-0 z-50">
      <nav
        className="flex items-stretch h-[var(--tabbar-space)] pb-safe
          border-t border-gray-200/80 dark:border-white/10
          bg-white/85 dark:bg-[#0b0e14]/90 backdrop-blur-2xl
          shadow-[0_-4px_24px_rgba(15,23,42,0.06)] dark:shadow-[0_-4px_24px_rgba(0,0,0,0.4)]"
      >
        {isAuthenticated ? (
          <>
            {authTabs.left.map((t) => <Tab key={t.to} {...t} />)}

            {/* Raised center action — mode-aware post button */}
            <div className="relative flex flex-1 items-center justify-center no-select">
              <motion.div whileTap={{ scale: 0.9 }} className="-mt-6">
                <Link
                  to={postTo}
                  aria-label="Post"
                  className="flex h-14 w-14 items-center justify-center rounded-2xl
                    bg-gradient-to-br from-[#d4963e] to-[#b86e2a]
                    text-white shadow-lg shadow-amber-500/30
                    ring-4 ring-white dark:ring-[#0b0e14]"
                >
                  <AddIcon className="w-7 h-7" />
                </Link>
              </motion.div>
            </div>

            {authTabs.right.map((t) => <Tab key={t.to} {...t} />)}
          </>
        ) : (
          guestTabs.map((t) => <Tab key={t.to} {...t} />)
        )}
      </nav>
    </div>
  );
};

export default MobileTabBar;
