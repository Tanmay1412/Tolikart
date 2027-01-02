// Returns only the products that match the search and the category.
//
// products   - the full list of products (an array of objects)
// searchText - whatever the user typed in the search box (may be empty).
//              It matches the product's name or its category.
// category   - one category, or "All" for every category
export function filterProducts(products, searchText, category) {
  const wanted = searchText.trim().toLowerCase()

  return products.filter((product) => {
    const matchesSearch =
      product.name.toLowerCase().includes(wanted) ||
      product.category.toLowerCase().includes(wanted)
    const matchesCategory = category === 'All' || product.category === category

    return matchesSearch && matchesCategory
  })
}
