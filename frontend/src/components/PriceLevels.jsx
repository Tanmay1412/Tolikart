import { formatPrice } from '../utils/formatPrice.js'

// The table of group sizes and prices.
// The active level is the one whose price matches the current (or final) group price.
function PriceLevels({ priceLevels, currentPrice, activeLabel }) {
  return (
    <table className="w-full text-left text-sm">
      <thead>
        <tr className="border-b border-line text-ink-soft">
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
                  ? 'bg-marigold-soft font-semibold'
                  : 'border-b border-line text-ink'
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
