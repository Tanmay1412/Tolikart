import { useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router'
import { getMyOrders } from '../api/orders.js'
import OrderStatus from '../components/OrderStatus.jsx'
import PriceBreakdown from '../components/PriceBreakdown.jsx'
import { SkeletonList } from '../components/Skeletons.jsx'
import { formatDate } from '../utils/formatDate.js'
import { getOrderResult } from '../utils/orderResult.js'
import { productImage } from '../utils/productImage.js'
import { mainButton, textLink } from '../utils/buttons.js'

function OrderCard({ order }) {
  const result = getOrderResult(order)

  return (
    <li className="rounded-xl border border-line bg-white p-4 sm:p-6">
      <div className="flex flex-wrap items-center gap-4">
        <img src={productImage(order.image)} alt="" className="size-16 rounded-lg bg-mist object-cover" />
        <div className="grow">
          <Link
            to={`/deals/${order.dealId}`}
            className="font-semibold hover:underline"
          >
            {order.productName}
          </Link>
          <p className="text-sm text-ink-soft">
            Order #{order.id} · {formatDate(order.createdAt)}
          </p>
        </div>
        <OrderStatus status={order.status} />
      </div>

      {order.status === 'pending' && (
        <div className="mt-3 flex flex-wrap items-center gap-4 text-sm text-ink">
          <p>Your item is held until {formatDate(order.expiresAt)}.</p>
          <Link
            to={`/orders/${order.id}/pay`}
            className={mainButton}
          >
            Pay now
          </Link>
        </div>
      )}
      {order.status === 'expired' && (
        <p className="mt-3 text-sm text-ink">
          This order wasn't paid in time, so its item was released.
        </p>
      )}

      {result && (
        <p className="mt-3 rounded-lg bg-mist p-3 text-sm">{result.text}</p>
      )}

      <div className="mt-4 grid grid-cols-1 gap-6 sm:grid-cols-2">
        <div className="text-sm text-ink">
          <p className="font-medium text-ink">Deliver to</p>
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
            <dl className="mt-3 space-y-2 border-t border-line pt-3 text-sm text-ink">
              <div className="flex justify-between gap-4">
                <dt>Final item price</dt>
                <dd className="text-right font-semibold text-ink">{result.finalPrice}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt>Refund</dt>
                <dd className="text-right font-semibold text-ink">{result.refund}</dd>
              </div>
              {result.delivery && (
                <div className="flex justify-between gap-4">
                  <dt>Delivery</dt>
                  <dd className="text-right font-semibold text-ink">{result.delivery}</dd>
                </div>
              )}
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
    return <SkeletonList label="Loading your orders…" />
  }

  return (
    <>
      <title>My Orders | Tolikart</title>
      <h1 className="text-3xl font-bold">My Orders</h1>

      {orders.length === 0 ? (
        <p className="mt-6 text-ink-soft">
          You have no orders yet.{' '}
          <Link to="/" className={textLink}>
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
