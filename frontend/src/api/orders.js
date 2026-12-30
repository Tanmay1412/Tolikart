// Functions that talk to the backend's orders API.
import { sendForm } from './sendForm.js'

// Places an order. No price is sent: the backend works it out.
export function placeOrder(dealId, { name, phone, address, pincode }) {
  return sendForm('/api/orders', { dealId, name, phone, address, pincode })
}

// Returns the logged-in user's own orders, newest first.
export async function getMyOrders() {
  const response = await fetch('/api/orders')

  if (!response.ok) {
    throw new Error(`Could not load your orders (status ${response.status})`)
  }

  return response.json()
}
