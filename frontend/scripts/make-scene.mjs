// Purpose: Makes the small background photos in src/assets/scene from the two large originals.
//
// Run it only when a photo changes:
//   cd frontend
//   npm install --no-save sharp
//   node scripts/make-scene.mjs
//
// sharp is not in package.json on purpose. The finished photos are in git, so neither the
// website nor Vercel needs it. The originals stay on the owner's Mac (git-ignored).

import { mkdir, stat } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const here = path.dirname(fileURLToPath(import.meta.url))
const ORIGINALS = path.resolve(here, '../../documentation/v2/scene-originals')
const OUT = path.resolve(here, '../src/assets/scene')

const { default: sharp } = await import('sharp').catch(() => {
  console.error('sharp is missing. Run: npm install --no-save sharp')
  process.exit(1)
})

// phone: the part of the photo a phone gets, as shares of its width and height.
const PHOTOS = [
  {
    name: 'day',
    file: 'day02.jpg',
    phone: { left: 0.52, top: 0.06, width: 0.48, height: 0.76 },
  },
  {
    name: 'night',
    file: 'night01.jpg',
    phone: { left: 0.42, top: 0.08, width: 0.45, height: 0.66 },
    // The original is black and white. These steps, from dark to bright, turn its sky into
    // the navy of the dark theme and its lights into the brand's amber.
    tint: [
      [0, [6, 9, 16]],
      [70, [11, 17, 30]],
      [140, [22, 33, 56]],
      [188, [40, 54, 84]],
      [222, [226, 160, 82]],
      [255, [255, 228, 178]],
    ],
  },
]

const tintTable = (steps) =>
  Array.from({ length: 256 }, (_, v) => {
    const next = Math.max(1, steps.findIndex(([at]) => at >= v))
    const [a, from] = steps[next - 1]
    const [b, to] = steps[next]
    return from.map((c, i) => Math.round(c + ((to[i] - c) * (v - a)) / (b - a)))
  })

async function tinted(image, steps) {
  const { data, info } = await image.greyscale().blur(0.6).raw().toBuffer({ resolveWithObject: true })
  const table = tintTable(steps)
  const out = Buffer.alloc(info.width * info.height * 3)
  for (let p = 0; p < info.width * info.height; p++) {
    const [r, g, b] = table[data[p * info.channels]]
    out[p * 3] = r
    out[p * 3 + 1] = g
    out[p * 3 + 2] = b
  }
  return sharp(out, { raw: { width: info.width, height: info.height, channels: 3 } })
}

await mkdir(OUT, { recursive: true })

for (const photo of PHOTOS) {
  const source = path.join(ORIGINALS, photo.file)
  const { width: W, height: H } = await sharp(source).metadata()

  for (const width of [640, 1280, 1920]) {
    let image = sharp(source)
    if (width === 640) {
      const { left, top, width: w, height: h } = photo.phone
      image = image.extract({
        left: Math.round(left * W),
        top: Math.round(top * H),
        width: Math.round(w * W),
        height: Math.round(h * H),
      })
    }
    image = image.resize({ width })
    if (photo.tint) image = await tinted(image, photo.tint)

    for (const [type, options] of [
      ['avif', { quality: 50, effort: 6 }],
      ['webp', { quality: 70, effort: 6 }],
    ]) {
      const file = path.join(OUT, `${photo.name}-${width}.${type}`)
      const { width: fw, height: fh } = await image.clone().toFormat(type, options).toFile(file)
      console.log(path.basename(file), `${fw}x${fh}`, `${Math.round((await stat(file)).size / 1024)} KB`)
    }
  }
}
