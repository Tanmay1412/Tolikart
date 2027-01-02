import { useSearchParams } from 'react-router'
import { arrangeDeals, PRICE_RANGES, readChoice, SORTS } from '../utils/arrangeDeals.js'
import { mainButton } from '../utils/buttons.js'
import DealGrid from './DealGrid.jsx'

function Choice({ label, name, value, choices, onChange }) {
  return (
    <label className="flex flex-1 flex-col text-sm font-medium sm:flex-none sm:flex-row sm:items-center sm:gap-2">
      {label}
      <select
        name={name}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-10 cursor-pointer rounded-lg border border-ink-soft bg-white px-2 text-base font-normal"
      >
        {Object.entries(choices).map(([key, choice]) => (
          <option key={key} value={key}>
            {choice.label}
          </option>
        ))}
      </select>
    </label>
  )
}

// Deals with a sorting menu and a price filter, for category and search pages.
// The choices live in the address (?sort=saving&price=under-500), so they survive
// a refresh, the back button and a shared link.
function ArrangedDeals({ deals }) {
  const [params, setParams] = useSearchParams()
  const sort = readChoice(SORTS, params.get('sort'))
  const price = readChoice(PRICE_RANGES, params.get('price'))

  function change(name, value) {
    setParams(
      (current) => {
        current.set(name, value)
        return current
      },
      // Replace, so Back leaves the page instead of undoing each choice.
      { replace: true, preventScrollReset: true },
    )
  }

  const visibleDeals = arrangeDeals(deals, sort, price)

  return (
    <>
      <div className="mt-4 mb-5 flex flex-wrap items-end justify-between gap-3">
        <p role="status" className="w-full text-ink-soft sm:w-auto">
          {visibleDeals.length} {visibleDeals.length === 1 ? 'deal' : 'deals'}
        </p>
        <div className="flex w-full gap-3 sm:w-auto sm:gap-5">
          <Choice
            label="Sort by"
            name="sort"
            value={sort}
            choices={SORTS}
            onChange={(value) => change('sort', value)}
          />
          <Choice
            label="Price"
            name="price"
            value={price}
            choices={PRICE_RANGES}
            onChange={(value) => change('price', value)}
          />
        </div>
      </div>

      {visibleDeals.length === 0 ? (
        <div className="py-12 text-center">
          <p className="text-lg font-semibold">No deals in this price range</p>
          <button
            type="button"
            onClick={() => change('price', 'any')}
            className={`mt-4 ${mainButton}`}
          >
            Show any price
          </button>
        </div>
      ) : (
        <DealGrid deals={visibleDeals} />
      )}
    </>
  )
}

export default ArrangedDeals
