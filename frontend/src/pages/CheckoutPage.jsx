import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router'
import { placeOrder } from '../api/orders.js'
import NotFound from '../components/NotFound.jsx'
import PriceBreakdown from '../components/PriceBreakdown.jsx'
import { SkeletonDeal } from '../components/Skeletons.jsx'
import { useDeal } from '../hooks/useDeal.js'
import { formatPrice } from '../utils/formatPrice.js'
import { inputClass } from '../utils/inputClass.js'
import { productImage } from '../utils/productImage.js'
import { mainButton, textLink } from '../utils/buttons.js'

// user is undefined while we're still checking, and null when nobody is logged in.
function CheckoutPage({ user }) {
  const { id } = useParams()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const { isLoading, deal, error } = useDeal(id)
  const [sendError, setSendError] = useState(null)
  const [isSending, setIsSending] = useState(false)

  // Log in first, then come back here.
  if (user === null) {
    return <Navigate to="/login" replace state={{ from: pathname }} />
  }

  if (user === undefined || isLoading) {
    return <SkeletonDeal label="Loading checkout…" />
  }

  if (error) {
    return (
      <p className="mt-10 text-center font-semibold text-red-600">Something went wrong: {error}</p>
    )
  }

  if (!deal) {
    return (
      <NotFound title="Deal not found" text="This deal doesn't exist. Please check the link." />
    )
  }

  const backToDeal = (
    <Link to={`/deals/${id}`} className={`text-sm ${textLink}`}>
      ← Back to the deal
    </Link>
  )

  if (!deal.isOpen || deal.stockLeft === 0) {
    return (
      <div className="mt-10 text-center">
        <p className="mb-4 text-xl font-semibold text-ink">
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
  const smallestGroup = deal.priceLevels[deal.priceLevels.length - 1].people
  // Only the levels that would be cheaper than paying now.
  const lowerLevels = deal.priceLevels.filter((level) => level.price < deal.joinPrice)

  return (
    <>
      {backToDeal}
      <h1 className="mt-4 text-3xl font-bold">Checkout</h1>

      <div className="mt-4 grid grid-cols-1 gap-6 md:grid-cols-2 md:items-start md:gap-8">
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-xl border border-line bg-white p-4 sm:p-6"
        >
          <h2 className="font-semibold text-ink">Delivery details</h2>

          <label className="block text-sm font-medium text-ink">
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

          <label className="block text-sm font-medium text-ink">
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

          <label className="block text-sm font-medium text-ink">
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

          <label className="block text-sm font-medium text-ink">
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
            className={`w-full ${mainButton}`}
          >
            {isSending ? 'Please wait…' : 'Continue to payment'}
          </button>
          <p className="text-center text-sm text-ink-soft">
            Payments are simulated, so no real money is taken. Your item is held for up to 15
            minutes while you pay.
          </p>
        </form>

        <section className="space-y-4 rounded-xl border border-line bg-white p-4 sm:p-6">
          <h2 className="font-semibold text-ink">Order summary</h2>

          <div className="flex items-center gap-4">
            <img src={productImage(deal.image)} alt="" className="size-16 rounded-lg bg-mist object-cover" />
            <div>
              <p className="font-medium text-ink">{deal.name}</p>
              <p className="text-sm text-ink-soft">Quantity: 1</p>
            </div>
          </div>

          <PriceBreakdown
            itemPrice={deal.joinPrice}
            shippingPrice={deal.shippingPrice}
            totalPrice={deal.totalPrice}
          />

          <div className="rounded-lg bg-mist p-4 text-sm">
            <p className="font-semibold">
              {lowerLevels.length > 0 ? 'You may get money back' : 'This is the lowest price'}
            </p>
            <p className="mt-1">
              You pay today's group price, {formatPrice(deal.joinPrice)}.{' '}
              {lowerLevels.length > 0
                ? `If ${lowerLevels[0].people} or more people have joined when the deal ends, the item price drops to ${formatPrice(lowerLevels[0].price)} and we refund the difference.`
                : "The group has already reached the largest size, so the price won't drop further."}
              {deal.currentPrice === null &&
                ` If fewer than ${smallestGroup} have joined, the deal is cancelled and you get a full refund.`}
            </p>
          </div>
        </section>
      </div>
    </>
  )
}

export default CheckoutPage
