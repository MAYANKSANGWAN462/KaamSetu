// Purpose: Text input with city suggestions, so people pick a place instead of typing it fully.
// The box holds the words as the person reads them. cityValue() turns them into what is saved.
// Free text is always allowed; suggestions are a convenience, not a constraint.
import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import useSpellings from '../../hooks/useSpellings'
import { cityLabel, findCities } from '../../utils/cities'
import { LocationIcon } from './icons'

const LocationAutocomplete = ({
  id,
  value = '',
  onChange,
  placeholder,
  className = '',
  maxSuggestions = 6,
  icon = true,
}) => {
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const wrapRef = useRef(null)

  const spellings = useSpellings(open)
  const suggestions = open
    ? findCities(value, spellings, maxSuggestions + 1)
        .map(cityLabel)
        .filter((city) => city !== value.trim())
        .slice(0, maxSuggestions)
    : []

  // Close the dropdown when clicking outside.
  useEffect(() => {
    const onDocClick = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false)
    }
    document.addEventListener('mousedown', onDocClick)
    return () => document.removeEventListener('mousedown', onDocClick)
  }, [])

  const pick = (city) => {
    onChange(city)
    setOpen(false)
    setActive(-1)
  }

  const handleKeyDown = (e) => {
    if (!open || suggestions.length === 0) return
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActive((i) => (i + 1) % suggestions.length)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((i) => (i - 1 + suggestions.length) % suggestions.length)
    } else if (e.key === 'Enter' && active >= 0) {
      e.preventDefault()
      pick(suggestions[active])
    } else if (e.key === 'Escape') {
      setOpen(false)
    }
  }

  return (
    <div ref={wrapRef} className={`relative ${className}`}>
      {icon && (
        <span className="absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none text-[#c8933a]">
          <LocationIcon className="w-4 h-4" />
        </span>
      )}
      <input
        id={id}
        type="text"
        value={value}
        onChange={(e) => { onChange(e.target.value); setOpen(true); setActive(-1) }}
        onFocus={() => setOpen(true)}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        autoComplete="off"
        role="combobox"
        aria-expanded={open && suggestions.length > 0}
        aria-autocomplete="list"
        className={`field ${icon ? 'pl-11' : ''}`}
      />

      <AnimatePresence>
        {open && suggestions.length > 0 && (
          <motion.ul
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.15 }}
            className="absolute z-30 left-0 right-0 mt-2 py-1.5 rounded-2xl bg-white dark:bg-[#141824] border border-[#e6e8ec] dark:border-white/10 shadow-xl shadow-black/5 overflow-hidden max-h-64 overflow-y-auto"
          >
            {suggestions.map((city, i) => (
              <li key={city}>
                <button
                  type="button"
                  onMouseDown={(e) => { e.preventDefault(); pick(city) }}
                  onMouseEnter={() => setActive(i)}
                  className={`w-full flex items-center gap-3 min-h-12 px-4 py-2 text-left text-base font-medium transition-colors duration-150 ${
                    i === active
                      ? 'bg-[#a8601f]/10 text-brand'
                      : 'text-gray-800 dark:text-gray-200 hover:bg-[#f6f7f9] dark:hover:bg-white/[0.04]'
                  }`}
                >
                  <LocationIcon className="w-3.5 h-3.5 flex-shrink-0 text-[#c8933a]" />
                  {city}
                </button>
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  )
}

export default LocationAutocomplete
