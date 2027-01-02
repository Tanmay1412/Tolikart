import { useSearchParams } from 'react-router'
import ArrangedDeals from '../components/ArrangedDeals.jsx'
import CategoryStrip from '../components/CategoryStrip.jsx'
import DealRow from '../components/DealRow.jsx'
import LoadError from '../components/LoadError.jsx'
import { SkeletonGrid } from '../components/Skeletons.jsx'
import { useDeals } from '../hooks/useDeals.js'
import { findEndingElsewhere } from '../utils/dealInfo.js'
import { filterProducts } from '../utils/filterProducts.js'

// The results for /search?q=lamp
function SearchPage() {
  const [params] = useSearchParams()
  const text = (params.get('q') ?? '').trim()
  const { deals, error, tryAgain } = useDeals()

  const results = deals && filterProducts(deals, text, 'All')

  return (
    <>
      <title>{text ? `${text} | Tolikart` : 'All deals | Tolikart'}</title>
      <h1 className="text-3xl font-bold wrap-anywhere">
        {text ? `Results for “${text}”` : 'All deals'}
      </h1>

      {error ? (
        <LoadError error={error} onTryAgain={tryAgain} />
      ) : results === null ? (
        <div className="mt-6">
          <SkeletonGrid />
        </div>
      ) : results.length === 0 ? (
        <>
          <p className="mt-2 mb-6 text-ink-soft">
            Nothing matches. Check the spelling, try a shorter word, or pick a category:
          </p>
          <CategoryStrip />
        </>
      ) : (
        <ArrangedDeals deals={results} />
      )}

      {results && (
        <DealRow title="More deals ending soon" deals={findEndingElsewhere(deals, results, 4)} />
      )}
    </>
  )
}

export default SearchPage
