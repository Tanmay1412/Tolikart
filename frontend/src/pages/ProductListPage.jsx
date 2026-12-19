import { useState } from 'react'
import SearchFilters from '../components/SearchFilters.jsx'
import ProductCard from '../components/ProductCard.jsx'
import { products, categories } from '../data/products.js'
import { filterProducts } from '../utils/filterProducts.js'

function ProductListPage() {
  // State: values that can change while the page is open.
  // When one changes, React runs this component again and redraws the page.
  const [searchText, setSearchText] = useState('')
  const [category, setCategory] = useState('All')

  const visibleProducts = filterProducts(products, searchText, category)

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
