import { Link } from 'react-router'
import { textLink } from '../utils/buttons.js'
import DealGrid from './DealGrid.jsx'

const ROW_LENGTH = 4

// A title and one line of deals. With `to`, it also links to all of them.
function DealRow({ title, deals, to }) {
  if (deals.length === 0) return null

  return (
    <section className="mt-10 md:mt-14">
      <div className="mb-3 flex items-baseline justify-between gap-4 md:mb-4">
        <h2 className="text-2xl font-bold">{title}</h2>
        {to && (
          <Link to={to} aria-label={`View all ${title}`} className={`shrink-0 ${textLink}`}>
            View all
          </Link>
        )}
      </div>
      <DealGrid deals={deals.slice(0, ROW_LENGTH)} isRow />
    </section>
  )
}

export default DealRow
