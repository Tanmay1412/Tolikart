import { useParams } from 'react-router'
import ArrangedDeals from '../components/ArrangedDeals.jsx'
import DealRow from '../components/DealRow.jsx'
import LoadError from '../components/LoadError.jsx'
import NotFound from '../components/NotFound.jsx'
import { SkeletonGrid } from '../components/Skeletons.jsx'
import { useDeals } from '../hooks/useDeals.js'
import { CATEGORIES } from '../utils/categories.js'
import { findEndingElsewhere } from '../utils/dealInfo.js'

function CategoryPage() {
  // For /category/home-and-kitchen, useParams() returns { name: 'home-and-kitchen' }.
  const { name: slug } = useParams()
  const { deals, error, tryAgain } = useDeals()

  const category = CATEGORIES.find((one) => one.slug === slug)
  if (!category) {
    return <NotFound title="Category not found" text="We don't have a category with this name." />
  }

  const results = deals && deals.filter((deal) => deal.category === category.name)

  return (
    <>
      <title>{`${category.name} deals | Tolikart`}</title>
      <h1 className="text-3xl font-bold">{category.name}</h1>

      {error ? (
        <LoadError error={error} onTryAgain={tryAgain} />
      ) : results === null ? (
        <div className="mt-6">
          <SkeletonGrid />
        </div>
      ) : (
        <>
          <ArrangedDeals deals={results} />
          <DealRow title="More deals ending soon" deals={findEndingElsewhere(deals, results, 4)} />
        </>
      )}
    </>
  )
}

export default CategoryPage
