import ProductCard from './ProductCard.jsx'

// Deals in columns. isRow makes one line that slides sideways on phones.
function DealGrid({ deals, isRow = false }) {
  return (
    <ul
      className={
        isRow
          ? // The negative margin lets cards slide to the very edge of the screen.
            '-mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-2 md:mx-0 md:grid md:grid-cols-4 md:gap-5 md:overflow-visible md:px-0 md:pb-0'
          : 'grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-5'
      }
    >
      {deals.map((deal) => (
        <li key={deal.id} className={isRow ? 'w-44 shrink-0 snap-start md:w-auto' : ''}>
          <ProductCard deal={deal} />
        </li>
      ))}
    </ul>
  )
}

export default DealGrid
