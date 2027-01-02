import { deliveryLabel } from './delivery.js'
import { formatPrice } from './formatPrice.js'

const DEAL_TEXT = {
  cancelled:
    'Not enough people joined, so the deal was cancelled. You get everything back, including shipping.',
  first_price: 'Enough people joined. You paid the final price, so there is nothing to refund.',
  lower_price: 'The group reached a lower price, so you get the difference back.',
}

function describeRefund(refund) {
  if (!refund) return 'None'
  return `${formatPrice(refund.amount)} (${refund.status === 'sent' ? 'sent' : 'on its way'}, simulated)`
}

// What happened to a paid order, in simple words: { text, finalPrice, refund }.
// If the deal closed successfully there is also a delivery status.
// Returns null for an order that was never paid.
export function getOrderResult({ status, dealResult, finalPrice, refund, deliveryStatus }) {
  if (status !== 'paid' && status !== 'refunded') return null

  // This buyer missed the deal, so its result and final price don't apply to them.
  if (refund?.reason === 'late_payment') {
    return {
      text: "Your payment arrived too late, so we couldn't keep the order. You get everything back, including shipping.",
      finalPrice: 'None, the order was refunded',
      refund: describeRefund(refund),
    }
  }

  if (!dealResult) {
    return {
      text: 'The deal is still open. The final price is set when its timer ends.',
      finalPrice: 'Not set yet',
      refund: 'None so far',
    }
  }

  if (dealResult === 'cancelled') {
    return {
      text: DEAL_TEXT.cancelled,
      finalPrice: 'None, the deal was cancelled',
      refund: describeRefund(refund),
    }
  }

  // Someone who joined at the final price has nothing to get back.
  const text = refund ? DEAL_TEXT[dealResult] : DEAL_TEXT.first_price

  return {
    text,
    finalPrice: formatPrice(finalPrice),
    refund: describeRefund(refund),
    delivery: deliveryLabel(deliveryStatus),
  }
}
