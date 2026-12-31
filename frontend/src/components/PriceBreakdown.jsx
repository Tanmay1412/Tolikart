import { formatPrice } from '../utils/formatPrice.js'

// Item + shipping = total. All three amounts come from the backend.
function PriceBreakdown({ itemPrice, shippingPrice, totalPrice, totalLabel = 'Total' }) {
  return (
    <dl className="space-y-2 text-sm text-gray-700">
      <div className="flex justify-between">
        <dt>Item (first group price)</dt>
        <dd>{formatPrice(itemPrice)}</dd>
      </div>
      <div className="flex justify-between">
        <dt>Shipping</dt>
        <dd>{formatPrice(shippingPrice)}</dd>
      </div>
      <div className="flex justify-between border-t border-gray-200 pt-2 text-base font-semibold text-gray-900">
        <dt>{totalLabel}</dt>
        <dd>{formatPrice(totalPrice)}</dd>
      </div>
    </dl>
  )
}

export default PriceBreakdown
