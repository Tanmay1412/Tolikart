// Functions that talk to the backend's payments API.
import { sendForm } from './sendForm.js'

// Starts the payment for an order. Opening the page again gives the same payment.
// Returns { provider, reference, order }.
export function startPayment(orderId) {
  return sendForm(`/api/orders/${encodeURIComponent(orderId)}/payment`, {})
}

// Presses a button on the simulated provider, then hands its signed result to our
// backend, which checks the signature. Returns the updated order.
export async function paySimulated(reference, succeed) {
  const result = await sendForm('/api/simulated-provider/pay', { reference, succeed })
  return sendForm('/api/payments/confirm', result)
}
