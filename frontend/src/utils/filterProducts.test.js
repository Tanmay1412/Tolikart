import { describe, expect, it } from 'vitest'
import { filterProducts } from './filterProducts.js'

// Only the fields filterProducts looks at.
const products = [
  { id: 1, name: 'Wireless Earbuds', category: 'Electronics' },
  { id: 2, name: 'Smart Watch', category: 'Electronics' },
  { id: 5, name: 'Cookware Set', category: 'Home' },
  { id: 6, name: 'Desk Lamp', category: 'Home' },
  { id: 7, name: 'Face Serum', category: 'Beauty' },
]

// Lets each test compare a short list of ids instead of whole objects.
function ids(list) {
  return list.map((product) => product.id)
}

describe('filterProducts', () => {
  it('returns every product for an empty search and "All"', () => {
    expect(filterProducts(products, '', 'All')).toEqual(products)
  })

  it('ignores capital letters in the search text', () => {
    expect(ids(filterProducts(products, 'LAMP', 'All'))).toEqual([6])
  })

  it('ignores capital letters in the product name', () => {
    expect(ids(filterProducts(products, 'desk', 'All'))).toEqual([6])
  })

  it('returns an empty list when nothing matches', () => {
    expect(filterProducts(products, 'bicycle', 'All')).toEqual([])
  })

  it('filters by category alone when the search is empty', () => {
    expect(ids(filterProducts(products, '', 'Home'))).toEqual([5, 6])
  })

  it('ignores spaces around the search text', () => {
    expect(ids(filterProducts(products, '  lamp ', 'All'))).toEqual([6])
  })

  it('also finds products by their category', () => {
    expect(ids(filterProducts(products, 'beauty', 'All'))).toEqual([7])
  })

  it('needs both the search and the category to match', () => {
    // "s" is in Earbuds, Smart Watch, Cookware Set, Desk Lamp and Face Serum,
    // but only two of those are Electronics.
    expect(ids(filterProducts(products, 's', 'Electronics'))).toEqual([1, 2])
    // "lamp" matches, but not in this category.
    expect(filterProducts(products, 'lamp', 'Beauty')).toEqual([])
  })
})
