// null means an admin hasn't packed the order yet.
export function deliveryLabel(status) {
  if (status === null) return 'Not packed yet'
  return { packed: 'Packed', shipped: 'Shipped', delivered: 'Delivered' }[status]
}

// The next step, or null once it's delivered. The backend checks it again.
export function nextDeliveryStatus(status) {
  if (status === null) return 'packed'
  return { packed: 'shipped', shipped: 'delivered' }[status] ?? null
}
