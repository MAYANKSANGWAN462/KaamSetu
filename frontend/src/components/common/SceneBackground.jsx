// Purpose: The photo behind the home banner, the sign-in panel and the dashboard banners.
// Workers at sunset in the light theme, the city at night in the dark theme.
//
// Put it first inside a box that is `relative overflow-hidden`, and give the content after
// it `relative`. Where each photo sits, its plain colour and the shade behind the text are
// in styles/index.css under SCENE. The photos are made by scripts/make-scene.mjs.
import { useEffect, useState } from 'react'
import { useTheme } from '../../context/ThemeContext'
import day640a from '../../assets/scene/day-640.avif'
import day640w from '../../assets/scene/day-640.webp'
import day1280a from '../../assets/scene/day-1280.avif'
import day1280w from '../../assets/scene/day-1280.webp'
import day1920a from '../../assets/scene/day-1920.avif'
import day1920w from '../../assets/scene/day-1920.webp'
import night640a from '../../assets/scene/night-640.avif'
import night640w from '../../assets/scene/night-640.webp'
import night1280a from '../../assets/scene/night-1280.avif'
import night1280w from '../../assets/scene/night-1280.webp'
import night1920a from '../../assets/scene/night-1920.avif'
import night1920w from '../../assets/scene/night-1920.webp'

const PHOTOS = {
  light: {
    phone: { avif: day640a, webp: day640w },
    wide: { avif: `${day1280a} 1280w, ${day1920a} 1920w`, webp: `${day1280w} 1280w, ${day1920w} 1920w` },
    fallback: day1280w,
  },
  dark: {
    phone: { avif: night640a, webp: night640w },
    wide: { avif: `${night1280a} 1280w, ${night1920a} 1920w`, webp: `${night1280w} 1280w, ${night1920w} 1920w` },
    fallback: night1280w,
  },
}

// Written out in full. Tailwind removes styles whose class name it cannot find in the code.
const PLACE = { hero: 'scene-hero', panel: 'scene-panel', banner: 'scene-banner' }
const POSITION = { light: 'scene-photo-light', dark: 'scene-photo-dark' }

// Same width as the md: step in Tailwind. Below it a phone gets its own small photo.
const PHONE = '(max-width: 767px)'

// The panel beside sign-in is only on computers. Same width as the lg: step in Tailwind.
const PANEL = '(min-width: 1024px)'

const usePanelShown = () => {
  const [shown, setShown] = useState(() => window.matchMedia(PANEL).matches)
  useEffect(() => {
    const query = window.matchMedia(PANEL)
    const update = () => setShown(query.matches)
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])
  return shown
}

const Photo = ({ theme, shown, sizes }) => {
  const [loaded, setLoaded] = useState(false)
  const { phone, wide, fallback } = PHOTOS[theme]
  return (
    <picture>
      <source media={PHONE} type="image/avif" srcSet={phone.avif} />
      <source media={PHONE} type="image/webp" srcSet={phone.webp} />
      <source type="image/avif" srcSet={wide.avif} sizes={sizes} />
      <source type="image/webp" srcSet={wide.webp} sizes={sizes} />
      {/* A photo that never arrives stays invisible, and the plain colour remains */}
      <img
        alt=""
        src={fallback}
        decoding="async"
        onLoad={() => setLoaded(true)}
        className={`scene-photo ${POSITION[theme]}`}
        style={{ opacity: shown && loaded ? 1 : 0 }}
      />
    </picture>
  )
}

/** place: "hero" (home), "panel" (beside sign-in) or "banner" (dashboards) */
const SceneBackground = ({ place = 'hero' }) => {
  const { theme } = useTheme()
  const panelShown = usePanelShown()
  // Only the photo of the current theme is asked for. Once seen, it stays, so going back
  // to it is instant.
  const [seen, setSeen] = useState([theme])
  useEffect(() => {
    setSeen((list) => (list.includes(theme) ? list : [...list, theme]))
  }, [theme])

  return (
    <div className={`scene ${PLACE[place]}`} aria-hidden="true">
      {(place !== 'panel' || panelShown) && seen.map((name) => (
        <Photo
          key={name}
          theme={name}
          shown={name === theme}
          sizes={place === 'hero' ? '100vw' : '60vw'}
        />
      ))}
    </div>
  )
}

export default SceneBackground
