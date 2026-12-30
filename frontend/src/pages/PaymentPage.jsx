import { useEffect, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router'
import { paySimulated, startPayment } from '../api/payments.js'
import { formatDate } from '../utils/formatDate.js'
import { formatPrice } from '../utils/formatPrice.js'

const cardClass =
  'mx-auto mt-6 max-w-md overflow-hidden rounded-xl border border-gray-200 bg-white'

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
          className="mt-4 inline-block font-medium text-emerald-600 hover:underline"
        >
          Go to My orders
        </Link>
      </div>
    )
  }

  if (!payment) {
    return <p className="mt-10 text-center text-gray-500">Loading payment…</p>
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
    <p className="bg-amber-100 px-6 py-3 text-center font-semibold text-amber-900">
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
            <h2 className="mt-2 text-xl font-semibold">Payment failed. No money was taken.</h2>
          </div>

          <p className="text-sm text-gray-700">
            {failedOrder.status === 'pending'
              ? `Your ${order.productName} is held until ${formatDate(order.expiresAt)}.`
              : `Your time to pay has run out, so your ${order.productName} is no longer held.`}
          </p>

          {failedOrder.status === 'pending' ? (
            <button
              type="button"
              onClick={() => setFailedOrder(null)}
              className="w-full cursor-pointer rounded-lg bg-emerald-600 px-4 py-3 font-semibold text-white hover:bg-emerald-700"
            >
              Try again
            </button>
          ) : (
            <Link
              to={`/deals/${order.dealId}`}
              className="block w-full rounded-lg bg-emerald-600 px-4 py-3 font-semibold text-white hover:bg-emerald-700"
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
          <h2 className="text-2xl font-semibold text-gray-900">Test payment</h2>
          <p className="mt-1 text-sm text-gray-600">
            This page stands in for a real payment page. Choose what should happen. You'll never be
            asked for card or UPI details.
          </p>
        </div>

        <div className="rounded-lg bg-gray-50 p-4 text-sm text-gray-700">
          <p>
            {order.productName} (order #{order.id})
          </p>
          <p className="mt-1 text-3xl font-bold text-gray-900">{formatPrice(order.totalPrice)}</p>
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
          className="w-full cursor-pointer rounded-lg bg-emerald-600 px-4 py-3 font-semibold text-white hover:bg-emerald-700 disabled:cursor-default disabled:bg-gray-300"
        >
          Pay successfully
        </button>
        <button
          type="button"
          disabled={isSending}
          onClick={() => handlePay(false)}
          className="w-full cursor-pointer rounded-lg border border-red-600 px-4 py-3 font-semibold text-red-600 hover:bg-red-50 disabled:cursor-default disabled:border-gray-300 disabled:text-gray-400"
        >
          Fail payment
        </button>
      </div>
    </div>
  )
}

export default PaymentPage
