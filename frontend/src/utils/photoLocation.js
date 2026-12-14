// Athen: where was a photo on a lead or deal taken? The server reads the photo's EXIF GPS
// (crm/athen/geo.py); when the camera wrote none (WhatsApp forwards, screenshots) the browser
// position at upload time is stored instead. Coordinates from the photo itself always win.
import { call } from 'frappe-ui'

export const PHOTO_DOCTYPES = ['CRM Lead', 'CRM Deal']
const IMAGE_EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp', 'heic', 'heif', 'tiff', 'tif']

export function isPhotoUpload(result) {
  const extension = (result?.file_name || result?.file_url || '')
    .split('?')[0]
    .split('.')
    .pop()
    .toLowerCase()
  return Boolean(result?.name) && IMAGE_EXTENSIONS.includes(extension)
}

/**
 * Send the browser position for the photos among `results` (upload results:
 * `{ name, file_name, file_url }`) attached to `doctype`. Asks for the
 * position once per batch; resolves once the server has them (true when any
 * was sent), or false with no photo, no position or position refused.
 */
export function tagPhotoLocations(doctype, results) {
  const photos = PHOTO_DOCTYPES.includes(doctype)
    ? (results || []).filter(isPhotoUpload)
    : []
  if (!photos.length || !navigator.geolocation) return Promise.resolve(false)
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (pos) =>
        Promise.all(
          photos.map((photo) =>
            call('crm.athen.geo.set_file_location', {
              file: photo.name,
              latitude: pos.coords.latitude,
              longitude: pos.coords.longitude,
              accuracy: pos.coords.accuracy,
            }).catch(() => null),
          ),
        ).then(() => resolve(true)),
      () => resolve(false),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    )
  })
}
