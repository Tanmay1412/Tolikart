import { formatPrice } from '../utils/formatPrice.js'

// The table of group sizes and prices.
// The active level is the one whose price matches the current (or final) group price.
function PriceLevels({ priceLevels, currentPrice, activeLabel }) {
  return (
    <table className="w-full text-left text-sm">
      <thead>
        <tr className="border-b border-gray-200 text-gray-500">
          <th className="px-3 py-2 font-medium">Group size</th>
          <th className="px-3 py-2 text-right font-medium">Price each</th>
        </tr>
      </thead>
      <tbody>
        {priceLevels.map((level) => {
          const isActive = level.price === currentPrice

          return (
            <tr
              key={level.people}
              className={
                isActive
                  ? 'bg-emerald-50 font-semibold text-emerald-700'
                  : 'border-b border-gray-100 text-gray-700'
              }
            >
              <td className="px-3 py-2">
                {level.people}+ people{isActive && ` (${activeLabel})`}
              </td>
              <td className="px-3 py-2 text-right">{formatPrice(level.price)}</td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}

export default PriceLevels
