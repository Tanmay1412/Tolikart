import CategoryStrip from '../components/CategoryStrip.jsx'
import DealRow from '../components/DealRow.jsx'
import FeaturedDeal from '../components/FeaturedDeal.jsx'
import HowItWorks from '../components/HowItWorks.jsx'
import LoadError from '../components/LoadError.jsx'
import { SkeletonHome } from '../components/Skeletons.jsx'
import { useDeals } from '../hooks/useDeals.js'
import { CATEGORIES } from '../utils/categories.js'
import { findEndingSoon, findFeaturedDeal } from '../utils/dealInfo.js'

function Deals() {
  const { deals, error, tryAgain } = useDeals()

  if (error) return <LoadError error={error} onTryAgain={tryAgain} />
  if (deals === null) return <SkeletonHome />

  const featuredDeal = findFeaturedDeal(deals)

  return (
    <>
      {featuredDeal && <FeaturedDeal deal={featuredDeal} />}
      <DealRow title="Ending soon" deals={findEndingSoon(deals, 4)} />
      {CATEGORIES.map(({ name, slug }) => (
        <DealRow
          key={slug}
          title={name}
          to={`/category/${slug}`}
          deals={deals.filter((deal) => deal.category === name)}
        />
      ))}
    </>
  )
}

function HomePage() {
  return (
    <>
      <title>Tolikart: shop together, pay less</title>
      <h1 className="sr-only">Group deals on Tolikart</h1>
      <CategoryStrip />
      <div className="mt-5 md:mt-6">
        <Deals />
      </div>
      <HowItWorks />
    </>
  )
}

export default HomePage
