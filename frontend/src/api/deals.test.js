import { afterEach, describe, expect, it, vi } from 'vitest'
import { getDeal } from './deals.js'

// Replace the browser's fetch with a fake that answers with the given status and body.
function mockFetch(status, body) {
  const fetchMock = vi.fn().mockResolvedValue({
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('getDeal', () => {
  it('requests the deal by id and converts endsAt to milliseconds', async () => {
    const fetchMock = mockFetch(200, { id: 2, name: 'Headphones', endsAt: '2026-12-21T10:00:00Z' })

    const deal = await getDeal('2')

    expect(fetchMock).toHaveBeenCalledWith('/api/deals/2')
    expect(deal).toEqual({ id: 2, name: 'Headphones', endsAt: Date.UTC(2026, 11, 21, 10) })
  })

  it('returns null when the deal does not exist (404)', async () => {
    mockFetch(404, { detail: 'Deal not found' })

    expect(await getDeal('999')).toBeNull()
  })

  it('throws for any other failed request', async () => {
    mockFetch(500, {})

    await expect(getDeal('2')).rejects.toThrow('Could not load deal (status 500)')
  })
})
