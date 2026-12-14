import { afterEach, describe, expect, it, vi } from 'vitest'

const call = vi.hoisted(() => vi.fn(() => Promise.resolve({ stored: true })))
vi.mock('frappe-ui', () => ({ call }))

import { isPhotoUpload, tagPhotoLocations } from '@/utils/photoLocation'

const photo = { name: 'F1', file_name: 'site.JPG', file_url: '/files/site.JPG' }
const pdf = { name: 'F2', file_name: 'quote.pdf', file_url: '/files/quote.pdf' }

function withPosition(succeed = true) {
  const getCurrentPosition = vi.fn((ok, fail) =>
    succeed
      ? ok({ coords: { latitude: 21.2, longitude: 81.6, accuracy: 12 } })
      : fail(new Error('denied')),
  )
  vi.stubGlobal('navigator', { geolocation: { getCurrentPosition } })
  return getCurrentPosition
}

describe('photo location on lead / deal uploads', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    call.mockClear()
  })

  it('knows a photo by its extension', () => {
    expect(isPhotoUpload(photo)).toBe(true)
    expect(isPhotoUpload(pdf)).toBe(false)
  })

  it('sends one position for the photos of a lead, not other files', async () => {
    const getCurrentPosition = withPosition()
    expect(await tagPhotoLocations('CRM Lead', [photo, pdf])).toBe(true)
    expect(getCurrentPosition).toHaveBeenCalledTimes(1)
    expect(call).toHaveBeenCalledTimes(1)
    expect(call).toHaveBeenCalledWith('crm.athen.geo.set_file_location', {
      file: 'F1',
      latitude: 21.2,
      longitude: 81.6,
      accuracy: 12,
    })
  })

  it('asks nothing for another doctype, no photo or a refused position', async () => {
    const getCurrentPosition = withPosition(false)
    expect(await tagPhotoLocations('Contact', [photo])).toBe(false)
    expect(await tagPhotoLocations('CRM Deal', [pdf])).toBe(false)
    expect(getCurrentPosition).not.toHaveBeenCalled()
    expect(await tagPhotoLocations('CRM Deal', [photo])).toBe(false)
    expect(call).not.toHaveBeenCalled()
  })
})
