// Purpose: Makes a photo from a phone small enough to send. Phones take pictures of several
// megabytes, and the server refuses those.
const SIDE = 400

export const smallPhoto = async (file) => {
  const picture = await createImageBitmap(file)
  const side = Math.min(picture.width, picture.height) // a square from the middle
  const canvas = document.createElement('canvas')
  canvas.width = SIDE
  canvas.height = SIDE
  canvas.getContext('2d').drawImage(
    picture, (picture.width - side) / 2, (picture.height - side) / 2, side, side, 0, 0, SIDE, SIDE
  )
  picture.close()
  return canvas.toDataURL('image/jpeg', 0.8)
}
