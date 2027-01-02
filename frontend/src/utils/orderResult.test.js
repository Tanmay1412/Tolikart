import { describe, expect, it } from 'vitest'
import { getOrderResult } from './orderResult.js'

const paid = { status: 'paid', dealResult: null, finalPrice: null, refund: null, deliveryStatus: null }

describe('getOrderResult', () => {
  it('has nothing to say about unpaid orders', () => {
    expect(getOrderResult({ ...paid, status: 'pending' })).toBeNull()
    expect(getOrderResult({ ...paid, status: 'expired', dealResult: 'cancelled' })).toBeNull()
  })

  it('says the price is not set while the deal is open', () => {
    expect(getOrderResult(paid)).toMatchObject({
      finalPrice: 'Not set yet',
      refund: 'None so far',
    })
  })

  it('shows a cancelled deal with its full refund', () => {
    const result = getOrderResult({
      status: 'refunded',
      dealResult: 'cancelled',
      finalPrice: null,
      refund: { amount: 84900, reason: 'deal_cancelled', status: 'sent' },
    })

    expect(result.text).toContain('the deal was cancelled')
    expect(result.finalPrice).toBe('None, the deal was cancelled')
    expect(result.refund).toBe('₹849 (sent, simulated)')
  })

  it('shows the first group price without a refund', () => {
    const result = getOrderResult({ ...paid, dealResult: 'first_price', finalPrice: 80000 })

    expect(result.finalPrice).toBe('₹800')
    expect(result.refund).toBe('None')
  })

  it('shows a lower price and a refund that is still on its way', () => {
    const result = getOrderResult({
      ...paid,
      dealResult: 'lower_price',
      finalPrice: 60000,
      refund: { amount: 20000, reason: 'price_drop', status: 'pending' },
    })

    expect(result.text).toContain('the difference back')
    expect(result.finalPrice).toBe('₹600')
    expect(result.refund).toBe('₹200 (on its way, simulated)')
  })

  it('has no refund for someone who already paid the lower price', () => {
    const result = getOrderResult({ ...paid, dealResult: 'lower_price', finalPrice: 60000 })

    expect(result.text).toContain('You paid the final price')
    expect(result.finalPrice).toBe('₹600')
    expect(result.refund).toBe('None')
  })

  it('shows the delivery status only after the deal closed successfully', () => {
    const closed = { ...paid, dealResult: 'first_price', finalPrice: 80000 }

    expect(getOrderResult(closed).delivery).toBe('Not packed yet')
    expect(getOrderResult({ ...closed, deliveryStatus: 'shipped' }).delivery).toBe('Shipped')
    expect(getOrderResult(paid).delivery).toBeUndefined()
    expect(
      getOrderResult({ ...paid, status: 'refunded', dealResult: 'cancelled' }).delivery,
    ).toBeUndefined()
  })

  it("does not show the deal's final price to someone who paid too late", () => {
    const result = getOrderResult({
      status: 'refunded',
      dealResult: 'lower_price',
      finalPrice: 60000,
      refund: { amount: 84900, reason: 'late_payment', status: 'sent' },
    })

    expect(result.text).toContain('too late')
    expect(result.finalPrice).toBe('None, the order was refunded')
    expect(result.refund).toBe('₹849 (sent, simulated)')
  })
})
