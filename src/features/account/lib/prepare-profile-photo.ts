const PHOTO_SIZE_PX = 512

/**
 * Crops a picked picture to a centred square of at most 512px and re-encodes it as JPEG. The
 * avatar never shows more than that, so a phone camera's original would only cost upload time
 * and storage — and re-encoding drops the file's metadata, the GPS position included.
 */
export async function prepareProfilePhoto(file: File): Promise<File> {
  let bitmap: ImageBitmap
  try {
    // Applies the EXIF orientation, so a portrait taken on a phone stays upright.
    bitmap = await createImageBitmap(file)
  } catch {
    throw new Error('That picture could not be read. Try a JPEG or PNG image.')
  }

  try {
    const side = Math.min(bitmap.width, bitmap.height)
    const size = Math.min(side, PHOTO_SIZE_PX)
    const canvas = document.createElement('canvas')
    canvas.width = size
    canvas.height = size
    const context = canvas.getContext('2d')
    if (!context) throw new Error('This browser cannot prepare the photo.')
    context.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, size, size)

    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.9))
    if (!blob) throw new Error('This browser cannot prepare the photo.')
    return new File([blob], 'profile-photo.jpg', { type: 'image/jpeg' })
  } finally {
    bitmap.close()
  }
}
