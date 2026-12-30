import { afterEach, describe, expect, it, vi } from 'vitest'
import { getMyOrders, placeOrder } from './orders.js'

const delivery = {
  name: 'Asha',
  phone: '9876543210',
  address: '12 MG Road, Bengaluru',
  pincode: '560038',
}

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

describe('placeOrder', () => {
  it('sends the deal and delivery details, and never a price', async () => {
    const fetchMock = mockFetch(201, { id: 1 })

    expect(await placeOrder(3, { ...delivery, totalPrice: 1 })).toEqual({ id: 1 })
    const [url, options] = fetchMock.mock.calls[0]
    expect(url).toBe('/api/orders')
    expect(JSON.parse(options.body)).toEqual({ dealId: 3, ...delivery })
  })

  it("shows the backend's reason when the order is refused", async () => {
    mockFetch(409, { detail: 'This deal is sold out' })

    await expect(placeOrder(3, delivery)).rejects.toThrow('This deal is sold out')
  })
})

describe('getMyOrders', () => {
  it('returns the orders', async () => {
    mockFetch(200, [{ id: 1 }])
    expect(await getMyOrders()).toEqual([{ id: 1 }])
  })

  it('throws if it fails', async () => {
    mockFetch(500, {})
    await expect(getMyOrders()).rejects.toThrow('Could not load your orders (status 500)')
  })
})
