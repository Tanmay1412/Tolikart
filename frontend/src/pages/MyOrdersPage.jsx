import { useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router'
import { getMyOrders } from '../api/orders.js'
import PriceBreakdown from '../components/PriceBreakdown.jsx'
import { formatDate } from '../utils/formatDate.js'
import { getOrderResult } from '../utils/orderResult.js'

const STATUS = {
  pending: { label: 'Waiting for payment', className: 'bg-amber-50 text-amber-800' },
  paid: { label: 'Paid', className: 'bg-emerald-50 text-emerald-700' },
  expired: { label: 'Expired', className: 'bg-gray-100 text-gray-600' },
  refunded: { label: 'Refunded', className: 'bg-sky-50 text-sky-800' },
}

function OrderCard({ order }) {
  const status = STATUS[order.status]
  const result = getOrderResult(order)

  return (
    <li className="rounded-xl border border-gray-200 bg-white p-4 sm:p-6">
      <div className="flex flex-wrap items-center gap-4">
        <img src={order.image} alt="" className="size-16 rounded-lg border border-gray-200" />
        <div className="grow">
          <Link
            to={`/deals/${order.dealId}`}
            className="font-semibold text-gray-900 hover:text-emerald-600 hover:underline"
          >
            {order.productName}
          </Link>
          <p className="text-sm text-gray-500">
            Order #{order.id} · {formatDate(order.createdAt)}
          </p>
        </div>
        <span className={`rounded-full px-3 py-1 text-sm font-medium ${status.className}`}>
          {status.label}
        </span>
      </div>

      {order.status === 'pending' && (
        <div className="mt-3 flex flex-wrap items-center gap-4 text-sm text-gray-700">
          <p>Your item is held until {formatDate(order.expiresAt)}.</p>
          <Link
            to={`/orders/${order.id}/pay`}
            className="rounded-lg bg-emerald-600 px-4 py-2 font-semibold text-white hover:bg-emerald-700"
          >
            Pay now
          </Link>
        </div>
      )}
      {order.status === 'expired' && (
        <p className="mt-3 text-sm text-gray-700">
          This order wasn't paid in time, so its item was released.
        </p>
      )}

      {result && (
        <p className="mt-3 rounded-lg bg-sky-50 p-3 text-sm text-sky-900">{result.text}</p>
      )}

      <div className="mt-4 grid grid-cols-1 gap-6 sm:grid-cols-2">
        <div className="text-sm text-gray-700">
          <p className="font-medium text-gray-900">Deliver to</p>
          <p>{order.name}</p>
          <p className="wrap-anywhere whitespace-pre-line">{order.address}</p>
          <p>{order.pincode}</p>
          <p>Phone: {order.phone}</p>
        </div>
        <div>
          <PriceBreakdown
            itemPrice={order.itemPrice}
            shippingPrice={order.shippingPrice}
            totalPrice={order.totalPrice}
            totalLabel={result ? 'You paid' : 'Total'}
          />
          {result && (
            <dl className="mt-3 space-y-2 border-t border-gray-200 pt-3 text-sm text-gray-700">
              <div className="flex justify-between gap-4">
                <dt>Final item price</dt>
                <dd className="text-right font-semibold text-gray-900">{result.finalPrice}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt>Refund</dt>
                <dd className="text-right font-semibold text-gray-900">{result.refund}</dd>
              </div>
            </dl>
          )}
        </div>
      </div>
    </li>
  )
}

// user is undefined while we're still checking, and null when nobody is logged in.
function MyOrdersPage({ user }) {
  const [orders, setOrders] = useState(null)
  const [error, setError] = useState(null)
  const userId = user?.id

  useEffect(() => {
    if (!userId) return

    // Ignore an answer that arrives after the page has closed.
    let ignore = false

    getMyOrders()
      .then((loadedOrders) => {
        if (!ignore) setOrders(loadedOrders)
      })
      .catch((loadError) => {
        if (!ignore) setError(loadError.message)
      })

    return () => {
      ignore = true
    }
  }, [userId])

  if (user === null) {
    return <Navigate to="/login" replace state={{ from: '/orders' }} />
  }

  if (error) {
    return (
      <p className="mt-10 text-center font-semibold text-red-600">Something went wrong: {error}</p>
    )
  }

  if (orders === null) {
    return <p className="mt-10 text-center text-gray-500">Loading your orders…</p>
  }

  return (
    <>
      <h2 className="text-2xl font-semibold text-gray-900">My orders</h2>

      {orders.length === 0 ? (
        <p className="mt-6 text-gray-500">
          You have no orders yet.{' '}
          <Link to="/" className="font-medium text-emerald-600 hover:underline">
            See the deals
          </Link>
        </p>
      ) : (
        <ul className="mt-4 space-y-4">
          {orders.map((order) => (
            <OrderCard key={order.id} order={order} />
          ))}
        </ul>
      )}
    </>
  )
}

export default MyOrdersPage
