// frontend/src/components/reviews/RatingStars.jsx
import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { StarIcon } from '../common/icons'

const LABELS = ['', 'Poor', 'Fair', 'Good', 'Great', 'Excellent']

const RatingStars = ({ rating = 0, interactive = false, onChange, size = 'md' }) => {
  const [hovered, setHovered] = useState(null)
  const stars = [1, 2, 3, 4, 5]

  const active = hovered ?? rating

  const sizeClass = {
    sm: 'w-5 h-5',
    md: 'w-7 h-7',
    lg: 'w-9 h-9',
  }[size] || 'w-7 h-7'

  const handleClick = (value) => {
    if (interactive && onChange) onChange(value)
  }

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center gap-1">
        {stars.map((star) => {
          const filled = star <= active
          const justHovered = star === hovered

          return (
            <motion.button
              key={star}
              type="button"
              disabled={!interactive}
              onClick={() => handleClick(star)}
              onMouseEnter={() => interactive && setHovered(star)}
              onMouseLeave={() => interactive && setHovered(null)}
              whileTap={interactive ? { scale: 0.8 } : {}}
              animate={{
                scale: justHovered ? 1.25 : filled ? 1.05 : 1,
                rotate: justHovered ? [-8, 8, 0] : 0,
              }}
              transition={{ duration: 0.18, ease: 'easeOut' }}
              className={`${sizeClass} flex items-center justify-center focus:outline-none ${
                interactive ? 'cursor-pointer' : 'cursor-default'
              }`}
              aria-label={`${star} star`}
            >
              <StarIcon
                className={`w-full h-full ${
                  filled ? 'text-[#c8933a]' : 'text-[#d5d9e0] dark:text-white/20'
                }`}
              />
            </motion.button>
          )
        })}

        {/* Numeric */}
        {rating > 0 && (
          <span className="ml-1.5 text-sm font-bold text-orange-500 dark:text-orange-400">
            {rating}.0
          </span>
        )}
      </div>

      {/* Label for interactive mode */}
      <AnimatePresence mode="wait">
        {interactive && active > 0 && (
          <motion.span
            key={active}
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 4 }}
            transition={{ duration: 0.15 }}
            className="text-xs font-semibold text-orange-500 dark:text-orange-400"
          >
            {LABELS[active]}
          </motion.span>
        )}
      </AnimatePresence>
    </div>
  )
}

export default RatingStars