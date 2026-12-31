// Functions that talk to the backend's admin API. The backend checks on every
// request that the user is an admin.
import { sendForm } from './sendForm.js'

async function getJson(url) {
  const response = await fetch(url)
  if (!response.ok) {
    const body = await response.json().catch(() => null)
    throw new Error(
      typeof body?.detail === 'string' ? body.detail : `Could not load (status ${response.status})`,
    )
  }
  return response.json()
}

export const getProducts = () => getJson('/api/admin/products')
export const getAllDeals = () => getJson('/api/admin/deals')
export const getAnyDeal = (id) => getJson(`/api/admin/deals/${encodeURIComponent(id)}`)
export const getDealOrders = (id) => getJson(`/api/admin/deals/${encodeURIComponent(id)}/orders`)

// Adds a product, or changes it if there is an id.
export function saveProduct(id, product) {
  return id
    ? sendForm(`/api/admin/products/${id}`, product, 'PUT')
    : sendForm('/api/admin/products', product)
}

export const createDeal = (deal) => sendForm('/api/admin/deals', deal)
export const editDeal = (id, terms) => sendForm(`/api/admin/deals/${id}`, terms, 'PUT')

// status - packed, shipped or delivered
export const updateDelivery = (orderId, status) =>
  sendForm(`/api/admin/orders/${orderId}/delivery`, { status }, 'PUT')
