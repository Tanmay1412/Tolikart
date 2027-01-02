import { Link } from 'react-router'
import { useNow } from '../hooks/useNow.js'
import { getPercentSaved, getShownPrice } from '../utils/dealInfo.js'
import { formatPrice } from '../utils/formatPrice.js'
import { productImage } from '../utils/productImage.js'
import { timeLeftText } from '../utils/timeLeftText.js'
import GroupProgress from './GroupProgress.jsx'

const HALF_MINUTE = 30 * 1000
const ONE_DAY = 24 * 60 * 60 * 1000

// One deal in a row or a list. The whole card is a link to the deal's page.
function ProductCard({ deal }) {
  const now = useNow(HALF_MINUTE)
  const isSoldOut = deal.stockLeft === 0
  const endsToday = deal.endsAt - now < ONE_DAY

  return (
    <Link
      to={`/deals/${deal.id}`}
      className="group flex h-full flex-col overflow-hidden rounded-xl border border-line bg-white hover:border-ink"
    >
      <div className="relative">
        <img
          src={productImage(deal.image)}
          alt=""
          width="800"
          height="800"
          loading="lazy"
          className="aspect-square w-full bg-mist object-cover"
        />
        <p
          className={`absolute bottom-2 left-2 rounded-md px-2 py-0.5 text-sm font-medium ${
            endsToday || isSoldOut ? 'bg-ink text-white' : 'bg-white ring-1 ring-line'
          }`}
        >
          {isSoldOut ? 'Sold out' : timeLeftText(deal.endsAt, now)}
        </p>
      </div>

      <div className="flex flex-1 flex-col p-3">
        <h3 className="line-clamp-2 text-base font-semibold group-hover:underline">{deal.name}</h3>

        <p className="mt-1 flex flex-wrap items-baseline gap-x-2">
          <span className="text-xl font-semibold">{formatPrice(getShownPrice(deal))}</span>
          <s className="text-sm text-ink-soft">{formatPrice(deal.normalPrice)}</s>
          <span className="text-sm font-semibold text-saving">{getPercentSaved(deal)}% saved</span>
        </p>

        <div className="mt-auto pt-3">
          <GroupProgress deal={deal} />
        </div>
      </div>
    </Link>
  )
}

export default ProductCard
