import { useState } from 'react'
import { updateDelivery } from '../../api/admin.js'
import { deliveryLabel, nextDeliveryStatus } from '../../utils/delivery.js'
import { formatDate } from '../../utils/formatDate.js'
import { formatPrice } from '../../utils/formatPrice.js'
import OrderStatus from '../OrderStatus.jsx'
import { mainButton } from './buttons.js'

// One order in a deal. The only thing an admin can change is its delivery status.
function AdminOrder({ order, onChanged }) {
  const [error, setError] = useState(null)
  const [isSending, setIsSending] = useState(false)

  // The backend checks this again.
  const canDeliver =
    order.status === 'paid' && order.dealResult !== null && order.dealResult !== 'cancelled'
  const nextStatus = nextDeliveryStatus(order.deliveryStatus)

  async function handleNextStep() {
    setError(null)
    setIsSending(true)
    try {
      onChanged(await updateDelivery(order.id, nextStatus))
    } catch (updateError) {
      setError(updateError.message)
    }
    setIsSending(false)
  }

  return (
    <li className="rounded-xl border border-gray-200 bg-white p-4 text-sm text-gray-700">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p>
          <span className="font-semibold text-gray-900">Order #{order.id}</span> ·{' '}
          {formatDate(order.createdAt)}
        </p>
        <OrderStatus status={order.status} />
      </div>

      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <p className="font-medium text-gray-900">{order.name}</p>
          <p className="wrap-anywhere whitespace-pre-line">{order.address}</p>
          <p>
            {order.pincode} · Phone: {order.phone}
          </p>
        </div>
        <div>
          <p>
            Total: {formatPrice(order.totalPrice)} ({formatPrice(order.itemPrice)} +{' '}
            {formatPrice(order.shippingPrice)} shipping)
          </p>
          {order.refund && (
            <p>
              Refund: {formatPrice(order.refund.amount)} (
              {order.refund.status === 'sent' ? 'sent' : 'on its way'}, simulated)
            </p>
          )}
          {canDeliver && (
            <p>
              Delivery:{' '}
              <span className="font-semibold text-gray-900">
                {deliveryLabel(order.deliveryStatus)}
              </span>
            </p>
          )}
        </div>
      </div>

      {error && (
        <p role="alert" className="mt-3 font-semibold text-red-600">
          {error}
        </p>
      )}

      {canDeliver && nextStatus && (
        <button
          type="button"
          disabled={isSending}
          onClick={handleNextStep}
          className={`mt-3 w-full sm:w-auto ${mainButton}`}
        >
          Mark as {nextStatus}
        </button>
      )}
    </li>
  )
}

export default AdminOrder
