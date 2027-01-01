// frontend/src/components/common/ThemeToggle.jsx
import React from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useTheme } from '../../context/ThemeContext'
import { DayIcon, NightIcon } from './icons'

const ThemeToggle = () => {
  const { toggleTheme, isDark } = useTheme()

  return (
    <motion.button
      onClick={toggleTheme}
      whileTap={{ scale: 0.90 }}
      aria-label="Toggle theme"
      title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      className="relative w-9 h-9 rounded-xl flex items-center justify-center
        bg-gray-100 dark:bg-white/8
        border border-gray-200 dark:border-white/10
        hover:border-amber-300 dark:hover:border-amber-500/40
        hover:bg-amber-50 dark:hover:bg-amber-500/10
        transition-all duration-200 group overflow-hidden"
    >
      <AnimatePresence mode="wait" initial={false}>
        {isDark ? (
          /* Sun — shown when dark mode is active */
          <motion.span
            key="sun"
            initial={{ opacity: 0, rotate: -90, scale: 0.5 }}
            animate={{ opacity: 1, rotate: 0, scale: 1 }}
            exit={{ opacity: 0, rotate: 90, scale: 0.5 }}
            transition={{ duration: 0.25, ease: 'easeOut' }}
            className="flex text-amber-400"
          >
            <DayIcon className="w-[18px] h-[18px]" />
          </motion.span>
        ) : (
          /* Moon — shown when light mode is active */
          <motion.span
            key="moon"
            initial={{ opacity: 0, rotate: 90, scale: 0.5 }}
            animate={{ opacity: 1, rotate: 0, scale: 1 }}
            exit={{ opacity: 0, rotate: -90, scale: 0.5 }}
            transition={{ duration: 0.25, ease: 'easeOut' }}
            className="flex text-gray-600 group-hover:text-amber-600 transition-colors duration-200"
          >
            <NightIcon className="w-[17px] h-[17px]" />
          </motion.span>
        )}
      </AnimatePresence>
    </motion.button>
  )
}

export default ThemeToggle