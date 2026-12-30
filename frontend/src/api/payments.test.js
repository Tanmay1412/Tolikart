import { afterEach, describe, expect, it, vi } from 'vitest'
import { paySimulated, startPayment } from './payments.js'

function answer(status, body) {
  return { ok: status >= 200 && status < 300, status, json: () => Promise.resolve(body) }
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('startPayment', () => {
  it('asks the backend to start the payment', async () => {
    const started = { provider: 'simulated', reference: 'sim_1', order: { id: 5 } }
    const fetchMock = vi.fn().mockResolvedValue(answer(200, started))
    vi.stubGlobal('fetch', fetchMock)

    expect(await startPayment('5')).toEqual(started)
    expect(fetchMock.mock.calls[0][0]).toBe('/api/orders/5/payment')
  })
})

describe('paySimulated', () => {
  it("passes the provider's signed result on unchanged", async () => {
    const signed = { reference: 'sim_1', amount: 84900, status: 'succeeded', signature: 'abc' }
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(answer(200, signed))
      .mockResolvedValueOnce(answer(200, { id: 5, status: 'paid' }))
    vi.stubGlobal('fetch', fetchMock)

    expect(await paySimulated('sim_1', true)).toEqual({ id: 5, status: 'paid' })
    const [[payUrl, payOptions], [confirmUrl, confirmOptions]] = fetchMock.mock.calls
    expect(payUrl).toBe('/api/simulated-provider/pay')
    expect(JSON.parse(payOptions.body)).toEqual({ reference: 'sim_1', succeed: true })
    expect(confirmUrl).toBe('/api/payments/confirm')
    expect(JSON.parse(confirmOptions.body)).toEqual(signed)
  })

  it('throws when the backend rejects the result', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(answer(200, {}))
      .mockResolvedValueOnce(answer(400, { detail: "This payment can't be verified" }))
    vi.stubGlobal('fetch', fetchMock)

    await expect(paySimulated('sim_1', true)).rejects.toThrow("This payment can't be verified")
  })
})
