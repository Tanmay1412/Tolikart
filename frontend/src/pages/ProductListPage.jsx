import { useEffect, useState } from 'react'
import SearchFilters from '../components/SearchFilters.jsx'
import ProductCard from '../components/ProductCard.jsx'
import { getDeals } from '../api/deals.js'
import { filterProducts } from '../utils/filterProducts.js'

function ProductListPage() {
  // State: values that can change while the page is open.
  // When one changes, React runs this component again and redraws the page.
  const [searchText, setSearchText] = useState('')
  const [category, setCategory] = useState('All')

  // What we know about loading the deals from the backend.
  const [deals, setDeals] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState(null)
  // Pressing "Try again" adds 1, which makes the effect below run again.
  const [attempt, setAttempt] = useState(0)

  // useEffect runs code *after* React has drawn the page. It's the place for
  // work outside React, like asking the backend for data.
  // The array at the end lists the values it depends on: it runs once when the
  // page opens, and again whenever `attempt` changes.
  useEffect(() => {
    // If the page closes (or the effect re-runs) before the answer arrives,
    // ignore that old answer instead of putting it on the screen.
    let ignore = false

    getDeals()
      .then((loadedDeals) => {
        if (!ignore) setDeals(loadedDeals)
      })
      .catch((loadError) => {
        if (!ignore) setError(loadError.message)
      })
      .finally(() => {
        if (!ignore) setIsLoading(false)
      })

    // Cleanup: React runs this before the effect runs again, or when the page closes.
    return () => {
      ignore = true
    }
  }, [attempt])

  if (isLoading) {
    return <p className="mt-10 text-center text-gray-500">Loading deals…</p>
  }

  // Reset to "loading" here, in the click handler, rather than inside the effect.
  function handleTryAgain() {
    setIsLoading(true)
    setError(null)
    setAttempt(attempt + 1)
  }

  if (error) {
    return (
      <div className="mt-10 text-center">
        <p className="font-semibold text-red-600">Something went wrong: {error}</p>
        <button
          type="button"
          onClick={handleTryAgain}
          className="mt-4 rounded-lg bg-emerald-600 px-4 py-2 font-semibold text-white hover:bg-emerald-700"
        >
          Try again
        </button>
      </div>
    )
  }

  // "All" first, then each category from the loaded deals once.
  // A Set keeps only one copy of each value, which removes duplicates.
  const categories = ['All', ...new Set(deals.map((deal) => deal.category))]

  const visibleProducts = filterProducts(deals, searchText, category)

  return (
    <>
      <SearchFilters
        searchText={searchText}
        onSearchChange={setSearchText}
        category={category}
        onCategoryChange={setCategory}
        categories={categories}
      />

      {visibleProducts.length === 0 ? (
        <p className="mt-10 text-center text-gray-500">No products found</p>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {visibleProducts.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </>
  )
}

export default ProductListPage
