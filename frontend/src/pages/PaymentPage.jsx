import { useEffect, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router'
import { paySimulated, startPayment } from '../api/payments.js'
import { formatDate } from '../utils/formatDate.js'
import { formatPrice } from '../utils/formatPrice.js'
import { mainButton, textLink } from '../utils/buttons.js'
import { SkeletonList } from '../components/Skeletons.jsx'

const cardClass =
  'mx-auto mt-6 max-w-md overflow-hidden rounded-xl border border-line bg-white'

// The test payment page. It never asks for card or UPI details.
// user is undefined while we're still checking, and null when nobody is logged in.
function PaymentPage({ user }) {
  const { id } = useParams()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const [payment, setPayment] = useState(null)
  const [loadError, setLoadError] = useState(null)
  const [error, setError] = useState(null)
  // The order after a failed payment, while its result is on the screen.
  const [failedOrder, setFailedOrder] = useState(null)
  const [isSending, setIsSending] = useState(false)
  const userId = user?.id

  useEffect(() => {
    if (!userId) return

    // Ignore an answer that arrives after the page has closed.
    let ignore = false

    startPayment(id)
      .then((started) => {
        if (!ignore) setPayment(started)
      })
      .catch((startError) => {
        if (!ignore) setLoadError(startError.message)
      })

    return () => {
      ignore = true
    }
  }, [id, userId])

  // Log in first, then come back here.
  if (user === null) {
    return <Navigate to="/login" replace state={{ from: pathname }} />
  }

  if (loadError) {
    return (
      <div className="mt-10 text-center">
        <p className="font-semibold text-red-600">{loadError}</p>
        <Link
          to="/orders"
          className={`mt-4 inline-block ${textLink}`}
        >
          Go to My orders
        </Link>
      </div>
    )
  }

  if (!payment) {
    return <SkeletonList label="Loading payment…" />
  }

  const { reference, order } = payment

  async function handlePay(succeed) {
    setError(null)
    setIsSending(true)
    try {
      const updatedOrder = await paySimulated(reference, succeed)
      if (succeed || updatedOrder.status === 'paid') {
        // My orders shows whether it's paid, or refunded because it came too late.
        // A failure also ends up here if the order was already paid in another tab.
        navigate('/orders', { replace: true })
        return
      }
      setFailedOrder(updatedOrder)
    } catch (payError) {
      setError(payError.message)
    }
    setIsSending(false)
  }

  const banner = (
    <p className="bg-marigold-soft px-6 py-3 text-center font-semibold text-ink">
      Simulated payment: no real money
    </p>
  )

  if (failedOrder) {
    return (
      <div className={cardClass}>
        {banner}
        <div className="space-y-4 p-6 text-center">
          <div role="alert" className="rounded-lg bg-red-50 p-6 text-red-700">
            <p aria-hidden="true" className="text-4xl font-bold">
              ✕
            </p>
            <h1 className="mt-2 text-xl font-semibold">Payment failed. No money was taken.</h1>
          </div>

          <p className="text-sm text-ink">
            {failedOrder.status === 'pending'
              ? `Your ${order.productName} is held until ${formatDate(order.expiresAt)}.`
              : `Your time to pay has run out, so your ${order.productName} is no longer held.`}
          </p>

          {failedOrder.status === 'pending' ? (
            <button
              type="button"
              onClick={() => setFailedOrder(null)}
              className={`w-full ${mainButton}`}
            >
              Try again
            </button>
          ) : (
            <Link
              to={`/deals/${order.dealId}`}
              className={`w-full ${mainButton}`}
            >
              Back to the deal
            </Link>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className={cardClass}>
      {banner}

      <div className="space-y-4 p-6">
        <div>
          <h1 className="text-3xl font-bold">Test payment</h1>
          <p className="mt-1 text-sm text-ink-soft">
            This page stands in for a real payment page. Choose what should happen. You'll never be
            asked for card or UPI details.
          </p>
        </div>

        <div className="rounded-lg bg-mist p-4 text-sm text-ink">
          <p>
            {order.productName} (order #{order.id})
          </p>
          <p className="mt-1 text-3xl font-bold text-ink">{formatPrice(order.totalPrice)}</p>
          <p className="mt-1">Your item is held until {formatDate(order.expiresAt)}.</p>
        </div>

        {error && (
          <p role="alert" className="text-sm font-semibold text-red-600">
            {error}
          </p>
        )}

        <button
          type="button"
          disabled={isSending}
          onClick={() => handlePay(true)}
          className={`w-full ${mainButton}`}
        >
          Pay successfully
        </button>
        <button
          type="button"
          disabled={isSending}
          onClick={() => handlePay(false)}
          className="w-full cursor-pointer rounded-lg border border-red-600 px-4 py-3 font-semibold text-red-600 hover:bg-red-50 disabled:cursor-default disabled:border-line disabled:text-ink-soft"
        >
          Fail payment
        </button>
      </div>
    </div>
  )
}

export default PaymentPage
