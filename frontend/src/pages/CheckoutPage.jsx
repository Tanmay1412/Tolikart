import { useEffect, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router'
import { placeOrder } from '../api/orders.js'
import DealNotFound from '../components/DealNotFound.jsx'
import PriceBreakdown from '../components/PriceBreakdown.jsx'
import { useDeal } from '../hooks/useDeal.js'
import { formatPrice } from '../utils/formatPrice.js'
import { inputClass } from '../utils/inputClass.js'

// user is undefined while we're still checking, and null when nobody is logged in.
function CheckoutPage({ user }) {
  const { id } = useParams()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const { isLoading, deal, error } = useDeal(id)
  const [sendError, setSendError] = useState(null)
  const [isSending, setIsSending] = useState(false)

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [])

  // Log in first, then come back here.
  if (user === null) {
    return <Navigate to="/login" replace state={{ from: pathname }} />
  }

  if (user === undefined || isLoading) {
    return <p className="mt-10 text-center text-gray-500">Loading checkout…</p>
  }

  if (error) {
    return (
      <p className="mt-10 text-center font-semibold text-red-600">Something went wrong: {error}</p>
    )
  }

  if (!deal) {
    return <DealNotFound />
  }

  const backToDeal = (
    <Link to={`/deals/${id}`} className="text-sm font-medium text-emerald-600 hover:underline">
      ← Back to the deal
    </Link>
  )

  if (!deal.isOpen || deal.stockLeft === 0) {
    return (
      <div className="mt-10 text-center">
        <p className="mb-4 text-xl font-semibold text-gray-900">
          {deal.isOpen ? 'This deal is sold out' : 'This deal has ended'}
        </p>
        {backToDeal}
      </div>
    )
  }

  async function handleSubmit(event) {
    // Stop the browser from reloading the page.
    event.preventDefault()
    const form = Object.fromEntries(new FormData(event.currentTarget))

    setSendError(null)
    setIsSending(true)
    try {
      const order = await placeOrder(deal.id, form)
      navigate(`/orders/${order.id}/pay`, { replace: true })
    } catch (orderError) {
      setSendError(orderError.message)
      setIsSending(false)
    }
  }

  // Levels go from largest to smallest group.
  const largestGroup = deal.priceLevels[0].people
  const smallestGroup = deal.priceLevels[deal.priceLevels.length - 1].people

  return (
    <>
      {backToDeal}
      <h2 className="mt-4 text-2xl font-semibold text-gray-900">Checkout</h2>

      <div className="mt-4 grid grid-cols-1 gap-6 md:grid-cols-2 md:items-start md:gap-8">
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-xl border border-gray-200 bg-white p-4 sm:p-6"
        >
          <h3 className="font-semibold text-gray-900">Delivery details</h3>

          <label className="block text-sm font-medium text-gray-700">
            Full name
            <input
              name="name"
              required
              maxLength={100}
              defaultValue={user.name}
              autoComplete="name"
              className={inputClass}
            />
          </label>

          <label className="block text-sm font-medium text-gray-700">
            Mobile number (10 digits, without +91)
            <input
              name="phone"
              type="tel"
              required
              pattern="[6-9][0-9]{9}"
              title="A 10-digit mobile number that starts with 6, 7, 8 or 9"
              maxLength={10}
              autoComplete="tel-national"
              className={inputClass}
            />
          </label>

          <label className="block text-sm font-medium text-gray-700">
            Address (house, street, area, city, state)
            <textarea
              name="address"
              required
              minLength={10}
              maxLength={300}
              rows={3}
              autoComplete="street-address"
              className={inputClass}
            />
          </label>

          <label className="block text-sm font-medium text-gray-700">
            Pincode
            <input
              name="pincode"
              required
              pattern="[1-9][0-9]{5}"
              title="A 6-digit pincode"
              inputMode="numeric"
              maxLength={6}
              autoComplete="postal-code"
              className={inputClass}
            />
          </label>

          {sendError && (
            <p role="alert" className="text-sm font-semibold text-red-600">
              {sendError}
            </p>
          )}

          <button
            type="submit"
            disabled={isSending}
            className="w-full cursor-pointer rounded-lg bg-emerald-600 px-4 py-3 font-semibold text-white hover:bg-emerald-700 disabled:cursor-default disabled:bg-gray-300"
          >
            {isSending ? 'Please wait…' : 'Continue to payment'}
          </button>
          <p className="text-center text-sm text-gray-500">
            Payments are simulated, so no real money is taken. Your item is held for up to 15
            minutes while you pay.
          </p>
        </form>

        <section className="space-y-4 rounded-xl border border-gray-200 bg-white p-4 sm:p-6">
          <h3 className="font-semibold text-gray-900">Order summary</h3>

          <div className="flex items-center gap-4">
            <img src={deal.image} alt="" className="size-16 rounded-lg border border-gray-200" />
            <div>
              <p className="font-medium text-gray-900">{deal.name}</p>
              <p className="text-sm text-gray-500">Quantity: 1</p>
            </div>
          </div>

          <PriceBreakdown
            itemPrice={deal.firstGroupPrice}
            shippingPrice={deal.shippingPrice}
            totalPrice={deal.totalPrice}
          />

          <div className="rounded-lg bg-emerald-50 p-4 text-sm text-emerald-900">
            <p className="font-semibold">You may get money back</p>
            <p className="mt-1">
              You pay the first group price now. If {largestGroup} or more people have joined when
              the deal ends, the item price drops to {formatPrice(deal.lowestGroupPrice)} and we
              refund the difference. If fewer than {smallestGroup} have joined, the deal is cancelled
              and you get a full refund.
            </p>
          </div>
        </section>
      </div>
    </>
  )
}

export default CheckoutPage
